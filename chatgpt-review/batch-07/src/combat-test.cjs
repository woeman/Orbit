const assert=require('node:assert/strict')
const text=require('node:fs').readFileSync(__dirname+'/combat.js','utf8')
const simulate=new Function(text+';return simulate')()
const positions=[[-5.5,-1.1,1.1],[-3.3,1.1,-3.3],[-5.5,-3.3,-1.1],[-3.3,1.1,1.1],[-1.1,-1.1,3.3],[3.3,-1.1,3.3],[1.1,1.1,-1.1],[5.5,3.3,-1.1]]
const models=[0,1,6,5,3,4,7,8]
const fleet=(P,marks=[],cloak=-1)=>P.map((p,id)=>({p,id,m:models[id],seen:marks.includes(id),cloak:id===cloak}))
function check(units,seed,detail=false){
  const input=JSON.stringify(units)
  const a=simulate(units,seed)
  assert.equal(JSON.stringify(units),input)
  assert.equal(a.duration,(a.frames.length-1)/10)
  assert(a.duration<=18&&a.duration>0)
  const end=a.frames.at(-1)
  assert.equal(a.win,end[0].hp>0&&end[7].hp===0)
  assert(a.win||end[0].hp===0||a.duration===18)
  const types=new Set(['link','latch','repair','pulse','reveal','death','shot'])
  let prev=-1
  for(const e of a.events){
    assert(types.has(e.type))
    assert(e.t>=prev&&e.t<=a.duration)
    assert(e.from>=0&&e.from<8&&e.to>=0&&e.to<8)
    const at=a.frames[Math.round(10*e.t)]
    assert(at[e.from].visible&&at[e.to].visible)
    if(e.type==='death')assert(e.from===e.to&&at[e.to].hp===0)
    if(e.type==='repair')assert.equal(e.from,1)
    if(e.type==='link')assert.equal(e.from,2)
    if(e.type==='shot'||e.type==='latch'||e.type==='pulse'){
      assert.notEqual(e.from<5,e.to<5)
      assert(!at[e.to].cloaked)
      assert(!at[e.from].cloaked)
    }
    prev=e.t
  }
  assert(a.events.filter(e=>e.text).length<=4)
  const bounds=[6.5,3.3,4.25]
  let minGap=9,maxStep=0,pair=''
  for(const [k,frame] of a.frames.entries()){
    assert.equal(frame.length,8)
    for(const [id,u] of frame.entries()){
      if(k===0){
        assert.deepEqual(u.p,units[id].p)
        assert.equal(u.visible,id<5||!!units[id].seen)
        assert.equal(u.cloaked,id<5&&!!units[id].cloak)
      }
      if(k>=60)assert(!u.cloaked)
      assert(u.hp>=0&&u.hp<=100)
      assert(Number.isFinite(u.heading)&&Number.isFinite(u.pitch)&&Number.isFinite(u.roll))
      assert(u.p.every((v,j)=>Math.abs(v)<=bounds[j]+1e-7))
      if(k>=40)assert(u.visible)
      if(k>0){
        const last=a.frames[k-1][id]
        assert(Math.abs(u.heading-last.heading)<=.23)
        maxStep=Math.max(maxStep,Math.hypot(...u.p.map((v,j)=>v-last.p[j])))
        if(last.hp===0)assert.equal(u.hp,0)
      }
      if(u.hp>0)for(let j=0;j<id;j++)if(frame[j].hp>0){
        const d=Math.hypot(...u.p.map((v,n)=>v-frame[j].p[n]))
        if(d<minGap){minGap=d;pair=j+'/'+id}
      }
    }
  }
  assert(minGap>=1, 'Unsafe approach '+minGap+' between '+pair)
  assert(maxStep<=.42, 'Movement discontinuity '+maxStep)
  if(detail)console.log('marks',units.filter(u=>u.seen).map(u=>u.id).join(','),'cloak',units.findIndex(u=>u.cloak),'win',a.win,'time',a.duration,'hp',end.map(u=>u.hp).join(','),'closest',minGap.toFixed(2),pair,'max step',maxStep.toFixed(2))
  return {a,minGap,maxStep}
}
for(let k=0;k<8;k++){
  let units=fleet(positions,[...(k&1?[5]:[]),...(k&2?[7]:[])],(k&4)?0:-1)
  if(k&4)units[3].p=[-1.1,3.3,-1.1]
  const {a}=check(units,7,true)
  assert.deepEqual(a,simulate(units,7))
  if(k===0)assert(!a.win&&a.duration===18)
  if(k===7)assert(a.win&&a.duration<18&&a.frames.at(-1)[0].hp===100)
  if(k===7)console.log(a.events.filter(e=>e.text||e.type==='death'))
}
let state=77407
const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
const cells=(hex,player)=>{
  let out=[]
  for(let y=0;y<4;y++)for(let row=0;row<(hex?5:4);row++){
    const count=hex?7-Math.abs(row-2):6
    for(let col=0;col<count;col++){
      const x=(col-(count-1)/2)*(hex?1.23*Math.sqrt(3):2.2)
      if(player?x<0:x>0)out.push([x,(y-1.5)*2.2,(row-(hex?2:1.5))*(hex?1.845:2.2)])
    }
  }
  return out
}
const runs=Number(process.argv[2]||40)
for(const hex of [false,true]){
  let choices=[[],[5],[6],[7],[5,7],[5,6],[6,7]]
  let tallies=choices.map(()=>[0,0,0,0])
  let closest=9,stepMax=0
  for(let s=1;s<=runs;s++){
    const home=cells(hex,true),away=cells(hex,false)
    const take=a=>a.splice(Math.floor(rand()*a.length),1)[0]
    const layout=models.map((_,i)=>take(i<5?home:away))
    for(const [n,marks] of choices.entries()){
      const {a,minGap,maxStep}=check(fleet(layout,marks,s%5),s)
      closest=Math.min(closest,minGap)
      stepMax=Math.max(stepMax,maxStep)
      const t=tallies[n]
      t[0]+=+a.win
      t[1]+=a.frames.at(-1)[0].hp===0
      t[2]+=a.duration
      t[3]+=a.events.filter(e=>e.type==='death').length
    }
  }
  console.log(hex?'Hex':'Square',runs,'layouts. Minimum separation',closest.toFixed(2),'max step',stepMax.toFixed(2))
  console.table(tallies.map(([w,l,t,d],k)=>({marks:choices[k].join(','),victory:w,freighterLost:l,timedOut:runs-w-l,seconds:(t/runs).toFixed(1),deaths:(d/runs).toFixed(1)})))
}

// Reproduce actual sorties through the same order handling as the live viewer.
// To run only the order matrix across seeds 7–56, use node src/combat-test.cjs 0 50
const source=require('node:fs').readFileSync(__dirname+'/game.js','utf8')
const {sortie,order,nearest}=new Function('simulate',
  'const {min,max,hypot}=Math;\n'+source+';return {sortie,order,nearest}')(simulate)
const cases=[
  ['No orders',false,-1,[]],
  ['Both false',false,-1,[8,10]],
  ['Mark Remora',false,-1,[5]],
  ['Mark Tick',false,-1,[6]],
  ['Mark Listener',false,-1,[7]],
  ['Both threats',false,-1,[5,7]],
  ['Cloak Freighter + both',false,0,[5,7]],
  ['Cloak Interceptor + both',false,3,[5,7]],
  ['Move Interceptor + both',true,-1,[5,7]],
  ['Move + cloak, blind',true,0,[]],
  ['Move + cloak, Remora',true,0,[5]],
  ['Move + cloak, Tick + Remora',true,0,[5,6]],
  ['Move + cloak, Listener',true,0,[7]],
  ['Move + cloak, both',true,0,[5,7]]
]
function round(hex,seed,[title,move,cloak,marks]){
  const g=sortie(hex,seed)
  if(move){
    order(g,'unit:3')
    order(g,'level:3')
    const target=nearest(g.cells.filter(c=>c.l===3&&c.kind==='home'),-1.1,-1.1)
    order(g,'cell:'+g.cells.indexOf(target))
    assert.equal(g.fleet[3].c,target)
  }
  if(cloak>=0){order(g,'unit:'+cloak);order(g,'cloak')}

  for(const m of marks)order(g,'echo:'+m)
  order(g,'pause')
  return g.battle
}
const scenarios=Number(process.argv[3]||20)
for(const hex of [false,true]){
  const report=cases.map((c,i)=>{
    const battles=Array.from({length:scenarios},(_,s)=>round(hex,s+7,c))
    const first=battles[0]
    if(i===0)assert(!first.win)
    if(i===cases.length-1)assert(first.win)
    const wins=battles.filter(a=>a.win).length,lost=battles.filter(a=>a.frames.at(-1)[0].hp===0).length
    return {order:c[0],seed7:(first.win?'Win ':'Loss ')+first.duration,won:wins,shipLost:lost,transmitted:scenarios-lost-wins}
  })
  assert.deepEqual(report[0].won,report[1].won)
  console.log(hex?'Hex':'Square','seeds 7 to',6+scenarios)
  console.table(report)
}
