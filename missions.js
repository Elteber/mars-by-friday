'use strict'
// Each step is derived from the actual colony. Cancelled orders never advance it.
const lessons=[
 {name:tr('Первая вода'),cargo:[0,1],hint:tr('Открой «Ракету» SpaceKeks. Отправь энергию и воду. Роботы Optiminus соберут модули.')},
 {name:tr('Первый урожай'),cargo:[2,3],promise:true,hint:tr('Отправь ферму и тоннель The Snoring Company. Обещай в Twerter первый урожай, чтобы оплатить рейс.')},
 {name:tr('Короткий путь'),hint:tr('Открой «Дороги». Соедини скважину с фермой, чтобы роверы Vesla быстрее подвозили воду.')},
 {name:tr('Связь с Марсом'),cargo:[6],hint:tr('Отправь StarDrink в ракете SpaceKeks. Спутники сохранят скорость роверов в бурю и откроют доступ к ИИ.')},
 {name:tr('Первые жители'),cargo:[4,5],promise:true,hint:tr('Связь есть. Отправь купол и первых 50 жителей одной ракетой. Расскажи об этом в Twerter.')},
 {name:tr('Второй ровер'),hint:tr('Открой «Автопарк» и купи ровер Vesla за 3 млн. Он поможет доставлять припасы в купол.')},
 {name:tr('Своя колония'),cargo:[5],hint:tr('Отправь второй экипаж. Для подстраховки открой «Поставки» у шкал запасов и закажи капсулы.')}
]
function lesson(){
 if(!has(s,1))return 0
 if(!has(s,2))return 1
 if(!s.crew){
  if(!convoy.depot.links.some(link=>connects(link,1,2)))return 2
  if(!has(s,6)||!convoy.depot.aiIntroduced)return 3
  return 4
 }
 return convoy.depot.purchased?6:5
}
const guided=()=>!s.cities&&s.mode==='learn'
const connectLesson=()=>guided()&&lesson()===3&&has(s,6)
const canLoad=()=>!guided()||!!lessons[lesson()].cargo&&!connectLesson()
const canMove=()=>!guided()||has(s,1)
const canUseFleet=()=>!guided()||s.crew>0
const canBuildRoad=()=>!guided()||has(s,2)
const learningRoad=()=>guided()&&lesson()===2
function missionAllows(wait){
 if(!guided())return true
 const step=lessons[lesson()]
 return !wait&&canLoad()&&step.cargo&&step.cargo.length===load.length&&step.cargo.every(id=>load.includes(id))&&!!step.promise===post
}

const unlockKey='mars.missions.complete',raceKey='mars.hard5.'+date
let unlocked=false,raceBest=0,raceStart=null
const raceLimit=300000
const medals=[
 {limit:120000,name:tr('Золото'),color:'#ffd47e',next:tr('Попробуй побить своё лучшее время.')},
 {limit:210000,name:tr('Серебро'),color:'#cae4ff',next:tr('Для золота уложись в 2 минуты.')},
 {limit:raceLimit,name:tr('Бронза'),color:'#ffaa7c',next:tr('Для серебра уложись в 3 минуты 30 секунд.')}
]
const medal=ms=>medals.find(item=>ms<=item.limit)
try{
 unlocked=localStorage.getItem(unlockKey)==='1'
 const saved=Number(localStorage.getItem(raceKey))
 if(saved>0&&saved<raceLimit)raceBest=saved
}catch{}
const modeTitle=()=>campaignModes[s.mode]?.title??({learn:tr('МИССИИ'),classic:tx('Классика','Classic'),hard:tr('ХАРД')})[s.mode]
function raceTime(ms){
 const seconds=Math.floor(ms/1000)
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')+(english?'.':',')+Math.floor(ms%1000/100)
}
function selectMode(next){
 if(choosing())duel=null
 if(!choosing()||next==='hard'&&!unlocked)return
 mode=s.mode=next
 render()
}
$('learn').onclick=()=>selectMode('learn')
$('dailyBtn').onclick=()=>selectMode('daily')
$('challenge').onclick=()=>{mode='hard';restart();$('land').focus({preventScroll:true})}
function modeMenu(){
 $('learn').hidden=mode==='learn'&&!duel
 $('dailyBtn').hidden=mode==='daily'&&!duel
 $('hard').disabled=!unlocked
 $('hard').querySelector('p').textContent=unlocked?extraModes.hard.goal:tx('Откроется после миссии 7.','Unlocks after mission 7.')
 $('unlock').hidden=mode!=='hard'
 $('unlock').textContent=raceBest?tr('Лучшее время сегодня · ')+raceTime(raceBest)+' · '+medal(raceBest).name:tr('Золото до 2 мин · Серебро до 3 мин 30 с')
 $('modeInfo').textContent={
  learn:tx('Мелон Пуск обещал Марс к пятнице. Строить тебе. Выбери площадку. Цель — 1 000 жителей за 15 миссий с Brok. Без таймера.','Melon Pusk promised Mars by Friday. You’re building it. Pick a site. Reach 1,000 residents in 15 missions with Brok. No timer.'),
  classic:tr('Доставь 100 человек за 180 солов. Удержи снабжение 45 секунд. Все инструменты открыты.'),
  hard:tr('За 5 минут засели 100 человек к 180-му солу и снабжай их 45 секунд. Пауза не останавливает таймер.')
 }[mode]
 $('landLabel').textContent=mode==='learn'?tx('Начать приключение','Start adventure'):mode==='hard'?tr('Начать гонку'):tx('Классика · 180 солов','Classic · 180 sols')
 campaignMenu()
}
function syncMode(){
 document.body.dataset.game=s.cities?'cities':s.mode
 if(choosing())modeMenu()
 syncCommand()
 const active=guided()&&s.site>=0&&!over(s)&&!flight
 const n=active?lesson():0,task=lessons[n]
 $('guide').hidden=!active||s.crew===100
 $('cargoBrief').hidden=false
 $('cargoBtn').hidden=!!s.cities||s.crew===100||active&&!canLoad()
 $('manageFleet').hidden=$('carSettings').hidden=active&&!canUseFleet()
 $('roadsBtn').hidden=active&&!canBuildRoad()
 $('moveBtn').hidden=active&&!canMove()
 $('trialLabel').textContent=guided()?tx('Миссия 7 / 15 · Снабжение','Mission 7 / 15 · Supplies'):tr('100 жителей · испытание')
 $('fleetGuide').hidden=!guided()
 $('fleetTime').textContent=!s.cities&&s.mode==='hard'?tr('Таймер идёт'):tr('Ⅱ Пауза')
 $('clock').hidden=raceStart===null
 for(const id of ['cargoBtn','roadsBtn','manageFleet','pause','networkBtn'])$(id).classList.remove('nextAction')
 $('buyRover').hidden=false
 $('buyRover').classList.remove('nextAction')
 $('doneFleet').classList.remove('nextAction')
 if(!active)return
 const action=connectLesson()?'networkBtn':n===2?'roadsBtn':n===5?'manageFleet':'cargoBtn'
 const resume=paused&&canLoad()
 if(s.crew!==100)$(resume?'pause':action).classList.add('nextAction')
 writeIfChanged('chapter',tr('Миссия ')+(n+1)+' / 15')
 writeIfChanged('objective',task.name)
 const destination=resume?'pause':action
 $('guideGo').textContent=tx('Brok · Открыть «','Brok · Open ')+({pause:tr('Продолжить'),cargoBtn:tr('Ракета'),roadsBtn:tr('Дороги'),manageFleet:tr('Автопарк'),networkBtn:tr('Связь')})[destination]+tx('»','')
 if(resume)$('guideGo').textContent=tr('Продолжить')
 $('guideGo').onclick=()=>$(destination).click()
 const hint=resume?tr('Сними паузу вверху справа, чтобы отправить ракету.'):
  connectLesson()?tr('Открой «Связь» и включи Brok. Он распределит рейсы между свободными роверами.'):
  editing!==null?tr('Место выбрано. Открой «Ракету», чтобы завершить подготовку.'):task.hint
 writeIfChanged('instruction',hint)
 $('trail').replaceChildren(...Array.from({length:15},(_,i)=>{
  const mark=document.createElement('i')
  mark.className=i<n?'passed':i===n?'current':''
  return mark
 }))
 $('fleetGuide').textContent=n===5?tr('Купи вторую машину. Сохрани 5 млн на последний рейс.'):tr('Оба ровера сами выбирают груз. Нажми «Готово», чтобы вернуться к базе.')
 $('buyRover').hidden=n!==5
 $('buyRover').classList.toggle('nextAction',n===5)
 $('doneFleet').classList.toggle('nextAction',n!==5)
}
const cargoAdvice={
 0:tr('Панели Vesla дадут энергию скважине.'),
 1:tr('Скважина добудет воду из льда.'),
 2:tr('Ферма превратит воду в еду и кислород.'),
 3:tr('Под землёй жители укроются от радиации.'),
 4:tr('Купол вместит 100 жителей.'),
 5:tr('В одном рейсе поместятся 50 человек.'),
 6:tr('В бурю сеть сэкономит 16 солов на следующих рейсах.')
}
function guideCargo(){
 const step=guided()?lessons[lesson()]:null
 const pending=step?.cargo?.find(id=>!load.includes(id))
 Array.from($('grid').children).forEach((btn,id)=>{
  btn.hidden=guided()&&!step.cargo?.includes(id)
  btn.classList.toggle('nextAction',id===pending)
 })
 $('wait').hidden=guided()
 $('post').hidden=guided()&&!step.promise
 $('post').classList.toggle('nextAction',!!step?.promise&&!post&&pending===undefined)
 if(!step&&convoy){
  $('cargoChapter').textContent=tr('Brok · План рейса')
  writeIfChanged('cargoHint',flightAdvice())
 }
 if(!step?.cargo)return
 $('cargoChapter').textContent=tr('Миссия ')+(lesson()+1)+' / 15 · '+step.name
 let hint=tr('Места выбраны. Нажми «Запустить». Роботы построят модули после посадки.')
 if(lesson()===3)hint=tr('Запускай ракету. Роботы установят антенну, а шесть спутников выйдут на орбиту.')
 if(lesson()===6)hint=tr('Запускай ракету. После посадки следи за запасами в куполе 45 секунд.')
 if(pending!==undefined)hint=(load.length?tr('Теперь нажми «'):tr('Нажми «'))+modules[pending][0]+tr('». ')+cargoAdvice[pending]
 else if(step.promise&&!post)hint=tr('Нажми «Пост в Twerter». Получишь 5 млн и выполнишь обещание этим рейсом.')
 if(paused)hint=tr('Сними паузу вверху, чтобы запустить ракету.')
 writeIfChanged('cargoHint',hint)
 $('launch').disabled=paused||!missionAllows(false)||cost(load)>s.cash+(post?5:0)
 if(!paused&&pending!==undefined)$('launch').textContent=tr('Нужен груз «')+modules[pending][0]+tr('»')
 else if(!paused&&step.promise&&!post)$('launch').textContent=tr('Добавь пост к запуску')
}

// The race uses elapsed real time, independent of simulation rate and editor pauses.
function checkDeadline(){
 if(raceStart===null)return false
 const left=raceLimit-(performance.now()-raceStart)
 if(left>0){
  const sec=Math.ceil(left/1000)
  const text=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')
  writeIfChanged('clock',text)
  if(fleet.open)writeIfChanged('fleetTime',tr('Хард · ')+text)
  $('clock').classList.toggle('urgent',sec<=20)
  return false
 }
 s.timeout=true
 flight=null
 if(fleet.open)fleet.close()
 if($('building').open)$('building').close()
 roadDraft=null;moving=null;pickMove=false
 finish(s)
 return true
}
function finishMode(){
 if(s.cities)return
 if(won(s)&&guided()){
  unlocked=true
  try{localStorage.setItem(unlockKey,'1')}catch{}
 }
 if(s.mode!=='hard')return
 if(!over(s)){
  if(raceStart===null)raceStart=performance.now()
  checkDeadline()
  return
 }
 const elapsed=Math.floor(performance.now()-raceStart)
 raceStart=null
 if(elapsed>=raceLimit&&!extinct(s))s.timeout=true
 if(!won(s))return
 s.raceMs=elapsed
 if(!raceBest||elapsed<raceBest){
  s.newRecord=true
  raceBest=elapsed
  try{localStorage.setItem(raceKey,raceBest)}catch{}
 }
}
function showResult(){
 const cleared=guided()&&won(s),hard=s.mode==='hard'
 $('rank').classList.remove('medal')
 $('challenge').hidden=!cleared
 $('cityIntro').hidden=$('continueCity').hidden=!won(s)
 $('continueCity').textContent=cleared?tx('Миссия 8 · Расширить купол','Mission 8 · Expand the dome'):tr('Развивать города · без лимита времени')
 $('again').textContent=cleared?tr('Пройти миссии ещё раз'):tr('Ещё попытка')
 if(cleared){
  $('title').textContent=tx('Первая колония готова','First colony online')
  $('goal').textContent=tr('100 жителей продержались 45 секунд без перебоев.')
  $('rank').textContent=tx('Миссии 1–7 из 15 пройдены','Missions 1–7 of 15 complete')
  $('score').textContent=tx('Дальше — города','Next up · Cities')
  $('recap').textContent=tx('Brok поможет построить второй город и заселить Марс до 1 000 жителей. Уже можно попробовать «Хард» на 5 минут.','Brok will help you found a second city and reach 1,000 residents. The five-minute Hard mode is also unlocked.')
  $('record').textContent=''
 }else if(hard){
  $('rank').textContent=tr('Хард · ')+(s.timeout?'05:00':epithet())
  if(s.timeout){
   $('title').textContent=tr('Время вышло')
   $('goal').textContent=tr('Пять минут истекли до завершения испытания.')
   $('recap').textContent=tr('Отправляй модули парами, пропускай анимацию полёта и ускоряй снабжение кнопкой 4×.')
  }
  if(won(s)){
   const award=medal(s.raceMs)
   $('rank').classList.add('medal')
   $('rank').style.setProperty('--metal',award.color)
   $('rank').textContent=award.name+tr(' · Хард')
   $('score').textContent=raceTime(s.raceMs)+' · '+s.day+' '+sol(s.day)
   $('recap').textContent=(s.newRecord?tr('Новый рекорд дня! '):'')+award.next
  }
  $('record').textContent=raceBest?tr('Лучшее время сегодня · ')+raceTime(raceBest):tr('Финишируй за 5 минут, чтобы установить рекорд')
 }
}
