// The complete journey shares a single player and timeline. Inputs run through
// this dispatcher in the game, the film renderer and the test harness.
const refitPrice=20
const sectorOf=[0,14,17,9,24]
const scanWindow=heat=>heat<50?23:heat<75?20:17
const quietArrivals=map=>map.routes.filter(r=>r.quiet).length
function voyageKit(map,refit='none'){
 const balance=Math.floor(map.credits+1e-6)
 if(!['plate','relay'].includes(refit)||balance<refitPrice)refit='none'
 const last=map.settled.at(-1)
 const seed=sectorOf[last]
 return Object.freeze({seed,destination:sites[last].name,rival:map.rival??rivalKit(map,seed),practice:!!map.practice,
    wings:map.upgraded,veil:quietArrivals(map)>=2,deadline:scanWindow(map.heat),
    refit,reserve:balance-(refit==='none'?0:refitPrice)})
}
function campaign(round=1){
 const map=commandState()
 map.round=round
 return {map,duels:0,mode:'map',dock:null,flight:null,clock:0,sound:false,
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
   map.rival=rivalKit(map,sectorOf[map.settled.at(-1)])
   M.dock={clock:0,refit:'none',hover:'',focus:'',yaw:0,pitch:0,zoom:1,
    look:'rival',kit:voyageKit(map),lastLook:0,note:'',until:0}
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
  if(key==='duel'&&!map.help&&!map.end&&!map.playing&&!map.ticks&&!map.flight){duel(M);return}
  if(key==='again'&&map.end){
   const saved={sound:M.sound,say:M.say,clock:M.clock,reduced:M.reduced}
   Object.assign(M,campaign(map.round+1),saved);enterView(M,'map');return
  }
  command(map,key)
  return
 }
 if(M.mode==='dock'){
  const d=M.dock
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
  const last=G.battle.frames.at(-1)
  M.summary={...G.kit,hull:Math.ceil(last[0].hp),shield:last[0].shield,
     time:G.battle.duration,saved:G.kit.deadline-G.battle.duration}
  map.complete=M.summary.hull;map.outcome=M.summary
  map.credits=G.kit.reserve;map.local=false;map.zoomIn=0;map.yaw=0;map.zoom=.92
  enterView(M,'map');M.say('found');return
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
