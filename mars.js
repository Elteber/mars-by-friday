'use strict'
// World space is a unit sphere. Local frames use east, north and outward.
const screen3=$('planet')
const gl=screen3.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true})
const sites=[
 {name:tr('Равнина Элизиум'),short:tr('Элизиум'),lon:-.31,lat:.045,perk:tr('−2 сола'),text:tr('на каждый грузовой рейс'),product:'food'},
 {name:tr('Северный ледник'),short:tr('Ледник'),lon:.41,lat:.81,perk:tr('−3 млн'),text:tr('на добычу воды'),product:'water'},
 {name:tr('Лавовая трубка'),short:tr('Трубка'),lon:.62,lat:-.46,perk:tr('−3 млн'),text:tr('на строительство тоннеля'),product:'oxygen'},
 {name:tr('Плато Фарсида'),short:tr('Фарсида'),lon:-.88,lat:.81,perk:tr('−2 млн'),text:tr('на солнечные панели'),product:'oxygen',discount:0},
 {name:tr('Кратер Эллада'),short:tr('Эллада'),lon:-.63,lat:-.74,perk:tr('−2 млн'),text:tr('на жилой купол'),product:'water',discount:4},
 {name:tr('Долина Маринер'),short:tr('Маринер'),lon:1.04,lat:.24,perk:tr('−2 млн'),text:tr('на ферму'),product:'food',discount:2}
]
const {sin,cos,sqrt,abs,min,max,exp,PI,hypot,floor}=Math,TAU=2*PI
const clamp=(x,a=0,b=1)=>max(a,min(b,x))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=x=>(x=clamp(x),x*x*(3-2*x))
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t]
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>mul(a,1/(sqrt(dot(a,a))||1))
const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const axis=(lon,lat)=>[sin(lon)*cos(lat),sin(lat),cos(lon)*cos(lat)]
const basis=(lon,lat)=>({x:[cos(lon),0,-sin(lon)],y:axis(lon,lat+PI/2),z:axis(lon,lat)})
const point=(b,x,y,z)=>add(add(mul(b.x,x),mul(b.y,y)),mul(b.z,z))
function baseFrame(x,y,z){return {x,y,z}}
function twist(b,a){return baseFrame(add(mul(b.x,cos(a)),mul(b.y,sin(a))),add(mul(b.y,cos(a)),mul(b.x,-sin(a))),b.z)}
function onSphere(b,x,y){
 const z=unit(point(b,x,y,1)), east=unit(cross(b.y,z))
 return baseFrame(east,cross(z,east),z)
}
for(const v of sites)v.b=basis(v.lon,v.lat)
const colors=new Map()
function rgb(n){
 if(typeof n!=='number')return n
 if(!colors.has(n))colors.set(n,[(n>>16)/255,(n>>8&255)/255,(n&255)/255])
 return colors.get(n)
}
// Batched triangle stream, static for terrain and rebuilt for vehicles.
let mesh=new Float32Array(4000000),cursor=0,landCount=0
function vertex(p,n,c,e){
 if(cursor+10>mesh.length){const grown=new Float32Array(mesh.length*2);grown.set(mesh);mesh=grown}
 mesh[cursor++]=p[0];mesh[cursor++]=p[1];mesh[cursor++]=p[2]
 mesh[cursor++]=n[0];mesh[cursor++]=n[1];mesh[cursor++]=n[2]
 mesh[cursor++]=c[0];mesh[cursor++]=c[1];mesh[cursor++]=c[2];mesh[cursor++]=e
}
function tri(a,b,c,col,e=0,n=null){
 const normal=n||unit(cross(sub(b,a),sub(c,a))),color=rgb(col)
 vertex(a,normal,color,e);vertex(b,normal,color,e);vertex(c,normal,color,e)
}
function quad(a,b,c,d,col,e=0){
 const n=unit(cross(sub(b,a),sub(d,a)))
 tri(a,b,c,col,e,n);tri(a,c,d,col,e,n)
}
function box(o,b,w,d,h,col,e=0){
 const x=mul(b.x,w/2),y=mul(b.y,d/2),z=mul(b.z,h/2)
 const a=sub(sub(sub(o,x),y),z),u=add(a,mul(x,2)),v=add(u,mul(y,2)),q=add(a,mul(y,2))
 const r=mul(z,2),A=add(a,r),U=add(u,r),V=add(v,r),Q=add(q,r)
 quad(A,U,V,Q,col,e);quad(q,v,u,a,col,e)
 quad(a,u,U,A,col,e);quad(u,v,V,U,col,e);quad(v,q,Q,V,col,e);quad(q,a,A,Q,col,e)
}
function tube(a,b,r,R,col,num=10,e=0,cap=true){
 const axis=unit(sub(b,a)),x=unit(cross(axis,abs(axis[1])>.9?[1,0,0]:[0,1,0])),y=cross(axis,x)
 let u=add(a,mul(x,r)),v=add(b,mul(x,R))
 const curved=num>=12&&R>0,tilt=curved?mul(axis,(r-R)/(hypot(...sub(b,a))||1)):null
 let last=curved?unit(add(x,tilt)):null
 for(let i=1;i<=num;i++){
  const t=TAU*i/num,n=add(mul(x,cos(t)),mul(y,sin(t))),p=add(a,mul(n,r)),q=add(b,mul(n,R))
  if(curved){
   const next=unit(add(n,tilt)),c=rgb(col)
   vertex(u,last,c,e);vertex(p,next,c,e);vertex(q,next,c,e)
   vertex(u,last,c,e);vertex(q,next,c,e);vertex(v,last,c,e)
   last=next
  }else if(R===0)tri(u,p,b,col,e);else quad(u,p,q,v,col,e)
  if(cap){if(R)tri(b,v,q,col,e,axis);if(r)tri(a,p,u,col,e,mul(axis,-1))}
  u=p;v=q
 }
}
const rod=(a,b,r,col,e=0)=>tube(a,b,r,r,col,6,e,false)
function ring(o,b,r,width,col,e=0,num=40,arc=1){
 let a=add(o,mul(b.x,r)),u=add(o,mul(b.x,r-width))
 for(let i=1;i<=num;i++){
  const t=TAU*i/num*arc,v=point(b,cos(t),sin(t),0),q=add(o,mul(v,r)),w=add(o,mul(v,r-width))
  quad(a,q,w,u,col,e);a=q;u=w
 }
}
const noiseValues=Float32Array.from({length:65536},()=>rand()*2-1)
function noise(x,y,z){
 const at=(floor(x)+113*floor(y)+337*floor(z))&65535
 const u=smooth(x-floor(x)),v=smooth(y-floor(y)),w=smooth(z-floor(z))
 function row(k){return mix(noiseValues[k&65535],noiseValues[(k+1)&65535],u)}
 return mix(mix(row(at),row(at+113),v),mix(row(at+337),row(at+450),v),w)
}
const terrainSeed=randState
function terrain(){
 randState=terrainSeed
 const craters=[]
 for(let i=0;i<82;i++){
  const center=axis(rand()*TAU,Math.asin(rand()*2-1)),r=.047+.109*rand()**3
  craters.push([center,r,1/(r*r)])
 }
 for(const [lon,lat,r] of [[-.83,.49,.155],[-.53,-.57,.14],[.09,.44,.091],[.95,.11,.14],[-1.2,-.12,.096]]){
  craters.push([axis(lon,lat),r,1/r**2])
 }
 function sample(p){
  const [x,y,z]=p
  const f=k=>noise(k*x,k*y,k*z)
  const n=f(3)+.48*f(6)+.14*f(13)+.04*f(22)
  const cut=abs(y+.235+.14*sin(x*4)+.034*sin(x*15)+.025*f(9))
  const canyon=smooth((.08-cut)*15)*smooth((z-.4)*4)
  const ridge=max(0,n-.19)**1.55
  let h=n*.014+ridge*.02-.023*canyon,basin=0
  for(const [q,r,factor] of craters){
   const d=(2-2*dot(p,q))*factor*(1+.11*f(22))
   if(d<1.9){
    const bowl=smooth((.9-d)*2.7),lip=exp(-((d-.91)**2)*20)
    h+=r*(lip*.076-.15*bowl);basin+=.24*lip-.23*bowl
   }
  }
  let dist=1
  for(const v of sites)dist=min(dist,2-2*dot(p,v.b.z))
  const flatten=smooth((dist-.177)/.136)
  const glacier=1-smooth(((2-2*dot(p,sites[1].b.z))-.02)/.105+.14*f(9))
  const ice=max(glacier*.44,smooth((abs(y)+n*.06+f(12)*.032-.872)*14))
  const dune=sin(31*y+8*x+3*n+1.6*f(6))
  const strata=.091*smooth((n+.23)*12)+.045*smooth((n+.025)*17)-.065
  const light=clamp(.52+.245*n+.09*f(8)+.035*dune+strata+basin*.72-canyon*.34)
  let c=blend(rgb(0x75332c),rgb(0xffa767),light)
  c=blend(c,blend(rgb(0x9996a3),rgb(0xeee0ca),light),ice)
  return {p:mul(p,1+h*flatten),c,n:p,dist}
 }
 // Adjacent faces share a colour and tangent-derived normal at each
 // vertex. Both orbital and close-up views use the same continuous surface.
 const w=384,h=192,rows=[]
 for(let j=0;j<=h;j++){
  const lat=PI*(j/h-.5)
  const row=Array.from({length:w},(_,i)=>sample(axis(i*TAU/w,lat)))
  rows.push(row)
 }
 for(let j=1;j<h;j++)for(let i=0;i<w;i++){
  const row=rows[j],v=row[i]
  const ew=sub(row[(i+1)%w].p,row[(i+w-1)%w].p)
  const ns=sub(rows[j+1][i].p,rows[j-1][i].p)
  v.n=unit(blend(v.n,unit(cross(ew,ns)),.84))
 }
 function face(a,b,c){
  for(const v of [a,b,c])vertex(v.p,v.n,v.c,0)
 }
 for(let j=1;j<=h;j++)for(let i=0;i<w;i++){
  const prev=rows[j-1],row=rows[j],k=(i+1)%w
  if(j>1)face(prev[i],prev[k],row[i])
  if(j<h)face(row[i],prev[k],row[k])
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,landBuffer)
 gl.bufferData(gl.ARRAY_BUFFER,mesh.subarray(0,cursor),gl.STATIC_DRAW)
 landCount=cursor/10;cursor=0;mesh=new Float32Array(560000)
}
// Machines and habitats. All dimensions below are relative to the planet.
const hull=0xfff4db,blue=0x20324b,iron=0x697b89,amber=0xff862a,cyan=0x85ffff,black=0x151825
function kit(frame,o){
 const pt=(x,y,z)=>add(o,point(frame,x,y,z))
 const block=(x,y,z,w,d,h,col,e=0)=>box(pt(x,y,z),frame,w,d,h,col,e)
 const round=(z,h,r,R,col,num=14,e=0)=>tube(pt(0,0,z),pt(0,0,z+h),r,R,col,num,e)
 return {pt,block,round}
}
function satellite(b,center=mul(b.z,1.22)){
 const {pt,block,round}=kit(b,center)
 block(0,0,0,.063,.068,.053,hull)
 for(const side of [-1,1]){
  block(side*.105,0,0,.14,.065,.009,iron)
  for(let i=0;i<4;i++)for(let j of [-1,1])
   block(side*(.055+i*.032),j*.015,0,.029,.026,.012,0x3257a1,.28)
  // Keep the solar cells clear. The central bus carries the identification.
  block(side*.034,0,0,.012,.034,.017,amber)
  paintMark('stardrink',pt(0,side*.0342,0),mul(b.x,-side),b.z,48)
  if(surfaceCam?.obj.satellite){
   for(const y of [-.031,.031])block(side*.105,y,0,.14,.003,.014,hull)
   for(let j=0;j<4;j++)block(side*(.055+j*.032),0,.0062,.0013,.058,.0006,0x709ad1)
   for(const y of [-.022,.022])block(side*.032,y,0,.003,.009,.045,graphite)
   block(side*.032,0,.015,.003,.03,.004,cyan,.9)
  }
 }
 paintMark('stardrink',pt(0,0,-.0267),mul(b.x,-1),b.y,57,51)
 round(.025,.027,.009,.038,hull);round(.052,.006,.034,.002,iron)
 if(surfaceCam?.obj.satellite){
  round(.026,.005,.017,.017,graphite)
  round(.05,.002,.038,.038,amber,28)
  for(let j=0;j<3;j++)rod(pt(.036*cos(TAU*j/3),.036*sin(TAU*j/3),.052),pt(0,0,.074),.001,graphite)
 }
 block(0,0,.068,.009,.009,.024,amber)
}
function rocket(b,height,thrust,t,center=mul(b.z,1.005+height)){
 const {pt,round}=kit(b,center)
 round(.012,.018,.016,.011,black)
 round(.026,.012,.022,.023,blue)
 round(.038,.085,.023,.023,hull,20)
 round(.048,.011,.0234,.0234,amber,20)
 round(.118,.014,.023,.022,blue,20)
 round(.132,.025,.022,.014,hull,20)
 round(.157,.017,.014,.002,hull,20)
 for(let j=0;j<4;j++){
  const a=TAU*(j+.5)/4,dx=cos(a),dy=sin(a)
  const p=(r,h)=>pt(dx*r,dy*r,h)
  const w=point(b,-dy*.002,dx*.002,0)
  const A=p(.022,.082),B=p(.043,.008),C=p(.018,.031)
  for(const sign of [-1,1]){
   const k=mul(w,sign)
   tri(add(A,k),add(B,k),add(C,k),amber,.25,mul(unit(w),sign))
  }
  quad(sub(A,w),add(A,w),add(B,w),sub(B,w),hull)
  rod(p(.019,.046),p(.042,.003),.0025,blue)
  box(p(.042,.002),b,.011,.011,.004,black)
  rod(p(.022,.125),p(.023,.125),.004,cyan,1)
 }
 for(let i=0;i<4;i++){
  const face=twist(b,i*PI/2)
  const mark=(key,h,w,d)=>paintMark(key,add(center,point(face,0,-.02325,h)),face.x,face.z,w,d,23.25)
  mark(i%2?'balcon':'spacekeks',.096,31,31)
  mark(i%2?'spacekeks':'balcon',.071,32,8)
 }
 if(thrust>0){
  const length=(.077+.015*sin(54*t))*thrust
  tube(pt(0,0,.013),pt(0,0,-length),.015,0,amber,12,1)
  tube(pt(0,0,.011),pt(0,0,-length*.63),.016,0,0xffef99,12,1)
 }
}
function dock(b){
 const {pt,round,block}=kit(b,b.z)
 round(-.003,.005,.063,.061,iron,48);round(.002,.001,.056,.056,blue,48)
 ring(pt(0,0,.00325),b,.029,.0009,iron,0,56)
 for(const i of [-1,1])block(i*.011,0,.0034,.005,.033,.00032,hull,.36)
 block(0,0,.0034,.019,.005,.00032,hull,.36)
 for(let j=0;j<16;j++){
  const k=kit(twist(b,j*PI/8),b.z)
  k.block(0,.044,.00335,.0016,j%4?.004:.01,.00035,amber,.63)
 }
 ring(pt(0,0,.0032),b,.05,.0024,hull)
 paintMark('spacekeks',pt(0,-.037,.0038),b.x,b.y,38,9.5)
 for(let i=0;i<8;i++){
  const a=i*PI/4
  block(.057*cos(a),.057*sin(a),.004,.005,.005,.004,0xffd681,1)
 }
}
function buildHabitat(b,id,progress,crew){
 const {pt,block,round}=kit(b,b.z)
 const p=clamp(progress),stage=smooth(p*3),up=smooth((p-.21)*1.5)
 const r=id===4?.052:id===-1?.041:.038

 if(p>.015&&p<.95){
  const high=.008+.047*sin(PI*p)
  for(let k=0;k<6;k++){
   const x=r*cos(k*TAU/6),y=r*sin(k*TAU/6)
   rod(pt(x,y,0),pt(x,y,high),.0014,amber)
  }
  ring(pt(0,0,high),b,r+.001,.0035,0xffc257,.8,6)
 }
 round(-.004,.01*stage+.0003,r,r*.94,iron)
 if(stage>.5)round(.003,.004*stage,r*.86,r*.86,blue)
 if(up===0)return
 const h=.039*up
 if(id===0){
  for(let i of [-1,1])for(let j of [-1,1]){
   const x=i*.025,y=j*.016
   block(x,y,.007+h*.25,.005,.005,h*.5,hull)
   block(x,y,.008+h*.5,.047,.03,.004,hull)
   for(let a=-1;a<=1;a++)for(let k of [-1,1])
    block(x+a*.014,y+.0066*k,.0105+h*.5,.013,.012,.002,0x1b437b,.23)
  }
 }else if(id===2||id===4){
  const color=id===2?0x109672:0x116caa
  round(.007,h*.38,r*.84,r*.84,hull,48)
  const z=.007+h*.38
  // A continuous ellipsoid under the structural arches. Material 2
  // selects coated glass, keeping the reflection smooth across panes.
  const radius=r*.81,rows=16,cols=64
  const pane=(a,t)=>({
   pos:pt(radius*cos(t)*cos(a),radius*cos(t)*sin(a),z+h*sin(t)),
   normal:unit(point(b,h*cos(t)*cos(a),h*cos(t)*sin(a),radius*sin(t)))
  })
  let last
  for(let j=0;j<=rows;j++){
   const row=Array.from({length:cols},(_,i)=>pane(i*TAU/cols,j*PI/(2*rows)))
   if(j)for(let i=0;i<cols;i++){
    const k=(i+1)%cols
    const c=blend(rgb(color),rgb(0x9fecff),.12*j/rows+.055*((floor(i/4)+floor((j-1)/4))%2))
    const emit=p=>vertex(p.pos,p.normal,c,2)
    emit(last[i]);emit(last[k]);emit(row[i])
    if(j<rows){emit(row[i]);emit(last[k]);emit(row[k])}
   }
   last=row
  }
  for(let i=0;i<16;i++){
   const a=i*PI/8
   const q=t=>pane(a,t*PI/32).pos
   for(let j=0;j<15;j++)rod(q(j),q(j+1),i%2?.00034:.00088,i%2?iron:hull)
  }
  ring(pt(0,0,z),b,r*.87,.009,blue)
 
 }else if(id===1){
  for(const x of [-.014,.014]){
   const a=(z)=>pt(x,0,z)
   tube(a(.007),a(.007+h),.013,.013,hull,12)
   tube(a(.007+h*.6),a(.007+h*.75),.0132,.0132,0x2197c5,12)
   tube(a(.007+h),a(.007+h*1.15),.013,.006,iron,12)
  }
  rod(pt(-.015,.01,.025*up),pt(.015,.01,.025*up),.004,blue)
 }else if(id===3){
  block(0,.01,h*.56,.061,.041,h,0x815044)
  block(0,-.008,h*.55,.05,.015,h,hull)
  block(0,-.017,h*.46,.037,.005,h*.86,black)
  block(0,-.02,h*.87,.03,.003,.003,0xffce65,1)
  for(const x of [-.014,.014])rod(pt(x,-.018,.007),pt(x,-.041,.001),.002,iron)
 }else if(id===-1){
  round(.006,h*.75,.032,.032,hull,32)
  round(.006+h*.41,h*.21,.0326,.0326,blue,32)
  round(.006+h*.75,h*.18,.032,.024,amber)
  round(.006+h*.93,h*.45,.017,.017,hull)
  round(.006+h*1.38,h*.62,.0017,.0017,iron)
  block(.012,0,.006+h*1.85,.024,.002,h*.27,0xff5d2f,.55)
  for(let i=0;i<8;i++)block(.032*cos(i*PI/4),.032*sin(i*PI/4),.006+h*.51,.005,.005,.003,crew?0xffd277:cyan,1)
 }else{
  block(0,0,.006+h*.38,.053,.041,h*.76,hull)
  block(0,0,.006+h*.8,.057,.044,.005,id===8?amber:iron)
  block(0,-.021,.006+h*.33,.039,.006,h*.66,blue)
  block(0,-.025,.006+h*.55,.033,.003,.003,cyan,1)
  if(id===6&&p<1){
   const q=pt(0,0,.006+h*.8)
   rod(q,add(q,mul(b.z,h*.66)),.003,iron)
   tube(add(q,mul(b.z,h*.66)),add(q,point(b,.013,.005,h*.93)),.005,.028,hull,14)
  }
 }
}
function worker(b,clock,working,accent,jam=null){
 if(!makingIcon&&obscuresTarget(b.z,.009))return
 const start=cursor
 buildWorker(b,clock,working,accent,jam)
 if(makingIcon)return
 // Match the robots to the height of the pressure suits.
 for(let i=start;i<cursor;i+=10)for(let k=0;k<3;k++){
  mesh[i+k]=b.z[k]+(mesh[i+k]-b.z[k])*.5
 }
}
function buildWorker(b,clock,working,accent,jam){
 const {pt,block}=kit(b,b.z)
 const stride=working?0:sin(clock),bend=working?.003*(1+sin(clock)):.001*abs(stride)
 const hip=.015-bend
 block(0,0,hip+.007,.011,.016,.014,hull)
 paintMark('optiminus',pt(.00565,0,hip+.007),b.y,b.z,12)
 block(-.006,0,hip+.006,.006,.013,.011,accent)
 block(-.009,0,hip+.008,.001,.009,.005,blue)
 block(-.0096,0,hip+.008,.001,.006,.001,cyan,.85)
 paintMark('optiminus',pt(-.0102,0,hip+.0065),mul(b.y,-1),b.z,9)
 const head=jam===null?block:kit(twist(b,jam*.91),b.z).block
 head(.002,0,hip+.019,.013,.016,.011,hull)
 const helmet=jam===null?b:twist(b,jam*.91)
 paintMark('optiminus',add(b.z,point(helmet,.002,0,hip+.02465)),helmet.y,mul(helmet.x,-1),11)
 head(.008,0,hip+.019,.003,.014,.007,black)
 head(.01,0,hip+.019,.001,.009,.002,jam===null?cyan:0xff352a,1)
 if(jam!==null)head(0,0,hip+.025,.008,.009,.003,0xff352a,1)
 for(let side of [-1,1]){
  const y=side*.005,step=stride*side,lift=working?0:max(0,side*cos(clock))*.004
  const foot=pt(.006*step,y,.002+lift),knee=pt(.004+.003*step,y,hip*.53+lift)
  rod(pt(0,y,hip),knee,.0034,iron);rod(knee,foot,.003,hull)
  box(foot,b,.01,.006,.004,black)
  block(0,side*.009,hip+.011,.008,.004,.006,accent)
  const jerk=jam*side
  const elbow=jam===null?pt(working?.007:-.005*step,y*2.15,hip+.004):pt(.003,y*3,hip+.01+jerk*.007)
  const hand=jam===null?pt(working?.017:.003-.009*step,y*2,working?hip+.006+.004*cos(clock):hip-.003):pt(.007,y*3.4,hip+.012+jerk*.015)
  rod(pt(0,y*1.7,hip+.012),elbow,.003,hull);rod(elbow,hand,.0027,iron)
  if(working&&side>0){
   const weld=add(hand,point(b,.012,0,-.005))
   rod(hand,weld,.0012,cyan,1)
   box(weld,b,.004,.004,.004,0xfff779,1)
   for(let i=0;i<5;i++){
    const a=(clock*.29+i*.373)%1
    box(add(weld,point(b,-.009*a,.012*sin(i*4)*a,.019*a-.03*a*a)),b,.0016,.0016,.0016,0xffbd4d,1)
   }
  }
 }
}
// Plan a shipment in site coordinates. Returning to the base never moves the
// plan, even when the camera was moved between two placements.
let draft={},editing=null,preview=null,notice='',convoy=null
let localTime=11,wind=0
let moving=null,priorEdit=null,paused=false,rate=1,stormAge=0
const buildingName=id=>id===5?tr('Жилой модуль'):id===6?tr('Антенна StarDrink'):id===7?tr('Гараж'):id===8?tr('Мастерская'):depotName(id)
const planIds=()=>moving===null?load.filter(k=>draft[k]):[moving]
function beginMove(id){
 if(!canMove()||flight||s.site<0||over(s)||!s.layout[id]||moving!==null)return
 hideCargo();pickMove=false
 inspect(null)
 priorEdit=editing;moving=id
 draft[id]=s.layout[id].slice()
 edit(id);syncView();updatePlanner()
 screen3.focus({preventScroll:true})
}
function endMove(commit){
 if(moving===null)return
 const id=moving,pos=draft[id]
 if(commit){
  if(validSpace({...s.layout,...draft},id,pos)||dist2d(pos,s.layout[id])<.001)return
  const layout={...s.layout,[id]:pos.slice()}
  // Keep the entire depot and any cargo being hauled. Roads, stops and
  // paths are regenerated, without granting a production tick.
  const next=createConvoy(layout,convoy.depot,structuredClone(convoy.cars))
  next.remainder=convoy.remainder
  convoy=next
  s.layout=layout
  s.history.push({move:id,to:pos.slice(),at:s.life.elapsed})
  s.log=buildingName(id)+tr(' на новом месте. Маршруты обновлены, запасы сохранены.')
 }
 delete draft[id];moving=null;editing=priorEdit;priorEdit=null;preview=null;notice=''
 render()
 screen3.focus({preventScroll:true})
}
$('cancelMove').onclick=()=>endMove(false)
$('applyMove').onclick=()=>endMove(true)
document.addEventListener('keydown',e=>{if(e.key==='Escape')endMove(false)})
$('pause').onclick=()=>{
 if(flight||over(s)||moving!==null)return
 paused=!paused;render()
}
$('rate').onclick=()=>{
 if(s.campaign?.limit)return
 rate=rate===1?2:rate===2?4:1
 writeIfChanged('rate',rate+'×')
}
const meterNodes={}
for(const item of vitals){
 const gauge=document.createElement('div')
 gauge.className='tank'
 gauge.style.setProperty('--tone','#'+goods[item].color.toString(16))
 gauge.innerHTML='<div><span>'+goods[item].name+'</span><b></b></div><i><span></span></i>'
 $('gauges').append(gauge)
 meterNodes[item]={gauge,value:gauge.querySelector('b'),bar:gauge.querySelector('i span')}
}
function lifePanel(){
 if(!convoy)return
 const {depot}=convoy
 let urgent=null,deadline=Infinity,low=false,empty=false
 for(const item of vitals){
  const node=meterNodes[item]
  const bounded=secondsLeft(depot,item)
  const left=secondsLeft(depot,item,s.crew)
  const shortage=s.crew>0&&left<=.00001
  const risk=s.crew>0&&left<=12
  const riskTime=left+lifeRules[item].grace-s.life.empty[item]
  if(risk&&riskTime<deadline){urgent=item;deadline=riskTime}
  low||=risk;empty||=shortage
  node.gauge.classList.toggle('priority',depot.urgent===item)
  node.gauge.classList.toggle('low',risk)
  node.gauge.classList.toggle('empty',shortage)
  node.bar.style.width=Math.min(100,bounded*100/storageSeconds).toFixed(1)+'%'
  const value=s.crew?Math.ceil(Math.max(0,left-1e-8))+tr(' с'):Math.round(bounded*100/storageSeconds)+'%'
  if(node.value.textContent!==value)node.value.textContent=value
  node.gauge.title=tr('В куполе ')+stockOf(depot,4,item).toFixed(1)+tr(' ед. · расход ')+(lifeRules[item].rate*s.crew/100).toFixed(2)+tr(' ед./с')
 }
 const losses=s.life.lost
 $('lifeTotal').hidden=!losses
 if(losses)writeIfChanged('lifeTotal',tr('Погибло — ')+losses+tr(' · последний дефицит — ')+goods[s.life.lastCause].name.toLowerCase())
 let msg=s.crew?tr('Запас в куполе при текущем расходе · время симуляции'):has(s,4)?tr('Заполняем купол до высадки. Роверы везут припасы.'):tr('Для хранения припасов нужен купол. Ферма даст еду и кислород.')
 if(low)msg=goods[urgent].name+tr(' · запас на ')+Math.ceil(secondsLeft(depot,urgent,s.crew))+tr(' с. Проверь путь ')+(urgent==='water'?tr('от скважины'):tr('от фермы'))+tr(' к куполу.')
 if(empty){
  const cause=vitals.filter(k=>s.life.empty[k]>0).sort((a,b)=>(lifeRules[a].grace-s.life.empty[a])-(lifeRules[b].grace-s.life.empty[b]))[0]||urgent
  const grace=lifeRules[cause].grace-s.life.empty[cause]
  msg=goods[cause].name+tr(' · запас исчерпан. ')+(grace>0?tr('До потерь ')+Math.ceil(grace)+tr(' с.'):tr('Жители погибают!'))+tr(' Сократи маршрут.')
 }
 if(empty&&s.mode==='learn')msg=tr('Резерв спасает жителей. Сблизь ферму, скважину и купол. Счётчик пойдёт с нуля.')
 if(s.mode==='survival'&&s.cities&&!empty&&!low)msg=tr('Жители')+' · '+s.crew
 else if(s.cities&&s.mode!=='survival')msg=empty?tr('Рост столицы приостановлен. Восстанови снабжение купола.'):low?msg:tr('Запасы центрального купола · 100 жителей')
 if(over(s))msg=won(s)?tr('45 секунд без перебоев. Колония автономна.'):s.log
 else if(moving!==null)msg=tr('Выбери новую точку и подтверди перенос.')
 else if(paused)msg=tr('Пауза · ')+msg
 $('warning').className=moving!==null?'':empty?'empty':low?'low':''
 writeIfChanged('warning',msg)
 if(s.cities)cityHUD()
 else writeIfChanged('people',s.crew+' / 100')
 if(!s.cities&&s.crew===100&&!over(s))trialCoach()
 writeIfChanged('testTime',Math.floor(s.life.stable)+' / '+trialDuration+tr(' с'))
 $('testBar').value=s.life.stable
}
function activeStorm(){
 // A final landing has no next launch to clear the forecast. Let its
 // dust front pass instead of imposing a permanent slowdown.
 return s.site>=0&&!over(s)&&storm(s)&&(s.crew<100||stormAge<15)
}
function fieldVisible(){
 return !flight&&!networkOpen&&!airOpen&&(!surfaceCam||s.frontier?.event>=0)&&!cargoOpen&&editing===null&&!pickMove&&!roadDraft&&!fleet.open&&!$('building').open
}
function advanceLiving(dt,alertsVisible=fieldVisible()){
 if(!convoy||dt<=0||over(s))return
 const slowed=activeStorm()&&!has(s,6)
 const duration=slowed&&s.crew===100?min(dt,max(0,15-stormAge)):dt
 if(s.crew===100)stormAge+=dt
 advanceBase(s,convoy,duration,slowed ? .5 : 1,alertsVisible)
 if(duration<dt)advanceBase(s,convoy,dt-duration,1,alertsVisible)
}
function updateFlightLife(elapsed){
 if(!flight||flight.first)return
 const through=clamp(elapsed/flight.duration)*flight.transit
 advanceLiving(max(0,through-flight.simulated))
 flight.simulated=through
}

function clearDraft(){draft={};editing=null;preview=null;notice=''}
function resetBase(){
 roadDraft=null;inspect(null);selectedCar=0;moving=null;priorEdit=null;paused=false;rate=1;stormAge=0;convoy=null;localTime=11;wind=0;clearDraft()}
function connectBase(){
 stormAge=0
 const remainder=convoy?.remainder||0
 convoy=createConvoy(s.layout,convoy?.depot||newDepot(),convoy?.cars)
 convoy.remainder=remainder
 if(s.turn===0)localTime=11
}
function edit(id){
 editing=id;preview=null;notice=''
 home()
 goal.zoom=innerWidth<=760?2.54:2.69
 dirty=true
 if(innerWidth<=890)requestAnimationFrame(()=>$('view').scrollIntoView({block:'center'}))
}
function prepareOrder(id){
 for(const k of Object.keys(draft))if(!load.includes(+k))delete draft[k]
 for(const k of load)if(!s.layout[k]&&!draft[k]){
  const layout={...s.layout,...draft}
  const plan=plannedLayout(layout)
  draft[k]=plan?.[k]||suggest(layout,k)
  if(!draft[k]){
   delete draft[k]
   load=load.filter(n=>n!==k)
   s.log=tr('Не хватает места. Перенеси одну из построек ближе к границе площадки.')
  }
 }
 const available=load.filter(k=>draft[k])
 if(available.length)edit(available.includes(id)?id:available[0])
 else clearDraft()
}
function siteMessage(){
 const hint=$('siteHint')
 hint.hidden=!!roadDraft||editing===null||!!flight
 if(hint.hidden)return
 hint.classList.toggle('error',!!notice)
 hint.textContent=notice||buildingName(editing)+tr(' · укажи место на поверхности')
}
function updatePlanner(){
 const keys=planIds()
 $('applyMove').disabled=moving===null||dist2d(draft[moving],s.layout[moving])<.001
 $('planner').hidden=!keys.length||moving!==null
 $('planList').replaceChildren()
 $('plotNames').replaceChildren()
 for(const id of keys){
  const btn=document.createElement('button')
  btn.textContent='⌖  '+buildingName(id)
  btn.setAttribute('aria-pressed',String(id===editing))
  btn.onclick=()=>{edit(id);updatePlanner();screen3.focus({preventScroll:true})}
  $('planList').append(btn)
  const tag=document.createElement('span')
  tag.dataset.id=id
  tag.classList.toggle('selected',editing===id)
  tag.textContent=buildingName(id)
  $('plotNames').append(tag)
 }
 screen3.classList.toggle('placing',editing!==null&&!flight)
 siteMessage()
}
function cursorPoint(x,y){
 const rect=screen3.getBoundingClientRect()
 const pr=project(camera,rect.width,rect.height)
 const u=pr.x+(x-rect.left-rect.width/2)/pr.radius
 const v=pr.y-(y-rect.top-rect.height/2)/pr.radius
 if(u*u+v*v>1)return null
 const ray=point(pr.b,u,v,sqrt(max(0,1-u*u-v*v)))
 const b=site().b,depth=dot(b.z,ray)
 if(depth<=0)return null
 return [dot(b.x,ray)/depth,dot(b.y,ray)/depth]
}
function hoverAt(pos,commit=false){
 if(editing===null||flight)return
 const layout={...s.layout,...draft}
 preview=pos
 notice=validSpace(layout,editing,pos)
 if(commit&&!notice){
  layout[editing]=pos
  if(!roomForRest(layout))notice=tr('Нужно больше места для остальных зданий')
  else{
   draft[editing]=pos.slice();preview=null
   const keys=planIds(),next=keys[keys.indexOf(editing)+1]
   if(next!==undefined)editing=next
   updatePlanner()
   $('siteHint').textContent=moving!==null?tr('Новое место · подтверди перенос'):next===undefined?tr('Место выбрано · можно изменить до старта'):tr('Теперь укажи место для модуля «')+modules[next][0]+tr('»')
   dirty=true
   return
  }
 }
 siteMessage();dirty=true
}
function drawPlan(b,t){
 if(editing===null)return
 // A circle on the unit sphere at the edge of the buildable cap.
 const z=1/sqrt(1+yard*yard)
 ring(mul(b.z,z+.0017),b,yard*z,.0022,0xa7ffe6,.92,120)
 for(const id of planIds()){
  if(!draft[id])continue
  const spot=onSphere(b,...draft[id])
  const color=id===editing?0x7affd9:0xffcd88
  const {pt}=kit(spot,spot.z)
  const r=footprint(id)
  ring(pt(0,0,.002),spot,r,.004,color,1)
  if(id===editing)ring(pt(0,0,.003),spot,r+.008+.003*sin(t*4),.002,color,1)
 }
 if(preview&&dist2d(preview,origin)<.4){
  const spot=onSphere(b,...preview)
  ring(mul(spot.z,1.003),spot,footprint(editing),.004,notice?0xff4343:0xffffff,1)
 }
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let selected=0,flight=null,clock3=0,last=0,pausedAt=0,dirty=true
let camera={lon:0,lat:.15,zoom:1},goal={...camera}
const choosing=()=>s.site<0&&!flight
const site=()=>sites[flight?flight.next.site:s.site<0?selected:s.site]
function home(){
 if(airOpen){closeAir();return}
 if(networkOpen){closeNetwork(false);syncMode()}
 if(surfaceCam)leaveSurface()
 const v=site()
 goal=choosing()?{lon:0,lat:.15,zoom:1}:{lon:v.lon,lat:v.lat,zoom:innerWidth<=760?3.05:2.86}
}
function magnify(multiplier){
 releaseIncidentCamera()
 if(airOpen&&panorama){goal.zoom=clamp(goal.zoom*multiplier,.8,5);return}
 if(airOpen){zoomAir(multiplier>1);return}
 if(networkOpen)return
 if(surfaceCam)return surfaceZoom(multiplier)
 if(canExplore()&&goal.zoom*multiplier>8.5)return enterSurface(closestSubject())
 goal.zoom=clamp(goal.zoom*multiplier,.72,8.5)
}
function steer(dx,dy){
 releaseIncidentCamera()
 if(surfaceCam)return turnSurface(dx,dy)
 goal.lon-=dx
 goal.lat=clamp(goal.lat+dy,-1.535,1.535)
}
function project(cam,w,h,live=true){
 const tilt=.63*smooth((cam.zoom-1.25)/2)
 const b=basis(cam.lon,cam.lat-tilt)
 const mobile=innerWidth<=760&&!(innerHeight<=590&&innerWidth>innerHeight)
 const ratio=w/innerWidth
 if(live&&airOpen)return airProjection(b,cam,w,h,ratio,tilt)
 if(live&&networkOpen){
  const narrow=innerWidth<760&&innerHeight>innerWidth
  const side=!narrow&&innerHeight<600
  const size=side?min(w*.53,h*.8):min(w*.94,h*(narrow?.59:.71),max(h*.31,h-327*ratio))
  const radius=size*.367*cam.zoom
  return {b,radius,x:side?-w*.22/radius:0,y:side?.045*h/radius:-min(95*ratio,h*.117)/radius,w,h}
 }
 const orbital=choosing()&&live
 const docked=live&&cargoVisible()
 const side=docked&&!mobile?min(418,innerWidth*.4)*ratio:0
 // Leave the opening mission text and the launch command clear on short phones.
 const orbitScale=mobile?min(.415,h/w*clamp(.5-176/innerHeight,.15,.247)):min(.43,w/h*.272)
 const radius=min(w-side,h,docked&&mobile?h*.41:Infinity)*(orbital?orbitScale:.425)*cam.zoom
 const dx=orbital&&!mobile?.168*w:-side*.5
 const dy=orbital&&mobile?(innerHeight<=700?0:-.026*h):docked&&mobile?-.29*h:0
 const x=-dx/radius,y=sin(tilt)+.015*smooth(cam.zoom-1)+dy/radius
 return {b,radius,x,y,w,h}
}
function projectPoint(proj,vec){
 const {w,h,radius,b,y}=proj
 return [w/2+radius*(dot(vec,b.x)-proj.x),h/2-radius*(dot(vec,b.y)-y),dot(vec,b.z)]
}
const marks=[]
function choose(i,focus){
 if(airOpen){selectAir(i);return}
 if(duel||mode==='daily')return
 if(!choosing())return
 selected=i
 if(focus){
  const v=sites[i]
  goal={lon:v.lon,lat:v.lat,zoom:1}
 }
 syncView()
}
sites.forEach((v,i)=>{
 const btn=document.createElement('button'),marker=document.createElement('button')
 btn.className='site'
 btn.innerHTML='<i>0'+(i+1)+'</i><div><b>'+v.name+'</b><span><strong>'+v.perk+'</strong> '+v.text+'</span></div>'
 marker.innerHTML='<i>0'+(i+1)+'</i><span>'+v.short+'</span>'
 marker.setAttribute('aria-label',tr('Площадка ')+v.name)
 marker.onclick=()=>choose(i,false)
 btn.onclick=()=>choose(i,true)
 $('choices').append(btn);$('locations').append(marker)
 marks.push({btn,marker})
})
function syncView(){
 if(airOpen&&over(s))airOpen=false
 if(networkOpen&&over(s))closeNetwork(false)
 if(surfaceCam&&!canExplore())leaveSurface()
 dirty=true
 const active=!!flight
 refreshHUD()
 $('support').hidden=s.site<0||over(s)
 if(active||over(s)||s.site<0||editing!==null)inspect(null)
 $('simActions').hidden=moving!==null||!!roadDraft
 $('roadPanel').hidden=!roadDraft
 $('reposition').hidden=moving===null
 if(moving!==null)$('movingName').textContent=buildingName(moving)+tr(' · пауза')
 $('roadsBtn').disabled=$('manageFleet').disabled=$('pause').disabled=active
 $('rate').disabled=active||!!s.campaign?.limit
 $('pause').setAttribute('aria-pressed',String(paused))
 $('pause').setAttribute('aria-label',paused?tr('Продолжить'):tr('Пауза'))
 $('pause').title=paused?tr('Продолжить'):tr('Пауза')
 writeIfChanged('rate',rate+'×')
 $('atmosphere').hidden=s.site<0
 $('delivery').hidden=s.site<0
 if(s.site>=0)conditions(0)
 siteMessage()
 $('trial').inert=!!roadDraft;$('play').inert=active||moving!==null||!!roadDraft;$('landing').inert=active
 $('skip').hidden=$('flightStatus').hidden=!active
 $('center').title=choosing()?tr('Общий вид'):tr('К базе')
 $('panorama').hidden=!s.cities||!airOpen
 $('airPanel').hidden=!airOpen||panorama
 $('locations').hidden=panorama||!choosing()&&!airOpen
 $('plotNames').hidden=active||!!roadDraft||editing===null
 screen3.classList.toggle('placing',editing!==null&&!active)
 $('globe').hidden=choosing()
 syncMode()
 syncNetwork()
 marks.forEach(({btn,marker},i)=>{
  if(choosing()){
   marker.classList.remove('built','inhabited')
   marker.setAttribute('aria-label',tr('Площадка ')+sites[i].name)
   marker.querySelector('span').textContent=sites[i].short
  }
  btn.setAttribute('aria-pressed',String(selected===i))
  marker.setAttribute('aria-pressed',String((airOpen?airId:selected)===i))
 })
 if(active){
  $('source').textContent=tr('Посадочный модуль')
  $('log').textContent=site().name+' · '+(flight.first?tr('Развёртываем командный пункт.'):flight.cargo.map(i=>modules[i][0]).join(' · '))
 }
}
function startFlight(next,cargo){
 flight={next,cargo,simulated:0,transit:(next.day-s.day)/4,map:roads(next.layout),first:s.site<0,start:performance.now(),duration:7.6}
 preview=null;notice=''
 $('flightPhase').textContent=tr('Заход на посадку')
 $('flightLine').textContent=flightComment(flight)
 home()
 if(!reduced){camera={lon:site().lon,lat:site().lat,zoom:1.45};goal.zoom=innerWidth<=760?3.05:2.86}
 syncView()
 if(innerWidth<=890)$('view').scrollIntoView({block:'center'})
 if(reduced)completeFlight()
}
function completeFlight(){
 if(!flight||checkDeadline())return
 updateFlightLife(flight.duration)
 const {next,cargo,first}=flight
 flight=null
 if(extinct(s))return finish(s)
 if(!first){
  next.crew=s.crew;next.life=s.life
  if(cargo.includes(5))welcome(next,convoy.depot,50)
 }
 finish(next)
}
$('land').onclick=()=>{
 if(!choosing()||!gl)return
 if(!confirmCampaign())return
 const next=initial()
 next.site=selected
 next.scenario=duel?.world??expeditionWorld(seed)
 next.log=site().name+tr(' · База готова. Отправь энергию и воду вместе или выбери свой груз.')
 startFlight(next,[])
}
$('skip').onclick=completeFlight
$('center').onclick=home
$('globe').onclick=()=>{
 if(canExplore()&&!surfaceCam)openAir()
 else if(!flight&&!networkOpen)goal={lon:site().lon,lat:site().lat,zoom:1}
}
$('out').onclick=()=>magnify(.74)
$('in').onclick=()=>magnify(1/.74)
screen3.onwheel=e=>{e.preventDefault();magnify(exp(-clamp(e.deltaY*(e.deltaMode===1?18:1),-180,180)*.002))}
screen3.ondblclick=()=>{if(!surfaceCam)home()}
screen3.onkeydown=e=>{
 if(surfaceCam&&['Home','Escape'].includes(e.key)){leaveSurface();return}
 if(!roadDraft&&editing!==null&&!flight){
  const delta={KeyW:[0,.01],KeyS:[0,-.01],KeyA:[-.01,0],KeyD:[.01,0]}[e.code]
  if(delta||e.key==='Enter'){
   e.preventDefault()
   const p=preview||draft[editing]
   hoverAt(delta?[p[0]+delta[0],p[1]+delta[1]]:p,!delta)
   return
  }
 }
 const actions={ArrowLeft:()=>steer(-.18,0),ArrowRight:()=>steer(.18,0),ArrowUp:()=>steer(0,-.15),ArrowDown:()=>steer(0,.15),Home:home,'+':()=>magnify(1.25),'=':()=>magnify(1.25),'-':()=>magnify(.8)}
 if(actions[e.key]){e.preventDefault();actions[e.key]()}
}
const pointers=new Map()
function spacing(){
 const [a,b]=pointers.values()
 return a&&b?hypot(a.x-b.x,a.y-b.y):0
}
screen3.onpointerdown=e=>{
 if(e.button!==0)return
 releaseIncidentCamera()
 screen3.setPointerCapture(e.pointerId)
 // Pick on press, before the rover can drive away from the finger.
 const hit=networkOpen||airOpen?null:surfaceCam?surfaceHit(e):convoy&&!flight&&!over(s)&&(roadDraft||editing===null)?pickObject(e):null
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0,hit})
 if(pointers.size>1)for(const p of pointers.values())p.moved=100
}
screen3.onpointermove=e=>{
 const p=pointers.get(e.pointerId)
 if(!p){
  if(surfaceCam||networkOpen||airOpen)return
  if(e.pointerType!=='touch'){
   if(!roadDraft&&editing!==null)hoverAt(cursorPoint(e.clientX,e.clientY))
   else{
    const hit=convoy&&!flight&&!over(s)?pickObject(e):null
    screen3.classList.toggle('pickable',!!hit)
    screen3.title=hit?(hit.id!==undefined?buildingName(hit.id):tr('Ровер №')+(hit.car+1)):''
   }
  }
  return
 }
 const old=spacing(),dx=e.clientX-p.x,dy=e.clientY-p.y
 p.moved+=hypot(dx,dy)
 if((roadDraft||editing!==null)&&p.moved<6)return
 p.x=e.clientX;p.y=e.clientY
 if(preview){preview=null;notice='';siteMessage()}
 if(old>0&&pointers.size===2)magnify(spacing()/old)
 else if(surfaceCam)turnSurface(dx*.008,dy*.007)
 else{
  const scale=1/(.415*min(screen3.clientWidth,screen3.clientHeight)*camera.zoom)
  steer(dx*scale/max(.32,cos(goal.lat)),dy*scale)
 }
}
screen3.onpointerup=e=>{
 const p=pointers.get(e.pointerId)
 pointers.delete(e.pointerId)
 if(p&&p.moved<6&&!networkOpen&&!airOpen){
  if(surfaceCam){if(p.hit)focusSubject(p.hit);return}
  if((roadDraft||editing===null)&&!flight&&!over(s)&&s.site>=0){
   tapMap(e,p.hit)
  }else hoverAt(cursorPoint(e.clientX,e.clientY),true)
 }
}
screen3.onpointercancel=screen3.onlostpointercapture=e=>pointers.delete(e.pointerId)
screen3.onpointerleave=()=>{preview=null;notice='';siteMessage();dirty=true}
function routeStrip(b,path,color,lit){
 for(let i=1;i<path.length;i++){
  const a=path[i-1],d=path[i],length=dist2d(a,d),steps=Math.ceil(length/.018)
  const angle=Math.atan2(d[1]-a[1],d[0]-a[0])
  for(let k=0;k<steps;k++){
   const u=(k+.5)/steps
   const f=twist(onSphere(b,mix(a[0],d[0],u),mix(a[1],d[1],u)),angle)
   const {block}=kit(f,f.z)
   block(0,0,.0003,length/steps+.001,.026,.001,0x714338)
   for(const side of [-1,1])block(0,.009*side,.001,length/steps+.0008,.0022,.0007,0xb47c5b)
   if(lit||k%2===0)block(0,0,.0016,min(.006,length/steps),.002,.0008,color,lit?1:.55)
  }
 }
}
function pavedStrip(b,path,planned){
 const edge=planned?0xffbe6c:0x9fe0d9
 for(let i=1;i<path.length;i++){
  const a=path[i-1],d=path[i],length=dist2d(a,d),steps=Math.ceil(length/.022)
  const angle=Math.atan2(d[1]-a[1],d[0]-a[0])
  for(let k=0;k<steps;k++){
   const u=(k+.5)/steps
   const f=twist(onSphere(b,mix(a[0],d[0],u),mix(a[1],d[1],u)),angle)
   const {block}=kit(f,f.z)
   const z=planned?.005:.003
   block(0,0,z,length/steps+.003,.029,.0012,planned?0x73452b:0x233349)
   for(const side of [-1,1])block(0,.012*side,z+.0009,length/steps+.001,.0018,.0006,edge,.85)
   block(0,0,z+.001,min(.009,length/steps*.5),.002,.0008,planned?0xffdd97:0xe6f7ff,1)
  }
 }
}
function drawStreets(b){
 for(const line of convoy.map.lines){
  if(roadDraft?.line&&connects(line,roadDraft.from,roadDraft.to))continue
  pavedStrip(b,line.path,false)
 }
 if(!roadDraft)return
 const d=roadDraft
 if(d.line)pavedStrip(b,d.line,true)
 for(const {id,pos} of entries(s.layout)){
  const spot=onSphere(b,...pos),picked=id===d.from||id===d.to
  ring(mul(spot.z,1.005),spot,footprint(id)+.004,picked?.004:.0018,picked?0xffcc66:0xb4fff2,1)
 }
 for(const pos of d.points){
  const spot=onSphere(b,...pos)
  ring(mul(spot.z,1.009),spot,.012,.003,0xffd489,1)
 }
}
function road(b){
 if(!convoy)return
 for(const {id,pos} of entries(convoy.layout)){
  const stop=convoy.map.stop(id)
  const angle=Math.atan2(pos[1]-stop[1],pos[0]-stop[0])
  const f=twist(onSphere(b,...stop),angle)
  const {block,round,pt}=kit(f,f.z)
  block(.017,0,.001,.039,.017,.002,iron)
  round(.0001,.0013,.021,.021,blue,12)
  ring(pt(0,0,.0017),f,.020,.0016,hull,.6,12)
  for(const k of [-1,1])block(.01,k*.016,.003,.004,.003,.004,0xffbb60,1)
 }
 for(const {path,item} of convoy.paths)routeStrip(b,path,goods[item].color,false)
 for(const car of convoy.cars)if(car.route&&!car.paved)routeStrip(b,car.route,car.loaded?goods[car.task.item].color:hull,true)
 drawStreets(b)
}
function caravan(b){
 if(!convoy)return
 for(const [index,car] of convoy.cars.entries()){
  const f=twist(onSphere(b,...car.pos),car.angle)
  if(car.route&&car.wait<=0)gameSound.emit(car,'rover',f.z,.49/sqrt(convoy.cars.length),car.paved?1.13:.94,index*.38%1)
  if(surfaceCam&&car!==convoy.cars[surfaceCam.obj.car]&&obscuresTarget(f.z,.026))continue
  const color=car.loaded?goods[car.task.item].color:iron
  if(car===convoy.cars[inspected])ring(mul(f.z,1.008),f,.034,.003,0x68ffdc,1)
  rover(f,-car.phase,color,car.loaded,car.paved?.0037:.0013)
 }
}
function travel(path,u){
 const distances=path.slice(1).map((v,i)=>dist2d(v,path[i]))
 let left=u*distances.reduce((a,v)=>a+v,0)
 for(let i=0;i<distances.length;i++){
  const d=distances[i]
  if(left<=d||i===distances.length-1){
   const a=path[i],b=path[i+1],f=clamp(left/(d||1))
   return [mix(a[0],b[0],f),mix(a[1],b[1],f),Math.atan2(b[1]-a[1],b[0]-a[0])]
  }
  left-=d
 }
 return [...path[0],0]
}
function writeIfChanged(id,value){if($(id).textContent!==value)$(id).textContent=value}
function trafficPanel(){
 if(!convoy)return
 const {cars,depot}=convoy
 writeIfChanged('shipped',tr('Доставлено · ')+depot.delivered)
 const g=depot.byItem
 writeIfChanged('stock',Object.keys(goods).filter(k=>g[k]).map(k=>goods[k].name+' '+g[k]).join(' · ')||tr('Первый рейс'))
 writeIfChanged('fleetCount',String(cars.length))
 const list=$('traffic')
 while(list.childElementCount>cars.length)list.lastChild.remove()
 cars.forEach((car,i)=>{
  let row=list.children[i]
  if(!row){
   row=document.createElement('button')
   row.innerHTML='<b></b><i></i><div></div><span></span>'
   row.onclick=()=>openFleet(i)
   list.append(row)
  }
  const task=car.task
  const label=tr('№')+(i+1)+(car.jobs.length?' ↗':'')
  const trip=task?goods[task.item].name+' · '+tripName(task):''
  const phase=(task?'· ':'')+tripPhase(car)
  const key=label+trip+phase
  if(row.dataset.last!==key){
   row.dataset.last=key
   row.children[0].textContent=label
   row.children[1].hidden=!task
   if(task)row.children[1].style.background=tone(task.item)
   row.children[2].textContent=trip
   row.children[3].textContent=phase
  }
  const disabled=!!flight||!!roadDraft||moving!==null||over(s)
  if(row.disabled!==disabled)row.disabled=disabled
 })
}
function conditions(dt){
 const active=s.site>=0
 const globalStorm=s.frontier?.active===1||s.campaign&&incidentActive(s.campaign,1)
 const stormNow=active&&(activeStorm()||globalStorm)
 const shield=has(s,6)

 if(active){
  if(networkOpen)networkReport()
  if(airOpen)airReport()
  if(s.cities)commandTick()
  else frontierHUD()
  localTime=(localTime+dt*.375)%24
  trafficPanel()
  carDetails()
  lifePanel()
  supplyPanel()
 }
 wind=clamp(wind+dt*(stormNow ? .65 : -.55))
 const hour=floor(localTime),minutes=floor(localTime*60)%60
 const icon=hour>=6&&hour<18?'☀':'☾'
 writeIfChanged('sundial',icon+' '+String(hour).padStart(2,'0')+':'+String(minutes).padStart(2,'0')+'  ↷')
 writeIfChanged('weather',globalStorm?incidentTitle(1):!stormNow?tr('Ясно'):shield?tr('Буря · связь есть'):tr('Буря · скорость 50%'))
 $('weather').classList.toggle('dust',stormNow)
}
$('sundial').onclick=()=>{
 localTime=(localTime+6)%24
 dirty=true
}
function lighting(t,live){
 const bound=!choosing()&&live&&!airOpen
 const v=site(),phase=(localTime-12)*TAU/24
 const light=s.cities&&airOpen&&cityNight?unit([-.45,.2,-1]):s.cities&&!live?unit([-.94,.72,.48]):bound?unit(point(v.b,sin(phase),.4,cos(phase))):live?unit([-.94,.72,.48]):unit(point(v.b,-.48,.5,.75))
 gl.uniform3fv(locations.sunDir,light)
 gl.uniform3fv(locations.siteAxis,v.b.z)
 gl.uniform2f(locations.airflow,t%1024,bound?wind:0)
 return light
}
function nightLights(b){
 const night=1-smooth((cos((localTime-12)*TAU/24)+.2)*2.5)
 if(night<.02)return
 for(const {id,pos} of entries(s.layout)){
  if(id===port||hiddenInFront({id}))continue
  const spot=onSphere(b,...pos),{pt,block}=kit(spot,spot.z)
  const r=footprint(id)
  const bandRadius=id===-1?.032:id===2||id===4?r*.8:r*.58
  if(id===2||id===4||id===-1)ring(pt(0,0,id===-1?.025:.0225),spot,bandRadius+.003,.003,0xffdf96,night,24)
  for(const sign of [-1,1]){
   const x=sign*r*.68,y=-r*.77
   block(x,y,.007,.002,.002,.014,blue)
   block(x,y,.015,.004,.004,.004,0xffe491,night)
   ring(pt(x,y,.0015),spot,.009,.0015,0xffaa44,night*.7,10)
  }
 }
}
function dustGusts(b,t){
 if(wind<.02)return
 for(let i=0;i<180;i++){
  const x=((i*.618+t*(.39+.083*(i%4)))%1-.5)*1.13
  const y=.5*sin(i*84.2)+.04*sin(8*x+t*2+i)
  const f=onSphere(b,x,y)
  const h=.046+.04*sin(t*3+i*8)
  const size=wind*(.0007+.0003*(i%7))
  box(mul(f.z,1+h),f,size*6,size*.75,size,0xe3a16d,.28)
 }
}
const patrolSize=()=>s.base.includes(8)?4:2
function patrol(i,t,glitch){
 const a=TAU*i/patrolSize()+.54
 const drift=glitch?0:.36*sin(t*1.17+i)
 const walking=cos(t*1.17+i)
 const angle=glitch?a:a+drift+(abs(walking)<.36?PI:Math.sign(walking)*PI/2)
 const pos=[s.layout[hub][0]+.071*cos(a+drift),s.layout[hub][1]+.071*sin(a+drift)]
 return {angle,pos,working:abs(walking)<.36}
}
function colony(t,seconds){
 const b=site().b
 const faults=incidentScene()
 const f=flight,first=f&&f.first
 const arrival=f?seconds:100
 const cargo=f?f.cargo:[]
 const old=s.base
 const landed=arrival>2.8
 const baseReady=!first||arrival>3.1
 const progress=smooth((arrival-4.1)/2.75)
 const pad=s.layout[port],padFrame=onSphere(b,...pad)
 if(!first||landed)dock(padFrame)
 if(!f&&convoy&&old.includes(4)&&!convoy.depot.grounded)drawShipment(padFrame,convoy.depot)
 if(baseReady){
  road(b)
  const building=id=>habitat(onSphere(b,...s.layout[id]),id,id===hub&&first?progress:1,s.crew,
   faults.find(v=>v.id===id&&(v.hit||v.returning&&v.time<v.workEnd))?.kind)
  building(hub)
  for(const id of old)building(id)
  if(s.crew>0)building(5)
  if(!f&&!roadDraft)drawPlan(b,t)
  if(pickMove)drawMoveTargets(b)
  nightLights(b)
  if(!first)caravan(b)
  if(!f&&s.crew>0)residents(b)
  gameSound.impacts(b,faults)
  drawIncidents(b,faults)
 }
 dustGusts(b,t)
 if(f){
  const fall=clamp(1-(arrival-.25)/2.55),alt=fall*fall*.75
  const exit=smooth((arrival-6.37)/1.23)
  const craft=onSphere(b,pad[0]-.88*fall**3+exit*.31,pad[1]+.35*fall**3)
  rocket(craft,alt+exit*1.1,clamp(fall*16+exit*17),t)
  const thrust=clamp(fall*9+exit*12)
  if(thrust)gameSound.emit(f,'engine',mul(craft.z,1+alt+exit*1.1),thrust*1.75*(1-.95*exit),.84+.24*fall+.35*exit)
  if(landed&&!f.touchedDown){
   f.touchedDown=true
   gameSound.emit(null,'impact',padFrame.z,.51,1.21)
  }
  const dust=clamp((arrival-2)/.8)*clamp((3.75-arrival)/.95)
  if(dust)for(let k=0;k<34;k++){
   const a=k*2.39,r=.025+.096*(arrival-2)*(.54+(k%7)/14)
   const d=onSphere(padFrame,r*cos(a),r*sin(a))
   const size=dust*(.002+.003*(k%5))
   box(mul(d.z,1+size),twist(d,a),size*1.5,size,size,0xebab76)
  }
  if(landed){
   const targets=first?[-1]:cargo
   targets.forEach((id,j)=>{
    const [x,y]=f.next.layout[id]
    const p=smooth((arrival-4.1-.22*j)/2.7)
    if(id!==-1&&p>0&&!(id===5&&s.crew))habitat(onSphere(b,x,y),id,p,f.next.crew)
    const approach=smooth((arrival-3.05-.12*j)/1.36)
    const retreat=smooth((arrival-6.74)/.86)
    for(let k=0;k<(first?2:1);k++){
     const u=mix(approach,0,retreat)
     const [px,py,angle]=travel(f.map.path(port,id),u)
     const pos=onSphere(b,px,py+k*.026)
     const working=approach>.985&&retreat<.035
     const direction=Math.atan2(y-py-k*.026,x-px)
     const heading=angle+(retreat>0?PI:0)
     if(working&&k===0)gameSound.emit('assembly'+id,'weld',pos.z,.93/sqrt(targets.length),1+j*.08,j*.26)
     worker(twist(pos,working?direction:heading),t*14+j,working,amber)
    }
   })
  }
 }else{
  const glitch=faults.find(v=>v.kind===5&&v.hit)
  for(let i=0;i<patrolSize();i++){
   const {pos,angle,working}=patrol(i,t,glitch)
   const f=twist(onSphere(b,...pos),angle)
   if(glitch)faultyWorker(f,glitch.time,i)
   else worker(f,t*11+i,working,i%2?amber:cyan)
  }
 }
}
function display(cam,t,seconds,markers=true,liveAudio=false){
 const w=screen3.width,h=screen3.height
 const close=surfaceCam&&markers
 const pr=close?surfaceProjection(w,h):project(cam,w,h,markers)
 const {b,radius,y}=pr
 if(liveAudio)gameSound.begin(pr)
 gl.viewport(0,0,w,h)
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 const matrix=[b.x[0],b.y[0],b.z[0],b.x[1],b.y[1],b.z[1],b.x[2],b.y[2],b.z[2]]
 const projection=[2*radius/w,2*radius/h,pr.x||0,y||0]
 gl.uniformMatrix3fv(locations.view,false,matrix)
 gl.uniform4fv(locations.projection,projection)
 if(close)gl.uniform4f(locations.eye,...pr.eye,1)
 else gl.uniform4f(locations.eye,0,0,0,0)
 const sun=lighting(t,markers)
 // Build just once. The sun and camera share all static and moving meshes.
 drawQueue=[]
 cursor=0
 const tracking=close&&surfaceCam.obj.satellite
 if(tracking)satellite(pr.target,pr.center)
 else if(close)drawLandscape()
 if(!choosing())colony(t,seconds)
 if(choosing()){
  const plane=twist(basis(0,.15),.41)
  const orbit=baseFrame(plane.x,point(plane,0,-.32,.9474),point(plane,0,-.9474,-.32))
  const theta=.94+t*.063
  const p=point(orbit,cos(theta),sin(theta),0)
  const tangent=point(orbit,-sin(theta),cos(theta),0)
  satellite(twist(baseFrame(tangent,orbit.z,p),-.48))
  ring([0,0,0],orbit,1.22,.0024,0xa48a80,.8,256)
 }else if(has(s,6)&&!close&&!airOpen&&cam.zoom<1.6)constellation(t,networkOpen&&markers)
 if(convoy?.depot.air&&!close&&!networkOpen)drawAir(cam,markers)
 if(s.cities)drawCities(close)
 if(liveAudio)gameSound.end()
 gl.bindBuffer(gl.ARRAY_BUFFER,movingBuffer)
 gl.bufferData(gl.ARRAY_BUFFER,mesh.subarray(0,cursor),gl.DYNAMIC_DRAW)
 submit(movingBuffer,cursor/10)
 const scene=drawQueue
 drawQueue=null
 if(s.site>=0&&(close||cam.zoom>1.3)){
  drawSunMap(scene,sun,site().b.z)
  const lights=entries(s.layout).filter(item=>item.id!==port)
  gl.uniform4fv(locations['pads[0]'],new Float32Array(lights.flatMap(({id,pos})=>[...onSphere(site().b,...pos).z,footprint(id)])))
  gl.uniform1i(locations.padCount,lights.length)
 }
 const atmosphere=(s.campaign?.air||0)/100
 gl.uniform1f(locations.atmosphere,atmosphere)
 gl.uniform1i(locations.ground,1)
 gl.enable(gl.CULL_FACE)
 submit(landBuffer,landCount)
 gl.disable(gl.CULL_FACE)
 gl.uniform1i(locations.ground,0)
 gl.uniform1f(locations.atmosphere,0)
 gl.uniform1i(locations.padCount,0)
 for(const [buffer,count] of scene)submit(buffer,count)
 gl.uniform2f(locations.shadows,0,0)
 if(!tracking)drawSky(matrix,projection,close,sun,site().b.z,wind,atmosphere)
 if(!markers)return
 if(pickMove)positionTargets(pr)
 if(choosing()||airOpen)marks.forEach(({marker},i)=>{
  const [x,v,depth]=projectPoint(pr,sites[i].b.z)
  marker.hidden=depth<.09||x<0||x>w||v<0||v>h||airOpen&&airNear
  marker.style.left=(100*x/w)+'%';marker.style.top=(100*v/h)+'%'
 })
 if(!roadDraft&&!flight&&editing!==null)for(const tag of $('plotNames').children){
  const pos=draft[tag.dataset.id]
  const [x,v,depth]=projectPoint(pr,onSphere(site().b,...pos).z)
  tag.hidden=depth<.18||x<0||x>w||v<0||v>h
  tag.style.left=(100*x/w)+'%'
  tag.style.top=(100*v/h)+'%'
 }
 writeIfChanged('zoom',close?'':cam.zoom.toFixed(1)+'×')
 $('view').classList.toggle('close',cam.zoom>1.17)
}
function frame(now){
 if(document.hidden){last=0;requestAnimationFrame(frame);return}
 checkDeadline()
 const dt=last?clamp((now-last)/1000,0,.35):0
 last=now
 const elapsed=flight?(now-flight.start)/1000:0
 const delta=paused||$('building').open||$('shareBox').open||fleet.open||pickMove||roadDraft||moving!==null||over(s)?0:dt*(flight?1:rate)
 if(!reduced)clock3+=delta
 if(s.site>=0){
  const before=s.crew
  if(!over(s)){
   if(flight)updateFlightLife(elapsed)
   else advanceLiving(delta)
   if(over(s)){
    if(s.cities)endCampaign()
    flight=null
    finish(s)
   }else if(!flight&&before!==s.crew){
    s.log=tr('Потери из-за дефицита. Сократи путь до купола или купи ровер в автопарке.')
    render()
   }
  }
  conditions(delta)
  if(reduced&&delta)dirty=true
 }
 if(flight){
  if(elapsed>=flight.duration)completeFlight()
  else{
   const msg=elapsed<2.8?tr('Снижение'):elapsed<4.2?tr('Выгрузка техники'):elapsed<6.7?tr('Сборка модулей'):tr('Возврат ракеты')
   writeIfChanged('flightPhase',msg)
  }
 }
 const ratio=min(2,max(1.3,devicePixelRatio||1),1920/max(screen3.clientWidth,screen3.clientHeight))
 const w=Math.round(screen3.clientWidth*ratio),h=Math.round(screen3.clientHeight*ratio)
 if(w&&h){
  if(screen3.width!==w||screen3.height!==h){screen3.width=w;screen3.height=h;dirty=true}
  if(!updateIncidentCamera(dt)){
   goal.lon=camera.lon+Math.atan2(sin(goal.lon-camera.lon),cos(goal.lon-camera.lon))
   for(const k of ['lon','lat','zoom']){
    if(abs(camera[k]-goal[k])>.000001)dirty=true
    const speed=flight&&k==='zoom'&&elapsed<2.8?1.32:pointers.size?28:9
    camera[k]=mix(camera[k],goal[k],reduced?1:1-exp(-speed*dt))
   }
  }
  if(surfaceCam)updateSurface(dt)
  const audible=delta>0&&(flight||s.site>=0&&!over(s))
  gameSound.playing(!!audible)
  if(!reduced||dirty)display(camera,clock3,elapsed,true,audible)
  dirty=false
 }
 requestAnimationFrame(frame)
}
function portrait(c){
 const v=site(),w=screen3.width,h=screen3.height
 screen3.width=1210;screen3.height=1000
 display(s.cities?{lon:0,lat:.08,zoom:1}:{lon:v.lon,lat:v.lat,zoom:1},clock3,0,false)
 c.drawImage(screen3,56,245,968,800)
 screen3.width=w;screen3.height=h
 display(camera,clock3,0)
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)pausedAt=performance.now()
 else if(flight&&pausedAt)flight.start+=performance.now()-pausedAt
})
if(gl){
 initGL();terrain()
 screen3.addEventListener('webglcontextlost',event=>{event.preventDefault();$('problem').hidden=false})
 screen3.addEventListener('webglcontextrestored',()=>{
  cursor=0;staticMeshes.clear();initGL();terrain();dirty=true;$('problem').hidden=true
 })
}else{
 $('problem').hidden=false;$('land').disabled=true
}
