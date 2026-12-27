'use strict'
// Use the same camera and emitter positions as the live WebGL frame.
// No audio is produced by thumbnails, saved portraits or simulation tests.
const gameSound=(()=>{
 const button=$('soundToggle')
 const AudioEngine=window.AudioContext||window.webkitAudioContext
 const buffers={},loops=new Map(),tails=new Set()
 let ctx,bus,score,view,active=false,running=false,tick=0,previousIncident
 const settings={enabled:true,effects:80,music:28}
 try{
  const saved=JSON.parse(localStorage.getItem('mars.sound'))
  if(typeof saved?.enabled==='boolean')settings.enabled=saved.enabled
  for(const key of ['effects','music'])if(Number.isFinite(saved?.[key]))settings[key]=clamp(saved[key],0,100)
 }catch{}
 $('audioTitle').textContent=tx('Звук','Sound')
 $('effectsLabel').textContent=tx('Эффекты','Effects')
 const themes={
  orbit:{title:'Sol 01',overlap:1.5,trim:1},
  city:{title:'Sol 02',overlap:2.5,trim:.83},
  crisis:{title:'Sol 03',overlap:2,trim:.69}
 }
 let scene='orbit',current=null,near=false,onMenu=true,town,levelsSeen,buildingUntil=0
 const musicTitle=name=>tx('Музыка','Music')+' · '+themes[name].title
 $('musicLabel').textContent=musicTitle(scene)
 $('closeAudio').ariaLabel=tx('Закрыть','Close')
 function levels(){
  if(!bus)return
  const on=settings.enabled&&!document.hidden
  bus.gain.setTargetAtTime(on&&running?settings.effects/100:0,ctx.currentTime,.025)
  const play=running||onMenu
  const music=on&&play?settings.music/100:0
  score.gain.setTargetAtTime(music,ctx.currentTime,music ? .3 : .025)
 }
 function playing(value){
  const menu=choosing()
  if(ctx&&(value||menu))updateScore()
  if(value===running&&menu===onMenu)return
  onMenu=menu
  running=value
  if(!running)silence()
  levels()
 }
 function updateScore(){
  const c=s.campaign||s.frontier
  // Give an incoming strike a short lead-in. Discovery of a lake is good news.
  const threat=c?.event>=0&&c.event!==4&&(c.active>=0||c.impact-c.ticks<=40)
  const urgent=threat||(activeStorm()&&!has(s,6))||
   (s.crew>0&&vitals.some(item=>s.life.empty[item]>1))
  // Keep the planet overview quiet, including between visits to the city map.
  // Upgrading directly from orbit brings up the city rhythm for a short phrase.
  const selected=airOpen&&cityMap&&!panorama?s.cities?.towns[airId]:null
  if(selected!==town){town=selected;levelsSeen=null;buildingUntil=0}
  if(town){
   const total=town.levels[0]+town.levels[1]+town.levels[2]
   if(levelsSeen!==null&&total>levelsSeen)buildingUntil=ctx.currentTime+12
   levelsSeen=total
  }
  near=!choosing()&&(!!surfaceCam||camera.zoom>(near?1.35:1.7))
  const next=urgent?'crisis':(near||ctx.currentTime<buildingUntil)?'city':'orbit'
  if(next!==scene){scene=next;mixScore()}
 }
 // Run each loop once. Crossfade their powers on the audio clock, independent
 // of the render rate. A second change can interrupt a fade at any point.
 function mixScore(){
  const next=themes[scene].gain?scene:current||'orbit'
  if(next===current||!themes[next].gain)return
  const now=ctx.currentTime
  const duration=!current ? .45 : next==='crisis'?1.6:current==='crisis'?4:3
  current=next
  $('musicLabel').textContent=musicTitle(next)
  for(const [name,{gain,trim}] of Object.entries(themes)){
   if(!gain)continue
   const start=gain.value,target=name===next?trim:0
   gain.cancelScheduledValues(now)
   gain.setValueAtTime(start,now)
   for(let i=1;i<=32;i++){
    const u=i/32
    const power=mix(start*start,target*target,smooth(u))
    gain.linearRampToValueAtTime(sqrt(max(0,power)),now+duration*u)
   }
  }
 }
 function label(){
  button.hidden=!AudioEngine
  button.classList.toggle('muted',!settings.enabled||!settings.music&&!settings.effects)
  button.title=button.ariaLabel=tx('Настройки звука','Sound settings')
  $('muteAll').textContent=(settings.enabled?tx('Выключить звук','Mute all'):tx('Включить звук','Unmute'))+' · M'
  for(const key of ['effects','music']){
   $(key+'Level').value=settings[key]
   $(key+'Value').textContent=settings[key]+'%'
  }
 }
 // Crossfade the tail into the head so MP3 padding cannot click at the seam.
 function loopBuffer(input,seconds){
  const overlap=Math.round(input.sampleRate*seconds)
  const result=ctx.createBuffer(input.numberOfChannels,input.length-overlap,input.sampleRate)
  for(let channel=0;channel<input.numberOfChannels;channel++){
   const samples=input.getChannelData(channel),out=result.getChannelData(channel)
   out.set(samples.subarray(overlap))
   for(let i=0;i<overlap;i++){
    const j=out.length-overlap+i,angle=i/overlap*PI/2
    out[j]=out[j]*cos(angle)+samples[i]*sin(angle)
   }
  }
  return result
 }
 async function load(name,encoded){
  const raw=atob(encoded),data=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i)
  const decoded=await ctx.decodeAudioData(data.buffer)
  if(themes[name]){
   const theme=themes[name],source=ctx.createBufferSource(),amp=ctx.createGain()
   source.buffer=loopBuffer(decoded,theme.overlap)
   source.loop=true
   theme.gain=amp.gain
   amp.gain.value=0
   source.connect(amp).connect(score)
   source.start()
   mixScore()
  }else buffers[name]=name==='impact'||name==='fall'?decoded:loopBuffer(decoded,.16)
 }
 function unlock(){
  if(!settings.enabled||!AudioEngine||document.hidden)return
  if(!ctx){
   try{
    ctx=new AudioEngine()
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-12
    limiter.ratio.value=5
    limiter.knee.value=9
    bus=ctx.createGain()
    score=ctx.createGain()
    score.gain.value=bus.gain.value=0
    score.connect(limiter)
    bus.connect(limiter).connect(ctx.destination)
    levels()
    for(const [name,data] of Object.entries(soundtrack))
     load(name,data).catch(()=>console.warn('Unable to decode theme:',name))
    for(const [name,data] of Object.entries(soundBank))
     load(name,data).catch(()=>console.warn('Unable to decode sound:',name))
   }catch{
    button.hidden=true
    return
   }
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }
 function fade(voice){
  const now=ctx.currentTime
  voice.gain.gain.setTargetAtTime(0,now,.022)
  voice.source.stop(now+.13)
 }
 function silence(){
  for(const v of loops.values())fade(v)
  loops.clear()
  for(const v of tails)fade(v)
  tails.clear()
 }
 function save(){
  try{localStorage.setItem('mars.sound',JSON.stringify(settings))}catch{}
  label()
  if(settings.enabled)unlock()
  else silence()
  levels()
 }
 function toggle(){
  settings.enabled=!settings.enabled
  save()
 }
 for(const key of ['effects','music'])$(key+'Level').oninput=e=>{
  settings[key]=e.target.valueAsNumber
  settings.enabled=true
  save()
 }
 $('muteAll').onclick=toggle
 button.addEventListener('click',unlock)
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.matches?.('input:not([type=range]),textarea,select,[contenteditable]'))return
  if(e.code==='KeyM'){e.preventDefault();toggle()}
  else if(e.code==='Enter'||e.code==='Space')unlock()
 })
 for(const type of ['pointerdown','click'])document.addEventListener(type,e=>{
  if(!button.contains(e.target))unlock()
 },true)
 document.addEventListener('visibilitychange',()=>{
  if(!ctx)return
  levels()
  if(document.hidden){silence();ctx.suspend().catch(()=>{})}
  else unlock()
 })
 window.addEventListener('pagehide',silence)
 label()

 function begin(projection){
  view=projection
  active=running&&settings.enabled&&settings.effects>0&&ctx?.state==='running'&&!document.hidden
  if(!active){silence();return}
  tick++
  for(const v of tails)position(v,spatial(v.pos))
 }
 function end(){
  for(const [key,v] of loops){
   if(v.tick===tick)continue
   fade(v);loops.delete(key)
  }
  active=false
 }
 // Perspective uses distance from the lens. On the strategic map the
 // camera is orthographic, so infer height from zoom and distance off-axis.
 function spatial(pos){
  const {eye,b}=view
  if(eye){
   const d=sub(pos,eye),r=hypot(...d)
   return {level:1.15/(1+(r/.38)**2),pan:clamp(dot(d,b.x)/max(.045,r),-.9,.9)}
  }
  const x=dot(pos,b.x)-view.x,y=dot(pos,b.y)-view.y
  const zoom=camera.zoom
  const near=.055+.68*smooth((zoom-.72)/7.78)+.13*smooth((zoom-.8)/2)
  const facing=smooth((dot(pos,b.z)+.1)/.54)
  return {level:near*facing/(1+(x*x+y*y)*(zoom*.52)**2),pan:clamp(x*zoom*.68,-.9,.9)}
 }
 function position(voice,{level,pan}){
  const now=ctx.currentTime
  voice.gain.gain.setTargetAtTime(level*voice.volume,now,.06)
  voice.filter.frequency.setTargetAtTime(2300+level*11500,now,.08)
  voice.stereo.pan.setTargetAtTime(pan,now,.07)
 }
 function emit(key,name,pos,volume,pitch=1,offset=0){
  if(!active||!buffers[name])return
  const {level,pan}=spatial(pos)
  const gain=level*volume
  if(gain<.002)return
  let v=loops.get(key)
  const now=ctx.currentTime
  if(!v){
   const source=ctx.createBufferSource(),amp=ctx.createGain()
   const stereo=ctx.createStereoPanner(),filter=ctx.createBiquadFilter()
   source.buffer=buffers[name]
   source.loop=key!==null
   source.playbackRate.value=pitch
   filter.type='lowpass';filter.Q.value=-3
   filter.frequency.value=2300+level*11500
   amp.gain.value=source.loop?0:gain
   stereo.pan.value=pan
   source.connect(filter).connect(stereo).connect(amp).connect(bus)
   v={source,gain:amp,filter,stereo,pos,volume}
   if(source.loop)loops.set(key,v)
   else tails.add(v)
   source.onended=()=>{
    tails.delete(v)
    source.disconnect();filter.disconnect();stereo.disconnect();amp.disconnect()
   }
   source.start(now,offset*source.buffer.duration)
  }
  v.tick=tick
  v.volume=volume
  position(v,{level,pan})
  v.source.playbackRate.setTargetAtTime(pitch,now,.09)
 }
 function impacts(base,faults){
  if(!active||!faults.length)return
  const c=s.campaign||s.frontier,time=faults[0].time
  const prev=previousIncident
  const last=prev?.state===c&&prev.impact===c.impact?prev.time:time-.06
  previousIncident={state:c,impact:c.impact,time}
  const crossed=at=>last<at&&time>=at&&time-at<.4
  for(const {kind,id,returning} of faults){
   if(returning||![0,2,3].includes(kind))continue
   const frame=onSphere(base,...s.layout[id]),o=impactPoint(frame,id)
   const speed=flight?1:rate
   const lead=1.05
   if(crossed(-lead)){
    const pos=kind===0?meteorPosition(frame,o,lead/meteorFlight):craftPosition(frame,o,kind===2,lead/craftFlight)
    emit(null,'fall',pos,1.08,.48*speed)
   }
   if(kind===3&&time>=-craftFlight&&time<0)
    emit('failingEngine','engine',craftPosition(frame,o,false,-time/craftFlight),.61,.91)
   if(crossed(0))emit(null,'impact',o,1.12,kind===3?.79:kind===2?1.26:1)
   if(kind===0)for(let i=1;i<6;i++)if(crossed(i*.39)){
    const angle=i*2.38
    const spot=onSphere(frame,.143*cos(angle),.118*sin(angle))
    emit(null,'impact',spot.z,.39-i*.026,1.13+(i%3)*.17)
   }
  }
 }
 return {begin,end,emit,impacts,playing}
})()
