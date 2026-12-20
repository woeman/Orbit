/*
 * ORBIT · Polar combat interaction proof. No dependencies; UMD browser/Node API.
 * Based on main e2beb6b, BattleTypes.cs/BattleSim.cs and PR #11's orbital grid.
 * Ship specifications, 20 Hz, Moon 10, LOS 10.5, 90 s cap and hit model match C#.
 * Intentional encounter differences: three scouts (C# has two), compact seeded
 * arrivals at 68–82, preset formations and safe sampled polar routes to Far48.
 * Browser arithmetic is IEEE double, not Unity's 32.32 fixed point. This is not
 * a byte-for-byte Unity port. No blind-spot damage bonus or new ship upgrades.
 * No hidden enemy positions leave this closure. Echoes remain last-known fixes.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OrbitPolarSim = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const HZ = 20, DT = 1 / HZ, MOON = 10, LOS = 10.5, CAP = 90;
  const DECKS = Object.freeze([
    Object.freeze({ name: 'Sub', radius: 16 }), Object.freeze({ name: 'Ecliptic', radius: 24 }),
    Object.freeze({ name: 'High', radius: 34 }), Object.freeze({ name: 'Far', radius: 48 })
  ]);
  const LONS = [0,45,90,135,180,225,270,315], LATS = [-60,-30,0,30,60];
  const ORDERS = Object.freeze(['Hold', 'FlankNorth', 'FlankSouth', 'Intercept']);
  const SPECS = Object.freeze({
    TapeHull: Object.freeze({ hp:6, speed:4, accel:3, range:22, damage:1, cooldown:2, sensor:30, signature:.6 }),
    OpticalLink: Object.freeze({ hp:4, speed:9, accel:8, range:20, damage:1, cooldown:1.2, sensor:34, signature:1 })
  });
  const V = (x=0,y=0,z=0) => [x,y,z];
  const add = (a,b) => a.map((n,i)=>n+b[i]);
  const sub = (a,b) => a.map((n,i)=>n-b[i]);
  const mul = (a,k) => a.map(n=>n*k);
  const dot = (a,b) => a.reduce((n,x,i)=>n+x*b[i],0);
  const len = a => Math.sqrt(dot(a,a));
  const norm = a => len(a)>1e-9 ? mul(a,1/len(a)) : [1,0,0];
  const dist = (a,b) => len(sub(a,b));
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const limit = (a,n) => len(a)>n ? mul(a,n/len(a)) : a;
  const copy = x => JSON.parse(JSON.stringify(x));
  const vectorOK = a => Array.isArray(a) && a.length===3 && a.every(Number.isFinite);
  const D2R = Math.PI/180;
  function sph(lon,lat,r) {
    if (lat===90 || lat===-90) return [0,Math.sign(lat)*r,0];
    const c=Math.cos(lat*D2R);
    return [r*c*Math.cos(lon*D2R),r*Math.sin(lat*D2R),r*c*Math.sin(lon*D2R)];
  }
  function angles(p) { return [Math.atan2(p[2],p[0])/D2R,Math.asin(clamp(p[1]/len(p),-1,1))/D2R]; }
  function deckIndex(d) { return typeof d==='string' ? DECKS.findIndex(x=>x.name.toLowerCase()===d.toLowerCase()) : d; }
  function stationId(deck,lon,lat) { return `d${deck}:${Math.abs(lat)===90?0:lon}:${lat}`; }
  function stations(deck) {
    const d=deckIndex(deck);
    if (!Number.isInteger(d) || d<0 || d>=4) return [];
    const out=[];
    for (const lat of LATS) for (const lon of LONS) out.push({id:stationId(d,lon,lat),lon,lat,deck:d,pos:sph(lon,lat,DECKS[d].radius)});
    for (const lat of [90,-90]) out.push({id:stationId(d,0,lat),lon:0,lat,deck:d,pos:sph(0,lat,DECKS[d].radius)});
    return out;
  }
  const ALL=DECKS.flatMap((_,d)=>stations(d)), BY_ID=new Map(ALL.map(s=>[s.id,s]));
  function position(station) {
    if (typeof station==='string') station=BY_ID.get(station);
    if (!station || typeof station!=='object') return null;
    const d=deckIndex(station.deck), lon=station.lon, lat=station.lat;
    if (!Number.isInteger(d)||d<0||d>3||!Number.isFinite(lon)||!Number.isFinite(lat)) return null;
    if (Math.abs(lat)===90) return sph(0,lat,DECKS[d].radius);
    if (!LONS.includes(lon)||!LATS.includes(lat)) return null;
    return sph(lon,lat,DECKS[d].radius);
  }
  function hits(a,b,r=LOS) {
    const d=sub(b,a), dd=dot(d,d), t=dd>1e-12?clamp(-dot(a,d)/dd,0,1):0;
    return len(add(a,mul(d,t)))<r;
  }
  function clear(a,b) { return vectorOK(a)&&vectorOK(b)&&!hits(a,b); }
  function rng(seed) {
    let n=seed>>>0;
    return () => { n=(Math.imul(1664525,n)+1013904223)>>>0; return n/4294967296; };
  }
  function validSeed(seed) { return Number.isSafeInteger(seed)&&seed>=0&&seed<=4294967295; }
  // Each <=15 degree arc chord is comfortably outside LOS. Exact crown points
  // are included, including a route starting at the opposite pole.
  function polarRoute(start,order,knownTarget) {
    if (!vectorOK(start)||!['FlankNorth','FlankSouth'].includes(order)||len(start)<11) return [];
    const [lon,lat]=angles(start), north=order==='FlankNorth', pole=north?90:-90;
    let target=vectorOK(knownTarget)&&len(knownTarget)>1e-9?knownTarget:sph(lon+180,lat,48);
    const [endLon,endLat]=angles(target), out=[start.slice()], r=48;
    if (Math.abs(len(start)-r)>.01) out.push(sph(lon,lat,r));
    let n=Math.max(1,Math.ceil(Math.abs(pole-lat)/15));
    for (let i=1;i<=n;i++) out.push(sph(lon,lat+(pole-lat)*i/n,r));
    n=Math.max(1,Math.ceil(Math.abs(endLat-pole)/15));
    for (let i=1;i<=n;i++) out.push(sph(endLon,pole+(endLat-pole)*i/n,r));
    return out.filter((p,i,a)=>i===0||dist(p,a[i-1])>.001);
  }
  function safeRoute(start,target) {
    if (!hits(start,target,12)) return [start.slice(),target.slice()];
    const a=norm(start), b=norm(target), omega=Math.acos(clamp(dot(a,b),-1,1));
    if (omega>Math.PI-.01) {
      const choice=a[1]>0?'FlankNorth':'FlankSouth';
      const route=polarRoute(start,choice,target);
      route.push(target.slice());
      return route;
    }
    const radius=Math.max(16,len(start),len(target)), out=[start.slice(),mul(a,radius)];
    const n=Math.max(1,Math.ceil(omega/(15*D2R))), so=Math.sin(omega);
    for(let i=1;i<=n;i++) {
      const t=i/n, p=omega<1e-8?a:add(mul(a,Math.sin((1-t)*omega)/so),mul(b,Math.sin(t*omega)/so));
      out.push(mul(norm(p),radius));
    }
    out.push(target.slice());
    return out.filter((p,i,a)=>i===0||dist(p,a[i-1])>.001);
  }
  const ST=(lon,lat,deck,order='Hold')=>({id:stationId(deck,lon,lat),lon:Math.abs(lat)===90?0:lon,lat,deck,order});
  const PRESETS={
    picket:[ST(0,0,1),ST(45,-30,0),ST(315,-30,0),ST(0,60,2),ST(0,30,2)],
    pincer:[ST(0,0,1),ST(45,-30,0),ST(315,-30,0),ST(0,-90,3),ST(0,60,2,'FlankNorth')],
    shelter:[ST(180,0,0),ST(135,-30,0),ST(225,-30,0),ST(180,-60,1),ST(180,30,2)]
  };
  const FORMATIONS=Object.freeze([
    Object.freeze({name:'picket',label:'Picket',hint:'Hold the near side'}),
    Object.freeze({name:'pincer',label:'Pincer',hint:'Guard the north crown'}),
    Object.freeze({name:'shelter',label:'Shelter',hint:'Hide behind the moon'})
  ]);

  function create(seed=2240) {
    if(!validSeed(seed)) throw new RangeError('Seed must be an unsigned 32-bit integer.');
    let state;
    function event(text,type='info') { state.events.push({time:state.tick*DT,text,type}); if(state.events.length>60)state.events.shift(); }
    function makeShips(name) {
      return PRESETS[name].map((st,i)=>{
        const cls=i===4?'OpticalLink':'TapeHull', spec=SPECS[cls], pos=position(st);
        return {id:i===4?'OL-1':`TH-${i+1}`,cls,pos,vel:V(),hp:spec.hp,maxHp:spec.hp,order:st.order,station:copy(st),path:[pos.slice()],routeAt:1,linked:true,cd:0,dead:false,flanking:false,flankCounted:false,planAt:0};
      });
    }
    function reset(value=state?state.seed:seed) {
      let nextSeed=typeof value==='object'&&value!==null?value.seed:value;
      if(typeof nextSeed==='string'&&Object.prototype.hasOwnProperty.call(PRESETS,nextSeed))nextSeed=state?state.seed:seed;
      if(nextSeed===undefined)nextSeed=state?state.seed:seed;
      if(!validSeed(nextSeed))return {ok:false,reason:'Invalid seed.'};
      const name=typeof value==='string'&&Object.prototype.hasOwnProperty.call(PRESETS,value)?value:typeof value==='object'&&value&&Object.prototype.hasOwnProperty.call(PRESETS,value.formation)?value.formation:'picket';
      const random=rng(nextSeed);
      state={seed:nextSeed,tick:0,paused:true,started:false,speed:1,acc:0,formation:name,ships:makeShips(name),enemies:[],random,log:[],pending:[],undo:[],shots:[],effects:[],events:[],metrics:{kills:0,escapes:0,losses:0,flanks:0,blocked:0},result:null};
      // Initial fixes are noisy, fixed public readings. They do not follow
      // hidden enemies each frame; fresh exact coordinates require contact.
      for(let i=0;i<3;i++) {
        const lon=-24+i*24+(random()-.5)*8, lat=34+(random()-.5)*18, r=68+i*7;
        const pos=sph(lon,lat,r), fix=add(pos,V((random()-.5)*12,(random()-.5)*12,(random()-.5)*12));
        state.enemies.push({id:`SC-${i+1}`,pos,vel:V(),hp:2,phase:'approach',route:[],routeAt:1,observed:0,contact:false,everSeen:false,lastKnown:fix,lastSeen:0,initial:true,dead:false,escaped:false,cd:0,routeName:''});
      }
      for(const s of state.ships)if(s.order!=='Hold')setOrder(s,s.order,false);
      refreshContact();
      event('Three faint echoes. Stage the fleet; then resume.');
      return {ok:true};
    }
    function knownForShip(ship) {
      let best=null, d=Infinity;
      for(const k of state.enemies) {
        if(k.dead||k.escaped)continue;
        const p=k.contact?k.pos:k.lastKnown;
        if(!p)continue;
        const dd=dist(ship.pos,p); if(dd<d){d=dd;best=p;}
      }
      return best?best.slice():null;
    }
    function setOrder(s,order,announce=true) {
      s.order=order;s.flanking=order==='FlankNorth'||order==='FlankSouth';s.flankCounted=false;
      s.path=s.flanking?polarRoute(s.pos,order,knownForShip(s)):[s.pos.slice()];
      s.routeAt=1;s.planAt=state.tick;
      if(announce)event(`${s.id} · ${order==='FlankNorth'?'north crown':order==='FlankSouth'?'south crown':order.toLowerCase()}.`,'order');
    }
    function begin() {
      // Route choice reads the formation, as in C#'s ChooseTickRoute. Entry
      // bearings are concentrated north so the first encounter is readable.
      const names=['east swing','west swing','north pole','south pole'];
      for(const k of state.enemies) {
        const lon=angles(k.pos)[0];
        const candidates=[sph(lon+70,0,40),sph(lon-70,0,40),sph(lon,65,40),sph(lon,-65,40)];
        let best=0,bestScore=Infinity;
        for(let i=0;i<4;i++){
          let exposure=0;
          for(const sh of state.ships)exposure+=SPECS[sh.cls].signature*Math.max(0,1-dist(sh.pos,candidates[i])/45);
          // One compact, northern lesson encounter, not campaign hive memory.
          const score=exposure*.35+(i===2?-.45:i===3?.7:0)+state.random()*.2;
          if(score<bestScore){bestScore=score;best=i;}
        }
        const vantage=[0,-36,0];
        const first=safeRoute(k.pos,candidates[best]), second=safeRoute(candidates[best],vantage);
        k.route=first.concat(second.slice(1));k.routeAt=1;k.routeName=names[best];
      }
      state.started=true;event('Intercept all three. Let none reach the edge.');
    }
    function log(type,payload) { state.log.push({tick:state.tick,seq:state.log.length,type,payload:copy(payload||{})}); }
    function fail(reason){return {ok:false,reason};}
    function command(type,payload={}) {
      if(!payload||typeof payload!=='object'||Array.isArray(payload))return fail('Invalid command payload.');
      if(type==='reset')return reset(payload.seed===undefined?state.seed:payload.seed);
      if(type==='pause'){state.paused=true;log(type,payload);return {ok:true};}
      if(type==='resume'){
        if(state.result)return fail('The encounter is over. Replay to restage.');
        if(!state.started)begin();state.paused=false;log(type,payload);return {ok:true};
      }
      if(type==='speed'){
        if(![1,2,4].includes(payload.value))return fail('Choose 1×, 2× or 4×.');
        state.speed=payload.value;log(type,payload);return {ok:true};
      }
      if(type==='formation'){
        if(state.started)return fail('Formation locks on first resume. Pause to change orders.');
        if(!Object.prototype.hasOwnProperty.call(PRESETS,payload.name))return fail('Unknown formation.');
        state.undo.push(copy(state.ships));state.ships=makeShips(payload.name);state.formation=payload.name;
        for(const s of state.ships)if(s.order!=='Hold')setOrder(s,s.order,false);
        refreshContact();event(`${payload.name[0].toUpperCase()+payload.name.slice(1)} formation.`,'order');log(type,payload);return {ok:true};
      }
      if(type==='place'){
        if(state.started)return fail('Stations lock on first resume. Pause to give an order.');
        const ship=state.ships.find(s=>s.id===payload.shipId), station=BY_ID.get(payload.stationId);
        if(!ship||!station)return fail('Select a hull and a valid station.');
        if(state.ships.some(s=>s!==ship&&s.station.id===station.id))return fail('That station is occupied.');
        state.undo.push(copy(state.ships));ship.station=copy(station);ship.pos=station.pos.slice();ship.vel=V();
        setOrder(ship,ship.order,false);state.formation='custom';refreshContact();log(type,payload);return {ok:true};
      }
      if(type==='undo'){
        if(state.started)return fail('Formation locks on first resume.');
        if(!state.undo.length)return fail('No placement to undo.');
        state.ships=state.undo.pop();state.formation='custom';refreshContact();log(type,payload);return {ok:true};
      }
      if(type==='order'){
        if(state.result)return fail('The encounter is over.');
        const ship=state.ships.find(s=>s.id===payload.shipId);
        if(!ship||ship.dead)return fail('Select an active hull.');
        if(!ORDERS.includes(payload.order))return fail('Unknown order.');
        if(payload.order==='Intercept'&&ship.cls!=='OpticalLink')return fail('Only OpticalLink hulls can intercept.');
        if(!state.started)setOrder(ship,payload.order);
        else {
          // Last order for this ship on the same paused tick wins. No movement
          // happens until resume; the log still records every accepted input.
          state.pending=state.pending.filter(c=>c.shipId!==ship.id);
          state.pending.push({shipId:ship.id,order:payload.order});
          event(`${ship.id} · ${payload.order==='FlankNorth'?'north flank':payload.order==='FlankSouth'?'south flank':payload.order.toLowerCase()} queued.`,'order');
        }
        log(type,payload);return {ok:true};
      }
      return fail('Unknown command.');
    }
    function refreshContact() {
      // Preplay placement is planning, not a free sensor sweep. Initial noisy
      // fixes remain unchanged until the first running simulation tick.
      if(!state.started){for(const k of state.enemies)k.contact=false;return;}
      for(const k of state.enemies){
        if(k.dead||k.escaped){k.contact=false;continue;}
        const seen=state.ships.some(s=>!s.dead&&dist(s.pos,k.pos)<=SPECS[s.cls].sensor&&clear(s.pos,k.pos));
        if(seen){
          if(!k.everSeen&&state.started)event(`${k.id} · contact${k.routeName?' on '+k.routeName:''}.`,'contact');
          k.lastKnown=k.pos.slice();k.lastSeen=state.tick;k.initial=false;k.everSeen=true;
        }
        k.contact=seen;
      }
    }
    function gravity(p){const r=Math.max(MOON,len(p));return mul(p,-600/(r*r*r));}
    function steer(body,target,speed,accel,arrive=.8){
      const to=sub(target,body.pos), desired=mul(norm(to),Math.min(speed,len(to)*arrive));
      return limit(sub(mul(sub(desired,body.vel),2),gravity(body.pos)),accel);
    }
    function move(body,acc,speed){
      body.vel=limit(add(body.vel,mul(add(acc,gravity(body.pos)),DT)),speed*1.4);
      body.pos=add(body.pos,mul(body.vel,DT));
      if(len(body.pos)<11){const n=norm(body.pos);body.pos=mul(n,11);const vn=dot(body.vel,n);if(vn<0)body.vel=sub(body.vel,mul(n,vn));}
    }
    function killShip(ship){if(ship.dead)return;ship.dead=true;ship.hp=0;state.metrics.losses++;state.effects.push({pos:ship.pos.slice(),age:0,type:'loss'});event(`${ship.id} lost.`,'loss');}
    function finish(result){state.result=result;state.paused=true;event(result==='won'?'Zero trace. All three intercepted.':'Signal lost. A scout escaped.','result');}
    function step(){
      if(state.paused||state.result)return false;
      for(const c of state.pending){const s=state.ships.find(x=>x.id===c.shipId);if(s&&!s.dead)setOrder(s,c.order);}
      state.pending=[];
      const relay=state.ships[0];
      refreshContact();
      for(const s of state.ships){
        if(s.dead)continue;
        if(s.cls==='OpticalLink'){
          const linked=!relay.dead&&clear(s.pos,relay.pos);
          if(s.linked&&!linked){state.metrics.blocked++;event(`${s.id} · moon blocks the relay.`,'blocked');}
          if(!s.linked&&linked)event(`${s.id} · link restored.`,'link');
          s.linked=linked;
        }
        let target=s.path[Math.min(s.routeAt,s.path.length-1)]||s.pos;
        if(s.routeAt<s.path.length&&dist(s.pos,target)<3){s.routeAt++;target=s.path[Math.min(s.routeAt,s.path.length-1)]||s.pos;}
        if(s.flanking&&!s.flankCounted&&s.routeAt>=s.path.length){s.flankCounted=true;state.metrics.flanks++;event(`${s.id} · polar flank complete.`,'flank');}
        const hunting=s.cls==='OpticalLink'&&(s.order==='Intercept'||(s.flanking&&s.flankCounted));
        if(hunting&&s.linked&&state.tick>=s.planAt){
          const known=knownForShip(s);
          if(known){const desired=add(known,mul(norm(sub(s.pos,known)),SPECS[s.cls].range*.6));s.path=safeRoute(s.pos,desired);s.routeAt=1;target=s.path[1]||s.pos;}
          s.planAt=state.tick+10;
        }
        const spec=SPECS[s.cls], acc=s.cls==='OpticalLink'&&!s.linked?V():steer(s,target,spec.speed,spec.accel);
        move(s,acc,spec.speed);
      }
      for(const k of state.enemies){
        if(k.dead||k.escaped)continue;
        let watching=dist(k.pos,[0,-10.5,0])<=30&&clear(k.pos,[0,-10.5,0]);
        if(!watching)watching=state.ships.some(s=>!s.dead&&dist(k.pos,s.pos)<=30*SPECS[s.cls].signature&&clear(k.pos,s.pos));
        if(watching&&k.phase!=='flee'){k.observed+=DT;if(k.observed>=12){k.phase='flee';if(k.contact)event(`${k.id} · running for the edge.`,'warn');}}
        let target;
        if(k.phase==='flee')target=mul(norm(k.pos),130);
        else {target=k.route[Math.min(k.routeAt,k.route.length-1)];if(dist(k.pos,target)<3&&k.routeAt<k.route.length-1)target=k.route[++k.routeAt];}
        move(k,steer(k,target,k.phase==='flee'?11:10,9,k.phase==='flee'?5:.8),11);
        if(len(k.pos)>110){k.escaped=true;state.metrics.escapes++;event(`${k.id} crossed the edge.`,'escape');}
      }
      refreshContact();
      for(const s of state.ships){
        if(s.dead)continue;
        if(s.cd>0){s.cd-=DT;continue;}
        const spec=SPECS[s.cls];let target=null,nearest=Infinity;
        for(const k of state.enemies){
          if(k.dead||k.escaped)continue;const d=dist(s.pos,k.pos);
          if(d<=spec.range&&clear(s.pos,k.pos)&&d<nearest){target=k;nearest=d;}
        }
        if(!target)continue;
        s.cd=spec.cooldown;
        const hit=state.random()<.75-.4*(nearest/spec.range);
        state.shots.push({a:s.pos.slice(),b:target.pos.slice(),age:0,hit});
        if(hit){target.hp-=spec.damage;state.effects.push({pos:target.pos.slice(),age:0,type:'hit'});if(target.hp<=0){target.dead=true;target.contact=false;state.metrics.kills++;state.effects.push({pos:target.pos.slice(),age:0,type:'kill'});event(`${target.id} intercepted by ${s.id}.`,'kill');}}
      }
      // C# scout bite: no extra ranged weapon or campaign blind-spot modifier.
      for(const k of state.enemies)if(!k.dead&&!k.escaped)for(const s of state.ships)if(!s.dead&&dist(k.pos,s.pos)<=5&&clear(k.pos,s.pos)){s.hp-=.5*DT;if(s.hp<=0)killShip(s);}
      state.tick++;
      for(const shot of state.shots)shot.age+=DT;
      for(const effect of state.effects)effect.age+=DT;
      state.shots=state.shots.filter(s=>s.age<.35);state.effects=state.effects.filter(e=>e.age<1.2);
      if(state.metrics.escapes>0)finish('lost');
      else if(state.metrics.kills===3)finish('won');
      else if(state.tick>=CAP*HZ||state.ships.every(s=>s.dead)){state.metrics.escapes=3-state.metrics.kills;finish('lost');}
      return true;
    }
    function advance(seconds){
      if(state.paused||state.result||!Number.isFinite(seconds)||seconds<=0)return 0;
      state.acc+=Math.min(.25,seconds)*state.speed;
      let due=Math.floor((state.acc+1e-10)/DT);
      if(due>8){due=8;state.acc=0;}else state.acc=Math.max(0,state.acc-due*DT);
      let n=0;while(n<due&&step())n++;return n;
    }
    function view(){
      const enemies=[];
      for(const k of state.enemies){
        if(k.dead||k.escaped)continue;
        if(k.contact)enemies.push({id:k.id,visibility:'contact',pos:k.pos.slice(),radius:0,hp:k.hp,maxHp:2,fleeing:k.phase==='flee'});
        else if(k.lastKnown)enemies.push({id:k.everSeen?k.id:`echo-${k.id}`,visibility:'echo',pos:k.lastKnown.slice(),radius:Math.min(35,(k.initial?12:8)+(state.tick-k.lastSeen)*DT*2)});
      }
      return {seed:state.seed,time:state.tick*DT,tick:state.tick,paused:state.paused,started:state.started,speed:state.speed,formation:state.formation,relayId:state.ships[0].id,
        ships:state.ships.map(s=>({id:s.id,cls:s.cls,pos:s.pos.slice(),vel:s.vel.slice(),hp:s.hp,maxHp:s.maxHp,order:s.order,queuedOrder:(state.pending.find(c=>c.shipId===s.id)||{}).order||null,path:[s.pos.slice(),...s.path.slice(s.routeAt).map(p=>p.slice())],linked:s.cls==='OpticalLink'?(!state.ships[0].dead&&clear(s.pos,state.ships[0].pos)):true,station:copy(s.station),dead:s.dead})),
        enemies,shots:copy(state.shots),effects:copy(state.effects),events:copy(state.events),metrics:copy(state.metrics),result:state.result,canUndo:!state.started&&state.undo.length>0};
    }
    reset(seed);
    return Object.freeze({view,advance,command,reset,commandLog:()=>copy(state.log)});
  }
  return Object.freeze({create,stations,position,clear,polarRoute,DECKS,FORMATIONS,ORDERS,SPECS,HZ,DT,MOON,LOS,CAP});
});
