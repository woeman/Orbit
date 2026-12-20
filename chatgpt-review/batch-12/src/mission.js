// A successful opening unlocks three legs. Visit the havens in reverse order.
// Quick Run supplies a fixed opening. Quick Duel keeps its isolated one-battle rules.
const refitPrice=20
const sectorOf=[0,14,17,9,24]
const moons=['Enceladus','Titan','Dione']
const scanWindow=heat=>heat<50?23:heat<75?20:17
const quietArrivals=map=>map.routes.filter(r=>r.quiet).length
function itinerary(map){
 const log=map.log||[],leg=map.practice?1:log.length+1
 const port=map.settled.at(-leg),seed=sectorOf[port],last=log.at(-1)
 return {leg,seed,port,moon:moons[leg-1],last}
}
function voyageKit(map,refit='none',assignment='guard',patch=false){
 const balance=Math.floor(map.credits+1e-6)
 const {leg,seed,port,moon,last}=itinerary(map)
 if(last)refit=map.refit
 else if(!['plate','relay'].includes(refit)||balance<refitPrice)refit='none'
 const repair=!!(last&&patch&&balance>=10&&last.hull<100)
 const hull=last?Math.min(100,last.hull+(repair?25:0)):100
 const kestrel=last?assignment:null
 const shield=(refit==='plate'?30:0)+(kestrel==='guard'?40:0)
 const reserve=balance-(last?(repair?10:0):refit==='none'?0:refitPrice)
 return Object.freeze({seed,leg,moon,hull,shield,kestrel,repair,destination:sites[port].name,
    rival:map.rival??rivalKit(map,seed),practice:!!map.practice,wingRun:!!map.wingRun,
    wings:map.upgraded,veil:quietArrivals(map)>=2,deadline:scanWindow(map.heat)-(leg-1),
    refit,reserve})
}
function quickRun(M){
 if(M.map.resume?.wingRun)M.runs=Math.max(M.map.resume.round,M.runs)
 const map=M.map=commandState()
 map.round=++M.runs
 map.wingRun=true;map.heat=55;map.credits=30;map.settled=[1,2,3]
 map.routes=map.settled.map(i=>({i,quiet:false}));map.end='safe'
 M.dock=null;M.summary=null;fitting(M)
}
function acceptLeg(M){
 const map=M.map,G=M.flight,k=G.kit,frames=G.battle.frames,last=frames.at(-1)
 const bounty=5+5*last.slice(5,7).filter(o=>o.hp<=0).length
 const origin=G.initial[3].p
 const flank=Math.abs(Math.atan2(origin[0],origin[2]))>2.09
 const result={leg:k.leg,moon:k.moon,hull:Math.ceil(last[0].hp),shield:last[0].shield,
   name:k.rival.role,spent:k.repair?10:0,bounty,flank,assignment:k.kestrel,time:G.battle.duration,
   saved:k.deadline-G.battle.duration}
 map.refit=k.refit;map.credits=k.reserve+(k.leg<3?bounty:0)
 map.log=[...(map.log||[]),result]
 M.dock=null;M.flight=null
 if(k.leg<3){fitting(M);M.say('found');return}
 M.summary={...k,...result}
 map.complete=result.hull;map.outcome=M.summary
 map.local=false;map.zoomIn=0;map.yaw=0;map.zoom=.92
 enterView(M,'map');M.say('found')
}
// A bounded dock snapshot excludes the current battle, timers, input and graphics.
// Restoring it rebuilds the rival deterministically from the last completed leg.
function saveRun(M){
 const g=M.map
 if(g.practice||g.complete||g.end!=='safe'||!M.dock)return null
 const {round,heat,scans,credits,upgraded,settled,log,refit,wingRun}=g
 return {version:1,round,heat,scans,credits,upgraded,settled,log:log||[],refit,
  wingRun:!!wingRun,quiet:g.routes.map(r=>r.quiet),mode:M.dock.refit,assignment:M.dock.assignment,patch:M.dock.patch}
}
function validRun(x){
 const inRange=(v,lo,hi)=>Number.isFinite(v)&&lo<=v&&v<=hi
 return !!(x&&x.version===1&&Number.isInteger(x.round)&&inRange(x.round,1,1e6)&&
   inRange(x.heat,0,100)&&Number.isInteger(x.scans)&&inRange(x.scans,0,3)&&inRange(x.credits,0,5000)&&
   typeof x.upgraded==='boolean'&&typeof x.wingRun==='boolean'&&
   Array.isArray(x.quiet)&&x.quiet.length===3&&x.quiet.every(b=>typeof b==='boolean')&&
   Array.isArray(x.settled)&&new Set(x.settled).size===3&&x.settled.length===3&&x.settled.every(i=>[1,2,3,4].includes(i))&&
   Array.isArray(x.log)&&x.log.length<=2&&x.log.every((v,i)=>v&&v.leg===i+1&&inRange(v.hull,1,100)&&inRange(v.time,.1,23)&&[5,10,15].includes(v.bounty)&&typeof v.flank==='boolean')&&
   (!x.log.length||['none','plate','relay'].includes(x.refit))&&['none','plate','relay'].includes(x.mode)&&
   ['guard','strike'].includes(x.assignment)&&typeof x.patch==='boolean')
}
function resumeRun(M,x){
 if(!validRun(x))return
 const g=M.map=commandState()
 const {round,heat,scans,credits,upgraded,settled,log,refit,wingRun}=x
 if(wingRun)M.runs=Math.max(round,M.runs)
 Object.assign(g,{round,heat,scans,credits,upgraded,settled,log,refit,wingRun,end:'safe',routes:settled.map((i,j)=>({i,quiet:x.quiet[j]}))})
 M.dock=null;fitting(M)
 const d=M.dock
 Object.assign(d,{refit:x.mode,assignment:x.assignment,patch:x.patch,kit:voyageKit(g,x.mode,x.assignment,x.patch)})
}
function campaign(round=1){
 const map=commandState()
 map.round=round
 return {map,runs:0,duels:0,mode:'map',dock:null,flight:null,clock:0,sound:false,
  say:()=>{},transition:null,summary:null,reduced:false}
}
function current(M){
 return M.mode==='field'?M.flight:M.mode==='dock'?M.dock:M.map
}
function enterView(M,mode){
 M.mode=mode;M.transition={start:M.clock,mode}
 const u=current(M)
 u.hover='';u.focus='';u.sound=M.sound;u.audio=M.say;u.say=M.say
}
function fitting(M){
 const map=M.map
 if(!M.dock){
   const {seed,last}=itinerary(map)
   map.rival=rivalKit(map,seed)
   M.dock={clock:0,refit:'none',hover:'',focus:'',yaw:0,pitch:0,zoom:1,
    look:last?'kestrel':'rival',assignment:'guard',patch:false,kit:voyageKit(map),lastLook:0,note:'',until:0}
 }
 M.flight=null
 enterView(M,'dock')
}
// A practice duel has its own economy. Leaving it restores the paused opening.
function duel(M){
 if(!M.savedMap)M.savedMap=M.map
 const map=M.map=commandState()
 map.round=++M.duels
 map.practice=true;map.heat=55;map.credits=20
 map.settled=[4,1,3,2].slice((map.round-1)%4,(map.round-1)%4+1)
 M.dock=null;fitting(M)
}
function leaveDuel(M){
 M.map=M.savedMap;M.savedMap=null;M.dock=null;M.flight=null
 enterView(M,'map')
}
function commandVoyage(M,key){
 if(!key)return
 const u=current(M),map=M.map
 u.focus='';u.hover=''
 if((key==='sound'||key==='audio')&&!u.help){
  M.sound=!M.sound;u.sound=M.sound;M.say('switch');return
 }
 if(M.mode==='map'){
  if(!map.help&&!map.end&&!map.playing&&!map.ticks&&!map.flight){
   if(key==='run'){quickRun(M);return}
   if(key==='resume'){resumeRun(M,map.resume);return}
  }
  if(key==='duel'&&!map.help&&!map.end&&!map.playing&&!map.ticks&&!map.flight){duel(M);return}
  if(key==='again'&&map.end){
   const saved={runs:M.runs,duels:M.duels,sound:M.sound,say:M.say,clock:M.clock,reduced:M.reduced}
   Object.assign(M,campaign(map.round+1),saved);enterView(M,'map');return
  }
  command(map,key)
  return
 }
 if(M.mode==='dock'){
  const d=M.dock
  if(key==='leave'&&!map.practice){
    const resume=saveRun(M)
    M.map=commandState();M.map.round=map.round;M.map.resume=resume
    M.dock=null;M.flight=null;enterView(M,'map');return
  }
  if(d.kit.kestrel){
    if(key==='patch'||key==='guard'||key==='strike'||key==='inspect'){
      if(key==='patch'){
        if(map.credits<10||map.log.at(-1).hull>=100)return
        d.patch=!d.patch
      }else if(key!=='inspect')d.assignment=key
      d.kit=voyageKit(map,d.refit,d.assignment,d.patch)
      if(d.look!=='kestrel'){d.look='kestrel';d.lastLook=d.clock;d.yaw=0;d.pitch=0;d.zoom=1}
      M.say('pick');return
    }
    if(['plate','relay','none'].includes(key))return
  }
  if(key==='back'&&map.practice){leaveDuel(M);return}
  if(key==='next'&&map.practice){duel(M);M.say('enemy');return}
  if(key==='rival'){
   d.look='rival';d.lastLook=d.clock;d.until=0;d.zoom=1;d.yaw=0;d.pitch=0
   M.say('enemy');return
  }
  if(key==='fly'){
   const kit=d.kit
   M.flight=sortie(kit.seed,kit);M.flight.linked=true
   enterView(M,'field');M.say('move');return
  }
  if(key==='reset'){d.zoom=1;d.pitch=0;d.yaw=0;return}
  if(key==='inspect'||['none','plate','relay'].includes(key)){
   if(key!=='inspect'&&key!=='none'&&map.credits+1e-6<refitPrice){
    d.note='Refit unavailable. Save 20 credits on your next run.'
    d.until=d.clock+2.8;M.say('miss');return
   }
   if(key!=='inspect'){d.refit=key;d.kit=voyageKit(map,key)}
   d.look=key==='plate'?'cargo':key==='relay'?'dish':d.kit.wings?'wings':'escort'
   d.lastLook=d.clock;d.until=0;d.zoom=1;d.yaw=0;d.pitch=0;M.say('pick')
  }
  return
 }
 const G=M.flight
 if(key==='next'&&map.practice&&G.phase==='result'){duel(M);return}
 if(key==='back'&&map.practice&&G.phase==='result'){leaveDuel(M);return}
 if(key==='dock'&&!G.help&&!G.playing){
  fitting(M);M.say('switchview');return
 }
 if(key==='return'&&!map.practice&&G.phase==='result'&&G.battle.win){
  acceptLeg(M);return
 }
 order(G,key)
}
function advanceVoyage(M,dt){
 M.clock+=dt
 if(M.mode==='map'){
  advanceTime(M.map,dt)
  if(M.map.end==='safe'&&!M.map.complete)fitting(M)
 }else if(M.mode==='dock')M.dock.clock+=dt
 else advance(M.flight,dt)
}
function overlayArrival(ctx,M,S){
 if(!M.transition||M.reduced)return
 const q=(M.clock-M.transition.start)/.56
 if(q<0||q>=1)return
 ctx.save();ctx.scale(S.K,S.K)
 const x=S.W/2,y=S.H/2,r=hypot(x,y)*ease(-.1,1,q)
 ctx.fillStyle='#010814'
 ctx.beginPath();ctx.rect(0,0,S.W,S.H);ctx.arc(x,y,r,0,tau,true);ctx.fill('evenodd')
 ctx.strokeStyle='rgba(143,225,239,'+(.69*(1-q))+')'
 ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.lineWidth=2.4;ctx.stroke();ctx.restore()
}
function drawVoyage(ctx,w,h,M,chart,atlas,draw3D){
 let S
 ctx.clearRect(0,0,w,h)
 if(M.mode==='map')S=chart(ctx,w,h,M.map)
 else if(M.mode==='dock'){
  S=dockScene(M,w,h);draw3D(S);inspection(ctx,M,S,atlas)
 }else{
  S=scene(M.flight,w,h);draw3D(S);overlay(ctx,S,M.flight,atlas)
 }
 overlayArrival(ctx,M,S)
 return S
}
