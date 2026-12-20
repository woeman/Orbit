function instruments(g,S,G,atlas){
 let {K,W,H}=S
 const ink='#f8f0db',dim='#a7bdc9',cyan='#7ee8ec',red='#ff815c',gold='#ffbf72',sea='#72ebc1',night='#071220',mono='DMMono',cond='Barlow',body='DMSans'
 g.save();g.scale(K,K)
 S.picks=[]
 function text(msg,x,y,sz=15,c=ink,font=body,align='left',shadow=false){
   g.save();g.font=(font===cond?'700 ':'400 ')+sz+'px '+font;g.textAlign=align;g.textBaseline='middle'
   if(shadow){g.shadowColor='#01060e';g.shadowBlur=5*K}
   g.fillStyle=c;g.fillText(msg,x,y);g.restore()
 }
 function line(a,b,c,width=1,alpha=1,dash){
   g.save();g.globalAlpha*=alpha;g.beginPath();g.lineWidth=width;g.strokeStyle=c;g.moveTo(...a);g.lineTo(...b);if(dash)g.setLineDash(dash);g.stroke();g.restore()
 }
 function rect(x,y,w,h,col,border,r=0,lw=1){
   g.beginPath();if(r)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h)
   if(col){g.fillStyle=col;g.fill()}
   if(border){g.strokeStyle=border;g.lineWidth=lw;g.stroke()}
 }
 function poly(pts,col,stroke,lw=1){
   g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()
   if(col){g.fillStyle=col;g.fill()}if(stroke){g.lineWidth=lw;g.strokeStyle=stroke;g.stroke()}
 }
 function circle(x,y,r,col,stroke,lw=1,f=1){
   g.beginPath();g.arc(x,y,r,0,Math.PI*2*f)
   if(col){g.fillStyle=col;g.fill()}if(stroke){g.lineWidth=lw;g.strokeStyle=stroke;g.stroke()}
 }
 function light([x,y],color,r,a){
   if(a<=0||r<=0)return
   let grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,ink);grad.addColorStop(.13,color)
   grad.addColorStop(.36,color+'65');grad.addColorStop(1,color+'00')
   g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=sat(a);rect(x-r,y-r,r*2,r*2,grad);g.restore()
 }
 function sprite(j,x,y,h){let w=h*192/112;g.drawImage(atlas,0,j*112,192,112,x-w/2,y-h/2,w,h)}
 return {ink,dim,cyan,red,gold,sea,night,mono,cond,body,text,line,rect,poly,circle,light,sprite}
}
function effects(g,S,G,B){
 const {night,ink,dim,cyan,gold,sea,red,mono,text,line,rect,poly,circle,light}=B
 const {W,H,project:P,depth,live,deploy,scan,phone}=S,t=G.clock,b=G.time,hover=G.hover
 function ring(p,r,c,width,alpha,dash){
  g.save();g.strokeStyle=c;g.lineWidth=width;g.globalAlpha*=alpha
  if(dash)g.setLineDash(dash)
  g.beginPath()
  for(let j=0;j<=44;j++){
   let a=j/44*tau,up=norm(p),right=norm(cross(up,[0,1,0])),forward=cross(right,up)
   let rp=P(add(p,add(scale(right,r*cos(a)),scale(forward,r*sin(a)))))
   if(j===0)g.moveTo(...rp);else g.lineTo(...rp)
  }g.stroke();g.restore()
 }
 function bracket(x,y,d,c){
  let k=max(4,d*.36)
  for(let i of [-1,1])for(let j of [-1,1]){
    let p=[x+i*d,y+j*d]
    line(p,[p[0]-i*k,p[1]],c,1.5);line(p,[p[0],p[1]-j*k],c,1.5)
  }
 }
 function streak(a,b,c,amp,r=1.6){
   for(let [k,f] of [[7,.055],[3,.22],[1,.91],[.4,.94]])line(a,b,k<.8?ink:c,r*k,f*amp)
 }
 // Mark the actual layer height as well as the screen-space ship on it.
 if(deploy&&G.cam!=='follow'&&!G.cine?.strength){
  for(let {key,at:[x,y],poly:shape} of S.targets){
   let c=G.cells[+key.slice(5)]
   if(!live&&G.fleet.some(a=>a.c===c))continue
   if(hover===key)poly(shape,'#ffb64c2b',gold,1.6)
   let d=phone?2.8:3.6
   line([x-d,y],[x+d,y],cyan,1.4,.82);line([x,y-d],[x,y+d],cyan,1.4,.82)
  }
  let a=G.fleet[G.pick],c=a.c
  if(live&&S.assets[G.pick]&&G.orders.some(x=>x.id===G.pick&&x.point)){
    const end=cellPosition(c),start=S.assets[G.pick].ground
    if(hypot(...sub(end,start))>.65){
       let prev=start
       for(let i=1;i<=28;i++){
         let q=transfer(start,end,i/28)
         if(!S.occult(q)&&!S.occult(prev))line(P(prev),P(q),gold,1.45,.72,[4,3])
         prev=q
       }
       if(!S.occult(end))ring(end,.44,gold,1.5,.83)
    }
  }
  if(c.l!==G.deck&&!G.slice&&!S.occult(cellPosition(c))){
    let p=cellPosition(c),q=scale(norm(p),radiusOf(G.deck))
    line(P(p),P(q),gold,1.35,.86,[3,4]);ring(q,.25,gold,1,.9)
  }
 }
 // Hollow echoes occupy real 3D cells. The bar height is a clue to identity.
 if(!G.review&&!G.cine?.strength)for(let {a,at:[x,y],p,origin} of S.orbs){
  let color=a.seen?dim:red,hot=hover==='echo:'+a.id,focus=scan&&!a.seen&&G.pings>0
  let pulse=(t*.54+.27*a.id)%1,r=focus?(phone?14:17):phone?5.5:9
  if(a.seen){line([x-4,y-4],[x+4,y+4],dim);line([x-4,y+4],[x+4,y-4],dim);continue}
  ring(p,.57,color,1,.47);if(scan&&hypot(x-origin[0],y-origin[1])>4)line(origin,[x,y],red,1,.8)
  if(scan)S.picks.push({at:[x,y],key:'echo:'+a.id,r:phone?21:30})
  g.save();g.globalAlpha=(1-pulse)*.48;circle(x,y,r+pulse*(phone?11:21),null,color,1.3);g.restore()
  light([x,y],color,hot?47:25,.38)
  if(focus){
    circle(x,y,r,'#251818ee',hot?ink:color,1.4)
    if(hot)bracket(x,y,22,gold)
    for(let k=0;k<a.signal;k++){
      let xp=x+5*(k-(a.signal-1)/2),hh=5+k*3.3
      line([xp,y+5],[xp,y+5-hh],k===2?gold:color,2.3)
    }
  }else{
    poly([[x,y-r],[x+r,y],[x,y+r],[x-r,y]],'#1b1117c7',color,1.25)
    circle(x,y,2,color)
  }
 }
 if(scan&&G.scan&&!S.occult(cellPosition(G.fleet[G.scan.id].c))){
  const q=(t-G.scan.start)/1.25,p=cellPosition(G.fleet[G.scan.id].c)
  if(q>=0&&q<1){
   ring(p,.09+q*4.3,cyan,2.1,(1-q)*.86)
   let beam=P(S.assets[G.scan.id]?.pos||add(p,[0,.2,0]));light(beam,cyan,100,.7*(1-q)**2)
   if(q<.55&&S.assets[2]&&!S.occult(S.assets[2].pos)&&clearBeam(p,S.assets[2].pos))streak(P(S.assets[2].pos),beam,cyan,1-q/.55,1.4)
  }
 }
 const labels=[]
 for(let o of S.ships.slice().sort((a,b)=>depth(b.pos)-depth(a.pos))){
  let {index:j,pos,ground:p,hp}=o,at=P(pos),[x,y]=at,k=S.zoomUnit(pos),friend=j<5
  if(o.wing){
    if(S.occult(pos))continue
    const exhaust=tr(o.mat,[0,0,-2])
    if(dot(sub(S.cam.eye,exhaust),sub(exhaust,pos))>-.2){
      light(P(exhaust),cyan,min(12,.19*k),.84)
      if(live)streak(P(tr(o.mat,[0,0,-4.35])),P(exhaust),cyan,.77,1.04)
    }
    if(o.kestrel&&G.kit.kestrel==='guard'&&!S.occult(S.assets[0].pos)&&clearBeam(pos,S.assets[0].pos)&&((S.poses?.[0].shield??G.kit.shield)>0))line(at,P(S.assets[0].pos),cyan,1.45,.45,[3,3])
    if(deploy)S.picks.push({at,key:'unit:'+j,r:min(14,k*.31)})
    continue
  }
  let on=deploy&&G.pick===j&&!G.playing&&!G.cine?.strength&&G.cam!=='follow',marked=G.fleet[j].seen&&!friend,accent=on?gold:friend?cyan:red
  if(live&&hp<=0||S.occult(pos))continue
  if(live&&!friend&&!G.fleet[j].seen&&G.pings&&deploy)S.picks.push({at,key:'echo:'+j,r:max(19,k*.59)})
  if(deploy&&friend)S.picks.push({at,key:'unit:'+j,r:max(phone?12:18,min(k*.51,42))})
  let clear=G.cam!=='follow'&&!G.cine?.strength
  if(clear||!live)ring(p,j===4?.92:.74,accent,on?1.85:1,live?.43:on?.97:.57)
  if(on){
   if(!live)poly(corners(G.fleet[j].c,.92).map(P),null,gold,1.45)
   bracket(x,y,min(52,max(14,k*.65)),gold)
  }
  const fullShield=G.kit.shield??(G.kit.refit==='plate'?30:0)
  if(j===0&&(S.poses?.[0].shield??fullShield)>0){
    let shield=S.poses?.[0].shield??fullShield
    ring(p,.99,cyan,2.25,.85,[7,2])
    if(!G.cine?.strength&&G.cam!=='follow'){
      const r=phone?18:27
      rect(x-r,y+min(k*.69,62)+6,r*2,3,night)
      rect(x-r,y+min(k*.69,62)+6,r*2*shield/fullShield,3,cyan)
    }
    let strike=G.battle?.events.findLast(e=>e.to===0&&e.t<=b&&['latch','shot','pulse'].includes(e.type))
    if(strike&&b-strike.t<.8)light(at,cyan,k*1.52,.84*exp(-4*(b-strike.t)))
  }
  if(o.cloaked){
    ring(p,1,sea,1.6,.84,[5,4])
    let rad=min(104,k*1.1)
    let fog=g.createRadialGradient(x,y,rad*.45,x,y,rad)
    fog.addColorStop(0,'#69edce00');fog.addColorStop(1,'#69edce38');circle(x,y,rad,fog,'#85ffdf77')
  }
  if(live&&b>0&&[0,1,3,4,6].includes(j)){
    let before=snapshot(G,max(0,b-.32))[j].p
    if(hypot(...sub(p,before))>.07){
      let q=tr(o.mat,[0,0,-1.78]),u=P(q)
      if(j!==4){streak(P(add(q,scale(sub(before,p),1.22))),u,accent,.51,1);light(u,accent,13,.82)}
    }
  }
  if(deploy&&on&&(j===2||j===1)){
    const r=j===1?4.5:G.kit.refit==='relay'?7:4.1
    ring(p,r,sea,1,.7,[3,5])
    for(let target of S.ships){
      if(target.wing||j===target.index||target.index>=5||j===2&&target.index<3)continue
      if(hypot(...sub(target.ground,p))<r&&!S.occult(target.ground)&&clearBeam(target.ground,p)){
       line(at,P(target.pos),sea,1.35,.8,[4,3]);ring(target.ground,.92,sea,1.65,.83)
      }
    }
  }
  if(j===4)for(let [i,d] of [...S.dots.values()].entries()){
    let glow=.35+.48*sin(t*3.6+i*.31)**2
    light(P(d),sea,min(6,k*.11),glow)
  }
  if((marked&&scan&&!live)||live&&clear&&(j===0||j===7||j===3||hp<100)){
   let width=phone?36:57,ay=y-min(k*(j===7?1.03:.61),66)-(phone?6:9)
   if(x>0&&x<W&&ay>54&&ay<H-70)labels.push([x,ay,width,j,hp,accent])
  }
 }
 if(live){
  for(let e of G.battle.events){
   let u=b-e.t;if(u<0||u>1.22)continue
   let a=e.from,d=e.to,source=S.assets[a]?.pos||add(S.poses[a].p,[0,.28,0]),dest=S.assets[d]?.pos||add(S.poses[d].p,[0,.26,0])
   if(S.occult(dest)||e.type!=='death'&&(S.occult(source)||!clearBeam(source,dest)))continue
   let q=P(source),p=P(dest),c=a>=5?red:cyan
   if(e.type==='death'){
    let R=min(300,max(86,S.zoomUnit(dest)*2.6))
    light(p,gold,R*1.3,1.6*exp(-4.4*u))
    ring(dest,u*2.95,gold,2.4,exp(-3.1*u))
    for(let j=0;j<115;j++){
      let v=u-(j%12)*.013;if(v<0)continue
      let theta=2.39996*j,dist=R*(.24+.76*(j*57%91)/91)*(1-exp(-2.8*v)),z=sin(j*4.3)
      let xy=f=>[p[0]+cos(theta)*dist*f,p[1]+sin(theta)*dist*f*(.61+.35*z)+v*9]
      line(xy(.82+.116*sat(v*2)),xy(1),j%5?gold:ink,j%3+1,sat(1-v/(.34+j%23*.034)))
    }
   }else if(e.type==='pulse'||e.type==='reveal'){
    ring(source,u*3.35,red,2,1-u/.99>0?1-u/.99:0)
    light(q,red,86,exp(-4*u));if(e.type==='pulse'&&u<.61)streak(q,p,red,1-u/.61)
   }else if(e.type==='repair'||e.type==='link'||e.type==='latch'){
    let color=e.type==='repair'?sea:e.type==='link'?cyan:red
    if(u<.88){streak(q,p,color,.37*(1-u/.88),1.25);light(mix(q,p,u/.88),color,14,.96);ring(dest,.38+u,color,1.8,1-u/.88)}
   }else if(e.type==='shot'&&u<.61){
    let orig=a===4?[...S.dots.values()].filter((x,i)=>i%16===1).map(P):[q]
    if(e.kestrel&&S.kestrel){
      let muzzle=tr(S.kestrel.mat,[0,0,1.77])
      if(!S.occult(muzzle)&&clearBeam(muzzle,dest)){
       const m=P(muzzle);orig.push(m);light(m,cyan,25,exp(-6*u))
      }
    }
    if(e.wings&&S.wings)for(let wing of S.wings){
     let muzzle=tr(wing.mat,[.47*wing.wing,0,2])
     if(!S.occult(muzzle)&&clearBeam(muzzle,dest)){
       let m=P(muzzle);orig.push(m);light(m,gold,17,exp(-9*u))
     }
    }
    for(let origin of orig){
     let z=sat(u/.27),q0=mix(origin,p,max(0,z-.38)),q1=mix(origin,p,z)
     if(z<1)streak(q0,q1,c,1,a===4?1.4:2.7)
     light(q1,c,18,(1-z*.4)*sat(1-u/.49))
     streak(origin,p,c,sat(1-u/.43)*.44,1.27)
    }
    light(p,c,39,exp(-10*abs(u-.29)))
   }
  }
 }
 let occupied=[]
 for(let [x,y,w,j,hp,c] of labels.sort((a,b)=>b[3]-a[3])){
  if(occupied.some(([xx,yy])=>abs(x-xx)<w+10&&abs(y-yy)<24)&&j!==0)continue
  occupied.push([x,y])
  if(!phone||[0,8].includes(j)||scan)text(unitName(G,j).toUpperCase(),x,y-7,phone?10:12,c,mono,'center',true)
  if(live){rect(x-w/2-1,y+1,w+2,5,'#020913ed');rect(x-w/2,y+2,w*hp/100,3,c)}
 }
}
