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
const html=fs.readFileSync('dist/Orbit-First-Contact.html','utf8')
const code=html.split('<script>')[1].split('</script>')[0].split('launch().catch(')[0]
const run=new Function('document','window','createImageBitmap','requestAnimationFrame','devicePixelRatio','innerWidth','innerHeight','matchMedia',code+';return launch()')
;(async()=>{
 await run(document,node(),createImageBitmap,f=>{request=f},1,W,H,()=>({matches:true}))
 assert(get('#load').hidden)
 for(let i=0;i<5;i++){
   nav[i].onclick();frame();console.log(i,get('h1').textContent)
   assert.equal(nav[i]['aria-pressed'],'true')
   assert(!html.includes('id="phase"'))
   let snapshot=gl.read(),center=(Math.floor(H/2)*W+W/2)*4
   assert(snapshot.some((x,k)=>k%4===0&&x>150))
   const times=[[1,2.25,3.85],[.25,1.6,4.2],[.3,3.3,5.4],[.14,2.67,3.89],[1.65,5.7,9.1,11.75]]
   const observed=new Set()
   for(let when of times[i]){
     let slider=get('#timeline')
     slider.value=when;slider.oninput();frame()
     assert.equal(+slider.value,when)
     assert.equal(get('#play').textContent,'Play')
     observed.add(get('#detail').textContent)
   }
   assert.equal(observed.size,times[i].length)
 }
 for(const e of views){e.onclick();frame();assert.equal(gl.getError(),0)}
 let s=get('#sky'),at=(x,y)=>({clientX:x,clientY:y,pointerId:0})
 s.onpointerdown(at(360,240));s.onpointermove(at(200,300));s.onpointerup(at(200,300))
 s.onwheel({deltaY:-70,preventDefault(){}});frame()
 const r=get('#timeline');r.value='8';r.oninput();frame();assert.equal(+r.value,8)
 get('#play').onclick();frame();assert(+r.value>8);get('#play').onclick();frame()
 assert.equal(gl.getError(),0)
 console.log('5 scenes, 16 timestamp checks, 4 camera controls, drag, zoom, scrub, playback OK')
})().catch(e=>{console.error(e);process.exitCode=1})

