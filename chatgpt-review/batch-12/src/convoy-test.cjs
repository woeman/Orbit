const fs=require('node:fs'),assert=require('node:assert/strict')
const src=['graphics','combat','rival','game','scene','strategy','mission'].map(x=>fs.readFileSync(__dirname+'/'+x+'.js','utf8')).join('\n')
const {campaign,commandVoyage,advanceVoyage,clearBeam,validRun,saveRun,resumeRun,simulate}=new Function(src+';return {campaign,commandVoyage,advanceVoyage,clearBeam,validRun,saveRun,resumeRun,simulate}')()

// End-to-end campaign checks. Each trip uses the normal command dispatcher.
// Set the Quick Run counter before launch to reproduce a specific seeded rival.
const seeds=120
const copy=a=>JSON.parse(JSON.stringify(a))
const tally={fights:0,beams:0,watch:0,patches:0,carried:0,strikes:0,restored:0}
function begin(seed){
  const m=campaign()
  m.runs=seed-1
  commandVoyage(m,'run')
  assert.equal(m.map.round,seed)
  assert.equal(m.map.credits,30)
  assert.equal(m.mode,'dock')
  return m
}
function deploy(m,route){
  const act=k=>commandVoyage(m,k),g=m.flight
  if(route!=='idle'){
    const signal=g.fleet.find(u=>u.signal===3)
    // Both scripts see only the public three-bar echo, never a hidden escort.
    const i=route==='forward'?113:g.cells.findIndex(c=>c.lon===-165&&c.lat===signal.c.lat&&c.l===signal.c.l)
    assert(i>=0)
    act('level:'+g.cells[i].l);act('cell:'+i)
    assert.equal(g.fleet[3].c,g.cells[i])
    act('echo:'+signal.id);act('unit:0');act('cloak')
  }
  act('pause')
  advanceVoyage(m,30)
  assert.equal(g.phase,'result')
  return g.battle
}
function verifyBattle(g){
  const k=g.kit,b=g.battle,first=b.frames[0][0],last=b.frames.at(-1)
  assert.equal(first.hp,k.hull)
  assert.equal(first.shield,k.shield)
  assert.equal(b.win,last[0].hp>0&&last[7].hp===0)
  assert(b.duration<=k.deadline)
  let shield=k.shield
  for(const [cargo] of b.frames){
    assert(cargo.hp<=k.hull&&cargo.hp>=0)
    assert(cargo.shield>=0&&cargo.shield<=shield)
    if(cargo.shield>0)assert.equal(cargo.hp,k.hull)
    shield=cargo.shield
  }
  for(const e of b.events){
    if(e.from===e.to)continue
    const f=b.frames[Math.round(e.t*10)]
    assert(clearBeam(f[e.from].p,f[e.to].p))
    assert.equal(!!e.kestrel,k.kestrel==='strike'&&e.from===3&&e.type==='shot'&&g.fleet[e.to].seen)
    if(e.kestrel)tally.strikes++
    tally.beams++
  }
  tally.fights++
}
// One fixture exercises every retry and checkpoint, including an actual purchase.
function fixture(assignment){
  const m=begin(1),act=k=>commandVoyage(m,k)
  act('relay')
  let compared=false
  for(let leg=1;leg<=3;leg++){
    const d=m.dock,credits=m.map.credits,prev=m.map.log?.at(-1)
    if(prev){
      assert.equal(d.kit.hull,prev.hull)
      act('guard');assert.equal(d.kit.shield,40)
      act('strike');assert.equal(d.kit.shield,0)
      act(assignment)
      if(prev.hull<100){
        act('patch')
        assert.equal(d.kit.hull,Math.min(100,prev.hull+25))
        assert.equal(d.kit.reserve,credits-10)
        act('patch')
        assert.equal(d.kit.hull,prev.hull)
        assert.equal(d.kit.reserve,credits)
        act('patch')
      }
    }
    assert.equal(m.map.credits,credits)
    const k=d.kit
    if(leg===2){
      const snapshot=copy(saveRun(m))
      for(const corrupt of [{hull:0},{hull:101},{flank:1},{bounty:-5},{leg:3}])
        assert(!validRun({...snapshot,log:[{...snapshot.log[0],...corrupt}]}))
    }
    act('leave')
    const saved=copy(m.map.resume)
    assert(validRun(saved))
    const reopened=campaign()
    resumeRun(reopened,saved)
    assert.deepEqual(reopened.dock.kit,k)
    act('resume');assert.deepEqual(m.dock.kit,k)
    act('fly')
    const tape=deploy(m,'forward')
    assert(tape.win,'Opening run must be winnable on the forward route')
    if(k.kestrel==='guard'){
      const start=tape.frames[0][0]
      assert.equal(start.shield,40)
      for(const [cargo] of tape.frames)if(cargo.shield>0)assert.equal(cargo.hp,start.hp)
      if(tape.frames.at(-1)[0].shield<40){
        const control=simulate(m.flight.initial,k.seed,[],{...k,shield:0,kestrel:null})
        const i=tape.frames.findIndex(([cargo])=>cargo.shield<40)
        assert(tape.frames[i][0].hp>control.frames[i][0].hp)
        compared=true
      }
    }
    if(k.kestrel==='strike'){
      // Control for the extra fire by rerunning the identical starting state.
      const control=simulate(m.flight.initial,k.seed,[],{...k,kestrel:null})
      const shot=tape.events.find(e=>e.kestrel)
      if(shot){
        const step=Math.round(10*shot.t)
        assert(tape.frames[step][shot.to].hp<control.frames[step][shot.to].hp)
        compared=true
      }
    }
    act('replay');assert(m.flight.review)
    advanceVoyage(m,30)
    assert.equal(m.flight.phase,'result')
    assert.equal(m.flight.battle,tape)
    act('retry')
    assert.equal(m.flight.pings,2)
    assert(!m.flight.battle&&!m.flight.review)
    assert.deepEqual(m.flight.kit,k)
    assert.deepEqual(deploy(m,'forward'),tape)
    assert.equal(m.map.credits,credits)
    act('return')
    const bounty=leg===3?0:5+5*tape.frames.at(-1).slice(5,7).filter(v=>!v.hp).length
    assert.equal(m.map.credits,k.reserve+bounty)
    assert.equal(m.map.log.length,leg)
    assert.equal(m.map.log.at(-1).hull,tape.frames.at(-1)[0].hp)
  }
  assert(compared)
  assert.equal(m.mode,'map')
  assert.equal(m.summary.hull,m.map.complete)
  assert.equal(saveRun(m),null)
  console.log('First run, forward / '+assignment,m.map.log.map(x=>[x.moon,x.time,x.hull]))
  act('again')
  assert.equal(m.mode,'map')
  assert(!m.dock&&!m.flight&&!m.summary&&!m.map.complete&&!m.map.end)
  assert.equal(m.map.credits,64)
  assert.equal(m.map.log?.length||0,0)
}
fixture('guard');fixture('strike')
const valid=copy(saveRun(begin(1)))
for(const x of [null,{},[],{...valid,version:0},{...valid,round:0},{...valid,credits:-1},
  {...valid,heat:Infinity},{...valid,settled:[1,1,3]},{...valid,quiet:[true]},
  {...valid,assignment:'wrong'},{...valid,mode:'free'},{...valid,log:[null]}]){
  assert.equal(validRun(x),false)
  const m=campaign()
  resumeRun(m,x)
  assert(!m.dock&&m.mode==='map')
}
// Same purchase, patch policy and escort choice across all three routes.
// One attempt per leg. Exiting on the first loss avoids counting free retries.
const results={}
for(const route of ['idle','forward','flank']){
  const wins=results[route]=[0,0,0]
  for(let seed=1;seed<=seeds;seed++){
    const m=begin(seed),act=k=>commandVoyage(m,k)
    act('relay')
    for(let leg=1;leg<=3;leg++){
      const prev=m.map.log?.at(-1),d=m.dock,r=d.kit.rival
      assert.equal(d.kit.leg,leg)
      assert.equal(d.kit.moon,['Enceladus','Titan','Dione'][leg-1])
      assert.equal(d.kit.seed,[9,17,14][leg-1])
      assert.equal(d.kit.deadline,21-leg)
      assert.equal(r.watch,!!prev?.flank)
      if(prev){
        assert.notEqual(r.role,prev.name)
        assert.equal(d.kit.hull,prev.hull)
        if(prev.hull<100)tally.carried++
        if(r.watch){assert.equal(r.pair[1],'Tick');tally.watch++}
        act('strike')
        act('patch')
        const patch=prev.hull<100&&m.map.credits>=10
        assert.equal(d.kit.repair,patch)
        assert.equal(d.kit.hull,Math.min(100,prev.hull+(patch?25:0)))
        if(patch)tally.patches++
      }
      const restored=campaign()
      resumeRun(restored,copy(saveRun(m)))
      assert.deepEqual(restored.dock.kit,d.kit)
      tally.restored++
      act('fly')
      const b=deploy(m,route)
      verifyBattle(m.flight)
      const prior=m.map.credits
      act('return')
      if(!b.win){
        assert.equal(m.mode,'field')
        assert.equal(m.map.credits,prior)
        assert.equal(m.map.log?.length||0,leg-1)
        break
      }
      wins[leg-1]++
      assert.equal(m.map.log.at(-1).flank,route==='flank')
      assert.equal(!!m.map.complete,leg===3)
    }
  }
}
assert(results.forward[2]>results.idle[2]&&results.flank[2]>results.idle[2])
assert(tally.watch&&tally.carried&&tally.patches&&tally.strikes)
console.log(JSON.stringify({seeds,results,tally}))

