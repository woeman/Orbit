// Node only. No game UI, native renderer, GLBs, downloaded assets or npm packages.
// Run "node src/tactics-test.cjs" for sectors 009–108, or pass a smaller count.
const fs=require('node:fs'), assert=require('node:assert/strict')
const {contactCells,clearBeam,simulate}=new Function(
  fs.readFileSync(__dirname+'/combat.js','utf8')+';return {contactCells,clearBeam,simulate}'
)()
const sectors=Number(process.argv[2]??100)
assert(Number.isInteger(sectors)&&sectors>=1&&sectors<=100,'Expected a sector count from 1 to 100.')

function position([lon,lat,level]){
  const a=lon*Math.PI/180,b=lat*Math.PI/180,r=3.35+level*1.6
  return [r*Math.sin(a)*Math.cos(b),r*Math.sin(b),r*Math.cos(a)*Math.cos(b)]
}
// Match three actual player placements. All use the opening fleet, two
// correct marks and one Freighter cloak, except where a test says otherwise.
function deploy(seed,placement='forward',cloak=0,marks=[5,7]){
  const away=contactCells(seed)
  const choices={
    default:[-45,15,2], forward:[-15,15,2],
    flank:[-165,away[2][1],away[2][2]], skim:[-15,-45,0]
  }
  const home=[[-75,-15,1],[-45,-15,1],[-45,15,0],choices[placement],[-15,-45,1]]
  return home.concat(away).map((cell,id)=>({
    id,p:position(cell),seen:id<5||marks.includes(id),cloak:id===cloak
  }))
}

let tested=0,beams=0,droneVolleys=0,extendedLinks=0,absorbed=0
function audit(b,kit){
  tested++
  const end=b.frames.at(-1)
  assert.equal(b.duration,(b.frames.length-1)/10)
  assert.equal(b.win,end[0].hp>0&&end[7].hp===0)
  assert(b.duration<=kit.deadline)
  assert(b.win||end[0].hp===0||b.duration===kit.deadline)
  let shield=kit.refit==='plate'?30:0,previous=0
  for(const ev of b.events){
    const frame=b.frames[Math.round(ev.t*10)]
    const source=frame[ev.from],dest=frame[ev.to]
    assert(ev.t>=previous&&ev.t<=b.duration)
    previous=ev.t
    assert.equal(!!ev.wings,!!kit.wings&&ev.type==='shot'&&ev.from===3)
    if(ev.wings)droneVolleys++
    if(ev.from===ev.to)continue
    const a=source.p,d=dest.p
    assert(source.visible&&dest.visible)
    assert(clearBeam(a,d))
    beams++
    if(ev.type==='link'){
      const distance=Math.hypot(a[0]-d[0],a[1]-d[1],a[2]-d[2])
      assert.equal(ev.from,2)
      assert(distance<(kit.refit==='relay'?7:4.1))
      if(distance>=4.1)extendedLinks++
    }else if(ev.type!=='repair'){
      assert(!source.cloaked&&!dest.cloaked)
      assert.notEqual(ev.from<5,ev.to<5)
      if(ev.to===0){
        const hit={latch:20,pulse:17,shot:7}[ev.type]
        assert(hit)
        absorbed+=Math.min(shield,hit)
        shield=Math.max(0,shield-hit)
      }
    }
  }
  assert.equal(end[0].shield,shield)
  let prevShield=kit.refit==='plate'?30:0
  for(const f of b.frames){
    const cargo=f[0]
    assert(cargo.shield>=0&&cargo.shield<=prevShield)
    assert(cargo.hp>=0&&cargo.hp<=100)
    if(cargo.shield)assert.equal(cargo.hp,100)
    prevShield=cargo.shield
  }
}

// Batch 09 baseline without a kit, then the recorded Batch 10 wing flight.
const opening=deploy(9)
const original=simulate(opening,9)
assert(original.win)
assert.equal(original.duration,17.3)
assert.equal(original.frames.at(-1)[0].hp,93)
assert.deepEqual(original,simulate(opening,9,[],{deadline:20,wings:false,veil:false,refit:'none'}))
const kit={deadline:17,wings:true,veil:false,refit:'plate'}
const film=simulate(opening,9,[],kit)
assert(film.win)
assert.equal(film.duration,14.3)
assert.deepEqual(film.events.filter(e=>e.wings).map(e=>e.t),[4.7,5.9,7.1,8.3,9.5,10.7,11.9,13.1,14.3])
assert.equal(film.frames.at(-1)[3].hp,20)
assert.equal(film.frames.at(-1)[0].hp,100)
assert.equal(film.frames.at(-1)[0].shield,10)
assert.equal(simulate(opening,9,[],{...kit,refit:'relay'}).duration,11.9)
assert.equal(simulate(opening,9,[],{...kit,wings:false}).win,false)
assert.equal(simulate(opening,9,[],{...kit,wings:false,deadline:20}).win,true)

// Automatic protection is independent of a manual cloak. The player can
// extend it on the same ship, or protect a second ship at the same time.
const veiled={...kit,veil:true}
const passive=deploy(9,'forward',-1)
const auto=simulate(passive,9,[],veiled)
assert(auto.frames[59][0].cloaked&&!auto.frames[60][0].cloaked)
const stacked=simulate(opening,9,[],veiled)
assert(stacked.frames[119][0].cloaked&&!stacked.frames[120][0].cloaked)
assert.equal(stacked.frames.at(-1)[0].shield,30)
const concurrent=simulate(deploy(9,'forward',1),9,[],veiled)
assert(concurrent.frames[0][0].cloaked&&concurrent.frames[0][1].cloaked)
for(const step of [1,42,59,60,65]){
  const hidden=simulate(passive,9,[{step,id:0,hide:true}],veiled)
  assert.deepEqual(hidden.frames.slice(0,step),auto.frames.slice(0,step))
  const until=Math.max(60,step)+60
  assert(hidden.frames[until-1][0].cloaked&&!hidden.frames[until][0].cloaked)
}
const orders=[{id:3,step:2,point:position([-15,15,2])},{id:0,step:19,hide:true},
  {id:7,step:21,scan:true},{id:5,step:24,scan:true}]
const start=deploy(9,'default',-1,[])
const before=JSON.stringify({start,orders,veiled})
const run=simulate(start,9,orders,veiled)
assert.deepEqual(simulate(start,9,orders,veiled),run)
assert.equal(JSON.stringify({start,orders,veiled}),before)
for(let n=0;n<orders.length;n++){
  const prefix=simulate(start,9,orders.slice(0,n),veiled),cut=orders[n].step
  assert.deepEqual(prefix.frames.slice(0,cut),run.frames.slice(0,cut))
}
console.log('Baseline, drone volleys, plate, relay, veil, clock and in-flight replay passed.')

// All 36 combinations run the same forward line. If needed, test a flank
// and then a low approach. These results are not human win probabilities.
const tally=[]
let combinations=0,solved=0
for(const wings of [false,true])for(const veil of [false,true])for(const refit of ['none','plate','relay']){
  const row={wings,veil,refit,flank:0,skim:0}
  for(const deadline of [17,20,23]){
    const loadout={wings,veil,refit,deadline}
    let first=0
    for(let seed=9;seed<9+sectors;seed++){
      combinations++
      for(const line of ['forward','flank','skim']){
        const b=simulate(deploy(seed,line),seed,[],loadout)
        audit(b,loadout)
        if(b.win){
          solved++
          if(line==='forward')first++
          else row[line]++
          break
        }
        assert.notEqual(line,'skim','No winning placement for '+JSON.stringify({seed,loadout}))
      }
    }
    row['forward '+deadline+'s']=first
  }
  tally.push(row)
}
console.log('Sectors 009–'+(8+sectors)+'. Flank and skim count successful alternatives across all three deadlines.')
console.table(tally)
assert.equal(solved,combinations)
assert(droneVolleys&&extendedLinks&&absorbed)
if(sectors===100){
  assert.deepEqual(tally.slice(0,1).map(r=>[r['forward 17s'],r['forward 20s'],r['forward 23s']]),[[64,84,93]])
  assert.deepEqual([tally[6]['forward 17s'],tally[6]['forward 20s'],tally[6]['forward 23s']],[89,96,99])
}
console.log({combinations,solved,tested,beams,droneVolleys,extendedLinks,absorbed})
