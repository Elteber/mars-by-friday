'use strict'
const incidentNames=[
 ['Метеоритный дождь','Meteor shower'],['Глобальная буря','Global storm'],['Потеря спутника','Satellite lost'],
 ['Авария ракеты','Rocket failure'],['Подземное озеро','Underground lake'],['Сбой Optiminus','Optiminus outage'],['Заражение фермы','Farm contamination'],
 ['Дефицит ресурсов','Supply shortage']
]
const incidentTitle=i=>tx(...incidentNames[i])
const eventTitle=c=>currentCrisis(c)?.events.map(incidentTitle).join(' + ')??(incidentTitle(c.event)+(c.shortage?' · '+goods[c.shortage].name:''))
const shortAlert=c=>currentCrisis(c)?.events.length>1?tx('Угрозы × ','Threats × ')+c.crisis.events.length:eventTitle(c)
function survivalReport(c){
 const wave=currentCrisis(c)
 if(!wave)return tx('Предупреждение придёт за 20 с. Защита стоит 12–21 млн, ремонт на 8 млн дороже. Один комплект снимает сразу все текущие угрозы и пополняет запасы.','Warnings arrive 20s before impact. Prevention costs 12–21M, repairs cost 8M more. One kit clears all current threats and refills supplies.')
 const details=[wave.tanks.map(k=>goods[k].name).join(' + ')+tx(' — потеря 75% и утечка.',' — 75% loss and ongoing leaks.'),
  tx('Скорость роверов ','Rover speed ')+Math.round(wave.speed*100)+'%.']
 if(wave.events.includes(1))details.push(c.active>=0?tx('Панели отключены.','Panels offline.'):tx('Панели отключатся.','Panels go offline.'))
 if(wave.events.includes(3))details.push(c.active>=0?tx('Порт закрыт, акция упала на 20.','Port closed. Stock down 20 points.'):rocketRisk)
 if(wave.events.length>1)details.push(tx('Одно действие снимает все угрозы.','One response covers all threats.'))
 return details.join(' ')
}
const rocketRisk=tx('При ударе потеряешь груз капсулы или 5 млн и 20 пунктов акции. Поставки остановятся.','Lose the incoming capsule or 5M, plus 20 stock points on impact. Drops are grounded.')
const lakeTip=tx('Успей отправить экспедицию за бесплатным форпостом. Если все места заняты, получишь 8 млн.','Claim a free outpost before time runs out. Receive 8M if every site is taken.')
const branches=[
 ['SpaceKeks',tx('Грузовая ракета Balcon 6.7','Balcon 6.7 cargo rocket'),tx('StarSheep · капсулы вдвое быстрее','StarSheep · drops twice as fast'),tx('Космопорт · вдвое больше переселенцев','Spaceport · double settlers')],
 ['Vesla',tx('Роверы','Rovers'),tx('CyberDuck · скорость +35%','CyberDuck · speed +35%'),tx('Автопарк · скорость +70%, автодиспетчер','Fleet · speed +70%, auto-dispatch')],
 ['StarDrink',tx('Локальная связь','Local coverage'),tx('Глобальная сеть · прогноз за 16 с','Global · 16s warnings'),tx('Резервная сеть · связь при сбоях, шаттлы +50%','Backup · outage protection, shuttles +50%')],
 ['Optiminus',tx('Строительство','Construction'),tx('Ремонт · аварии на 5 с короче','Repair · outages 5s shorter'),tx('Фабрика · робот каждые 30 с, +6% скорости, до 8','Factory · robot every 30s, +6% speed, up to 8')],
 ['WhyAI',tx('Советы','Advice'),tx('Brok · авторейсы с учётом запасов','Brok · stock-aware dispatch'),tx('Каждые 20 с улучшает город, оставляя 10 млн','Auto-upgrade every 20s, keeping 10M')],
 ['The Snoring Company',tx('Тоннели','Tunnels'),tx('Склад · +0,35 с всех запасов ежесекундно','Storage · +0.35s of each supply per second'),tx('Подземные города · вдвое больше жилья','Underground · double housing')],
 ['NeuroBlink',tx('Мониторинг экипажа','Crew monitoring'),tx('Роботы · приоритет и резерв кислорода','Robots · oxygen priority and reserves'),tx('Общий резерв · +0,3 с всех запасов в секунду','Shared reserves · +0.3s of all supplies per second')]
]
const badges=[tx('Обещал Марс. Опоздал.','Promised Mars. Missed the date.'),tx('Первое банкротство на Марсе','Broke on Mars'),tx('Покоритель орбиты','Orbit pioneer'),tx('Марс без постов','Mars without a post')]
const cityModes=Object.fromEntries(Object.entries(campaignModes).filter(([id])=>id!=='daily'))
const extraModes={
 classic:{title:tx('Классика','Classic'),duration:tx('180 солов','180 sols'),goal:tx('Доставь 100 человек и удержи снабжение 45 секунд без обучения.','Land 100 residents and sustain them for 45 seconds without training.')},
 hard:{title:tr('Хард'),limit:300,goal:tx('Цель классики с таймером. Пауза не останавливает отсчёт.','Classic with a running clock, even on pause.')},...cityModes}
$('learn').textContent=tx('Приключение','Adventure')
$('dailyBtn').textContent=tx('Испытание дня','Daily challenge')
$('resumeCity').textContent=tr('Продолжить')
$('allModes').textContent=tx('Другие режимы','More modes')
let duel=null,pane='news',lastUpdate=''
for(const dialog of document.querySelectorAll('.console'))dialog.querySelector('.close').onclick=()=>dialog.close()
$('campaignTitle').textContent=tx('Режимы игры','Game modes')
$('allModes').onclick=()=>$('campaign').showModal()
for(const [id,item] of Object.entries(extraModes)){
 const btn=document.createElement('button')
 btn.id=cityModes[id]?'mode-'+id:id
 btn.innerHTML='<div><b>'+item.title+'</b><strong>'+(item.duration||(item.limit?timeLabel(item.limit):'∞'))+'</strong></div><p>'+item.goal+'</p>'
 btn.onclick=()=>{$('campaign').close();selectMode(id);$('land').focus({preventScroll:true})}
 $('modeList').append(btn)
}
function campaignMenu(){
 const spec=campaignModes[mode],locked=!!duel||mode==='daily'
 $('allModes').setAttribute('aria-pressed',String(!!extraModes[mode]))
 for(const btn of $('modeList').children)btn.setAttribute('aria-pressed',String(btn.id==='mode-'+mode||btn.id===mode))
 if(locked)selected=duel?.site??seed%sites.length
 for(const [i,{btn,marker}] of marks.entries())btn.disabled=marker.disabled=locked&&selected!==i
 $('perk').textContent=sites[selected].perk+' '+sites[selected].text
 if(spec){
  $('landLabel').textContent=spec.title+' · '+(spec.limit?timeLabel(spec.limit):'∞')
  $('modeInfo').textContent=spec.goal
  $('unlock').textContent=date
  $('unlock').hidden=mode!=='daily'
 }
 if(duel){
  $('unlock').hidden=false
  $('unlock').textContent=tx('Вызов · ','Challenge · ')+duelLabel(duel)
 }
}
function confirmCampaign(){
 return mode!=='sandbox'||$('resumeCity').hidden||confirm(tr('Заменить сохранённые города новой колонией?'))
}
function endCampaign(){
 if($('building').open)$('building').close()
 if(panorama)setPanorama(false)
 if($('control').open)$('control').close()
 if(fleet.open)fleet.close()
 airOpen=airNear=cityMap=false
 if(networkOpen)closeNetwork(false)
}
function resetCampaign(){
 endCampaign()
 cityNight=false
 duel=null
 lastUpdate=''
 $('bridge').dataset.phase=''
 collapseAdvice(compactCoach.matches)
}
function quitCampaign(){
 if(!confirm(s.campaign.limit?tx('Завершить попытку без результата?','Quit this run without a score?'):tx('Сохранить города и вернуться в меню?','Save cities and return to the menu?')))return
 if(!s.campaign.limit)saveCities()
 restart()
}
$('quit').onclick=quitCampaign
function campaignResult(){
 const c=s.campaign
 const success=s.crew>0&&(mode!=='terraform'||c.air>=100)
 const recordKey='mars.score.'+mode+(mode==='daily'?'.'+c.world:'')
 const score=matchScore()
 let prior=0
 try{
  prior=Number(localStorage.getItem(recordKey))||0
  if(score>prior)localStorage.setItem(recordKey,String(score))
 }catch{}
 $('challenge').hidden=$('continueCity').hidden=$('cityIntro').hidden=true
 $('rank').classList.remove('medal')
 $('title').textContent=campaignModes[mode].title
 $('goal').textContent=success?tx('Экспедиция завершена','Expedition complete'):s.crew?tx('Атмосфера не готова','Atmosphere incomplete'):tx('Экипаж столицы погиб','Capital crew lost')
 $('rank').textContent=styleName()
 $('score').textContent=scoreLabel()
 $('recap').textContent=tx('Жители · ','Residents · ')+cityNumber(population(s))+'   /   '+tx('Города · ','Cities · ')+cityCount(s)+'   /   '+tx('Потери · ','Lost · ')+s.life.lost+'   /   Twerter · '+gamePosts(s)+'  '+c.badges.map(i=>badges[i]).join(' · ')
 $('record').textContent=duel?duelOutcome():tx('Личный рекорд · ','Personal best · ')+duelLabel({mode,score:Math.max(score,prior)})
 $('again').textContent=tx('К выбору режима','Choose mode')
}
function syncCommand(){
 $('bridge').hidden=$('command').hidden=!s.cities||over(s)
 frontierHUD()
 if(s.campaign&&!over(s)){lastUpdate='';commandTick()}
}
function commandTick(){
 if(!s.campaign||over(s))return
 const c=s.campaign
 const left=Math.ceil(c.limit-c.ticks/20)
 const key=[Math.floor(c.ticks/20),c.lesson,convoy.depot.urgent,s.cash,c.event,c.active,s.crew,cityCount(s),pane,paused,airOpen,$('control').open].join('/')
 if(key===lastUpdate)return
 coachTick()
 lastUpdate=key
 const buzzing=c.buzz&&c.ticks<c.buzz.until
 $('openX').classList.toggle('buzzing',!!buzzing)
 $('openX').title=$('openX').ariaLabel=buzzing?'Twerter · '+replyBonus(c.buzz.effect):tx('Лента Twerter','Twerter feed')
 const prefix=paused?'Ⅱ ':c.limit?timeLabel(left)+' · ':''
 const forecast=c.active>=0?c.expires:c.impact
 const warning=c.event>=0?shortAlert(c)+' · '+Math.ceil((forecast-c.ticks)/20)+tr(' с'):''
 $('command').classList.toggle('alert',!!warning)
 writeIfChanged('objectiveNow',prefix+(c.lesson&&c.lesson<=15&&!warning?cityLessonNames[c.lesson-8]:mode==='billionaire'?'$'+cityNumber(stockValue(s))+'M':mode==='terraform'?Math.floor(c.air)+'% O₂':mode==='survival'?s.crew+'/100':campaignModes[mode]?.title||tx('Центр','Control')))
 writeIfChanged('headline',warning||tx('События  ›','Events  ›'))
 $('newsTab').classList.toggle('alert',!!warning)
 if(!$('control').open)return
 writeIfChanged('controlTitle',campaignModes[s.mode]?.title||tx('Центр управления','Mission control'))
 writeIfChanged('bank',cityNumber(s.cash)+tr(' млн')+(c.limit?' · '+timeLabel(left):''))
 writeIfChanged('modeTarget',(campaignModes[mode]||campaignModes.sandbox).goal+(duel?' '+tx('Цель друга · ','Friend’s score · ')+duelLabel(duel):''))
 if(pane==='news'){
  const ready=c.event>=0
  writeIfChanged('domeChat',tx('Чат купола · ','Dome chat · ')+chatLine(c))
  const idleMessage=mode==='survival'?survivalStatus(c):
   c.next===null?(c.lesson<14?tx('После первого рейса между городами','After the first intercity flight'):tx('До финиша · ','Time left · ')+timeLabel(left)):
   tx('Сводка через ','Forecast in ')+secs((c.next-c.ticks)/20)
  writeIfChanged('warningTime',ready?(c.active>=0?tx('До восстановления','Recovery'):tx('Осталось','Time left'))+' · '+secs((forecast-c.ticks)/20):idleMessage)
  writeIfChanged('danger',ready?eventTitle(c):tx('Всё спокойно','All clear'))
  writeIfChanged('consequence',mode==='survival'?survivalReport(c):ready?'Brok · '+incidentAdvice(c):tx('Оставь 4 млн на защиту. После аварии ремонт стоит 9 млн.','Reserve 4M for prevention. Repairs cost 9M after impact.'))
  $('useReserve').hidden=mode!=='survival'
  if(mode==='survival'){
   $('useReserve').disabled=!ready||!c.kits
   writeIfChanged('useReserve',tx('Применить комплект · осталось ','Deploy kit · remaining ')+c.kits)
  }
  $('prevent').hidden=!ready
  $('prevent').disabled=s.cash<responseCost(c)
  writeIfChanged('prevent',c.event===4?tx('Отправить экспедицию','Send expedition'):(c.active>=0?tx('Восстановить','Repair'):tx('Предотвратить','Prevent'))+' · '+responseCost(c)+tr(' млн'))
  $('climate').hidden=mode!=='terraform'
  $('terraformBar').value=c.air
  const eta=Math.ceil((100-c.air)/climateRate(s))
  const outlook=convoy.depot.eclipse?tx('Буря остановила станции','Storm shutdown'):
   eta>left?tx('Не успеваем. Построй ещё станцию.','Behind schedule. Build another station.'):
   tx('До цели без бурь · ','ETA without storms · ')+timeLabel(eta)
  writeIfChanged('climateText',tx('Атмосфера ','Atmosphere ')+c.air.toFixed(1)+'% · '+tx('Станции ','Stations ')+c.stations+' · '+outlook)
  const price=10+c.stations*5
  writeIfChanged('seedAir',tx('Запустить станцию','Launch station')+' · '+price+tr(' млн'))
  $('seedAir').disabled=blockedBuild(s)||s.cash<price
  writeIfChanged('insight',ready?(mode==='survival'?'Brok · '+incidentAdvice(c):pledgeProjection()):'Brok · '+$('tipBody').textContent)
  const option=reliefOption(c)
  $('relief').hidden=!option
  if(option){
   writeIfChanged('relief',option.label)
   $('relief').onclick=option.run
  }
 }else if(pane==='social')socialReport()
 else updateTech()
}
function showControl(next){
 pane=next
 for(const name of ['news','social','lab']){
  $(name+'Pane').hidden=name!==pane
  $(name+'Tab').setAttribute('aria-pressed',String(pane===name))
 }
 $('nextLesson').hidden=true
 $('feedback').textContent=''
 if(!$('control').open)$('control').showModal()
 lastUpdate='';commandTick()
}
$('command').onclick=()=>showControl('news')
for(const name of ['news','social','lab'])$(name+'Tab').onclick=()=>showControl(name)
$('openGrowth').onclick=()=>{
 $('control').close()
 if(airOpen){if(!cityMap)$('switchMap').click()}
 else $('cityBtn').click()
}
$('nextLesson').onclick=()=>{
 $('control').close()
 collapseAdvice(false)
 $('doTip').focus({preventScroll:true})
}
function afterAction(msg){
 const previous=s.campaign.lesson
 academyStep(s,convoy)
 const lesson=s.campaign.lesson
 if(lesson&&previous!==lesson&&$('control').open){
  $('nextLesson').hidden=false
  $('nextLesson').textContent='Brok · '+(cityLessonNames[lesson-8]||tx('Итоги','Results'))+' →'
 }
 $('feedback').textContent=msg
 dirty=true;lastUpdate='';commandTick();cityHUD()
 if(airOpen)airReport()
 if(!s.campaign.limit)saveCities()
}
$('useReserve').onclick=()=>{if(emergencyKit(s,convoy))afterAction(tx('Купол защищён','Dome protected'))}
$('prevent').onclick=()=>{if(dealWithEvent(s,convoy))afterAction(tx('Задача выполнена','Resolved'))}
$('seedAir').onclick=()=>{if(station(s))afterAction(tx('Станция запущена','Station online'))}
for(const [i,id] of ['promiseX','reportX','memeX'].entries())$(id).onclick=()=>{
 if(!publish(s,i))return
 afterAction(tx('Опубликовано в Twerter','Posted on Twerter'))
 $('timeline').scrollTop=0
 $('timeline').focus({preventScroll:true})
 $('control').scrollTop=0
}
$('melonName').textContent=tx(...bylines.X)
// Tag only the posts mentioning a product, including posts restored from a save.
function markProduct(el,text){
 el.classList.toggle('mentionsDuck',text.includes('CyberDuck'))
 el.classList.toggle('mentionsCoin',text.includes('DoggoCoin'))
}
let newestStory
function socialReport(){
 const c=s.campaign,n=c.pledge
 const cooling=c.ticks<c.nextPost
 writeIfChanged('stockSummary',tx('Акция ','Stock ')+s.price+' · $'+cityNumber(stockValue(s))+'M')
 writeIfChanged('pledged',n?tx('Сейчас ','Now ')+cityNumber(population(s))+tx(' жителей. ',' residents. ')+pledgeProjection():tx('Срыв обещания −15 млн и −70 к акции.','Missed pledge: −15M and −70 stock points.'))
 $('pledged').hidden=cooling&&!n
 $('posts').hidden=cooling
 const labels=[
  tx('Обещать ','Promise ')+cityNumber(promiseTarget(s))+tx(' жителей за 60 с · +20 млн',' residents in 60s · +20M'),
  tx('Отчёт · +5 млн · акция +5','Report · +5M · stock +5'),
  tx('Мем · акция −35…+40','Meme · stock −35…+40')
 ]
 if(!cooling)for(const [i,btn] of [...$('posts').children].entries()){
  const draft=draftPost(s,i)
  btn.disabled=i===0&&(!!n||c.limit&&c.ticks+1200>c.limit*20)
  const copy=tx(draft.ru,draft.en)
  if(btn.firstElementChild.textContent!==copy){
   btn.firstElementChild.textContent=copy
   markProduct(btn,copy)
  }
  if(btn.lastElementChild.textContent!==labels[i])btn.lastElementChild.textContent=labels[i]
 }
 writeIfChanged('cooldown',cooling?tx('Следующий пост через ','Next post in ')+Math.ceil((c.nextPost-c.ticks)/20)+tr(' с'):tx('Выбери пост','Choose a post'))
 const b=c.buzz
 $('reaction').hidden=b?.effect!=='bet'
 if(b?.effect==='bet')writeIfChanged('reaction',tx('Пари · ','Bet · ')+cityNumber(population(s))+' / '+cityNumber(b.target)+tx(' жителей',' residents'))
 // Preserve reading position and text selection while the countdown ticks.
 if(newestStory===c.feed[0])return
 newestStory=c.feed[0]
 const timeline=$('timeline')
 timeline.ariaLabel=tx('Посты и ответы','Posts and replies')
 timeline.replaceChildren()
 for(const post of c.feed){
  const entry=document.createElement('article')
  for(const item of [post,...(post.replies||[])]){
   const row=document.createElement('p'),author=document.createElement('strong')
   author.textContent=tx(...(bylines[item.from]||bylines.Mars))+(item===post?' · '+timeLabel(post.at):'')
   const copy=tx(item.ru,item.en)
   if(item.from==='X'){
    row.className='melonPost'
    row.append($('melonProfile').querySelector('.melonAvatar').cloneNode())
   }
   markProduct(row,copy)
   row.append(author,document.createTextNode(copy))
   if(item.effect){
    const bonus=document.createElement('b')
    bonus.textContent=replyBonus(item.effect)
    row.append(bonus)
   }
   entry.append(row)
  }
  timeline.append(entry)
 }
}
$('techHelp').textContent=tx('Выбери проект для улучшения. Три уровня в каждой ветке.','Select a project to upgrade. Each branch has three levels.')
const companyMarks={
 SpaceKeks:'spacekeks',Vesla:'vesla',StarDrink:'stardrink',Optiminus:'optiminus',
 WhyAI:'whyai','The Snoring Company':'snoring',NeuroBlink:'neuroblink'
}
branches.forEach(([name],i)=>{
 const btn=document.createElement('button')
 btn.innerHTML='<b translate="no">'+name+'</b><span></span><strong></strong>'
 const logo=new Image(38,38)
 logo.src='assets/brands/'+companyMarks[name]+'.svg'
 logo.alt=''
 btn.prepend(logo)
 btn.onclick=()=>{
  const deployed=has(s,6)
  if(!buyTech(s,convoy,i))return
  if(!deployed&&has(s,6)){connectBase();syncNetwork()}
  afterAction(name+' · '+branches[i][s.campaign.tech[i]])
 }
 $('tree').append(btn)
})
function updateTech(){
 const c=s.campaign
 Array.from($('tree').children).forEach((btn,i)=>{
  const level=c.tech[i]
  btn.disabled=level===3||s.cash<techCost(level)||blockedBuild(s)
  btn.querySelector('b').textContent=branches[i][0]+' '+['','Ⅰ','Ⅱ','Ⅲ'][level]
  btn.querySelector('span').textContent=branches[i][level]+(level<3?' → '+branches[i][level+1]:'')
  btn.querySelector('strong').textContent=level<3?'↑ '+techCost(level)+tr(' млн'):'✓'
 })
}
