'use strict'
// The original dome still runs on rover deliveries. Each new district
// reserves housing, food/oxygen and water locally before settlers arrive.
const cityCycle=8,foundingCost=10
const cityBuildings=[4,2,1]
const newTown=(population,field)=>({population,levels:[1,1,1],received:field.received||0})
function startCities(state,depot){
 if(!won(state))return false
 const air=depot.air??=newAirNetwork(state.site)
 state.cities={cycle:0,waves:0,towns:{[state.site]:newTown(state.crew,air.fields[state.site])}}
 state.cash+=20
 return true
}
function foundCity(state,depot,id){
 const towns=state.cities?.towns,field=depot.air?.fields[id]
 if(!towns||!field||towns[id]||state.cash<foundingCost)return false
 state.cash-=foundingCost
 towns[id]=newTown(50,field)
 if(state.campaign?.tech[5]===3)towns[id].underground=true
 return true
}
const cityLimits=town=>town.levels.map((level,i)=>[200,300,350][i]*2**(level-1)*(i===0&&town.underground?2:1))
const cityCost=(town,i)=>Math.ceil([4,5,4][i]*2.1**(town.levels[i]-1))
function upgradeCity(state,id,i){
 const town=state.cities?.towns[id]
 if(!town||!Number.isInteger(i)||!cityBuildings[i])return false
 const cost=cityCost(town,i)
 if(state.cash<cost)return false
 state.cash-=cost
 town.levels[i]++
 return true
}
const marsPopulation=state=>Object.values(state.cities.towns).reduce((n,t)=>n+t.population,0)
const cityRevenue=state=>Object.values(state.cities.towns).reduce((n,t)=>n+1+Math.floor(t.population/250),0)
function cityWave(state,depot,id){
 const town=state.cities.towns[id],limits=cityLimits(town)
 const capacity=Math.min(...limits),bottleneck=limits.indexOf(capacity)
 const shortage=Number(id)===state.site&&Object.values(state.life.empty).some(t=>t>0)
 const bonus=(depot.air.fields[id].received||0)>town.received
 const seats=(state.campaign?.tech[0]===3?100:50)*2**(Math.min(...town.levels)-1)
 const extra=state.campaign?.buzz?.effect==='settlers'?25:0
 const arrivals=shortage?0:Math.min(capacity-town.population,seats*(bonus?2:1)+extra)
 return {capacity,bottleneck,shortage,arrivals,bonus}
}
function advanceCities(state,depot,dt){
 const cities=state.cities
 cities.cycle+=dt
 if(cities.cycle<cityCycle-1e-8)return
 cities.cycle=0
 if(++cities.waves%8===0)state.day++
 state.cash+=cityRevenue(state)
 for(const [id,town] of Object.entries(cities.towns)){
  const {arrivals}=cityWave(state,depot,id)
  town.population+=arrivals
  if(arrivals)town.received=depot.air.fields[id].received||0
 }
}
