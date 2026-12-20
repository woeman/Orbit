function overlay(g,S,G,atlas){
 let B=instruments(g,S,G,atlas)
 const {ink,dim,cyan,gold,red,sea,night,body,mono,cond,text,line,rect,poly,circle,light,sprite}=B
 const {W,H,phone,live,deploy,scan}=S
 const margin=phone?17:34,C=W/2,center=H/2,t=G.clock
 const panel='#061221eb',rule='#395063'
 const kit=G.kit||{},deadline=kit.deadline??20
 const plate=kit.refit==='plate',wide=kit.refit==='relay'
 const shield=live?Math.ceil(S.poses[0].shield||0):(kit.shield??(plate?30:0))
 const veil=kit.veil&&(!live||G.time<6&&S.poses[0].cloaked)
 const extend=veil&&G.pick===0
 function role(i){
  if(i===3&&kit.kestrel==='strike')return 'Kestrel  +25% on marks'
  if(i===0&&kit.kestrel==='guard')return 'Kestrel  '+shield+' shield'
  if(i===0&&(shield||veil))return [shield?shield+' shield':'',veil?'6s veil':''].filter(Boolean).join('   /   ')
  if(i===2&&wide)return 'Boost range 7.0'
  if(i===3&&kit.wings)return 'Outriders  +35% fire'
  return jobs[i]
 }
 const horiz=(y,x1=margin,x2=W-margin)=>line([x1,y],[x2,y],rule,1,.78)
 function shade(y,h,a,b){let grad=g.createLinearGradient(0,y,0,y+h);grad.addColorStop(0,a);grad.addColorStop(1,b);rect(0,y,W,h,grad)}
 function hit(key,x,y,w,h,label){S.buttons.push({x,y,w,h,key,label:label||key})}
 function button(key,label,x,y,w,h,style='',fs=16){
  const hover=G.hover===key||G.focus===key,on=style==='on',cta=style==='main',toggle=style==='gold'
  let bg=cta?(hover?'#ffe3a6':'#ffb16b'):toggle?'#392814ef':hover?'#213c4f':on?'#153948':panel
  let stroke=cta?'#ffdc9b':toggle?gold:on||hover?cyan:rule,color=cta?'#171b21':toggle?gold:on||hover?cyan:ink
  rect(x,y,w,h,bg,stroke,4,hover?1.65:1)
  if(cta){line([x+6,y+1.2],[x+w-6,y+1.2],'#fff6bf',1,.63)}
  text(label,x+w/2-(cta?8:0),y+h*.50,fs,color,cta?cond:body,'center')
  if(cta){
   let xx=x+w-20,yy=y+h/2
   line([xx-10,yy],[xx+2,yy],color,2);line([xx-3,yy-5],[xx+2,yy],color,2);line([xx-3,yy+5],[xx+2,yy],color,2)
  }
  hit(key,x,y,w,h,label)
 }
 function tag(s,x,y,c=dim,a='left',size=13){text(s,x,y,size,c,mono,a,true)}
 function brand(x,y,k){
  g.save();g.translate(x,y);g.scale(k,k);g.transform(1,0,-.31,1,0,0)
  for(let i=0;i<3;i++)rect(i*8,-10,6,20,[gold,red,cyan][i])
  text('ORBIT',31,-1,29,ink,cond)
  g.restore()
 }
 function audioButton(x,y){
  let col=G.sound?cyan:dim
  rect(x,y,39,38,G.hover==='audio'?'#183142':panel,rule,4)
  poly([[x+9,y+16],[x+13,y+16],[x+18,y+11],[x+18,y+27],[x+13,y+22],[x+9,y+22]],col)
  if(!G.sound){line([x+22,y+16],[x+29,y+23],col,1.65);line([x+22,y+23],[x+29,y+16],col,1.65)}
  else for(let j=0;j<2;j++){g.beginPath();g.arc(x+17,y+19,7+5*j,-.76,.76);g.strokeStyle=cyan;g.lineWidth=1.6;g.stroke()}
  hit('audio',x,y,39,38,G.sound?'Mute':'Enable audio')
 }
 function clock(){
  const y=phone?81:43,sec=max(0,deadline-G.time),running=G.playing
  let state=G.review?'REPLAY':running?'LIVE':'PAUSED',tone=running?cyan:gold
  let l=phone?C-160:C-181
  if(!running){
   for(let i of [0,1])rect(l+i*6,y-7,4,14,gold)
  }else circle(l+5,y,4.1,cyan)
  tag(state,l+19,y,tone,'left',phone?13:14)
  text(sec.toFixed(1)+'s',C-(phone?17:23),y-1,phone?24:28,sec<=4?red:ink,cond,'center')
  if(!phone)tag('TO SIGNAL',C+23,y,dim,'left',12)
  button('speed',G.speed+'×',phone?C+34:C+120,y-18,phone?54:60,36,G.speed===1?'':'on',16)
  if(phone&&!G.review)tag('SCANS '+G.pings,C+183,y,G.pings?gold:dim,'right',13)
  // One segment per second. The opening length comes from exposure at Saturn.
  const span=phone?176:240,left=C-span/2-(phone?19:8),stride=span/deadline
  const tint=sec<=4?red:deadline>20?sea:deadline<20?gold:cyan
  for(let j=0;j<deadline;j++){
   const x=left+j*stride,yy=phone?104:74
   rect(x,yy,stride-2,3,rule)
   if(sec>j)rect(x,yy,(stride-2)*min(1,sec-j),3,tint)
  }
 }
 function top(){
  const y=phone?31:43
  shade(0,phone?162:123,'#020913f5','#02091300')
  brand(margin+3,y,phone?.89:1.14)
  if(!phone){
    line([margin+122,25],[margin+122,61],rule)
    tag(kit.practice?'12 / QUICK DUEL':'KESTREL    /    '+kit.leg+' OF 3',margin+142,33,gold)
    tag((kit.moon||'Enceladus').toUpperCase()+'   ·   '+String(G.seed).padStart(3,'0'),margin+142,54,dim,'left',12)
  }
  clock()
  // Both hemispheres remain accessible in flight, even when time is paused.
  const gap=phone?4:7,span=phone?[68,58,53,47]:[84,84,84,84],count=live?4:3
  let x=W-margin-86-span.slice(0,count).reduce((a,b)=>a+b),i=0
  const z=G.cam==='orbit'?cos(G.yaw)*cos(G.pitch):0
  function cameraKey(key,label,selected){
   button(key,label,x,y-19,span[i]-gap,38,selected?'on':'',phone?13:15)
   x+=span[i++]
  }
  cameraKey('near','Near side',z>.38)
  cameraKey('far','Far side',z<-.38)
  if(live){
   cameraKey('track',G.cam==='follow'?'Orbit':'Follow',G.cam==='follow')
   if(G.playing||G.review)cameraKey('retry','Retry',false)
   else cameraKey('dock','Refit',false)
  }else cameraKey('dock','Refit',false)
  audioButton(W-margin-86,y-19)
  button('help','?',W-margin-39,y-19,39,38,'',19)
  if(!phone)horiz(82)
 }
 function views(x,y){
   button('view',G.cam==='top'?'Orbit':'Top',x,y,phone?67:78,38,G.cam==='top'?'on':'',15)
   button('reset','Reset',x+(phone?73:85),y,phone?70:78,38,'',15)
 }
 function deployment(){
  const on=G.pick===G.cloak,cardW=217,base=H-112
  const Y=H*.5-226
  const cloakStatus=G.cloak<0?'':!live||S.poses[G.cloak].cloaked?'ACTIVE':
    G.orders.some(o=>o.hide&&o.step>Math.floor(G.time*10))?'QUEUED':'SPENT'
  const cloakLabel=extend?(on?'Keep 6s veil':'Extend to 12s'):
    phone?(on?'Uncloak':G.cloak<0?'Cloak ship':'Move cloak'):
    (on?'Uncloak '+shipNames[G.pick]:G.cloak<0?'Cloak '+shipNames[G.pick]:'Transfer cloak')
  // Tiny equipment glyphs stay attached to their parent ship in portrait and landscape.
  function equipment(i,right,y){
   if(live&&S.poses[i].hp<=0)return
   const x=right-(phone?14:21),k=phone?.83:1
   g.save();g.translate(x,y);g.scale(k,k)
   if(i===0&&shield){
    poly([[-13,-7],[0,-11],[13,-7],[11,5],[0,12],[-11,5]],'#0a2935',cyan,1.15)
    tag(String(shield),0,-1,cyan,'center',12)
   }else if(i===3&&kit.wings){
    rect(-15,-9,30,18,'#231e18eb','#7e5a35',3)
    for(let off of [-6,6])poly([[off,-5.8],[off+4,5.7],[off,3],[off-4,5.7]],gold)
   }else if(i===2&&wide){
    rect(-15,-9,30,18,'#0a2935','#406574',3)
    tag('7.0',0,0,cyan,'center',12)
   }
   g.restore()
  }
  if(!phone){
   tag('YOUR FLEET',margin,Y,dim)
   tag((live?S.poses.slice(0,5).filter(f=>f.hp>0).length:5)+' / 5',margin+cardW,Y,cyan,'right')
   for(let j=0;j<5;j++){
    const x=margin,y=Y+24+74*j,u=G.fleet[j],picked=j===G.pick
    rect(x,y,cardW,66,picked?'#2b261feb':G.hover==='unit:'+j?'#183147':panel,picked?gold:rule,4,picked?1.55:1)
    if(picked)rect(x,y+10,3,46,gold)
    sprite(j,x+44,y+34,42)
    text(shipNames[j],x+86,y+21,20,picked?gold:ink,cond)
    if(!live)tag(j===0&&kit.hull<100?kit.hull+'% HULL':levels[u.c.l].toUpperCase(),x+86,y+45,dim,'left',12)
    else{
     let hp=S.poses[j].hp
     tag(hp>0?Math.ceil(hp)+'%':'LOST',x+86,y+45,hp>35?cyan:red,'left',12)
     rect(x+10,y+62,(cardW-20)*hp/100,2,hp>35?cyan:red)
    }
    equipment(j,x+cardW,y+21)
    if(j===G.cloak&&cloakStatus==='ACTIVE')tag('HIDDEN',x+cardW-11,y+45,sea,'right',12)
    else if(j===0&&veil)tag('VEIL '+Math.ceil(6-G.time)+'s',x+cardW-11,y+45,sea,'right',12)
    hit('unit:'+j,x,y,cardW,66,shipNames[j]+' · '+role(j))
   }
   if(live&&G.cloak>=0)tag('CLOAK '+cloakStatus,margin+cardW/2,Y+426,sea,'center')
   else button('cloak',cloakLabel,margin,Y+403,cardW,45,on?'on':'',16)
   tag('SONAR   /   '+G.pings+' LEFT',margin+cardW/2,Y+468,G.pings?gold:dim,'center',14)
   if(live){
    const foe=S.poses[7]
    tag('LISTENER',W-margin-127,center-228,red);tag(Math.ceil(foe.hp)+'%',W-margin,center-228,ink,'right')
    rect(W-margin-127,center-209,127,4,rule);rect(W-margin-127,center-209,127*foe.hp/100,4,red)
   }
   const xx=W-margin-127,yy=center-166
   tag('ORBIT HEIGHT',xx,yy,dim)
   for(let j=0;j<4;j++){
    let y=yy+23+j*54,d=3-j,sel=d===G.deck
    rect(xx,y,127,46,sel?'#133541ee':G.hover==='level:'+d?'#1d3347':panel,sel?cyan:rule,4)
    // The glyph places the selected shell in relation to the moon.
    const u=xx+23,v=y+23
    circle(u,v,3.4,sel?cyan:dim)
    for(let k=0;k<4;k++)circle(u,v,6+k*3,null,k===d?(sel?cyan:ink):rule,k===d?1.7:.6)
    circle(u+(6+d*3)*.707,v-(6+d*3)*.707,2.6,sel?gold:ink)
    text(levels[d],xx+47,y+23,16,sel?cyan:ink,body)
    hit('level:'+d,xx,y,127,46,levels[d]+' altitude')
   }
   button('slice',G.slice?'Show all':'Isolate',xx,yy+251,127,42,G.slice?'on':'',15)
   views(W-margin-163,base-60)
   if(!live)tag('DRAG TO ORBIT    /    SCROLL TO ZOOM    /    THE MOON BLOCKS FIRE',C+14,base-20,dim,'center',12)
   if(!live&&kit.rival){
    tag('RIVAL',W-margin-127,center-229,red)
    text(kit.rival.role,W-margin-127,center-203,23,ink,cond)
   }
   shade(base-2,114,'#06101df0','#040a12ff');horiz(base)
   text(shipNames[G.pick].toUpperCase(),margin,base+40,31,ink,cond)
   text(role(G.pick),margin,base+76,17,dim)
   line([margin+225,base+28],[margin+225,base+85],rule)
   let msg=message()
   text(msg,margin+254,base+39,20,ink)
   text(G.pings&&!live&&!G.fleet[7].seen?'Scan orange echoes. Three bars mark the Listener.':'Stop the Listener. Keep the Freighter alive.',margin+254,base+75,17,cyan)
   button('pause',G.playing?'II   PAUSE':live?'RESUME':'ENGAGE',W-margin-222,base+27,222,59,G.playing?'on':'main',23)
  }else{
   const xx=(W-4*90-18)/2
   for(let i=0;i<4;i++)button('level:'+i,levels[i],xx+i*96,112,90,39,G.deck===i?'on':'',15)
   views(margin,H-242);button('slice',G.slice?'Show all':'Isolate',W-margin-94,H-242,94,38,G.slice?'on':'',15)
   shade(H-198,198,'#05101cdb','#050b13ff')
   const cw=(W-margin*2+5)/5
   for(let j=0;j<5;j++){
     let x=margin+cw*j,y=H-190
     rect(x,y,cw-5,70,panel,j===G.pick?gold:G.cloak===j?sea:rule,4,j===G.pick?2:1)
     sprite(j,x+(cw-5)/2,y+24,34)
     text(shipNames[j],x+(cw-5)/2,y+55,15,j===G.pick?gold:ink,cond,'center')
     equipment(j,x+cw-5,y+12)
     if(j===G.cloak&&cloakStatus==='ACTIVE'||j===0&&veil)circle(x+9,y+10,3.6,sea)
     if(live||j===0&&kit.hull<100){
       let hp=live?S.poses[j].hp:kit.hull
       if(hp<=0){rect(x+1,y+1,cw-7,68,'#030b16ab');tag('LOST',x+(cw-5)/2,y+35,red,'center',11)}
       else rect(x+3,y+66,(cw-11)*hp/100,2,hp>35?cyan:red)
     }
     hit('unit:'+j,x,y,cw-5,70,shipNames[j]+' · '+role(j))
   }
   text(live||t<G.toastEnd?message():shipNames[G.pick]+'  /  '+role(G.pick),C,H-98,14,cyan,body,'center')
   text(live||!G.pings||G.fleet[7].seen?'Stop the Listener. Protect the Freighter.':'Tap + to move. Scan the three-bar echo.',C,H-76,15,ink,body,'center')
   if(live&&G.cloak>=0)tag('CLOAK '+cloakStatus,margin+66,H-34,sea,'center',12)
   else button('cloak',cloakLabel,margin,H-55,135,42,on?'on':'',16)
   button('pause',G.playing?'II   PAUSE':live?'RESUME':'ENGAGE',W-margin-184,H-55,184,42,G.playing?'on':'main',19)
  }
 }
 function message(){
   let e=G.battle?.events.filter(e=>e.text&&G.time>=e.t&&G.time-e.t<2.7).at(-1)
   if(live&&G.time>=G.battle.duration)return G.battle.reason
   if(t<G.toastEnd)return G.toast
   if(e&&G.playing)return e.text
   if(G.review)return 'Drag to orbit the convoy.'
   if(G.slice)return 'Only the '+levels[G.deck]+' orbit is visible.'
   if(!live&&!G.pings)return 'Cloak a ship or move it behind the moon.'
   if(live)return G.playing?'Select a ship and a + to redirect it.':'The moon blocks fire. Choose a + for cover.'
   return 'Pick a ship, a height and a + to move.'
 }
 function replay(){
   shade(H-100,100,'#03091405','#030914fa')
   text(message(),C,H-90,phone?15:21,ink,body,'center',true)
   button('pause',G.playing?'Pause':'Resume',C-85,H-60,170,43,'on',17)
 }
 function result(){
   S.buttons.length=0;S.modal=true
   let win=G.battle.win,dw=phone?W-34:578,dh=phone?338:336,x=C-dw/2,y=center-dh/2
   rect(0,0,W,H,'#01081372')
   rect(x,y,dw,dh,'#051220f5',rule,7);rect(x+3,y,dw-6,3,win?cyan:red)
   tag((!kit.practice?'0'+kit.leg+' / 03   ·   ':'')+(kit.rival?'VS '+kit.rival.role.toUpperCase():'AFTER ACTION')+'   /   '+G.battle.duration.toFixed(1)+' SEC',C,y+37,win?cyan:red,'center')
   text(win?(kit.practice?'CONVOY SAFE':kit.leg===3?'RUN COMPLETE':kit.moon.toUpperCase()+' CLEAR'):S.poses[0].hp<=0?'CONVOY LOST':'SIGNAL SENT',C,y+92,phone?44:58,ink,cond,'center')
   text(G.battle.reason,C,y+146,phone?15:19,ink,body,'center')
   const moves=G.orders.filter(o=>o.point).length
   const stats=Math.ceil(S.poses[0].hp)+'% hull   /   '+(2-G.pings)+(G.pings===1?' scan':' scans')+'   /   '+moves+(moves===1?' reroute':' reroutes')
   tag(stats,C,y+182,dim,'center',phone?12:14)
   if(!win){
     const hint=S.poses[0].hp<=0
      ?G.cloak===0?'Try moving behind the moon.':'Try cloaking the Freighter.'
      :G.fleet[7].seen?'Move the Interceptor closer.':'Try marking the three-bar echo.'
     text(hint,C,y+219,phone?15:17,gold,body,'center')
   }
   else text(kit.practice?'The supply route is secure.':kit.leg===3?'All three supply routes are secure.':
     (kit.leg===1?'Kestrel recovered':'Next stop, Dione')+'   /   +'+(5+S.poses.slice(5,7).filter(o=>o.hp<=0).length*5)+' CR',C,y+219,phone?15:17,cyan,body,'center')
   if(kit.practice)button('back','Map',x+dw-63,y+13,51,35,'',14)
   let bw=(dw-54)/3
   button('replay','Replay',x+19,y+255,bw,51,'',phone?14:16)
   button('retry','Retry',x+27+bw,y+255,bw,51,'',phone?14:16)
   if(kit.practice)button('next','NEXT',x+35+bw*2,y+255,bw,51,'main',phone?17:19)
   else if(win)button('return',kit.leg<3?'NEXT':'LOG',x+35+bw*2,y+255,bw,51,'main',phone?17:19)
   else button('dock','REFIT',x+35+bw*2,y+255,bw,51,'main',phone?17:19)
 }
 function guide(){
   S.buttons.length=0;S.modal=true
   let width=phone?W-34:618,h=602,x=C-width/2,y=center-h/2
   rect(0,0,W,H,'#010812bd');rect(x,y,width,h,'#071523fc',rule,6)
   let L=x+(phone?20:36)
   tag('ORBIT    /    12',L,y+34,gold)
   text(kit.practice?'QUICK DUEL':'KESTREL    /    '+kit.leg+' OF 3',L,y+79,42,ink,cond)
   const groups=[
    ['Protect the Freighter','Pick a ship, an orbit height and a + to move.','The moon blocks fire. Drag to see behind it.'],
    ['Find the Listener','Scan two orange echoes. Three bars mark','the Listener. Two may hide a Remora.'],
    ['Silence it within '+deadline+' seconds','Pause anytime. Ships fire automatically.',
     kit.veil?'A cloak can extend the 6s veil to 12s.':'Cloak one ship for 6 seconds or until it fires.'],
    ['Your convoy',kit.kestrel==='guard'?'Kestrel guards cargo with 40 extra shield.':kit.kestrel==='strike'?'Kestrel adds 25% fire on marked targets.':kit.wings?'Two Outriders add 35% to Interceptor fire.':'Your Interceptor flies without Outriders.',
     plate?'A shield absorbs 30 damage to the Freighter.':wide?'Relay boost range increased from 4.1 to 7.0.':'Move the Relay up to cover your attack.']]
   groups.forEach(([a,b,c],j)=>{
      let py=y+139+j*96;text(a,L,py,22,cyan,cond)
      text(b,L,py+29,phone?15:18,ink);text(c,L,py+52,phone?15:18,ink)
   })
   button('help','RETURN',x+width-178,y+h-69,154,46,'main',19)
 }
 effects(g,S,G,B)
 if(G.cine)g.globalAlpha*=1-G.cine.strength
 if(G.phase!=='result'){top();if(deploy)deployment();else replay()}
 else result()
 if(G.help)guide()
 if(G.cursor){
   const [x,y,q]=G.cursor
   circle(x,y,8,'#fff5df',night,2);circle(x,y,14,null,gold,2)
   if(q>0){g.save();g.globalAlpha*=1-q;circle(x,y,12+q*44,null,gold,2.2);g.restore()}
 }
 g.restore()
}
