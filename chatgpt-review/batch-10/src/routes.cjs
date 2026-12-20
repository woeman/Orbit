// Side-by-side flight log using two deterministic runs of the same campaign.
// "node src/routes.cjs test" checks both runs without any rendering packages.
const fs=require('node:fs'),assert=require('node:assert/strict')
process.chdir(require('node:path').resolve(__dirname,'..'))
const names=['reader','graphics','combat','game','scene','vectors','panel','galaxy','saturn','strategy','chart','mission','dock']
const source=names.map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n')
const {campaign,advanceVoyage,commandVoyage,dockScene,makeGraphics,readAsset,models,camera,eyeDir,zero}=new Function(source+';return {campaign,advanceVoyage,commandVoyage,dockScene,makeGraphics,readAsset,models,camera,eyeDir,zero}')()
function run(quiet){
 const M=campaign(),act=(...list)=>list.forEach(k=>commandVoyage(M,k))
 const wait=t=>advanceVoyage(M,t)
 // Timings here are simulation seconds. Both flights visit the same stars.
 if(quiet){
  act('site:1','quiet','send','time');wait(9)
  act('site:2','send');wait(28)
  act('site:3','send');wait(10)
 }else{
  act('time');wait(12.9);act('yard');wait(10.2)
  act('site:1','send');wait(10.2);act('site:2','send')
  wait(6.25);act('mask');wait(6.35);act('site:3','send');wait(7)
 }
 assert.deepEqual(M.map.settled,[1,2,3]);assert.equal(M.mode,'dock')
 if(!quiet)act('plate')
 const kit=M.dock.kit
 act('fly','cell:113','echo:7','echo:5','unit:0','cloak','pause')
 wait(25);assert.equal(M.flight.phase,'result')
 assert(M.flight.battle.win);act('return')
 const outcome=M.summary
 assert.equal(outcome.hull,100)
 assert.equal(outcome.time,quiet?16.7:14.3);assert.equal(kit.deadline,quiet?23:17)
 const actual={...outcome,seconds:M.map.time,heat:Math.floor(M.map.heat),quiet}
 console.log(actual)
 return actual
}
const trips=[run(true),run(false)]
if(process.argv[2]==='test')process.exit(0)
const sharp=require('sharp'),egl=require('./egl.cjs'),{createCanvas,GlobalFonts,ImageData}=require('@napi-rs/canvas')
for(let [f,n] of [['DMMono_400Regular','DMMono'],['DMSans_400Regular','DMSans'],['BarlowCondensed_700Bold','Barlow']])GlobalFonts.registerFromPath('src/'+f+'.woff',n)
;(async()=>{
 const w=880,h=445,gl=egl(w,h),R=makeGraphics(gl)
 async function tex(bytes){
  const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  return R.tex(info.width,info.height,new Uint8Array(data))
 }
 const sky=await tex('src/dawn.jpg'),assets=[]
 for(const id of [2,5]){
  const b=fs.readFileSync('models/'+models[id]+'.glb')
  assets[id]=await readAsset(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),tex,R.mesh)
 }
 const W=1920,H=1250,canvas=createCanvas(W,H),g=canvas.getContext('2d')
 const bg='#040c16',ink='#fff1d9',teal='#86e6ee',warm='#ffac62',dim='#b3cad8',muted='#7892a8',line='#30485a'
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 function txt(str,x,y,size,c=ink,f='DMMono',a='left'){
   g.font=(f==='Barlow'?'700 ':'400 ')+size+'px '+f
   g.fillStyle=c;g.textAlign=a;g.textBaseline='middle';g.fillText(str,x,y)
 }
 rect(0,0,W,H,bg)
 g.save();g.translate(73,63);g.transform(1,0,-.31,1,0,0)
 for(let i=0;i<3;i++)rect(i*14,-17,10,34,[warm,'#ff755c',teal][i])
 txt('ORBIT',55,0,50,ink,'Barlow');g.restore()
 txt('10   /   UMBRA PASSAGE',319,64,21,warm)
 txt('FLIGHT LOG     /     ENCELADUS     /     SECTOR 009',1854,64,19,dim,'DMMono','right')
 rect(66,112,1788,2,line)
 txt('TWO ROUTES TO ORIS 17',65,178,78,ink,'Barlow')
 txt('NACRE 08     ›     VELUM 53     ›     ORIS 17',1854,183,22,dim,'DMMono','right')
 for(let j=0;j<2;j++){
  const f=trips[j],x=66+j*908,y=248,c=j?warm:teal
  rect(x,y,w,865,'#081625')
  const S=dockScene({dock:{look:f.wings?'wings':'escort',clock:1.7,yaw:0,pitch:0,lastLook:0,zoom:1}},w,h)
  S.cam=camera(eyeDir(-.76,.44),zero,j?15.8:13.3,w/h,j?.095:0,-.06,.515)
  S.i=j?6:1
  R.frame(S,assets,sky)
  let raw=gl.read();assert.equal(gl.getError(),0)
  g.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset,raw.length),w,h),x,y)
  let shade=g.createLinearGradient(0,y,0,y+h)
  shade.addColorStop(0,'#02101bed');shade.addColorStop(.33,'#02101b00');shade.addColorStop(.79,'#02101b00');shade.addColorStop(1,'#081625')
  rect(x,y,w,h,shade)
  rect(x,y,w,5,c)
  txt(j?'02    /    TWO SHIPYARDS':'01    /    ONE SHIPYARD',x+32,y+39,19,c)
  txt(j?'ARMED CROSSING':'QUIET CROSSING',x+32,y+87,51,ink,'Barlow')
  txt(f.heat+'% EXPOSURE',x+w-32,y+39,20,c,'DMMono','right')
  txt(j?'INTERCEPTOR    +    2 OUTRIDERS':'SOLO INTERCEPTOR',x+w-32,y+411,18,c,'DMMono','right')
  const a=x+32
  txt(j?'Send three direct flights. Release one decoy.':'Send three quiet flights. Stay below 50% exposure.',a,y+472,26,ink,'DMSans')
  txt(j?'Fit 30 points of armour. The escorts add 35% firepower.':'Hide the Freighter for 6s. Use its cloak for another 6s.',a,y+512,24,dim,'DMSans')
  rect(a,y+553,w-64,1,line)
  txt('TIME TO SILENCE THE LISTENER',a,y+595,18,dim)
  txt(f.time.toFixed(1)+'s',a,y+650,61,c,'Barlow')
  txt(f.deadline+'s limit',x+w-32,y+650,36,ink,'Barlow','right')
  const k=(w-64)/23
  rect(a,y+703,w-64,10,'#172b3b')
  rect(a,y+703,k*f.deadline,10,'#425566')
  rect(a,y+703,k*f.time,10,c)
  for(let i=0;i<=23;i++)rect(a+i*k-1,y+717,2,i%5===0?13:5,muted)
  rect(a+f.deadline*k-2,y+689,4,38,ink)
  txt(f.saved.toFixed(1)+'s to spare',a,y+795,35,ink,'Barlow')
  txt(f.hull+'% HULL    /    '+f.reserve+' CR LEFT',x+w-32,y+797,20,c,'DMMono','right')
 }
 rect(66,1159,1788,2,line)
 txt('BOTH RUNS',66,1202,20,warm)
 txt('Move the Interceptor to High, 15° W, 15° N. Mark the Listener and Remora. Cloak the Freighter.',264,1202,24,dim,'DMSans')
 fs.writeFileSync('Orbit-Route-Comparison.jpg',canvas.toBuffer('image/jpeg',97))
})().catch(e=>{console.error(e);process.exit(1)})
