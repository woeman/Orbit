// One encounter, shared by the standalone player and the frame exporter.
const shipNames=['Freighter','Tanker','Relay','Interceptor','Swarm','Remora','Tick','Listener']
const jobs=['Keep alive','Repairs nearby ships','Boosts nearby fire','Hunts marked targets','Hunts the Remora','Drains the Freighter','Distracts your escort','Calls the hive']
const mid=[0,1,6,5,3,4,7,8], levels=['Sub','Ecliptic','High','Far']
const homeShips=[[-5.5,1,1.1],[-3.3,2,-3.3],[-5.5,0,-1.1],[-3.3,2,1.1],[-1.1,1,3.3]]
const heightAt=n=>(n-1.5)*2.2
const cellPosition=c=>[c.x,heightAt(c.l),c.z]
const nearest=(cells,x,z)=>cells.reduce((a,b)=>hypot(a.x-x,a.z-z)<hypot(b.x-x,b.z-z)?a:b)
function lattice(hex){
 let cells=[]
 for(let l=0;l<4;l++){
  let rows=hex?[5,6,7,6,5]:[6,6,6,6]
  rows.forEach((n,row)=>{
   for(let col=0;col<n;col++){
    let x=(col-(n-1)/2)*(hex?1.23*Math.sqrt(3):2.2),z=(row-(rows.length-1)/2)*(hex?1.845:2.2)
    cells.push({l,x,z,hex,row,col,kind:x<-.1?'home':x>.1?'away':'neutral',key:levels[l][0]+(col+1)+String.fromCharCode(row+65)})
   }
  })
 }
 return cells
}
function sortie(hex=false,seed=7){
 let cells=lattice(hex),occupied=[],rnd=seed*21479+1,random=()=>((rnd=(1664525*rnd+1013904223)>>>0)/4294967296)
 let slots=homeShips.concat([[3.3,1,3.3],[1.1,2,-1.1],[5.5,3,-1.1],[3.3,0,-1.1],[5.5,2,3.3],[1.1,3,1.1]])
 if(seed!==7){
   const pick=a=>a[Math.floor(random()*a.length)]
   slots=slots.slice(0,5).concat([[pick([1.1,3.3,5.5]),pick([0,1,2]),pick([-3.3,1.1,3.3])],[1.1,pick([1,2,3]),-1.1],[5.5,pick([0,1,2,3]),pick([-3.3,-1.1,3.3])],[3.3,0,1.1],[3.3,3,-3.3],[1.1,1,3.3]])
 }
 let fleet=slots.map(([x,l,z],id)=>{
   let c=nearest(cells.filter(c=>c.l===l&&c.kind===(id<5?'home':'away')&&!occupied.includes(c)),x,z)
   occupied.push(c)
   return {id,c,m:mid[id],seen:id<5,signal:[2,1,3,1,2,1][id-5]}
 })
 return {cells,fleet,seed,hex,phase:'field',orders:[],initial:null,review:false,pick:3,deck:2,cloak:-1,pings:2,battle:null,time:0,clock:0,
  yaw:-.21,pitch:.416,zoom:1,slice:false,scan:null,move:null,hover:'',focus:'',toast:'',toastEnd:0,
  playing:false,speed:1,help:false,sound:false,cam:'orbit',audio:()=>{},cursor:null,film:false}
}
function restore(G,newMap,seed){
 let fresh=sortie(newMap,seed)
 Object.assign(G,fresh,{audio:G.audio,clock:G.clock,sound:G.sound,film:G.film})
}
function note(G,msg,length=2.8){G.toast=msg;G.toastEnd=G.clock+length}
function patrol(G){
 G.initial=G.fleet.slice(0,8).map(a=>({id:a.id,m:a.m,p:cellPosition(a.c),cloak:a.id===G.cloak,seen:a.seen}))
 G.battle=simulate(G.initial,G.seed,G.orders)
 G.move=null;G.audio('engage')
}
function instruction(G,x){
 if(!G.battle)return
 // Preserve every earlier state. Only the first unplayed fixed update receives this order.
 G.orders.push({...x,step:Math.floor(G.time*10)+1})
 G.battle=simulate(G.initial,G.seed,G.orders)
}
function resetCam(G){G.cam='orbit';G.yaw=-.21;G.pitch=.416;G.zoom=1;G.slice=false}
function advance(G,dt){
 if(G.help)return
 G.clock+=dt
 if(G.battle&&G.phase==='field'&&G.playing){
  let before=G.time;G.time=min(G.battle.duration+1.24,G.time+dt*G.speed)
  for(let e of G.battle.events)if(e.t>before&&e.t<=G.time){
    let key=e.type==='shot'?e.from>=5?'enemy':'shot':e.type
    if(['enemy','shot','death','repair'].includes(key))G.audio(key,e.from<5?-.27:.27)
  }
  if(G.time>=G.battle.duration+1.24){G.phase='result';G.playing=false;G.audio(G.battle.win?'win':'loss')}
 }
}
function order(G,key){
 if(!key)return
 if(key==='help'&&G.phase!=='result'){G.help=!G.help;return}
 if(G.help)return
 const [cmd,id]=key.split(':'),n=+id,live=!!G.battle
 G.toastEnd=0
 if(cmd==='audio'){G.sound=!G.sound;G.audio('switch');return}
 if(cmd==='retry'){restore(G,G.hex,G.seed);return}
 if(cmd==='new'){restore(G,G.hex,G.seed+1);return}
 if(cmd==='replay'&&G.battle){
   resetCam(G);Object.assign(G,{playing:true,review:true,time:0,phase:'field',speed:1,scan:null,move:null});return
 }
 if(G.phase==='result')return
 if(cmd==='reset'){resetCam(G);return}
 if(cmd==='view'){
  if(G.cam==='top')resetCam(G)
  else {G.cam='top';G.pitch=1.526;G.yaw=0;G.zoom=1;G.slice=!live}
  return
 }
 if(cmd==='slice'){G.slice=!G.slice;if(G.cam==='follow')G.cam='orbit';return}
 if(cmd==='track'&&live){
  if(G.cam==='follow')resetCam(G)
  else{resetCam(G);G.cam='follow';G.focusShip=G.pick}
  return
 }
 if(cmd==='pause'){
   if(!live)patrol(G)
   G.playing=!G.playing
   if(G.playing&&G.slice)resetCam(G)
   return
 }
 if(cmd==='speed'){G.speed=G.speed===1?2:G.speed===2?.5:1;return}
 if(G.review||live&&G.time>=G.battle.duration)return
 const liveShip=i=>!live||snapshot(G,G.time)[i]?.hp>0
 if(cmd==='map'&&!live&&!!n!==G.hex){
   let old=G.fleet.slice(0,5).map(a=>a.c),sel=G.pick,d=G.deck,cloak=G.cloak
   restore(G,!!n,G.seed)
   const set=new Set()
   old.forEach((c,i)=>{let target=nearest(G.cells.filter(a=>a.l===c.l&&a.kind==='home'&&!set.has(a)),c.x,c.z);set.add(target);G.fleet[i].c=target})
   Object.assign(G,{pick:sel,deck:d,cloak})
   G.audio('move');return
 }
 if(cmd==='unit'&&n>=0&&n<5){
   if(!liveShip(n)){note(G,'That ship was lost.');return}
   G.pick=n;G.deck=G.fleet[n].c.l;G.focusShip=n;G.audio('pick');return
 }
 if(cmd==='level'&&n>=0&&n<4){G.deck=n;G.audio('pick');return}
 if(cmd==='cloak'){
   if(live&&G.cloak>=0){note(G,'The cloak has been spent.');return}
   if(!liveShip(G.pick))return
   G.cloak=G.cloak===G.pick?-1:G.pick
   if(live)instruction(G,{id:G.pick,hide:true})
   G.audio('cloak');note(G,G.cloak<0?'Cloak offline.':shipNames[G.cloak]+' hidden for 6s or until it fires.');return
 }
 if(cmd==='cell'){
   let c=G.cells[n],a=G.fleet[G.pick]
   if(!c||c.kind!=='home'||c.l!==G.deck||!liveShip(G.pick))return
   const other=G.fleet.find(u=>u.c===c)
   if(!live&&other){order(G,'unit:'+other.id);return}
   G.move={id:a.id,from:cellPosition(a.c),start:G.clock};a.c=c
   if(live){instruction(G,{id:a.id,point:cellPosition(c)});note(G,shipNames[a.id]+' rerouted to '+levels[c.l]+'.')}
   G.audio('move');return
 }
 if(cmd==='echo'&&n>=5&&n<G.fleet.length){
   let a=G.fleet[n]
   if(a.seen||n<8&&!liveShip(n))return
   if(!G.pings){note(G,'Both scans used.');return}
   G.pings--;G.scan={start:G.clock,id:n};a.seen=true
   if(n<8)instruction(G,{id:n,scan:true})
   G.audio('scan');G.audio(n<8?'found':'miss')
   note(G,n<8?shipNames[n]+' marked. '+jobs[n]+'.':'False echo. No ship here.',3.8)
 }
}
function snapshot(G,t){
 let frames=G.battle.frames,q=min(frames.length-1,max(0,t*10)),k=Math.floor(q)
 return frames[k].map((a,j)=>{
  let b=frames[min(k+1,frames.length-1)][j],u=q-k
  return {...a,p:mix(a.p,b.p,u),heading:a.heading+atan2(sin(b.heading-a.heading),cos(b.heading-a.heading))*u,pitch:lerp(a.pitch,b.pitch,u),roll:lerp(a.roll,b.roll,u)}
 })
}
function corners(c,ratio=1){
 const [x,y,z]=cellPosition(c)
 if(c.hex)return Array.from({length:6},(_,i)=>[x+ratio*1.23*sin(i*PI/3),y,z+ratio*1.23*cos(i*PI/3)])
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+u*ratio*1.1,y,z+v*ratio*1.1])
}
