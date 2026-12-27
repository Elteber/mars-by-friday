'use strict'
// The flight network lives with the depot, so rebuilding roads, moving a
// building or landing an Earth rocket cannot replace a shipment in transit.
const outpostCapacity=3,productionPeriod=14
function newAirfield(product){
 return {product,stock:{},cycle:0,route:null,craft:null,sent:0}
}
function newAirNetwork(homeId){
 return {home:homeId,fields:{[homeId]:newAirfield(null)},landing:null,received:0}
}
function airTime(from,to){
 const distance=Math.acos(Math.max(-1,Math.min(1,dot(sites[from].b.z,sites[to].b.z))))
 return 5+Math.round(distance*4)
}
function deployField(air,id){
 if(air.landing||air.fields[id]||!sites[id])return false
 const duration=airTime(air.home,id)
 air.landing={from:air.home,to:id,duration,left:duration}
 return true
}
function linkFields(air,from,to,item){
 const field=air.fields[from]
 if(!field||!air.fields[to]||from===to||!vitals.includes(item))return false
 field.route={to,item}
 return true
}
function airStock(depot,id,item){
 const air=depot.air
 return id===air.home?stockOf(depot,port,item):air.fields[id].stock[item]||0
}
function inbound(air,to,item){
 let count=0
 for(const field of Object.values(air.fields)){
  if(field.craft?.to===to&&field.craft.item===item)count++
 }
 return count
}
function airWait(sim,from){
 const {depot,cars}=sim,air=depot.air
 const {to,item}=air.fields[from].route
 let ready=airStock(depot,from,item)
 if(from===air.home){
  for(const car of cars)if(!car.loaded&&car.task?.from===port&&car.task.item===item)ready--
 }
 if(ready<=0)return tr('Ждём груз на складе')
 const {drops}=depot
 const descending=to===air.home&&drops.remaining>0&&drops.queue[0]===item
 const used=airStock(depot,to,item)+inbound(air,to,item)+Number(descending)
 if(used>=(to===air.home?portCapacity:outpostCapacity))return tr('Ждём место у получателя')
 return ''
}
function moveAirStock(depot,id,item,n){
 const air=depot.air
 if(id===air.home)deposit(depot,port,item,n)
 else air.fields[id].stock[item]=airStock(depot,id,item)+n
}
function advanceAir(sim,dt){
 const {depot}=sim,air=depot.air
 const landing=air.landing
 if(landing&&(landing.left-=dt)<=1e-8){
  const product=sites[landing.to].product
  const field=air.fields[landing.to]=newAirfield(product)
  field.stock[product]=1
  linkFields(air,landing.to,air.home,product)
  air.landing=null
 }
 for(const [key,field] of Object.entries(air.fields)){
  const id=Number(key),{product,craft}=field
  if(product){
   field.cycle+=dt
   if(field.cycle>=productionPeriod-1e-8){
    field.cycle=0
    // Leave space for any incoming shuttle that has already taken off.
    if(airStock(depot,id,product)+inbound(air,id,product)<outpostCapacity)moveAirStock(depot,id,product,1)
   }
  }
  if(craft&&(craft.left-=dt)<=1e-8){
   moveAirStock(depot,craft.to,craft.item,1)
   if(craft.to===air.home)air.received++
   const receiver=air.fields[craft.to]
   receiver.received=(receiver.received||0)+1
   if(sim.towns?.[id]&&sim.towns[craft.to])air.cityTrips=(air.cityTrips||0)+1
   field.sent++
   field.craft=null
  }
  if(field.craft||!field.route||airWait(sim,id))continue
  const {item,to}=field.route,duration=airTime(id,to)
  moveAirStock(depot,id,item,-1)
  field.craft={from:id,to,item,left:duration,duration}
 }
}
