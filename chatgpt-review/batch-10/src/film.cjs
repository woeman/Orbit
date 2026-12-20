const fs=require('fs'),sharp=require('sharp'),egl=require('./egl.cjs')
const {ImageData,createCanvas,GlobalFonts,loadImage}=require('@napi-rs/canvas')
process.chdir(require('path').resolve(__dirname,'..'))
fs.mkdirSync('proof',{recursive:true})
for(let [f,n] of [['DMMono_400Regular','DMMono'],['DMSans_400Regular','DMSans'],['BarlowCondensed_700Bold','Barlow']])GlobalFonts.registerFromPath('src/'+f+'.woff',n)
const js=['reader','graphics','combat','game','scene','vectors','panel','galaxy','saturn','strategy','chart','mission','dock'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')
const {campaign,commandVoyage,advanceVoyage,drawVoyage,createChart,models,makeGraphics,readAsset,snapshot,mix,ease,cellPosition}=new Function(js+';return {campaign,commandVoyage,advanceVoyage,drawVoyage,createChart,models,makeGraphics,readAsset,snapshot,mix,ease,cellPosition}')()
const W=+(process.env.W||1280),H=+(process.env.H||720),canvas=createCanvas(W,H),g=canvas.getContext('2d')
const chart=createChart(createCanvas)
const stages=[[1.5,'time'],[2,'speed'],[2.6,'speed'],[3.04,'site:0'],[5.4,'yard'],[6.22,'map'],
 [7.62,'site:1'],[7.95,'send'],[9.94,'site:2'],[10.5,'send'],[12.07,'mask'],[13.06,'site:3'],[13.66,'send'],
 [19.14,'plate'],[21.64,'fly'],[23.45,'cell:113'],[25,'echo:7'],[26.25,'echo:5'],[26.76,'unit:0'],[27.41,'cloak'],[28,'pause'],[44.85,'return']]
function playhead(t){
 const M=campaign(); M.map.film=true
 let last=0
 // Include exact command instants, independent of output frame rate.
 for(let [s,key] of stages){
   if(s>t)break
   advanceVoyage(M,s-last);last=s
   commandVoyage(M,key)
 }
 advanceVoyage(M,t-last)
 if(M.dock){
   // Earliest frame with all three havens active, interpolated between orders.
   const start=15.41
   if(t<21.64){
     M.dock.clock=Math.max(0,t-start)
     if(t>=19.14)M.dock.lastLook=19.14-start
     M.transition.start=start
   }
 }
 const G=M.flight
 if(process.env.PLAIN){
   M.transition=null;M.map.film=false
   if(process.env.LOOK&&M.mode==='dock')commandVoyage(M,process.env.LOOK)
   return M
 }
 if(M.mode==='map'){
   M.map.yaw=.13*Math.sin(.28*t);M.map.zoom=1+.081*Math.sin(.36*t)
   if(t>44.8)M.map.zoom=.96-.11*ease(44.8,48,t)
 }
 if(M.mode==='dock')M.dock.directed=t<19.14?-1.2+.76*ease(15.3,19.91,t):-.86-.47*ease(19,21.76,t)
 if(M.mode==='field'){
  G.yaw=-.63+.43*ease(21.7,25.3,t);G.pitch=.49-.29*ease(21.7,27.4,t)
  if(t>=28){
   let u=G.time,F=snapshot(G,u),p=i=>F[i].p
   G.yaw=-.2+1.33*ease(.16,12.6,u);G.pitch=.2+.41*ease(.21,8.5,u)-.63*ease(8,14.8,u)
   let x=ease(.16,1.44,u)*(1-ease(3.14,4.53,u)),y=ease(4.76,5.99,u)*(1-ease(7.97,9.2,u)),z=ease(9.78,11.93,u)*(1-ease(14.63,15.52,u))
   if(x+y+z>0){
    let pos=p(3),dist=8.45,yaw=-.87+1.83*ease(0,4.55,u),pitch=.48
    if(y>0){pos=mix(p(0),p(5),.58);dist=10.98;yaw=-1.26+.89*ease(4.5,9.3,u);pitch=-.34}
    if(z>0){pos=mix(p(3),p(7),.63);dist=14.42-4.4*ease(10,14.75,u);yaw=.66+1.19*ease(9.7,15,u);pitch=-.18+.56*ease(10.1,15,u)}
    G.cine={target:pos,yaw,pitch,dist,strength:x+y+z}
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
   if(process.env.PLAIN)return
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
   g.fillStyle='rgba(1,6,14,'+Math.max(1-ease(0,.51,t),ease(47.29,48,t))+')';g.fillRect(0,0,W,H)
 }
 let args=process.argv.slice(2)
 if(args[0]==='all'){
   const start=Date.now()
   for(let f=+(args[1]||0);f<+(args[2]||1152);f++){
    render(f/24)
    if(!process.stdout.write(Buffer.from(canvas.data())))await new Promise(ok=>process.stdout.once('drain',ok))
    if(f%24===0)console.error(f,((Date.now()-start)/1000).toFixed(2))
   }
 }else for(let t of args){
   render(+t);fs.writeFileSync('proof/'+(process.env.PREFIX||'frame')+'-'+t+'.jpg',canvas.toBuffer('image/jpeg',96))
 }
})().catch(e=>{console.error(e);process.exit(1)})


