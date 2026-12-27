'use strict'
let airOpen=false,airId=0,airNear=false,airVersion=''
const airMap=()=>convoy.depot.air
const siteLabel=id=>String(id+1).padStart(2,'0')+' '+sites[id].short
function openAir(cities=false){
 cityMap=cities
 inspect(null)
 closeReports()
 const air=convoy.depot.air??=newAirNetwork(s.site)
 airOpen=true
 airNear=false
 screen3.title=''
 screen3.classList.remove('pickable')
 camera.zoom=1
 const first=Object.keys(air.fields).map(Number).find(i=>i!==s.site)
 selectAir(cityMap?s.site:air.landing?.to??first??(s.site+1)%sites.length)
 syncView()
 $('airNext').focus({preventScroll:true})
}
function closeAir(){
 if(panorama)setPanorama(false)
 airOpen=false
 airNear=false
 home()
 syncView()
 $(cityMap?'cityBtn':'globe').focus({preventScroll:true})
}
function zoomAir(near){
 airNear=near
 const v=sites[airId]
 goal=near?{lon:v.lon,lat:v.lat,zoom:airId===s.site?2.45:4.1}:{lon:0,lat:.08,zoom:1}
 writeIfChanged('airZoom',near?tr('Весь Марс'):tr('Ближе'))
 dirty=true
}
function selectAir(id){
 airId=(id+sites.length)%sites.length
 airVersion=''
 zoomAir(airNear)
 airReport()
}
$('airPrev').onclick=()=>selectAir(airId-1)
$('airNext').onclick=()=>selectAir(airId+1)
$('airClose').onclick=closeAir
$('airZoom').onclick=()=>zoomAir(!airNear)
$('airTarget').onchange=$('airCargo').onchange=()=>{airReport();dirty=true}
$('airAction').onclick=()=>{
 if(!airOpen||checkDeadline()||cityMap&&airMap().fields[airId])return
 const air=airMap(),field=air.fields[airId]
 let command
 if(!field){
  if(!deployField(air,airId))return
  command={deploy:airId}
  zoomAir(false)
 }else if(field.route){
  field.route=null
  command={stop:airId}
 }else if(Object.keys(air.fields).length===1){
  selectAir(airId+1)
  return
 }else{
  const to=Number($('airTarget').value),item=$('airCargo').value
  if(!linkFields(air,airId,to,item))return
  command={from:airId,to,item}
  zoomAir(false)
 }
 s.history.push({air:command,at:s.life.elapsed})
 airVersion=''
 airReport()
 dirty=true
}
function configureAir(air,field,ids){
 const current=sites[airId],main=airId===s.site
 for(const [i,{marker}] of marks.entries()){
  marker.setAttribute('aria-pressed',String(i===airId))
  marker.classList.toggle('built',!!air.fields[i])
  marker.querySelector('span').textContent=i===s.site?tr('База'):sites[i].short
 }
 writeIfChanged('airName',String(airId+1).padStart(2,'0')+' · '+current.name)
 writeIfChanged('airProduct',main?tr('Главная база'):(field?tr('Производит · '):tr('Ресурс · '))+goods[current.product].name)
 const connected=field&&ids.length>1
 $('airRoute').hidden=!connected
 if(connected){
  selectOptions($('airTarget'),ids.filter(id=>id!==airId),siteLabel)
  selectOptions($('airCargo'),vitals,id=>goods[id].name)
  $('airTarget').value=field.route?.to??(main?ids.find(i=>i!==s.site):s.site)
  $('airCargo').value=field.route?.item??field.product??vitals.find(item=>airStock(convoy.depot,airId,item))??vitals[0]
  $('airTarget').disabled=$('airCargo').disabled=!!field.route
 }
 writeIfChanged('airHelp',!field?tr('Роботы подготовят партию каждые 14 с. Шаттл сам начнёт доставку на главную базу.'):
  !connected?tr('Выбери другую точку на Марсе и высади там роботов.'):
  main?tr('Роверы забирают припасы в порту. Остатки можно отправить на форпост.'):
  field.route?tr('Чтобы сменить маршрут, останови линию. Груз в пути долетит.'):tr('Выбери груз и получателя. Шаттл будет летать, пока есть припасы и место.'))
}
function airReport(){
 const air=airMap(),field=air.fields[airId],ids=Object.keys(air.fields).map(Number)
 const version=cityMap+'-'+airId+'-'+ids.join('.')+'-'+!!field?.route
 if(version!==airVersion){
  airVersion=version
  cityVersion=''
  configureAir(air,field,ids)
  $('cityTools').hidden=!s.cities
  $('cityPanel').hidden=!cityMap||!field
  $('flightPanel').hidden=cityMap&&!!field
 }
 if(!cityMap)writeIfChanged('airCount',tr('Базы ')+ids.length+' / '+sites.length+tr(' · Принято ')+air.received)
 if(s.cities)cityReport(field)
 if(cityMap&&field)return
 const craft=field?.craft??(!field?air.landing:null)
 const action=$('airAction')
 action.disabled=false
 let status='',label=''
 if(!field){
  action.disabled=!!air.landing
  label=air.landing?tr('Посадочный модуль занят'):tr('Основать форпост · ')+airTime(s.site,airId)+tr(' с')
  status=tr('Высадка роботов · бесплатно')
 }else if(ids.length===1){
  label=tr('Выбрать площадку')
  status=tr('Других баз пока нет')
 }else{
  for(const item of vitals)writeIfChanged('bay-'+item,goods[item].name+' '+airStock(convoy.depot,airId,item))
  if(field.route){
   label=tr('Остановить линию')
   status=airWait(convoy,airId)||tr('Готов к вылету')
   if(status===tr('Ждём груз на складе')&&field.route.item===field.product)status+=' · '+Math.ceil(productionPeriod-field.cycle)+tr(' с')
  }else{
   const to=Number($('airTarget').value)
   label=tr('Запустить линию · ')+airTime(airId,to)+tr(' с')
   status=airStock(convoy.depot,airId,$('airCargo').value)?tr('На борту будет одна партия'):tr('Первый рейс после пополнения склада')
  }
 }
 if(craft)status=(craft.item?goods[craft.item].name:tr('Роботы'))+' → '+sites[craft.to].short+' · '+Math.ceil(craft.left/(convoy.depot.relay?1.5:1))+tr(' с')
 writeIfChanged('airStatus',convoy.depot.offline?incidentTitle(2):(paused?tr('Пауза · '):'')+status)
 $('airProgress').value=craft?1-craft.left/craft.duration:0
 writeIfChanged('airAction',label)
 action.classList.toggle('stopping',!!field?.route)
}
for(const item of vitals){
 const tag=document.createElement('span')
 tag.id='bay-'+item
 tag.style.color=tone(item)
 $('airStock').append(tag)
}

function airProjection(b,cam,w,h,ratio,tilt){
 if(panorama)return {w,h,b,radius:min(w,h)*.43*cam.zoom,x:0,y:sin(tilt)}
 const side=innerWidth>760||innerWidth>innerHeight
 const panel=side?min(w*.44,410*ratio):0
 const expanded=s.cities&&!$('advice').hidden
 const right=expanded&&side&&innerWidth>1000?min(338*ratio,w*.3):0
 const top=side?0:(expanded&&innerHeight>710?251:s.cities?138:100)*ratio
 const bottom=side?0:min(395*ratio,h*.56)
 const radius=min(w-panel-right,h-top-bottom)*(side?.39:.405)*cam.zoom
 return {w,h,b,radius,x:(right-panel)*.5/radius,y:sin(tilt)+(top-bottom)*.5/radius}
}
function airPad(id){
 const b=sites[id].b
 return id===s.site?onSphere(b,...s.layout[port]):onSphere(b,-.09,-.06)
}
function drawOutpost(id,field,detail){
 const b=sites[id].b,product=field.product
 const mine=onSphere(b,.08,.05),pad=airPad(id)
 const type={water:1,food:2,oxygen:4}[product]
 staticModel('outpost'+id,b.z,()=>{
  dock(pad)
  buildHabitat(mine,type,1,0)
  decorateBuilding(mine,type)
  const depot=onSphere(b,.006,-.07)
  const {panel,cyl,at}=parts(depot)
  panel(0,0,9,38,28,21,slate)
  panel(0,0,21,40,30,4,hull)
  paintMark('spacekeks',at(0,0,23.2),depot.x,depot.y,24)
  cyl(-15,0,21,1.3,36,white)
  cyl(-15,0,57,3,4,signal,3,1)
  panel(0,-14,11,26,2,6,goods[product].color,1)
 })
 if(!detail)return
 const u=field.cycle/productionPeriod,loaded=u>.5
 const k=(1-cos(u*TAU))*.5
 const f=onSphere(b,.007+.029*k,-.039+.077*k)
 rover(twist(f,Math.atan2(.077,.029)+(loaded?PI:0)),u*TAU*4,goods[product].color,loaded)
 const {panel}=parts(pad)
 vitals.forEach((item,i)=>{
  for(let n=0;n<(field.stock[item]||0);n++)panel((i-1)*21,32,12+n*15,18,16,14,goods[item].color,.55)
 })
}
// Great-circle path between the two real pads with radial lift for the arc.
function drawAirLeg(from,to,item,craft,showArc,preview=false){
 const a=airPad(from).z,b=airPad(to).z
 const angle=Math.acos(clamp(dot(a,b),-1,1))
 const north=unit(cross(a,b)),east=cross(north,a)
 const path=u=>mul(add(mul(a,cos(angle*u)),mul(east,sin(angle*u))),1.014+.31*sin(PI*u))
 const tint=item?goods[item].color:amber
 for(let i=0;i<56&&showArc;i++){
  if(i%2&&(preview||!craft))continue
  rod(path(i/56),path((i+1)/56),preview?.0028:.0048,preview?hull:tint,preview?.64:1)
 }
 if(!craft)return
 const u=clamp(1-craft.left/craft.duration)
 const p=path(u),forward=unit(sub(path(u+.002),path(u-.002)))
 if(!convoy.depot.offline)
  gameSound.emit(craft,'engine',p,.17+.36*abs(2*u-1),1.48)
 const frame=baseFrame(forward,north,unit(cross(forward,north)))
 const {panel,cyl,at}=parts(frame,p)
 tube(at(-34,0,0),at(18,0,0),.014,.016,hull,10,.5)
 tube(at(18,0,0),at(40,0,0),.016,.002,tint,10,1)
 panel(-15,0,0,22,55,6,slate)
 panel(-10,0,0,11,58,7,tint,1)
 cyl(7,0,12,8,3,glass)
 paintMark('spacekeks',at(-15,0,15.2),frame.y,mul(frame.x,-1),17,17,15.2)
 tube(at(-34,0,0),at(-64,0,0),.011,.001,amber,10,1)
}
function drawAir(cam,markers){
 const air=airMap(),showArc=cam.zoom<1.8
 for(const [key,field] of Object.entries(air.fields)){
  const id=Number(key)
  if(id!==air.home)drawOutpost(id,field,cam.zoom>1.8)
  const leg=field.craft||field.route
  if(leg&&(!panorama||field.craft)&&(airOpen||field.craft||!markers))drawAirLeg(id,leg.to,leg.item,field.craft,showArc&&!panorama)
 }
 if(air.landing)drawAirLeg(air.home,air.landing.to,null,air.landing,showArc)
 if(!airOpen||airNear||!showArc||cityMap||panorama)return
 const current=air.fields[airId]
 if(!current&&!air.landing)drawAirLeg(air.home,airId,null,null,true,true)
 if(current&&!current.route&&!current.craft&&$('airTarget').value)drawAirLeg(airId,Number($('airTarget').value),null,null,true,true)
}
