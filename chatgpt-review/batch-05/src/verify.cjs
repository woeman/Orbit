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
   assert.equal(get('#phase').children.length,i===4?4:3)
   let snapshot=gl.read(),center=(Math.floor(H/2)*W+W/2)*4
   assert(snapshot.some((x,k)=>k%4===0&&x>150))
   for(let cue of get('#phase').children){
    cue.onclick();frame();assert.equal(cue['aria-pressed'],'true')
   }
 }
 for(const e of views){e.onclick();frame();assert.equal(gl.getError(),0)}
 let s=get('#sky'),at=(x,y)=>({clientX:x,clientY:y,pointerId:0})
 s.onpointerdown(at(360,240));s.onpointermove(at(200,300));s.onpointerup(at(200,300))
 s.onwheel({deltaY:-70,preventDefault(){}});frame()
 const r=get('#timeline');r.value='8';r.oninput();frame();assert.equal(+r.value,8)
 get('#play').onclick();frame();assert(+r.value>8);get('#play').onclick();frame()
 assert.equal(gl.getError(),0)
 console.log('5 scenes, 16 pose cues, 4 camera controls, drag, zoom, scrub, playback OK')
})().catch(e=>{console.error(e);process.exitCode=1})

