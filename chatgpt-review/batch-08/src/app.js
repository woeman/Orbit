async function openMap(){
 const find=id=>document.getElementById(id)
 const sky=find('sky'),g=sky.getContext('2d',{alpha:false}),page=find('field'),out=find('announce'),mission=find('mission')
 const createCanvas=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c}
 const drawChart=createChart(createCanvas),audio=makeAudio(),G=commandState()
 G.linked=!!childPage
 G.say=key=>{
   if(key==='switch'){
     if(!audio.enable(G.sound)&&G.sound){G.sound=false;G.msg='Audio unavailable.';G.until=G.clock+2}
     if(G.sound)audio.play('pick')
   }else if(G.sound)audio.play(key)
 }
 let frame=null,S=null,last=0,paint=0,dirty=true,drag=false,pointers=new Map()
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
 function resize(){
   const w=page.clientWidth||innerWidth,h=page.clientHeight||innerHeight,k=Math.min(devicePixelRatio||1,2280/w,1980/h,Math.sqrt(2430000/(w*h)))
   sky.width=Math.max(1,Math.round(w*k));sky.height=Math.max(1,Math.round(h*k));dirty=true
 }
 function draw(){S=drawChart(g,sky.width,sky.height,G);dirty=false}
 function announce(){
   out.textContent=G.help?'Reach three stars before exposure hits one hundred percent. Direct crossings risk detection every fifteen seconds.':G.end?(G.complete?'Convoy safe.':G.end==='safe'?'Three havens online.':'Earth saw the fleet.'):
     sites[G.pick].name+'. '+(G.playing?'Live. ':'Paused. ')+Math.floor(G.credits)+' credits. '+Math.floor(G.heat)+' percent exposure. '+G.settled.length+' of 3 havens. '+(G.until>G.clock?G.msg:'')
 }
 function returnHome(hp){
   if(!frame)return
   frame.remove();frame=null;mission.hidden=true;page.hidden=false
   if(hp)G.complete=hp
   last=0;resize();draw();announce()
   if(G.sound)audio.enable(true)
 }
 function fly(){
    if(!childPage||frame||G.end!=='safe'||G.complete)return
    if(G.sound)audio.enable(false)
    frame=document.createElement('iframe');frame.name='OrbitConvoy'
    frame.title='Orbit · Umbra Circuit';frame.srcdoc=childPage
    page.hidden=true;mission.hidden=false;mission.appendChild(frame)
    frame.focus()
 }
 find('close').onclick=()=>returnHome(0)
 window.addEventListener('message',e=>{
   if(frame&&e.source===frame.contentWindow&&e.data?.type==='orbit-convoy'&&Number.isInteger(e.data.hp)&&e.data.hp>0&&e.data.hp<=100)returnHome(e.data.hp)
 })
 function act(k){
   if(!k||frame)return
   if(k==='convoy'){fly();return}
   command(G,k);announce();draw()
 }
 const coords=e=>{let b=sky.getBoundingClientRect();return [(e.clientX-b.left)*S.W/b.width,(e.clientY-b.top)*S.H/b.height]}
 const span=()=>{let [a,b]=[...pointers.values()];return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
 const canDrag=()=>!G.local&&!G.end&&!G.help&&G.zoomIn<.1
 function zoom(r){G.zoom=clamp(G.zoom*r,.68,2.2);dirty=true}
 sky.onpointerdown=e=>{
   if(!S||e.button!==0)return
   let [x,y]=coords(e)
   sky.setPointerCapture(e.pointerId)
   pointers.set(e.pointerId,{x,y,ox:x,oy:y,k:pickButton(S,x,y)})
   G.focus='';drag=pointers.size>1;dirty=true
 }
 sky.onpointermove=e=>{
   if(!S)return
   let [x,y]=coords(e),p=pointers.get(e.pointerId)
   if(!p){
     const k=pickButton(S,x,y)
     if(G.hover!==k){G.hover=k;dirty=true}
     sky.style.cursor=k?'pointer':canDrag()?'grab':'default';return
   }
   const dx=x-p.x,two=pointers.size===2,old=two?span():0
   p.x=x;p.y=y
   if(!canDrag())return
   if(two){zoom(span()/old);return}
   if(Math.hypot(x-p.ox,y-p.oy)>7)drag=true
   if(drag&&(!p.k||p.k.startsWith('site:'))){G.yaw+=dx*.0055;dirty=true;sky.style.cursor='grabbing'}
 }
 sky.onpointerup=e=>{
   const p=pointers.get(e.pointerId);pointers.delete(e.pointerId)
   if(!p)return
   let [x,y]=coords(e)
   if(!drag&&Math.hypot(x-p.ox,y-p.oy)<12)act(p.k)
   if(!pointers.size){drag=false;sky.style.cursor='default'}
 }
 sky.onpointercancel=sky.onlostpointercapture=e=>pointers.delete(e.pointerId)
 sky.onwheel=e=>{e.preventDefault();if(canDrag())zoom(Math.exp(-clamp(e.deltaY,-250,250)*.0015))}
 document.addEventListener('keydown',e=>{
   if(!S||frame||e.ctrlKey||e.altKey||e.metaKey)return
   const k=e.key.toLowerCase()
   if(k==='tab'){
    e.preventDefault()
    const items=[...new Map(S.buttons.map(o=>[o.key,o])).values()]
    let i=items.findIndex(b=>b.key===G.focus),n=items.length
    const b=items[i<0?(e.shiftKey?n-1:0):(i+n+(e.shiftKey?-1:1))%n]
    G.focus=b.key;G.hover='';out.textContent=b.label;dirty=true;return
   }
   if((k==='enter'||k===' ')&&G.focus){e.preventDefault();act(G.focus);return}
   if(k==='h'||k==='?'||k==='escape'&&G.help){act('help');return}
   if(G.help||G.end)return
   if(k===' '){e.preventDefault();act('time')}
   if(k==='m')act('sound')
   if(k==='escape'||k==='g')act('map')
   if(k==='s')act('home')
   if(/^[1-4]$/.test(k)){G.local=false;G.zoom=1;G.yaw=0;act('site:'+k)}
   if(canDrag()&&k.startsWith('arrow')){
     e.preventDefault()
     if(k==='arrowleft'||k==='arrowright')G.yaw+=k==='arrowleft'?-.13:.13
     else zoom(k==='arrowup'?1.11:.9)
     dirty=true
   }
 })
 function loop(now){
   if(!frame&&!document.hidden){
     const dt=last?clamp((now-last)*.001,0,.25):0
     last=now
     const end=G.end,n=G.settled.length
     advanceTime(G,dt)
     if(G.end!==end||G.settled.length!==n){dirty=true;announce()}
     const gap=G.playing||G.zoomIn>0&&G.zoomIn<1?0:reduced?250:38
     if(dirty||!G.help&&now-paint>=gap){draw();paint=now}
   }
   requestAnimationFrame(loop)
 }
 document.addEventListener('visibilitychange',()=>{last=0;if(G.sound&&!frame)audio.enable(!document.hidden)})
 window.addEventListener('resize',resize)
 window.addEventListener('pagehide',e=>{if(!e.persisted)audio.close()})
 await document.fonts.ready;resize();drawChart.warm();draw()
 find('load').hidden=true;announce();requestAnimationFrame(loop)
 return {G,screen:()=>S}
}
openMap().catch(e=>{document.querySelector('#load code').textContent=e.message})
