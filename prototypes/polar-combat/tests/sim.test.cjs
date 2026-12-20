/* Focused behavior checks. Run: node prototypes/polar-combat/tests/sim.test.cjs */
'use strict';
const assert=require('node:assert/strict');
const Sim=require('../src/sim.js');
let passed=0;
function test(name,fn){fn();passed++;console.log(`ok ${name}`);}
const length=p=>Math.hypot(...p);
const close=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
function play(instance,max=1801){let n=0;while(!instance.view().result&&n++<max)instance.advance(.05);return instance.view();}
function runPreset(name,seed=2240){const s=Sim.create(seed);assert.equal(s.command('formation',{name}).ok,true);s.command('resume');return play(s);}

test('42 unique stations on each of four decks; exact poles and canonical occupancy',()=>{
  const all=[];
  for(let d=0;d<4;d++){
    const cells=Sim.stations(d);assert.equal(cells.length,42);
    assert.equal(new Set(cells.map(c=>c.id)).size,42);
    assert.equal(new Set(cells.map(c=>c.pos.map(n=>n.toFixed(7)).join(','))).size,42);
    for(const c of cells)close(length(c.pos),Sim.DECKS[d].radius);
    const poles=cells.filter(c=>Math.abs(c.lat)===90);assert.equal(poles.length,2);
    for(const p of poles)assert.deepEqual(p.pos,[0,Math.sign(p.lat)*Sim.DECKS[d].radius,0]);
    all.push(...cells);
  }
  assert.equal(new Set(all.map(c=>c.id)).size,168);
  assert.deepEqual(Sim.stations('Far'),Sim.stations(3));
  assert.equal(Sim.position({lon:90,lat:90,deck:3})[1],48);
});
test('invalid coordinates/decks/seeds and commands are rejected without mutation',()=>{
  for(const d of [-1,4,1.5,NaN,'invalid'])assert.deepEqual(Sim.stations(d),[]);
  assert.equal(Sim.position({deck:0,lon:20,lat:0}),null);
  assert.equal(Sim.position({deck:0,lon:0,lat:100}),null);
  for(const seed of [-1,NaN,Infinity,2**32,'19'])assert.throws(()=>Sim.create(seed));
  const s=Sim.create(),before=s.view();
  for(const [type,payload] of [['nope',{}],['speed',{value:3}],['formation',{name:'toString'}],['place',{shipId:'TH-1',stationId:'not-a-station'}],['order',{shipId:'TH-1',order:'Intercept'}],['order',{shipId:'OL-1',order:'Warp'}]])assert.equal(s.command(type,payload).ok,false);
  assert.deepEqual(s.view(),before);assert.equal(s.commandLog().length,0);
  assert.equal(s.reset('__proto__').ok,false);assert.equal(s.reset('toString').ok,false);
  assert.ok(Sim.polarRoute([24,0,0],'FlankNorth',[0,0,0]).every(p=>p.every(Number.isFinite)));
});
test('moon blocks links; tangent/exterior segments remain clear',()=>{
  assert.equal(Sim.clear([24,0,0],[-24,0,0]),false);
  assert.equal(Sim.clear([24,0,0],[48,0,0]),true);
  assert.equal(Sim.clear([-20,10.6,0],[20,10.6,0]),true);
  assert.equal(Sim.clear([-20,10.4,0],[20,10.4,0]),false);
  assert.equal(Sim.clear([NaN,0,0],[0,0,0]),false);
});
test('every polar route reaches the actual crown and Far, with clear chords from all 168 starts',()=>{
  for(let d=0;d<4;d++)for(const c of Sim.stations(d))for(const order of ['FlankNorth','FlankSouth']){
    const target=[37,23,-19],path=Sim.polarRoute(c.pos,order,target),sign=order==='FlankNorth'?1:-1;
    assert.ok(path.some(p=>Math.abs(p[0])<1e-8&&Math.abs(p[2])<1e-8&&p[1]===sign*48));
    close(length(path.at(-1)),48);
    for(let i=1;i<path.length;i++)assert.equal(Sim.clear(path[i-1],path[i]),true,`${c.id}/${order} leg${i}`);
  }
});
test('deployment rejects duplicate stations, supports crowns and undo, locks after first resume',()=>{
  const s=Sim.create(),before=s.view().ships;
  assert.equal(s.command('place',{shipId:'TH-1',stationId:before[1].station.id}).ok,false);
  assert.equal(s.command('place',{shipId:'TH-1',stationId:'d3:0:90'}).ok,true);
  assert.deepEqual(s.view().ships[0].pos,[0,48,0]);
  assert.equal(s.command('place',{shipId:'TH-2',stationId:'d3:0:90'}).ok,false);
  assert.equal(s.command('undo').ok,true);assert.deepEqual(s.view().ships,before);
  s.command('resume');s.command('pause');
  assert.equal(s.command('place',{shipId:'TH-1',stationId:'d3:0:90'}).ok,false);
  assert.equal(s.command('formation',{name:'pincer'}).ok,false);assert.equal(s.command('undo').ok,false);
});
test('pause freezes tick/positions/shots and queues a new order until resume',()=>{
  const s=Sim.create();s.command('resume');for(let i=0;i<40;i++)s.advance(.05);s.command('pause');
  const paused=s.view();for(let i=0;i<50;i++)assert.equal(s.advance(.25),0);
  assert.deepEqual(s.view(),paused);
  assert.equal(s.command('order',{shipId:'OL-1',order:'FlankNorth'}).ok,true);
  const queued=s.view();assert.equal(queued.tick,paused.tick);assert.equal(queued.ships[4].queuedOrder,'FlankNorth');
  assert.deepEqual(queued.ships.map(x=>x.pos),paused.ships.map(x=>x.pos));
  s.command('resume');s.advance(.05);assert.equal(s.view().ships[4].order,'FlankNorth');
});
test('preset outcomes differ from real formation; crown pincer wins seed2240',()=>{
  const a=runPreset('picket'),b=runPreset('pincer'),c=runPreset('shelter');
  assert.equal(a.result,'lost');assert.equal(b.result,'won');assert.equal(c.result,'lost');
  assert.equal(b.metrics.kills,3);assert.equal(b.metrics.flanks,1);
  assert.ok(a.metrics.kills>c.metrics.kills);assert.notEqual(a.time,c.time);
  assert.equal(a.metrics.escapes,1);assert.ok(a.time<90);
  console.log('   seed2240:',[['picket',a],['pincer',b],['shelter',c]].map(([n,v])=>`${n} ${v.result} ${v.time.toFixed(2)}s/${v.metrics.kills} kills`).join('; '));
});
test('intercept order changes default encounter from loss to win',()=>{
  const s=Sim.create();s.command('order',{shipId:'OL-1',order:'Intercept'});s.command('resume');
  const v=play(s);assert.equal(v.result,'won');assert.equal(v.metrics.kills,3);
});
test('optical relay occlusion is visible while staging and during combat',()=>{
  const s=Sim.create();s.command('place',{shipId:'OL-1',stationId:'d0:180:0'});
  assert.equal(s.view().ships[4].linked,false);
  s.command('resume');s.advance(.05);
  assert.ok(s.view().metrics.blocked>0);assert.equal(s.view().ships[4].linked,false);
});
test('echoes stay at last public fix rather than tracking a hidden enemy',()=>{
  const s=Sim.create();s.command('formation',{name:'shelter'});const first=s.view().enemies;
  assert.ok(first.every(k=>k.visibility==='echo'));
  const probe=Sim.create(),fixes=probe.view().enemies;
  probe.command('place',{shipId:'OL-1',stationId:'d3:0:30'});
  assert.deepEqual(probe.view().enemies,fixes,'preplay placement must not scan hidden positions');
  probe.command('undo');assert.deepEqual(probe.view().enemies,fixes);
  s.command('resume');let checks=0;
  for(let i=0;i<80;i++){
    s.advance(.05);for(const k of s.view().enemies){const old=first.find(x=>x.id===k.id);if(k.visibility==='echo'&&old){assert.deepEqual(k.pos,old.pos);assert.equal('hp' in k,false);assert.equal('vel' in k,false);assert.equal('path' in k,false);checks++;}}
  }
  assert.ok(checks>100);
  const v=s.view();assert.equal('_enemies' in s,false);assert.equal('random' in v,false);assert.equal('hidden' in v,false);
});
test('read model and command log are copies; caller mutation cannot change simulation',()=>{
  const s=Sim.create();const a=s.view();a.ships[0].pos[0]=999;a.enemies[0].pos[0]=999;a.metrics.kills=999;
  assert.notEqual(s.view().ships[0].pos[0],999);assert.equal(s.view().metrics.kills,0);
  s.command('order',{shipId:'OL-1',order:'Intercept'});const log=s.commandLog();log[0].payload.order='Warp';assert.equal(s.commandLog()[0].payload.order,'Intercept');
});
test('identical command log reproduces final public state',()=>{
  const live=Sim.create(19);live.command('formation',{name:'pincer'});live.command('resume');
  while(live.view().tick<60)live.advance(.05);
  live.command('pause');live.command('order',{shipId:'TH-2',order:'FlankSouth'});live.command('resume');
  const result=play(live),log=live.commandLog(),replay=Sim.create(19);let i=0,guard=0;
  while(!replay.view().result&&guard++<2000){const tick=replay.view().tick;while(i<log.length&&log[i].tick===tick){const c=log[i++];assert.equal(replay.command(c.type,c.payload).ok,true);}replay.advance(.05);}
  assert.deepEqual(replay.view(),result);
});
test('1x and4x use identical fixed ticks and produce identical combat results',()=>{
  const one=Sim.create(),four=Sim.create();
  for(const s of [one,four]){s.command('formation',{name:'pincer'});s.command('resume');}
  four.command('speed',{value:4});const a=play(one),b=play(four);
  for(const key of ['time','tick','ships','enemies','metrics','result','events'])assert.deepEqual(a[key],b[key],key);
});
test('running positions remain outside moon; simulation ends within90 seconds across seeds',()=>{
  for(let seed=1;seed<=12;seed++)for(const name of ['picket','pincer','shelter']){
    const s=Sim.create(seed);s.command('formation',{name});s.command('resume');let count=0;
    while(!s.view().result&&count++<1801){s.advance(.05);for(const sh of s.view().ships)assert.ok(length(sh.pos)>=10.999999);}
    assert.ok(s.view().result);assert.ok(s.view().time<=90);
  }
});
test('fresh reset clears time, effects, orders, undo and command history',()=>{
  const s=Sim.create();s.command('formation',{name:'pincer'});s.command('resume');play(s);s.command('reset',{seed:2240});
  assert.deepEqual(s.view(),Sim.create(2240).view());assert.deepEqual(s.commandLog(),[]);
  assert.equal(s.reset('shelter').ok,true);assert.equal(s.view().formation,'shelter');
});
console.log(`\n${passed} simulation checks passed.`);
