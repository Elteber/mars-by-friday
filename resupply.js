'use strict'
const dropPanel=$('resupply')
const supplyButtons={}
function changeDrops(action){
 if(!convoy||flight||checkDeadline()||over(s)||!orderDrop(convoy,action))return
 s.history.push({drop:action,at:s.life.elapsed})
 supplyPanel()
 dirty=true
}
for(const item of vitals){
 const button=document.createElement('button')
 button.style.setProperty('--tone',tone(item))
 button.innerHTML='<b>+ '+goods[item].name+'</b><span></span>'
 button.onclick=()=>changeDrops(item)
 supplyButtons[item]=button
 $('dropGoods').append(button)
}
$('repeatDrops').onclick=()=>changeDrops('repeat')
$('stopDrops').onclick=()=>changeDrops('stop')
dropPanel.addEventListener('toggle',()=>supplyPanel())
function supplyPanel(){
 if(!convoy||$('supplyBtn').hidden)return
 const depot=convoy.depot,d=depot.drops
 const count=d.queue.length,eta=Math.ceil(d.remaining/(depot.fastDrops?2:1)-1e-8)
 const busy=d.remaining>0
 const cargo=busy?d.queue[0]:null
 const badge=depot.grounded?'Ⅱ':(d.repeat?'↻ ':'')+(busy?eta+tr(' с'):count?tr('Порт'):'')
 writeIfChanged('dropBadge',badge)
 if(!dropPanel.matches(':popover-open'))return
 $('dropTitle').classList.toggle('starSheep',!!depot.fastDrops)
 writeIfChanged('dropStatus',busy?goods[cargo].name+tr(' → Порт'):count?tr('Порт заполнен'):tr('Выбери припасы'))
 writeIfChanged('dropETA',depot.grounded?incidentTitle(3):paused?tr('Пауза'):busy?eta+tr(' с'):'')
 $('dropProgress').value=busy?dropSeconds-d.remaining:0
 for(const item of vitals){
  const btn=supplyButtons[item]
  btn.disabled=count>=dropSlots
  const label=tr('В порту ')+stockOf(depot,port,item)+'/'+portCapacity
  if(btn.lastChild.textContent!==label)btn.lastChild.textContent=label
 }
 writeIfChanged('dropCount',tr('Очередь ')+count+' / '+dropSlots)
 writeIfChanged('dropTotal',tr('Доставлено ')+d.landed)
 writeIfChanged('dropQueue',count?d.queue.map(item=>goods[item].name).join(' → '):tr('Капсул в очереди нет'))
 $('repeatDrops').setAttribute('aria-pressed',String(d.repeat))
 writeIfChanged('repeatDrops',d.repeat?tr('↻ Повтор вкл.'):tr('↻ Повторять'))
 $('stopDrops').disabled=!d.repeat&&count<=(busy?1:0)
 writeIfChanged('dropHint',count&&!busy?tr('Освободи порт. Назначь роверу маршрут «Порт → Купол» в автопарке.'):
  count===dropSlots?tr('Все места заняты. Очистка оставит только летящую капсулу.'):
  d.repeat?tr('После посадки груз вернётся в конец очереди. Отключи повтор для последнего круга.'):
  tr('Повтор запустит очередь по кругу. Капсулу в полёте отменить нельзя.'))
}

// Draw a braking capsule and the crates that have not yet been collected.
function drawShipment(b,depot){
 const d=depot.drops
 if(!d.landed&&!d.remaining)return
 const bay=parts(b)
 vitals.forEach((item,i)=>{
  for(let n=0;n<stockOf(depot,port,item);n++){
   const x=(i-1)*21,y=31
   bay.panel(x,y,11+14*n,18,16,14,graphite)
   bay.panel(x,y,12+14*n,19,17,9,goods[item].color,.55)
   bay.panel(x,y,18+14*n,5,16,1,hull)
  }
 })
 if(!d.remaining)return
 const u=d.remaining/dropSeconds
 const craft=onSphere(b,-.2*u*u,-.08*u*u)
 if(u<.55)gameSound.emit(d,'engine',mul(craft.z,1+.44*u*u),.58*(1-u),1.35)
 if(reduced)return
 const {cyl,bar,at}=parts(craft,mul(craft.z,1.005+.44*u*u))
 const color=goods[d.queue[0]].color
 cyl(0,0,3,20,5,graphite)
 cyl(0,0,8,19,23,hull,10)
 cyl(0,0,12,18.5,8,color,16,.6)
 cyl(0,0,31,10,5,slate,8)
 const model=depot.fastDrops?'starsheep':'balcon'
 paintMark(model,at(0,0,36.2),craft.x,craft.y,11)
 for(let i=0;i<4;i++){
  const f=twist(craft,(i+.5)*PI/2)
  const plate=parts(f,at(0,0,17))
  plate.panel(0,-17,0,12,3,12,graphite)
  paintMark(model,plate.at(0,-18.65,0),f.x,f.z,11)
 }
 for(let i=0;i<4;i++){
  const a=i*PI/2
  bar([cos(a)*15,sin(a)*15,13],[cos(a)*24,sin(a)*24,0],1.6,iron)
 }
 if(u<.55)cyl(0,0,3,6,-Math.min(24,u*u*440),amber,0,1)
}
