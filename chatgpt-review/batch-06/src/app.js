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
 let dawn=await load(await unpack(payload[0]),'image/jpeg')
 let A=[]
 for(let i=1;i<payload.length;i++){
  $('#load code').textContent='Loading '+names[i-1]
  A.push(await readAsset(await unpack(payload[i]),load,R.mesh))
 }
 await document.fonts.ready;
 let i=9,t=0,yaw=0,pitch=0,zoom=1,mode='orbit',play=false,last=0,dirty=true,choice=null,waiting=false
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,views=[...document.querySelectorAll('#tools button')],sl=$('#timeline')
 const length=()=>i===9?34:6,at=16.85
 const press=(el,v)=>el.setAttribute('aria-pressed',String(v))
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
 function resize(){
   let s=Math.min(devicePixelRatio||1.0,1740/innerWidth,1296/innerHeight,Math.sqrt(1750000/(innerWidth*innerHeight)))
   sky.width=hud.width=Math.floor(innerWidth*s);sky.height=hud.height=Math.floor(innerHeight*s);dirty=true
 }
 function resetView(idx=0){yaw=pitch=0;zoom=1;mode=['orbit','side','top','orbit'][idx];dirty=true}
 function decide(){
   t=at;waiting=true;choice=null;play=false;dirty=true
   resetView()
 }
 function order(value){
   choice=value;waiting=false;play=true;t=at;last=performance.now();dirty=true
 }
 function seek(v){
   play=false;t=clamp(v,0,length());waiting=false;dirty=true
   if(i===9){
      if(t>=at&&!choice)decide()
      else if(t<at)choice=null
   }
 }
 function toggle(){
   if(waiting){$('#cast').focus();return}
   if(t>=length()){t=0;choice=null}
   play=!play;last=performance.now();dirty=true
 }
 function scene(n){
   i=(n+10)%10;t=i===9?0:reduced?cues[i][2]:.08;choice=null;waiting=false;play=!reduced;last=performance.now()
   resetView();sl.max=length()
   $('#unit').value=String(i===9?-1:i);press($('#board'),i===9);$('#phase').replaceChildren()
   $('#id').textContent=i===9?'Enceladus  /  Convoy escort':(isAlien(i)?'Contact':'Fleet')+'  /  '+calls[i]
   document.body.style.setProperty('--signal',isAlien(i)?'#ff8a60':i===9?'#9ee2ea':i===2||i===3?'#74ecc4':'#ffb360')
   $('h1').textContent=names[i]
   actions[i].forEach((a,j)=>{
     const bt=document.createElement('button');bt.textContent=a
     bt.onclick=()=>{if(i===9&&j===3)decide();else seek(cues[i][j])};$('#phase').appendChild(bt)
   })
 }
 one('#cast',()=>order('cast'));one('#stay',()=>order('stay'));one('#review',decide)
 one('#board',()=>scene(9));one('#play',toggle)
 $('#unit').onchange=e=>{if(+e.target.value>=0)scene(+e.target.value)}
 views.forEach((el,j)=>el.onclick=()=>resetView(j))
 sl.oninput=()=>seek(+sl.value)
 window.addEventListener('resize',resize)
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
 sky.ondblclick=()=>resetView()
 document.addEventListener('keydown',e=>{
   if(e.target.tagName==='SELECT'||e.target===sl)return
   if(e.key===' '&&e.target.tagName!=='BUTTON'){toggle();e.preventDefault()}
   if(e.key==='ArrowLeft')scene(i-1)
   if(e.key==='ArrowRight')scene(i+1)
   if(e.key==='Escape')resetView()
 })
 function update(ms){
  try {
   if(play||dirty){
    if(play&&!touches.size){
     t+=clamp((ms-last)/1000,0,.25)
     if(i===9&&t>=at&&!choice)decide()
     if(t>=length()){
       if(i===9){t=length();play=false}else t%=length()
     }
    }
    const tall=sky.width/sky.height<1.1
    let S=arrange(sky.width,sky.height,i,t,yaw,pitch,zoom*(i===9?.84:tall?.96:.89),mode,true,choice==='stay')
    R.frame(S,A,dawn);ctx.clearRect(0,0,hud.width,hud.height);overlay(ctx,S,false)
    if(gl.getError())throw Error('WebGL could not draw this scene.')
    document.body.className=i===9?'field'+(waiting?' choosing':''):''
    $('#order').hidden=!waiting;$('#review').hidden=i!==9||!choice
    $('#timer').textContent=t.toFixed(1)+' / '+length()+'s'
    $('#hint').hidden=!!choice||t>4
    $('#play').disabled=waiting;$('#play').textContent=waiting?'Order':play?'Pause':t===length()?'Replay':'Play';sl.value=t
    $('#detail').textContent=i<9?roles[i]:S.titles
    views.forEach((el,j)=>press(el,['orbit','side','top'][j]===mode))
    ;[...$('#phase').children].forEach((el,j)=>{
      press(el,j===S.focus)
      if(i===9&&j>3)el.textContent=choice==='stay'?['Hold','Blocked','Exposed'][j-4]:!choice?['Order','Swarm','Result'][j-4]:actions[9][j]
    })
    dirty=false
   }
   last=ms;requestAnimationFrame(update)
  }catch(e){$('#load').hidden=false;$('#load code').textContent=e.message;throw e}
 }
 resize();scene(9);update(performance.now());$('#load').hidden=true
}
launch().catch(e=>{console.error(e);$('#load code').textContent=e.message})

