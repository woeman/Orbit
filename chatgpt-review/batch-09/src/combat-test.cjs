// Run with node src/combat-test.cjs [random layouts] [consecutive sectors].
const fs=require('node:fs'),assert=require('node:assert/strict')
const src=['graphics','combat','game'].map(file=>fs.readFileSync(__dirname+'/'+file+'.js','utf8')).join('\n')
const {sortie,order,clearBeam,simulate,contactCells,orbital,cellPosition}=new Function(src+';return {sortie,order,clearBeam,simulate,contactCells,orbital,cellPosition}')()
function round(seed,marks=[],cloak=-1,move=false){
 const g=sortie(seed)
 if(move){
  order(g,'unit:3');order(g,'level:2')
  let dest=g.cells.findIndex(c=>c.lon===-15&&c.lat===15&&c.l===2)
  order(g,'cell:'+dest)
  assert.equal(g.fleet[3].c,g.cells[dest])
 }
 if(cloak>=0){order(g,'unit:'+cloak);order(g,'cloak')}
 for(const id of marks)order(g,'echo:'+id)
 order(g,'pause')
 return g
}

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const inspect={battles:0,beams:0,minGap:Infinity,maxStep:0}
function check(a,units,orders=[]){
  inspect.battles++
  assert.equal(a.duration,(a.frames.length-1)/10)
  assert(a.duration>0&&a.duration<=20)
  const end=a.frames.at(-1)
  assert.equal(a.win,end[0].hp>0&&end[7].hp===0)
  assert(a.win||end[0].hp===0||a.duration===20)
  let prev=-1
  const types=new Set(['link','latch','repair','pulse','reveal','death','shot'])
  for(const e of a.events){
    assert(types.has(e.type))
    assert(e.t>=prev&&e.t<=a.duration)
    assert(e.from>=0&&e.from<8&&e.to>=0&&e.to<8)
    const at=a.frames[Math.round(10*e.t)]
    assert(at[e.from].visible&&at[e.to].visible)
    if(e.from!==e.to){
      // Independent samples along every beam, for weapons and support.
      const start=at[e.from].p,finish=at[e.to].p
      assert(clearBeam(start,finish))
      for(let i=0;i<=40;i++){
        const p=start.map((v,k)=>v+(finish[k]-v)*i/40)
        assert(Math.hypot(...p)>2.30)
      }
      inspect.beams++
    }
    if(e.type==='death')assert(e.from===e.to&&at[e.to].hp===0)
    if(e.type==='repair')assert.equal(e.from,1)
    if(e.type==='link')assert.equal(e.from,2)
    if(['shot','latch','pulse'].includes(e.type)){
      assert.notEqual(e.from<5,e.to<5)
      assert(!at[e.to].cloaked&&!at[e.from].cloaked)
    }
    prev=e.t
  }
  let minGap=Infinity,maxStep=0
  for(const [k,frame] of a.frames.entries()){
    assert.equal(frame.length,8)
    for(const [id,u] of frame.entries()){
      if(k===0){
        assert.deepEqual(u.p,units[id].p)
        assert.equal(u.visible,id<5||!!units[id].seen)
        assert.equal(u.cloaked,id<5&&!!units[id].cloak)
      }
      if(k>=60&&!orders.some(o=>o.id===id&&o.hide&&o.step<=k&&k<o.step+60))assert(!u.cloaked)
      assert(u.hp>=0&&u.hp<=100)
      assert(Number.isFinite(u.heading)&&Number.isFinite(u.pitch)&&Number.isFinite(u.roll))
      const r=Math.hypot(...u.p)
      assert(r>=3.35-1e-7&&r<=8.15+1e-7)
      if(k>=37)assert(u.visible)
      if(k>0){
        const last=a.frames[k-1][id]
        assert(Math.abs(u.heading-last.heading)<=.23)
        maxStep=Math.max(maxStep,distance(u.p,last.p))
        if(last.hp===0)assert.equal(u.hp,0)
        assert(clearBeam(last.p,u.p),'Flight interpolates inside moon')
      }
      if(u.hp>0)for(let j=0;j<id;j++)if(frame[j].hp>0){
        minGap=Math.min(minGap,distance(u.p,frame[j].p))
      }
    }
  }
  assert(minGap>=1,'Unsafe approach '+minGap)
  assert(maxStep<.60,'Movement discontinuity '+maxStep)
  inspect.minGap=Math.min(inspect.minGap,minGap)
  inspect.maxStep=Math.max(inspect.maxStep,maxStep)
}

assert(!clearBeam([0,0,-3.35],[0,0,8.15]))
assert(!clearBeam([2.27,0,-3.35],[2.27,0,8.15]))
assert(clearBeam([2.33,0,-3.35],[2.33,0,8.15]))
assert(clearBeam([0,0,-3.35],[0,0,-8.15]))
assert.deepEqual(contactCells(9),[[45,-15,1],[15,15,1],[105,15,2]])
const demo=round(9,[5,7],0,true),battle=demo.battle
assert(battle.win)
assert.equal(battle.duration,17.3)
assert.equal(battle.frames.at(-1)[0].hp,93)
assert(battle.frames.at(-1)[3].hp>0)
assert.deepEqual(battle,simulate(demo.initial,9))
const sheltered=battle.events.find(e=>e.type==='pulse'&&e.t>6)
const frame=battle.frames[Math.round(sheltered.t*10)]
assert(!frame[0].cloaked&&!clearBeam(frame[0].p,frame[7].p))
assert.notEqual(sheltered.to,0)
assert.equal(round(9).battle.win,false)
console.log('Sector 009. Cargo survives at',battle.frames.at(-1)[0].hp+'%. Swarm silences Listener at',battle.duration+'s.')

let state=29009
const take=a=>a.splice(Math.floor(((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)*a.length),1)[0]
const trials=Number(process.argv[2]??32)
for(let s=1;s<=trials;s++){
  const g=sortie(s),home=g.cells.filter(c=>c.kind==='home'),away=g.cells.filter(c=>c.kind==='away')
  assert.equal(home.length,96)
  const units=g.fleet.slice(0,8).map(({id,m})=>({id,m,p:cellPosition(take(id<5?home:away)),seen:id<5,cloak:false}))
  const commands=[{id:3,step:5,point:cellPosition(take(home))},{id:0,step:19,hide:true},
    {id:7,step:21,scan:true},{id:5,step:24,scan:true},{id:s%5,step:64,point:cellPosition(take(home))}]
  const input=JSON.stringify([units,commands])
  const b=simulate(units,s,commands)
  check(b,units,commands)
  assert.equal(JSON.stringify([units,commands]),input)
}
const runs=Number(process.argv[3]??24)
const cases=[
  ['No orders',[]],['Two decoys',[8,10]],['Remora',[5]],['Listener',[7]],
  ['Remora + Listener',[5,7]],['Both + cloak',[5,7],0],['Both + move',[5,7],-1,true],
  ['Listener + cloak + move',[7],0,true],['Both + cloak + move',[5,7],0,true]
]
const tally=cases.map(([name,marks,cloak,move])=>{
  let won=0,lost=0,seconds=0,first=''
  for(let seed=9;seed<9+runs;seed++){
    const g=round(seed,marks,cloak,move),a=g.battle
    check(a,g.initial)
    assert.equal(new Set(g.fleet.map(f=>f.c)).size,11)
    if(seed===9)first=(a.win?'Win ':'Loss ')+a.duration+'s'
    won+=+a.win
    lost+=+(a.frames.at(-1)[0].hp===0)
    seconds+=a.duration
  }
  return {orders:name,first,won,lost,timedOut:runs-won-lost,mean:(seconds/runs).toFixed(1)}
})
assert.equal(tally[0].won,tally[1].won)
console.log('Sectors 009–'+(runs+8),trials,'additional randomized formations')
console.table(tally)
console.log(inspect)

// Test the alternative line at the mirror longitude on the opposite side.
let alternatives=0,solved=0
for(let seed=9;seed<9+runs;seed++){
 let g=round(seed,[5,7],0,true)
 if(!g.battle.win){
   alternatives++
   g=sortie(seed)
   let target=g.fleet[7].c
   order(g,'unit:3');order(g,'level:'+target.l)
   order(g,'cell:'+g.cells.findIndex(c=>c.lon===-165&&c.lat===target.lat&&c.l===target.l))
   for(let k of ['unit:0','cloak','echo:7','echo:5','pause'])order(g,k)
   check(g.battle,g.initial)
 }
 if(g.battle.win)solved++
}
console.log(alternatives,'flanks tested.',solved,'of',runs,'sectors won.')
if(runs===100)assert.equal(solved,100)

