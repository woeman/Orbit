const fs=require('fs'),sharp=require('sharp'),egl=require(process.env.QUICK?'../native/quickblit.cjs':process.platform==='darwin'?'../native/egl.cjs':'./egl.cjs')
const {ImageData,createCanvas,GlobalFonts,loadImage}=require('@napi-rs/canvas')
process.chdir(require('path').resolve(__dirname,'..'))
fs.mkdirSync('proof',{recursive:true})
for(let [f,n] of [['DMMono_400Regular','DMMono'],['DMSans_400Regular','DMSans'],['BarlowCondensed_700Bold','Barlow']])GlobalFonts.registerFromPath('src/'+f+'.woff',n)
const rawJS=['reader','graphics','combat','rival','game','scene','vectors','panel','galaxy','saturn','strategy','chart','mission','dock'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')
const js=process.env.QUICK?require('../native/cached.cjs')(rawJS):rawJS
const {campaign,commandVoyage,advanceVoyage,drawVoyage,createChart,models,makeGraphics,readAsset,snapshot,mix,ease,cellPosition}=new Function(js+';return {campaign,commandVoyage,advanceVoyage,drawVoyage,createChart,models,makeGraphics,readAsset,snapshot,mix,ease,cellPosition}')()
const W=+(process.env.W||1280),H=+(process.env.H||720),canvas=createCanvas(W,H),g=canvas.getContext('2d')
const chart=createChart(createCanvas)
// A recording of the first Convoy run. Open on a completed Enceladus battle.
// Negative times reproduce the events before the cut. No battle state is injected.
const stages=[[-35,'run'],[-33,'relay'],[-32,'fly'],[-30,'cell:113'],[-29,'echo:7'],[-28,'unit:0'],[-27,'cloak'],[-26,'pause'],
  [1.5,'return'],[6.5,'fly'],[7.5,'cell:113'],[8.17,'echo:7'],[8.81,'unit:0'],[9.3,'cloak'],[9.92,'speed'],[10.52,'pause'],
  [18.86,'return'],[20.25,'patch'],[21.46,'strike'],[23.88,'fly'],[24.85,'cell:113'],[25.5,'echo:7'],[26.11,'unit:0'],[26.60,'cloak'],[27.1,'pause'],
  [40.43,'return']]
function playhead(t){
 const M=campaign()
 let last=-36
 for(const [s,key] of stages){
  if(s>t)break
  advanceVoyage(M,s-last);last=s
  commandVoyage(M,key)
 }
 advanceVoyage(M,t-last)
 if(process.env.PLAIN||process.env.PROOF){
  M.transition=null;return M
 }
 if(M.mode==='dock'){
  M.dock.directed=M.dock.kit.leg===2?-1.03+.223*M.dock.clock:-.28-.191*M.dock.clock
 }
 if(M.mode==='field'){
  const G=M.flight,b=G.time
  if(G.phase==='result'||!G.battle)return M
  const q=snapshot(G,b)
  if(G.kit.leg===2){
   if(b>=2&&b<10.15){
    G.cine={target:mix(q[0].p,q[6].p,.24),yaw:-1.67+.10*b,pitch:.37+.13*Math.sin(.46*b),dist:11.2+.14*b,strength:1}
   }else if(b>=10.15&&b<13.43){
    G.cine={target:mix(q[3].p,q[7].p,.67),yaw:1.45,pitch:-.23,dist:14,strength:1}
   }
  }else if(G.kit.leg===3){
   if(b>=1.35&&b<6.23){
    G.cine={target:mix(q[3].p,q[7].p,.26),yaw:.19+.158*b,pitch:.62-.06*b,dist:10.4+b*.6,strength:1}
   }else if(b>=6.23&&b<9.01){
    G.cine={target:mix(q[0].p,q[5].p,.31),yaw:-1.04,pitch:.24,dist:13,strength:1}
   }else if(b>=9.01&&b<11.81){
    G.cine={target:mix(q[3].p,q[7].p,.65),yaw:2.43-.11*(b-9.01),pitch:.4,dist:12.4,strength:1}
   }
  }
 }
 return M
}
;(async()=>{
 let gl=egl(W,H),R=makeGraphics(gl)
 async function texture(bytes){
  let {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  return R.tex(info.width,info.height,new Uint8Array(data))
 }
 let dawn=await texture('src/dawn.jpg'),atlas=await loadImage('src/fleet.png')
 let A=[]
 for(let [j,name] of models.entries()){

  let b=fs.readFileSync('models/'+name+'.glb')
  A[j]=await readAsset(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),texture,R.mesh)
 }
 console.error('Loaded',gl.getParameter(gl.RENDERER))

 function render(t){
   const M=playhead(t)
   let S=drawVoyage(g,W,H,M,chart,atlas,s=>{
     R.frame(s,A,dawn)
     let raw=gl.read()
     if(gl.getError())throw Error('GL error')
     g.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset,raw.length),W,H),0,0)
   })
   if(process.env.PLAIN||process.env.PROOF)return
   for(let [time,key] of stages){
     if(t<time-.3||t>time+.28)continue
     let p=S.targets?.find(a=>a.key===key)?.at
     let btn=S.buttons.filter(a=>a.key===key).at(-1)
     if(btn)p=[btn.x+btn.w*.68,btn.y+btn.h*.54]
     if(key.startsWith('echo:')&&M.flight&&S.project)p=S.orbs?.find(a=>a.a.id===+key.slice(5))?.at||S.project(cellPosition(M.flight.fleet[+key.slice(5)].c))
     if(!p)continue
     let u=t-time,alpha=ease(-.3,-.09,u)*(1-ease(.04,.28,u)),q=ease(0,.28,u)
     g.save();g.scale(S.K,S.K);g.globalAlpha=alpha
     g.beginPath();g.arc(p[0],p[1],10+q*22,0,Math.PI*2);g.strokeStyle='#ffbd74';g.lineWidth=2.2;g.stroke()
     g.beginPath();g.arc(p[0],p[1],5.7,0,Math.PI*2);g.fillStyle='#fff4d1';g.strokeStyle='#202226';g.fill();g.stroke();g.restore()
   }
   g.fillStyle='rgba(1,6,14,'+Math.max(1-ease(0,.51,t),ease(42.3,43,t))+')';g.fillRect(0,0,W,H)
 }
 let args=process.argv.slice(2)
 if(args[0]==='jpg'){
   const dir=process.env.OUT||'frames',fps=Number(process.env.FPS||12)
   fs.mkdirSync(dir,{recursive:true})
   const start=Date.now()
   for(let i=Number(args[1]||0);i<Number(args[2]||fps*43);i++){
     render(i/fps)
     fs.writeFileSync(dir+'/'+String(i).padStart(4,'0')+'.jpg',canvas.toBuffer('image/jpeg',94))
     if(i%12===0)console.log(i,((Date.now()-start)*.001).toFixed(1))
   }
   return
 }
 if(args[0]==='all'){
   const start=Date.now()
   for(let f=+(args[1]||0);f<+(args[2]||1032);f++){
    render(f/24)
    if(!process.stdout.write(Buffer.from(canvas.data())))await new Promise(ok=>process.stdout.once('drain',ok))
    if(f%24===0)console.error(f,((Date.now()-start)/1000).toFixed(2))
   }
 }else for(let t of args){
   const start=Date.now();render(+t);console.log(t,Date.now()-start);fs.writeFileSync('proof/'+(process.env.PREFIX||'frame')+'-'+t+'.jpg',canvas.toBuffer('image/jpeg',96))
 }
})().catch(e=>{console.error(e);process.exit(1)})
