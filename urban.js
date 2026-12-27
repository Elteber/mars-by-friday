'use strict'
let cityMap=false,cityNight=false,panorama=false,cityVersion=''
function setPanorama(on){
 panorama=on
 $('panorama').setAttribute('aria-pressed',String(on))
 $('panorama').title=$('panorama').ariaLabel=on?tr('К управлению'):tr('Панорама Марса')
 document.body.classList.toggle('panorama',on)
 $('airPanel').hidden=$('locations').hidden=on
 zoomAir(false)
}
$('panorama').onclick=()=>setPanorama(!panorama)
const cityNumber=new Intl.NumberFormat(english?'en':'ru').format
const cityNames=[tr('Купол'),tr('Ферма'),tr('Скважина')]
const cityButtons=cityBuildings.map((id,i)=>{
 const btn=document.createElement('button')
 btn.innerHTML='<div><b></b><span></span></div><strong></strong>'
 const img=$('grid').children[id].querySelector('img')
 if(img)btn.prepend(img.cloneNode())
 btn.onclick=()=>{
  if(!airOpen||!cityMap||blockedBuild(s)||!upgradeCity(s,airId,i))return
  afterAction("")
 }
 $('upgrades').append(btn)
 return btn
})
$('continueCity').onclick=()=>{
 if(!won(s))return
 if(!$('resumeCity').hidden&&!confirm(tr('Заменить сохранённые города новой колонией?')))return
 if(!startCities(s,convoy.depot))return
 initCampaign(s,convoy,s.scenario??seed,false)
 convoy.remainder=0
 paused=false
 rate=1
 cityNight=false
 saveCities()
 s.log=tr('На развитие городов получено 20 млн. Выбери площадку на Марсе, чтобы основать ещё один город.')
 render()
 openAir(true)
}
$('cityBtn').onclick=()=>{if(canExplore()&&!surfaceCam)openAir(true)}
$('switchMap').onclick=()=>{
 cityMap=!cityMap
 airVersion=''
 airReport()
 dirty=true
}
$('nightMap').onclick=()=>{
 cityNight=!cityNight
 $('nightMap').setAttribute('aria-pressed',String(cityNight))
 dirty=true
}
$('cityPicture').onclick=()=>openShare()
$('cityReset').onclick=()=>{
 if(s.campaign?.limit)return quitCampaign()
 if(!confirm(tr('Вернуться к выбору миссии? Все города этой партии будут потеряны.')))return
 try{localStorage.removeItem(citySlot)}catch{}
 $('resumeCity').hidden=true
 airOpen=airNear=cityMap=cityNight=false
 restart()
}
$('charter').onclick=()=>{
 if(!airOpen||!cityMap||blockedBuild(s)||!foundCity(s,convoy.depot,airId))return
 afterAction("")
 zoomAir(true)
 cityButtons[0].focus({preventScroll:true})
}
// One local slot. Keep road and pathfinding functions out of the save.
const citySlot='mars.cities.v1'
let savedWave=-1,saveWarning=false
try{$('resumeCity').hidden=!localStorage.getItem(citySlot)}catch{}
function saveCities(){
 if(!s.cities||!convoy||s.campaign?.limit)return
 savedWave=s.cities.waves
 const {cars,depot,remainder}=convoy
 try{
  localStorage.setItem(citySlot,JSON.stringify({state:s,cars,depot,remainder,localTime,cityNight}))
  $('resumeCity').hidden=false
  if(s.campaign?.lesson===16)localStorage.setItem('mars.academy.complete','1')
 }catch{
  if(!saveWarning)alert(tr('Не удалось сохранить города в этом браузере.'))
  saveWarning=true
 }
}
window.addEventListener('pagehide',saveCities)
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveCities()})
$('resumeCity').onclick=()=>{
 if(!choosing())return
 try{
  const data=JSON.parse(localStorage.getItem(citySlot))
  const state=data.state
  if(!state.cities.towns[state.site]||!data.depot.air.fields[state.site])throw Error()
  const restored=createConvoy(state.layout,data.depot,data.cars)
  restored.remainder=data.remainder||0
  s=state
  convoy=restored
  if(!s.campaign)initCampaign(s,convoy,s.scenario??seed,false)
  restoreFeedNames(s.campaign.feed)
  academyStep(s,convoy)
  if(s.campaign.lesson<14){s.campaign.next=null;s.campaign.event=s.campaign.active=-1}
  duel=null
  mode=s.mode
  localTime=data.localTime
  cityNight=data.cityNight
  savedWave=s.cities.waves
  s.log=tr('Города восстановлены. Выбери площадку, чтобы продолжить строительство.')
 }catch{
  alert(tr('Не удалось восстановить города в этом браузере.'))
  return
 }
 render()
 openAir(true)
}
function cityHUD(){
 if(savedWave!==s.cities.waves)saveCities()
 const towns=s.cities.towns
 writeIfChanged('people',cityNumber(marsPopulation(s)))
 writeIfChanged('cash',cityNumber(s.cash)+tr(' млн'))
 writeIfChanged('day',String(s.day))
 writeIfChanged('price',Object.keys(towns).length+' / '+sites.length)
 writeIfChanged('mission',site().short+' · '+tr('Столица')+' · '+cityNumber(towns[s.site].population))
}
function cityReport(field){
 const {towns,cycle}=s.cities,town=towns[airId]
 if(panorama)return
 const seconds=Math.ceil(cityCycle-cycle)
 // Repaint text only on a change, not at the WebGL frame rate.
 const version=[airVersion,cityNight,seconds,paused,s.cash,s.cities.waves,!!s.life.stable,
  blockedBuild(s),field?.received,town?.levels.join('.'),Object.keys(towns).length].join('/')
 if(cityVersion===version)return
 cityVersion=version
 writeIfChanged('switchMap',cityMap?tr('Перелёты'):tr('Города'))
 $('nightMap').setAttribute('aria-pressed',String(cityNight))
 for(const [i,{marker}] of marks.entries()){
  const city=towns[i]
  marker.classList.toggle('inhabited',!!city)
  if(city){
   const label=cityNumber(city.population)
   const tag=marker.querySelector('span')
   if(tag.textContent!==label)tag.textContent=label
   marker.setAttribute('aria-label',sites[i].name+' · '+tr('Жители')+' '+label)
  }
 }
 if(!cityMap)return
 writeIfChanged('airCount',tr('Города')+' '+Object.keys(towns).length+' / '+sites.length)
 if(!field){
  writeIfChanged('airHelp',tr('Сначала высади роботов. Когда они построят форпост, можно будет основать город за 10 млн.'))
  return
 }
 const income='+'+cityNumber(cityRevenue(s))+tr(' млн')
 writeIfChanged('cityIncome',paused?tr('Пауза'):income+tr(' через ')+seconds+tr(' с'))
 $('charter').hidden=!!town
 $('upgrades').hidden=$('cityFill').hidden=!town
 if(!town){
  writeIfChanged('citySize',tr('Форпост'))
  writeIfChanged('cityHint',tr('Первая группа из 50 жителей привезёт купол, ферму и скважину. Полёты продолжатся.'))
  $('charter').disabled=blockedBuild(s)||s.cash<foundingCost
  writeIfChanged('charter',tr('Основать город')+' · '+foundingCost+tr(' млн'))
  return
 }
 const {capacity,bottleneck,arrivals,shortage,bonus}=cityWave(s,convoy.depot,airId)
 const kind=town.population>=1000?tr('Мегаполис'):town.population>=300?tr('Город'):tr('Поселение')
 writeIfChanged('airProduct',(airId===s.site?tr('Столица')+' · ':'')+kind)
 writeIfChanged('citySize',cityNumber(town.population)+' / '+cityNumber(capacity))
 $('cityFill').value=town.population/capacity
 const hint=blockedBuild(s)?incidentTitle(5):shortage?tr('Рост столицы приостановлен. Восстанови снабжение купола.'):
  !arrivals?tr('Для роста улучши здание «')+cityNames[bottleneck]+tr('».'):
  tr('Новые жители')+' +'+cityNumber(arrivals)+(bonus?tr(' · помощь шаттла'):'')+(paused?'':tr(' через ')+seconds+tr(' с'))
 writeIfChanged('cityHint',hint)
 const limits=cityLimits(town)
 for(const [i,btn] of cityButtons.entries()){
  const cost=cityCost(town,i)
  btn.disabled=blockedBuild(s)||cost>s.cash
  btn.title=previewUpgrade(town,i)
  btn.classList.toggle('priority',bottleneck===i)
  const texts=[cityNames[i]+tr(' · ур. ')+town.levels[i],cityNumber(limits[i])+' → '+cityNumber(limits[i]*2),'↑ '+cityNumber(cost)+tr(' млн')]
  btn.querySelectorAll('b,span,strong').forEach((el,j)=>{if(el.textContent!==texts[j])el.textContent=texts[j]})
  btn.setAttribute('aria-label',tr('Улучшить ')+texts.join(' · '))
 }
}

// Grow connected blocks along the tangent of a circular transit line.
// The inner yard stays clear for player-built roads and rovers.
function drawCities(close){
 for(const [key,town] of Object.entries(s.cities.towns)){
  const id=Number(key),main=id===s.site,b=sites[id].b
  if(close&&!main)continue
  const blocks=min(18,Math.ceil(town.population/100))
  const skyline=min(7,floor(Math.log2(1+town.population/300)))
  const r=main?.454:.278,angle=.32+id*.41
  staticModel('city'+id,[main,blocks,skyline],()=>{
   const frame=twist(b,angle)
   const base=mul(b.z,1.003/sqrt(1+r*r))
   const radius=r/sqrt(1+r*r)
   const arc=blocks/18
   ring(base,frame,radius+.009,.018,slate,0,blocks*6,arc)
   ring(mul(base,1.001),frame,radius+.002,.004,0xffbf6a,1,blocks*6,arc)
   for(let j=0;j<blocks;j++){
    const a=angle+(j+.5)*TAU/18
    const axis=twist(b,a)
    const district=onSphere(axis,r,0)
    const {panel,cyl,at}=parts(district)
    const step=main?32:22
    const accent=[0xffc071,0x71edff,0xffe6ac][(j+id)%3]
    for(const side of [-1,1]){
     panel(side*27,0,1,36,step*2.9,6,graphite)
     panel(side*43,0,5,3,step*2.9,2,accent,1)
     for(let k=-1;k<=1;k++){
      const n=(j*31+id*13+side*7+k*19+53)%17
      const x=side*26,y=k*step,w=main?22:16
      const height=12+n*1.6+skyline*(4+n%7)
      if(n%7===0){
       cyl(x,y,4,w*.6,9,white,w*.6,0,10)
       cyl(x,y,13,w*.59,8,0x62dadb,w*.26,.6,10)
       continue
      }
      panel(x,y,height/2+4,w,w,height,n%3?slate:glass)
      for(let z=11;z<height;z+=11)panel(x,y,z,w+1,w+1,2.7,accent,1)
      panel(x,y,height+4,w+2,w+2,4,white)
      panel(x,y,height+7,w*.66,w*.54,3,n%2?glass:accent,.85)
      // One marked residential tower per block, leaving the skyline legible.
      if(side===-1&&k===0)paintMark('neuroblink',at(x,y,height+8.7),district.x,district.y,w*.5)
      if(n===15){
       cyl(x,y,height+7,1.6,19,hull,1,0,6)
       cyl(x,y,height+26,2,4,signal,2,1,6)
      }
     }
    }
    if(!main&&j%3===0)routeStrip(axis,[[0,0],[r-.043,0]],accent,false)
    if(!main&&skyline>1&&j%3!==0){
     const outer=parts(onSphere(axis,r+.09,0))
     outer.cyl(0,0,0,35,5,graphite,34,0,12)
     outer.cyl(0,0,5,29,14,hull,29,0,12)
     outer.cyl(0,0,19,29,11,glass,24,.4,12)
     outer.cyl(0,0,30,24,7,accent,12,.8,12)
     panel(59,0,4,36,12,6,white)
    }
    panel(0,0,7,9,16,6,hull)
    panel(0,0,11,6,14,2,accent,1)
   }
   if(!main){
    for(const [i,pos] of [[4,[-.115,.091]],[2,[.012,.15]],[1,[.134,-.103]]]){
     const spot=onSphere(b,...pos)
     buildHabitat(spot,i,1,50)
     decorateBuilding(spot,i)
    }
   }
  })
  // Light rail follows the inhabited part of each belt.
  if(blocks>1){
   const length=TAU*blocks/18
   const phase=(clock3*.35+id)%(2*length)
   const progress=blocks===18?phase%length:length-abs(phase-length)
   const frame=onSphere(twist(b,angle+progress),r,0)
   const {panel,at}=parts(frame)
   panel(0,0,15,12,36,9,white)
   panel(0,0,20,10,27,3,glass)
   paintMark('vesla',at(0,0,21.7),frame.x,frame.y,9)
   panel(0,17,16,11,4,6,lemon,1)
  }
  // Each added level lights another segment of the building's perimeter.
  cityBuildings.forEach((type,i)=>{
   if(town.levels[i]<2||close&&hiddenInFront({id:type}))return
   const pos=main?s.layout[type]:[[-.115,.091],[.012,.15],[.134,-.103]][i]
   const spot=onSphere(b,...pos)
   const {cyl}=parts(spot)
   const hue=[0xffbd66,0x8effa7,0x70edff][i]
   const r=footprint(type)+.004
   ring(mul(spot.z,1.005),spot,r,.005,hue,1)
   for(let k=0;k<min(10,town.levels[i]-1);k++){
    const a=TAU*k/10
    const x=r*1000*cos(a),y=r*1000*sin(a)
    cyl(x,y,1,6,29,hull,6,0,8)
    cyl(x,y,30,6,6,hue,4,1,8)
   }
  })
 }
}
