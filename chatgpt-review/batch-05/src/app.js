const $=s=>document.querySelector(s),one=(s,fn)=>$(s).addEventListener('click',fn);
async function launch(){
 let sky=$('#sky'),hud=$('#hud'),ctx=hud.getContext('2d'),gl=sky.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL 2 is unavailable. Open the MP4 for the full sequence.')
 let R=makeGraphics(gl);
 async function unpack(chunk){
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
 let dawn=await load(await unpack(payload[0]),'image/jpeg')
 let A=[]
 for(let i=1;i<payload.length;i++){
  $('#load code').textContent='Loading '+names[i-1]
  A.push(await readAsset(await unpack(payload[i]),load,R.mesh))
 }
 await document.fonts.ready;
 let i=0,t=.72,yaw=0,pitch=0,zoom=1,mode='orbit',play=!matchMedia('(prefers-reduced-motion: reduce)').matches,last=performance.now(),dirty=true;
 const nav=[...document.querySelectorAll('nav button')],tools=[...document.querySelectorAll('#tools button')],sl=$('#timeline')
 let now=()=>i===4?16:6;
 function size(){
   const scale=min(devicePixelRatio||1,1820/innerWidth,1320/innerHeight,Math.sqrt(1950000/(innerWidth*innerHeight)))
   sky.width=hud.width=Math.floor(innerWidth*scale);sky.height=hud.height=Math.floor(innerHeight*scale);dirty=true
 }
 function pressed(el,on){el.setAttribute('aria-pressed',String(on))}
 function change(v){
   i=(v+5)%5;t=i===0?.68:0;mode='orbit';yaw=pitch=0;zoom=1;
   if(!play)t=[1.1,4.6,3.1,3.7,5.3][i]
   document.body.className=i===4?'field':''
   document.body.style.setProperty('--signal',i===2||i===3?'#ff8a60':i===4?'#90e7ef':'#ffb360')
   nav.forEach((el,j)=>pressed(el,j===i));sl.max=now()
   $('#id').textContent=i===4?'Enceladus  /  Four levels':(i<2?'Fleet':'Contact')+'  /  '+calls[i]
   $('h1').textContent=names[i];
   $('#phase').replaceChildren()
   actions[i].forEach((v,j)=>{
    let bt=document.createElement('button');bt.textContent=v;bt.onclick=()=>{t=[ [1,2.25,3.85],[.25,1.6,4.2],[.3,3.3,5.4],[.14,2.67,3.89],[1.65,5.7,9.1,11.75] ][i][j];play=false;dirty=true}
    $('#phase').appendChild(bt)
   })
   dirty=true
 }
 nav.forEach((el,j)=>el.onclick=()=>change(j))
 function cam(j){
  yaw=pitch=0;zoom=1;mode=['orbit','side','top','orbit'][j];
  dirty=true
 }
 tools.forEach((el,j)=>el.onclick=()=>cam(j))
 function toggle(){play=!play;dirty=true}
 one('#play',toggle)
 sl.oninput=()=>{t=+sl.value;play=false;dirty=true}
 window.addEventListener('resize',size)
 sky.addEventListener('wheel',e=>{e.preventDefault();zoom=max(.62,min(2.8,zoom*exp(-.0017*e.deltaY)));dirty=true},{passive:false})
 let touches=new Map(),measure=()=>hypot(...sub(...[...touches.values()].slice(0,2)))
 sky.onpointerdown=e=>{sky.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY]);$('#hint').hidden=true}
 sky.onlostpointercapture=sky.onpointerup=sky.onpointercancel=e=>touches.delete(e.pointerId)
 sky.onpointermove=e=>{
   if(!touches.has(e.pointerId))return
   let a=touches.get(e.pointerId),b=[e.clientX,e.clientY],d=touches.size>=2?measure():0;touches.set(e.pointerId,b)
   if(d>0)zoom=max(.62,min(2.8,zoom*measure()/d))
   else{let dx=b[0]-a[0],dy=b[1]-a[1];yaw-=dx*.009;pitch=max(-2.97,min(1.8,pitch+dy*.009))}
   dirty=true
 }
 sky.ondblclick=()=>cam(3)
 document.addEventListener('keydown',e=>{
  if(e.key===' '&&e.target.tagName!=='BUTTON'){toggle();e.preventDefault()}
  if(e.target!==sl&&e.key==='ArrowLeft')change(i-1)
  if(e.target!==sl&&e.key==='ArrowRight')change(i+1)
  if(e.key>='1'&&e.key<='5'&&e.key.length===1)change(+e.key-1)
  if(e.key==='Escape')cam(3)
 })
 function update(ms){
  if(play||dirty){
   if(play&&!touches.size)t=(t+max(0,min(.25,(ms-last)/1000)))%now();
   const S=arrange(sky.width,sky.height,i,t,yaw,pitch,zoom*(i<4?.94:.91),mode,true);
   R.frame(S,A,dawn);ctx.clearRect(0,0,hud.width,hud.height);
   overlay(ctx,S,false)
   if(gl.getError())throw Error('WebGL could not draw this frame.')
   $('#timer').textContent=t.toFixed(1)+' / '+now()+'s'
   $('#play').textContent=play?'Pause':'Play';sl.value=t;
   $('#detail').textContent=i<4?['Optical pursuit','Command link','Reconnaissance','Long-range transmission'][i]:['Four levels. Two contacts.','Relay linked to OL–1.','The Tick breaks for Far.','The Listener sends the signal.'][S.focus]
   tools.forEach((el,j)=>pressed(el,['orbit','side','top'][j]===mode))
   ;[...$('#phase').children].forEach((el,j)=>pressed(el,j===S.focus))
   dirty=false
  }
  last=ms;requestAnimationFrame(update)
 }
 size();change(0);update(performance.now());$('#load').hidden=true
}
launch().catch(e=>{console.error(e);$('#load code').textContent=e.message})

