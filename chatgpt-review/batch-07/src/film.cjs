const fs=require('fs'),sharp=require('sharp'),egl=require('./egl.cjs')
const {ImageData,createCanvas,GlobalFonts,loadImage}=require('@napi-rs/canvas')
process.chdir(require('path').resolve(__dirname,'..'))
fs.mkdirSync('proof',{recursive:true})
for(let [f,n] of [['DMMono_400Regular','DMMono'],['DMSans_400Regular','DMSans'],['BarlowCondensed_700Bold','Barlow']])GlobalFonts.registerFromPath('src/'+f+'.woff',n)
const {models,makeGraphics,readAsset,scene,overlay,sortie,order,advance,cellPosition,mix,add,scale,ease,snapshot}=new Function(['reader','graphics','combat','game','scene','vectors','panel'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+';return {models,makeGraphics,readAsset,scene,overlay,sortie,order,advance,cellPosition,mix,add,scale,ease,snapshot}')()
const W=+(process.env.W||1280),H=+(process.env.H||720),canvas=createCanvas(W,H),g=canvas.getContext('2d')
const stages=[[1.18,'level:3'],[2.62,'cell'],[4.31,'unit:0'],[5.63,'cloak'],[8.0,'echo:7'],[10.5,'echo:5'],[12,'pause'],[31,'retry'],[31.16,'map:1'],[34,'level:3'],[35.42,'cell'],[37.11,'slice'],[38.55,'slice']]
function findKey(G,key){
 if(key==='cell')return 'cell:'+G.cells.findIndex(c=>c.l===3&&c.col===(G.hex?2:2)&&c.row===1)
 return key
}
function playhead(t){
 let G=sortie(),last=0
 for(let [time,key] of stages){
  if(time>t)break
  advance(G,time-last);last=time;order(G,findKey(G,key))
 }
 advance(G,t-last)
 if(t>31.16)G.yaw=-.21+.76*ease(31.16,34.02,t)-.64*ease(35.9,39.9,t)
 if(t>12&&t<29.25){
  let u=G.time,F=snapshot(G,u),p=i=>add(F[i].p,[0,.2,0])
  let x=ease(.28,2.02,u)*(1-ease(3.75,5.3,u)),y=ease(5.3,6.55,u)*(1-ease(7.66,8.8,u)),z=ease(10.53,13.41,u)*(1-ease(16.12,17.2,u))
  if(x+y+z>0){
   let pos=mix(p(3),p(7),.56),dist=13.5,yaw=-.38+.68*ease(0,5.42,u)
   if(y>0){pos=mix(p(4),p(5),.56);dist=11.35;yaw=-.7+.87*ease(5.22,8.97,u)}
   if(z>0){pos=mix(p(3),p(7),.72);dist=12.9-2.4*ease(11,16,u);yaw=.31-.85*ease(11,17.2,u)}
   G.cine={target:pos,yaw,pitch:z?.14:.25,dist,strength:x+y+z}
  }
 }
 return G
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
  if(j===2)continue
  let b=fs.readFileSync('models/'+name+'.glb')
  A[j]=await readAsset(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),texture,R.mesh)
 }
 console.error('Loaded',gl.getParameter(gl.RENDERER))
 function render(t){
  let G=playhead(t),S=scene(G,W,H)
  if(process.env.PLAIN){G.cine=null;S=scene(G,W,H)}
  R.frame(S,A,dawn)
  let raw=gl.read()
  if(gl.getError())throw Error('GL error')
  g.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset,raw.length),W,H),0,0)
  overlay(g,S,G,atlas)
  if(!process.env.PLAIN){
   for(let [time,key] of stages){
    if(t<time-.64||t>time+.49||key==='retry'||key==='map:1')continue
    key=findKey(G,key)
    let p=S.targets.find(a=>a.key===key)?.at
    let btn=S.buttons.find(a=>a.key===key)
    if(btn)p=[btn.x+btn.w*.75,btn.y+btn.h*.53]
    if(key.startsWith('echo:'))p=S.orbs.find(a=>a.a.id===+key.split(':')[1])?.at||S.project(add(cellPosition(G.fleet[+key.slice(5)].c),[0,.2,0]))
    if(!p)continue
    let u=t-time,alpha=ease(-.63,-.25,u)*(1-ease(.08,.45,u)),q=ease(0,.48,u)
    g.save();g.scale(S.K,S.K);g.globalAlpha=alpha
    g.beginPath();g.arc(p[0],p[1],9+q*26,0,Math.PI*2);g.strokeStyle='#ffce90';g.lineWidth=2.4;g.stroke()
    g.beginPath();g.arc(p[0],p[1],6,0,Math.PI*2);g.fillStyle='#fff4d1';g.strokeStyle='#202226';g.fill();g.stroke();g.restore()
   }
   g.fillStyle='rgba(1,6,14,'+Math.max(1-ease(0,.45,t),ease(30.48,31,t)*(1-ease(31.18,31.81,t)),ease(39.37,40,t))+')';g.fillRect(0,0,W,H)
  }
 }
 let args=process.argv.slice(2)
 if(args[0]==='all'){
   const start=Date.now()
   for(let f=+(args[1]||0);f<+(args[2]||960);f++){
    render(f/24)
    if(!process.stdout.write(Buffer.from(canvas.data())))await new Promise(ok=>process.stdout.once('drain',ok))
    if(f%24===0)console.error(f,((Date.now()-start)/1000).toFixed(2))
   }
 }else for(let t of args){
   render(+t);fs.writeFileSync('proof/'+(process.env.PREFIX||'frame')+'-'+t+'.jpg',canvas.toBuffer('image/jpeg',96))
 }
})().catch(e=>{console.error(e);process.exit(1)})
