'use strict'
// Orbit view shares the strategic camera. Supply and the race keep running.
let networkOpen=false
function openNetwork(){
 if(networkOpen||!has(s,6)||!canExplore()||surfaceCam)return
 inspect(null)
 closeReports()
 networkOpen=true
 camera.zoom=1
 goal={lon:site().lon+.32,lat:site().lat*.65+.12,zoom:1}
 screen3.title=''
 screen3.classList.remove('pickable')
 syncView()
 $('aiSwitch').focus({preventScroll:true})
}
function closeNetwork(returnHome=true){
 networkOpen=false
 if(returnHome)home()
 if(returnHome)syncView()
 else{refreshHUD();syncNetwork()}
 dirty=true
 if(returnHome)$('networkBtn').focus({preventScroll:true})
}
$('networkBtn').onclick=openNetwork
$('backToBase').onclick=()=>closeNetwork()
$('aiSwitch').onclick=()=>{
 if(!networkOpen||checkDeadline())return
 const depot=convoy.depot
 depot.ai=!depot.ai
 depot.aiIntroduced=true
 s.history.push({ai:depot.ai,at:s.life.elapsed})
 render()
 if(depot.ai)$('backToBase').focus({preventScroll:true})
}
function dispatchReport(){
 const {ai,lastDecision:last}=convoy.depot
 if(!ai)return tr('Brok выберет машину по времени доставки и запасам в куполе. Твои маршруты в приоритете.')
 if(!last)return s.crew?tr('Ищу свободный ровер и груз для купола.'):tr('Жду свободный ровер. До заселения подвозим сырьё.')
 const route=tr('Ровер №')+last.car+' · '+goods[last.item].name+' → '+buildingName(last.to)
 const eta=Math.ceil(last.eta)
 return route+tr(' за ≈ ')+eta+tr(' с.')+(last.stock===null?'':tr(' На момент заказа запаса на ')+Math.floor(last.stock)+tr(' с.'))
}
function networkReport(){
 writeIfChanged('satTotal',satelliteCount(s)+tx(' спутн. · 2 орбиты',' satellites · 2 orbits'))
 const {ai,decisions}=convoy.depot
 writeIfChanged('signalStatus',activeStorm()?tr('Буря. StarDrink сохраняет скорость роверов и экономит 16 солов на рейсе.'):tr('В бурю роверы едут без замедления, а ракета избегает задержки на 16 солов.'))
 writeIfChanged('aiLabel',convoy.depot.offline?tx('Brok · Диспетчер вне сети','Brok · Dispatch offline'):ai?tr('Brok · Назначено рейсов — ')+decisions:tr('Brok · Диспетчер WhyAI'))
 writeIfChanged('aiStatus',convoy.depot.offline?tx('Спутниковая связь потеряна. Локальные подсказки работают.','Satellite link lost. Local tips remain available.'):dispatchReport())
}
function syncNetwork(){
 const enabled=has(s,6)
 const ai=enabled&&convoy.depot.ai
 $('networkBtn').hidden=!enabled||editing!==null
 $('networkBtn').setAttribute('aria-expanded',String(networkOpen))
 $('networkBtn').classList.toggle('linked',!!ai)
 $('networkBtn').querySelector('b').textContent=tr('Связь')
 $('networkBtn').title=ai?tr('StarDrink · Brok включён (5)'):tr('Спутники и ИИ (5)')
 $('network').hidden=!networkOpen
 $('aiReport').hidden=!enabled
 if(enabled)$('aiReport').textContent=ai?'Brok · '+dispatchReport():tr('Открой «Связь» на карте, чтобы подключить Brok.')
 if(!networkOpen)return
 $('aiSwitch').setAttribute('aria-pressed',String(ai))
 $('aiSwitch').textContent=ai?tx('Отключить диспетчера','Disable dispatch'):tx('Включить Brok','Enable Brok')
 $('backToBase').textContent=ai?tr('К базе →'):tr('К базе')
 networkReport()
}
// Inclined planes are anchored to the landing site. The radios have a
// direct line of sight only above the local horizon.
function satelliteFrame(orbit,plane,angle){
 const z=point(orbit,cos(angle),sin(angle),0),x=point(orbit,-sin(angle),cos(angle),0)
 return twist(baseFrame(x,orbit.z,z),plane?.45:-.45)
}
function radioOrbit(antenna,plane){
 const frame=twist(antenna,plane?.68:-.65)
 return baseFrame(frame.z,frame.x,frame.y)
}
const satellitePhase=t=>t*.133+.26
function constellation(t,showLinks){
 const antenna=onSphere(site().b,...s.layout[6])
 const uplink=mul(antenna.z,1.08)
 for(let plane=0;plane<2;plane++){
  const orbit=radioOrbit(antenna,plane)
  const tint=plane?0xffbb79:0x9fe5ff
  if(showLinks){
   staticModel('orbit'+plane,antenna.z,()=>{
    const track=j=>point(orbit,1.22*cos(j*TAU/144),1.22*sin(j*TAU/144),0)
    for(let j=0;j<144;j++)rod(track(j),track(j+1),.0032,tint,1)
   })
  }else ring([0,0,0],orbit,1.22,.004,tint,.85,192)
  const count=3*(s.campaign?.tech[2]||1)
  for(let i=0;i<count;i++){
   if(plane===1&&i===count-1&&(s.campaign||s.frontier)?.active===2)continue
   const a=satellitePhase(t)+TAU*i/count+plane*PI/3
   const body=satelliteFrame(orbit,plane,a),z=body.z
   satellite(body)
   if(!showLinks||dot(z,antenna.z)<1/1.22)continue
   const end=mul(z,1.22)
   const light=convoy.depot.ai?0x65ffe3:0xffcb89
   rod(uplink,end,.003,light,.8)
   rod(blend(uplink,end,(t*.95)%1),blend(uplink,end,min(1,(t*.95)%1+.13)),.008,hull,1)
  }
 }
}

// Enumerate legal additions to the current load, including dependent
// modules that can arrive together. This is a one-flight recommendation.
function flightAdvice(){
 if(s.day+time(s)>180)return tr('Даже ближайший рейс опоздает. Проверь срок прибытия перед запуском.')
 const available=s.cash+(post?5:0),gap=cost(load)-available
 const offer=!post&&!s.promise&&target(s)!=null
 if(gap>0)return offer&&gap<=5?tr('Пост в Twerter покроет нехватку ')+gap+tr(' млн. Проверь обещание до старта.'):tr('Не хватает ')+gap+tr(' млн. Убери груз или привлеки инвестиции.')
 const due=s.promise?.id??(post?target(s):null)
 const candidates=[0,1,2,3,4,5].filter(id=>!has(s,id)&&!load.includes(id))
 const free=capacity(s)-load.length
 let best=null
 for(let mask=1;mask<(1<<candidates.length);mask++){
  const extra=candidates.filter((_,i)=>mask&(1<<i))
  if(extra.length>free)continue
  const batch=load.concat(extra)
  if(batch.some(id=>need(s,batch,id).length))continue
  const expense=cost(batch)
  if(expense>available+(offer?5:0))continue
  const score=extra.reduce((n,id)=>n+[7,7,6,5,6,10][id],0)+(extra.includes(due)?30:0)-(expense>available?2:0)
  if(!best||score>best.score)best={score,extra,expense}
 }
 if(best){
  const names=best.extra.map(id=>modules[id][0]).join(' + ')
  return tr('Советую добавить «')+names+tr('». Весь рейс — ')+best.expense+tr(' млн.')+
   (best.expense>available?tr(' Нужен пост в Twerter.'):best.extra.includes(due)?tr(' Так выполним обещание.'):'')
 }
 if(s.promise?.left===1&&!load.includes(due))return tr('Последний рейс по обещанию. Нужен груз «')+modules[due][0]+tr('», иначе акция потеряет 60.')
 if(!load.length)return tr('На нужные модули денег мало. Инвестиции дадут 5 млн за 18 солов.')
 const crew=s.crew+(load.includes(5)?50:0)
 const left=candidates.length+Math.max(0,Math.ceil((100-crew)/50)-(candidates.includes(5)?1:0))
 const flights=Math.max(Math.ceil(left/capacity(s)),Math.ceil((100-crew)/50))
 return tr('После старта останется ')+(180-s.day-time(s))+tr(' солов. ')+(flights?tr('Для заселения потребуется ещё рейсов — минимум ')+flights+'.':tr('Дальше проверь запасы купола.'))
}
