'use strict'
// Distances are in globe radii. Track a real colony object, even when it
// moves across the curved ground. The strategic camera stays untouched.
let surfaceCam=null,tipTimer
const canExplore=()=>!airOpen&&!networkOpen&&s.site>=0&&convoy&&!flight&&!over(s)&&!roadDraft&&!pickMove&&
 moving===null&&editing===null&&!cargoVisible()&&!fleet.open
function subjects(){
 return [{id:hub},...convoy.cars.map((_,car)=>({car})),...s.base.map(id=>({id})),
  ...(s.crew>0?[{id:5}]:[]),{id:port},...Array.from({length:patrolSize()},(_,bot)=>({bot})),
  ...Array.from({length:residentCount()},(_,person)=>({person}))]
}
const sameSubject=(a,b)=>a.id===b.id&&a.car===b.car&&a.person===b.person&&a.bot===b.bot&&a.satellite===b.satellite
const robotPose=i=>patrol(i,clock3,incidentScene().some(v=>v.kind===5&&v.hit))
const subjectPos=obj=>obj.bot!==undefined?robotPose(obj.bot).pos:obj.person!==undefined?walk(obj.person).pos:obj.car!==undefined?convoy.cars[obj.car].pos:s.layout[obj.id]
const subjectFrame=obj=>onSphere(site().b,...subjectPos(obj))
const subjectHeight=obj=>obj.bot!==undefined?.0105:obj.person!==undefined?.0078:obj.car!==undefined?.016:obj.id===port?.004:obj.id===hub?.033:obj.id===0?.017:.026
const subjectSize=obj=>obj.satellite?.079:obj.bot!==undefined?.011:obj.person!==undefined?.008:obj.car!==undefined?.026:footprint(obj.id)
function closestSubject(){
 if(inspected!==null)return {car:inspected}
 const look=axis(goal.lon,goal.lat)
 const score=obj=>dot(look,subjectFrame(obj).z)
 return subjects().reduce((a,b)=>score(a)>=score(b)?a:b)
}
function focusSubject(obj){
 const sc=surfaceCam
 sc.obj=obj
 sc.skyTime=null
 if(obj.satellite){
  sc.distance=innerWidth<innerHeight?.44:.34
  sc.tilt=.61
  sc.yaw=.36
  $('focusName').textContent='StarDrink · 01'
 }else if(obj.bot!==undefined){
  sc.distance=.041
  sc.tilt=.092
  sc.yaw=robotPose(obj.bot).angle+1.26
  $('focusName').textContent='Optiminus №'+(obj.bot+1)
 }else{
  sc.distance=obj.person!==undefined?.041:obj.car!==undefined?.111:obj.id===port?.26:obj.id===0||obj.id===4?.217:.188
  sc.tilt=obj.person!==undefined?.092:obj.id===port?.62:.205
  sc.yaw=obj.person!==undefined?walk(obj.person).angle+.86:obj.car!==undefined?convoy.cars[obj.car].angle+.74:.48
  $('focusName').textContent=obj.person!==undefined?tr('Колонист №')+(obj.person+1):obj.car!==undefined?tr('Ровер №')+(obj.car+1):buildingName(obj.id)
 }
 if(!obj.satellite&&innerWidth<600)sc.distance*=1.13
 sc.range=sc.distance
 sc.pitch=sc.tilt
 sc.angle=sc.yaw
 dirty=true
}
function enterSurface(obj){
 if(!canExplore())return
 inspect(null);closeReports()
 $('radio').hidden=true
 screen3.title=''
 screen3.classList.remove('pickable')
 surfaceCam={}
 document.body.classList.add('walking')
 $('surfaceBar').hidden=false
 $('surfaceTip').hidden=false
 $('surfaceTip').textContent=matchMedia('(pointer: coarse)').matches?tr('Веди пальцем для обзора · Меняй масштаб двумя пальцами'):tr('Тяни для обзора · Меняй масштаб колесом · Выбери объект в кадре')
 clearTimeout(tipTimer)
 tipTimer=setTimeout(()=>$('surfaceTip').hidden=true,5100)
 focusSubject(obj)
 screen3.focus({preventScroll:true})
}
function leaveSurface(){
 clearTimeout(tipTimer)
 if($('surfaceBar').contains(document.activeElement))screen3.focus({preventScroll:true})
 surfaceCam=null
 document.body.classList.remove('walking')
 $('surfaceBar').hidden=$('surfaceTip').hidden=true
 dirty=true
}
function switchSubject(step){
 const list=subjects(),obj=surfaceCam.obj
 // Only cycle to orbit explicitly, never pick a satellite through the ground.
 const station=list.findIndex(v=>v.id===6)
 if(station!==-1)list.splice(station+1,0,{id:6,satellite:true})
 const i=list.findIndex(v=>sameSubject(v,obj))
 focusSubject(list[(i+step+list.length)%list.length])
}
function turnSurface(dx,dy){
 surfaceCam.yaw-=dx
 surfaceCam.tilt=clamp(surfaceCam.tilt+dy,-.038,1.31)
 dirty=true
}
function surfaceZoom(k){
 const sc=surfaceCam
 if(sc.distance/k>.55){leaveSurface();return}
 sc.distance=clamp(sc.distance/k,subjectSize(sc.obj)*1.76,.54)
 dirty=true
}
function updateSurface(dt){
 const sc=surfaceCam
 if(sc.obj.person>=residentCount())focusSubject({id:hub})
 const ease=reduced?1:1-exp(-14*dt)
 sc.range=mix(sc.range,sc.distance,ease)
 sc.angle=mix(sc.angle,sc.yaw,ease)
 sc.pitch=mix(sc.pitch,sc.tilt,ease)
 const car=convoy.cars[sc.obj.car]
 let text=hullMarks[builderById[sc.obj.id]]?.[0]||tr('На поверхности')
 if(sc.obj.satellite)text=tx('На орбите','In orbit')
 if(car)text=car.task?(car.loaded?goods[car.task.item].name:tr('За грузом'))+' → '+buildingName(car.target):tr('Ожидает груз')
 if(sc.obj.person!==undefined){
  const person=walk(sc.obj.person)
  text=(person.phase?tr('Идёт → '):tr('У модуля · '))+buildingName(person.destination)
 }
 writeIfChanged('focusType',text)
 if(sc.skyTime===localTime)return
 sc.skyTime=localTime
 if(sc.obj.satellite){
  $('view').style.setProperty('--zenith','#070c16')
  $('view').style.setProperty('--haze','#121a2c')
  $('view').style.setProperty('--starsAlpha',1)
  return
 }
 const daylight=smooth((cos((localTime-12)*TAU/24)+.2)*2.5)
 const tint=(a,b)=>'rgb('+blend(rgb(a),rgb(b),daylight).map(c=>Math.round(c*255)).join(',')+')'
 $('view').style.setProperty('--zenith',tint(0x080e21,0x925968))
 $('view').style.setProperty('--haze',tint(0x352a4a,0xffce98))
 $('view').style.setProperty('--starsAlpha',1-daylight)
}
function surfaceProjection(w,h){
 const sc=surfaceCam,station=subjectFrame(sc.obj)
 const target=sc.obj.satellite?satelliteFrame(radioOrbit(station,0),0,satellitePhase(clock3)):station
 const center=mul(target.z,sc.obj.satellite?1.22:1+subjectHeight(sc.obj))
 const heading=twist(target,sc.angle)
 // Rise above the ridges when pulling back for a wider shot.
 const pitch=sc.obj.satellite?sc.pitch:max(sc.pitch,1.02*smooth((sc.range-.26)/.26)-.04)
 const back=point(heading,0,-cos(pitch),sin(pitch))
 const b=baseFrame(heading.x,cross(back,heading.x),back)
 const eye=add(center,mul(back,sc.range))
 sc.view={w,h,b,eye,radius:min(w,h)*.98,center,target}
 return sc.view
}
function surfaceHit(e){
 const view=surfaceCam.view
 if(!view||surfaceCam.obj.satellite)return null
 const {w,h,b,eye,radius}=view,rect=screen3.getBoundingClientRect()
 const x=(e.clientX-rect.left)*w/rect.width-w/2
 const y=h/2-(e.clientY-rect.top)*h/rect.height
 let closest=Infinity,picked=null
 for(const obj of subjects()){
  const v=sub(mul(subjectFrame(obj).z,1+subjectHeight(obj)),eye)
  const d=-dot(v,b.z)
  if(d<=.002||d>closest||hiddenInFront(obj))continue
  if(!sameSubject(obj,surfaceCam.obj)&&obj.id===undefined&&obscuresTarget(subjectFrame(obj).z,subjectSize(obj)))continue
  const screenDist=hypot(x-radius*dot(v,b.x)/d,y-radius*dot(v,b.y)/d)
  if(screenDist<max(14*w/rect.width,radius*subjectSize(obj)/d)){
   picked=obj;closest=d
  }
 }
 return picked
}
// Hide passing figures only if they would fill the lens or cover the subject.
function obscuresTarget(pos,r){
 if(!surfaceCam?.view)return false
 const {eye,b}=surfaceCam.view
 const v=sub(mul(pos,1+r*.75),eye),d=-dot(v,b.z)
 const focus=.65*subjectSize(surfaceCam.obj)*d/surfaceCam.range
 return d<r||d<surfaceCam.range-.015&&abs(dot(v,b.x))<r+focus&&abs(dot(v,b.y))<1.6*r+focus
}
// Cut away any building between the lens and the focus point instead of
// letting the camera enter its walls as the player orbits a moving vehicle.
function hiddenInFront(obj){
 if(!surfaceCam?.view||sameSubject(obj,surfaceCam.obj))return false
 const {eye,b}=surfaceCam.view
 const v=sub(mul(subjectFrame(obj).z,1+subjectHeight(obj)),eye)
 const d=-dot(v,b.z),r=subjectSize(obj)
 return d>-r&&d<surfaceCam.range-.015&&abs(dot(v,b.x))<r*1.04&&abs(dot(v,b.y))<r+.013
}
$('surfaceBtn').onclick=watchRepair
$('prevSubject').onclick=()=>switchSubject(-1)
$('nextSubject').onclick=()=>switchSubject(1)
$('toMap').onclick=leaveSurface
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||fleet.open)return
 if(e.code==='KeyV'&&!e.repeat){
  if(surfaceCam)leaveSurface()
  else if(canExplore())incidentScene().length?watchRepair():enterSurface(closestSubject())
  return
 }
 if(!surfaceCam)return
 if(e.key==='Escape')leaveSurface()
 else if(e.code==='KeyQ'||e.code==='KeyE')switchSubject(e.code==='KeyQ'?-1:1)
})
