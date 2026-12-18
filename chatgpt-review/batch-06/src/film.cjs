const fs=require('fs'),sharp=require('sharp'),egl=require('./egl.cjs');
const {ImageData,createCanvas,GlobalFonts}=require('@napi-rs/canvas');
for(let [f,n] of [['DMMono_400Regular','DMMono'],['DMSans_400Regular','DMSans'],['BarlowCondensed_700Bold','Barlow']])GlobalFonts.registerFromPath('src/'+f+'.woff',n)
const {models,makeGraphics,readAsset,arrange,overlay}=new Function(['reader','graphics','design'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+';return {models,makeGraphics,readAsset,arrange,overlay}')()
const W=+(process.env.W||1280),H=+(process.env.H||720),c=createCanvas(W,H),ctx=c.getContext('2d');
;(async()=>{
 let gl=egl(W,H),R=makeGraphics(gl)
 async function texture(bytes){
  let {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  return R.tex(info.width,info.height,new Uint8Array(data))
 }
 const dawn=await texture('src/dawn.jpg')
 let A=[]
 for(let name of models){
  let b=fs.readFileSync('models/'+name+'.glb');
  A.push(await readAsset(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),texture,R.mesh))
 }
 console.error('Loaded',gl.getParameter(gl.RENDERER),A.map(a=>a.duration))
 function render(t){
  let start=[0,6,12,16,22,28],k=start.filter(q=>t>=q).length-1,i=[0,1,2,3,4,9][k],dt=t-start[k]
  let S=arrange(W,H,i,dt*(i===2?1.5:1),0,0,1,"orbit",false,!!process.env.HOLD)
  S.clock=t;S.elapsed=dt;S.span=[6,6,4,6,6,34][k]
  R.frame(S,A,dawn)
  let raw=gl.read()
  if(gl.getError())throw Error('GL error')
  ctx.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset,raw.length),W,H),0,0)
  if(!process.env.CLEAN)overlay(ctx,S,true)
 }
 let args=process.argv.slice(2);if(args[0]==='all'){
 const st=Date.now();for(let f=+(args[1]||0);f<+(args[2]||1488);f++){
   render(f/24);
   if(!process.stdout.write(Buffer.from(c.data())))await new Promise(ok=>process.stdout.once('drain',ok))
   if(f%24===0)console.error(f,((Date.now()-st)/1000).toFixed(2))
 }
 }else for(let t of args){
   render(+t);fs.writeFileSync('proof/'+(process.env.HOLD?'hold':'frame')+'-'+t+'.jpg',c.toBuffer('image/jpeg',97))
 }
})().catch(e=>{console.error(e);process.exit(1)})


