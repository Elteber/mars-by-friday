'use strict'
// Coordinates in the tangent plane of the landing site. The same layout drives
// construction, path finding and the mission history.
const pad=[-.143,-.138], yard=.345, hub=-1, port=-2
const suggested=[[-.247,.044],[-.145,.192],[.042,.24],[.222,.151],[.243,-.034],[.172,-.218],[-.015,-.283],[-.302,-.058],[.05,-.149]]
const dist2d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const origin=[0,0]
const footprint=id=>id===port?.064:id===0?.062:id===4?.054:.043
const clearance=id=>footprint(id)+.024
const entries=layout=>Object.entries(layout).map(([id,pos])=>({id:Number(id),pos,r:clearance(Number(id))}))
const emptyLayout=()=>({[hub]:[0,0],[port]:[...pad]})
function validSpace(layout,id,pos){
 if(!Array.isArray(pos)||pos.length!==2||!pos.every(Number.isFinite)||dist2d(pos,origin)>yard)return tr('За границей площадки')
 for(const obj of entries(layout)){
  if(obj.id===id)continue
  if(dist2d(pos,obj.pos)<obj.r+clearance(id)+.007)return tr('Слишком близко к объекту. Оставь проезд.')
 }
 return ''
}
const reserves=[]
for(const [radius,n] of [[.307,12],[.16,6]]){
 for(let j=0;j<n;j++)reserves.push([Math.cos(j*2*Math.PI/n)*radius,Math.sin(j*2*Math.PI/n)*radius])
}
function suggest(layout,id){
 const points=[suggested[id],...reserves,...suggested]
 let pos=points.find(p=>!validSpace(layout,id,p))
 if(pos)return pos.slice()
 // Search the gaps left by manual placement.
 const extent=Math.floor(yard*100)
 for(let y=-extent;y<=extent;y++)for(let x=-extent;x<=extent;x++){
  pos=[x/100,y/100]
  if(!validSpace(layout,id,pos))return pos
 }
 return null
}
function plannedLayout(layout){
 const plan={...layout}
 for(const id of [0,4,1,2,3,5,6,7,8]){
  if(plan[id])continue
  plan[id]=suggest(plan,id)
  if(!plan[id])return null
 }
 return plan
}
function roomForRest(layout){return !!plannedLayout(layout)}
function placeOrder(state,load,plan){
 const layout={...state.layout},changes={}
 for(const id of load){
  if(layout[id])continue
  const p=plan[id]||suggest(layout,id)
  if(!p||validSpace(layout,id,p))throw Error(tr('Недоступная площадка'))
  changes[id]=layout[id]=p.slice()
 }
 return {layout,changes}
}
// Visibility graph around expanded footprints. Tangent waypoints stay
// outside the clearance circle even midway along a polygon edge.
function roads(layout,vehicles=[],bends={}){
 const objects=entries(layout),nodes=[],stops={},cache=new Map()
 function visible(a,b){
  const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y||1
  for(const {pos,r} of objects){
   const u=pos[0]-a[0],v=pos[1]-a[1]
   const f=Math.max(0,Math.min(1,(x*u+y*v)/l))
   if((u-f*x)**2+(v-f*y)**2<r*r)return false
  }
  return true
 }
 for(const {id,pos,r} of objects){
  const start=Math.atan2(-pos[1],-pos[0])
  for(let k=0;k<16;k++){
   const a=start+k*Math.PI/8
   const point=[pos[0]+Math.cos(a)*(r+.003),pos[1]+Math.sin(a)*(r+.003)]
   if(!visible(point,point))continue
   if(stops[id]===undefined)stops[id]=nodes.length
   // Spread parked vehicles around the port before filling adjacent stalls.
   if(id===port)stops['park'+((k*11)%16||16)]=nodes.length
   nodes.push(point)
  }
 }
 // Insert the actual rover positions so a new building can divert an
 // ongoing delivery. A rover inside a new foundation moves to its last stop.
 vehicles.forEach((car,i)=>{
  if(visible(car.pos,car.pos)){
   stops['vehicle'+i]=nodes.length
   nodes.push(car.pos)
  }
 })
 for(const [name,pos] of Object.entries(bends)){
  if(!visible(pos,pos))continue
  stops[name]=nodes.length
  nodes.push(pos)
 }
 const edges=nodes.map(()=>[])
 for(let i=0;i<nodes.length;i++)for(let j=0;j<i;j++){
  if(visible(nodes[i],nodes[j])){
   const d=dist2d(nodes[i],nodes[j])
   edges[i].push([j,d]);edges[j].push([i,d])
  }
 }
 function path(from,to){
  const key=from+':'+to
  if(cache.has(key))return cache.get(key)
  const start=stops[from],end=stops[to],previous=[],used=new Set()
  const distance=nodes.map(()=>Infinity)
  distance[start]=0
  while(!used.has(end)){
   let at=-1,shortest=Infinity
   for(let i=0;i<nodes.length;i++)if(!used.has(i)&&distance[i]<shortest){shortest=distance[i];at=i}
   if(at===-1)throw Error(tr('Нет проезда'))
   used.add(at)
   for(const [j,d] of edges[at])if(shortest+d<distance[j]){
    distance[j]=shortest+d;previous[j]=at
   }
  }
  const route=[]
  for(let i=end;i!==undefined;i=previous[i])route.unshift(nodes[i])
  cache.set(key,route)
  cache.set(to+':'+from,route.slice().reverse())
  return route
 }
 return {path,visible,stop:id=>nodes[stops[id]]}
}
// Each bidirectional road joins two docks. Keep the player's bends in site
// coordinates so moving a building changes only the approaches to its dock.
const pavedBoost=1.5
const lineLength=path=>path.slice(1).reduce((sum,p,i)=>sum+dist2d(p,path[i]),0)
const connects=(link,a,b)=>link.from===a&&link.to===b||link.from===b&&link.to===a
function roadNetwork(layout,cars,links){
 const bends={}
 const segments=links.map(({from,to,points},i)=>{
  const ids=points.map((point,j)=>{
   const key='bend'+i+'/'+j
   bends[key]=point
   return key
  })
  return [from,...ids,to]
 })
 const ground=roads(layout,cars,bends)
 const routes=new Map(),lines=[]
 const key=(a,b)=>a+':'+b
 const route=(a,b)=>routes.get(key(a,b))
 const save=(a,b,path,length)=>routes.set(key(a,b),{path,length})
 for(const segment of segments){
  // If a new foundation covers a bend, skip it until the space is free.
  const stops=segment.filter(id=>ground.stop(id))
  const from=stops[0],to=stops.at(-1),path=[ground.stop(from)]
  for(let i=1;i<stops.length;i++)path.push(...ground.path(stops[i-1],stops[i]).slice(1))
  const length=lineLength(path)
  lines.push({from,to,path})
  save(from,to,path,length)
  save(to,from,path.slice().reverse(),length)
 }
 // At most eleven buildings. Precompute every connected pair, including
 // routes with intermediate docks, independently of automatic dirt tracks.
 const ids=[...new Set(links.flatMap(link=>[link.from,link.to]))]
 for(const k of ids)for(const a of ids)for(const b of ids){
  const first=route(a,k),last=route(k,b)
  if(a===b||!first||!last)continue
  const length=first.length+last.length
  if(length<(route(a,b)?.length??Infinity))save(a,b,first.path.concat(last.path.slice(1)),length)
 }
 return {...ground,lines,paved:(a,b)=>!!route(a,b),path:(a,b)=>route(a,b)?.path||ground.path(a,b)}
}
function roadPlan(sim,from,to,points){
 if(!sim.layout[from]||!sim.layout[to]||from===to)throw Error(tr('Выбери два разных здания'))
 if(points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||
    dist2d(p,origin)>yard+.08||!sim.map.visible(p,p)))throw Error(tr('Поворот слишком близко к зданию или за границей базы'))
 return [...sim.depot.links.filter(link=>!connects(link,from,to)),{from,to,points:points.map(p=>p.slice())}]
}
function setRoads(sim,links){
 const map=roadNetwork(sim.layout,sim.cars,links)
 sim.depot.links=links
 sim.map=map
 // A vehicle already on the move finishes its current leg without jumping.
 refreshRoads(sim)
}
function roadSpeed(paved){return roverSpeed*(paved?pavedBoost:1)}
function tripTime(map,from,to,speed){
 return lineLength(map.path(from,to))/roadSpeed(map.paved(from,to))/speed
}
function remainingDistance(car){
 if(!car.route)return 0
 let length=dist2d(car.pos,car.route[car.index])
 for(let i=car.index+1;i<car.route.length;i++)length+=dist2d(car.route[i-1],car.route[i])
 return length
}
function remainingTime(car,speed){
 if(!car.task)return 0
 return car.route?remainingDistance(car)/roadSpeed(car.paved)/speed:Math.max(0,car.wait)
}
const goods={
 oxygen:{name:tr('Кислород'),color:0xbba3ff},
 parts:{name:tr('Детали'),color:0xff9a41},
 power:{name:tr('Батареи'),color:0xffdd56},
 water:{name:tr('Вода'),color:0x45caff},
 food:{name:tr('Еда'),color:0x71e695},
 stone:{name:tr('Порода'),color:0xff8068}
}
const depotName=id=>id===hub?tr('Центр'):id===port?tr('Порт'):id===5?tr('Экипаж'):id===1?tr('Скважина'):modules[id][0]
// Vital supplies are counted in units in the dome. Producers and rovers
// handle whole crates. A crate covers 24 seconds of demand at 100 residents.
const lifeRules={
 oxygen:{rate:1.2,grace:5,loss:5},
 water:{rate:1,grace:8,loss:3},
 food:{rate:.75,grace:12,loss:2}
}
const vitals=Object.keys(lifeRules)
const trialDuration=45,storageSeconds=29,crateSeconds=24,refillAt=18,roverSpeed=.08
const newLife=()=>({empty:{oxygen:0,water:0,food:0},lost:0,lastCause:'',stable:0,elapsed:0})
const extinct=state=>state.life.lost>0&&state.crew===0
const dayLimit=state=>state.mode==='learn'?Infinity:180
const won=state=>!state.cities&&!state.timeout&&state.crew===100&&state.day<=dayLimit(state)&&state.life.stable>=trialDuration
const over=state=>state.cities?!!state.campaign?.finished:(!!state.timeout||won(state)||extinct(state)||state.day>dayLimit(state)||(state.day===dayLimit(state)&&state.crew<100))
const stockOf=(depot,id,item)=>depot.bins[id]?.[item]||0
const secondsLeft=(depot,item,crew=100)=>stockOf(depot,4,item)/lifeRules[item].rate*100/(crew||100)
function fillDome(depot,item,duration){
 const rate=lifeRules[item].rate
 const tank=bin(depot,4)
 tank[item]=Math.min(rate*storageSeconds,(tank[item]||0)+rate*duration)
}
function welcome(state,depot,number){
 const arrived=Math.min(number,100-state.crew)
 state.crew+=arrived
 for(const item of vitals){
  fillDome(depot,item,arrived*.28)
  state.life.empty[item]=0
 }
}
function consume(state,depot,dt){
 if(!state.crew)return
 const {life,crew}=state
 let losses=0,cause='',healthy=true
 for(const item of vitals){
  const {rate,grace,loss}=lifeRules[item]
  const available=stockOf(depot,4,item),used=dt*rate*crew/100
  bin(depot,4)[item]=Math.max(0,available-used)
  if(available>=used){life.empty[item]=0;continue}
  healthy=false
  const prev=available>0?0:life.empty[item]
  const elapsed=prev+dt*(1-available/used)
  life.empty[item]=elapsed
  const events=t=>t<grace?0:1+Math.floor((t-grace)/2)
  const lost=loss*(events(elapsed)-events(prev))
  if(lost){losses+=lost;cause=item}
 }
 // Training protects residents. Empty tanks still break the supply streak.
 if(losses&&state.mode==='survival'){
  const lost=Math.min(losses,state.crew)
  state.life.lost+=lost
  state.life.lastCause=cause
  state.crew-=lost
  state.cities.towns[state.site].population-=lost
 }
 if(losses&&!state.cities&&state.mode!=='learn'){
  const n=Math.min(crew,losses)
  life.lost+=n;state.crew-=n;life.lastCause=cause
 }
 life.stable=healthy&&crew===100?Math.min(trialDuration,life.stable+dt):0
 if(life.stable>=trialDuration-1e-8)life.stable=trialDuration
}
function supplyChain(layout){
 const tasks=[]
 function ship(from,to,item){tasks.push({from,to,item})}
 if(layout[0])ship(0,layout[1]?1:hub,'power')
 if(layout[1]&&layout[2])ship(1,2,'water')
 if(layout[1]&&(layout[4]||!layout[2]))ship(1,layout[4]?4:hub,'water')
 if(layout[2]){
  ship(2,layout[4]?4:hub,'oxygen')
  ship(2,layout[4]?4:hub,'food')
 }
 if(layout[3])ship(3,hub,'stone')
 for(const id of [6,7,8])if(layout[id])ship(hub,id,'parts')
 if(!tasks.length)ship(port,hub,'parts')
 if(layout[4])for(const item of vitals)ship(port,4,item)
 return tasks
}
function newDepot(){
 const drops={queue:[],repeat:false,remaining:0,landed:0}
 return {drops,links:[],purchased:0,ai:false,aiIntroduced:false,decisions:0,lastDecision:null,urgent:'',bins:{},delivered:0,byItem:{},elapsed:0,next:0}
}
// One orbital shuttle. While descending the first slot belongs to the
// current capsule. A full bay only blocks that type of cargo.
const dropSeconds=10,dropSlots=6,portCapacity=2
function scheduleDrop(depot){
 const d=depot.drops
 if(d.remaining||!d.queue.length)return
 const i=d.queue.findIndex(item=>stockOf(depot,port,item)+
  (depot.air?inbound(depot.air,depot.air.home,item):0)<portCapacity)
 if(i<0)return
 if(i)d.queue.unshift(...d.queue.splice(i,1))
 d.remaining=dropSeconds
}
function orderDrop(sim,action){
 const {depot}=sim,d=depot.drops
 if(!sim.layout[4])return false
 if(action==='repeat')d.repeat=!d.repeat
 else if(action==='stop'){
  d.repeat=false
  d.queue.length=d.remaining?1:0
 }else{
  if(!vitals.includes(action)||d.queue.length>=dropSlots)return false
  d.queue.push(action)
 }
 scheduleDrop(depot)
 return true
}
function advanceDrops(depot,dt){
 const d=depot.drops
 if(!d.queue.length)return
 scheduleDrop(depot)
 if(!d.remaining)return
 d.remaining-=dt
 if(d.remaining>1e-8)return
 d.remaining=0
 const item=d.queue.shift()
 deposit(depot,port,item,1)
 d.landed++
 if(d.repeat)d.queue.push(item)
 scheduleDrop(depot)
}
function bin(depot,id){return depot.bins[id]??={}}
function deposit(depot,id,item,n){
 const row=bin(depot,id)
 row[item]=(row[item]||0)+n
}
function produce(sim){
 const {layout,depot}=sim
 const stock=(id,item)=>stockOf(depot,id,item)
 function replenish(id,item){
  if(layout[id]&&stock(id,item)<3)deposit(depot,id,item,1)
 }
 replenish(port,'parts');replenish(hub,'parts');if(!depot.eclipse)replenish(0,'power');replenish(3,'stone')
 // Each battery supports four water crates. One water crate yields
 // two oxygen tanks and two food crates in the greenhouse.
 if(layout[1]&&stock(1,'power')&&stock(1,'water')<=2){
  deposit(depot,1,'power',-1);deposit(depot,1,'water',4)
 }
 if(layout[2]&&stock(2,'water')&&Math.min(stock(2,'food'),stock(2,'oxygen'))<=1){
  deposit(depot,2,'water',-1)
  for(const item of ['food','oxygen'])bin(depot,2)[item]=Math.min(4,stock(2,item)+2)
 }
 for(const id of [6,7,8])if(stock(id,'parts'))deposit(depot,id,'parts',-1)
}
// Direct production lines stay automatic. A dispatcher can also stage crates
// at the centre, then assign another rover to carry them the rest of the way.
const routeKey=t=>[t.item,t.from,t.to].join(':')
function availableRoutes(layout,tasks){
 const catalog=tasks.slice()
 function add(from,to,item){
  const task={from,to,item}
  if(layout[from]&&layout[to]&&!catalog.some(t=>routeKey(t)===routeKey(task)))catalog.push(task)
 }
 add(port,hub,'parts')
 for(const id of [6,7,8])add(port,id,'parts')
 for(const [id,item,targets] of [[0,'power',[1]],[1,'water',[2,4]],[2,'oxygen',[4]],[2,'food',[4]]]){
  add(id,hub,item)
  for(const to of targets)if(layout[id])add(hub,to,item)
 }
 return catalog
}
const parking=n=>'park'+((n-1)%16+1)
function addCar(sim,at){
 sim.cars.push({at,pos:sim.map.stop(at),angle:0,phase:0,task:null,route:null,wait:0,loaded:false,
  jobs:[],fallback:true,nextJob:0})
}
const roverPrice=sim=>3+sim.depot.purchased
function buyRover(state,sim){
 const price=roverPrice(sim)
 if(state.site<0||over(state)||state.cash<price)return false
 state.cash-=price
 sim.depot.purchased++
 addCar(sim,parking(sim.depot.purchased))
 state.history.push({rover:sim.cars.length,price,at:state.life.elapsed})
 return true
}
function refreshRoads(sim){
 const links=new Map()
 for(const task of [...sim.tasks,...sim.cars.flatMap(car=>car.jobs)]){
  if(task.from===port&&task.to===4&&sim.tasks.includes(task))continue
  const key=task.from+':'+task.to
  if(!links.has(key)&&!sim.map.paved(task.from,task.to))links.set(key,{path:sim.map.path(task.from,task.to),item:task.item})
 }
 sim.paths=[...links.values()]
}
function createConvoy(layout,depot,previous=[]){
 const map=roadNetwork(layout,previous,depot.links),tasks=supplyChain(layout)
 const catalog=availableRoutes(layout,tasks)
 const sim={layout,depot,map,tasks,catalog,cars:previous.slice(),paths:[]}
 refreshRoads(sim)
 previous.forEach((car,i)=>{
  // A turn-around point can be covered by a newly placed building.
  if(!map.stop(car.at))car.at=hub
  const waypoint='vehicle'+i
  const from=map.stop(waypoint)?waypoint:car.at
  if(car.route){
   car.pos=map.stop(from)
   const tail=[car.pos,...car.route.slice(car.index)]
   const intact=map.stop(waypoint)&&dist2d(tail.at(-1),map.stop(car.target))<1e-8&&
    tail.every((p,i)=>!i||map.visible(tail[i-1],p))
   if(car.paved&&intact)car.route=tail
   else{
    car.route=map.path(from,car.target)
    car.paved=map.paved(from,car.target)
    car.legLength=lineLength(car.route)
   }
   car.index=1
   if(car.route.length===1){car.at=car.target;car.route=null;car.wait=.48}
  }
  if(!car.route)car.pos=map.stop(car.at)
 })
 if(!previous.length){
  addCar(sim,hub)
  for(let n=1;n<=depot.purchased;n++)addCar(sim,parking(n))
  produce(sim)
 }
 if(layout[7]&&sim.cars.length<2+depot.purchased)addCar(sim,7)
 return sim
}
// Empty vehicles can turn back at their exact position. Loaded vehicles
// retain their reservation and finish unloading before changing course.
function redirect(sim,cars){
 const turn=cars.filter(c=>c.task&&!c.loaded)
 if(!turn.length)return
 const map=roadNetwork(sim.layout,sim.cars,sim.depot.links)
 sim.map=map
 for(const [i,car] of sim.cars.entries()){
  const pos='vehicle'+i
  if(turn.includes(car)){
   if(map.stop(pos))car.at=pos
   car.task=null;car.route=null;car.wait=0
  }
  if(!car.route)car.pos=map.stop(car.at)
 }
}
function setRoutes(sim,car,jobs,fallback){
 const keys=new Set()
 const next=jobs.map(job=>{
  const key=routeKey(job)
  const task=sim.catalog.find(t=>routeKey(t)===key)
  if(!task||keys.has(key)||![1,2,3].includes(job.priority))throw Error(tr('Недоступный маршрут'))
  keys.add(key)
  return {...task,priority:job.priority}
 })
 car.jobs=next;car.fallback=!jobs.length||fallback;car.nextJob=0
 redirect(sim,[car])
 refreshRoads(sim)
}
function setUrgent(sim,item){
 if(item!==''&&!vitals.includes(item))return
 sim.depot.urgent=item
 if(item&&sim.layout[4]&&secondsLeft(sim.depot,item)<=refillAt&&
    !sim.cars.some(c=>c.task?.item===item&&c.task.to===4))redirect(sim,sim.cars)
}
// Smaller scores mean earlier delivery. A rover reserves one actual
// crate until pickup, and one slot at its destination until unloading.
function demand(sim,task,manual,threshold=refillAt){
 const {cars,depot}=sim,{from,to,item}=task
 const stock=stockOf(depot,from,item)
 if(!stock)return Infinity
 let reserved=0
 for(const c of cars){
  if(c.task?.item!==item)continue
  if(c.task.to===to)return Infinity
  if(c.task.from===from&&!c.loaded)reserved++
 }
 if(reserved>=stock)return Infinity
 if(to===4){
  const seconds=secondsLeft(depot,item)
  return seconds>threshold?Infinity:seconds+lifeRules[item].grace*.3
 }
 if(to===1||to===2){
  if(stockOf(depot,to,item)>=1)return Infinity
  const output=to===1?stockOf(depot,1,'water'):Math.min(stockOf(depot,2,'food'),stockOf(depot,2,'oxygen'))
  return output===0?2:output===1?17:36
 }
 if(!manual&&sim.occupied)return Infinity
 if(manual&&item!=='stone'&&item!=='parts'&&stockOf(depot,to,item)>=3)return Infinity
 return 90
}
function dispatch(sim,car,tasks,manual=false){
 const {depot}=sim
 let chosen=-1,best=Infinity
 for(let j=0;j<tasks.length;j++){
  const i=((manual?car.nextJob:depot.next)+j)%tasks.length,task=tasks[i]
  const score=demand(sim,task,manual)-(task.priority||0)*100
  if(score<best){best=score;chosen=i}
 }
 if(chosen<0)return
 car.task=tasks[chosen]
 if(manual)car.nextJob=(chosen+1)%tasks.length
 else depot.next=(chosen+1)%tasks.length
 driveTo(sim,car,car.task.from)
}
function urgentRoute(sim){
 const {depot,layout,catalog,cars}=sim
 const item=depot.urgent
 if(!item||!layout[4]||secondsLeft(depot,item)>refillAt)return
 // If the producer is empty, send the missing input first. Don't start
 // another leg while the requested crate is already on the way.
 function source(item,to){
  if(cars.some(c=>c.task?.item===item&&c.task.to===to))return
  const task=catalog.find(t=>t.to===to&&t.item===item&&Number.isFinite(demand(sim,t,true)))
  if(task)return task
  const producer=item==='water'?1:2
  if(item==='power'||!layout[producer])return
  const input=producer===1?'power':'water'
  if(!stockOf(depot,producer,input))return source(input,producer)
 }
 return source(item,4)
}
// Local game AI. For each shipment find its fastest available carrier,
// then compare deadlines at the dome. A long route may require pickup
// before the usual 18-second threshold. Re-evaluate reservations after each job.
function planDeliveries(sim,idle){
 const {map,depot,crew}=sim
 const travelTime=(from,to)=>tripTime(map,from,to,1)
 while(idle.length){
  const options=[]
  for(const task of sim.tasks){
   const {from,to,item}=task
   const demandScore=demand(sim,task,false,storageSeconds)
   if(!Number.isFinite(demandScore))continue
   const nearest=idle.reduce((a,b)=>travelTime(a.at,from)<=travelTime(b.at,from)?a:b)
   const eta=travelTime(nearest.at,from)+travelTime(from,to)+.96
   // The port and the factory can supply the same tank. Compare the
   // fastest arrival for each resource before scoring shortage risk.
   const option={task,nearest,eta,score:demandScore+eta*.1,stock:null}
   const idx=to===4?options.findIndex(o=>o.task.to===4&&o.task.item===item):-1
   if(idx<0)options.push(option)
   else if(eta<options[idx].eta)options[idx]=option
  }
  let choice=null
  for(const option of options){
   const {task:{to,item},eta}=option
   if(to===4&&crew){
    option.stock=secondsLeft(depot,item,crew)
    const margin=option.stock-eta
    if(secondsLeft(depot,item)>refillAt&&margin>12)continue
    option.score=margin+lifeRules[item].grace*.3
   }else if(to===4&&secondsLeft(depot,item)>refillAt)continue
   if(!choice||option.score<choice.score)choice=option
  }
  if(!choice)return
  const {nearest,task,eta,stock}=choice
  nearest.task=task
  driveTo(sim,nearest,task.from)
  idle.splice(idle.indexOf(nearest),1)
  depot.decisions++
  depot.lastDecision={car:sim.cars.indexOf(nearest)+1,item:task.item,to:task.to,eta,stock}
 }
}
function assignTrips(sim){
 const idle=sim.cars.filter(c=>!c.task)
 if(!idle.length)return
 const urgent=urgentRoute(sim)
 if(urgent){
  const distance=car=>dist2d(car.pos,sim.map.stop(urgent.from))
  const car=idle.reduce((a,b)=>distance(a)<=distance(b)?a:b)
  car.task=urgent
  driveTo(sim,car,urgent.from)
 }
 // Reserve explicit orders before the automatic fleet can take the cargo.
 for(const car of idle)if(!car.task&&car.jobs.length)dispatch(sim,car,car.jobs,true)
 const available=idle.filter(car=>!car.task&&car.fallback)
 if((sim.layout[6]||sim.depot.smart)&&sim.depot.ai&&!sim.depot.offline)planDeliveries(sim,available)
 else for(const car of available)dispatch(sim,car,sim.tasks)
}
function driveTo(sim,car,id){
 car.paved=sim.map.paved(car.at,id)
 car.route=sim.map.path(car.at,id);car.index=1
 car.legLength=lineLength(car.route)
 car.target=id
 if(car.route.length===1){car.wait=.42;car.route=null}
}
function updateConvoy(sim,dt,speed){
 const {depot}=sim
 if(!depot.grounded)advanceDrops(depot,dt*(depot.fastDrops?2:1))
 if(depot.air&&!depot.offline)advanceAir(sim,dt*(depot.relay?1.5:1))
 depot.elapsed+=dt
 if(depot.elapsed>=2){depot.elapsed-=2;produce(sim)}
 assignTrips(sim)
 for(const car of sim.cars){
  if(!car.task)continue
  if(car.wait>0){
   car.wait-=dt
   if(car.wait>0)continue
   const {from,to,item}=car.task
   if(!car.loaded){
    deposit(depot,from,item,-1);car.loaded=true
    driveTo(sim,car,to)
   }else{
    if(to===4)fillDome(depot,item,crateSeconds)
    else deposit(depot,to,item,1)
    depot.delivered++
    depot.byItem[item]=(depot.byItem[item]||0)+1
    car.loaded=false;car.task=null
   }
   continue
  }
  let remaining=roadSpeed(car.paved)*dt*speed
  while(remaining>0&&car.route){
   const p=car.route[car.index],d=dist2d(car.pos,p)
   const travel=Math.min(d,remaining)
   car.angle=Math.atan2(p[1]-car.pos[1],p[0]-car.pos[0])
   car.phase+=travel/.0065
   if(d<=remaining){
    car.pos=p;car.index++
    if(car.index===car.route.length){car.at=car.target;car.route=null;car.wait=.48}
   }else car.pos=car.pos.map((v,k)=>v+(p[k]-v)*travel/d)
   remaining-=travel
  }
 }
}

// Fixed substeps keep loading, transit, shortages and deaths independent
// of frame rate. Hidden tabs and manual pause submit no elapsed time.
function advanceBase(state,sim,seconds,speed,alertsVisible=true){
 sim.towns=state.cities?.towns
 sim.crew=state.crew
 sim.occupied=state.crew>0
 sim.remainder=(sim.remainder||0)+seconds
 while(sim.remainder>=.05-1e-9&&!over(state)){
  sim.remainder-=.05
  const boost=state.campaign?campaignStep(state,sim,.05):state.frontier?frontierStep(state,sim,.05,alertsVisible):1
  updateConvoy(sim,.05,speed*boost)
  consume(state,sim.depot,.05)
  if(state.cities)advanceCities(state,sim.depot,.05)
  if(state.campaign)campaignCheck(state,sim)
  state.life.elapsed+=.05
 }
}
