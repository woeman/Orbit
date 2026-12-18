// Code-level test of the standalone bundle. Uses a local EGL context and minimal control stubs.
const fs=require('fs'),assert=require('node:assert/strict'),path=require('path')
process.chdir(path.resolve(__dirname,'..'))
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const W=784,H=462,gl=require('./egl.cjs')(W,H),doc={}
function node(){
 return {children:[],style:{setProperty(){}},setAttribute(k,v){this[k]=v},addEventListener(k,v){this['on'+k]=v},setPointerCapture(){},replaceChildren(){this.children=[]},appendChild(c){this.children.push(c)}}
}
const nav=Array.from({length:5},node),views=Array.from({length:4},node),get=k=>doc[k]??(doc[k]=node())
get('#sky').getContext=()=>gl
get('#hud').getContext=()=>createCanvas(W,H).getContext('2d')
const document={querySelector:get,querySelectorAll:k=>k==='nav button'?nav:views,body:node(),fonts:{ready:Promise.resolve()},addEventListener(){},createElement:kind=>kind==='canvas'?createCanvas(1,1):node()}
async function createImageBitmap(blob){let img=await loadImage(Buffer.from(await blob.arrayBuffer()));img.close=()=>{};return img}
let request,time=performance.now(),frame=()=>request(time+=67)
const html=fs.readFileSync('dist/Orbit-Cast-Off.html','utf8')
const code=html.split('<script>')[1].split('</script>')[0].split('launch().catch(')[0]
const run=new Function('document','window','createImageBitmap','requestAnimationFrame','devicePixelRatio','innerWidth','innerHeight','matchMedia',code+';return launch()')
;(async()=>{
 await run(document,node(),createImageBitmap,f=>{request=f},1,W,H,()=>({matches:true}))
 assert(get('#load').hidden)
 let order=get('#order'),sl=get('#timeline')
 for(let i=0;i<9;i++){
   get('#unit').onchange({target:{value:i}})
   frame()
   const poses=get('#pose').children
   assert.equal(poses.length,3)
   for(let j=0;j<3;j++){poses[j].onclick();frame();assert.equal(poses[j]['aria-pressed'],'true')}
   console.log(i,get('h1').textContent,get('#timer').textContent)
 }
 get('#board').onclick();frame()
 assert.equal(+sl.max,34)
 assert.equal(get('#pose').children.length,0)
 sl.value=19;sl.oninput();frame()
 assert(!order.hidden);assert.equal(+sl.value,16.85)
 for(let mode of ['#cast','#stay']){
   get(mode).onclick();frame();assert(order.hidden)
   sl.value='27';sl.oninput();frame()
   console.log('Result at 27 s',get('#detail').textContent)
   sl.value='34';sl.oninput();frame()
   let sentence=get('#detail').textContent
   console.log(mode,sentence);assert(sentence.includes(mode==='#stay'?'coordinates':'escapes'))
   get('#review').onclick();frame()
   assert(!order.hidden)
 }
 get('#cast').onclick();frame();get('#play').onclick();frame()
 for(const e of views){e.onclick();frame();assert.equal(gl.getError(),0)}
 let s=get('#sky'),at=(x,y)=>({clientX:x,clientY:y,pointerId:0})
 s.onpointerdown(at(360,240));s.onpointermove(at(200,300));s.onpointerup(at(200,300))
 s.onwheel({deltaY:-70,preventDefault(){}});frame()
 sl.value='8';sl.oninput();frame();assert.equal(+sl.value,8)
 get('#play').onclick();frame();frame();assert(+sl.value>8);get('#play').onclick();frame()
 assert.equal(gl.getError(),0)
 console.log('10 scenes, 27 pose cues, 2 branches, 4 camera controls, drag, zoom, scrub, playback OK')
})().catch(e=>{console.error(e);process.exitCode=1})

