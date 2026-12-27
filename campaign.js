'use strict'
const tx=(ru,en)=>english?en:ru
const campaignModes={
 rush:{title:'Mars Rush',limit:300,goal:tx('Засели как можно больше людей. Начни с улучшения купола.','Maximize population. Upgrade the dome first.')},
 billionaire:{title:'Billionaire',limit:300,goal:tx('Расти в цене. Капитализация зависит от акций, населения и технологий.','Maximize market cap through stocks, population and technology.')},
 survival:{title:'Survival',limit:600,goal:tx('Сохрани экипаж столицы из 100 человек. После двух минут подготовки кризисы могут начаться в любой момент, иногда сразу несколько.','Keep the capital’s 100 crew members alive. After two minutes to prepare, disasters can strike at any time, sometimes together.')},
 terraform:{title:'Terraform',limit:900,goal:tx('Доведи атмосферу до 100%. Строй города и запускай климатические станции.','Reach 100% atmosphere. Grow cities and launch climate stations.')},
 sandbox:{title:'Sandbox',limit:0,goal:tx('Развивай цивилизацию без таймера. Прогресс сохраняется в этом браузере.','Build without a timer. Progress saves in this browser.')},
 daily:{title:'Daily Challenge',limit:300,goal:tx('Рекорд населения. Одна площадка и одинаковые события для всех сегодня.','Population record. Everyone gets the same site and events today.')}
}
const timeLabel=seconds=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':')
const population=state=>state.cities?marsPopulation(state):state.crew
const stockValue=state=>Math.round(state.price*(10+population(state)/20+(state.campaign?.tech.reduce((a,b)=>a+b-1,0)||0)*2))
const satelliteCount=state=>(has(state,6)?6:0)+6*((state.campaign?.tech[2]||1)-1)-((state.campaign||state.frontier)?.active===2?1:0)
const climateRate=state=>.012+state.campaign.stations*.028+cityCount(state)*.009
const blockedBuild=state=>state.campaign?.active===5
const gamePosts=state=>state.met+state.miss+Number(!!state.promise)+(state.campaign?.posts||0)
const cityCount=state=>state.cities?Object.keys(state.cities.towns).length:Number(state.crew>0)
const techCost=(level)=>level===1?6:15
// The world ID also determines launch weather. Keep its three daily variants
// while giving each new expedition its own sequence of surface incidents.
const expeditionWorld=day=>Math.floor(Math.random()*33333333)*3+day%3
function nextForecast(c,initial=false){
 const pick=eventRandom(c.world+(c.sequence??0)*7919+(c.starter?173:41))
 const delay=initial?(c.starter?9+pick(10):16+pick(15)):39+pick(34)
 c.next=c.ticks+20*delay
 if(c.limit&&c.next+20*16>=c.limit*20)c.next=null
}
function initFrontier(state){
 const c=state.frontier={world:state.scenario,starter:true,ticks:0,event:-1,active:-1,sequence:0}
 nextForecast(c,true)
}
function startIncident(state,c){
 const pick=eventRandom(c.world+(c.sequence??0)*7919+(c.starter?313:103))
 const options=[0]
 if(has(state,0))options.push(1)
 if(has(state,6))options.push(2)
 if(state.crew&&has(state,2))options.push(6,7)
 if(!c.starter)options.push(3,4,5)
 if(options.length>1&&options.includes(c.previous))options.splice(options.indexOf(c.previous),1)
 c.event=c.previous=options[pick(options.length)]
 c.sequence=(c.sequence??0)+1
 const extra=!c.starter&&c.event!==4&&c.event!==6&&pick(5)===0
 c.shortage=c.event===7||extra?vitals[pick(vitals.length)]:null
 const lead=c.starter?(has(state,6)?20:15):(c.tech[2]>=2?16:11)
 const duration=c.starter?9:(c.tech[3]>=2?10:15)
 c.impact=c.ticks+lead*20
 c.expires=c.impact+duration*20
 nextForecast(c)
 if(!c.starter)addNews(c,'Mars',...incidentNames[c.event])
}
function eventDrain(c,item){
 if(!c||c.active<0)return 0
 if(c.crisis?.tanks.includes(item))return lifeRules[item].rate*1.25
 if(c.shortage===item)return lifeRules[item].rate*(c.starter ? .45 : 1.1)
 return c.active===6&&item==='food'?(c.starter ? .4 : 1.6):0
}
// Keep only the visual handoff to the returning field team. Gameplay
// effects stop on this tick, including when a kit is used mid-incident.
function resolveIncident(c){
 if(c.active>=0)c.repair={at:c.ticks,impact:c.impact,events:currentCrisis(c)?.events||[c.active],tanks:currentCrisis(c)?.tanks||(c.shortage?[c.shortage]:[])}
 c.event=c.active=-1
}
function updateIncident(c,d,dt){
 if(c.repair&&c.ticks-c.repair.at>120)delete c.repair
 if(c.event>=0&&c.ticks>=c.expires)resolveIncident(c)
 d.grounded=incidentActive(c,3)
 d.eclipse=incidentActive(c,1)
 d.offline=c.active===2&&c.tech?.[2]!==3
 if(c.active<0)return
 for(const item of vitals){
  const leak=eventDrain(c,item)
  if(leak)bin(d,4)[item]=Math.max(0,stockOf(d,4,item)-dt*leak)
 }
}
const frontierSpeed=c=>c?.active===0 ? .7 : 1
function frontierStep(state,sim,dt,visible){
 const c=state.frontier
 // Don't run through an unseen warning during a fast-forwarded flight.
 if(visible||c.active>=0||c.repair){
  c.ticks++
  if(c.ticks===c.next)startIncident(state,c)
  if(c.event>=0&&c.ticks===c.impact)c.active=c.event
 }
 updateIncident(c,sim.depot,dt)
 return frontierSpeed(c)
}
function clearFrontier(state,sim){
 resolveIncident(state.frontier)
 updateIncident(state.frontier,sim.depot,0)
}

function responseCost(c){
 const wave=currentCrisis(c)
 if(wave)return (c.active>=0?20:12)+3*(wave.tanks.length-1)+3*Number(wave.events.length>1)
 return c.event===4?0:c.active>=0?9:4
}
function addNews(c,from,ru,en){
 c.feed.unshift({from,ru,en,at:Math.floor(c.ticks/20)})
 c.feed.length=Math.min(16,c.feed.length)
}
function initCampaign(state,sim,world,fresh){
 const c=state.campaign={ticks:0,world,limit:fresh?campaignModes[state.mode].limit:0,
  posts:0,nextPost:0,pledge:null,tech:[1,1,1,1,1,1,1],feed:[],badges:[],
  active:-1,event:-1,expires:0,impact:0,next:null,solved:0,air:0,stations:0,bots:0}
 if(state.frontier){
  clearFrontier(state,sim)
  delete state.frontier
 }
 nextForecast(c,true)
 if(state.mode==='learn'){c.lesson=8;c.next=null}
 if(state.mode==='survival'){
  c.kits=2
  c.schedule=survivalSchedule(world,c.limit)
  c.next=c.schedule[0].warning*20
 }
 addNews(c,'note','Мелон, когда вы сказали «мы летим на Марс», мы думали, что «мы» включает вас.','Melon, when you said “we’re going to Mars,” we thought “we” included you.')
}
function beginCampaign(){
 const scenario=duel?.world??(mode==='daily'?seed:Math.floor(Math.random()*1e8))
 s.scenario=scenario
 s.layout=plannedLayout(s.layout)
 s.base=[0,1,2,3,4,6,7,8]
 s.day=1;s.cash=32;s.crew=100;s.life.stable=45
 convoy=createConvoy(s.layout,newDepot())
 const depot=convoy.depot
 depot.air=newAirNetwork(s.site)
 for(const item of vitals)fillDome(depot,item,29)
 s.cities={cycle:0,waves:0,towns:{[s.site]:newTown(100,depot.air.fields[s.site])}}
 initCampaign(s,convoy,scenario,true)
 s.log=campaignModes[mode].goal
 if(!s.campaign.limit)saveCities()
}
function buyTech(state,sim,i){
 const c=state.campaign,level=c.tech[i]
 if(!level||level>=3||state.cash<techCost(level)||c.finished||blockedBuild(state))return
 state.cash-=techCost(level)
 c.tech[i]++
 const {depot}=sim
 if(i===2&&!has(state,6)){
  state.layout[6]=plannedLayout(state.layout)[6]
  state.base.push(6)
 }
 if(i===6&&level===1)sim.depot.urgent="oxygen"
 if(i===4||i===1&&level===2){depot.smart=true;depot.ai=true}
 if(i===5)for(const town of Object.values(state.cities.towns))town.underground=level===2
 if(i===6&&level===2)for(const item of vitals)fillDome(depot,item,29)
 state.price+=4
 return true
}
function publish(state,kind){
 const c=state.campaign
 if(c.finished||c.ticks<c.nextPost||kind===0&&(c.pledge||c.limit&&c.ticks+1200>c.limit*20))return
 if(!Number.isInteger(kind)||kind<0||kind>=threads.length)return
 const draft=draftPost(state,kind)
 c.nextPost=c.ticks+postInterval;c.posts++
 if(kind===0){
  const n=promiseTarget(state)
  c.pledge={n,due:c.ticks+1200}
  state.cash+=20;state.price+=20
  replyToPost(state,draft,['+20 млн. Через минуту сверим обещание с переписью.','+20M. Checking the census in one minute.'])
 }else if(kind===1){
  state.cash+=5;state.price+=5
  replyToPost(state,draft,['+5 млн за отчёт. Таблицу не открывали. Боимся.','+5M for the report. Too scared to open the spreadsheet.'])
 }else{
  const diff=[-35,40,-15,25][Math.floor((Math.sin(c.world+c.posts*127)*.5+.5)*3.999)]
  const before=state.price
  state.price=Math.max(10,before+diff)
  const change=(diff>0?'+':'')+(state.price-before)
  replyToPost(state,draft,diff>0?['Акция '+change+'. Аналитики срочно объясняют, почему знали заранее.','Stock '+change+'. Analysts are scrambling to explain how they knew.']:['Акция '+change+'. Просим вернуть телефон взрослому.','Stock '+change+'. Please give the phone back to an adult.'])
 }
 return true
}
const promiseTarget=state=>population(state)+Math.max(400,Math.ceil(population(state)*.008)*100)
function dealWithEvent(state,sim){
 const c=state.campaign,price=responseCost(c)
 if(c.event<0||state.cash<price||c.finished)return false
 state.cash-=price
 if(c.event===4){
  const air=sim.depot.air
  const i=sites.findIndex((v,i)=>!air.fields[i]&&air.landing?.to!==i)
  if(i>=0){
   air.fields[i]=newAirfield(sites[i].product)
   linkFields(air,i,air.home,sites[i].product)
   addNews(c,'Mars','Основан форпост №'+(i+1),'New outpost #'+(i+1))
  }else{
   state.cash+=8
   addNews(c,'Mars','Лёд продан за 8 млн.','Ice sold for 8M.')
  }
 }else{
  addNews(c,'note',c.active>=0?'Всё починили. Виновных назначат после обеда.':'Авария отменена. Съёмочная группа просит повторить.',c.active>=0?'Fixed it. Blame will be assigned after lunch.':'Disaster averted. The documentary crew wants another take.')
  state.price+=3
 }
 if(c.lesson===14){
  c.drillPassed=true
  nextForecast(c)
 }
 c.solved++
 resolveIncident(c)
 sim.depot.offline=sim.depot.eclipse=sim.depot.grounded=false
 return true
}
const roverFactor=c=>(c.buzz?.effect==='rovers'?1.5:1)*(1+(c.tech[1]-1)*.35+c.bots*.06)*(c.active<0?1:currentCrisis(c)?.speed??(c.active===0?.2:1))
function campaignStep(state,sim,dt){
 const c=state.campaign,d=sim.depot,t=++c.ticks,tech=c.tech
 if(t===c.next&&state.mode==='survival'){
  startCrisis(c)
 }else if(t===c.next&&c.lesson===14){
  c.event=0;c.impact=t+400;c.expires=c.impact+300;c.next=t+800
  addNews(c,'Mars',...incidentNames[0])
 }else if(t===c.next){
  startIncident(state,c)
 }
 if(c.event>=0&&t===c.impact){
  if(c.event===4)c.event=-1
  else{
   c.active=c.event
   if(currentCrisis(c))for(const item of currentCrisis(c).tanks)bin(d,4)[item]*=.25
   if(incidentActive(c,3)){
    c.lostDrop=d.drops.remaining?d.drops.queue[0]:null
    state.price=Math.max(10,state.price-20)
    if(d.drops.remaining){d.drops.remaining=0;d.drops.queue.shift()}
    else state.cash=Math.max(0,state.cash-5)
   }
  }
 }
 updateIncident(c,d,dt)
 d.fastDrops=tech[0]>=2
 d.relay=tech[2]===3
 if(t%20===0){
  if(tech[5]>=2)for(const item of vitals)fillDome(d,item,.35)
  if(tech[6]>=2)fillDome(d,'oxygen',.45)
  if(tech[6]===3)for(const item of vitals)fillDome(d,item,.3)
  if(tech[3]===3&&!blockedBuild(state)&&t%600===0&&c.bots<8)c.bots++
  if(tech[4]===3&&t%400===0&&!blockedBuild(state)){
   const id=Object.keys(state.cities.towns).find(id=>cityWave(state,d,id).capacity===state.cities.towns[id].population)
   if(id!==undefined){
    const i=cityWave(state,d,id).bottleneck
    if(state.cash>=cityCost(state.cities.towns[id],i)+10)upgradeCity(state,id,i)
   }
  }
  if(state.mode==='terraform'&&!d.eclipse){
   c.air=Math.min(100,c.air+climateRate(state))
  }
 }
 return roverFactor(c)
}
function campaignCheck(state,sim){
 academyStep(state,sim)
 const c=state.campaign
 if(c.pledge&&(population(state)>=c.pledge.n||c.ticks>=c.pledge.due)){
  const met=population(state)>=c.pledge.n
  state.price=Math.max(10,state.price+(met?35:-70))
  if(!met)state.cash=Math.max(0,state.cash-15)
  const actual=population(state)+' / '+c.pledge.n
  addNews(c,'press',actual+(met?'. Он успел. Снимаем некролог с главной. Акция +35.':'. Назвали это первым этапом. Акция −70, касса −15 млн.'),actual+(met?'. He did it. Pull the obituary. Stock +35.':'. They’re calling it phase one. Stock −70, cash −15M.'))
  if(!met&&!c.badges.includes(0))c.badges.push(0)
  c.pledge=null
 }
 if(state.cash===0&&!c.badges.includes(1))c.badges.push(1)
 if(c.tech[2]===3&&!c.badges.includes(2))c.badges.push(2)
 if(c.limit&&(c.ticks>=c.limit*20||c.air>=100||!state.crew)){
  c.finished=true
  if(!gamePosts(state))c.badges.push(3)
 }
 settleBuzz(state)
}
function station(state){
 const c=state.campaign,cost=10+5*c.stations
 if(state.mode!=='terraform'||state.cash<cost||c.finished||blockedBuild(state))return false
 state.cash-=cost;c.stations++
 return true
}

// City lessons persist in the existing save. The tax and shuttle lessons
// require a real payment and a completed journey after the prior objective.
function academyStep(state,sim){
 const c=state.campaign,air=sim.depot.air,towns=state.cities.towns
 if(state.mode!=='learn')return
 c.lesson??=8
 if(c.lesson===8&&towns[state.site].levels[0]>1){
  c.lesson=9
  c.taxWave=state.cities.waves+1
 }
 if(c.lesson===9&&state.cities.waves>=c.taxWave)c.lesson=10
 if(c.lesson===10&&c.posts)c.lesson=11
 if(c.lesson===11&&c.tech.some(n=>n>1))c.lesson=12
 if(c.lesson===12&&cityCount(state)>1){
  c.lesson=13
  c.deliveryStart=air.cityTrips||0
 }
 if(c.lesson===13&&(air.cityTrips||0)>c.deliveryStart){
  c.lesson=14
  c.next=c.ticks+60
 }
 if(c.lesson===14&&c.drillPassed)c.lesson=15
 if(c.lesson===15&&population(state)>=1000)c.lesson=16
}

// Keep the challenge reproducible independently of the rendering RNG and
// player actions. Only the current warning is visible to the player.
const prepSeconds=120,warningSeconds=20
function eventRandom(seed){
 return function pick(n){
  // Mulberry32. Nearby world IDs must not produce similar opening times.
  seed=(seed+0x6d2b79f5)|0
  let x=Math.imul(seed^(seed>>>15),seed|1)
  x^=x+Math.imul(x^(x>>>7),x|61)
  return Math.floor(((x^(x>>>14))>>>0)/4294967296*n)
 }
}
function survivalSchedule(world,limit){
 const pick=eventRandom(world)
 const schedule=[]
 let warning=prepSeconds+1+pick(65)
 while(warning+warningSeconds<=limit-15){
  // Each response covers a single incident or a simultaneous cluster.
  // Leave time after recovery so a new warning cannot erase an active one.
  const pool=[0,1,3,7] // meteors, storm, rocket failure, supply shortage
  const roll=pick(100),count=roll<60?1:roll<92?2:3
  const events=Array.from({length:count},()=>pool.splice(pick(pool.length),1)[0])
  const supplies=vitals.slice()
  const affected=Math.min(3,count+Number(events.includes(7)))
  const tanks=Array.from({length:affected},()=>supplies.splice(pick(supplies.length),1)[0])
  const speed=(events.includes(0) ? .08 : events.includes(1) ? .12 : .16)/count
  const duration=30+pick(17)
  const at=warning+warningSeconds
  schedule.push({warning,at,events,tanks,duration,speed})
  warning=at+duration+15+pick(52)
 }
 return schedule
}
const currentCrisis=c=>c.event>=0?c.crisis:null
const incidentActive=(c,id)=>c.active===id||(c.active>=0&&!!c.crisis?.events.includes(id))
function startCrisis(c){
 const wave=c.crisis=c.schedule.shift()
 c.event=wave.events[0]
 c.impact=wave.at*20
 c.expires=c.impact+(wave.duration-(c.tech[3]>=2?5:0))*20
 c.next=c.schedule.length?c.schedule[0].warning*20:null
 const headline=lang=>wave.events.map(id=>incidentNames[id][lang]).join(' + ')
 addNews(c,'Mars',headline(0),headline(1))
}
function emergencyKit(state,sim){
 const c=state.campaign
 if(state.mode!=='survival'||c.finished||c.event<0||!c.kits)return false
 c.kits--;c.solved++
 resolveIncident(c)
 sim.depot.eclipse=sim.depot.grounded=false
 for(const item of vitals)fillDome(sim.depot,item,storageSeconds)
 addNews(c,'Mars','Аварийный комплект развёрнут. Запасы пополнены.','Emergency kit deployed. Tanks full.')
 return true
}
