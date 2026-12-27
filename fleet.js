'use strict'
// The modal freezes mission time. Each change applies directly to the
// convoy, so closing with Escape and clicking Done have the same effect.
const fleet=$('fleet')
const roverIcon=$('grid').children[7].querySelector('svg')
$('manageFleet').prepend(roverIcon.cloneNode(true))
let selectedCar=0
const activeCar=()=>convoy.cars[selectedCar]
const priorityNames=[tr('Обычный'),tr('Высокий'),tr('Срочный')]
const tripName=t=>buildingName(t.from)+' → '+buildingName(t.to)
const tone=item=>'#'+goods[item].color.toString(16).padStart(6,'0')
function tripPhase(car){
 if(!car.task)return car.jobs.length?tr('Ожидает рейса'):tr('Ждёт груз')
 if(car.wait>0)return car.loaded?tr('Разгрузка'):tr('Погрузка')
 return car.loaded?tr('В пути'):tr('За грузом')
}
function selectOptions(element,values,title){
 element.replaceChildren(...values.map(v=>new Option(title(v),v)))
}
function urgencyPanel(){
 const {depot}=convoy
 for(const btn of $('urgent').children){
  const item=btn.value
  btn.setAttribute('aria-pressed',String(item===depot.urgent))
  if(item)btn.lastChild.textContent=meterNodes[item].value.textContent
 }
 $('urgentHint').textContent=!s.layout[4]?tr('Приоритет включится после постройки купола. Пока можно подготовить маршруты.'):
  tr('При запасе до ')+Math.round(refillAt/storageSeconds*100)+tr('% свободный ровер доставит выбранный груз вне очереди, даже в ручном режиме.')
}
for(const item of ['',...vitals]){
 const btn=document.createElement('button')
 btn.value=item
 btn.textContent=item?goods[item].name:tr('Авто')
 if(item){
  btn.style.setProperty('--tone',tone(item))
  btn.append(document.createElement('span'))
 }
 btn.onclick=()=>{
  if(convoy.depot.urgent===item)return
  setUrgent(convoy,item)
  s.history.push({urgent:item,at:s.life.elapsed})
  urgencyPanel()
  showTrip()
  $('fleetNotice').textContent=item?tr('Приоритет автопарка — ')+goods[item].name.toLowerCase()+'.':tr('Приоритет снова зависит от запасов купола.')
 }
 $('urgent').append(btn)
}
function showTrip(){
 const car=activeCar(),task=car.task
 $('currentTrip').textContent=tripPhase(car)+(task?' · '+goods[task.item].name+' · '+tripName(task):'')+
  (car.loaded?tr(' · Сначала довезёт груз.'):'')
}
function changeJobs(jobs,fallback=activeCar().fallback){
 const car=activeCar()
 setRoutes(convoy,car,jobs,fallback)
 s.history.push({car:selectedCar+1,jobs:structuredClone(car.jobs),fallback:car.fallback,at:s.life.elapsed})
 showTrip()
 drawOrders()
 updateAssign()
}
function drawOrders(){
 const car=activeCar()
 const list=$('orders')
 list.replaceChildren()
 $('fallbackLabel').hidden=!car.jobs.length
 $('fallback').checked=car.fallback
 if(!car.jobs.length){
  const empty=document.createElement('p')
  empty.textContent=tr('Автовыбор рейсов. Добавь маршрут, чтобы ровер выполнял его в первую очередь.')
  list.append(empty)
 }
 car.jobs.forEach((job,i)=>{
  const row=document.createElement('div')
  row.className='order'
  row.style.setProperty('--tone',tone(job.item))
  const name=goods[job.item].name
  const label=document.createElement('span')
  const bold=document.createElement('b')
  bold.textContent=name
  label.append(bold,tripName(job))
  const priority=document.createElement('select')
  priority.setAttribute('aria-label',tr('Приоритет · ')+name+' · '+tripName(job))
  selectOptions(priority,[1,2,3],v=>priorityNames[v-1])
  priority.value=job.priority
  priority.onchange=()=>{
   const jobs=car.jobs.slice()
   jobs[i]={...job,priority:+priority.value}
   changeJobs(jobs)
   list.children[i].querySelector('select').focus()
   $('fleetNotice').textContent=tr('Приоритет изменён. Сначала ровер берёт доступные срочные рейсы.')
  }
  const remove=document.createElement('button')
  remove.textContent='×';remove.className='remove'
  remove.setAttribute('aria-label',tr('Удалить маршрут · ')+name+' · '+tripName(job))
  remove.onclick=()=>{
   changeJobs(car.jobs.filter((_,k)=>k!==i))
   const next=list.children[Math.min(i,car.jobs.length-1)]
   ;(next?.querySelector('button')||$('resource')).focus()
   $('fleetNotice').textContent=car.jobs.length?tr('Маршрут удалён.'):tr('Ровер вернулся к автовыбору рейсов.')
  }
  row.append(label,priority,remove)
  list.append(row)
 })
}
$('fallback').onchange=()=>{
 changeJobs(activeCar().jobs,$('fallback').checked)
 $('fleetNotice').textContent=activeCar().fallback?tr('Свободная машина поможет другим.'):tr('Только свои маршруты и срочные поставки в купол.')
}
const uniqueValues=(tasks,key)=>[...new Set(tasks.map(t=>t[key]))]
const matching=()=>convoy.catalog.filter(t=>t.item===$('resource').value)
const selectedRoute=()=>matching().find(t=>t.from===+$('pickup').value&&t.to===+$('dropoff').value)
function updateAssign(){
 const task=selectedRoute()
 const existing=activeCar().jobs.find(job=>routeKey(job)===routeKey(task))
 $('assign').disabled=!!existing
 $('priority').disabled=!!existing
 if(existing)$('priority').value=existing.priority
 $('assign').textContent=existing?tr('Назначен'):tr('+ Маршрут')
 const duration=tripTime(convoy.map,task.from,task.to,s.campaign?roverFactor(s.campaign):frontierSpeed(s.frontier)*(activeStorm()&&!has(s,6)?.5:1))
 const count=stockOf(convoy.depot,task.from,task.item)
 $('fleetNotice').textContent=buildingName(task.from)+tr(' · партий на складе — ')+count+tr('. В пути с грузом ≈ ')+Math.ceil(duration)+tr(' с.')
}
function destinations(){
 const choices=matching().filter(t=>t.from===+$('pickup').value)
 selectOptions($('dropoff'),uniqueValues(choices,'to'),buildingName)
 updateAssign()
}
function sources(){
 selectOptions($('pickup'),uniqueValues(matching(),'from'),buildingName)
 destinations()
}
$('resource').onchange=sources
$('pickup').onchange=destinations
$('dropoff').onchange=updateAssign
selectOptions($('priority'),[1,2,3],v=>priorityNames[v-1])
$('newOrder').onsubmit=e=>{
 e.preventDefault()
 if($('assign').disabled)return
 const task=selectedRoute()
 changeJobs([...activeCar().jobs,{...task,priority:+$('priority').value}])
 $('orders').scrollTop=$('orders').scrollHeight
 $('fleetNotice').textContent=tr('Ровер №')+(selectedCar+1)+' · '+goods[task.item].name+' · '+tripName(task)+tr('. Рейс повторяется.')
}
function selectCar(i){
 selectedCar=i
 Array.from($('rovers').children).forEach((btn,k)=>btn.setAttribute('aria-pressed',String(i===k)))
 showTrip()
 drawOrders()
 updateAssign()
 if(!s.base.length)$('fleetNotice').textContent=tr('Доставь модули, чтобы открыть новые маршруты.')
}
function fleetShop(index){
 const cost=roverPrice(convoy)
 $('balance').textContent=s.cash+tr(' млн')
 $('buyRover').disabled=s.cash<cost
 $('buyRover').textContent=s.cash<cost?tr('Ровер за ')+cost+tr(' млн · не хватает ')+(cost-s.cash):tr('+ Купить ровер за ')+cost+tr(' млн')
 $('rovers').replaceChildren()
 convoy.cars.forEach((car,i)=>{
  const btn=document.createElement('button')
  btn.append(roverIcon.cloneNode(true),tr('№')+(i+1))
  btn.setAttribute('aria-label',tr('Ровер №')+(i+1))
  btn.onclick=()=>selectCar(i)
  $('rovers').append(btn)
 })
 selectCar(index)
}
$('buyRover').onclick=()=>{
 if(!fleet.open||flight||moving!==null||!buyRover(s,convoy))return
 render()
 fleetShop(convoy.cars.length-1)
 if(guided()){$('doneFleet').focus();return}
 $('rovers').lastChild.focus()
 $('fleetNotice').textContent=tr('Ровер №')+convoy.cars.length+tr(' готов. Назначь маршрут или оставь автовыбор.')
}
function openFleet(index){
 if(!canUseFleet()||flight||moving!==null||!convoy||over(s))return
 const items=Object.keys(goods).filter(k=>convoy.catalog.some(t=>t.item===k))
 selectOptions($('resource'),items,k=>goods[k].name)
 $('priority').value=1
 selectedCar=index
 sources()
 urgencyPanel()
 fleetShop(index)
 fleet.showModal()
 syncMode()
 fleet.scrollTop=0
}
$('manageFleet').onclick=()=>openFleet(Math.min(selectedCar,convoy.cars.length-1))
$('closeFleet').onclick=$('doneFleet').onclick=()=>fleet.close()
fleet.onclose=()=>{last=0;syncView()}
