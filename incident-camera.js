'use strict'
// A temporary view over the normal map. The player's goal stays intact,
// including a manually chosen longitude and zoom. Never serialize the camera.
let incidentShot=null
const seenImpacts=new WeakMap()

function releaseIncidentCamera(explicitFocus=false){
 const c=s.campaign||s.frontier
 if(c?.event>=0&&(explicitFocus||c.impact-c.ticks<=20*(craftFlight+1.35*rate)))seenImpacts.set(c,c.impact)
 if(!incidentShot)return
 // Start a drag or wheel gesture from the framed shot, not the old orbit.
 if(goal===incidentShot.origin)goal={...camera}
 incidentShot=null
}

function cameraBlend(a,b,f){
 const arc=Math.atan2(sin(b.lon-a.lon),cos(b.lon-a.lon))
 return {lon:a.lon+arc*f,lat:mix(a.lat,b.lat,f),zoom:mix(a.zoom,b.zoom,f)}
}

function incidentFraming(shot,time){
 const {id,kind,fall}=shot
 const b=subjectFrame({id}),end=impactPoint(b,id)
 const u=fall?clamp(-time/fall):0
 // Track the descent, ignoring the rocket's tumbling and side-to-side shake.
 const incoming=kind===0?meteorPosition(b,end,u):fall?craftPosition(b,end,kind===2,u,false):end
 const portrait=innerWidth<=760&&innerHeight>innerWidth
 const focus=blend(end,incoming,portrait?.76:.63)
 const length=hypot(...focus)
 const zoom=fall?3.35+1.25*smooth(1-u)+.88*smooth(time/2.5):5.15
 // Invert the tilted orthographic projection. Leave the top of a phone
 // free for Brok, even while the craft is high above the surface.
 const radius=.425*min(screen3.width,screen3.height)*zoom
 const offset=(portrait?.116:.038)*screen3.height/radius
 const tilt=.63
 const lat=Math.asin(focus[1]/length)+tilt-Math.asin((sin(tilt)+.015-offset)/length)
 return {lon:Math.atan2(focus[0],focus[2]),lat:clamp(lat,-1.535,1.535),zoom}
}

function updateIncidentCamera(dt){
 const c=s.campaign||s.frontier
 if(!c||reduced){incidentShot=null;return false}
 if(!incidentShot&&(c.event<0||c.event===4||seenImpacts.get(c)===c.impact))return false
 // A new goal means the player chose another view (Home, city map,
 // manual focus, etc). Do not pull them back when the incident ends.
 if(incidentShot&&(goal!==incidentShot.origin||c!==incidentShot.source)){
  incidentShot=null
  return false
 }
 if(!canExplore()||surfaceCam||inspected!==null||pointers.size||$('building').open||
    $('control').open||$('shareBox').open||!$('reports').hidden||dropPanel.matches(':popover-open')){
  incidentShot=null
  return false
 }
 if(paused)return !!incidentShot
 const time=(c.ticks-c.impact)/20+(convoy.remainder||0)
 if(!incidentShot){
  if(time< -craftFlight-1.35*rate||time>=0)return false
  const faults=incidentScene()
  // One pass for a cluster, with priority for falling objects.
  const primary=faults.find(f=>f.kind===3)||faults.find(f=>f.kind===0||f.kind===2)||faults[0]
  if(!primary)return false
  const {kind,id}=primary
  const fall=kind===0?meteorFlight:kind===2||kind===3?craftFlight:0
  if(time< -fall-1.35*rate)return false
  seenImpacts.set(c,c.impact)
  incidentShot={source:c,origin:goal,start:{...camera},id,kind,fall,elapsed:0}
 }
 const shot=incidentShot
 // A prevented impact has no aftermath. After an actual strike keep
 // the repair approach in view, even if the player paid immediately.
 if(!shot.back&&((c.event<0&&!c.repair)||time>=3.8)){
  shot.back={...camera}
  shot.elapsed=0
 }
 shot.elapsed+=dt
 if(shot.back){
  const progress=smooth(shot.elapsed/1.2)
  camera=cameraBlend(shot.back,shot.origin,progress)
  if(progress===1){camera={...shot.origin};incidentShot=null}
 }else{
  camera=cameraBlend(shot.start,incidentFraming(shot,time),smooth(shot.elapsed/1.25))
 }
 return true
}
