const $=s=>document.querySelector(s),one=(s,fn)=>$(s).addEventListener('click',fn);
async function launch(){
 let sky=$('#sky'),hud=$('#hud'),ctx=hud.getContext('2d'),gl=sky.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL 2 is unavailable. Open the MP4 for the full sequence.')
 let R=makeGraphics(gl);
 async function unpack(chunk){
  if(typeof chunk==='string'){
    if(location.protocol==='file:')throw Error('This repository copy loads adjacent models over HTTP. Use the self-contained Drive edition for offline viewing.')
    const response=await fetch(chunk)
    if(!response.ok)throw Error('Could not load '+chunk)
    return await response.arrayBuffer()
  }
  let [size,str]=chunk,chars=new Uint8Array(128),bytes=new Uint8Array(str.length/5*4)
  for(let i=0;i<abc.length;i++)chars[abc.charCodeAt(i)]=i
  let j=0;for(let i=0;i<str.length;){
   let x=0;for(let k=0;k<5;k++)x=x*85+chars[str.charCodeAt(i++)]
   bytes[j++]=x>>>24;bytes[j++]=(x>>>16)&255;bytes[j++]=(x>>>8)&255;bytes[j++]=x&255
  }
  let stream=new Blob([bytes.subarray(0,size)]).stream().pipeThrough(new DecompressionStream('gzip'))
  return await new Response(stream).arrayBuffer()
 }
 async function load(bytes,mime){
   const im=await createImageBitmap(new Blob([bytes],{type:mime}),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
   let el=document.createElement('canvas');el.width=im.width;el.height=im.height;let c=el.getContext('2d');c.drawImage(im,0,0);im.close()
   let pix=c.getImageData(0,0,el.width,el.height);return R.tex(el.width,el.height,new Uint8Array(pix.data.buffer))
 }

 const dawn=await load(await unpack(payload[0]),'image/jpeg')
 const atlas=await createImageBitmap(new Blob([await unpack(payload[1])],{type:'image/png'}))
 const A=[]
 let progress=$('#load progress')
 for(let [j,m] of models.entries()){
  if(j===2)continue
  $('#load code').textContent='Preparing '+m.replace('-',' ')+'…'
  A[j]=await readAsset(await unpack(payload[j+2]),load,R.mesh)
  progress.value=j+1
 }
 await document.fonts.ready
 const G=sortie(),audio=makeAudio(),field=$('#field')
 G.linked=window.name==='OrbitConvoy'&&window.parent!==window
 const output=$('#announce'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 G.audio=(key,pan)=>{
   if(key==='switch'){
    const ok=audio.enable(G.sound)
    if(G.sound&&!ok){G.sound=false;note(G,'Sound unavailable.')}
    if(ok)audio.play('pick')
   }else if(G.sound)audio.play(key,pan)
 }
 let S,last=0,dirty=true,prev=0,busy=false,keyboard=false,drag=false
 let budget=1600000,frames=[],downs=new Map()
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
 function resize(){
  let w=field.clientWidth||innerWidth,h=field.clientHeight||innerHeight
  let s=Math.min(devicePixelRatio||1,1950/w,1680/h,Math.sqrt(budget/(w*h)))
  let W=Math.max(2,Math.round(w*s)),H=Math.max(2,Math.round(h*s))
  if(sky.width!==W||sky.height!==H){sky.width=hud.width=W;sky.height=hud.height=H}
  dirty=true
 }
 function focusable(){
  let list=[...S.buttons]
  if(!S.modal){
   for(let u of S.picks)if(u.key.startsWith('echo:')){
     const a=G.fleet[+u.key.slice(5)]
     list.push({...u,label:levels[a.c.l]+' signal, '+a.signal+' bars'})
   }
   for(let v of S.targets){
    let c=G.cells[+v.key.slice(5)]
    if(S.live||!G.fleet.some(u=>u.c===c))list.push({...v,label:'Move '+shipNames[G.pick]+' to '+c.key})
   }
  }
  return list
 }
 function draw(){
   S=scene(G,sky.width,sky.height)
   R.frame(S,A,dawn)
   ctx.clearRect(0,0,hud.width,hud.height);overlay(ctx,S,G,atlas)
   if(keyboard&&G.focus){
     const f=focusable().find(b=>b.key===G.focus)
     if(f){
       ctx.save();ctx.scale(S.K,S.K);ctx.strokeStyle='#fff1b7';ctx.lineWidth=2
       if(f.at){ctx.beginPath();ctx.arc(f.at[0],f.at[1],19,0,Math.PI*2);ctx.stroke()}
       else ctx.strokeRect(f.x-3,f.y-3,f.w+6,f.h+6)
       ctx.restore()
     }
   }
   dirty=false
 }
 function invoke(key){
   if(!key)return
   if(key==='return'&&G.linked&&G.phase==='result'&&G.battle.win){
     window.parent.postMessage({type:'orbit-convoy',hp:Math.ceil(G.battle.frames.at(-1)[0].hp)},'*')
     return
   }
   order(G,key);G.focus='';G.hover='';dirty=true
   output.textContent=G.help?'Protect the Freighter. Scan two echoes. Stop the Listener in twenty seconds.':G.phase==='result'?G.battle.reason:G.toastEnd>G.clock?G.toast:shipNames[G.pick]+', '+levels[G.deck]+' selected. '+G.pings+' scans.'
 }
 const coords=e=>{
   let r=sky.getBoundingClientRect()
   return [(e.clientX-r.left)*S.W/r.width,(e.clientY-r.top)*S.H/r.height]
 }
 const gap=()=>{let [a,b]=[...downs.values()];return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
 const zoom=f=>{G.zoom=clamp(G.zoom*f,.68,G.cam==='follow'?1.85:2.65);dirty=true}
 sky.onpointerdown=e=>{
   if(e.button!==0||!S)return
   const [x,y]=coords(e)
   keyboard=false;G.focus='';dirty=true
   if(downs.size===0)drag=false
   sky.setPointerCapture(e.pointerId);downs.set(e.pointerId,{x,y,x0:x,y0:y,key:targetAt(S,x,y)})
   if(downs.size>1)drag=true
 }
 sky.onpointermove=e=>{
   if(!S)return
   let [x,y]=coords(e),o=downs.get(e.pointerId)
   if(!o){
     const key=targetAt(S,x,y)
     if(G.hover!==key){G.hover=key;dirty=true}
     sky.style.cursor=key?'pointer':S.modal?'default':'grab'
     return
   }
   const two=downs.size===2,base=two?gap():1,dx=x-o.x,dy=y-o.y
   o.x=x;o.y=y
   if(S.modal)return
   if(two){zoom(gap()/base);return}
   if(Math.hypot(x-o.x0,y-o.y0)>7)drag=true
   if(drag&&!S.buttons.some(b=>b.key===o.key)){
     if(G.cam==='top')G.cam='orbit'
     G.yaw-=dx*.006;G.pitch=clamp(G.pitch+dy*.005,-1.558,1.558)
     G.hover='';sky.style.cursor='grabbing';dirty=true
   }
 }
 sky.onpointerup=e=>{
   let o=downs.get(e.pointerId);downs.delete(e.pointerId)
   if(!o)return
   let p=coords(e)
   if(!drag&&Math.hypot(p[0]-o.x0,p[1]-o.y0)<13)invoke(o.key)
   if(!downs.size){drag=false;sky.style.cursor='grab'}
 }
 sky.onpointercancel=sky.onlostpointercapture=e=>{downs.delete(e.pointerId)}
 sky.onpointerleave=()=>{if(!downs.size){G.hover='';dirty=true}}
 sky.onwheel=e=>{e.preventDefault();if(!S.modal)zoom(Math.exp(-clamp(e.deltaY,-300,300)*.00135))}
 sky.oncontextmenu=e=>e.preventDefault()
 document.addEventListener('keydown',e=>{
   if(!S||e.altKey||e.ctrlKey||e.metaKey)return
   let key=e.key.toLowerCase()
   if(key==='tab'){
     e.preventDefault();keyboard=true
     let list=focusable(),i=list.findIndex(f=>f.key===G.focus),j=i<0?(e.shiftKey?list.length-1:0):(i+list.length+(e.shiftKey?-1:1))%list.length
     G.focus=list[j].key;G.hover=G.focus;output.textContent=list[j].label;dirty=true;return
   }
   if(key==='escape'){invoke(G.help?'help':'reset');return}
   if(key==='h'||key==='?'){invoke('help');return}
   if((key==='enter'||key===' ')&&G.focus){e.preventDefault();invoke(G.focus);return}
   if(S.modal)return
   if('12345'.includes(key)&&key.length===1&&S.deploy)invoke('unit:'+(+key-1))
   if(key==='m')invoke('audio')
   if(key==='c'&&S.deploy)invoke('cloak')
   if(key===' '&&G.phase==='field'){e.preventDefault();invoke('pause')}
   if(key==='arrowup'||key==='arrowdown'){
     e.preventDefault();if(S.deploy)invoke('level:'+clamp(G.deck+(key==='arrowup'?1:-1),0,3))
   }
   if(key==='arrowright'||key==='arrowleft'){G.yaw+=key==='arrowleft'?-.16:.16;dirty=true}
 })
 window.addEventListener('resize',resize)
 window.addEventListener('pagehide',e=>{if(!e.persisted)audio.close()})
 document.addEventListener('visibilitychange',()=>{last=0;if(G.sound)audio.enable(!document.hidden)})
 sky.addEventListener('webglcontextlost',e=>{e.preventDefault();busy=true;fail(new Error('Graphics paused. Reload to restart the encounter.'))})
 function loop(ms){
   if(busy)return
   try{
    const dt=last?clamp((ms-last)/1000,0,.25):0;last=ms
    let active=G.phase==='field'&&G.playing,paused=G.help||G.phase==='result'
    if(!paused)advance(G,dt)
    if(active&&G.phase==='result'){output.textContent=G.battle.reason;G.focus='';dirty=true}
    if(!paused&&dt>0&&frames.length<51){
      frames.push(dt)
      if(frames.length===50&&frames.slice(10).reduce((a,b)=>a+b,0)>1.92){budget=860000;resize()}
    }
    let moving=G.move&&G.clock-G.move.start<.72||G.scan&&G.clock-G.scan.start<1.3
    let gap=active||moving?0:reduced?180:33
    if(dirty||!paused&&ms-prev>=gap){draw();prev=ms}
    requestAnimationFrame(loop)
   }catch(e){fail(e);throw e}
 }
 resize();draw();$('#load').hidden=true;requestAnimationFrame(loop)
 return {G,actions:()=>S,command:invoke}
}
function fail(e){$('#load').hidden=false;$('#load code').textContent=e.message||'Unable to load the fleet.'}
launch().catch(fail)

