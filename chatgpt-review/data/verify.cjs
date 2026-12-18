'use strict';
const assert=require('node:assert/strict');
// Run with the 2735351 version of campaign.js. See ../NOTES.md.
const path = require('node:path');
if (!process.argv[2]) throw Error('Pass the path to campaign.js as the first argument.');
const Orbit = require(path.resolve(process.argv[2]));
const direct = require('./seed-5-direct.json');
const saved = require('./seed-5.json');
const first = Orbit.runLog(direct.seed, direct.log, direct.t);
const replay = Orbit.runCampaign(saved.seed, saved.log);
assert.equal(first.engagements[0].escapes.length, 2);
assert.equal(replay.tick, saved.t);
assert.equal(replay.engagements[0].escapes.length, 0);
assert.deepEqual(JSON.parse(JSON.stringify(Orbit.publicView(replay))), require('./seed-5-result.json'));
console.log('Seed 5 verified', saved.log.length, 'commands', replay.end.title, replay.end.score);

// Separate score check. Let every event time out.
const cutoff = Orbit.runCampaign(5, [{ t: 0, type: 'order', ship: 'OL-1', order: 'flankS' }]);
assert.ok(cutoff.engagement);
assert.equal(cutoff.alerts.filter(a => a.kind === 'kill').length, 11);
assert.equal(cutoff.end.kills, 9);
console.log('Mid-fight ending reproduced with 11 kills in the log and 9 on the scorecard.');
if (!process.argv.includes('--sweep')) process.exit(0);

// Compare identical seeds. Give the final response to every event immediately.
const choices=Object.fromEntries(Orbit.EVENTS.map(e=>[e.id,e.options.length - 1]));
function trial(seed,order){
 const w=Orbit.newWorld(seed);
 const commands=[];
 const issue=c=>{assert.equal(Orbit.check(w,c),''); Orbit.command(w,c); commands.push({t:w.tick,...c});};
 if(order) issue({type:'order',ship:'OL-1',order});
 let firstRatings=null;
 while(!w.end){
  if(w.pendingEvent)issue({type:'event',id:w.pendingEvent.id,option:choices[w.pendingEvent.id]});
  Orbit.step(w);
  if(!firstRatings && w.waveSeen){
    const v=Orbit.publicView(w);
    assert(v.groups.length>0);
    firstRatings=v.groups.map(g=>g.lanes.map(l=>l.support));
  }
 }
 assert(firstRatings && firstRatings.every(group=>group.length===4 && group.every(l=>l==='moderate')));
 assert(w.events.every(e=>!e.fired||e.answered===choices[e.id]));
 assert.equal(commands.filter(c=>c.type==='event').length,w.events.filter(e=>e.fired).length);
 assert.equal(w.end.zeroTrace,w.engagements.filter(e=>e.zeroTrace).length);
 assert.equal(w.ships.length,4);
 assert.equal(w.yard.state,'none');
 const f=w.engagements[0];
 assert.equal(f.routes.length,2);
 return {seed,order,ratings:firstRatings,split:f.routes[0].route!==f.routes[1].route,clean:w.end.zeroTrace,firstClean:f.zeroTrace,winner:w.end.title==='HUSH',open:!!w.engagement,ending:w.end.title,events:w.events.filter(e=>e.fired).length,rounds:w.engagements.length};
}
function summary(order){
 const runs=Array.from({length:100},(_,i)=>trial(i+1,order));
 const count=f=>runs.filter(f).length;
 const total=f=>runs.reduce((a,x)=>a+f(x),0);
 const r={order:order||'Intercept (untouched)',n:runs.length,wins:count(x=>x.winner),winsOpen:count(x=>x.winner&&x.open),allOpen:count(x=>x.open),openFraction:count(x=>x.open)/runs.length,meanClean:total(x=>x.clean)/runs.length,totalClean:total(x=>x.clean),firstClean:count(x=>x.firstClean),firstAllModerate:count(x=>x.ratings.every(g=>g.every(y=>y==='moderate'))),firstSplits:count(x=>x.split),eyeLoss:count(x=>x.ending==='The Eye Opens'),eventsAnswered:total(x=>x.events)};
 console.log(JSON.stringify(r));
}
console.log('Event picks:',Orbit.EVENTS.map(e=>e.options.at(-1).label));
for(const order of [null,'flankS','flankN'])summary(order);
