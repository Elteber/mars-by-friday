'use strict'
// A tileable relief map, independent of the simulation's random stream.
// RG hold slopes, B height, A fine dust. Mipmaps filter it at orbital scale.
function makeRegolith(){
 const size=512,field=new Float32Array(size*size),pixels=new Uint8Array(size*size*4)
 let seed=76241
 function sample(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
 for(let cells=8;cells<=256;cells*=2){
  const grid=Float32Array.from({length:cells*cells},()=>sample()-.5)
  const weight=.78*(8/cells)**.68
  for(let y=0;y<size;y++){
   const v=y*cells/size,j=floor(v),row=j*cells,next=((j+1)%cells)*cells,fy=smooth(v-j)
   for(let x=0;x<size;x++){
    const u=x*cells/size,i=floor(u),k=(i+1)%cells,fx=smooth(u-i)
    field[y*size+x]+=weight*mix(mix(grid[row+i],grid[row+k],fx),mix(grid[next+i],grid[next+k],fx),fy)
   }
  }
 }
 const h=(x,y)=>field[(y&(size-1))*size+(x&(size-1))]
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=4*(y*size+x)
  pixels[i]=255*clamp(.5+5*(h(x-1,y)-h(x+1,y)))
  pixels[i+1]=255*clamp(.5+5*(h(x,y-1)-h(x,y+1)))
  pixels[i+2]=255*clamp(.5+h(x,y))
  pixels[i+3]=255*sample()
 }
 gl.activeTexture(gl.TEXTURE0)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.generateMipmap(gl.TEXTURE_2D)
}

function linkShaders(vertexSource,fragmentSource){
 const result=gl.createProgram()
 function attach(type,src){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,src);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(result,sh)
  gl.deleteShader(sh)
 }
 attach(gl.VERTEX_SHADER,vertexSource)
 attach(gl.FRAGMENT_SHADER,fragmentSource)
 gl.bindAttribLocation(result,0,'p')
 gl.linkProgram(result)
 if(!gl.getProgramParameter(result,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(result))
 return result
}

// Encode orthographic depth into two channels, including on WebGL 1
// devices without depth textures. Only the local settlement casts shadows.
function createSunMap(){
 const size=min(innerWidth<760?1024:1536,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE))
 const pass=linkShaders(`
 attribute vec3 p;
 uniform vec3 origin;
 uniform mat3 lightView;
 void main(){gl_Position=vec4(lightView*(p-origin),1.);}
 `,`
 precision highp float;
 void main(){
  float z=gl_FragCoord.z*255.;
  gl_FragColor=vec4(floor(z)/255.,fract(z),0.,1.);
 }`)
 const transform=gl.getUniformLocation(pass,'lightView'),origin=gl.getUniformLocation(pass,'origin')
 const frame=gl.createFramebuffer()
 gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
 gl.activeTexture(gl.TEXTURE1)
 const texture=gl.createTexture()
 gl.bindTexture(gl.TEXTURE_2D,texture)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
 for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST)
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
 const depth=gl.createRenderbuffer()
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
 gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size)
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
 const ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.bindRenderbuffer(gl.RENDERBUFFER,null)
 gl.activeTexture(gl.TEXTURE0)
 return (scene,sun,center)=>{
  const strength=smooth((dot(sun,center)-.045)*4)
  if(!ready||!strength)return
  const x=mul(unit(cross(abs(sun[1])>.94?[1,0,0]:[0,1,0],sun)),2)
  const y=cross(sun,x)
  const matrix=[0,1,2].flatMap(i=>[x[i],y[i],-sun[i]])
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
  gl.viewport(0,0,size,size)
  gl.clearColor(1,1,1,1)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.disable(gl.DITHER)
  gl.useProgram(pass)
  gl.uniformMatrix3fv(transform,false,matrix)
  gl.uniform3fv(origin,center)
  for(const [buffer,count,casts] of scene)if(casts){
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
   gl.vertexAttribPointer(0,3,gl.FLOAT,false,40,0)
   gl.drawArrays(gl.TRIANGLES,0,count)
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.enable(gl.DITHER)
  gl.viewport(0,0,screen3.width,screen3.height)
  gl.clearColor(0,0,0,0)
  gl.useProgram(program)
  gl.uniformMatrix3fv(locations.lightView,false,matrix)
  gl.uniform2f(locations.shadows,strength,1/size)
 }
}

// The last pass fills only pixels beyond the terrain. At night the
// existing star field remains visible through the thin atmosphere.
function createSky(){
 const sky=linkShaders(`
 attribute vec2 p;
 uniform vec4 projection;
 uniform mat3 view;
 uniform bool closeView;
 varying vec3 ray;
 void main(){
  vec2 xy=p/projection.xy;
  vec3 q=closeView?vec3(xy,-1.):vec3(xy+projection.zw,0.);
  ray=q*view;
  gl_Position=vec4(p,1.,1.);
 }`,`
 precision highp float;
 uniform sampler2D rockMap;
 uniform vec3 sun,up;
 uniform bool closeView;
 uniform float dust,air;
 varying vec3 ray;
 void main(){
  vec3 dir=ray/max(length(ray),.000001);
  float toward=dot(dir,sun);
  if(!closeView){
   float d=max(.0,length(ray)-1.);
   float side=smoothstep(-.4,.75,toward);
   vec3 tint=mix(vec3(.29,.34,.57),vec3(1.,.55,.27),side);
   tint=mix(tint,vec3(.35,.68,1.),air);
   float glow=(.52*exp(-d*72.)+.19*exp(-d*12.))*(.32+.68*side);
   gl_FragColor=vec4(tint*glow,glow);
   return;
  }
  float solar=dot(sun,up);
  float day=smoothstep(-.22,.19,solar);
  float h=max(.0,dot(dir,up));
  vec3 zenith=mix(vec3(.19,.12,.27),vec3(.43,.36,.53),day);
  vec3 horizon=mix(vec3(.78,.28,.18),vec3(1.,.79,.55),day);
  vec3 sky=mix(horizon,zenith,smoothstep(.0,.68,h));
  vec3 east=normalize(cross(vec3(.0,1.,.0),up));
  vec2 uv=vec2(dot(dir,east),dot(dir,cross(up,east)))/(.14+h);
  float veil=texture2D(rockMap,uv*vec2(.06,.32)).b;
  float wisps=texture2D(rockMap,uv*vec2(.12,1.4)).b;
  float streaks=smoothstep(.44,.9,.76*veil+.24*wisps);
  sky+=vec3(.18,.13,.09)*streaks*smoothstep(.02,.24,h);
  float a=max(.0,1.-toward);
  sky=mix(sky,vec3(1.,.75,.48),.58*exp(-a*12.));
  sky=mix(sky,vec3(1.,.91,.78),.92*exp(-a*180.));
  sky=mix(sky,vec3(1.,.98,.91),1.-smoothstep(.00048,.0006,a));
  sky=mix(sky,vec3(.89,.46,.24),dust*(.58+.32*(veil-.5)*smoothstep(.0,.13,h)));
  float opacity=smoothstep(-.3,.04,solar);
  gl_FragColor=vec4(sky*opacity,opacity);
 }`)
 const quad=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,quad)
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const loc={}
 for(const key of ['projection','view','closeView','sun','up','dust','air'])loc[key]=gl.getUniformLocation(sky,key)
 return (matrix,projection,close,sun,axis,storm,air)=>{
  gl.useProgram(sky)
  gl.uniformMatrix3fv(loc.view,false,matrix)
  gl.uniform4fv(loc.projection,projection)
  gl.uniform1i(loc.closeView,close?1:0)
  gl.uniform3fv(loc.sun,sun)
  gl.uniform3fv(loc.up,axis)
  gl.uniform1f(loc.dust,storm)
  gl.uniform1f(loc.air,air)
  gl.bindBuffer(gl.ARRAY_BUFFER,quad)
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
  gl.drawArrays(gl.TRIANGLES,0,3)
  gl.useProgram(program)
 }
}


let program,landBuffer,movingBuffer,drawSky,drawSunMap,drawQueue,locations={}
function initGL(){
 makeRegolith()
 makeMarkAtlas()
 drawSunMap=createSunMap()
 drawSky=createSky()
 program=linkShaders(`
 attribute vec3 p,n,c;
 attribute float glow;
 uniform mat3 view;
 uniform vec4 projection,eye;
 uniform vec3 siteAxis;
 uniform vec2 airflow;
 varying vec3 surface,normal,color;
 varying vec3 info;
 void main(){
  surface=p;
  color=c;
  normal=n;
  float range=0.;
  if(eye.w>0.){
   vec3 v=view*(p-eye.xyz);
   range=-v.z;
   gl_Position=vec4(v.xy*projection.xy,1.001*range-.004002,range);
  }else{
   vec3 q=view*p;
   gl_Position=vec4((q.xy-projection.zw)*projection.xy,-q.z*.28,1.);
  }
  float dust=0.;
  if(airflow.y>0.){
   float t=airflow.x;
   vec3 east=normalize(cross(vec3(0.,1.,0.),siteAxis));
   float x=dot(p,east),y=dot(p,cross(siteAxis,east));
   float cloud=.37+.11*sin(23.*y+4.*x-1.6*t+sin(7.*x-4.*t))+.09*sin(57.*y-5.*x+3.*t);
   dust=smoothstep(.72,.955,dot(normalize(p),siteAxis))*airflow.y*cloud;
  }
  info=vec3(range,dust,glow);
 }`,`
 precision highp float;
 uniform int padCount;
 uniform vec4 pads[11];
 uniform vec3 sunDir,siteAxis;
 uniform vec4 eye;
 uniform mat3 view,lightView;
 uniform vec2 shadows;
 uniform float atmosphere;
 uniform bool ground;
 uniform sampler2D rockMap,sunMap,markMap;
 varying vec3 surface,normal,color,info;

 float occlusion(float facing){
  if(shadows.x<=0.)return 0.;
  vec3 q=.5+.5*(lightView*(surface-siteAxis));
  if(any(lessThan(q,vec3(.001)))||any(greaterThan(q,vec3(.999))))return 0.;
  float depth=q.z-.00054-.00063*(1.-facing)/max(.18,facing);
  float mask=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec2 offset=vec2(float(i),float(j))*shadows.y;
   vec2 rg=texture2D(sunMap,q.xy+offset).rg;
   mask+=step(dot(rg,vec2(1.,1./255.)),depth);
  }
  return mask*shadows.x/9.;
 }

 // Blend three projections across the globe. Each slope lives in its
 // own projection plane so the sun lights the same land from any angle.
 vec4 terrainLayer(vec3 p,vec3 weights){
  vec3 x=texture2D(rockMap,p.yz).rgb-.5;
  vec3 y=texture2D(rockMap,p.zx).rgb-.5;
  vec3 z=texture2D(rockMap,p.xy).rgb-.5;
  return vec4(0.,x.rg,x.b)*weights.x+vec4(y.g,0.,y.rb)*weights.y+vec4(z.rg,0.,z.b)*weights.z;
 }
 void main(){
  vec3 up=surface/max(length(surface),.000001);
  vec3 V=eye.w>0.?normalize(eye.xyz-surface):vec3(view[0].z,view[1].z,view[2].z);
  vec3 N=normal/max(length(normal),.000001);
  vec3 base=color;
  float solar=dot(up,sunDir);
  float day=smoothstep(-.19,.25,solar);
  float dusk=1.-smoothstep(.0,.35,abs(solar));
  float local=smoothstep(.72,.955,dot(up,siteAxis));
  // Emission (0..1), dome (2), cab (3) or printed insignia (4).
  bool ink=info.z>3.5;
  float glass=ink?0.:step(1.5,info.z);
  float emit=ink?.44:(glass>0.?0.:info.z);
  if(ink)base=texture2D(markMap,color.xy).rgb*(1.-color.z);
  if(ground){
   vec3 weights=up*up;
   weights*=weights;
   weights/=dot(weights,vec3(1.));
   vec4 dunes=terrainLayer(up*1.72,weights);
   vec4 cliffs=terrainLayer(up*7.8+dunes.w*.052,weights);
   vec4 grit=terrainLayer(up*39.+cliffs.w*.027,weights);
   float ice=smoothstep(.84,.95,abs(up.y));
   float elevation=length(surface)-1.+.014*(base.r-.78);
   float green=atmosphere*smoothstep(-.011,.002,elevation);
   float lake=1.-smoothstep(-.0014,.0002,elevation+.012*(1.-atmosphere));
   float water=lake*(1.-ice)*smoothstep(.0,.6,atmosphere);
   vec3 ocean=mix(vec3(.04,.19,.38),vec3(.14,.66,.72),smoothstep(-.013,.002,elevation));
   base=mix(mix(base,vec3(.22,.54,.33),green*(1.-ice)),ocean,water);
   float terrain=1.-.84*water;
   float relief=.26+.29*smoothstep(.12,.42,abs(dunes.w));
   N=normalize(N+terrain*relief*(.65*dunes.xyz+.45*cliffs.xyz+.22*grit.xyz));
   float ridge=1.-smoothstep(.0,.115,abs(dunes.w+cliffs.w*.42+.035));
   float mineral=.14*dunes.w+.086*cliffs.w+.058*grit.w+.026*(ridge-.35);
   base+=terrain*mineral*vec3(1.,.82,.64);
   if(eye.w>0.){
    vec3 east=normalize(cross(vec3(0.,1.,0.),siteAxis));
    vec2 uv=vec2(dot(surface,east),dot(surface,cross(siteAxis,east)));
    vec4 sand=texture2D(rockMap,uv*vec2(13.,54.)+grit.w*.024);
    float ripple=sin(uv.y*950.+uv.x*290.+grit.w*4.+cliffs.w*7.);
    base+=terrain*(.068*(sand.b-.5)+.105*(sand.a-.5)+.012*ripple*(1.-smoothstep(.14,.28,info.x)));
   }
  }
  float sun=max(0.,dot(N,sunDir));
  float shade=occlusion(sun);
  float sky=.5+.5*dot(N,up);
  float height=smoothstep(.001,.018,length(surface)-1.);
  float direct=sun*(1.-.86*shade)*smoothstep(-.13,.14,solar);
  vec3 bounce=mix(vec3(.45,.295,.25),vec3(.399,.41,.49),sky);
  vec3 ambient=mix(vec3(.11,.155,.31),bounce,day);
  vec3 key=mix(vec3(1.,.49,.22),vec3(.86,.785,.65),smoothstep(.0,.68,solar));
  vec3 lit=base*(ambient+key*direct);
  lit+=base*dusk*vec3(.31,.065,.018);
  lit+=local*(1.-day)*vec3(.048,.067,.12);
  float edge=1.-clamp(dot(N,V),0.,1.);
  if(!ground){
   vec3 H=(V+sunDir)/max(.000001,length(V+sunDir));
   float spec=max(0.,dot(N,H));
   lit+=base*height*local*(1.-day)*vec3(.37,.38,.43);
   lit+=vec3(.96,.85,.67)*pow(spec,36.)*.37*direct;
   lit+=vec3(.135,.19,.25)*pow(edge,4.)*(.23+.77*day)*height;
   if(glass>0.){
    vec3 refl=reflect(-V,N);
    float h=dot(refl,up);
    vec3 tint=mix(vec3(.035,.07,.17),vec3(.085,.29,.49),day);
    vec3 skyline=mix(vec3(.13,.28,.5),vec3(1.,.82,.62),day);
    float hills=.035*sin(21.*refl.x)+.011*sin(59.*refl.y);
    vec3 env=mix(skyline,tint,smoothstep(.0,.82,h));
    if(info.z>2.5)env*=.48;
    h+=hills;
    env=mix(vec3(.022,.061,.126),env,smoothstep(-.09,.025,h));
    lit=base*(.34+.35*day+.22*direct)+env*(.51+.43*edge);
    lit+=vec3(1.,.95,.83)*(pow(spec,380.)+.42*pow(spec,45.))*day*(1.-shade);
    lit+=vec3(.36,.8,.98)*pow(edge,3.)*.52;
   }
   lit=mix(lit,base,emit);
  }else{
   float pool=0.,contact=0.;
   for(int i=0;i<11;i++){
    if(i>=padCount)break;
    vec3 d=(surface-pads[i].xyz)/pads[i].w;
    contact=max(contact,1.-smoothstep(.59,1.66,dot(d,d)));
    pool+=1.-smoothstep(.36,4.6,dot(d,d));
   }
   lit*=1.-.45*contact;
   lit+=vec3(.47,.218,.065)*pool*(.86+.25*base.r)*(1.-day);
   if(eye.w==0.){
    float rim=1.-clamp(dot(up,V),0.,1.);
    vec3 air=mix(vec3(.11,.12,.25),vec3(.92,.54,.28),day);
    air=mix(air,vec3(.19,.62,.96),atmosphere);
    lit+=air*(.56*pow(rim,3.)+.66*pow(rim,12.));
   }
  }
  vec3 fog=mix(vec3(.39,.21,.23),vec3(.95,.60,.34),day);
  lit=mix(lit,fog,info.y*(1.-.55*emit));
  vec3 horizon=mix(vec3(.18,.16,.29),vec3(1.,.711,.48),day);
  float haze=smoothstep(.10,.99,info.x);
  gl_FragColor=vec4(mix(lit,horizon,haze*.88),1.);
 }`)
 gl.useProgram(program)
 for(const key of ['view','projection','eye','sunDir','siteAxis','airflow','atmosphere','padCount','pads[0]','ground','shadows','lightView'])locations[key]=gl.getUniformLocation(program,key)
 gl.uniform1i(gl.getUniformLocation(program,'sunMap'),1)
 gl.uniform1i(gl.getUniformLocation(program,'markMap'),2)
 for(const key of ['p','n','c','glow']){
  locations[key]=gl.getAttribLocation(program,key)
  gl.enableVertexAttribArray(locations[key])
 }
 gl.enable(gl.DEPTH_TEST)
 gl.depthFunc(gl.LEQUAL)
 gl.clearColor(0,0,0,0)
 landBuffer=gl.createBuffer();movingBuffer=gl.createBuffer()
}
function submit(buffer,count,casts=true){
 if(drawQueue){drawQueue.push([buffer,count,casts]);return}
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 for(const [k,size,off] of [['p',3,0],['n',3,12],['c',3,24],['glow',1,36]])gl.vertexAttribPointer(locations[k],size,gl.FLOAT,false,40,off)
 gl.drawArrays(gl.TRIANGLES,0,count)
}
