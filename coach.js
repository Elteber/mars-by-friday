'use strict'
// The coach reads the live simulation. It never makes a purchase or changes
// routes without a specific player action. Flight dispatch remains independent.
const money=n=>cityNumber(n)+tr(' млн')
const secs=n=>Math.max(0,Math.ceil(n))+tr(' с')
const expandLabel=tx('Улучшить','Upgrade')
const showLabel=tx('Показать','Show me')
const cityLessonNames=[
 tx('Расширить купол','Expand the dome'),tx('Первые налоги','First taxes'),
 tx('Отчёт инвесторам','Investor update'),tx('Новая технология','New technology'),
 tx('Второй город','Second city'),tx('Связать города','Connect the cities'),
 tx('Защитить колонию','Protect the colony'),tx('Тысяча жителей','A thousand residents')
]
function previewUpgrade(town,i){
 const limits=cityLimits(town)
 const before=Math.min(...limits)
 const next=limits.slice()
 next[i]*=2
 const after=Math.min(...next)
 const limiter=cityNames[next.indexOf(after)]
 return tx('Вместимость города ','City capacity ')+cityNumber(before)+' → '+cityNumber(after)+
  tx('. Следующий предел — ','. Next limit · ')+limiter+'.'
}
let inspectedSite,inspectedBuilding
function inspectBuilding(id,siteId=s.site){
 if(!convoy||over(s)||flight)return
 const town=s.cities?.towns[siteId],i=cityBuildings.indexOf(id)
 const remote=siteId!==s.site
 const cityModule=!!town&&i>=0
 inspectedBuilding=id;inspectedSite=siteId
 $('buildingSite').textContent=sites[siteId].short
 $('buildingTitle').textContent=buildingName(id)+(cityModule?tr(' · ур. ')+town.levels[i]:'')
 const img=$('grid').children[id]?.querySelector('img')
 $('model').replaceChildren(...(img?[img.cloneNode()]:[]))
 const routes=convoy.catalog.filter(r=>r.to===id||r.from===id)
 const details=id===hub?tx('Координирует работу базы.','Coordinates base operations.'):
  id===port?tx('Принимает капсулы и шаттлы. Роверы забирают груз отсюда.','Receives capsules and shuttles. Rovers pick up cargo here.'):
  modules[id][2]
 $('buildingInfo').textContent=cityModule?tx('Жители · ','Residents · ')+cityNumber(town.population)+' / '+cityNumber(Math.min(...cityLimits(town))):
  details+(i>=0?tx(' Улучшения откроются после проверки снабжения 100 жителей.',' Upgrades unlock after the trial with 100 residents.'):'')
 $('buildingLine').textContent=buildingComment(id)
 $('limits').replaceChildren()
 $('upgradeHere').hidden=$('afterUpgrade').hidden=!cityModule
 if(cityModule){
  const limits=cityLimits(town)
  limits.forEach((value,k)=>{
   const row=document.createElement('div')
   row.className='row'
   const cap=document.createElement('b')
   cap.textContent=cityNumber(value)
   const limiting=value===Math.min(...limits)
   row.classList.toggle('limiting',limiting)
   row.append(cityNames[k]+(limiting?tx(' · предел',' · limit'):''),cap)
   $('limits').append(row)
  })
  const cost=cityCost(town,i)
  $('afterUpgrade').textContent=previewUpgrade(town,i)
  $('upgradeHere').disabled=blockedBuild(s)||s.cash<cost
  $('upgradeHere').textContent=blockedBuild(s)?incidentTitle(5):s.cash<cost?tx('Не хватает ','Need another ')+money(cost-s.cash):expandLabel+' · '+money(cost)
 }
 $('moveHere').hidden=remote||!canMove()
 $('zoomHere').hidden=cargoVisible()
 $('routeHere').hidden=!remote&&(!routes.length||!canUseFleet()||guided()||cargoVisible())
 $('routeHere').textContent=remote?tr('Перелёты'):tx('Маршруты','Routes')
 if(!$('building').open)$('building').showModal()
}
$('upgradeHere').onclick=()=>{
 const id=inspectedSite,i=cityBuildings.indexOf(inspectedBuilding)
 if(blockedBuild(s)||!upgradeCity(s,id,i))return
 $('building').close()
 afterAction('')
}
function showSite(id,cities=true){
 if(!airOpen)openAir(cities)
 else if(cityMap!==cities)$('switchMap').click()
 selectAir(id)
}
$('moveHere').textContent=tx('Перенести','Move')
$('moveHere').onclick=()=>{
 $('building').close()
 if(airOpen)closeAir()
 beginMove(inspectedBuilding)
}
$('zoomHere').textContent=tx('Приблизить','Zoom in')
$('zoomHere').onclick=()=>{
 $('building').close()
 if(inspectedSite!==s.site){showSite(inspectedSite);zoomAir(true);return}
 if(airOpen)closeAir()
 enterSurface({id:inspectedBuilding})
}
$('routeHere').onclick=()=>{
 $('building').close()
 if(inspectedSite!==s.site)return showSite(inspectedSite,false)
 if(airOpen)closeAir()
 const route=convoy.catalog.find(r=>r.from===inspectedBuilding||r.to===inspectedBuilding)
 openFleet(0)
 $('resource').value=route.item;sources()
 $('pickup').value=route.from;destinations()
 $('dropoff').value=route.to;updateAssign()
 $('resource').focus()
}
function deliveryRisk(){
 const speed=s.campaign?roverFactor(s.campaign):frontierSpeed(s.frontier)*(activeStorm()&&!has(s,6)?.5:1)
 const d=convoy.depot
 let worst=null
 for(const item of vitals){
  const drain=s.crew/100+eventDrain(s.campaign||s.frontier,item)/lifeRules[item].rate
  const left=secondsLeft(d,item)/drain
  if(left>12)continue
  let eta=Infinity
  convoy.cars.forEach(car=>{
   const job=car.task
   if(job?.to!==4||job.item!==item)return
   const unload=remainingTime(car,speed)+(car.route ? .48 : 0)
   const journey=car.loaded?0:tripTime(convoy.map,job.from,4,speed)+.48
   eta=Math.min(eta,unload+journey)
  })
  if(eta<=left)continue
  const margin=left+lifeRules[item].grace-s.life.empty[item]
  if(!worst||margin<worst.margin)worst={item,eta,left,margin}
 }
 return worst
}
function trialCoach(){
 const risk=deliveryRisk()
 const help=$('trialHelp')
 const action=risk&&convoy.depot.urgent!==risk.item
 help.hidden=!action
 const hint=paused?tx('Сними паузу, чтобы продолжить проверку.','Resume to continue the trial.'):
  risk?goods[risk.item].name+' · '+secs(risk.left)+'. '+(Number.isFinite(risk.eta)?
   tx('Ровер прибудет через ≈ ','Rover ETA ≈ ')+secs(risk.eta)+'.':tx('Пока нет рейса в купол.','No delivery to the dome yet.')):
  tx('Нужны 45 с без перебоев. При дефиците отсчёт начнётся заново.','Keep supplies flowing for 45s. An empty tank restarts the clock.')
 writeIfChanged('trialAdvice','Brok · '+hint)
 if(action){
  writeIfChanged('trialHelp',tx('Срочно · ','Prioritize · ')+goods[risk.item].name)
  help.onclick=()=>givePriority(risk.item)
 }
}
function givePriority(item){
 setUrgent(convoy,item)
 s.history.push({urgent:item,at:s.life.elapsed})
 if(s.campaign)afterAction('')
 else trialCoach()
}
function pledgeProjection(){
 const c=s.campaign,p=c.pledge
 if(!p)return ''
 const seconds=(p.due-c.ticks)/20
 const waves=Math.floor((seconds+s.cities.cycle+1e-6)/cityCycle)
 let estimate=population(s)
 for(const [id,town] of Object.entries(s.cities.towns)){
  const wave=cityWave(s,convoy.depot,id)
  if(wave.shortage||!waves)continue
  const seats=(c.tech[0]===3?100:50)*2**(Math.min(...town.levels)-1)
  const boost=c.buzz?.effect==='settlers'?Math.min(seconds,(c.buzz.until-c.ticks)/20):0
  const extraWaves=Math.max(0,Math.floor((boost+s.cities.cycle+1e-6)/cityCycle)-1)
  estimate+=Math.min(wave.capacity-town.population,wave.arrivals+(waves-1)*seats+extraWaves*25)
 }
 return tx('Через ','In ')+secs(seconds)+tx(' ожидаю около ',' expect about ')+cityNumber(estimate)+' / '+cityNumber(p.n)+tx(' по обещанию. ',' pledged. ')
}
function survivalStatus(c){
 const left=prepSeconds-c.ticks/20
 return left>0?tx('Подготовка · ','Preparation · ')+secs(left):tx('Дежурство','On watch')
}
function cityAdvice(){
 const c=s.campaign,d=convoy.depot,air=d.air,towns=s.cities.towns
 const news=()=>showControl('news'),social=()=>showControl('social'),tech=()=>showControl('lab')
 const tip=(title,body,label,go,show)=>({title,body,label,go,show})
 const alerts=tr('События')
 if(c.event>=0){
  const active=c.active>=0,left=secs(((active?c.expires:c.impact)-c.ticks)/20)
  const deadline=(active?tx('Восстановление через ','Recovery in '):c.event===4?tx('Осталось ','Time left '):tx('До удара ','Impact in '))+left+'. '
  const action=c.event===4?tx('Забрать бонус','Claim bonus'):active?tx('Ремонт','Repair'):tx('Защита','Prevent')
  const kit=c.kits>0&&s.cash<responseCost(c)
  const label=kit?tx('Применить комплект','Deploy kit'):action+(responseCost(c)?' · '+money(responseCost(c)):'')
  const description=incidentAdvice(c)
  const act=()=>{if(kit?emergencyKit(s,convoy):dealWithEvent(s,convoy))afterAction('')}
  if(c.event===2&&c.tech[2]===3&&!c.shortage)return tip(eventTitle(c),deadline+description,alerts,news,showIncident)
  if(!kit&&s.cash<responseCost(c)){
   const option=reliefOption(c)
   return tip(eventTitle(c),deadline+description,option?.label??tx('Найти деньги','Get funds'),option?.run??social,showIncident)
  }
  return tip(eventTitle(c),deadline+description,label,act,showIncident)
 }
 const risk=deliveryRisk()
 if(risk){
  const {item,eta,left}=risk
  const late=Number.isFinite(eta)?tx('Ровер прибудет через ≈ ','Rover ETA ≈ ')+secs(eta)+'.':tx('Ровер ещё не назначен.','No rover assigned yet.')
  const title=goods[item].name+' · '+secs(left)
  const fleetView=()=>{if(airOpen)closeAir();openFleet(0)}
  if(d.urgent!==item)return tip(title,late+tx(' Дай грузу приоритет.',' Prioritize this shipment.'),tx('Вне очереди','Prioritize'),()=>givePriority(item),fleetView)
  if(!d.grounded&&!d.drops.queue.includes(item)&&d.drops.queue.length<dropSlots&&stockOf(d,port,item)<portCapacity){
   return tip(title,late+tx(' Вызови резерв в порт.',' Send backup to the port.'),tx('Заказать капсулу','Order capsule'),()=>{changeDrops(item);afterAction('')},fleetView)
  }
  return tip(title,late+tx(' Проверь маршрут к куполу.',' Check the route to the dome.'),tr('Автопарк'),fleetView)
 }
 if(paused)return tip(tr('Пауза'),tx('Сними паузу для доставки и заселения.','Resume for deliveries and settlements.'),tr('Продолжить'),()=>$('pause').click())
 const seconds=secs(cityCycle-s.cities.cycle)
 const tax='+'+money(cityRevenue(s))+tr(' через ')+seconds+'. '
 const report=tx('Открыть Twerter','Open Twerter')
 const lab=tr('Технологии')
 const step=c.lesson
 const title=cityLessonNames[step-8]
 if(step===16&&!c.graduated){
  return tip(tx('15 / 15 · Марс заселён','15 / 15 · Mars settled'),tx('Ты провёл 1 000 человек от первой посадки до сети городов. Можно строить дальше.','From first landing to a network of cities with 1,000 residents. Keep building at your own pace.'),tr('Продолжить'),()=>{
   c.graduated=true;afterAction('')
  },openShare)
 }
 const prefix=pledgeProjection()
 const showTown=()=>showSite(s.site)
 if(step===9)return tip(title,tax+tx('Города платят каждые 8 с. Доход растёт каждые 250 жителей.','Cities pay every 8s. Income rises every 250 residents.'),tr('Города'),showTown)
 if(step===10)return tip(title,tx('Опубликуй отчёт в Twerter за 5 млн или рискни с обещанием.','Post a construction report for 5M on Twerter or risk a pledge.'),report,social)
 if(step===11)return tip(title,prefix+tx('Улучши любой проект. SpaceKeks II ускорит капсулы вдвое за 6 млн. ','Upgrade any project. SpaceKeks II doubles drop speed for 6M. ')+tax,lab,tech)
 if(step===14)return tip(title,tx('Скоро метеоритный дождь. Оставь 4 млн на защиту или 9 млн на ремонт.','Meteor shower incoming. Keep 4M for prevention or 9M for repairs.'),alerts,news)
 if(mode==='survival'){
  const advice=c.ticks<prepSeconds*20?
   tx('Проверь запасы и подготовь роверы. Первые две минуты безопасны.','Check supplies and prepare the fleet. The first two minutes are safe.'):
   tx('Держи до 21 млн на защиту. Предупрежу за 20 с до удара.','Keep up to 21M for prevention. I’ll warn you 20s before impact.')
  return tip(survivalStatus(c),advice+tx(' Комплектов — ',' Kits left · ')+c.kits+'.',alerts,news)
 }
 if(mode==='terraform'&&c.air+climateRate(s)*(c.limit-c.ticks/20)<100)
  return tip(tx('Атмосфера отстаёт','Atmosphere behind schedule'),tx('Нужна ещё станция за ','Add a station for ')+money(10+5*c.stations)+'. '+tax,tx('Климат','Climate'),news)
 if(mode==='billionaire'&&!c.pledge&&c.ticks>=c.nextPost)
  return tip(tx('Подними цену акции','Raise the share price'),tx('Отчёт даст +5 к акции. Обещание принесёт больше, если успеешь.','Reports add 5 stock points. Pledges pay more if met on time.'),report,social)
 const ids=Object.keys(towns).map(Number)
 const other=ids.find(i=>i!==s.site)
 if(step===13){
  const field=air.fields[other]
  const watch=()=>showSite(other,false)
  const route=field.route
  const craft=field.craft
  if(!route||route.to!==s.site||route.item!==field.product)
   return tip(title,tx('Запусти регулярную линию в столицу. Груз — ','Start a regular line to the capital for ')+goods[field.product].name+'.',tx('Запустить линию','Start service'),()=>{
    linkFields(air,other,s.site,field.product);airVersion='';afterAction('')
   },watch)
  const wait=airWait(convoy,other)
  if(!craft&&wait===tr('Ждём место у получателя'))return tip(title,tx('Порт столицы заполнен. Назначь роверу маршрут от порта к куполу.','Capital port full. Assign a port-to-dome route.'),tr('Автопарк'),()=>{if(airOpen)closeAir();inspectBuilding(port)},watch)
  return tip(title,craft?goods[craft.item].name+' → '+sites[craft.to].short+' · '+secs(craft.left/(d.relay?1.5:1)):tx('Линия уже работает. Ждём первую доставку после основания города.','Service online. Wait for the first delivery after founding the city.'),tr('Перелёты'),watch)
 }
 const options=ids.map(id=>{
  const w=cityWave(s,d,id),town=towns[id],i=w.bottleneck
  return {id,town,i,w,cost:cityCost(town,i)}
 }).sort((a,b)=>Number(!!a.w.arrivals)-Number(!!b.w.arrivals)||a.cost-b.cost)
 const buildMore=step===12||(!title&&ids.length<sites.length&&options[0].cost>=foundingCost)
 if(buildMore){
  const id=sites.findIndex((v,i)=>!towns[i]&&air.fields[i])
  const target=id>=0?id:air.landing?.to??sites.findIndex((v,i)=>!towns[i])
  const show=()=>showSite(target)
  const name=title||tx('Новая площадка','New site')
  if(id>=0)return tip(name,prefix+sites[id].short+tx(' готов. Город стоит 10 млн. ',' is ready. Found a city for 10M. ')+tax,tx('К форпосту','View outpost'),show)
  if(air.landing)return tip(name,tx('Роботы прибудут через ','Robots arrive in ')+secs(air.landing.left/(d.relay?1.5:1))+'.',tr('Перелёты'),show)
  return tip(name,prefix+tx('Высади роботов бесплатно. Затем основать город можно за 10 млн.','Land robots for free. Then spend 10M to found a city.'),tx('Выбрать площадку','Find a site'),show)
 }
 const choice=step===8?options.find(o=>o.id===s.site):options[0]
 const {town,id}=choice
 const i=step===8?0:choice.i,cost=cityCost(town,i)
 const show=()=>inspectBuilding(cityBuildings[i],id)
 const nextName=title||tx('Расширь город','Grow the city')
 const progress=step===15?cityNumber(population(s))+' / 1 000 · ':''
 const lead=prefix+progress+sites[id].short+' · '+cityNames[i]+' '+cityNumber(cityLimits(town)[i])+' → '+cityNumber(2*cityLimits(town)[i])+'. '
 if(cost>s.cash)return tip(nextName,lead+tax+tx('Не хватает ','Short by ')+money(cost-s.cash)+'.',report,social,show)
 return tip(nextName,lead+previewUpgrade(town,i),expandLabel+' · '+money(cost),()=>{
  if(upgradeCity(s,id,i))afterAction('')
 },show)
}
function collapseAdvice(collapsed){
 dirty=true
 $('advice').hidden=collapsed
 $('askBrok').setAttribute('aria-expanded',String(!collapsed))
}
const compactCoach=matchMedia('(max-height:710px) and (orientation:portrait), (max-height:550px) and (orientation:landscape)')
compactCoach.addEventListener('change',()=>collapseAdvice(compactCoach.matches))
collapseAdvice(compactCoach.matches)
$('askBrok').onclick=()=>collapseAdvice(!$('advice').hidden)
$('dismissTip').onclick=()=>{collapseAdvice(true);$('askBrok').focus()}
$('openTech').onclick=()=>showControl('lab')
$('openX').onclick=()=>showControl('social')
function coachTick(){
 const c=s.campaign,n=c.lesson,tip=cityAdvice()
 if(n===16&&!c.graduated&&$('bridge').dataset.lesson!=='16')collapseAdvice(false)
 $('bridge').dataset.lesson=String(n)
 const mission=n&&n<=15?tr('Миссия ')+n+' / 15':''
 const alert=c.event>=0
 const phase=alert?(c.active>=0?'impact':'forecast'):''
 const bridge=$('bridge')
 if(phase&&!bridge.dataset.phase){
  bridge.dataset.reopen=String($('advice').hidden)
  collapseAdvice(false)
 }else if(!phase&&bridge.dataset.phase&&bridge.dataset.reopen==='true')collapseAdvice(true)
 bridge.dataset.phase=phase
 $('bridge').classList.toggle('urgent',alert)
 writeIfChanged('advisorName','Brok'+(alert?(c.active>=0?tx(' · Авария',' · Incident'):tx(' · Прогноз',' · Forecast')):mission?'  /  '+mission:''))
 writeIfChanged('askBrok',n&&n<=15?'Brok · '+n+'/15':'Brok')
 writeIfChanged('tipTitle',tip.title)
 writeIfChanged('tipBody',tip.body)
 writeIfChanged('doTip',tip.label)
 $('doTip').onclick=tip.go
 $('showTip').hidden=!tip.show
 $('showTip').textContent=tip.show===openShare?tr('Поделиться'):showLabel
 $('showTip').onclick=tip.show||null
}

// Initial expedition. Protect the launch budget and let the player handle
// an incident directly from the current objective or supply trial.
const fieldResponses={
 0:[tx('Укрой роверы от осколков, чтобы сохранить скорость.','Shield the rovers from debris to keep them moving.'),
    tx('Скорость упала на 30%. Освободи путь к базе.','Rovers slowed by 30%. Clear the route to base.'),
    tx('Укрыть роверы','Shield rovers'),tx('Расчистить путь','Clear route')],
 1:[tx('Закрой панели, пока их не занесло пылью.','Cover the panels before dust builds up.'),
    tx('Панели не дают энергии. Удали пыль, чтобы запитать скважину.','Power is down. Clear dust to restart the well.'),
    tx('Закрыть панели','Cover panels'),tx('Очистить панели','Clean panels')],
 2:[tx('Переключи связь на резерв, чтобы сохранить авторейсы.','Switch to a backup link to keep dispatch online.'),
    tx('Связь пропала. Подключи резервную антенну.','Link lost. Activate the backup antenna.'),
    tx('Включить резерв','Use backup'),tx('Вернуть связь','Reconnect')],
 6:[tx('Изолируй заражённый отсек, чтобы не потерять еду.','Isolate the affected bay to protect food stores.'),
    tx('Еда портится. Очисти хранилище, чтобы остановить потери.','Food is spoiling. Clean the store to stop losses.'),
    tx('Изолировать отсек','Isolate bay'),tx('Очистить склад','Clean store')],
 7:[tx('Проверь уплотнения до утечки.','Check seals before a leak starts.'),
    tx('Устрани утечку, пока бак не опустел.','Seal the leak before the tank runs dry.'),
    tx('Проверить клапан','Check valve'),tx('Заделать течь','Seal leak')]
}
function frontierHUD(){
 const c=s.frontier,box=$('baseAlert')
 if(!c||c.event<0||over(s)||!fieldVisible()){
  if(!box.hidden)box.hidden=true
  return
 }
 const parent=s.crew===100?$('trial'):guided()&&!surfaceCam?$('guide'):document.querySelector('.scene')
 if(box.parentNode!==parent)parent.append(box)
 const active=c.active>=0,copy=fieldResponses[c.event]
 box.hidden=false
 box.classList.toggle('impact',active)
 writeIfChanged('basePhase',active?tx('Brok · Авария','Brok · Incident'):tx('Brok · Прогноз','Brok · Forecast'))
 writeIfChanged('baseCountdown',(paused?'Ⅱ ':'')+(active?tx('Ремонт · ','Recovery · '):tx('До удара · ','Impact · '))+secs(((active?c.expires:c.impact)-c.ticks)/20))
 writeIfChanged('baseThreat',c.shortage?goods[c.shortage].name+' · '+tx('утечка','leak'):incidentTitle(c.event))
 writeIfChanged('baseTip',copy[Number(active)])
 writeIfChanged('baseRespond',copy[2+Number(active)])
}
$('baseRespond').onclick=()=>{
 const c=s.frontier
 if(!c||c.event<0||!fieldVisible()||over(s))return
 s.history.push({response:c.event,repair:c.active>=0,at:s.life.elapsed})
 const repaired=c.active>=0
 clearFrontier(s,convoy)
 if(!guided())broadcast(repaired?tx('Системы восстановлены.','Systems restored.'):tx('Угроза устранена.','Threat prevented.'))
 dirty=true
 frontierHUD()
 if(guided()&&s.crew<100)$('guideGo').focus({preventScroll:true})
 else screen3.focus({preventScroll:true})
}

function threatenedSupply(c){
 const items=c.crisis?.tanks??(c.shortage?[c.shortage]:c.event===6?['food']:vitals)
 const reserve=item=>stockOf(convoy.depot,4,item)/(lifeRules[item].rate*s.crew/100+eventDrain(c,item))
 return items.reduce((a,b)=>reserve(a)<reserve(b)?a:b)
}
function incidentAdvice(c){
 const hit=c.active>=0,resource=threatenedSupply(c),name=goods[resource].name
 const wave=currentCrisis(c)
 if(wave){
  const tanks=wave.tanks.map(k=>goods[k].name).join(' + ')
  if(!hit)return tanks+tx(' под угрозой. Включи защиту до потери 75% запаса.',' at risk. Prevent the 75% loss before impact.')
  return name+tx(' закончится раньше всего. ',' will run out first. ')+(c.kits?
   tx('Комплект остановит утечку и заполнит баки.','Deploy a kit to seal leaks and refill tanks.'):
   tx('Устрани утечку и задай грузу приоритет.','Repair the leak and prioritize delivery.'))
 }
 const backup=c.tech[2]===3
 const hints=[
  [tx('Защити дороги от осколков. Первым пополни запас «','Shield roads from debris. Restock ')+name+tx('».',' first.'),
   tx('Роверы едут в пять раз медленнее. Расчисти дороги или дай приоритет грузу «','Rovers are at 20% speed. Repair roads or prioritize ')+name+tx('».','.')],
  [tx('Панели отключатся. Подготовь защиту или закажи запас с орбиты.','Panels will shut down. Protect them or order orbital supplies.'),
   tx('Панели встали. Очисти их или вызови капсулу, пока скважина без питания.','Panels offline. Repair them or order a drop while the well has no power.')],
  [backup?tx('Резерв StarDrink III уже защищает связь. Можно сэкономить на защите.','StarDrink III covers the outage. You can save the prevention fee.'):tx('Перенаправь сигнал, чтобы сохранить шаттлы и автодиспетчер.','Reroute the signal to keep shuttles and auto-dispatch online.'),
   backup?tx('Резервная сеть работает. Дождись восстановления спутника.','Backup online. Wait for satellite recovery.'):tx('Шаттлы остановлены. Восстанови связь или назначь роверам местные маршруты.','Shuttles grounded. Restore the link or assign local rover routes.')],
  [tx('Защити ракету. Иначе потеряешь груз или 5 млн, акция упадёт на 20.','Protect the rocket or lose a drop or 5M and 20 stock points.'),
   (c.lostDrop?tx('Потерян груз «','Lost cargo · ')+goods[c.lostDrop].name+tx('». ','. '):tx('Потеряно 5 млн. ','Lost 5M. '))+tx('Отремонтируй порт для новых поставок.','Repair the port to resume drops.')],
  [lakeTip,lakeTip],
  [tx('Проверь Optiminus до сбоя или заверши важные улучшения сейчас.','Check Optiminus or finish critical upgrades now.'),
   tx('Стройка встала. Перезапусти Optiminus или займись поставками до восстановления.','Construction halted. Repair Optiminus or handle supplies until recovery.')],
  [tx('Изолируй заражённый отсек или закажи еду с орбиты.','Isolate the affected bay or order food from orbit.'),
   tx('Еда портится. Очисти ферму и дай еде приоритет.','Food is spoiling. Repair the farm and prioritize food.')],
  [name+tx(' под угрозой. Проверь клапаны или пополни бак заранее.',' at risk. Check valves or restock before impact.'),
   name+tx(' убывает. Заделай течь и отправь ровер к куполу.',' is leaking. Seal the tank and send a rover to the dome.')]
 ]
 if(backup&&c.event===2&&c.shortage)return hints[7][Number(hit)]+tx(' Резерв StarDrink сохраняет связь.',' StarDrink backup keeps the link online.')
 const extra=c.shortage&&c.event!==7?' '+name+(hit?tx(' тоже убывает.',' is also leaking.'):tx(' тоже под угрозой.',' also at risk.')):''
 return hints[c.event][Number(hit)]+extra
}
function reliefOption(c){
 if(c.event<0||c.event===4)return null
 const item=threatenedSupply(c),d=convoy.depot,name=goods[item].name
 if(c.event===2&&!c.shortage)return c.tech[2]===3?null:{label:tx('Местные маршруты','Local routes'),run:()=>{
  $('control').close()
  if(airOpen)closeAir()
  openFleet(0)
 }}
 if(c.event===5&&!c.shortage&&c.active<0)return {label:tx('Улучшить до сбоя','Upgrade before outage'),run:()=>$('openGrowth').click()}
 if(c.event!==3&&!d.grounded&&!d.drops.queue.includes(item)&&d.drops.queue.length<dropSlots&&stockOf(d,port,item)<portCapacity)
  return {label:tx('Капсула · ','Order drop · ')+name,run:()=>{changeDrops(item);afterAction(tx('Капсула в очереди','Drop queued'))}}
 if(d.urgent!==item)return {label:tx('Приоритет · ','Prioritize · ')+name,run:()=>givePriority(item)}
 return null
}
