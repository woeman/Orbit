// A rival receives only a sector, its own match number and public scan data.
// No access to the convoy, purchases, sonar results or player orders.
function buildRival(sector,round,alerts=0,watch=false,previous=""){
 let state=(Math.imul(sector,1013904223)^Math.imul(round+17,374761393))>>>0
 const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
 const choose=a=>a[Math.floor(rand()*a.length)]
 const budget=11+Math.min(2,Math.max(0,alerts))
 const hunger=rand(), altitude=rand(), north=rand()<.5
 const catalogue={Tick:4,Remora:5}
 const modules=[
   {name:'Deep pulse',cost:2,effect:'Stronger Listener pulses'},
   {name:'Afterburn',cost:2,effect:'Faster pursuit'},
   {name:'Barbs',cost:3,effect:'Stronger drains'},
   {name:'Long shot',cost:3,effect:'Longer Tick range'},
   {name:'Stock',cost:0,effect:'Standard weapons'}]
 // Score all legal fleets. A pair of matching hunters can concentrate fire,
 // but forfeits the other type's coverage and some module choices.
 let best=null
 for(const pair of [['Tick','Tick'],['Remora','Tick'],['Remora','Remora']]){
   const drains=pair.filter(t=>t==='Remora').length
   const hulls=pair.map(t=>catalogue[t])
   for(let j=0;j<modules.length;j++){
     let mod=modules[j],cost=hulls[0]+hulls[1]+mod.cost
     if(cost>budget||j===2&&!drains||j===3&&drains===2)continue
     const fit=[.62,.5+drains*.14,drains*.54,(2-drains)*.56,0][j]
     // The last fight is public. A witnessed wrap earns a screening Tick.
     // Avoid the same hunter mix on successive legs unless it is the only screen.
     const label=drains===2?'Riptide':drains===1?'Pincer':'Crossfire'
     if(watch&&drains===2)continue
     const score=(label===previous?-5:0)+1.8-Math.abs(drains-2.55*hunger+.275)*1.36+fit+rand()*.75+.085*cost
     if(!best||score>best.score)best={pair,mod,hulls,score,cost}
   }
 }
 const {pair,hulls,mod,cost}=best
 const role=pair[0]===pair[1]?(pair[0]==='Tick'?'Crossfire':'Riptide'):'Pincer'
 const tactic={Crossfire:'Both Ticks hunt your Interceptor.',Riptide:'Two Remoras hunt your Freighter.',Pincer:'One hunter for cargo, one for guns.'}[role]
 // Bid for unoccupied cells in sequence, transmitter first. The bot favours
 // a high retreat on one flank and a balanced spread on its approach.
 const slots=[]
 const distance=(a,b)=>Math.hypot(...a.map((u,i)=>u-b[i]))
 function deploy(type,index){
   let target=null,bid=-Infinity
   const sign=(north?1:-1)*(index===1?-1:1)
   const guard=type==='Tick'&&index===1
   const column=guard&&watch?135:guard?slots[2][0]-14:type==='Listener'?75+48*altitude:type==='Tick'?30:48
   const level=guard?slots[2][2]:type==='Listener'?1+2*altitude:type==='Remora'?.7:2
   for(let lon=15;lon<=135;lon+=30)for(let lat=-45;lat<=45;lat+=30)for(let l=0;l<4;l++){
     if(type==='Listener'&&lon<75||type!=='Listener'&&!guard&&lon>75)continue
     const pos=orbital(lon,lat,l)
     if(slots.some(c=>distance(orbital(...c),pos)<1.8))continue
     const value=rand()*(watch&&guard?.3:2.1)-Math.abs(lon-column)/42-Math.abs(lat-(guard?slots[2][1]:sign*24))/55-Math.abs(l-level)*.48
     if(value>bid){bid=value;target=[lon,lat,l]}
   }
   slots[index]=Object.freeze(target)
 }
 deploy('Listener',2);deploy(pair[0],0);deploy(pair[1],1)
 // A false echo can share a column but never a cell. It never mimics the
 // transmitter, ensuring an observant player can always mark the objective.
 const ghosts=[]
 for(let j=0;j<3;j++){
   const spare=[]
   for(let lon=15;lon<=135;lon+=30)for(let lat=-45;lat<=45;lat+=30)for(let l=0;l<4;l++){
     if(![...slots,...ghosts].some(a=>a[0]===lon&&a[1]===lat&&a[2]===l))spare.push([lon,lat,l])
   }
   ghosts.push(Object.freeze(choose(spare)))
 }
 return Object.freeze({round,role,watch,tactic,pair:Object.freeze(pair),hulls:Object.freeze(hulls),
   mod:Object.freeze(mod),cost,budget,slots:Object.freeze(slots),ghosts:Object.freeze(ghosts)})
}
function rivalKit(map,seed){
 const last=map.log?.at(-1)
 return buildRival(seed,(map.round??1)+17*(map.log?.length||0),map.scans+(map.log?.length||0),!!last?.flank,last?.name)
}
function unitName(G,i){return G.fleet[i]?.name||shipNames[i]}
function unitJob(G,i){return G.fleet[i]?.job||jobs[i]}
