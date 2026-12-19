// Native Canvas, real bundled JavaScript and a small DOM stand-in for event wiring.
const assert=require('node:assert/strict'),fs=require('node:fs')
const {createCanvas,GlobalFonts}=require('@napi-rs/canvas')
process.chdir(require('path').resolve(__dirname,'..'))
for(let [f,n] of [['DMMono_400Regular','DMMono'],['DMSans_400Regular','DMSans'],['BarlowCondensed_700Bold','Barlow']])GlobalFonts.registerFromPath('src/'+f+'.woff',n)
const W=+(process.env.W||1024),H=+(process.env.H||576)
let request,t=1,doc={},frame
const node=()=>({style:{},setPointerCapture(){},focus(){},addEventListener(k,v){this['on'+k]=v},getBoundingClientRect(){return {width:W,height:H,left:0,top:0}},appendChild(a){frame=a},remove(){frame=null}})
const get=id=>doc[id]??(doc[id]=node())
const sky=get('sky'),pix=createCanvas(W,H);sky.getContext=()=>pix.getContext('2d')
const document=Object.assign(node(),{getElementById:get,fonts:{ready:Promise.resolve()},createElement:k=>k==='iframe'?Object.assign(node(),{contentWindow:{}}):createCanvas(1,1)})
const host=node(),linked=!!process.env.LINKED
let html=fs.readFileSync('dist/Orbit-'+(linked?'Saturn-to-Umbra':'Saturn-Veil')+'.html','utf8')
assert.equal(html.match(/<\/script>/ig).length,1)
const src=html.split('<script>')[1].split('</script>')[0].split('openMap().catch(')[0]
const run=new Function('document','window','requestAnimationFrame','devicePixelRatio','innerWidth','innerHeight','matchMedia',src+';return openMap()')
;(async()=>{
 const {G,screen}=await run(document,host,f=>{request=f},1,W,H,()=>({matches:true}))
 assert(get('load').hidden)
 const wait=n=>{for(let i=0;i<n*4;i++)request(t+=250)}
 const pt=(x,y,id=0)=>({clientX:x*screen().K,clientY:y*screen().K,button:0,pointerId:id})
 function tap(k,last=false){
  const buttons=screen().buttons
  for(let b of buttons)if(!b.key.startsWith('site:'))assert(b.x>=0&&b.y>=0&&b.x+b.w<=screen().W+.1&&b.y+b.h<=screen().H+.1,JSON.stringify(b))
  const b=buttons.filter(o=>o.key===k).at(last?-1:0)
  assert(b,'Missing '+k)
  const e=pt(b.x+b.w/2,b.y+b.h/2);sky.onpointerdown(e);sky.onpointerup(e)
 }
 request(t)
 tap('help');assert(G.help);tap('help');tap('time');wait(2)
 tap('time');assert.equal(G.time,2);wait(1);assert.equal(G.time,2)
 tap('site:0');wait(1.5);assert.equal(G.zoomIn,1)
 tap('yard');assert(G.upgraded);tap('map');wait(1.5);assert.equal(G.zoomIn,0)
 tap('speed');assert.equal(G.speed,2);tap('time')
 tap('site:1');tap('quiet');tap('send');assert.equal(G.flight.i,1)
 wait(5);assert.equal(G.settled.length,1)
 tap('site:2');tap('send');wait(6);assert.equal(G.settled.length,2)
 tap('site:3');tap('mask');tap('quiet');tap('send');assert(!G.flight);wait(3);tap('send');assert.equal(G.flight.i,3);wait(4);assert.equal(G.end,'safe')
 if(linked){
  tap('convoy');assert.equal(frame.name,'OrbitConvoy')
  assert.equal(frame.srcdoc,fs.readFileSync(process.env.LINKED,'utf8'))
  host.onmessage({source:{},data:{type:'orbit-convoy',hp:99}});assert(!G.complete)
  get('close').onclick();assert.equal(frame,null);tap('convoy')
  host.onmessage({source:frame.contentWindow,data:{type:'orbit-convoy',hp:93}})
  assert.equal(G.complete,93);assert.equal(frame,null)
 }
 tap('again');assert(!G.playing&&!G.end)
 document.onkeydown({key:'3'});assert.equal(G.pick,3)
 let a=screen();sky.onpointerdown(pt(a.W*.55,a.H*.5));sky.onpointermove(pt(a.W*.55+66,a.H*.5));sky.onpointerup(pt(a.W*.55+66,a.H*.5))
 assert(G.yaw>.3)
 sky.onwheel({deltaY:-200,preventDefault(){}});assert(G.zoom>1)
 document.onkeydown({key:'Escape'});assert.equal(G.zoom,1)
 document.onkeydown({key:'Tab',preventDefault(){}});assert(G.focus)
 console.log(W,H,'Controls, 3 crossings, clock, reset, zoom and keyboard passed.',linked?'Convoy payload and return passed.':'')
})().catch(e=>{console.error(e);process.exit(1)})
