'use strict'
// The scene and its hit tests use the same camera offset when the hold is open.
let cargoOpen=false,pickMove=false,makingIcon=false
const cargoVisible=()=>cargoOpen&&!flight&&s.site>=0&&s.crew<100&&!over(s)&&moving===null&&!roadDraft
function hideCargo(placing=false){
 cargoOpen=false
 if(!placing&&moving===null){editing=null;preview=null;notice=''}
 dirty=true
}
function toggleCargo(){
 if(!canLoad())return
 if(cargoVisible())hideCargo()
 else{
  closeReports()
  inspect(null)
  cargoOpen=true
  if(planIds().length)edit(editing??planIds()[0])
 }
 render()
 if(cargoOpen)$('play').scrollTop=0
}
$('cargoBtn').onclick=$('closeCargo').onclick=toggleCargo
$('placeCargo').onclick=()=>{
 hideCargo(true)
 syncView()
 screen3.focus({preventScroll:true})
}
function moveMode(active){
 if(active&&!canMove())return
 hideCargo()
 inspect(null)
 closeReports()
 pickMove=active
 if(active){
  home()
  $('targets').replaceChildren()
  for(const {id} of entries(s.layout)){
   const btn=document.createElement('button')
   btn.textContent=buildingName(id)
   btn.dataset.id=id
   btn.onclick=()=>beginMove(id)
   $('targets').append(btn)
  }
 }
 syncView()
 updatePlanner()
}
$('moveBtn').onclick=()=>moveMode(true)
$('moveCancel').onclick=()=>moveMode(false)
function positionTargets(pr){
 for(const btn of $('targets').children){
  const pos=s.layout[btn.dataset.id]
  const [x,y,z]=projectPoint(pr,mul(onSphere(site().b,...pos).z,1.04))
  btn.hidden=z<.18||x<0||x>pr.w||y<0||y>pr.h
  btn.style.left=x/pr.w*100+'%'
  btn.style.top=y/pr.h*100+'%'
 }
}
function drawMoveTargets(b){
 for(const {pos,id} of entries(s.layout)){
  const spot=onSphere(b,...pos)
  ring(mul(spot.z,1.005),spot,footprint(id)+.006,.003,0x7affd9,1)
 }
}
function closeReports(){
 $('reports').hidden=true
 $('journal').setAttribute('aria-expanded','false')
}
$('closeReports').onclick=closeReports
$('journal').onclick=()=>{
 if(!$('reports').hidden)return closeReports()
 $('reports').hidden=false
 $('radio').hidden=true
 $('journal').setAttribute('aria-expanded','true')
}
let radioTimer
function broadcast(message){
 clearTimeout(radioTimer)
 $('radio').textContent=message
 $('radio').hidden=false
 radioTimer=setTimeout(()=>$('radio').hidden=true,5600)
}
function refreshHUD(){
 const phase=flight?'flight':s.site<0?'orbit':over(s)?'result':'surface'
 const mode=airOpen?'air':networkOpen?'network':roadDraft?'roads':moving!==null?'moving':pickMove?'pick':cargoVisible()?'cargo':editing!==null?'placing':'free'
 document.body.dataset.phase=phase
 const soundHost=phase==='surface'?$('timeControls'):$('view')
 if($('soundToggle').parentNode!==soundHost)soundHost.append($('soundToggle'))
 document.body.dataset.mode=mode
 $('cargoBtn').setAttribute('aria-expanded',String(cargoVisible()))
 $('cityBtn').hidden=!s.cities
 $('cargoBtn').hidden=!!s.cities||s.crew===100
 $('cargoBtn').classList.toggle('packed',!!load.length)
 $('cargoBtn').querySelector('b').textContent=load.length?tr('Груз ')+load.length+'/'+capacity(s):tr('Ракета')
 $('movePrompt').hidden=$('targets').hidden=!pickMove
 $('perk').textContent=sites[selected].perk+' '+sites[selected].text
 $('journal').hidden=phase!=='surface'||mode!=='free'
 if($('journal').hidden)closeReports()
 if(phase!=='surface'||mode!=='free')$('radio').hidden=true
 if(phase!=='surface')cargoOpen=false
 $('supplyBtn').hidden=phase!=='surface'||mode!=='free'||!has(s,4)
 if($('supplyBtn').hidden&&$('resupply').matches(':popover-open'))$('resupply').hidePopover()
}
document.addEventListener('keydown',e=>{
 if(document.querySelector('.console[open]'))return
 if(airOpen){
  if(panorama&&e.key==='Escape'){setPanorama(false);return}
  if(e.key==='Escape'||e.key==='7'||e.key==='Home')closeAir()
  return
 }
 if(networkOpen){if(e.key==='Escape'||e.key==='5')closeNetwork();return}
 if(surfaceCam||fleet.open||flight||s.site<0||over(s)||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
 if(e.key==='Escape'){
  if(pickMove)moveMode(false)
  else if(cargoVisible())toggleCargo()
  else if(!$('reports').hidden)closeReports()
  else if(editing!==null&&moving===null){hideCargo();render()}
  return
 }
 if(roadDraft||moving!==null||pickMove||e.target.tagName==='SELECT')return
 const target={'1':s.cities?'cityBtn':'cargoBtn','2':'manageFleet','3':'roadsBtn','4':'moveBtn','5':'networkBtn','6':'supplyBtn','7':'globe'}[e.key]
 if(target&&!$(target).hidden)$(target).click()
})
// Render the actual colony models as inventory miniatures. No image downloads.
function miniature(id){
 makingIcon=true
 const size=176
 screen3.width=screen3.height=size
 gl.viewport(0,0,size,size)
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 const angle=id==='rocket'?1.32:.93
 const view=basis(0,-angle),obj=twist(basis(0,0),-.54)
 let extent=.142,offset=.025
 cursor=0
 if(id==='satellite'||id===6){
  satellite(obj)
  extent=.38;offset=.22
 }else if(id==='rocket'){
  rocket(obj,0,0,0)
  extent=.202;offset=.09
 }else if(id==='car'||id===7){
  rover(obj,0,amber);extent=.062;offset=.017
 }else if(id===5){
  astronaut(twist(obj,-.54),1.2,amber)
  extent=.02;offset=.008
 }else if(id===8){
  worker(twist(obj,-1.05),1.2,false,cyan)
  extent=.048;offset=.016
 }else if(id==='road'){
  const {block}=kit(obj,obj.z)
  block(0,0,0,.061,.14,.012,iron)
  block(0,0,.007,.053,.14,.004,blue)
  for(const x of [-.023,.023])block(x,0,.01,.003,.138,.002,hull)
  for(let i=-2;i<=2;i++)block(0,i*.029,.01,.003,.016,.002,amber,1)
  offset=0
 }else{
  habitat(obj,id,1,100)
  if(id===6)offset=.036
 }
 gl.uniformMatrix3fv(locations.view,false,[...['x','y','z'].map(k=>view[k][0]),...['x','y','z'].map(k=>view[k][1]),...['x','y','z'].map(k=>view[k][2])])
 gl.uniform4f(locations.projection,2/extent,2/extent,0,sin(angle)*(1+offset))
 gl.uniform3fv(locations.sunDir,unit([-.45,-.58,1]))
 gl.uniform3fv(locations.siteAxis,obj.z)
 gl.uniform2f(locations.airflow,0,0)
 gl.bindBuffer(gl.ARRAY_BUFFER,movingBuffer)
 gl.bufferData(gl.ARRAY_BUFFER,mesh.subarray(0,cursor),gl.STREAM_DRAW)
 submit(movingBuffer,cursor/10)
 const img=new Image()
 img.width=img.height=size
 img.alt=''
 img.src=screen3.toDataURL()
 img.draggable=false
 cursor=0;makingIcon=false
 return img
}
if(gl){
 for(const [id,model] of [['cityBtn',4],['cargoBtn','rocket'],['networkBtn','satellite'],['manageFleet','car'],['roadsBtn','road'],['moveBtn',-1]]){
  $(id).prepend(miniature(model))
 }
 Array.from($('grid').children).forEach((tile,id)=>tile.prepend(miniature(id)))
}
