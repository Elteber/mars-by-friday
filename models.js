'use strict'
// Geometry for each completed building is uploaded once per location.
// Keep the animation buffer intact while a new site is being meshed.
const staticMeshes=new Map()
function staticModel(id,position,draw){
 const key=position.join('/')
 let saved=staticMeshes.get(id)
 if(saved?.key!==key){
  const buffer=saved?.buffer||gl.createBuffer()
  const pending=mesh,length=cursor
  mesh=new Float32Array(180000);cursor=0
  draw()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,mesh.subarray(0,cursor),gl.STATIC_DRAW)
  saved={buffer,count:cursor/10,key}
  staticMeshes.set(id,saved)
  mesh=pending;cursor=length
 }
 submit(saved.buffer,saved.count,id!=='hills')
}
const graphite=0x26303d,slate=0x44576b,glass=0x164264,seal=0x151f2c
const white=0xe6e6dd,signal=0xff6224,lemon=0xffce61,led=0xa4ffff
// Dimensions in thousandths of the globe radius.
function parts(b,o=b.z){
 const at=(x,y,z)=>point(b,x*.001,y*.001,z*.001).map((v,i)=>v+o[i])
 const panel=(x,y,z,w,d,h,c,e=0)=>box(at(x,y,z),b,w*.001,d*.001,h*.001,c,e)
 const cyl=(x,y,z,r,h,c,R=r,e=0,n=16)=>tube(at(x,y,z),at(x,y,z+h),r*.001,R*.001,c,n,e)
 const bar=(a,d,r,c,e=0)=>rod(at(...a),at(...d),r*.001,c,e)
 const line=(list,r,c,e=0)=>{for(let i=1;i<list.length;i++)bar(list[i-1],list[i],r,c,e)}
 return {at,panel,cyl,bar,line}
}
function habitationDoor(b,r){
 const {panel,line}=parts(b)
 panel(0,-r+3,11,18,12,17,slate)
 panel(0,-r-3,11,15,2,16,hull)
 panel(0,-r-4.1,10,11,1,13,graphite)
 for(const i of [-1,1]){
  panel(i*2.7,-r-4.7,10,5,1,12,iron)
  panel(i*2.7,-r-5.3,12,3,.4,3,glass)
  panel(i*7,-r-4,9,1,1,9,amber)
  line([[i*6,-r-4,4],[i*6,-r-4,8],[i*6,-r-11,6],[i*6,-r-11,1]],.45,amber)
 }
 panel(0,-r-4,18,19,6,2,graphite)
 panel(0,-r-7,17,10,1,1,led,1)
 for(let i=0;i<4;i++)panel(0,-r-5-2*i,4-1.1*i,11,2,1.3,iron)
}
function habitat(b,id,progress,crew,damage){
 if(!makingIcon&&hiddenInFront({id}))return
 if(progress<1){buildHabitat(b,id,progress,crew);return}
 const draw=()=>{
  buildHabitat(b,id,1,crew)
  decorateBuilding(b,id)
  if(damage!==undefined)scarBuilding(b,damage)
 }
 if(makingIcon)draw()
 else staticModel(id,[...b.z,id===hub&&crew>0,damage],draw)
 if(id===6)antenna(b,makingIcon||damage===2?-.45:clock3*.38,damage===2)
 if((id===hub||id===8)&&damage===undefined){
  const {cyl}=parts(b)
  cyl(id===hub?0:19,id===hub?0:15,id===hub?83.8:57,1.5,2,0xff4633,1.3,.65+.35*sin(clock3*5),8)
 }
}
function decorateBuilding(b,id){
 const {at,panel,cyl,bar,line}=parts(b)
 const r=id===hub?41:id===4?52:38
 markBuilding(b,id,r)
 cyl(0,0,1,r+1,2.4,graphite,r+1,0,32)
 for(let j=0;j<12;j++){
  const t=TAU*j/12
  const side=parts(twist(b,t))
  side.panel(0,-r,3,6,3,4,iron)
  if(j%3===0)side.panel(0,-r-1.6,3,4,.5,1.6,lemon,.88)
 }
 if(id===hub){
  cyl(0,0,7,33,3,slate,34,0,32)
  cyl(0,0,20,34,2,signal,34,0,32)
  cyl(0,0,30,35,3,white,35,0,32)
  cyl(0,0,34,36,2,graphite,36,0,32)
  for(let i=0;i<16;i++){
   const k=parts(twist(b,i*TAU/16))
   k.panel(0,-32.6,26,1.3,2,8,white)
   k.panel(5.8,-31.9,27,9,.6,3,0x3d8898,.5)
   k.panel(0,-30.8,14,1.3,3,9,iron)
   k.panel(0,-35,35,4,2,1.3,i%4?amber:led,.8)
   k.panel(0,-16.9,52,1,1,16,iron)
   if(i%2===0)k.bar([0,-29,36],[0,-18,46],.73,white)
  }
  cyl(0,0,45,18,2,graphite)
  cyl(0,0,57,18,4,slate,15)
  cyl(0,0,61,13,2,hull)
  cyl(0,0,63,5,5,signal,3)
  for(let j=0;j<3;j++){
   const t=j*TAU/3
   bar([14*cos(t),14*sin(t),60],[0,0,75],.32,graphite)
  }
  if(makingIcon)panel(7,-1.2,80,7,.6,2,hull)
  habitationDoor(b,33)
  for(const sign of [-1,1]){
   const k=parts(twist(b,sign*.77))
   k.panel(0,-33,12,11,7,12,slate)
   for(let j=0;j<4;j++)k.panel(0,-36.6,9+j*2,9,.8,1,black)
   k.panel(0,-33,19,12,8,1.7,hull)
  }
 }else if(id===0){
  for(const sign of [-1,1]){
   panel(sign*25,0,24,3,62,3,iron)
   line([[sign*32,-28,23],[sign*23,-21,6],[sign*15,-8,6]],1.7,slate)
   line([[sign*34,29,25],[sign*18,16,7],[sign*10,8,7]],1.2,amber)
  }
  for(const x of [-25,25])for(const y of [-16,16]){
   for(let j=-4;j<=4;j++)panel(x+j*4.65,y,31.12,.3,25,.25,0x79a8c9)
   for(let j of [-1,1])panel(x,y+j*13.8,30.1,46,1.2,2,white)
  }
  panel(0,-31,10,23,11,14,white)
  panel(0,-37,11,19,1,7,slate)
  for(let j=0;j<5;j++)panel(-7+3.5*j,-38,11,1.7,.5,4,led,.9)
 }else if(id===1){
  for(const x of [-14,14]){
   for(const z of [8,14,39,45])cyl(x,0,z,13.8,1.4,slate)
   cyl(x,0,52,6,2,blue)
   cyl(x,0,54,4,1.4,cyan,4,.6)
   line([[x,0,54],[x,0,59],[x*.65,0,63],[0,0,63]],1.6,iron)
   line([[x,-12,41],[x,-18,41],[x,-21,38],[x,-21,10],[0,-21,10]],1.5,0x49b8d5)
   for(let i of [-1,1])bar([x+6*i,-12,12],[x+6*i,-12,44],.6,iron)
  }
  panel(0,-23,10,15,10,12,slate)
  panel(0,-28.3,11,10,1,5,led,.7)
  cyl(0,0,6,4,56,iron)
  for(let j=0;j<8;j++)bar([-3,-14,9+j*5],[3,-14,9+j*5],.53,amber)
  for(const i of [-3,3])bar([i,-14,7],[i,-14,45],.65,amber)
 }else if(id===2||id===4){
  const green=id===2
  cyl(0,0,16,.86*r,6,slate,.86*r,0,32)
  for(let j=0;j<24;j++){
   const k=parts(twist(b,TAU*j/24))
   k.panel(0,-.856*r,18,r*.16,1.1,3.8,green?0x9dffc3:0xffde90,.83)
   if(j%3===0)k.panel(0,-.86*r,12,4,3.4,13,green?0x35bb81:amber)
  }
  for(let j=1;j<=4;j++){
   const a=j*3*PI/32,radius=.81*r*cos(a)
   cyl(0,0,21.56+39*sin(a),radius+.42,.56,white,radius+.42,.17,64)
  }
  for(let j=1;j<24;j++){
   const k=parts(twist(b,TAU*j/24))
   if(j%3)k.panel(0,-.846*r,11,.46,1.3,9,slate)
   else k.panel(0,-.89*r,16,2,1.2,1,led,.87)
  }
  cyl(0,0,60,8,2,slate,7)
  cyl(0,0,62,5,1.3,green?0x9efacc:led,4,.85)
  habitationDoor(b,.85*r)
  for(const sign of [-1,1]){
   const k=parts(twist(b,sign*1.1))
   k.panel(0,-.88*r,9,16,8,8,graphite)
   for(const i of [-1,1])k.cyl(4*i,-.9*r,9,3,7,white)
   k.panel(0,-.98*r,10,14,1,2,green?0x7dc759:amber)
  }
 }else if(id===3){
  for(const i of [-1,1]){
   panel(i*25,-15,23,7,12,36,iron)
   panel(i*25,-22,27,4,1,21,signal)
   panel(i*25,-22,14,4,1,3,lemon,1)
   for(let j=0;j<3;j++)bar([i*27,j*10-5,40],[i*27,j*10,49],1.4,slate)
  }
  panel(0,-13,43,65,21,6,graphite)
  for(let x=-27;x<=27;x+=6)panel(x,-23.7,43,3,.8,4,amber)
  for(let j=0;j<8;j++)panel(0,-18,8+j*3,35,1,1,slate)
  for(let j=0;j<4;j++)panel(0,-22-j*5,2,26,1,1,graphite)
  panel(0,14,43,54,21,3,iron)
  for(let i=-4;i<=4;i++)panel(i*5,14,45,2,18,3,blue)
 }else{
  const accent=id===8?amber:id===7?0xf05728:id===5?0x55c4dd:iron
  for(const sign of [-1,1]){
   panel(sign*25,0,21,6,46,32,slate)
   panel(sign*25,-24,24,4,2,21,accent)
   for(const j of [-1,0,1]){
    panel(sign*28,j*13,23,1,11,12,blue)
    panel(sign*28.7,j*13,25,1,9,5,led,.58)
   }
  }
  panel(0,-24,34,57,8,4,accent)
  if(id===5){
   panel(0,0,41,49,36,8,white)
   for(let j=-2;j<=2;j++)panel(j*9,-19,42,7,2,4,0xffdb94,.78)
   habitationDoor(b,22)
  }else if(id!==6){
   for(let i=0;i<6;i++)panel(0,-25,10+i*3,36,1.5,1.8,iron)
   panel(0,-26,27,37,2,2,lemon,1)
   for(const x of [-13,13]){
    cyl(x,1,40,9,3,blue)
    cyl(x,1,43,7,2,iron)
    for(let i=-2;i<=2;i++)panel(x+i*2.6,1,45,1.4,10,1,graphite)
   }
   if(id===8){
    cyl(19,15,40,3,17,slate)
    panel(-6,15,53,51,4,4,amber)
    bar([-30,15,54],[-30,15,39],.6,black)
   }
  }
 }
}
// The facade plates have a physical rim. Put them above entrances, clear of
// the shutters, greenhouse glazing, and the moving antenna.
const builderById={
 [port]:'spacekeks',[hub]:'whyai',0:'vesla',1:'snoring',2:'whyai',
 3:'snoring',4:'spacekeks',5:'neuroblink',6:'stardrink',7:'vesla',8:'optiminus'
}
function markBuilding(b,id,r){
 if(makingIcon)return
 const key=builderById[id],{at,panel}=parts(b)
 const front=(y,z,w)=>{
  panel(0,y,z,w+2.4,2.4,w/4+2,graphite)
  paintMark(key,at(0,y-1.3,z),b.x,b.z,w,w/4)
 }
 const roof=(x,y,z,w)=>paintMark(key,at(x,y,z),b.x,b.y,w)
 if(id===hub){
  for(let i=0;i<2;i++){
   const f=twist(b,.42+i*PI)
   paintMark(key,parts(f).at(0,-17.65,52),f.x,f.z,35,9,17.65)
  }
  for(const sign of [-1,1])paintMark('brok',at(12,-sign*1.12,78.15),mul(b.x,sign),b.z,10)
 }else if(id===0){
  front(-37,23,37)
  roof(0,0,31.5,23)
 }else if(id===1){
  for(const x of [-14,14]){
   for(const a of [Math.sign(x)*1.3,PI]){
    const f=twist(b,a)
    paintMark(key,parts(f,at(x,0,0)).at(0,-13.35,23),f.x,f.z,14,14,13.35)
   }
  }
  front(-23,21,33)
 }else if(id===2||id===4){
  front(-.85*r-4,24,36)
  for(const angle of [PI/2,-PI/2,PI]){
   const f=twist(b,angle)
   const radius=.86*r+2.4
   paintMark(key,parts(f).at(0,-radius,12),f.x,f.z,12,12,radius)
  }
  roof(0,0,63.5,9)
 }else if(id===3){
  front(-24,43,43)
  roof(0,-12,46.2,17)
 }else{
  front(-28,33,36)
  if(id===5)roof(0,0,45.2,30)
  else if(id===6)roof(15,-9,39.9,17)
  else roof(0,-12,39.9,14)
  paintMark(key,at(0,20.7,21),mul(b.x,-1),b.z,22)
 }
}
function antenna(b,angle,broken){
 const {at,cyl}=parts(b)
 const base=broken?24:40
 cyl(0,0,base,9,4,slate,7)
 cyl(0,0,base+4,4,14,hull)
 const f=twist(b,angle),q=at(0,0,base+16)
 const dish=baseFrame(f.x,point(f,0,.8,.6),point(f,0,-.6,.8))
 const {bar}=parts(dish,q)
 tube(q,add(q,mul(dish.z,.011)),.005,.028,hull,28)
 tube(add(q,mul(dish.z,.011)),add(q,mul(dish.z,.012)),.026,.025,iron,28)
 paintMark('stardrink',add(q,mul(dish.z,.0122)),dish.x,dish.y,34)
 for(let j=0;j<3;j++)bar([24*cos(j*TAU/3),24*sin(j*TAU/3),12],[0,0,34],.7,graphite)
 bar([0,0,32],[0,0,36],2.1,signal,1)
}
function rover(b,phase,color,loaded=false,lift=0){
 const {at,panel,line,bar}=parts(b,mul(b.z,1+lift))
 const detail=makingIcon||surfaceCam||camera.zoom>4.5
 const upgraded=s.campaign?.tech[1]>=2
 panel(0,0,10,37,21,6,graphite)
 panel(0,0,13,39,23,3,white)
 // Taper the nose, windshield and roof together along chamfered sections.
 function section(z,front,width,corner){
  return [[.2,-width+1],[1.2,-width],[front-corner,-width],[front-.28*corner,-width+.28*corner],
   [front,-width+corner],[front,width-corner],[front-.28*corner,width-.28*corner],
   [front-corner,width],[1.2,width],[.2,width-1]].map(([x,y])=>at(x,y,z))
 }
 let edge=section(14,18.5,10,2)
 function band(z,front,width,r,c,e=0){
  const next=section(z,front,width,r)
  for(let j=0;j<edge.length;j++){
   const k=(j+1)%edge.length
   quad(edge[j],edge[k],next[k],next[j],c,e)
  }
  edge=next
 }
 band(15,20,10.8,3,slate)
 band(17.6,20,10.8,3,signal)
 band(20,19,10.8,3,hull)
 band(20.6,18.9,10.6,3,seal)
 band(26.5,15,9.7,2.4,0x072841,3)
 band(27.1,15,9.8,2.4,graphite)
 band(27.7,15.4,10,2.6,hull)
 band(28.6,14,9,2,white)
 for(let j=1;j<edge.length-1;j++)tri(edge[0],edge[j],edge[j+1],white)
 panel(7,0,28.9,11,15,.8,slate)
 panel(7,0,29.3,10,14,.32,0x164278,.22)
 if(detail)for(let k=-2;k<=2;k++)panel(7,k*2.35,29.54,10,.12,.16,iron)
 paintMark('vesla',at(7.4,0,29.75),b.y,mul(b.x,-1),12)
 panel(20.1,0,12,2,21,3,iron)
 panel(21,0,12,1,13,2,seal)
 panel(20,0,16.3,1,10,3.8,graphite)
 if(detail)for(let j=0;j<3;j++)panel(20.54,0,15+j*1.1,.2,9,.35,iron)
 panel(-10,0,16,19,20,4,slate)
 for(let i of [-1,1]){
  const y=i*10.4
  panel(19.85,i*7.1,16.6,1.4,4,3.2,seal)
  panel(20.6,i*7.1,16.8,.33,3.6,1.4,0xfff8bf,1)
  panel(20.6,i*7.1,15.55,.33,3.6,.47,amber,1)
  panel(-19.55,i*7,14,1,6,2,0xff412a,1)
  panel(7,y,16,13,1.2,2,signal)
  panel(7,i*11.2,17.4,8,1,6.2,graphite)
  paintMark(upgraded?'cyberduck':'vesla',at(7,i*11.8,17.4),mul(b.x,-i),b.z,6.1)
  bar([1,y,20],[1,i*9.5,27],.84,hull)
  bar([9,y,20],[8,i*9.85,27],.46,iron)
  bar([16.4,i*10.6,20],[13,i*9.7,27],.67,hull)
  if(detail){
   panel(5,y,18,3,1,.62,graphite)
   bar([14,y,21],[14,i*13,23],.4,iron)
   panel(14,i*13,23,1.35,1.4,3.5,graphite)
   panel(14.72,i*13,23.5,.36,1.1,.8,cyan,1)
   for(const x of [-13.6,0,13.6]){
    line([[x-6.7,i*14,12],[x-4.8,i*14,14.4],[x+4.8,i*14,14.4],[x+6.6,i*14,12]],.77,slate)
   }
  }
  line([[-17,i*12,7],[-7,i*12,13],[10,i*12,13],[15,i*12,7]],1.4,iron)
  line([[-18,y,17],[-18,y,21],[-2,y,21],[-2,y,17]],.63,amber)
  for(const x of [-13.6,0,13.6]){
   const wheel=(a,d,r,c,n)=>tube(at(x,i*a,7),at(x,i*d,7),r*.001,r*.001,c,n)
   wheel(9.8,16,6.45,0x232834,detail?24:10)
   if(detail)tube(at(x,i*16,7),at(x,i*16.72,7),.00645,.00564,0x414a59,24)
   wheel(16,16.85,4.8,iron,detail?24:12)
   wheel(16.85,17.1,3.98,seal,detail?24:10)
   wheel(17.1,17.48,2.32,amber,12)
   wheel(17.48,17.8,1.65,hull,12)
   if(detail)wheel(17.8,17.95,.87,slate,8)
   for(let j=0;j<(detail?12:3);j++){
    const a=phase+j*TAU/(detail?12:3)
    const n=point(b,cos(a),0,sin(a))
    const tread=baseFrame(cross(b.y,n),b.y,n)
    if(detail)box(at(x+6.42*cos(a),13*i,7+6.42*sin(a)),tread,.0019,.0069,.00063,0x30363c)
    if(!detail||j%2===0)box(at(x+3.16*cos(a),17.16*i,7+3.16*sin(a)),tread,.00074,.00047,.00172,iron)
   }
  }
 }
 bar([0,8,28],[0,8,37],.55,slate)
 panel(0,8,37,2,2,2,signal,1)
 panel(11,-9,29,6,3,2,graphite)
 panel(14,-9,29,1,2,1.2,led,1)
 if(loaded||makingIcon){
  panel(-10,0,24,17,19,13,color,.24)
  for(const x of [-16,-4]){
   panel(x,0,31,1.5,20,1.4,hull)
   for(const i of [-1,1])panel(x,i*9.7,24,1.5,1,13,hull)
  }
  panel(-18.7,0,24,1,10,6,slate)
  panel(-19.3,0,24,.4,6,3,color,.9)
  paintMark(upgraded?'cyberduck':'vesla',at(-10,0,30.65),b.y,mul(b.x,-1),10)
 }else for(let j=-2;j<=2;j++)panel(-10,j*3.5,18.3,16,1,.65,iron)
}
function astronaut(b,phase,accent){
 const {at,cyl,panel,bar}=parts(b)
 const hip=6.2+.22*cos(2*phase)
 for(const i of [-1,1]){
  const stride=1.85*i*sin(phase),lift=max(0,i*cos(phase))*1.2,y=i*1.04
  bar([0,y,hip],[stride*.58+.55,y,3.8+lift],1.04,white)
  bar([stride*.58+.55,y,3.8+lift],[stride,y,1+lift],.92,hull)
  panel(stride+.3,y,.66+lift,2.65,1.88,1.25,graphite)
  bar([0,i*1.8,hip+3.1],[-stride*.55,i*2.6,hip+1.6],.82,white)
  bar([-stride*.55,i*2.6,hip+1.6],[.81-stride,i*2.4,hip+.2],.76,white)
  panel(.81-stride,i*2.4,hip,1.35,1.28,1.4,slate)
  if(surfaceCam||makingIcon){
   panel(0,i*2.33,hip+3,1.9,.86,1.55,hull)
   panel(0,i*2.8,hip+3,1.12,.18,.63,accent)
   panel(stride*.58+1.4,y,3.8+lift,.61,1.32,1.25,iron)
   panel(stride+.3,y,.78+lift,2.7,1.92,.33,iron)
   tube(at(0,i*2.38,hip+6.6),at(0,i*2.77,hip+6.6),.001,.0008,iron,10)
   panel(0,i*2.78,hip+6.6,1,.12,.43,led,.82)
  }
 }
 panel(0,0,hip+1.8,3.6,4.1,4.8,white)
 panel(-2,0,hip+2.2,1.85,3.7,4.8,iron)
 panel(-3,0,hip+3.4,.4,3.2,1.25,accent)
 cyl(0,0,hip+4,2,1,graphite)
 cyl(0,0,hip+5,1.8,1,white,2.55)
 cyl(0,0,hip+6,2.55,2,hull)
 cyl(0,0,hip+8,2.55,1.3,hull,1.32)
 panel(1.86,0,hip+7,1.8,3.75,2.45,0x394251)
 panel(2.81,0,hip+7.5,.15,3.23,.57,lemon,.65)
 panel(0,0,hip+3,3.9,4.5,.7,accent)
 if(surfaceCam||makingIcon){
  panel(1.84,0,hip+1.61,.62,2.87,1.95,graphite)
  panel(2.17,-.37,hip+1.91,.1,1.43,.57,led,.83)
  panel(2.17,.77,hip+1.91,.1,.45,.57,signal,.82)
  panel(0,0,hip+.05,3.8,4.2,.53,iron)
  cyl(-2.51,1.24,hip+4,.22,2.85,slate,.12)
  cyl(-2.51,1.24,hip+6.85,.19,.3,signal,.19,.9)
 }
}
// A few representatives of the current crew walk between actual docks.
// Their gait follows distance travelled. Pause at each end for a shift change.
const residentCount=()=>min(8,Math.ceil(s.crew/12))
function walk(i){
 const ids=[hub,5,4,2,1,...s.base.filter(id=>id>5)].filter(id=>s.layout[id])
 const from=ids[i%ids.length],to=ids[(i+1)%ids.length]
 const path=convoy.map.path(from,to),distance=lineLength(path)
 const cycle=distance+.06
 const d=(s.life.elapsed*.021+i*.113)%(cycle*2)
 const forward=d<cycle,u=clamp((forward?d:2*cycle-d-.06)/(distance||1))
 const [x,y,angle]=travel(path,u)
 const lateral=.023*(i%2?1:-1)
 const pos=[x-lateral*sin(angle),y+lateral*cos(angle)]
 return {
  pos:convoy.map.visible(pos,pos)?pos:[x,y],
  angle:angle+(forward?0:PI),phase:u>0&&u<1?u*distance*650:0,
  destination:forward?to:from
 }
}
function residents(b){
 const shortage=vitals.find(item=>s.life.empty[item]>0)
 for(let i=0;i<residentCount();i++){
  const {pos,angle,phase}=walk(i)
  const spot=onSphere(b,...pos)
  if(surfaceCam?.obj.person!==i&&obscuresTarget(spot.z,.007))continue
  astronaut(twist(spot,angle),phase,shortage?0xff392a:i%2?signal:0x419dbd)
  if(shortage){
   const h=.024+(reduced?0:.0015*sin(clock3*4))
   const beacon=mul(spot.z,1+h)
   ring(beacon,spot,.007,.002,0xff4432,1,12)
   puff(spot,beacon,.0036,goods[shortage].color,1)
  }
 }
}
function drawLandscape(){
 const b=site().b
 staticModel('hills',b.z,()=>{
  // The planet curves away quite rapidly at this scale. Distant layered
  // ridges rise above the tangent plane without changing the buildable site.
  for(let k=0;k<2;k++){
   let last=null
   for(let i=0;i<=512;i++){
    const t=i*TAU/512,x=cos(t),y=sin(t),r=.56+k*.2+.03*sin(5*t)
    const peak=.035+.024*k+.028*sin(6*t+7*k)+.017*sin(17*t+5*k)+.009*cos(34*t)+.004*sin(81*t)
    const relief=.014*noise(38*x,38*y,10*k)+.006*noise(83*x,83*y,10*k)
    const row=[]
    // Wind-eroded shelves, with alternating light and dark sediment.
    const layers=[[.398,-.107],[r-.116,-.053],[r-.085,-.031],[r-.06,-.016],[r-.035,-.012],[r-.017,-.004],[r,.009],[r+.033,.012],[r+.048,.027]]
    for(let j=0;j<layers.length;j++){
     const [radial,h]=layers[j],rise=j/(layers.length-1)
     const d=radial+relief*(1.4-rise)+.005*sin(t*53+j)
     row.push(point(b,x*d,y*d,1+h+rise*(peak-.027)+relief*(1-rise*.6)+.004*sin(39*t+1.6*j+k)))
     if(j&&last){
      const rock=[0,0x843d2d,0x924531,0xad5740,0xc67855,0xa7523c,0xb35e45,0xce8062,0x9d473b][j]
      quad(last[j-1],row[j-1],row[j],last[j],rock,.34)
     }
    }
    last=row
   }
  }
  for(let i=0;i<460;i++){
   const t=i*2.39996,r=.078+.353*(abs(sin(i*67)*3521)%1)
   const spot=onSphere(b,r*cos(t),r*sin(t))
   const size=.00038+.0019*(.5+.5*sin(i*35))**3
   tube(mul(spot.z,.9996),mul(spot.z,1+.63*size),size,size*.65,i%3?0xa64e34:0xeb9158,5)
  }
 })
}
