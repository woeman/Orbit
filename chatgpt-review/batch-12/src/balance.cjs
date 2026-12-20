// Replay all 24 orders × 8 quiet/direct combinations × 2 yard choices.
// Every launch is on the first affordable 50ms tick. No tactical foreknowledge,
// no voluntary delays, and no decoys in the before/after comparison.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {commandState,command,flightPlan,advanceTime}=new Function(
 fs.readFileSync(__dirname+'/strategy.js','utf8')+
 ';return {commandState,command,flightPlan,advanceTime}')()
function run(order,bits,old){
 const g=commandState()
 // Swap just the Batch 10 economic inputs in the same simulation.
 if(old){g.credits=54;g.baseRate=1}
 if(bits&8)command(g,'yard')
 command(g,'time')
 let wait=0
 for(const [index,site] of order.entries()){
  if(g.end)break
  command(g,'site:'+site)
  if(!!(bits&(1<<index))!==g.quiet)command(g,'quiet')
  const p=flightPlan(g)
  if(!old&&index===0)assert.equal(p.delay,0)
  const start=g.ticks
  while(g.credits<p.cost&&!g.end)advanceTime(g,.05)
  wait+=g.ticks-start
  if(g.end)break
  assert.equal(g.ticks-start,p.delay*20)
  const scans=g.scans
  command(g,'send')
  assert.equal(g.flight.i,site)
  advanceTime(g,p.duration)
  if(g.end!=='found')assert.equal(g.scans-scans,+p.exposed)
 }
 assert(g.end==='safe'||g.end==='found')
 return {safe:g.end==='safe',wait:wait/20,refit:g.credits>=20,heat:g.heat,
  yard:g.upgraded,quiet:bits&7}
}
function sweep(old){
 const rows=[]
 for(let a=1;a<=4;a++)for(let b=1;b<=4;b++)for(let c=1;c<=4;c++){
  if(new Set([a,b,c]).size!==3)continue
  for(let bits=0;bits<16;bits++)rows.push(run([a,b,c],bits,old))
 }
 assert.equal(rows.length,384)
 return rows
}
function stats(label,rows){
 const ok=rows.filter(r=>r.safe)
 const mean=rows.reduce((sum,r)=>sum+r.wait,0)/rows.length
 const peak=Math.max(...rows.map(r=>r.wait))
 const continuous=ok.filter(r=>!r.wait).length
 const refit=ok.filter(r=>r.refit).length
 const risk=[0,50,75,100].slice(0,3).map((floor,i)=>ok.filter(r=>r.heat>=floor&&r.heat<[50,75,100][i]).length)
 console.log(label.padEnd(19),String(ok.length+'/'+rows.length).padStart(8),mean.toFixed(2).padStart(9),
  peak.toFixed(2).padStart(8),String(continuous).padStart(8),String(refit).padStart(7),risk.join('/').padStart(13))
 return {mean,peak,continuous,refit,count:ok.length}
}
const before=sweep(true),after=sweep(false)
console.log('Opening                Safe    Mean s    Max s   No gap   Refit    23/20/17 s')
const prev=stats('Batch 10 economy',before),now=stats('Batch 11 economy',after)
for(const yard of [false,true])for(const [label,bits] of [['direct',0],['quiet',7]]){
 const sample=after.filter(r=>r.yard===yard&&r.quiet===bits)
 stats((yard?'Two yards ':'One yard ')+label,sample)
 assert(sample.some(r=>r.safe))
 if(bits===7)assert(sample.every(r=>r.safe))
}
assert(now.mean<prev.mean/2&&now.peak<prev.peak/2)
assert(now.continuous>=96&&now.count>=prev.count&&now.count<after.length)
assert(now.refit>prev.refit&&now.refit<now.count)
console.log('Wait is time spent saving for launches. No gap, refit and deadlines count safe arrivals only.')
