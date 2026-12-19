// Offline integration check. Run the bundled player in native GLES + Canvas.
// Only the DOM, pointer events and animation clock are simulated. All decisions
// below go through the input handlers. No campaign state or tape is injected.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
process.chdir(require('node:path').resolve(__dirname,'..'))
for(const [f,n] of [['DMMono_400Regular','DMMono'],['DMSans_400Regular','DMSans'],['BarlowCondensed_700Bold','Barlow']]){
  GlobalFonts.registerFromPath('src/'+f+'.woff',n)
}
const W=+(process.env.W||864),H=+(process.env.H||486),quiet=process.env.QUIET==='1'
const uiOnly=!!process.env.UI_ONLY
const gl=uiOnly?{getError:()=>0}:require(process.platform==='darwin'?'../native/egl.cjs':'./egl.cjs')(W,H),nodes=new Map()
function node(){
  return {style:{},hidden:false,setPointerCapture(){},focus(){},
    addEventListener(k,fn){this['on'+k]=fn},
    getBoundingClientRect(){return {width:W,height:H,left:0,top:0}}}
}
function get(k){
  if(!nodes.has(k))nodes.set(k,node())
  return nodes.get(k)
}
const sky=get('#sky'),hud=createCanvas(W,H)
sky.getContext=()=>gl
get('#hud').getContext=()=>hud.getContext('2d')
const document=Object.assign(node(),{
  querySelector:get,getElementById:id=>get('#'+id),fonts:{ready:Promise.resolve()},
  createElement:k=>k==='canvas'?createCanvas(1,1):node()
})
async function createImageBitmap(blob){
  const im=await loadImage(Buffer.from(await blob.arrayBuffer()))
  im.close=()=>{}
  return im
}
const html=fs.readFileSync('dist/Orbit-Black-Wake.html','utf8')
assert.equal(html.match(/<\/script>/ig)?.length,1)
const js=html.split('<script>')[1].split('</script>')[0]
const end=js.lastIndexOf('launch().catch(')
assert(end>0,'Missing player entry point')
const run=new Function('document','window','createImageBitmap','requestAnimationFrame',
  'devicePixelRatio','innerWidth','innerHeight','matchMedia',js.slice(0,end).replace('let R=makeGraphics(gl);',uiOnly?'let R={tex:()=>0,mesh:()=>({}),frame:s=>{s.dots=new Map()}};':'let R=makeGraphics(gl);')+'; return launch()')

;(async()=>{
  let request,ms=5,frames=0
  const {M,actions}=await run(document,node(),createImageBitmap,fn=>{request=fn},1,W,H,()=>({matches:true}))
  assert(get('#load').hidden)
  function render(step=16){
    request(ms+=step)
    assert.equal(gl.getError(),0,'Graphics error on frame '+(++frames))
  }
  function waitFor(label,ok,count=140){
    for(let i=0;i<count&&!ok();i++)render(250)
    assert(ok(),'Timeout waiting for '+label+' in '+M.mode+' at '+M.map.time+'s')
  }
  function view(mode){
    waitFor(mode,()=>M.mode===mode)
    render(250);render(250)
    assert.equal(M.mode,mode)
  }
  function pt(x,y,id=0){
    const s=actions()
    return {clientX:x*W/s.W,clientY:y*H/s.H,pointerId:id,button:0}
  }
  function tap(key){
    const s=actions()
    const btn=s.buttons.find(b=>b.key===key)
    const p=btn?[btn.x+btn.w/2,btn.y+btn.h/2]:
      [...(s.targets||[]),...(s.picks||[])].find(o=>o.key===key)?.at
    assert(p,'Missing '+key+' in '+M.mode+' among '+s.buttons.map(b=>b.key).join(', '))
    assert(p[0]>=0&&p[0]<=s.W&&p[1]>=0&&p[1]<=s.H,'Off-screen '+key)
    const e=pt(...p)
    sky.onpointerdown(e);sky.onpointerup(e);render()
  }
  function key(k){document.onkeydown({key:k,preventDefault(){}});render()}
  function orbit(){
    const s=actions(),x=s.W*.6,y=s.H*.48
    sky.onpointerdown(pt(x,y));sky.onpointermove(pt(x-95,y+27));sky.onpointerup(pt(x-95,y+27));render()
    sky.onwheel({deltaY:-70,preventDefault(){}});render()
  }

  render()
  view('map')
  const g=M.map
  assert(!g.playing)
  tap('duel');view('dock')
  assert(M.map.practice)
  const opponent=M.dock.kit.rival
  tap('next');assert.notDeepEqual(M.dock.kit.rival,opponent)
  tap('back');view('map');assert.equal(M.map,g)
  tap('help');assert(g.help);tap('help')
  orbit();assert(Math.abs(g.yaw)>.1&&g.zoom>1)
  tap('map');assert.equal(g.zoom,1)
  tap('site:0');waitFor('Saturn',()=>g.zoomIn===1)
  if(!quiet){tap('yard');assert(g.upgraded)}
  tap('map');waitFor('galaxy',()=>g.zoomIn===0)
  tap('speed');tap('speed');assert.equal(g.speed,4)
  tap('site:1');tap('quiet');tap('send')
  assert(g.flight?.quiet&&g.flight.i===1)
  tap('time')
  waitFor('first haven',()=>g.settled.length===1)
  tap('time')
  const pause=g.ticks
  render(250);assert.equal(g.ticks,pause)
  tap('site:2')
  if(!quiet){
    tap('quiet')
  }
  tap('send');assert.equal(g.flight?.i,2)
  tap('time')
  waitFor('second haven',()=>g.settled.length===2)
  waitFor('Oris window',()=>g.time>=(quiet?23:21))
  tap('site:3');tap('send');assert.equal(g.flight?.i,3)
  view('dock')
  assert.deepEqual(g.settled,[1,2,3])
  assert.equal(g.routes.filter(x=>x.quiet).length,quiet?3:1)
  assert.equal(g.scans,quiet?0:1)
  assert(quiet?g.heat<50:g.heat>=75)
  assert(quiet?g.credits<20:g.credits>=20)
  const balance=Math.floor(g.credits+.000001)
  assert.equal(M.dock.look,'rival');assert.equal(actions().ships.length,3)
  tap('inspect');assert.equal(actions().wings?.length||0,quiet?0:2)
  if(quiet){
    tap('plate');assert.equal(M.dock.refit,'none')
    assert.equal(M.dock.kit.reserve,balance)
  }else{
    tap('plate');assert.equal(M.dock.refit,'plate')
    tap('none');assert.equal(M.dock.refit,'none')
    tap('relay');assert.equal(M.dock.refit,'relay')
    assert.equal(M.dock.kit.reserve,balance-20)
    tap('fly');view('field')
    assert.equal(M.flight.kit.refit,'relay')
    tap('dock');view('dock')
    tap('plate');assert.equal(M.dock.refit,'plate')
  }
  tap('fly');view('field')
  const a=M.flight
  assert.equal(a.seed,9)
  assert.equal(a.kit.wings,!quiet)
  assert.equal(a.kit.veil,quiet)
  assert.equal(a.kit.deadline,quiet?23:17)
  assert.equal(a.kit.refit,quiet?'none':'plate')
  assert(!a.playing&&!a.battle)
  assert.equal(a.kit.reserve,balance-(quiet?0:20))
  assert.equal(actions().wings?.length||0,quiet?0:2)
  tap('help');assert(a.help);tap('help')
  tap('far');assert.equal(a.yaw,Math.PI)
  tap('near');tap('slice');assert(a.slice);tap('slice')
  tap('view');assert.equal(a.cam,'top');tap('reset')
  const start=a.yaw
  orbit();assert(a.yaw!==start&&a.zoom>1)
  const s=actions(),x=s.W*.55,y=s.H*.47
  sky.onpointerdown(pt(x,y));sky.onpointerdown(pt(x+60,y,1))
  sky.onpointermove(pt(x+30,y,1));sky.onpointerup(pt(x+30,y,1));sky.onpointerup(pt(x,y))
  render();assert(a.zoom<1)
  tap('reset');key('Tab');assert(a.focus)
  key('4');assert.equal(a.pick,3)
  tap('level:2')
  const index=a.cells.findIndex(c=>c.l===2&&c.lon===-15&&c.lat===15)
  tap('cell:'+index);assert.equal(a.fleet[3].c,a.cells[index])
  if(!quiet){
    tap('unit:2');tap('level:1')
    tap('cell:65');assert.equal(a.fleet[2].c,a.cells[65])
  }
  for(const id of [7,5]){
    if(!actions().orbs.some(o=>o.a.id===id))tap('far')
    tap('echo:'+id)
  }
  assert.equal(a.pings,0)
  assert(a.fleet[5].seen&&a.fleet[7].seen)
  tap('unit:0');tap('cloak');assert.equal(a.cloak,0)
  tap('pause');assert(a.playing)
  tap('pause');assert(!a.playing)
  const frozen=a.time
  render(250);assert.equal(a.time,frozen)
  tap('track');assert.equal(a.cam,'follow')
  tap('reset');tap('speed');assert.equal(a.speed,2)
  tap('pause')
  waitFor('interception',()=>a.phase==='result')
  const battle=a.battle
  assert(battle.win)
  assert(battle.duration<a.kit.deadline)
  assert.equal(battle.frames[0][0].shield,quiet?0:30)
  assert.equal(battle.frames[65][0].cloaked,quiet)
  assert.equal(battle.events.some(e=>e.wings),!quiet)
  tap('replay');assert(a.review&&a.playing)
  waitFor('replay',()=>a.phase==='result')
  assert.equal(a.battle,battle)
  tap('return');view('map')
  assert.equal(M.map.complete,Math.ceil(battle.frames.at(-1)[0].hp))
  assert.equal(M.map.credits,a.kit.reserve)
  assert.equal(M.summary.time,battle.duration)
  tap('again');assert(!M.map.playing&&!M.map.end)
  assert(!M.dock&&!M.flight&&!M.summary)
  assert.equal(M.map.routes.length,0)
  assert.equal(M.map.credits,64)
  console.log(W,H,quiet?'quiet':'armed',frames,'frames passed. Signal deadline',a.kit.deadline,
    's. Win at',battle.duration,'s. Cargo',battle.frames.at(-1)[0].hp+'%.')
})().catch(e=>{console.error(e);process.exitCode=1})
