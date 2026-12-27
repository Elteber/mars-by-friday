'use strict'
// A render-only timeline in simulation seconds. No wall clock, random
// numbers or extra gameplay penalties. Saved incidents resume mid-shot.
function incidentScene(){
 const c=s.campaign||s.frontier
 if(!c||!convoy)return []
 const current=c.event>=0
 const record=current?null:c.repair
 if(!current&&!record)return []
 const wave=currentCrisis(c)
 const events=record?.events||wave?.events||[c.event]
 const tanks=record?.tanks||wave?.tanks||(c.shortage?[c.shortage]:[])
 const time=(c.ticks-(record?.impact??c.impact))/20
 const since=record?(c.ticks-record.at)/20:0
 const workEnd=record?max(3.55,time-since+.6):Infinity
 if(time>=workEnd+2.25)return []
 const hit=!record&&c.active>=0
 // Match transport failures to a service bay, outages to the device,
 // and stock losses to the storage dome, even after relocation.
 const targets=[hub,0,6,port,1,8,2,4]
 const list=[]
 const push=(kind,item)=>{
  const id=s.layout[targets[kind]]?targets[kind]:hub
  list.push({kind,id,item,time,hit,workEnd,returning:!!record})
 }
 for(const kind of events)if(kind!==7)push(kind)
 for(const item of tanks)push(7,item)
 return list
}

// Damage is baked into the cached building mesh only at phase changes.
// Collapse the hot side of the roof and blacken the metal around the hit.
function scarBuilding(b,kind){
 const crushed=kind===0||kind===2
 for(let i=0;i<cursor;i+=10){
  const pos=[mesh[i],mesh[i+1],mesh[i+2]]
  const h=dot(pos,b.z)-1
  if(h<.005)continue
  const side=smooth((dot(pos,b.x)+.026)/.042)
  if(crushed){
   const dent=max(0,h-.013)*side
   for(let j=0;j<3;j++)mesh[i+j]+=dent*(.19*b.x[j]-.57*b.z[j])
  }
  const shade=kind===1?[.68,.37,.22]:kind===6?[.55,.8,.36]:[.4,.32,.35]
  // Dent the plate with the hull, but keep the UVs and material intact.
  if(mesh[i+9]===4){mesh[i+8]=mix(.26,.65,side);continue}
  for(let j=0;j<3;j++)mesh[i+6+j]*=mix(.74,shade[j],side)
  mesh[i+9]*=.18
 }
}
function pitchFrame(b,a){
 return baseFrame(point(b,cos(a),0,-sin(a)),b.y,point(b,sin(a),0,cos(a)))
}
function puff(b,center,r,color,light=0){
 if(r<.0002)return
 const p=mul(b.z,r*.82)
 const edges=[b.x,b.y,mul(b.x,-1),mul(b.y,-1)]
 for(let i=0;i<4;i++){
  const a=add(center,mul(edges[i],r)),d=add(center,mul(edges[(i+1)%4],r))
  tri(a,d,add(center,p),color,light)
  tri(d,a,sub(center,p),color,light)
 }
}
function sparksAt(b,o,t,size,color){
 for(let j=0;j<11;j++){
  const u=(t*1.65+j*.618)%1,a=j*2.4,r=size*(.35+.08*(j%6))
  const spark=f=>add(o,point(b,r*f*cos(a),r*f*sin(a),size*(.84*f-f*f)))
  rod(spark(u),spark(u+.083),size*.021,j%3?color:0xfffcd3,1)
 }
}
function targetMark(b,id,t,color){
 const r=footprint(id)+.013
 const p=mul(b.z,1.006)
 for(let j=0;j<4;j++){
  const a=j*PI/2-.54
  ring(p,twist(b,a),r,.004,color,1,12,.17)
 }
 const {pt}=kit(b,b.z)
 const h=(id===hub||id===6?.119:.095)+.005*sin(t*3)
 for(let j of [-1,1])rod(pt(.014*j,0,h+.016),pt(0,0,h),.0037,color,1)
}
function smokeAt(b,o,t,amount,toxic=false){
 for(let i=0;i<13;i++){
  const u=(t*.46+i*.38197)%1
  const r=(.009+.013*u)*(1-u**6)*amount
  const center=add(o,point(b,.061*u*u+.009*sin(7*u+i),.012*cos(i*7+u*3),u*.138))
  const color=toxic?[0x83a734,0xb7dc4a,0xe3ed70]:[0x332732,0x514550,0x756875]
  const axis=point(b,.34*sin(i),.32*cos(i),1)
  const tint=color[min(2,floor(u*3))],light=toxic?.63:.26
  const side=mul(axis,r*.49)
  tube(sub(center,side),add(center,side),r,r*.86,tint,7,light)
  tube(add(center,side),add(center,mul(side,1.9)),r*.86,r*.37,tint,7,light)
 }
}
// Tapered incandescent wake, with separate fragments along the trajectory.
function fireTrail(b,p,back,t,r){
 const v=unit(back)
 for(let i=0;i<3;i++){
  const start=add(p,mul(back,[.58,.27,0][i]))
  tube(start,add(p,mul(back,[1,.59,.28][i])),r*[.48,.89,1.12][i],r*[0,.48,.89][i],[0xe84b1e,0xff9825,0xffe994][i],9,1)
 }
 for(let i=0;i<8;i++){
  const u=(t*1.8+i*.382)%1
  const pos=add(add(p,mul(back,u*.9)),point(b,.021*u*cos(i*5),.034*u*sin(i*5),0))
  rod(pos,add(pos,mul(v,.016)),.0016,lemon,1)
 }
}
function blastAt(b,o,t,scale){
 if(t<0||t>=1.55)return
 const u=t/1.55
 const ringR=(.017+.12*sqrt(u))*scale
 ring(mul(b.z,1.006),b,ringR,.007*(1-u),u<.3?lemon:0xe79858,.8,34)
 for(let j=0;j<22;j++){
  const a=j*2.4,d=u*scale*(.05+.021*(j%7)),height=u*(.32+.045*(j%5)-.55*u)
  if(height<0)continue
  const p=add(o,point(b,d*cos(a),d*sin(a),height*scale))
  puff(twist(b,j+u*7),p,scale*(1-u)*(.003+.002*(j%4)),j%3===0?graphite:j%2?lemon:signal,j%3?.95:0)
 }
 if(u<.5)for(let i=0;i<7;i++){
  const a=2.4*i,r=.068*u*scale
  const p=add(o,point(b,r*cos(a),r*sin(a),u*.092*scale))
  puff(twist(b,a),p,(.028+.016*sin(i+u*4))*(1-2*u)*scale,i%2?0xff6922:0xffec84,1)
 }
}
const meteorFlight=2.35,craftFlight=3
function impactPoint(b,id){
 const h=id===port?.018:id===0?.033:id===hub?.026:id===6?.029:.044
 return add(b.z,point(b,id===port?0:.016,0,h))
}
function meteorPosition(b,o,u){
 return add(o,point(b,.63*u,.4*u,.61*u-.17*u*u))
}
function craftPosition(b,o,sat,u,wobble=true){
 const axis=twist(b,sat?.54:.38)
 return add(o,point(axis,.56*u,wobble?.054*u*sin(17*u):0,u*(sat?.45:.61)-.19*u*u))
}
function meteorShower(b,o,t){
 for(let i=0;i<6;i++){
  const age=t-i*.39
  if(age< -meteorFlight||age>1.55)continue
  const a=i*2.38
  const ground=i?onSphere(b,.143*cos(a),.118*sin(a)):b
  const end=i?mul(ground.z,1.005):o
  if(age>=0){blastAt(ground,end,age,i?.54:1);continue}
  const u=-age/meteorFlight
  const p=meteorPosition(b,end,u)
  const r=i?.011:.022
  fireTrail(b,p,point(b,r*7,r*4,r*6),t+3,r)
  puff(twist(b,t*7+i),p,r,0x592f28,.25)
  puff(twist(b,t*6),add(p,point(b,-r*.57,0,-r*.45)),r*.69,0xffb52b,1)
 }
}
function fallingCraft(b,o,t,sat){
 if(t>=0){blastAt(b,o,t,1.18);return}
 if(t< -craftFlight)return
 const u=-t/craftFlight
 const axis=twist(b,sat?.54:.38)
 const pos=craftPosition(b,o,sat,u)
 const spin=pitchFrame(axis,sat?10*u+1.1:-2.34+.72*sin(8*u)+6.28*smooth((u-.35)/.65))
 const body=twist(spin,t*4)
 const scale=sat?.36+.56*u:.82
 const frame=baseFrame(mul(body.x,scale),mul(body.y,scale),mul(body.z,scale))
 // Reuse the actual spacecraft meshes. Scale radii and lengths together.
 const start=cursor
 if(sat)satellite(body,pos)
 else rocket(body,0,0,t,sub(pos,mul(body.z,.08)))
 for(let i=start;i<cursor;i+=10)for(let j=0;j<3;j++)mesh[i+j]=mix(pos[j],mesh[i+j],scale)
 fireTrail(axis,sat?pos:sub(pos,mul(body.z,.057)),point(axis,.12,0,.125),t+3,.016)
 for(let j of [-1,1]){
  const debris=add(pos,point(frame,.055*j,.072*j*(1-u),.045))
  box(debris,frame,.025,.018,.009,iron)
  puff(frame,debris,.009,amber,1)
 }
}

function faultyWorker(b,t,i){
 const step=floor(t*9+i*3)
 const kick=reduced?0:sin(step*14.75)
 // Rotate around the feet. The frame normal is also the surface position.
 worker(twist(b,kick*.41),step*2.7,false,0xff4029,kick)
 if(!reduced&&kick>.25)sparksAt(b,mul(b.z,1.013),t,.018,cyan)
}
function leakAt(b,item,t){
 const index=vitals.indexOf(item)
 const f=twist(b,(index-1)*1.12)
 const {pt}=kit(f,b.z)
 const color=goods[item].color
 const o=pt(0,-.038,.029)
 tube(pt(0,-.026,.03),o,.007,.006,graphite)
 for(let j=0;j<21;j++){
  const u=(t*.97+j*.382)%1
  const spread=u*sin(j*12.1)
  if(item==='oxygen'){
   puff(twist(f,j+t),add(o,point(f,.025*spread,-.044*u,.086*u)),.004+.008*sin(u*PI),j%3?color:0xeadaff,.83)
  }else{
   const arc=v=>add(o,point(f,.018*spread,-v*(.053+.008*sin(j*4)),.066*v-.097*v*v))
   if(item==='water')rod(arc(u),arc(u+.046),.0026,j%4?color:cyan,1)
   else box(arc(u),twist(f,t+j),.005,.005,.006,j%2?color:0x9abb36,.84)
  }
 }
 if(item==='water'){
  const spot=onSphere(f,0,-.09)
  tube(spot.z,mul(spot.z,1.002),.021,.02,color,14,.63)
  ring(mul(spot.z,1.0023),spot,.019*(t%1),.001,cyan,1,16)
 }
}
function wreck(b,kind){
 const {panel,at}=parts(b)
 if(kind===3){
  const axis=pitchFrame(twist(b,.62),1.31)
  const p=at(0,0,20)
  tube(sub(p,mul(axis.z,.039)),p,.017,.021,slate,12)
  tube(p,add(p,mul(axis.z,.034)),.02,.013,hull,12)
  tube(p,add(p,mul(axis.z,.008)),.021,.02,signal,12)
  box(at(-21,-17,9),axis,.012,.034,.023,graphite)
 }else if(kind===2){
  const f=pitchFrame(twist(b,-.39),.28)
  box(at(-28,-28,12),f,.061,.027,.005,graphite)
  for(let i=-1;i<=1;i++)box(add(at(-28,-28,12),point(f,i*.018,0,.003)),f,.016,.024,.002,0x3866af,.4)
 }else if(kind===1){
  for(let j=0;j<9;j++)panel(-41+j*10,8*cos(j*5),32,9,24+14*sin(j*8),1,0xc27143)
 }
 if(kind<=3&&kind!==1)for(let j=0;j<8;j++){
  const f=twist(b,j*2.39)
  const p=onSphere(f,.048+.007*(j%4),0)
  box(mul(p.z,1.004),p,.011,.007,.008,j%3?graphite:amber)
 }
}
// A tracked maintenance unit uses the colony's route graph. It doesn't
// take a supply rover out of service or reserve any cargo.
function servicePath(id){
 const from=id===hub?port:hub
 const path=convoy.map.path(from,id)
 // Pull around the rim so the welder leaves the loading bay free.
 const [x,y]=s.layout[id],[sx,sy]=path.at(-1)
 const angle=Math.atan2(sy-y,sx-x),r=clearance(id)+.003
 for(const sign of [1,-1]){
  const arc=[]
  for(let i=1;i<=3;i++){
   const a=angle+sign*i*.29
   const p=[x+r*cos(a),y+r*sin(a)]
   if(!convoy.map.visible(arc.at(-1)||path.at(-1),p))break
   arc.push(p)
  }
  if(arc.length===3)return path.concat(arc)
 }
 return path
}
function fieldService(base,id,time,end){
 const path=servicePath(id)
 const distance=lineLength(path)
 const transit=clamp(distance/.152,.8,2.1)
 const back=time>=end
 const progress=reduced?1:back?1-smooth((time-end)/transit):smooth((time-.38)/transit)
 if(progress<=0)return
 const [x,y,heading]=travel(path,progress)
 const [tx,ty]=s.layout[id],face=Math.atan2(ty-y,tx-x)
 const working=progress===1&&!back
 const f=twist(onSphere(base,x,y),working?face:heading+(back?PI:0))
 if(working)gameSound.emit('repair'+id,'weld',f.z,1.13,.91+.02*id,((id+2)*.27)%1)
 else gameSound.emit('tracks'+id,'rover',f.z,.57,.72)
 if(obscuresTarget(f.z,.018))return
 const {at,panel,bar}=parts(f)
 for(let sign of [-1,1]){
  panel(0,sign*11,8,36,8,12,graphite)
  for(let i=-2;i<=2;i++){
   const k=i*6.4
   tube(at(k,sign*14,8),at(k,sign*15.3,8),.003,.003,iron,8)
   panel(k,sign*11,14,4,8,1,slate)
  }
 }
 panel(0,0,13,34,21,11,lemon)
 panel(-7,0,21,17,20,11,white)
 panel(-7,0,27,19,21,2,slate)
 panel(2,0,23,2,16,5,glass)
 panel(3,0,23,2,11,2,cyan,1)
 panel(-8,0,30,7,9,4,amber,1)
 for(let j of [-1,1])panel(17,j*7,15,2,5,3,led,1)
 const t=reduced?1:time
 const elbow=[14,0,working?42+3*sin(t*5):32]
 const reach=id===port?41:id===0?38:29
 const hand=working?[reach-8,6*sin(3*t),21+5*cos(3*t)]:[23,0,21]
 bar([9,0,13],elbow,4,signal)
 bar(elbow,hand,3,iron)
 const endPoint=add(at(...hand),point(f,.01,0,-.005))
 if(working){
  rod(at(...hand),endPoint,.0018,cyan,1)
  sparksAt(f,endPoint,t,.031,lemon)
  puff(f,endPoint,.006,led,1)
  const workerPos=onSphere(f,0,.026)
  worker(workerPos,t*11,true,lemon)
 }
}
function drawIncidents(base,faults){
 const visited=new Set()
 for(const fault of faults){
  const {kind,id,item,hit,time,returning,workEnd}=fault
  if(hiddenInFront({id}))continue
  const b=onSphere(base,...s.layout[id])
  const t=reduced?1:time
  const o=impactPoint(b,id)
  const color=returning?0x69ffd3:kind===4?cyan:hit?0xff4022:lemon
  if(!visited.has(id)){
   targetMark(b,id,t,color)
   if(hit||returning)fieldService(base,id,time,workEnd)
   visited.add(id)
  }
  if(returning)continue
  if(!reduced){
   if(kind===0)meteorShower(b,o,t)
   if(kind===2||kind===3)fallingCraft(b,o,t,kind===2)
  }
  if(kind===4){
   const frost=onSphere(b,0,-.077)
   for(let j=0;j<8;j++){
    const a=2.4*j
    puff(twist(frost,a),add(frost.z,point(frost,.016*cos(a),.018*sin(a),.008)),.014,j%2?cyan:0x61bff1,.72)
   }
  }
  if(!hit)continue
  wreck(b,kind)
  if(kind===7)leakAt(b,item,t)
  else if(kind===6)smokeAt(b,o,t,1,true)
  else if(kind===5)sparksAt(b,o,t,.055,cyan)
  else if(kind!==1){
   smokeAt(b,o,t,1)
   sparksAt(b,o,t,.044,amber)
   if(kind===0||kind===3)for(let j=0;j<5;j++){
    const r=.008+.004*sin(11*t+j*5)
    const p=add(o,point(b,.01*cos(j*4),.01*sin(j*4),-.004))
    tube(p,add(p,point(b,.009,0,r*3.9)),r,0,j%2?amber:signal,6,1)
    puff(b,add(p,mul(b.z,.009)),r*1.1,lemon,1)
   }
  }
 }
}

// Keep the response buttons on screen while zooming to the threatened
// module. Repeated presses cycle through simultaneous incidents.
function showIncident(){
 const ids=[...new Set(incidentScene().map(f=>f.id))]
 if(!ids.length)return
 releaseIncidentCamera(true)
 if(airOpen)closeAir()
 const facing=axis(goal.lon,goal.lat)
 const index=goal.zoom===4.85?ids.findIndex(id=>dot(facing,subjectFrame({id}).z)>.994):-1
 const id=ids[(index+1)%ids.length]
 const [x,y,z]=subjectFrame({id}).z
 goal={lon:Math.atan2(x,z),lat:Math.asin(y)+(innerWidth<=760?.092:0),zoom:4.85}
 dirty=true
}
function watchRepair(){
 if(inspected!==null)return enterSurface({car:inspected})
 const view=incidentShot?camera:goal
 const look=axis(view.lon,view.lat)
 const faults=incidentScene()
 const closest=faults.sort((a,b)=>dot(look,subjectFrame(b).z)-dot(look,subjectFrame(a).z))[0]
 if(!closest)return enterSurface({id:hub})
 const id=closest.id
 enterSurface({id})
 if(!surfaceCam)return
 const [x,y]=s.layout[id],[sx,sy]=servicePath(id).at(-1)
 surfaceCam.yaw=surfaceCam.angle=Math.atan2(sx-x,y-sy)+.85
 surfaceCam.distance=surfaceCam.range=innerWidth<600?.34:.27
 surfaceCam.pitch=surfaceCam.tilt=.45
}
