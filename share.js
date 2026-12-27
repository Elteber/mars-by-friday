'use strict'
function styleName(){
 const c=s.campaign
 if(!c)return epithet()
 if(!s.crew)return tx('Гендиректор пустоты','CEO of the void')
 if(c.badges.includes(0))return tx('Переносчик пятниц','Friday rescheduler')
 if(c.solved>=4)return tx('Директор по тушению собственных идей','Chief idea extinguisher')
 if(c.posts>=4)return tx('Мелон в ударе','Melon on a roll')
 if(c.tech.includes(3))return tx('Главный изобретатель','Chief inventor')
 if(cityCount(s)>=3)return tx('Архитектор планеты','Planet architect')
 return gamePosts(s)?tx('Марсианский инвестор','Martian investor'):tx('Тихий инженер','Quiet engineer')
}
function matchScore(){
 if(s.mode==='billionaire')return stockValue(s)
 if(s.mode==='survival')return Math.floor(s.campaign.ticks/20)*101+s.crew
 if(s.mode==='terraform')return Math.floor(s.campaign.air*10)
 if(s.cities)return population(s)
 return !won(s)?0:s.mode==='hard'?raceLimit-s.raceMs:(s.mode==='learn'?1000:181)-s.day
}
function duelLabel({mode,score}){
 if(mode==='billionaire')return '$'+cityNumber(score)+'M'
 if(mode==='terraform')return score/10+'% O₂'
 if(mode==='survival')return timeLabel(Math.floor(score/101))+' · '+score%101+'/100'
 if(campaignModes[mode])return cityNumber(score)+' '+tx('жит.','residents')
 if(!score)return tx('Цель не достигнута','Goal missed')
 return mode==='hard'?raceTime(raceLimit-score):tr('Сол')+' '+((mode==='learn'?1000:181)-score)
}
const scoreLabel=()=>duelLabel({mode:s.cities&&!campaignModes[s.mode]?'sandbox':s.mode,score:matchScore()})
function duelOutcome(){
 const n=matchScore()
 return (n>duel.score?tx('Рекорд побит','Score beaten'):n===duel.score?tx('Ничья','Tie'):tx('Результат друга','Friend’s score'))+' · '+duelLabel(duel)
}
function challengeCode(){
 const id=s.cities&&!campaignModes[s.mode]?'sandbox':s.mode
 return ['MARS',id,s.site,s.campaign?.world??s.scenario??seed,matchScore()].join('-')
}
function loadDuel(raw){
 const parts=/^MARS-(learn|classic|hard|rush|billionaire|daily|survival|terraform|sandbox)-([0-5])-(\d{1,8})-(\d{1,15})$/.exec(raw)
 if(!parts)return false
 const [,id,siteId,world,score]=parts
 if(id==='daily'&&+siteId!==+world%sites.length)return false
 duel={mode:id,site:+siteId,world:+world,score:+score}
 mode=s.mode=id
 selected=duel.site
 return true
}
$('duelForm').onsubmit=e=>{
 e.preventDefault()
 if(!loadDuel($('duelCode').value.trim())){
  $('duelError').textContent=tx('Проверь код MARS-…','Check the MARS-… code')
  return
 }
 $('duelError').textContent=''
 $('campaign').close()
 render()
}
const incoming=new URLSearchParams(location.search).get('duel')
if(incoming&&loadDuel(incoming)){
 const url=new URL($('language').href)
 url.searchParams.set('duel',incoming)
 $('language').href=url.href
}
function card(){
 const out=canvas(1080,1350),ctx=out.getContext('2d')
 const white='#fff4db',mint='#87f0d7',orange='#ff9655'
 ctx.fillStyle='#0a1322';ctx.fillRect(0,0,1080,1350)
 ctx.fillStyle=ctx.createPattern(stars,'repeat');ctx.fillRect(0,0,1080,1350)
 function line(text,x,y,size,color=white,width=990,weight=750){
  ctx.textAlign='center';ctx.fillStyle=color;ctx.font=weight+' '+size+'px Arial,sans-serif'
  ctx.fillText(text,x,y,width)
 }
 ctx.save();ctx.translate(0,-76);portrait(ctx);ctx.restore()
 const duration=s.campaign?'    /    '+timeLabel(Math.floor(s.campaign.ticks/20)):''
 line(tx('МАРС К ПЯТНИЦЕ','MARS BY FRIDAY')+'    /    '+modeTitle()+duration,540,65,33,mint)
 line(scoreLabel(),540,162,85)
 const metrics=[
  [tr('Жители'),cityNumber(population(s))],[tr('Города'),cityCount(s)],[tx('Спутники','Satellites'),satelliteCount(s)],
  [tx('Запуски','Launches'),s.turn+1+convoy.depot.drops.landed],[tx('Капитализация','Market cap'),'$'+cityNumber(stockValue(s))+'M'],
  [tx('Потери','Lost'),s.life.lost],['Twerter',gamePosts(s)]]
 for(const [i,[key,value]] of metrics.entries()){
  const w=i<4?250:330,x=540+((i<4?i:i-4)-(i<4?1.5:1))*w,y=i<4?934:1045
  line(key,x,y,27,'#bad0de',w-12,500)
  line(String(value),x,y+53,48,white,w-12)
 }
 line(styleName(),540,1190,57,orange)
 line(tx('А ты сможешь лучше?','Can you do better?')+'    ·    '+challengeCode(),540,1280,29,mint)
 return out
}
function savePNG(out){
 const link=document.createElement('a')
 link.download='mars-'+date+'.png';link.href=out.toDataURL();link.click()
}
$('download').onclick=()=>savePNG(card())
$('shareResult').onclick=$('liveShare').onclick=openShare
function openShare(){
 const out=card(),code=challengeCode(),url=new URL(location.href)
 url.search='';url.hash='';url.searchParams.set('duel',code)
 const hosted=/^https?:$/.test(url.protocol)&&!['localhost','127.0.0.1','[::1]','0.0.0.0'].includes(url.hostname)
 const challenge=hosted?url.href:code
 const title=tx('Марс к пятнице','Mars by Friday')+' · '+modeTitle()+' · '+scoreLabel()
 const text=title+' — '+styleName()+'. '+tx('Сможешь лучше?','Can you do better?')+' '+challenge
 out.setAttribute('aria-label',text)
 $('art').replaceChildren(out)
 const info=message=>{$('shareInfo').textContent=message}
 $('duelOutput').value=challenge
 $('copyChallenge').textContent=hosted?tx('Скопировать ссылку','Copy challenge link'):tx('Скопировать код','Copy challenge code')
 info(hosted?tx('Друг откроет тот же сценарий по ссылке.','Friends can replay your scenario from this link.'):tx('Локальная игра. Друг может ввести код в меню «Другие режимы».','Local game. Friends can enter this code in More modes.'))
 $('copyChallenge').onclick=async()=>{
  try{await navigator.clipboard.writeText(challenge);info(tx('Скопировано','Copied'))}
  catch{$('duelOutput').select();info(tx('Скопируй выделенный текст.','Copy the selected text.'))}
 }
 $('exportPNG').onclick=()=>savePNG(out)
 const intent=base=>{
  const destination=new URL(base)
  destination.searchParams.set('text',text)
  window.open(destination.href,'_blank','noopener,noreferrer')
  info(tx('Открылся черновик с текстом. Чтобы добавить снимок, сохрани PNG и прикрепи его.','Text draft requested. Save the PNG and attach it to include your planet.'))
 }
 $('toX').onclick=()=>send('X','https://twitter.com/intent/tweet')
 $('toThreads').onclick=()=>send('Threads','https://www.threads.com/intent/post')
 let file
 out.toBlob(blob=>{if(blob)file=new File([blob],'mars.png',{type:'image/png'})},'image/png')
 async function send(app,composer){
  try{
   if(file&&navigator.share&&navigator.canShare?.({files:[file]})){
    info(tx('Выбери ','Select ')+app+tx(' в меню устройства.',' in the share menu.'))
    await navigator.share(composer?{files:[file],text}:{files:[file]})
    return
   }
  }catch(error){if(error.name==='AbortError')return}
  if(composer)return intent(composer)
  savePNG(out)
  info(tx('PNG скачан. Добавь его в ','PNG downloaded. Add it in ')+app+tx(' и вставь код вызова.',' and paste the challenge code.'))
 }
 $('toInsta').onclick=()=>send('Instagram')
 $('toTikTok').onclick=()=>send('TikTok')
 $('shareBox').showModal()
}
