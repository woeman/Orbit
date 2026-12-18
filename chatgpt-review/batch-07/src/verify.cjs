// Execute the actual standalone bundle on native EGL. Stand-ins cover canvas,
// pointer and keyboard event wiring. Physical browser tests are separate.
const fs=require('fs'),assert=require('node:assert/strict')
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
process.chdir(require('path').resolve(__dirname,'..'))
for(let [f,n] of [['DMMono_400Regular','DMMono'],['DMSans_400Regular','DMSans'],['BarlowCondensed_700Bold','Barlow']])GlobalFonts.registerFromPath('src/'+f+'.woff',n)
const W=+(process.env.W||864),H=+(process.env.H||486)
let gl=require('./egl.cjs')(W,H),doc={}
function node(){return {style:{},addEventListener(k,v){this['on'+k]=v},setPointerCapture(){},getBoundingClientRect(){return {width:W,height:H,left:0,top:0}}}}
const get=k=>doc[k]??(doc[k]=node()),sky=get('#sky')
sky.getContext=()=>gl
const hud=createCanvas(W,H);get('#hud').getContext=()=>hud.getContext('2d')
const document=Object.assign(node(),{querySelector:get,fonts:{ready:Promise.resolve()},createElement:()=>createCanvas(1,1)})
async function createImageBitmap(blob){let img=await loadImage(Buffer.from(await blob.arrayBuffer()));img.close=()=>{};return img}
let request,time=200
const html=fs.readFileSync('dist/Orbit-Enceladus-Feint.html','utf8')
const code=html.split('<script>')[1].split('</script>')[0].split('launch().catch(')[0]
const run=new Function('document','window','createImageBitmap','requestAnimationFrame','devicePixelRatio','innerWidth','innerHeight','matchMedia',code+';return launch()')
;(async()=>{
 let {G,actions}=await run(document,node(),createImageBitmap,f=>{request=f},1,W,H,()=>({matches:true}))
 assert(get('#load').hidden)
 function render(){request(time+=80);assert.equal(gl.getError(),0)}
 let pt=(x,y,id=0)=>({clientX:x*actions().K,clientY:y*actions().K,pointerId:id,button:0})
 function click(key){
   let s=actions(),a=s.buttons.find(b=>b.key===key),p=a?[a.x+a.w/2,a.y+a.h/2]:[...s.targets,...s.picks].find(o=>o.key===key)?.at
   assert(p,'Missing '+key)
   let e=pt(...p);sky.onpointerdown(e);sky.onpointerup(e);render()
 }
 function finish(){
   G.time=G.battle.duration+1.20
   render();assert.equal(G.phase,'result')
 }
 render()
 click('help');assert(G.help);click('help')
 click('level:3')
 const d=G.cells.findIndex(c=>c.l===3&&c.row===1&&c.col===2)
 click('cell:'+d);assert.equal(G.fleet[3].c,G.cells[d])
 click('unit:0');click('cloak');assert.equal(G.cloak,0)
 assert.equal(G.playing,false)
 click('echo:7');click('echo:5');assert.equal(G.pings,0)
 assert(G.fleet[5].seen&&G.fleet[7].seen)
 click('pause');assert(G.battle.win);assert.equal(G.battle.duration,16)
 click('pause');assert(!G.playing)
 click('speed');assert.equal(G.speed,2)
 click('track');assert.equal(G.cam,'follow')
 click('reset');click('pause');G.time=7.53;render();finish()
 click('replay');assert(G.battle.win);finish()
 click('retry');assert.equal(G.pings,2)
 click('map:1');assert(G.hex);assert.equal(G.cells.length,116)
 click('slice');assert(G.slice);click('slice')
 click('view');assert.equal(G.cam,'top');click('reset')
 let s=actions(),x=s.W*.65,y=s.H*.48
 sky.onpointerdown(pt(x,y));sky.onpointermove(pt(x-100,y+30));sky.onpointerup(pt(x-100,y+30));render()
 assert(G.yaw>0)
 sky.onwheel({deltaY:-70,preventDefault(){}});render();assert(G.zoom>1)
 sky.onpointerdown(pt(x,y));sky.onpointerdown(pt(x+60,y,1));sky.onpointermove(pt(x+30,y,1));sky.onpointerup(pt(x+30,y,1));sky.onpointerup(pt(x,y));render();assert(G.zoom<1)
 click('reset')
 click('pause');assert(!G.battle.win)
 finish();click('new');assert.equal(G.seed,8);assert(G.hex)
 document.onkeydown({key:'1'});render();assert.equal(G.pick,0)
 document.onkeydown({key:'Tab',preventDefault(){}});render();assert(G.focus)
 console.log(W,H,'OK: both grids, help, altitude, placement, cloak, scan, battle, win, loss, replay, retry, new sector, orbit, pinch, keys')
})().catch(e=>{console.error(e);process.exitCode=1})
