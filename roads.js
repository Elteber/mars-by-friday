'use strict'
let roadDraft=null,inspected=null
function openRoadEditor(){
 if(!canBuildRoad()||!convoy||moving!==null||flight||over(s))return
 hideCargo()
 inspect(null)
 roadDraft={from:null,to:null,points:[],line:null}
 for(const [id,title] of [['roadFrom',tr('Откуда')],['roadTo',tr('Куда')]]){
  const select=$(id)
  select.replaceChildren(new Option(title,''))
  for(const {id} of entries(s.layout))select.add(new Option(buildingName(id),id))
 }
 const list=$('roadList')
 list.replaceChildren(new Option(tr('Мои дороги · ')+convoy.depot.links.length,''))
 convoy.depot.links.forEach((link,i)=>list.add(new Option(buildingName(link.from)+' ↔ '+buildingName(link.to),i)))
 list.disabled=!convoy.depot.links.length
 home()
 goal.zoom=2.83
 if(learningRoad())roadDraft.from=1
 syncView()
 roadPreview()
 $(learningRoad()?'roadTo':'roadFrom').focus({preventScroll:true})
 if(innerWidth<=890)$('roadPanel').scrollIntoView({block:'start'})
}
function closeRoadEditor(){
 roadDraft=null
 last=0
 syncView()
 updatePlanner()
 $('roadsBtn').focus({preventScroll:true})
}
function roadMessage(text,error=false){
 $('roadHint').classList.toggle('error',error)
 $('roadHint').textContent=text
}
function roadPreview(){
 const d=roadDraft
 $('roadFrom').value=d.from??''
 $('roadTo').value=d.to??''
 // A module may have moved onto a bend since this road was built.
 const active=d.points.filter(point=>convoy.map.visible(point,point))
 const blocked=active.length!==d.points.length
 d.points=active
 const index=convoy.depot.links.findIndex(link=>connects(link,d.from,d.to))
 $('roadList').value=index<0?'':index
 $('roadRemove').hidden=index<0
 $('roadUndo').disabled=d.from===null&&d.to===null
 $('roadSave').textContent=index<0?tr('Построить'):tr('Заменить')
 $('roadSave').disabled=true
 d.line=null
 dirty=true
 if(learningRoad()&&!connects(d,1,2)){
  return roadMessage(tr('Соедини скважину с фермой. Выбери здания в списках или на Марсе.'))
 }
 const prefix=tr('Ⅱ Пауза · ')
 if(d.from===null)return roadMessage(prefix+tr('Выбери первое здание на карте или в меню. По дороге роверы едут в 1,5 раза быстрее.'))
 if(d.from===d.to)return roadMessage(tr('Выбери другое здание для конца дороги.'),true)
 if(d.to===null){
  if(d.points.length){
   const map=roads(s.layout,[],Object.fromEntries(d.points.map((p,i)=>['bend'+i,p])))
   d.line=[map.stop(d.from)]
   for(let i=0;i<d.points.length;i++)d.line.push(...map.path(i?'bend'+(i-1):d.from,'bend'+i).slice(1))
  }
  return roadMessage(prefix+tr('Нажми на грунт, чтобы добавить поворот, или выбери второе здание.'))
 }
 const map=roadNetwork(s.layout,[],[d])
 d.line=map.lines[0].path
 const time=lineLength(d.line)/roadSpeed(true)
 const existing=convoy.depot.links[index]
 const same=existing&&JSON.stringify(existing.from===d.from?existing.points:existing.points.slice().reverse())===JSON.stringify(d.points)
 $('roadSave').disabled=!!same
 if(blocked)return roadMessage(prefix+tr('Здание перекрыло поворот. Можно сохранить объезд или удалить дорогу.'))
 if(learningRoad())return roadMessage(tr('Нажми «Построить». Ровер повезёт воду в 1,5 раза быстрее.'))
 roadMessage(prefix+'≈ '+time.toFixed(1).replace('.',english?'.':',')+tr(' с без бури · ')+(same?tr('Добавь поворот или удали дорогу.'):tr('Повороты добавляются нажатием на грунт. Строительство бесплатно.')))
}
function roadEndpoint(key,id){
 const d=roadDraft
 d[key]=id
 if(d.from===null)d.points=[]
 const current=convoy.depot.links.find(link=>connects(link,d.from,d.to))
 if(current&&!d.points.length)d.points=current.from===d.from?current.points.slice():current.points.slice().reverse()
 roadPreview()
}
function placeRoad(id,pos){
 const d=roadDraft
 if(id!==null)return roadEndpoint(d.from===null?'from':'to',id)
 if(d.from===null)return roadMessage(tr('Сначала выбери здание.'),true)
 if(!pos||dist2d(pos,origin)>yard+.08||!convoy.map.visible(pos,pos))return roadMessage(tr('Выбери свободный участок рядом с базой.'),true)
 if(d.points.some(p=>dist2d(p,pos)<.012))return roadMessage(tr('Поставь поворот чуть дальше от предыдущего.'),true)
 d.points.push(pos)
 roadPreview()
}
function applyRoad(remove){
 const {from,to,points}=roadDraft
 const links=remove?convoy.depot.links.filter(link=>!connects(link,from,to)):roadPlan(convoy,from,to,points)
 setRoads(convoy,links)
 s.history.push({road:{from,to,points,remove},at:s.life.elapsed})
 s.log=(remove?tr('Дорога удалена. '):tr('Дорога готова. '))+buildingName(from)+' ↔ '+buildingName(to)+tr('. Роверы сменят путь после ближайшей остановки.')
 $('log').textContent=s.log
 closeRoadEditor()
 broadcast(s.log)
}
$('roadsBtn').onclick=openRoadEditor
$('roadFrom').onchange=e=>roadEndpoint('from',e.target.value===''?null:+e.target.value)
$('roadTo').onchange=e=>roadEndpoint('to',e.target.value===''?null:+e.target.value)
$('roadList').onchange=e=>{
 if(!e.target.value)return openRoadEditor()
 const link=convoy.depot.links[+e.target.value]
 roadDraft={...link,points:link.points.slice()}
 roadPreview()
}
$('roadUndo').onclick=()=>{
 if(roadDraft.points.length)roadDraft.points.pop()
 else if(roadDraft.to!==null)roadDraft.to=null
 else roadDraft.from=null
 roadPreview()
}
$('roadCancel').onclick=closeRoadEditor
$('roadSave').onclick=()=>applyRoad(false)
$('roadRemove').onclick=()=>applyRoad(true)
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||fleet.open)return
 if(roadDraft)closeRoadEditor()
 else inspect(null)
})
function pickObject(e){
 const rect=screen3.getBoundingClientRect(),pr=project(camera,rect.width,rect.height)
 let closest=Infinity,picked=null
 function check(pos,height,radius,object){
  const [u,v,z]=projectPoint(pr,mul(onSphere(site().b,...pos).z,height))
  const d=hypot(e.clientX-rect.left-u,e.clientY-rect.top-v)
  if(z>.18&&d<radius&&d<closest){closest=d;picked=object}
 }
 if(!roadDraft&&!pickMove)convoy.cars.forEach((car,i)=>check(car.pos,1.016,max(e.pointerType==='touch'?18:12,.03*pr.radius),{car:i}))
 for(const {id,pos} of entries(s.layout)){
  check(pos,id===port?1:1.021,max(13,footprint(id)*pr.radius),{id})
  if(roadDraft)check(convoy.map.stop(id),1,max(9,.02*pr.radius),{id})
 }
 return picked
}
function tapMap(e,hit){
 if(roadDraft)return placeRoad(hit?.id??null,cursorPoint(e.clientX,e.clientY))
 if(pickMove){if(hit?.id!==undefined)beginMove(hit.id);return}
 if(hit?.car!==undefined)return inspect(hit.car)
 inspect(null)
 if(hit)inspectBuilding(hit.id)
}
function inspect(index){
 inspected=index
 $('inspectCar').hidden=index===null
 dirty=true
 if(index!==null){
  closeReports()
  $('radio').hidden=true
  selectedCar=index
  carDetails()
 }
}
function carDetails(){
 if(inspected===null)return
 const car=convoy.cars[inspected],task=car.task
 const storm=activeStorm()&&!has(s,6)
 const baseSpeed=frontierSpeed(s.frontier)
 const clearTime=remainingTime(car,baseSpeed)
 // During the final trial the storm ends on a known simulation tick.
 const eta=s.campaign?remainingTime(car,roverFactor(s.campaign)):storm&&car.route&&s.crew===100?clearTime+Math.min(clearTime,Math.max(0,15-stormAge)/2):remainingTime(car,baseSpeed*(storm?.5:1))
 const progress=car.route&&car.legLength?clamp(1-remainingDistance(car)/car.legLength):1
 const cargo=car.loaded?goods[task.item].name+' × 1':tr('Без груза')
 const mode=car.route?(car.paved?tr('По дороге'):tr('По грунту')):''
 const trip=task?(car.loaded?'':tr('За грузом «')+goods[task.item].name+tr('» · '))+tripName(task):tripPhase(car)
 writeIfChanged('carNo',tr('Ровер №')+(inspected+1))
 writeIfChanged('carCargo',cargo)
 writeIfChanged('carTrip',trip+(mode?' · '+mode:''))
 writeIfChanged('carStage',car.route?(car.loaded?tr('До прибытия'):tr('До погрузки')):task?tripPhase(car):tr('Стоянка'))
 writeIfChanged('carEta',task?Math.max(.1,eta).toFixed(1).replace('.',english?'.':',')+tr(' с'):'—')
 const color=car.loaded?tone(task.item):'var(--mint)'
 if($('inspectCar').style.getPropertyValue('--cargo')!==color)$('inspectCar').style.setProperty('--cargo',color)
 $('carBar').hidden=!task
 $('carProgress').style.width=(progress*100).toFixed(1)+'%'
}
$('dismissCar').onclick=()=>inspect(null)
$('carSettings').onclick=()=>openFleet(inspected)
