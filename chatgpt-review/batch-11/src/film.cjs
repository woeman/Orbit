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
// Quick duel. Every decision goes through the player command dispatcher.
const stages=[[.7,'duel'],[3.84,'next'],[6.94,'next'],[9.84,'relay'],[11.5,'fly'],
 [12.94,'cell:113'],[13.82,'echo:7'],[14.85,'echo:5'],[15.66,'unit:0'],[16.14,'cloak'],[17,'pause']]
function playhead(t){
 const M=campaign()
 let last=0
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
   M.dock.directed=M.dock.look==='rival'?-.17:-.75
 }
 if(M.mode==='field'){
  const G=M.flight
  if(G.time>=1.7&&G.time<6.1){
    const near=snapshot(G,3.8)[3].p
    G.cine={target:near,yaw:-.74,pitch:.35,dist:16.4,strength:1}
  }else if(G.time>=6.1&&G.time<10.8){
    const q=snapshot(G,8.6)
    G.cine={target:mix(q[0].p,q[5].p,.58),yaw:-1.12,pitch:.03,dist:14.6,strength:1}
  }else if(G.time>=10.8&&G.time<=G.battle.duration+.83){
    const q=snapshot(G,G.battle.duration-.8)
    G.cine={target:mix(q[3].p,q[7].p,.62),yaw:1.44,pitch:.44,dist:14.6,strength:1}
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
   g.fillStyle='rgba(1,6,14,'+Math.max(1-ease(0,.51,t),ease(35.3,36,t))+')';g.fillRect(0,0,W,H)
 }
 let args=process.argv.slice(2)
 if(args[0]==='jpg'){
   const dir=process.env.OUT||'frames',fps=Number(process.env.FPS||12)
   fs.mkdirSync(dir,{recursive:true})
   const start=Date.now()
   for(let i=Number(args[1]||0);i<Number(args[2]||fps*36);i++){
     render(i/fps)
     fs.writeFileSync(dir+'/'+String(i).padStart(4,'0')+'.jpg',canvas.toBuffer('image/jpeg',94))
     if(i%12===0)console.log(i,((Date.now()-start)*.001).toFixed(1))
   }
   return
 }
 if(args[0]==='all'){
   const start=Date.now()
   for(let f=+(args[1]||0);f<+(args[2]||864);f++){
    render(f/24)
    if(!process.stdout.write(Buffer.from(canvas.data())))await new Promise(ok=>process.stdout.once('drain',ok))
    if(f%24===0)console.error(f,((Date.now()-start)/1000).toFixed(2))
   }
 }else for(let t of args){
   const start=Date.now();render(+t);console.log(t,Date.now()-start);fs.writeFileSync('proof/'+(process.env.PREFIX||'frame')+'-'+t+'.jpg',canvas.toBuffer('image/jpeg',96))
 }
})().catch(e=>{console.error(e);process.exit(1)})
