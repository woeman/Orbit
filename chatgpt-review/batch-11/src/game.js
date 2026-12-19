// One encounter, shared by the standalone player and the frame exporter.
const shipNames=['Freighter','Tanker','Relay','Interceptor','Swarm','Remora','Tick','Listener']
const jobs=['Keep alive','Repairs nearby ships','Boosts nearby fire','Hunts marked targets','Hunts cargo raiders','Drains the Freighter','Distracts your escort','Calls the hive']
const mid=[0,1,6,5,3,4,7,8], levels=['Skim','Low','High','Far']
const homeShips=[[-75,-15,1],[-45,-15,1],[-45,15,0],[-45,15,2],[-15,-45,1]]
const radiusOf=l=>3.35+l*1.6
const levelOf=p=>max(0,min(3,Math.round((hypot(...p)-3.35)/1.6)))
const orbital=(lon,lat,l)=>scale(eyeDir(lon*PI/180,lat*PI/180),radiusOf(l))
const cellPosition=c=>orbital(c.lon,c.lat,c.l)
function lattice(){
 let cells=[]
 for(let l=0;l<4;l++)for(let row=0;row<4;row++)for(let col=0;col<12;col++){
   let lon=(col-5.5)*30,lat=(1.5-row)*30
   cells.push({l,lon,lat,row,col,kind:lon<0?'home':'away',key:levels[l]+', '+Math.abs(lon)+'° '+(lon<0?'W':'E')+', '+Math.abs(lat)+'° '+(lat<0?'S':'N')})
 }
 return cells
}
function sortie(seed=9,kit={deadline:20,refit:"none"}){
 const cells=lattice(),rival=kit.rival,slots=homeShips.concat(rival?.slots||contactCells(seed))
 let fleet=slots.concat(rival?.ghosts||[[75,45,0],[45,45,2],[15,-45,2]]).map(([lon,lat,l],id)=>{
   let c=cells.find(c=>c.lon===lon&&c.lat===lat&&c.l===l&&!slots.slice(0,id).some(([x,y,z])=>x===lon&&y===lat&&z===l))
   if(!c)c=cells.find(c=>c.l===l&&c.kind==='away'&&c.lon<=75&&!slots.some(([x,y,z])=>x===c.lon&&y===c.lat&&z===l))
   if(id>=8)slots.push([c.lon,c.lat,c.l])
   const role=rival&&id>=5&&id<=6?(rival.pair[id-5]==='Remora'?5:6):id
   return {id,c,m:mid[role],name:shipNames[role],job:jobs[role],seen:id<5,signal:[2,1,3,1,2,1][role-5]}
 })
 return {cells,fleet,seed,kit,phase:'field',orders:[],initial:null,review:false,pick:3,deck:2,cloak:-1,pings:2,battle:null,time:0,clock:0,
  yaw:-.32,pitch:.26,zoom:1,slice:false,scan:null,move:null,hover:'',focus:'',toast:'',toastEnd:0,
  playing:false,speed:1,help:false,sound:false,cam:'orbit',audio:()=>{},cursor:null,film:false}
}
function restore(G,seed){
 let fresh=sortie(seed,G.kit)
 Object.assign(G,fresh,{audio:G.audio,clock:G.clock,sound:G.sound,film:G.film})
}
function note(G,msg,length=2.8){G.toast=msg;G.toastEnd=G.clock+length}
function patrol(G){
 G.initial=G.fleet.slice(0,8).map(a=>({id:a.id,m:a.m,p:cellPosition(a.c),cloak:a.id===G.cloak,seen:a.seen}))
 G.battle=simulate(G.initial,G.seed,G.orders,G.kit)
 G.move=null;G.audio('engage')
}
function instruction(G,x){
 if(!G.battle)return
 // Preserve every earlier state. Only the first unplayed fixed update receives this order.
 G.orders.push({...x,step:Math.floor(G.time*10)+1})
 G.battle=simulate(G.initial,G.seed,G.orders,G.kit)
}
function resetCam(G){G.cam='orbit';G.yaw=-.32;G.pitch=.26;G.zoom=1;G.slice=false}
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
 if(cmd==='retry'){restore(G,G.seed);return}
 
 if(cmd==='replay'&&G.battle){
   resetCam(G);Object.assign(G,{playing:true,review:true,time:0,phase:'field',speed:1,scan:null,move:null});return
 }
 if(G.phase==='result')return
 if(cmd==='far'){resetCam(G);G.yaw=PI;return}
 if(cmd==='near'||cmd==='reset'){resetCam(G);return}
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
   G.audio('cloak');note(G,G.cloak<0?'Manual cloak offline.':G.cloak===0&&G.kit.veil&&G.time<6?'Freighter hidden until 12s of flight.':shipNames[G.cloak]+' hidden for 6s or until it fires.');return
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
   note(G,n<8?a.name+' marked. '+a.job+'.':'False echo. No ship here.',3.8)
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
 const out=[],d=15*ratio
 for(let k=0;k<4;k++)for(let j=0;j<6;j++){
   let u=-d+d*j/3
   out.push(orbital(c.lon+[u,d,-u,-d][k],c.lat+[d,-u,-d,u][k],c.l))
 }
 return out
}
// Project the deployment animation onto the friendly hemisphere.
function transfer(a,b,q){
 let n=mix(norm(a),norm(b),q)
 return scale(norm(n),lerp(hypot(...a),hypot(...b),q)+.4*sin(q*PI))
}
