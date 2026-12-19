// Simulation time is an integer count of twentieths of a second.
// Visual navigation and keyboard focus never advance the economy.
const sites=[
 {name:'Saturn',pos:[-.54,.16,.01],desc:'Your hidden shipyard at Enceladus.'},
 {name:'Nacre 08',pos:[-.33,-.63,.023],cost:24,heat:16,time:6,desc:'Recover 12 credits from an abandoned probe.'},
 {name:'Velum 53',pos:[.41,-.43,.016],cost:32,heat:13,time:9,desc:'Dust hides your trail. Lose 15% exposure.'},
 {name:'Oris 17',pos:[.68,.42,.01],cost:28,heat:9,time:7,desc:'Ice mining earns 0.6 more credits per second.'},
 {name:'Calx 46',pos:[-.04,.78,.03],cost:36,heat:6,time:10,desc:'A relay shields every later flight from scans.'}
]
function commandState(){
 return {ticks:0,time:0,fraction:0,clock:0,speed:1,playing:false,credits:64,baseRate:1.2,heat:12,upgraded:false,
   scans:0,scrubs:2,flight:null,routes:[],settled:[],quiet:false,pick:0,local:false,zoom:1,yaw:0,focus:'',hover:'',
   zoomIn:0,help:false,sound:false,say:()=>{},msg:'',until:0,end:'',complete:false,linked:false}
}
const cashRate=G=>(G.upgraded?2.4:G.baseRate)+(G.settled.includes(3)?.6:0)
const heatRate=G=>G.upgraded?1.18:.66
const nextScan=G=>(300-G.ticks%300)/20
// A preview assumes the next ark launches as soon as both money and berth
// are available. Include the benefit of a haven already on its way.
function launchDelay(G,cost){
 const transit=G.flight?G.flight.arrive-G.ticks:0
 const arrival=G.flight?.i
 const funds=G.credits+transit*cashRate(G)/20+(arrival===1?12:0)
 const rate=cashRate(G)+(arrival===3?.6:0)
 return transit+Math.max(0,Math.ceil((cost-funds)*20/rate-1e-7))
}
function flightPlan(G,i=G.pick){
 const s=sites[i]
 if(!i||G.settled.includes(i))return null
 if(G.flight?.i===i)return {...G.flight,delay:0}
 const cost=s.cost+(G.quiet?6:0),duration=s.time+(G.quiet?3:0),heat=G.quiet?2:s.heat
 const wait=launchDelay(G,cost),untilScan=300-(G.ticks+wait)%300
 const exposed=!G.quiet&&!G.settled.includes(4)&&G.flight?.i!==4&&untilScan<duration*20
 return {i,cost,heat,duration,exposed,quiet:G.quiet,delay:wait/20}
}
function report(G,msg,sound='pick',seconds=2.6){
 G.msg=msg;G.until=G.clock+seconds;G.say(sound)
}
function resolve(G,end){
 G.end=end;G.playing=false;G.local=false;G.zoom=1;G.yaw=0;G.focus='';G.msg=''
 G.say(end==='safe'?'move':'loss')
}
function found(G){
 const i=G.flight.i
 G.routes.push({...G.flight});G.settled.push(i);G.flight=null
 if(i===1)G.credits+=12
 if(i===2)G.heat=Math.max(0,G.heat-15)
 report(G,sites[i].name+' online. '+['','12 credits recovered.','Exposure fell 15%.','Ice mining active.','Future scans blocked.'][i],'found')
 if(G.settled.length===3)resolve(G,'safe')
}
function advanceTime(G,dt){
 if(G.help)return
 G.clock+=dt
 G.zoomIn=Math.max(0,Math.min(1,G.zoomIn+(G.local?1:-1)*dt/1.34))
 if(!G.playing||G.end)return
 G.fraction+=dt*20*G.speed
 while(G.fraction>=1-1e-8&&!G.end){
  G.fraction-=1;G.time=++G.ticks/20
  // One tick earns whole hundredths of a credit and thousandths of
  // exposure. Keep 50, 75 and 100 exact at the dock and scan boundaries.
  G.credits=Math.round(G.credits*100+cashRate(G)*5)/100
  G.heat=Math.round(G.heat*1000+heatRate(G)*50)/1000
  if(G.heat>=100){G.heat=100;resolve(G,'found');break}
  if(G.flight&&G.flight.arrive<=G.ticks)found(G)
  if(!G.end&&G.ticks%300===0){
   if(G.flight&&!G.flight.quiet&&!G.settled.includes(4)){
    G.heat=Math.min(100,G.heat+22);G.scans++
    report(G,'Ark detected. Exposure rose 22%.','enemy')
    if(G.heat===100)resolve(G,'found')
   }else if(G.flight)report(G,'The scan passed without a trace.','cloak',1.9)
  }
 }
}
function command(G,key){
 if(!key)return
 G.focus='';G.hover=''
 if(key==='help'&&!G.end){G.help=!G.help;return}
 if(G.help)return
 if(key==='sound'){G.sound=!G.sound;G.say('switch');return}
 if(key==='again'){
   Object.assign(G,commandState(),{say:G.say,sound:G.sound,linked:G.linked})
   return
 }
 if(G.end)return
 const error=s=>report(G,s,'miss')
 const afford=cost=>{
   if(G.credits<cost){
     const gap=Math.ceil(cost-G.credits)
     const hint=G.flight?'':!G.playing?' Resume to earn.':' Ready in '+Math.ceil(launchDelay(G,cost)/20)+'s.'
     error('Need '+gap+' more '+(gap===1?'credit.':'credits.')+hint)
     return false
   }
   G.credits=Math.round((G.credits-cost)*100)/100;return true
 }
 const addHeat=n=>{G.heat=Math.min(100,G.heat+n);if(G.heat===100)resolve(G,'found')}
 if(key==='time'){G.playing=!G.playing;G.say('pick');return}
 if(key==='speed'){G.speed=G.speed===1?2:G.speed===2?4:1;G.say('pick');return}
 if(key==='home'){G.pick=0;G.local=true;G.say('move');G.until=0;return}
 if(key==='map'){G.zoom=1;G.yaw=0;G.local=false;G.until=0;G.say('move');return}
 if(key.startsWith('site:')){
  const id=Number(key.slice(5));if(!sites[id])return
  if(!id){command(G,'home');return}
  G.pick=id;G.until=0;G.say('pick');return
 }
 if(key==='yard'&&!G.upgraded){
  if(!afford(22))return
  G.upgraded=true;report(G,'Two Outriders assigned. Exposure rises faster.','repair',3)
  addHeat(13);return
 }
 if(key==='mask'){
  if(!G.scrubs)return error('Both decoys spent.')
  if(G.heat===0)return error('Already hidden. Keep your decoy.')
  if(!afford(15))return
  G.scrubs--;G.heat=Math.max(0,G.heat-18);report(G,'Decoy released. Exposure fell.','cloak');return
 }
 if(key==='quiet'){G.quiet=!G.quiet;report(G,G.quiet?'Two quiet arrivals hide the Freighter for 6s.':'Direct flight. Watch the scan timer.');return}
 if(key==='send'){
  const plan=flightPlan(G)
  if(G.flight)return error('Wait for the ark to arrive.')
  if(!plan||!afford(plan.cost))return
  G.flight={...plan,start:G.ticks,arrive:G.ticks+plan.duration*20}
  if(G.playing){G.until=0;G.say('engage')}else report(G,'Ark ready. Resume to fly.','engage')
  addHeat(plan.heat)
 }
}
