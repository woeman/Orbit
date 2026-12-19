const fs=require('fs'),assert=require('node:assert/strict')
const {commandState,command,advanceTime,flightPlan}=new Function(fs.readFileSync(__dirname+'/strategy.js','utf8')+';return {commandState,command,advanceTime,flightPlan}')()
const play=()=>{let g=commandState();command(g,'time');return g}
const action=(g,...keys)=>keys.forEach(k=>command(g,k))
let g=play();advanceTime(g,140);assert.equal(g.end,'found')
command(g,'again');assert.equal(g.time,0);assert.equal(g.playing,false);assert.equal(g.heat,12)
action(g,'mask','mask','mask');assert.equal(g.scrubs,0);assert.equal(g.credits,24)
action(g,'site:4','send');assert(!g.flight)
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
let tried=0,wins=0
for(let a=1;a<=4;a++)for(let b=1;b<=4;b++)for(let c=1;c<=4;c++){
 if(new Set([a,b,c]).size!==3)continue
 for(let mask=0;mask<16;mask++){
  let G=play();if(mask&8)command(G,'yard')
  for(let [j,k] of [a,b,c].entries()){
   if(G.end)break
   command(G,'site:'+k)
   if(!!(mask&(1<<j))!==G.quiet)command(G,'quiet')
   const p=flightPlan(G)
   if(G.credits<p.cost)advanceTime(G,Math.ceil(p.cost-G.credits))
   command(G,'send');advanceTime(G,p.duration)
  }
  assert(G.end)
  tried++;wins+=+(G.end==='safe')
 }
}
assert(wins>0&&wins<tried)
console.log('All route permutations, both yard settings, each quiet/direct combination. '+wins+'/'+tried+' finished without decoys.')
console.log('Countdown boundaries, pause, loss, credits, replay across 4 update rates passed.')
