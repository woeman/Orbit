const $=s=>document.querySelector(s)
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

  $('#load code').textContent='Preparing '+m.replace('-',' ')+'…'
  A[j]=await readAsset(await unpack(payload[j+2]),load,R.mesh)
  progress.value=j+1
 }
 await document.fonts.ready
 $('#load code').textContent='Mapping the spiral arms…'
 const audio=makeAudio(),field=$('#field'),output=$('#announce')
 const M=campaign(),chart=createChart((w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c})
 M.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 M.say=(k,pan)=>{
   if(k==='switch'){
     const available=audio.enable(M.sound)
     if(M.sound&&!available){M.sound=current(M).sound=false;output.textContent='Sound unavailable.'}
     else if(available)audio.play('pick')
   }else if(M.sound)audio.play(k==='switchview'?'move':k,pan)
 }
 M.map.say=M.say
 const savedKey='orbit.kestrel.dock.v1'
 try{
   const x=JSON.parse(localStorage.getItem(savedKey))
   if(validRun(x))M.map.resume=x
 }catch{}
 function checkpoint(){
   try{
     if(M.map.complete)localStorage.removeItem(savedKey)
     else if(M.mode==='dock'&&!M.map.practice){
       const x=saveRun(M)
       if(validRun(x))localStorage.setItem(savedKey,JSON.stringify(x))
     }
   }catch{} // Storage is optional. The in-session return to the map still works.
 }
 let S,last=0,dirty=true,prev=0,busy=false,keyboard=false,drag=false
 let budget=1600000,frames=[],downs=new Map()
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
 function resize(){
  let w=field.clientWidth||innerWidth,h=field.clientHeight||innerHeight
  let s=Math.min(devicePixelRatio||1,2060/w,1792/h,Math.sqrt(budget/(w*h)))
  let W=Math.max(2,Math.round(w*s)),H=Math.max(2,Math.round(h*s))
  if(sky.width!==W||sky.height!==H){sky.width=hud.width=W;sky.height=hud.height=H}
  dirty=true
 }
 function focusable(){
  const list=[...S.buttons]
  if(M.mode==='field'&&!S.modal){
    const G=M.flight
    for(let p of S.picks)if(p.key.startsWith('echo:')){
      const a=G.fleet[+p.key.slice(5)]
      list.push({...p,label:levels[a.c.l]+' signal, '+a.signal+' bars'})
    }
    for(let v of S.targets){
      const c=G.cells[+v.key.slice(5)]
      if(S.live||!G.fleet.some(a=>a.c===c))list.push({...v,label:'Move '+shipNames[G.pick]+' to '+c.key})
    }
  }
  return [...new Map(list.map(b=>[b.key,b])).values()]
 }
 function draw(){
   S=drawVoyage(ctx,hud.width,hud.height,M,chart,atlas,s=>R.frame(s,A,dawn))
   let G=current(M)
   if(keyboard&&G.focus){
     const f=focusable().find(b=>b.key===G.focus)
     if(f){
       ctx.save();ctx.scale(S.K,S.K);ctx.strokeStyle='#fff1b7';ctx.lineWidth=2
       if(f.at){ctx.beginPath();ctx.arc(f.at[0],f.at[1],19,0,Math.PI*2);ctx.stroke()}
       else ctx.strokeRect(f.x-3,f.y-3,f.w+6,f.h+6)
       ctx.restore()
     }else G.focus=''
   }
   dirty=false
 }
 function announce(){
   let u=current(M)
   if(M.mode==='map'){
    output.textContent=u.help?'Hide three havens before exposure reaches 100 percent. Two quiet crossings hide cargo.':u.end?(u.complete?'Convoy arrived. '+u.complete+' percent hull.':'Earth found the fleet.'):
     sites[u.pick].name+'. '+(u.playing?'Live. ':'Paused. ')+Math.floor(u.credits)+' credits. '+Math.floor(u.heat)+' percent exposure. '+u.settled.length+' havens. '+(u.until>u.clock?u.msg:'')
   }else if(M.mode==='dock'){
    output.textContent=u.look==='kestrel'?u.kit.moon+'. Leg '+u.kit.leg+' of 3. Kestrel '+u.kit.kestrel+'. Cargo '+u.kit.hull+'%. '+u.kit.reserve+' credits. '+u.kit.rival.tactic:u.look==='rival'?u.kit.rival.role+'. '+u.kit.rival.tactic+' '+u.kit.rival.mod.effect+'. '+u.kit.rival.cost+' credits spent.':'Fleet refit. '+u.kit.reserve+' credits left. '+u.kit.deadline+' seconds to silence the signal. '+(u.until>u.clock?u.note:u.refit==='none'?'Standard':u.refit)
   }else output.textContent=u.help?'Protect the Freighter. Stop the Listener in '+u.kit.deadline+' seconds.':u.phase==='result'?u.battle.reason:u.toastEnd>u.clock?u.toast:shipNames[u.pick]+', '+levels[u.deck]+'. '+u.pings+' scans.'
 }
 function invoke(key){
   if(!key)return
   commandVoyage(M,key);checkpoint()
   dirty=true;announce()
 }
 const coords=e=>{
   const r=sky.getBoundingClientRect()
   return [(e.clientX-r.left)*S.W/r.width,(e.clientY-r.top)*S.H/r.height]
 }
 const hit=(x,y)=>M.mode==='field'?targetAt(S,x,y):pickButton(S,x,y)
 const dragOK=()=>!current(M).help&&!S.modal&&(M.mode!=='map'||!M.map.end&&!M.map.local&&M.map.zoomIn<.2)
 const gap=()=>{let [a,b]=[...downs.values()];return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
 const zoom=f=>{
  const u=current(M)
  u.zoom=clamp(u.zoom*f,.68,M.mode==='dock'?1.57:M.mode==='map'?2.2:u.cam==='follow'?1.85:2.65)
  dirty=true
 }
 sky.onpointerdown=e=>{
   if(e.button!==0||!S)return
   const [x,y]=coords(e)
   keyboard=false;current(M).focus='';dirty=true
   if(!downs.size)drag=false
   sky.setPointerCapture(e.pointerId)
   downs.set(e.pointerId,{x,y,x0:x,y0:y,key:hit(x,y),mode:M.mode})
   if(downs.size>1)drag=true
 }
 sky.onpointermove=e=>{
   if(!S)return
   let [x,y]=coords(e),o=downs.get(e.pointerId),u=current(M)
   if(!o){
     const key=hit(x,y)
     if(u.hover!==key){u.hover=key;dirty=true}
     sky.style.cursor=key?'pointer':dragOK()?'grab':'default'
     return
   }
   const two=downs.size===2,base=two?gap():1,dx=x-o.x,dy=y-o.y
   o.x=x;o.y=y
   if(o.mode!==M.mode||!dragOK())return
   if(two){zoom(gap()/base);return}
   if(Math.hypot(x-o.x0,y-o.y0)>7)drag=true
   if(drag&&(o.key.startsWith('site:')||!S.buttons.some(b=>b.key===o.key))){
     if(M.mode==='map')u.yaw+=dx*.0055
     else{
      if(u.cam==='top')u.cam='orbit'
      u.yaw-=dx*.006;u.pitch=clamp(u.pitch+dy*.005,-1.558,1.558)
     }
     u.hover='';sky.style.cursor='grabbing';dirty=true
   }
 }
 sky.onpointerup=e=>{
   let o=downs.get(e.pointerId);downs.delete(e.pointerId)
   if(!o)return
   const [x,y]=coords(e)
   if(!drag&&o.mode===M.mode&&Math.hypot(x-o.x0,y-o.y0)<13)invoke(o.key)
   if(!downs.size){drag=false;sky.style.cursor='grab'}
 }
 sky.onpointercancel=sky.onlostpointercapture=e=>downs.delete(e.pointerId)
 sky.onpointerleave=()=>{if(!downs.size){current(M).hover='';dirty=true}}
 sky.onwheel=e=>{e.preventDefault();if(dragOK())zoom(Math.exp(-clamp(e.deltaY,-300,300)*.00135))}
 sky.oncontextmenu=e=>e.preventDefault()
 document.addEventListener('keydown',e=>{
   if(!S||e.altKey||e.ctrlKey||e.metaKey)return
   let key=e.key.toLowerCase(),u=current(M)
   if(key==='tab'){
     e.preventDefault();keyboard=true
     let list=focusable(),i=list.findIndex(f=>f.key===u.focus),n=list.length
     if(!n)return
     let b=list[i<0?(e.shiftKey?n-1:0):(i+n+(e.shiftKey?-1:1))%n]
     u.focus=b.key;u.hover='';output.textContent=b.label;dirty=true;return
   }
   if((key==='enter'||key===' ')&&u.focus){e.preventDefault();invoke(u.focus);return}
   if(key==='escape'){invoke(u.help?'help':M.mode==='map'?'map':M.mode==='dock'&&M.map.practice?'back':'reset');return}
   if(key==='h'||key==='?'){if(M.mode!=='dock')invoke('help');return}
   if(S.modal||u.help)return
   if(key==='m'){invoke('audio');return}
   if(M.mode==='map'){
    if(key===' '){e.preventDefault();invoke('time')}
    if(key==='s')invoke('home')
    if(key==='g')invoke('map')
    if(/^[1-4]$/.test(key)){u.local=false;u.zoom=1;u.yaw=0;invoke('site:'+key)}
   }else if(M.mode==='field'){
    if(/^[1-5]$/.test(key)&&S.deploy)invoke('unit:'+(+key-1))
    if(key==='c'&&S.deploy)invoke('cloak')
    if(key===' '&&u.phase==='field'){e.preventDefault();invoke('pause')}
   }
   if(key.startsWith('arrow')&&dragOK()){
    e.preventDefault()
    if(key==='arrowleft'||key==='arrowright')u.yaw+=key==='arrowleft'?-.16:.16
    else if(M.mode!=='field')zoom(key==='arrowup'?1.12:1/1.12)
    else if(S.deploy)invoke('level:'+clamp(u.deck+(key==='arrowup'?1:-1),0,3))
    dirty=true
   }
 })
 window.addEventListener('resize',resize)
 window.addEventListener('pagehide',e=>{if(!e.persisted)audio.close()})
 document.addEventListener('visibilitychange',()=>{last=0;if(M.sound)audio.enable(!document.hidden)})
 sky.addEventListener('webglcontextlost',e=>{e.preventDefault();busy=true;fail(new Error('Graphics paused. Reload to restart.'))})
 function loop(ms){
   if(busy)return
   try{
    const dt=last?clamp((ms-last)/1000,0,.25):0;last=ms
    const before=M.mode,u=current(M),moving=u.playing,prevEnd=u.end
    if(!document.hidden)advanceVoyage(M,dt)
    if(before!==M.mode)checkpoint()
    if(before!==M.mode||prevEnd!==u.end||moving&&u.phase==='result'){announce();dirty=true}
    let v=current(M),transition=M.transition&&M.clock-M.transition.start<.61
    if(!v.help&&dt>0&&frames.length<51&&M.mode==='field'){
      frames.push(dt)
      if(frames.length===50&&frames.slice(10).reduce((a,b)=>a+b,0)>1.92){budget=860000;resize()}
    }
    let anim=transition||v.move&&v.clock-v.move.start<.72||v.scan&&v.clock-v.scan.start<1.3||v.zoomIn>0&&v.zoomIn<1
    let gap=v.playing||anim?0:M.reduced?170:33
    if(dirty||!v.help&&(v.phase!=='result'||transition)&&ms-prev>=gap){draw();prev=ms}
    requestAnimationFrame(loop)
   }catch(e){fail(e);throw e}
 }
 resize();chart.warm();draw();$('#load').hidden=true;announce();requestAnimationFrame(loop)
 return {M,actions:()=>S,command:invoke}
}
function fail(e){$('#load').hidden=false;$('#load code').textContent=e.message||'Unable to load the fleet.'}
launch().catch(fail)
