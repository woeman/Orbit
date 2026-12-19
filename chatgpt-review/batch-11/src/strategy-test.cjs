const fs=require('fs'),assert=require('node:assert/strict')
const {commandState,command,advanceTime,flightPlan}=new Function(fs.readFileSync(__dirname+'/strategy.js','utf8')+';return {commandState,command,advanceTime,flightPlan}')()
const play=()=>{let g=commandState();command(g,'time');return g}
const action=(g,...keys)=>keys.forEach(k=>command(g,k))
let g=play();advanceTime(g,140);assert.equal(g.end,'found')
command(g,'again');assert.equal(g.time,0);assert.equal(g.playing,false);assert.equal(g.heat,12)
assert.equal(g.credits,64)
action(g,'mask','mask');assert.equal(g.scrubs,1);assert.equal(g.credits,49)
action(g,'yard','mask','mask');assert.equal(g.scrubs,0);assert.equal(g.credits,12)
action(g,'site:4','send');assert(!g.flight);assert.match(g.msg,/Resume/)
assert.equal(flightPlan(g).delay,10)
command(g,'time');command(g,'send');assert.match(g.msg,/Ready in 10s/)
advanceTime(g,9.95);assert.equal(flightPlan(g).delay,.05)
advanceTime(g,.05);assert.equal(g.credits,36);assert.equal(flightPlan(g).delay,0)
command(g,'send');assert.equal(g.credits,0);assert.equal(g.flight.i,4)
command(g,'again')
action(g,'time','help');advanceTime(g,9);assert.equal(g.time,0)
for(let quiet of [true,false])for(let delay of [8,9,10,15]){
 g=play();advanceTime(g,delay);command(g,'site:1');if(quiet)command(g,'quiet')
 let exposed=flightPlan(g).exposed;command(g,'send');advanceTime(g,10)
 assert.equal(g.scans,+exposed);assert.equal(g.scans,+(!quiet&&delay===10))
 assert.equal(g.settled.length,1);command(g,'send');assert(!g.flight)
}
function demo(step){
 const G=commandState(),timeline=[[2,'time'],[4,'site:0'],[7.8,'yard'],[9,'speed'],[10,'map'],[11.59,'site:1'],[12.35,'quiet'],[13.32,'send'],[18.25,'site:2'],[19.23,'send'],[22.75,'site:3'],[23.7,'mask'],[24.8,'quiet'],[26.64,'send'],[36,'']]
 let prev=0
 for(let [time,key] of timeline){
  while(prev<time){let dt=Math.min(step,time-prev);advanceTime(G,dt);prev+=dt}
  command(G,key)
 }
 assert.equal(G.end,'safe');assert.deepEqual(G.settled,[1,2,3])
 assert.equal(G.scans,1);assert.equal(Math.floor(G.heat),82)
 return [G.ticks,G.heat,G.credits]
}
assert.deepEqual(demo(1/24),demo(1/60));assert.deepEqual(demo(.25),demo(1/144))
// Arrival, not the click, fixes the benefit. Each pending destination
// previews the correct launch time, scan risk and cost for its successor.
for(const yard of [false,true])for(const quiet of [false,true]){
 for(let i=1;i<=4;i++)for(let j=1;j<=4;j++)if(i!==j){
  g=play();if(yard)command(g,'yard');if(quiet)command(g,'quiet')
  action(g,'site:'+i,'send');assert.equal(g.flight.i,i)
  const first={...g.flight}
  command(g,'quiet');assert.equal(flightPlan(g).quiet,first.quiet)
  command(g,'site:'+j)
  const plan=flightPlan(g)
  assert(plan.delay>=first.duration)
  advanceTime(g,plan.delay)
  const funded=flightPlan(g)
  assert.equal(funded.delay,0);assert.equal(funded.exposed,plan.exposed)
  const scans=g.scans
  command(g,'send');assert.equal(g.flight.i,j)
  advanceTime(g,plan.duration);assert.equal(g.scans-scans,+plan.exposed)
 }
}
g=play();g.heat=99.934
advanceTime(g,.1);assert.equal(g.end,'found');assert.equal(g.heat,100)
console.log('Launch forecasts, scan boundaries, decoys, pause, loss and four update rates passed.')
