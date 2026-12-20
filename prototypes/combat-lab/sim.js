/* ORBIT Combat Laboratory, Batch 01. Experimental, not canonical rules.
 * Original dependency-free browser/Node simulation. 20 Hz, simultaneous damage.
 * Accelerated spherical-shell autopilot, NOT Newtonian orbital mechanics.
 * Seed varies declared sensor conditions; combat has no random hit rolls.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OrbitLab = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const VERSION = 'batch01.1', DT = .05, CAP = 90, MOON = 10.5;
  const DECKS = [16, 24, 34, 48], DECK_NAMES = ['Low', 'Ecliptic', 'High', 'Far'];
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,k)=>a.map(x=>x*k), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const len=a=>Math.sqrt(dot(a,a)), norm=a=>len(a)>1e-9?mul(a,1/len(a)):[0,0,1];
  const dist=(a,b)=>len(sub(a,b)), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const limit=(a,n)=>len(a)>n?mul(a,n/len(a)):a, clone=x=>JSON.parse(JSON.stringify(x));
  const q=x=>Math.round(x*1e6)/1e6, rad=Math.PI/180;
  const sph=(lon,lat,r)=>[r*Math.cos(lat*rad)*Math.sin(lon*rad),r*Math.sin(lat*rad),r*Math.cos(lat*rad)*Math.cos(lon*rad)];
  const angles=p=>[Math.atan2(p[0],p[2])/rad,Math.asin(clamp(p[1]/len(p),-1,1))/rad];
  function closest(a,b,p=[0,0,0]) {const d=sub(b,a),t=clamp(dot(sub(p,a),d)/(dot(d,d)||1),0,1);return {t,p:add(a,mul(d,t))};}
  const clear=(a,b)=>len(closest(a,b).p)>=MOON;
  function hash(s) {let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(16).padStart(8,'0');}
  function random(seed) {let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
  const SPECS = {
    picket: {role:'Picket',hull:'Destroyer',cost:4,hp:140,speed:4.2,accel:1.5,range:27,damage:15,period:1.9,sensor:32,comms:46,sig:1.05,screen:7,armour:.85},
    lance: {role:'Lance',hull:'Cruiser',cost:5,hp:78,speed:3.0,accel:.85,range:66,damage:27,period:3.5,sensor:30,comms:46,sig:1.2,screen:0,armour:1},
    shade: {role:'Shade',hull:'Corvette',cost:3,hp:52,speed:8,accel:4,range:23,damage:9,period:.9,sensor:30,comms:42,sig:.7,screen:0,armour:1},
    relay: {role:'Relay',hull:'Tender',cost:3,hp:64,speed:4,accel:1.8,range:19,damage:6,period:2,sensor:55,comms:78,sig:1.15,screen:0,armour:1},
    hunter: {role:'Hunter',hull:'Corvette',cost:3,hp:64,speed:7,accel:3.2,range:30,damage:12,period:1.3,sensor:38,comms:44,sig:.8,screen:0,armour:1},
    bastion: {role:'Bastion',hull:'Battleship',cost:7,hp:220,speed:2.5,accel:.65,range:48,damage:29,period:2.7,sensor:34,comms:50,sig:1.55,screen:5,armour:.8}
  };
  const VAULT = [
    {id:'PT-1',type:'picket'}, {id:'PT-2',type:'picket'}, {id:'LN-1',type:'lance'},
    {id:'LN-2',type:'lance'}, {id:'SH-1',type:'shade'}, {id:'RL-1',type:'relay'},
    {id:'HN-1',type:'hunter'}, {id:'BS-1',type:'bastion'}
  ];
  const DEFAULT_ROSTER=VAULT.slice(0,6).map(x=>x.id);
  const REFITS={
    none:{label:'Stock',cost:0,detail:'No additional mass.'},
    armour:{label:'Armour',cost:2,detail:'+45 integrity; −30% acceleration.'},
    barrel:{label:'Long barrel',cost:2,detail:'+18 range; −25% speed; +15% signature.'},
    dish:{label:'Sensor dish',cost:2,detail:'+16 sensors, +18 link; +35% signature.'},
    shroud:{label:'Cold shroud',cost:2,detail:'−35% signature; −20% sensors; −15% damage.'}
  };
  function fitted(type,fit='none') {
    const s={...SPECS[type]};
    if(fit==='armour'){s.hp+=45;s.accel*=.7;}
    if(fit==='barrel'){s.range+=18;s.speed*=.75;s.sig*=1.15;}
    if(fit==='dish'){s.sensor+=16;s.comms+=18;s.sig*=1.35;}
    if(fit==='shroud'){s.sig*=.65;s.sensor*=.8;s.damage*=.85;}
    return s;
  }
  // Each preset uses the SAME six hulls. Longitude mirrors between sides.
  // station = [longitude, latitude, deck index, automatic standing order].
  const FORMATIONS={
    layered:{label:'Layered Screen',hint:'Low pickets cover high lances.',stations:[[-45,-22,0,'auto'],[-45,22,0,'auto'],[-65,-18,2,'auto'],[-65,18,2,'auto'],[-105,32,0,'north'],[-75,0,1,'auto']]},
    picket:{label:'Equator Picket',hint:'Concentrate fire; concede the crowns.',stations:[[-40,-15,0,'auto'],[-40,15,0,'auto'],[-60,-10,1,'auto'],[-60,10,1,'auto'],[-80,0,0,'hunt'],[-85,25,1,'auto']]},
    pincer:{label:'Polar Pincer',hint:'Split around both poles; arrive separately.',stations:[[-55,55,1,'north'],[-55,-55,1,'south'],[-70,30,2,'auto'],[-70,-30,2,'auto'],[-110,65,1,'north'],[-85,0,2,'auto']]},
    high:{label:'High Battery',hint:'Long sightlines. Little lunar shelter.',stations:[[-45,-20,2,'auto'],[-45,20,2,'auto'],[-70,-12,3,'auto'],[-70,12,3,'auto'],[-60,45,2,'hunt'],[-85,0,3,'auto']]},
    ambush:{label:'Far-side Ambush',hint:'Hide, then emerge after eight seconds.',stations:[[-125,-25,0,'ambush'],[-125,25,0,'ambush'],[-130,-20,1,'ambush'],[-130,20,1,'ambush'],[-150,0,0,'ambush'],[-135,0,1,'ambush']]},
    rush:{label:'Limb Rush',hint:'Close quickly; expose the support hulls.',stations:[[-30,-15,1,'hunt'],[-30,15,1,'hunt'],[-45,-18,1,'hunt'],[-45,18,1,'hunt'],[-30,0,1,'hunt'],[-65,0,1,'hunt']]}
  };
  const ORDERS=['auto','hold','north','south','hunt','ambush'];
  const CONDITIONS={clear:{label:'Clear sensors',sensor:1},haze:{label:'Sensor haze',sensor:.72},long:{label:'Long watch',sensor:1.2}};
  function cost(roster=DEFAULT_ROSTER,mods={}) {return roster.reduce((n,id)=>n+SPECS[VAULT.find(x=>x.id===id)?.type]?.cost+(REFITS[mods[id]||'none']?.cost||0),0);}
  function validateRoster(roster,mods={}) {
    if(!Array.isArray(roster)||roster.length!==6||new Set(roster).size!==6||roster.some(id=>!VAULT.some(x=>x.id===id)))return 'Choose six different vault hulls.';
    if(!roster.includes('RL-1'))return 'Keep RL-1: it is the command relay in Batch 01.';
    if(Object.values(mods).some(x=>!REFITS[x]))return 'Unknown refit.';
    if(cost(roster,mods)>24)return 'Flux limit exceeded. Trade a hull or remove a refit.';
    return '';
  }
  // Transparent finite-memory adaptation, NOT machine learning or live setup inspection.
  // Records contain only the opponent's first detections in completed fights.
  function chooseEnemy(history=[]) {
    const recent=history.slice(-3).filter(x=>x.seen>=3);
    if(recent.length<2)return {formation:'layered',reason:'No repeated observed habit yet.'};
    const counts={};recent.forEach(x=>counts[x.style]=(counts[x.style]||0)+1);
    const style=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]||a.localeCompare(b))[0];
    if(counts[style]<2)return {formation:'layered',reason:'Mixed sightings. Keep the layered screen.'};
    const response={high:'rush',polar:'high',hidden:'picket',low:'layered',mixed:'pincer'}[style]||'layered';
    return {formation:response,reason:`Repeated ${style} sightings → ${FORMATIONS[response].label}.`};
  }
  function salvage(seed,round=0) {const ids=['armour','barrel','dish','shroud'];return ids[Math.floor(random((seed+Math.imul(round+1,2654435761))>>>0)()*ids.length)];}
  class Battle {
    constructor(config={}) {
      this.config={seed:42,formation:'layered',enemyFormation:'rush',mode:'auto',condition:'clear',screening:true,inertia:true,occlusion:true,network:true,enemyAssist:true,...clone(config)};
      const c=this.config;
      if(!Number.isInteger(c.seed)||c.seed<0||c.seed>4294967295)throw Error('Seed must be a uint32.');
      if(!FORMATIONS[c.formation]||!FORMATIONS[c.enemyFormation]||!CONDITIONS[c.condition]||!['auto','limited'].includes(c.mode))throw Error('Invalid scenario.');
      this.tick=0;this.paused=true;this.started=false;this.result=null;this.units=[];this.pending=[];this.commands=[];this.events=[];this.shots=[];this.tokens=[2,2];this.teamMemory=[{},{}];this.observed=[{},{}];
      this.metrics={firstContact:null,firstShot:null,shots:[0,0],damage:[0,0],screened:[0,0],occluded:[0,0],unlinkedTicks:[0,0],lost:[0,0],applied:[0,0],queued:[0,0],firstLoss:null};
      // A declared, symmetric initial sensor condition, not per-shot luck.
      this.sensorScale=CONDITIONS[c.condition].sensor*(.94+random(c.seed)()*.12);
      for(let team=0;team<2;team++) {
        const roster=(team===0?c.roster:c.enemyRoster)||DEFAULT_ROSTER, mods=(team===0?c.mods:c.enemyMods)||{};
        const problem=validateRoster(roster,mods);if(problem)throw Error(problem);
        const form=FORMATIONS[team===0?c.formation:c.enemyFormation];
        roster.forEach((id,slot)=>{
          const type=VAULT.find(x=>x.id===id).type,fit=mods[id]||'none',s=fitted(type,fit),st=form.stations[slot],lon=st[0]*(team===0?1:-1),p=sph(lon,st[1],DECKS[st[2]]);
          const u={id:`${team}:${id}`,label:id,slot,team,type,fit,s,hp:s.hp,p,v:[0,0,0],home:p.slice(),deck:st[2],order:st[3],path:[],routeAt:0,cd:0,pd:0,fireAt:-1000,mem:{},direct:[],linked:true,alive:true,queue:null};
          this.units.push(u);this.setOrder(u,st[3],st[2]);
        });
      }
      this.sense();this.log('Stage six unique hulls. Engage when ready.');
    }
    get time(){return this.tick*DT;}
    log(text,team=-1,kind='info'){this.events.push({tick:this.tick,text,team,kind});if(this.events.length>140)this.events.shift();}
    los(a,b){return !this.config.occlusion||clear(a,b);}
    setOrder(u,order,deck=u.deck) {
      u.order=order;u.deck=deck;u.home=mul(norm(u.p),DECKS[deck]);u.path=[];u.routeAt=0;
      if(order==='north'||order==='south') {
        const [lon,lat]=angles(u.p),pole=order==='north'?90:-90,r=DECKS[deck],targetLon=-lon;
        const n=Math.max(1,Math.ceil(Math.abs(pole-lat)/12));
        for(let i=1;i<=n;i++)u.path.push(sph(lon,lat+(pole-lat)*i/n,r));
        const m=Math.max(1,Math.ceil(Math.abs(pole)/12));
        for(let i=1;i<=m;i++)u.path.push(sph(targetLon,pole*(1-i/m),r));
      }
    }
    stage(slot,lon,lat,deck,order) {
      if(this.started)return {ok:false,reason:'Deployment is locked.'};
      if(!Number.isInteger(slot)||slot<0||slot>5||!Number.isFinite(lon)||lon>0||lon< -180||!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isInteger(deck)||deck<0||deck>3||!ORDERS.includes(order))return {ok:false,reason:'Invalid station.'};
      const u=this.units.find(x=>x.team===0&&x.slot===slot),p=sph(lon,lat,DECKS[deck]);
      if(this.units.some(x=>x.id!==u.id&&dist(x.p,p)<3.2))return {ok:false,reason:'Station occupied. Choose another.'};
      u.p=p;u.v=[0,0,0];this.setOrder(u,order,deck);this.sense();return {ok:true};
    }
    start(){if(this.result)return false;this.started=true;this.paused=false;return true;}
    pause(){this.paused=true;}
    resume(){return this.start();}
    queue(slot,order,deck,team=0) {
      if(!this.started||this.result||this.config.mode!=='limited')return {ok:false,reason:'Orders lock at Engage in automatic mode.'};
      if(team===0&&!this.paused)return {ok:false,reason:'Pause to queue an order.'};
      if(![0,1].includes(team)||!ORDERS.includes(order)||!Number.isInteger(deck)||deck<0||deck>3)return {ok:false,reason:'Invalid order.'};
      const u=this.units.find(x=>x.team===team&&x.slot===slot&&x.alive);
      if(!u||this.tokens[team]<=0)return {ok:false,reason:'No available hull or command slots.'};
      if(this.pending.some(x=>x.id===u.id))return {ok:false,reason:'This hull already has a pending order.'};
      const cmd={id:u.id,team,order,deck,issued:this.tick,due:this.tick+1,applied:null};
      this.pending.push(cmd);this.commands.push({...cmd});this.tokens[team]--;this.metrics.queued[team]++;u.queue=order;
      this.log(`${u.label}: queued ${order}${u.linked?'':' · waiting for relay'}.`,team,'order');return {ok:true};
    }
    cloaked(u){return (u.type==='shade'||u.fit==='shroud')&&this.time-u.fireAt>3&&len(u.v)<u.s.speed*.8;}
    sense() {
      const live=this.units.filter(u=>u.alive),now=this.tick;
      for(const u of live) {
        u.direct=[];
        for(const e of live)if(e.team!==u.team) {
          const range=u.s.sensor*this.sensorScale*e.s.sig*(this.cloaked(e)?.52:1);
          if(dist(u.p,e.p)<=range&&this.los(u.p,e.p))u.direct.push(e.id);
        }
      }
      for(let team=0;team<2;team++) {
        const own=live.filter(u=>u.team===team),root=own.find(u=>u.type==='relay'),remaining=new Set(own.map(u=>u.id));
        const components=[];
        while(remaining.size) {
          const ids=[remaining.values().next().value];remaining.delete(ids[0]);
          for(let i=0;i<ids.length;i++) {
            const a=own.find(u=>u.id===ids[i]);
            for(const b of own)if(remaining.has(b.id)&&(!this.config.network||(dist(a.p,b.p)<=(a.s.comms+b.s.comms)/2&&this.los(a.p,b.p)))){ids.push(b.id);remaining.delete(b.id);}
          }
          components.push(ids);
        }
        let rootContacts=new Set();
        for(const ids of components) {
          const connected=!!root&&ids.includes(root.id),detections=new Set();
          ids.forEach(id=>own.find(u=>u.id===id).direct.forEach(e=>detections.add(e)));
          const shared={};
          // Share only recorded fixes inside this component; never hidden positions.
          ids.forEach(id=>Object.entries(own.find(u=>u.id===id).mem).forEach(([key,m])=>{if(!shared[key]||shared[key].at<m.at||(shared[key].at===m.at&&m.destroyed))shared[key]=m;}));
          for(const id of detections) {
            const e=live.find(u=>u.id===id);
            shared[id]={id,slot:e.slot,label:e.label,type:e.type,p:e.p.slice(),hp:e.hp,maxHp:e.s.hp,at:now,deck:e.deck};
            if(!this.observed[team][id]&&this.started)this.observed[team][id]={at:now,p:e.p.slice(),deck:e.deck};
          }
          for(const id of ids) {
            const u=own.find(x=>x.id===id);u.linked=connected;u.mem={};
            Object.entries(shared).forEach(([key,m])=>{if(now-m.at<=160)u.mem[key]={...m,p:m.p.slice(),current:detections.has(key)};});
          }
          if(connected)rootContacts=detections;
        }
        const old=this.teamMemory[team],next={};
        for(const [id,m] of Object.entries(old))if(now-m.at<=160)next[id]={...m,p:m.p.slice(),current:false};
        if(root)for(const [id,m] of Object.entries(root.mem))next[id]={...m,p:m.p.slice(),current:rootContacts.has(id)};
        for(const [id,m] of Object.entries(old))if(m.current&&!m.destroyed&&!next[id]?.current&&this.started){this.metrics.lost[team]++;this.log('Contact lost · last fix only.',team,'contact');}
        this.teamMemory[team]=next;
      }
      if(this.started&&this.metrics.firstContact===null&&Object.values(this.teamMemory[0]).some(x=>x.current))this.metrics.firstContact=this.time;
    }
    knowledge(u) {return Object.values(u.mem).filter(m=>!m.destroyed&&this.tick-m.at<=160).sort((a,b)=>dist(u.p,a.p)-dist(u.p,b.p)||a.slot-b.slot);}
    goal(u) {
      const info=this.knowledge(u),contact=info.find(m=>m.current),r=DECKS[u.deck];
      if(u.order==='north'||u.order==='south') {
        while(u.routeAt<u.path.length&&dist(u.p,u.path[u.routeAt])<2.5)u.routeAt++;
        if(u.routeAt<u.path.length)return u.path[u.routeAt];
        u.order='hunt';
      }
      if(u.order==='ambush'&&this.time<8)return u.home;
      if(u.order==='ambush')u.order='auto';
      if(u.order==='hold')return u.home;
      if(u.order==='auto'&&u.type==='relay') {
        const friends=this.units.filter(x=>x.team===u.team&&x.alive&&x.id!==u.id);
        if(friends.length)return mul(norm(friends.reduce((a,x)=>add(a,norm(x.p)),[0,0,0])),r);
      }
      if(contact) {
        const d=dist(u.p,contact.p),clearShot=this.los(u.p,contact.p);
        if(u.order==='auto'&&u.type==='lance'&&clearShot&&d<u.s.range*.62) {
          const away=sub(norm(u.p),mul(norm(contact.p),.24));return mul(norm(away),r);
        }
        if(clearShot&&d<u.s.range*.78)return mul(norm(u.p),r);
        return mul(norm(contact.p),r);
      }
      if(info.length)return mul(norm(info[0].p),r);
      // Public search programme; does not read hidden enemy transforms.
      const sign=u.team===0?-1:1,lat=angles(u.home)[1];
      const sweep=Math.min(150,Math.max(0,this.time-(u.order==='ambush'?8:14))*3.8);
      return sph(sign*(65-sweep),lat,r);
    }
    move(u) {
      const goal=this.goal(u),n=norm(u.p),gn=norm(goal),r=len(u.p),a=Math.acos(clamp(dot(n,gn),-1,1));
      let tangent=sub(gn,mul(n,dot(n,gn)));
      if(len(tangent)<1e-7&&a>1)tangent=[0,Math.abs(n[1])<.9?1:0,Math.abs(n[1])<.9?0:1];
      let speed=u.s.speed;if(u.order==='ambush'&&this.time<8)speed*=.25;
      const want=add(mul(norm(tangent),Math.min(speed,a*r*.85)),mul(n,clamp((DECKS[u.deck]-r)*.7,-speed*.6,speed*.6)));
      const accel=this.config.inertia?u.s.accel:1000;
      const nv=add(u.v,limit(sub(want,u.v),accel*DT));
      const vr=dot(nv,n),nr=clamp(r+vr*DT,16,48),np=mul(norm(add(u.p,mul(nv,DT))),nr);
      u.v=mul(sub(np,u.p),1/DT).map(q);u.p=np.map(q);
    }
    applyPending() {
      this.pending=this.pending.filter(cmd=>{
        const u=this.units.find(x=>x.id===cmd.id);
        if(!u.alive){u.queue=null;this.log(`${u.label}: queued order cancelled; hull lost.`,cmd.team,'order');return false;}
        if(cmd.due>this.tick||!u.linked)return true;
        this.setOrder(u,cmd.order,cmd.deck);u.queue=null;cmd.applied=this.tick;this.metrics.applied[cmd.team]++;
        const log=this.commands.find(c=>c.id===cmd.id&&c.issued===cmd.issued);if(log)log.applied=this.tick;
        this.log(`${u.label}: ${cmd.order} applied.`,cmd.team,'order');return false;
      });
    }
    enemyIntervention() {
      if(this.config.mode!=='limited'||!this.config.enemyAssist||![200,440].includes(this.tick))return;
      const own=this.units.filter(x=>x.team===1&&x.alive&&x.type!=='relay'&&!x.queue),u=own.find(x=>!Object.values(x.mem).some(m=>m.current))||own[0];
      if(u)this.queue(u.slot,'hunt',u.deck,1);
    }
    fire() {
      const live=this.units.filter(u=>u.alive).sort((a,b)=>a.slot-b.slot||a.team-b.team),hits={};
      for(const u of live) {
        u.cd=Math.max(0,u.cd-DT);u.pd=Math.max(0,u.pd-DT);
        if(u.cd>0||(u.order==='ambush'&&this.time<8))continue;
        const candidates=this.knowledge(u).filter(m=>m.current).map(m=>live.find(e=>e.id===m.id)).filter(Boolean);
        candidates.sort((a,b)=>{
          const priority=e=>dist(u.p,e.p)-(u.type==='lance'&&e.type==='lance'?35:u.type==='lance'&&e.type==='relay'?20:u.type==='shade'&&(e.type==='lance'||e.type==='relay')?12:0);
          return priority(a)-priority(b)||a.slot-b.slot;
        });
        let target=null;
        for(const e of candidates)if(dist(u.p,e.p)<=u.s.range){if(this.los(u.p,e.p)){target=e;break;}this.metrics.occluded[u.team]++;}
        if(!target)continue;
        const intended=target;let protectedShot=false;
        if(this.config.screening) {
          const screen=live.filter(s=>s.team===target.team&&s.id!==target.id&&s.s.screen>0&&s.pd<=0).map(s=>({s,c:closest(u.p,target.p,s.p)})).filter(x=>x.c.t>.05&&x.c.t<.97&&dist(x.c.p,x.s.p)<x.s.s.screen&&this.los(x.c.p,x.s.p)).sort((a,b)=>a.c.t-b.c.t||a.s.slot-b.s.slot)[0];
          if(screen){target=screen.s;target.pd=1.25;protectedShot=true;this.metrics.screened[target.team]++;}
        }
        const line=norm(sub(target.p,u.p)),relative=sub(target.v,u.v),transverse=len(sub(relative,mul(line,dot(relative,line))));
        const accuracy=clamp(.98-.22*(dist(u.p,target.p)/u.s.range)-.034*transverse/target.s.sig,.25,.98);
        const damage=q(u.s.damage*accuracy*target.s.armour);
        hits[target.id]=(hits[target.id]||0)+damage;this.metrics.damage[u.team]+=damage;this.metrics.shots[u.team]++;
        u.cd=u.s.period;u.fireAt=this.time;
        this.shots.push({tick:this.tick,from:u.p.slice(),to:target.p.slice(),fromId:u.id,toId:target.id,intended:intended.id,team:u.team,screen:protectedShot,damage});
        if(this.metrics.firstShot===null)this.metrics.firstShot=this.time;
      }
      // Resolve together: neither side gets to kill the other before its shot.
      for(const u of live)if(hits[u.id]){u.hp=q(Math.max(0,u.hp-hits[u.id]));if(u.hp===0){
          u.alive=false;u.v=[0,0,0];if(this.metrics.firstLoss===null)this.metrics.firstLoss=this.time;
          for(const watcher of this.units)if(watcher.mem[u.id]?.current)Object.assign(watcher.mem[u.id],{destroyed:true,hp:0,current:false});
          for(let t=0;t<2;t++)if(this.teamMemory[t][u.id]?.current){Object.assign(this.teamMemory[t][u.id],{destroyed:true,hp:0,current:false});this.log('Confirmed hostile hull loss.',t,'kill');}
          this.log(`${u.team===0?u.label:'Hostile hull'} lost.`,u.team,'loss');
        }}
      this.shots=this.shots.filter(s=>this.tick-s.tick<12);
    }
    step() {
      if(this.paused||!this.started||this.result)return false;
      this.tick++;this.sense();this.enemyIntervention();this.applyPending();
      for(const u of this.units)if(u.alive){this.move(u);if(!u.linked)this.metrics.unlinkedTicks[u.team]++;}
      this.sense();this.fire();
      const live=[0,1].map(t=>this.units.filter(u=>u.team===t&&u.alive).length);
      if(live[0]===0||live[1]===0||this.time>=CAP) {
        this.result=live[0]===0&&live[1]===0?'draw':live[1]===0?'win':live[0]===0?'loss':'stalemate';this.paused=true;
        this.log(this.result==='stalemate'?'Time limit. Both fleets survive.':this.result==='win'?'Hostile fleet neutralised.':this.result==='loss'?'Armada lost.':'Mutual destruction.');
      }
      return true;
    }
    run(seconds=CAP){const steps=Math.round(seconds/DT);for(let i=0;i<steps;i++)if(!this.step())break;return this.summary();}
    intel(team=1) {
      const seen=Object.values(this.observed[team]),n=seen.length;
      if(n<3)return {seen:n,style:'unknown'};
      const high=seen.filter(x=>x.deck>=2).length/n,polar=seen.filter(x=>Math.abs(angles(x.p)[1])>45).length/n;
      const late=seen.reduce((s,x)=>s+x.at*DT,0)/n;
      return {seen:n,style:polar>=.4?'polar':high>=.5?'high':late>12?'hidden':high<.2?'low':'mixed'};
    }
    summary() {
      const survivors=[0,1].map(t=>this.units.filter(u=>u.team===t&&u.alive).length),integrity=[0,1].map(t=>q(this.units.filter(u=>u.team===t).reduce((s,u)=>s+u.hp,0)));
      return {version:VERSION,seed:this.config.seed,formation:this.config.formation,enemy:this.config.enemyFormation,mode:this.config.mode,condition:this.config.condition,tick:this.tick,result:this.result,survivors,integrity,metrics:clone(this.metrics),intel:this.intel(),hash:this.digest()};
    }
    digest(){return hash(JSON.stringify({tick:this.tick,units:this.units.map(u=>({id:u.id,p:u.p,v:u.v,hp:u.hp,cd:q(u.cd),pd:q(u.pd),deck:u.deck,order:u.order,routeAt:u.routeAt,linked:u.linked,mem:u.mem})),pending:this.pending,commands:this.commands,result:this.result}));}
    view(team=0) {
      const own=this.units.filter(u=>u.team===team).map(u=>({id:u.id,label:u.label,slot:u.slot,type:u.type,fit:u.fit,p:u.p.slice(),v:u.v.slice(),hp:u.hp,maxHp:u.s.hp,deck:u.deck,order:u.order,linked:u.linked,queue:u.queue,alive:u.alive,cloaked:this.cloaked(u),range:u.s.range,comms:u.s.comms,sensor:u.s.sensor*this.sensorScale,path:u.path.slice(u.routeAt).map(p=>p.slice())}));
      const contacts=Object.values(this.teamMemory[team]).map(m=>({...clone(m),age:q((this.tick-m.at)*DT)}));
      const visible=new Set(contacts.filter(m=>m.current||(m.destroyed&&this.tick-m.at<12)).map(m=>m.id));
      const shots=this.shots.filter(s=>(s.fromId.startsWith(team+':')||visible.has(s.fromId))&&(s.toId.startsWith(team+':')||visible.has(s.toId))).map(clone);
      return {tick:this.tick,time:q(this.time),started:this.started,paused:this.paused,result:this.result,own,contacts,shots,tokens:this.tokens[team],pending:this.pending.filter(x=>x.team===team).map(clone),events:this.events.filter(x=>x.team===-1||x.team===team).slice(-6),sensorScale:q(this.sensorScale),metrics:clone(this.metrics)};
    }
  }
  return {VERSION,DT,CAP,MOON,DECKS,DECK_NAMES,SPECS,VAULT,DEFAULT_ROSTER,REFITS,FORMATIONS,CONDITIONS,ORDERS,Battle,chooseEnemy,salvage,cost,validateRoster,math:{add,sub,mul,dot,len,norm,dist,clamp,sph,angles,closest,clear,hash,random}};
});
