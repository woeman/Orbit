// Instrument plate, star chart and orbital cutaway use one scaled hit space.
function createChart(makeCanvas){
 const disk=makeGalaxy(makeCanvas),planet=makeSaturn(makeCanvas)
 const {PI,cos,sin,sqrt,hypot,abs,max,min,pow}=Math,tau=2*PI
 const clamp=v=>min(1,max(0,v)),ease=v=>(v=clamp(v),v*v*(3-2*v))
 const blend=(a,b,u)=>a+(b-a)*u
 const chalk='#fff3dc',cold='#a5bfce',amber='#ffb370',aqua='#84eeef',coral='#ff785a',mint='#80ecc0',dark='#040b15',navy='#071422ef',hair='#385265',mono='DMMono',body='DMSans',bold='Barlow'
 const fmt=v=>Math.floor(v+.0001)
 function chart(g,w,h,G){
  const phone=w/h<1.12,K=phone?min(w/444,h/710):min(w/1356,h/784),W=w/K,H=h/K
  const M=phone?16:37,C=W/2,top=phone?143:93,base=H-(phone?210:139),mid=(top+base)/2
  const t=G.clock,beat=G.time,fade=ease(G.zoomIn),local=G.local
  const buttons=[],hit=(key,x,y,w,h,label)=>buttons.push({key,x,y,w,h,label})
  function line(x,y,a,b,c,l=1,alpha=1,dash){
   g.save();g.strokeStyle=c;g.globalAlpha*=alpha;g.lineWidth=l
   if(dash)g.setLineDash(dash)
   g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();g.restore()
  }
  function dot(x,y,r,c,b,l=1){
   g.beginPath();g.arc(x,y,r,0,tau)
   if(c){g.fillStyle=c;g.fill()}if(b){g.strokeStyle=b;g.lineWidth=l;g.stroke()}
  }
  function rect(x,y,w,h,c,b,r=0,l=1){
   g.beginPath();if(r)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h)
   if(c){g.fillStyle=c;g.fill()}if(b){g.strokeStyle=b;g.lineWidth=l;g.stroke()}
  }
  function text(s,x,y,size=16,c=chalk,f=body,a='left',shadow=false){
    g.save();g.fillStyle=c;g.font=(f===bold?'700 ':'400 ')+size+'px '+f
    g.textBaseline='middle';g.textAlign=a
    if(shadow){g.shadowColor='#00040a';g.shadowBlur=4*K}
    g.fillText(s,x,y);g.restore()
  }
  const tag=(s,x,y,c=cold,a='left',z=13)=>text(s,x,y,z,c,mono,a,true)
  function glow(x,y,c,r,alpha){
    g.save();g.globalAlpha*=alpha;g.globalCompositeOperation='lighter'
    let a=g.createRadialGradient(x,y,0,x,y,r)
    a.addColorStop(0,chalk);a.addColorStop(.095,c);a.addColorStop(.36,c+'60');a.addColorStop(1,c+'00')
    rect(x-r,y-r,r*2,r*2,a);g.restore()
  }
  function gradient(y,h,a,b){let v=g.createLinearGradient(0,y,0,y+h);v.addColorStop(0,a);v.addColorStop(1,b);rect(0,y,W,h,v)}
  function btn(key,s,x,y,w,h,kind='',f=16,sub=''){
    const on=kind==='on',cta=kind==='main',coldBtn=kind==='dim',hot=G.hover===key||G.focus===key
    let fg=cta?dark:coldBtn?cold:on||hot?aqua:chalk
    rect(x,y,w,h,cta?hot?'#ffd199':amber:hot?'#243e4e':on?'#123241':navy,cta?'#ffca8e':hot||on?aqua:hair,4,hot?1.8:1)
    if(G.focus===key)rect(x-3,y-3,w+6,h+6,null,chalk,5,2)
    text(s,x+w/2,y+h/2-(sub?10:0),f,fg,cta||sub?bold:body,'center')
    if(sub)text(sub,x+w/2,y+h/2+13,phone?11:13,cta?'#372513':cold,mono,'center')
    hit(key,x,y,w,h,s+' '+sub)
  }
  function marker(x,y,c,d,active){
    glow(x,y,c,active?57:26,active?.8:.67)
    dot(x,y,3.6,chalk);dot(x,y,d,null,c,1.3)
    if(active){
      dot(x,y,d+6,null,c+'83',.9)
      for(let j=0;j<4;j++){
       const a=t*.26+j*PI/2
       line(x+(d+3)*cos(a),y+(d+3)*sin(a),x+(d+10)*cos(a),y+(d+10)*sin(a),c,1.8)
      }
    }
  }
  const zoom=min(1.12,(base-top)/(W*.46))*(phone?1.11:1.03)*G.zoom
  const opt={yaw:G.yaw,zoom,cx:C,cy:mid}
  const proj=pos=>disk.project(...pos,W,H,t,opt)
  let origin=proj(sites[0].pos)
  const z=1+8*pow(fade,2.75)
  opt.zoom*=z;opt.cx+=(C-origin[0])*(z-1+fade);opt.cy+=(mid-origin[1])*(z-1+fade)
  const points=sites.map(s=>proj(s.pos))
  g.save();g.scale(K,K);rect(0,0,W,H,'#02060e')
  disk(g,W,H,t,{...opt,opacity:1-.81*ease((fade-.3)/.6)})
  if(fade<.94){
   g.save();g.globalAlpha*=1-ease(fade*1.57)
   const [sx,sy]=points[0]
   // Curved transfer tracks lift out of the projected plane of the disk.
   function path(i,u){
    const [x,y]=points[i]
    let U=1-u,j=(i===4?-1:1),lift=(phone?38:85)*G.zoom
    return [blend(sx,x,u)+j*4*U*u*(y-sy)*.16,blend(sy,y,u)-j*4*U*u*lift]
   }
   function drawPath(i,c,l,a,dash){
    g.save();g.globalAlpha*=a;g.strokeStyle=c;g.lineWidth=l
    if(dash)g.setLineDash(dash)
    g.beginPath();g.moveTo(sx,sy)
    for(let q=0;q<=60;q++)g.lineTo(...path(i,q/60))
    g.stroke();g.restore()
   }
   for(let i=1;i<sites.length;i++){
    const online=G.settled.includes(i),moving=G.flight?.i===i,active=G.pick===i
    const col=online?mint:moving?aqua:active?amber:cold
    if(moving||active||online){
     drawPath(i,dark,4,.54);drawPath(i,col,moving?2.2:1.6,.88,online?null:[6,4])
    }
    if(moving){
     const u=clamp((G.ticks-G.flight.start)/(20*G.flight.duration))
     let [x,y]=path(i,u),[x2,y2]=path(i,u+.009)
     for(let v=0;v<20;v++){
       let a=u-v*.007
       if(a<=0)break
       let p=path(i,a),q=path(i,max(0,a-.008))
       line(...p,...q,aqua,2.8-2*v/20,1-v/20)
     }
     glow(x,y,aqua,44,.73)
     g.save();g.translate(x,y);g.rotate(Math.atan2(y2-y,x2-x))
     rect(-9,-4,16,8,chalk,dark,2);rect(-7,-4,4,8,coral)
     rect(7,-2,4,4,cold);for(let k of [-1,1])rect(-6,5*k-1,10,2,aqua)
     g.restore()
     const q=clamp(u*7)*clamp((1-u)*7)
     if(q>.03){
      g.save();g.globalAlpha*=q;g.translate(x,y);g.rotate(Math.atan2(y2-y,x2-x)+.4)
      for(let j=0;j<5;j++){
       let s=(beat*.88+.2*j)%1
       g.beginPath();g.ellipse(0,0,4+12*s,11+29*s,.12,0,tau)
       g.strokeStyle='rgba(142,240,255,'+(1-s)*.84+')';g.lineWidth=1.6-s;g.stroke()
      }
      g.restore()
     }
    }
   }
   // Radar sweeps are timed to the actual detection event.
   if(nextScan(G)<3.5||G.time>0&&nextScan(G)>14.4){
    let v=(nextScan(G)<4?3.5-nextScan(G):18.5-nextScan(G))/4.1
    let angle=tau*v,outer=hypot(W,H)
    g.save();g.translate(sx,sy);g.rotate(angle)
    let fan=g.createRadialGradient(0,0,12,0,0,W*.64);fan.addColorStop(0,'#ee714552');fan.addColorStop(1,'#ee714500')
    g.globalAlpha*=sin(PI*clamp(v))*.71;g.fillStyle=fan
    g.beginPath();g.moveTo(0,0);g.arc(0,0,outer,-.37,0);g.closePath();g.fill()
    line(0,0,outer,0,coral,1.15,.57);g.restore()
   }
   for(let [i,[x,y]] of points.entries()){
    const online=G.settled.includes(i),moving=G.flight?.i===i,key='site:'+i
    let active=G.pick===i||G.hover===key||G.focus===key
    const c=online?mint:moving?aqua:active?amber:i?chalk:aqua
    const dy=(i===1||i===2?-1:1),dx=i===0?-1:1
    const L=phone?13:23,width=phone?91:120
    let px=min(W-M-width,max(M,x+dx*L-(dx<0?width:0))),py=min(base-56,max(top+13,y+dy*(L+9)-19))
    let info=moving?'IN TRANSIT':online?'ONLINE':i?(sites[i].cost+(G.quiet?6:0))+' CR':'SHIPYARD'
    if(phone&&i===0)py=min(base-52,max(top+35,y+19))
    line(x,y,px+(dx<0?width:0),py+19,c,1,.86)
    rect(px,py,width,phone?38:44,'#030d19d9',active?c:'#40576b9c',3)
    text(sites[i].name.toUpperCase(),px+9,py+(phone?11:13),phone?16:19,c,bold)
    tag(info,px+9,py+(phone?28:32),moving||online?c:cold,'left',phone?10.5:11)
    marker(x,y,c,active?15:8,active)
    if(!local&&fade<.2){hit(key,px,py,width,44,sites[i].name);hit(key,x-18,y-18,36,36,sites[i].name)}
   }
   g.restore()
  }
  if(fade>.16){
    g.save();g.globalAlpha*=ease((fade-.16)/.66)
    const r=min(W*(phone?.244:.178),(base-top)*.426)*(.13+.87*ease((fade-.15)/.85))
    const x=C,y=mid
    planet(g,x,y,r,t)
    const theta=1.04+.21*sin(t*.086)+.14*cos(G.time*.066),R=2.73
    const P=a=>planet.project(R*cos(a),0,R*sin(a),x,y,r)
    let [u,v]=P(theta)
    let prev=P(0)
    for(let j=1;j<127;j++){
     let a=j/126*tau,p=P(a)
     if(p[2]>0||abs(cos(a))>.74)line(prev[0],prev[1],p[0],p[1],aqua,.94,.44)
     prev=p
    }
    const mr=max(4,r*.057)
    glow(u,v,aqua,mr*3.4,.52)
    let moon=g.createRadialGradient(u-mr*.54,v-mr*.57,0,u,v,mr*1.22)
    moon.addColorStop(0,'#fffdeb');moon.addColorStop(.45,'#a2c4d6');moon.addColorStop(.75,'#24465f');moon.addColorStop(1,dark)
    dot(u,v,mr,moon,aqua,.84);dot(u,v,mr+9,null,aqua,.9)
    for(let j=0;j<(G.upgraded?2:1);j++){
     const a=t*.18+j*PI,p=u+cos(a)*(mr+9),q=v+sin(a)*(mr+9)
     rect(p-5,q-2.6,10,5.2,chalk,dark,1);glow(p,q,amber,13,.75)
    }
    if(fade>.76){
     const tx=min(W-M-122,u+44),ty=min(base-59,v+52)
     line(u+4,v+5,tx,ty,aqua,1)
     rect(tx-6,ty-10,138,42,'#03111ce6',hair,3)
     text('ENCELADUS',tx+5,ty+2,18,aqua,bold)
     tag(G.upgraded?'2 YARDS ACTIVE':'1 YARD ACTIVE',tx+5,ty+20,cold,'left',12)
     if(!phone){
      tag('SOL   /   VI',M,top+52,amber)
      text('SATURN',M,top+91,49,chalk,bold)
      tag('HIDDEN INDUSTRY',M,top+134,cold)
     }
    }
    g.restore()
  }
  if(fade>.1&&fade<.92){
    const a=sin((fade-.1)/.82*PI)
    g.save();g.globalAlpha*=a*a
    for(let j=0;j<240;j++){
     let angle=2.39996*j,d=pow((j*.382+fade*.54)%1,1.9)*W*.72
     line(C+cos(angle)*d,mid+sin(angle)*d,C+cos(angle)*d*1.17,mid+sin(angle)*d*1.17,j%3?cold:chalk,.84,.51)
    }
    glow(C,mid,aqua,min(W,H)*.48,.69);g.restore()
  }
  
  // The lower instrument strip always describes the object under command.
  gradient(0,top+34,'#020812fe','#02091200')
  gradient(base-56,64,'#040c1600','#030b15fc')
  rect(0,base,W,H-base,'#040c17fa');line(M,base,W-M,base,hair,1.2)
  const y=phone?32:44
  g.save();g.translate(M+3,y);g.transform(1,0,-.31,1,0,0)
  for(let i=0;i<3;i++)rect(8*i,-10,6,20,[amber,coral,aqua][i])
  text('ORBIT',31,-1,29,chalk,bold);g.restore()
  if(!phone){
    line(M+115,y-20,M+115,y+19,hair)
    tag('12 / KESTREL',M+140,y-10,amber)
    tag(G.complete?'THREE ROUTES SAFE':'HIDE THREE HAVENS',M+140,y+12,cold)
  }
  const E=G.heat>=75?coral:G.heat>=50?amber:aqua
  const A=phone?M:M+346,B=phone?C-49:M+535,D=phone?W-M-110:M+759,j=phone?97:42
  tag('CREDITS',A,j-12,cold,'left',12)
  text(String(fmt(G.credits)),A,j+12,27,chalk,bold)
  tag('+'+cashRate(G).toFixed(1)+'/s',A+47,j+14,mint,'left',12)
  tag('EXPOSURE',B,j-12,cold,'left',12)
  if(!phone)tag('+'+heatRate(G).toFixed(2)+'%/s',B+153,j-12,E,'right',11)
  text(fmt(G.heat)+'%',B,j+12,25,E,bold)
  const len=phone?52:102
  for(let k=0;k<15;k++)rect(B+51+len*k/15,j+5,len/15-1.5,13,k<G.heat*.15?E:hair)
  tag('HAVENS',D,j-12,cold,'left',12)
  text(G.settled.length+' / 3',D,j+12,25,chalk,bold)
  for(let k=0;k<3;k++)dot(D+62+17*k,j+13,5,k<G.settled.length?mint:navy,k<G.settled.length?mint:hair,1.6)
  const X=W-M-(phone?270:311)
  btn('sound',G.sound?'Mute':'Sound',X,y-19,phone?61:70,38,G.sound?'on':'',14)
  btn('help','?',X+(phone?67:78),y-19,40,38,'',18)
  if(!G.end){
   btn('speed',G.speed+'×',W-M-(phone?156:185),y-19,phone?48:57,38,G.speed===1?'':'on',16)
   btn('time',G.playing?'II   Pause':G.ticks?'RESUME':'START',W-M-(phone?102:120),y-19,phone?102:120,38,G.playing?'on':'main',G.playing?16:19)
  }
  line(M,top-8,W-M,top-8,hair,1,.83)
  function info(){
    const active=!!G.flight
    if(!G.local){
     if(!G.playing&&!G.ticks&&!G.flight&&G.zoom===1&&G.yaw===0){
       const save=G.resume,wd=phone?(save?109:127):158
       btn(save?'resume':'run',save?'Resume '+(1+save.log.length)+'/3':'Convoy run',M,top+2,wd,phone?39:45,'main',phone?16:19)
       btn('duel',save&&phone?'Duel':'Quick duel',M+wd+7,top+2,phone?(save?66:106):128,phone?39:45,'on',phone?15:18)
       if(save)btn('run','New run',M+wd+(phone?80:142),top+2,phone?83:120,phone?39:45,'',phone?15:18)
     }
     else if((phone||G.zoom!==1||G.yaw!==0)&&!G.film)btn('map','Recenter',M,top+6,88,34,'',14)
     else if(!G.film)tag('DRAG TO ROTATE    /    SCROLL TO ZOOM',M,top+18,cold,'left',12)
    }else if(phone)tag('SOL   /   VI',M,top+20,amber)
    const exposed=active&&!G.flight.quiet&&!G.settled.includes(4)&&G.flight.arrive-G.ticks>nextScan(G)*20
    const col=G.settled.includes(4)?mint:exposed?coral:nextScan(G)<=3.5?amber:cold
    const radar=G.settled.includes(4)?'RADAR SHIELDED':(exposed?(phone?'RISK / ':'AT RISK   /   '):'')+'SCAN IN '+Math.ceil(nextScan(G))+'s'
    tag(radar,W-M,top+20,col,'right',phone?12:14)
    if(!G.playing&&(!phone||G.ticks||G.flight||G.local))tag('II  PAUSED',C,top+20,amber,'center',13)
    // Live launch consequences sit over the field, clear of the selected route.
    const number=quietArrivals(G),limit=scanWindow(G.heat)
    const cx=phone?C:W-M-198,cy=phone?H-19:base-33
    if(!phone)rect(cx-198,cy-19,396,38,'#020d1aee',hair,4)
    const forecast=(G.upgraded?'2 DRONES':'NO DRONES')+'   /   '+(number>=2?'6s VEIL':number+' OF 2 QUIET')+'   /   '+limit+'s TO SIGNAL'
    tag(forecast,cx,cy,E,'center',phone?12:13)
    if(active){
     const f=G.flight,r=(G.ticks-f.start)/(f.arrive-f.start),x=phone?C-139:M,u=base-56
     const d=phone?278:342
     rect(x,u,d,43,navy,hair,4)
     tag(sites[f.i].name.toUpperCase()+'   /   '+(f.quiet?'QUIET':'DIRECT'),x+13,u+16,exposed?coral:aqua,'left',13)
     tag(((f.arrive-G.ticks)/20).toFixed(1)+'s',x+d-12,u+16,chalk,'right',13)
     rect(x+12,u+30,d-24,3,hair);rect(x+12,u+30,(d-24)*r,3,exposed?coral:aqua)
    }
    if(G.msg&&t<G.until){
     let y=active||!phone?base-88:base-35
     const len=min(W-2*M,Math.max(277,G.msg.length*8.8+32))
     rect(C-len/2,y-17,len,34,'#041422f5',hair,4)
     text(G.msg,C,y,phone?13:16,aqua,body,'center')
    }
    let id=G.pick,s=sites[id],p=flightPlan(G),online=G.settled.includes(id)
    let title=s.name.toUpperCase()
    let desc=s.desc,stats='',danger=false
    if(id===0){
     if(!local){desc=G.ticks||G.flight||G.playing?'Settle three havens. Defend each in turn.':G.resume?'Resume your convoy or start a new run.':'Settle three havens or skip to the convoy.';stats='Stay below 100%. Save 20 CR for a refit.'}
     else if(G.upgraded){desc='Two Outriders will join your Interceptor.';stats='+'+cashRate(G).toFixed(1)+' credits/s   /   +1.18% exposure/s'}
     else{desc='A second yard builds two escort drones.';stats='+1.2 credits/s   /   +0.52% exposure/s'}
    }else if(online){
      stats='Haven online. Select another star.'
    }else{
      danger=p.exposed
      stats=p.duration+'s transit   /   +'+p.heat+'% exposure'+(p.exposed?'   /   scan +22%':'')
    }
    const pad=phone?M:M+181,yy=phone?base+27:base+39
    text(title,pad,yy,phone?27:36,chalk,bold)
    text(desc,pad,yy+(phone?30:35),phone?15:18,cold)
    tag(stats,pad,yy+(phone?55:64),danger?coral:aqua,'left',phone?12:14)
    if(!phone){
     if(local){tag('SHIPYARD',M,base+53);text(G.upgraded?'02 ONLINE':'01 ONLINE',M,base+81,25,aqua,bold)}else btn('home','View Saturn',M,base+41,146,56,'',17)
     line(M+164,base+27,M+164,H-27,hair)
    }else if(!local)btn('home','Saturn',W-M-96,base+9,96,36,'',15)
    let dx=phone?M:W-M-566,dy=phone?base+107:base+39,dw=phone?(W-M*2-14)/3:182
    const bw=phone?dw:182
    const control=(j,k,label,style,sub)=>btn(k,label,dx+(dw+(phone?7:10))*j,dy,bw,phone?62:61,style,phone?17:20,sub)
    control(0,'mask','Decoy ×'+G.scrubs,G.scrubs&&G.credits>=15?'':'dim',G.scrubs?'15 CR / −18%':'SPENT')
    if(!id||online){
     if(!G.upgraded)control(1,'yard','Yard + drones',G.credits<22?'dim':'','22 CR / +13%')
     else if(local){tag('INCOME',dx+dw*1.5+8,dy+18,cold,'center');text('+'+cashRate(G).toFixed(1)+' CR/s',dx+dw*1.5+8,dy+42,20,mint,bold,'center')}else control(1,'home','Two yards','on','ONLINE')
     const next=sites.findIndex((s,i)=>i!==0&&!G.settled.includes(i)&&G.flight?.i!==i)
     if(local)control(2,'map','GALAXY','main','CHOOSE A STAR')
     else if(next>0)control(2,'site:'+next,'PLOT ROUTE','main',sites[next].name.toUpperCase())
    }else{
     control(1,'quiet',G.quiet?'Quiet  ON':'Quiet route',G.quiet?'on':'',G.quiet?'TAP FOR DIRECT':'+6 CR / +3s')
     let enough=G.credits+.0001>=p.cost
     control(2,'send',active?'IN FLIGHT':enough?'SEND ARK':'WAIT '+Math.ceil(p.delay)+'s',active||!enough?'dim':'main',p.cost+' CREDITS')
    }

  }
  if(!G.end)info()
  function modal(){
    buttons.length=0
    const guide=G.help,win=G.end==='safe',linked=win&&G.linked&&!G.complete
    const ww=phone?W-M*2:582,hh=guide?572:G.complete?377:phone?255:236
    const x=C-ww/2,v=guide?H/2-hh/2:H-hh-(phone?21:33),c=guide?amber:win?mint:coral
    if(guide)rect(0,0,W,H,'#020715c9')
    else rect(0,base,W,H-base,'#030a14')
    rect(x,v,ww,hh,'#051321fa',hair,6);rect(x+4,v,ww-8,3,c)
    if(guide){
     let a=x+24
     tag('12   /   KESTREL',a,v+34,amber)
     text('HIDE THREE HAVENS',a,v+75,36,chalk,bold)
     const groups=[
      ['Select a star. Send an ark.','Settle three stars before exposure hits 100%.','One ark crosses at a time. Pause to plan.'],
      ['Time your crossings.','A scan adds 22% and funds the rival fleet.','Fly quiet to slip past the 15s sweep.'],
      ['Build your escort.','A second yard adds two armed Outriders.','Two quiet flights hide cargo for 6s.'],
      ['Defend three supply routes.','Less exposure buys time. Win the first fight','to recover Kestrel. Repair cargo at the dock.']]
     groups.forEach(([a0,b0,c0],i)=>{
       let yy=v+128+i*91;text(a0,a,yy,21,aqua,bold)
       text(b0,a,yy+27,phone?15:17,chalk);text(c0,a,yy+49,phone?15:17,chalk)
     })
     btn('help','RETURN',x+ww-174,v+495,150,44,'main',18)
    }else{
     tag(G.complete?'KESTREL   /   03 OF 03   /   ALL CLEAR':win?'3 / 3  HAVENS ONLINE':'EXPOSURE   /   100%',C,v+29,c,'center')
     text(G.complete?'CONVOY DELIVERED':win?'THREE NEW SKIES':'EARTH SAW THE FLEET',C,v+73,phone?35:43,chalk,bold,'center')
     let msg=G.complete?G.complete+'% hull   ·   '+G.log.reduce((s,e)=>s+e.time,0).toFixed(1)+'s in combat   ·   '+G.outcome.reserve+' CR left':linked?'A Listener is tracking the last supply ship.':win?'Earth never located the shipyard.':'Try a quiet crossing during the scan.'
     text(msg,C,v+115,phone?15:18,chalk,body,'center')
     if(G.complete){
       const a=x+23,b=x+ww-23
       for(const [i,row] of G.log.entries()){
         const z=v+171+i*47
         line(a,z-23,b,z-23,hair,1,.8)
         text(row.moon,a,z,phone?19:22,chalk,bold)
         tag(row.assignment?row.assignment.toUpperCase():'STOCK',C-28,z,aqua,'center',phone?12:14)
         tag(row.time.toFixed(1)+'s',b-(phone?73:100),z,cold,'right',phone?12:14)
         tag(row.hull+'%',b,z,mint,'right',phone?13:15)
       }
       btn('again','PLAY AGAIN',C-98,v+307,196,47,'main',19)
     }else tag('Use decoys or switch to quiet flights.',C,v+145,cold,'center',phone?12:14)
     if(linked){
      btn('again','Restart',C-175,v+169,114,47,'',16)
      btn('convoy','DEFEND CONVOY',C-50,v+169,225,47,'main',20)
     }else if(!G.complete)btn('again',win?'PLAY AGAIN':'RETRY',C-98,v+169,196,47,'main',19)
    }
  }
  if(G.help||G.end)modal()
  g.restore()
  return {buttons,W,H,K,points}
 }
 chart.warm=()=>{const c=makeCanvas(86,86);planet(c.getContext('2d'),43,43,34,0)}
 return chart
}
function pickButton(S,x,y){
 for(let i=S.buttons.length-1;i>=0;i--){
  let b=S.buttons[i]
  if(x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h)return b.key
 }
 return ''
}
