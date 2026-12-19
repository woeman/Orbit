// node src/rival-test.cjs. No renderer, dependencies or campaign saves needed.
const fs=require('node:fs'),assert=require('node:assert/strict')
const src=['graphics','combat','rival','game','scene','strategy','mission'].map(x=>fs.readFileSync(__dirname+'/'+x+'.js','utf8')).join('\n')
const {campaign,commandVoyage,advanceVoyage,sortie,order,scene,buildRival,simulate,clearBeam}=new Function(src+';return {campaign,commandVoyage,advanceVoyage,sortie,order,scene,buildRival,simulate,clearBeam}')()
let runs=0,beams=0
const count={},results={},mods=new Set(),layouts=new Set()
for(let n=1;n<=40;n++)for(let sector of [9,14,17,24])for(let alerts of [0,1,2]){
 const r=buildRival(sector,n,alerts)
 assert(Object.isFrozen(r)&&Object.isFrozen(r.pair)&&r.slots.every(Object.isFrozen))
 assert.deepEqual(r,buildRival(sector,n,alerts))
 assert.equal(r.cost,r.hulls[0]+r.hulls[1]+r.mod.cost)
 assert(r.cost<=r.budget);assert.equal(r.budget,11+alerts)
 assert.equal(new Set([...r.slots,...r.ghosts].map(c=>c.join())).size,6)
 mods.add(r.mod.name);layouts.add(JSON.stringify(r.slots))
 count[r.role]=(count[r.role]||0)+1
 const deadline=[23,20,17][alerts]
 const kit={rival:r,deadline,wings:alerts===2,veil:alerts===0,refit:alerts===1?'relay':alerts===2?'plate':'none'}
 const run=(mode)=>{
   const G=sortie(sector,kit)
   const act=k=>order(G,k)
   assert.equal(new Set(G.fleet.map(u=>u.c)).size,11)
   assert.equal(G.fleet.filter(u=>u.signal===3).length,1)
   assert(G.fleet.slice(5).every(u=>u.c.kind==='away'&&!u.seen))
   assert.deepEqual(G.fleet.slice(5,7).map(u=>u.name),r.pair)
   if(mode!=='idle'){
    // Use just the distinctive three-bar echo. Do not read the bot's hull coordinates.
    const mark=G.fleet.find(u=>u.signal===3)
    if(mode==='flank'){
      const i=G.cells.findIndex(c=>c.lon===-165&&c.lat===mark.c.lat&&c.l===mark.c.l)
      act('level:'+mark.c.l);act('cell:'+i)
    }else act('cell:113')
    act('echo:'+mark.id);act('unit:0');act('cloak')
   }
   act('pause')
   const b=G.battle,end=b.frames.at(-1)
   assert.equal(b.win,end[0].hp>0&&end[7].hp===0)
   assert(b.duration<=deadline)
   for(let e of b.events)if(e.from!==e.to){
     const f=b.frames[Math.round(10*e.t)]
     assert(clearBeam(f[e.from].p,f[e.to].p))
     if(e.from===5||e.from===6)assert.equal(e.type,r.pair[e.from-5]==='Tick'?'shot':'latch')
     beams++
   }
   const summary=results[mode]??={played:0,won:0}
   summary.played++;summary.won+=+b.win;runs++
   return b.win
 }
 run('idle');run('forward');run('flank')
}
assert.equal(Object.keys(count).length,3);assert.equal(mods.size,5)
assert(layouts.size>360)
assert(results.forward.won>results.idle.won)
assert(results.flank.won+results.forward.won>0)
console.log(JSON.stringify({count,modules:[...mods],distinctLayouts:layouts.size,results,runs,beams}))
// Practice must leave the real map intact, including money and launch state.
const M=campaign(),act=k=>commandVoyage(M,k)
const initial=M.map
act('site:2');act('quiet');act('duel')
assert(M.map.practice&&M.mode==='dock')
const first=M.dock.kit.rival
act('plate');act('inspect');act('rival');act('fly')
assert.equal(M.flight.kit.rival,first)
act('echo:7');act('pause');advanceVoyage(M,2);act('pause')
act('retry');assert.equal(M.flight.kit.rival,first)
assert.equal(M.flight.pings,2)
act('dock');act('relay');act('fly');assert.equal(M.flight.kit.rival,first)
act('pause');advanceVoyage(M,30);assert.equal(M.flight.phase,'result')
act('next');assert.notDeepEqual(first,M.dock.kit.rival)
act('back');assert.equal(M.map,initial);assert(M.map.quiet&&M.map.pick===2)
assert.equal(M.map.credits,64);assert.equal(M.map.ticks,0)
console.log('Practice isolation, equipment, retry, re-entry and next rival passed.')
