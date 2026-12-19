const fs=require('fs'),sharp=require('sharp'),egl=require('./egl.cjs')
const {ImageData,createCanvas,GlobalFonts,loadImage}=require('@napi-rs/canvas')
process.chdir(require('path').resolve(__dirname,'..'))
fs.mkdirSync('proof',{recursive:true})
for(let [f,n] of [['DMMono_400Regular','DMMono'],['DMSans_400Regular','DMSans'],['BarlowCondensed_700Bold','Barlow']])GlobalFonts.registerFromPath('src/'+f+'.woff',n)
const {models,makeGraphics,readAsset,scene,overlay,sortie,order,advance,cellPosition,mix,add,scale,ease,snapshot}=new Function(['reader','graphics','combat','game','scene','vectors','panel'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+';return {models,makeGraphics,readAsset,scene,overlay,sortie,order,advance,cellPosition,mix,add,scale,ease,snapshot}')()
const W=+(process.env.W||1280),H=+(process.env.H||720),canvas=createCanvas(W,H),g=canvas.getContext('2d')
const stages=[[1.52,'cell'],[3,'echo:7'],[4.5,'echo:5'],[5.72,'unit:0'],[6.75,'cloak'],[9,'pause']]
const findKey=(G,key)=>key==='cell'?'cell:'+G.cells.findIndex(c=>c.l===2&&c.lon===-15&&c.lat===15):key
function playhead(t){
 let G=sortie(),last=0
 // Final approach is played at the game's half speed to show the incoming shot.
 const at=t<=24.5?t:t<27.4?24.5+(t-24.5)*.5:t-1.45
 for(let [time,key] of stages){
  if(time>at)break
  advance(G,time-last);last=time;order(G,findKey(G,key))
 }
 advance(G,at-last)
 if(t>=24.5&&t<27.4)G.speed=.5
 if(t>=32.2){
  G=sortie(10);advance(G,t);G.yaw=-.6+1.6*ease(31.75,36.34,t)
  G.pitch=.47-.59*ease(32,36,t); G.deck=1
 }else if(t<9){
   G.yaw=-.45+.25*ease(-.7,4.9,t);G.pitch=.34-.21*ease(4.9,9,t)
 }else{
   let u=G.time,F=snapshot(G,u),p=i=>F[i].p
   G.yaw=-.2+1.63*ease(.21,14.6,u);G.pitch=.13+.52*ease(.21,8.5,u)-.56*ease(9,16.8,u)
   let x=ease(.26,1.84,u)*(1-ease(3.01,4.26,u)),y=ease(4.43,5.9,u)*(1-ease(7.88,9.02,u)),z=ease(11.0,13.61,u)*(1-ease(17.65,18.51,u))
   if(x+y+z>0){
    let pos=p(3),dist=10.5,yaw=-.76+1.64*ease(0,4.3,u),pitch=.37
    if(y>0){pos=mix(p(4),p(5),.56);dist=10.35;yaw=-1+.83*ease(4.1,9,u);pitch=-.23}
    if(z>0){pos=mix(p(3),p(7),.68);dist=14.25-4*ease(12,17.6,u);yaw=.41+1.14*ease(11,18,u);pitch=-.11+.36*ease(11,18,u)}
    G.cine={target:pos,yaw,pitch,dist,strength:x+y+z}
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
   g.fillStyle='rgba(1,6,14,'+Math.max(1-ease(0,.45,t),ease(31.66,32.17,t)*(1-ease(32.2,32.7,t)),ease(35.23,36,t))+')';g.fillRect(0,0,W,H)
  }
 }
 let args=process.argv.slice(2)
 if(args[0]==='all'){
   const start=Date.now()
   for(let f=+(args[1]||0);f<+(args[2]||864);f++){
    render(f/24)
    if(!process.stdout.write(Buffer.from(canvas.data())))await new Promise(ok=>process.stdout.once('drain',ok))
    if(f%24===0)console.error(f,((Date.now()-start)/1000).toFixed(2))
   }
 }else for(let t of args){
   render(+t);fs.writeFileSync('proof/'+(process.env.PREFIX||'frame')+'-'+t+'.jpg',canvas.toBuffer('image/jpeg',96))
 }
})().catch(e=>{console.error(e);process.exit(1)})

