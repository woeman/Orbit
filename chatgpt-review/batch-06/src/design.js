function overlay(g,S,film){
 const {i,t,w,h,aspect,narrow,project}=S;
 const K=min(w/1240,h/720),clay='#F1E7D0',ice='#83DFEC',fire='#FF7847',gold='#FFBA6A',dusk='#96ABB8',ion='#ACBBFF',night='#030813';
 const board=S.board,contact=isAlien(i),accent=contact?fire:i===2||i===3?'#74ecc4':gold;
 function text(s,x,y,size,col,face='DMMono',align='left',shadow=true){
   g.save();g.font=(face==='Barlow'?'700 ':'400 ')+size*K+'px '+face;g.fillStyle=col;g.textAlign=align;g.textBaseline='middle';
   if(shadow){g.shadowColor='#030811';g.shadowBlur=5*K}
   g.fillText(s,x,y);g.restore()
 }
 function line(a,b,col,width=1,alpha=1,dash){
   g.save();g.globalAlpha*=alpha;g.lineWidth=width*K;g.strokeStyle=col;
   if(dash)g.setLineDash(dash.map(d=>d*K));g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();g.restore()
 }
 function flare([x,y],col,r,a){
  if(a<.01)return;g.save();g.globalAlpha*=sat(a);g.globalCompositeOperation="lighter";
  const q=g.createRadialGradient(x,y,0,x,y,r*K);q.addColorStop(0,"#fff");q.addColorStop(.05,col);q.addColorStop(.23,col+'60');q.addColorStop(1,col+'00');
  g.fillStyle=q;g.fillRect(x-r*K,y-r*K,2*r*K,2*r*K);
  g.restore()
 }
 function beam(p,q,c,amp,r=2){
   if(amp<.01)return;let a=project(p),b=project(q);
   for(let [j,l] of [[8,.045],[4,.125],[1,.65],[.46,.81]])line(a,b,j<1?clay:c,r*j,l*amp);
 }
 function beacon(p,q,c,amp,phase){
   beam(p,q,c,amp,1.32)
   let xx=phase%1;
   beam(mix(p,q,max(0,xx-.12)),mix(p,q,xx),c,amp,2.1)
   flare(project(mix(p,q,xx)),c,21,amp)
 }
 function idmark(v,col,tag,dx,dy){
   let a=project(v),b=add(a,[dx*K,dy*K]);if(narrow)return
   if(b[0]<62*K||b[0]>w-62*K||b[1]<72*K||b[1]>h-80*K)return;
   line(mix(a,b,.5),b,col,1,.84)
   let right=dx>0;
   text(tag,b[0]+(right?5:-5)*K,b[1],14,col,'DMMono',right?'left':'right')
 }
 const mint='#65ffcd',tau2=2*PI;
 function wave(c,p,col,r=150,tilt=.38){
   if(p<=0||p>1)return;
   g.save();g.globalAlpha=sin(p*PI)*.74;g.strokeStyle=col;g.lineWidth=(2.1-1.4*p)*K;g.beginPath();g.ellipse(c[0],c[1],K*(13+r*p),K*(9+r*p*tilt),-.13,0,tau2);g.stroke();g.restore()
 }
 function target(p,sz,col,amount=1){
   let [x,y]=project(p),s=sz*K*amount;
   for(let j of [-1,1])for(let k of [-1,1]){
    let a=[x+j*s,y+k*s];line(a,[x+j*s*.61,y+k*s],col,1.4,amount*.91);line(a,[x+j*s,y+k*s*.61],col,1.4,amount*.91)
   }
 }
 if(board){
   let E=(a,b)=>ease(a,b,t);
   const {cargo,ear,tick,jet,swarm,pod,relay,tanker,lock,drift,slip,escape,hold,close,burst}=S;
   let wide=1-sat(close*2.1);
   if(!narrow&&wide>.01&&S.mode!=='top'&&abs(S.pitch)<.32){
    let corners=[[-6,4.5],[-6,-4.5],[6,4.5],[6,-4.5]],j=corners.sort((a,b)=>project([a[0],0,a[1]])[0]-project([b[0],0,b[1]])[0])[0]
    let at=y=>project([j[0],y,j[1]]);
    g.save();g.globalAlpha=wide;
    line(at(-3.3),at(3.3),ice,1,.7,[2,5]);
    for(let k=0;k<4;k++){
     let [x0,y0]=at((k-1.5)*2.2);
     if(x0>85*K&&y0>72*K&&y0<h-68*K){
      let col=k===S.focusLevel?gold:ice;line([x0-16*K,y0],[x0,y0],col,1.5,.85)
      text(['SUB','ECLIPTIC','HIGH','FAR'][k],x0-21*K,y0,13,col,'DMMono','right')
     }
    }
    g.restore()
   }
   if(wide>.02)for(let ship of S.ships){
    if(ship.id===4&&t>13)continue
    const c=isAlien(ship.id)?fire:ship.id===3?mint:gold,v=ship.pos,r=ship.id===3?1.24:ship.id===0?.98:.76,level=v[1]-.31;
    let p=x=>project([v[0]+r*cos(x*PI/22),level,v[2]+r*sin(x*PI/22)])
    for(let k=0;k<44;k++)if(k%11!==0)line(p(k),p(k+1),c,1.22,wide*.54)
   }
   if(wide>.05&&S.mode==='orbit'&&abs(S.yaw)<.65&&abs(S.pitch)<.3){
     g.save();g.globalAlpha=wide;
     if(t<5.65){idmark(tanker,gold,'TH–2',-53,-21);idmark(cargo,gold,'TH–3',60,40);idmark(swarm,mint,'NS–1',31,41)}
     if(t>=3.18&&t<10.8){idmark(jet,gold,'OL–1',-48,-42);idmark(tick,fire,'TICK',43,39)}
     if(t>=7.8&&t<14)idmark(S.rem,fire,'REMORA',44,-40)
     if(t>28.2){idmark(cargo,gold,hold?'INFESTED':'TH–3',59,41);idmark(ear,ion,'LISTENER',-52,29)}
     g.restore()
   }
   let jNode=add(jet,[0,.14,0]),rNode=add(relay,[.34,.4,.13])
   let link=E(2.53,3.12)*(1-E(6.35,8.2));beacon(rNode,jNode,gold,link,t*.73);
   flare(project(rNode),gold,27,link);flare(project(jNode),gold,24,link);
   if(t>4.7&&t<10.9){
    const trail=E(5.68,6.72)*(1-E(9.72,10.9)),fighter=S.ships.find(a=>a.id===5);
    for(let x of [-.631,.631]){
     let nozz=p=>tr(fighter.mat,[x,.262,-3.03-p]);
     flare(project(nozz(0)),ice,23,.86*trail);beam(nozz(0),nozz(.82+2.43*trail),ice,.43*trail,1.7)
    }
    target(tick,42,fire,trail)
    let flicker=(t-7.57)%1.09
    if(t>7.57&&flicker<.25){let a=tr(fighter.mat,[0,0,2.9]);beam(mix(a,tick,ease(.09,.25,flicker)),mix(a,tick,ease(0,.17,flicker)),gold,.95,1.7)}
    if(t>7.57&&flicker>.12&&flicker<.31)flare(project(tick),fire,29,.75*sin(PI*(flicker-.12)/.19))
   }
   if(t>9&&t<14.3)target(S.rem,38+33*close,fire,E(9,9.63)*(1-E(12.5,14.3)))
   if(t>14.4&&t<20.5){
    flare(project(pod),fire,74,.43*lock*(1-E(19,20.5))*(.65+.35*sin(t*8)));
    wave(project(pod),(t-14.43)*1.14,fire,94)
   }
   if(!hold){
    if(t>18.7&&t<21.35){
     let b=E(18.72,19.55)*(1-E(19.62,21.35));flare(project(S.pod0),gold,90,b*.64)
     for(let j=0;j<20;j++){
       let a=j*2.4,dt=(t-18.82-.02*j)*1.12;if(dt<=0||dt>1)continue
       let p0=add(S.pod0,[cos(a)*.38,.01,sin(a)*.36])
       let end=q=>add(p0,[cos(a)*q*.21,-.42*q,sin(a)*q*.21]);beam(end(max(0,dt-.2)),end(dt),ice,.49*(1-dt),.8)
     }
    }
    if(t>21.3&&t<27.26){
     let power=E(24.5,25.95)*(1-E(26.94,27.23))
     let lasers=[...S.dots.values()].filter((v,k)=>k%4===2)
     for(let j=0;j<lasers.length;j++){
       let point=lasers[j]
       let pulse=power*(.61+.39*cos(t*15+2*j));flare(project(point),mint,19,pulse)
       if(t>25.57)beam(point,pod,mint,pulse*E(25.57,26.58),.95)
     }
     flare(project(pod),mint,98,power*.84)
    }
    if(t>26.88&&t<29.6){
      let p=project(pod),u=t-26.88,flash=E(26.88,27.24)*(1-E(27.26,28));
      flare(p,gold,275,flash);flare(p,mint,154,flash);wave(p,(u-.19)*.77,gold,360)
      g.save();g.globalCompositeOperation='lighter'
      for(let j=0;j<135;j++){
        let age=u-.26-(j%10)*.024;if(age<=0)continue
        let a=j*2.39996,r=(1-exp(-age*2.9))*(46+((j*41)%181)),dz=sin(a*4.3),pt=k=>[p[0]+cos(a)*k*K,p[1]+sin(a)*(.63+.31*dz)*k*K+age*9*K]
        let f=sat(1-age/(.49+(j%17)*.077))
        if(f>0)line(pt(r-(8+19*f)*f),pt(r),j%6?gold:mint,1+(j%4)*.48,f)
      }g.restore()
    }
   }else if(t>=17.55){
    let power=E(17.55,19.75)
    flare(project(pod),fire,92,(.43+.18*sin(7*t))*power)
    if(t>=22.0){beacon(pod,ear,fire,.85*E(22,23)*(1-E(30,32)),t*.82);flare(project(ear),ion,55,.85*power)}
   }
   if(t>27.38){
     let e=project(add(ear,[0,.09,0]));let clock=t-(hold?27.38:31.4)
     if(clock>0){flare(e,ion,52,.6*(.60+.40*sin(clock*5.5)));for(let j=0;j<3;j++)wave(e,(clock-j*.46)/2.71,ion,110)}
   }
 }else if(i===2){
   let f=tr(S.ships[0].mat,[0,0,1.46])
   flare(project(f),mint,78,.34+.20*sin(PI*t))
 }else if(i===3){
   let p=project([0,0,0])
   for(let [tag,v] of S.dots){
     const k=+tag.slice(-2)||0,phi=t*PI*2/1.5-k*.39-(tag.includes('P')?.23:-.23);
     flare(project(v),mint,22,Math.pow(max(0,cos(phi)),6)*.88+.10)
   }
   wave(p,(t-3.62)/1.17,mint,103)
 }else if(i===5&&t>2.25&&t<4.95){
    const l=ease(2.34,2.8,t)*(1-ease(4.36,4.93,t))*sat((-S.cam.eye[2]+1)*.47)
    for(let x of [-.631,.631])flare(project(tr(S.ships[0].mat,[x,.262,-3.08])),'#5BD8FF',106,l*.96)
 }
 if(!film)return
 const m=45*K;
 g.save()
 let fog=g.createLinearGradient(0,0,0,h);fog.addColorStop(0,'#02070f8a');fog.addColorStop(.18,'#02070f00');fog.addColorStop(.77,'#02070f00');fog.addColorStop(1,'#010612e8');g.fillStyle=fog;g.fillRect(0,0,w,h);
 function band(x,y){
   g.save();g.translate(x,y);g.transform(1,0,-.60,1,0,0)
   for(let [j,col] of ['#FFB647','#F15D31','#55BACA'].entries()){g.fillStyle=col;g.fillRect((j*13-2)*K,-10*K,10*K,20*K)}
   g.restore()
 }
 band(m+7*K,m)
 g.save();g.translate(m+56*K,m);g.transform(1,0,-.15,1,0,0);text("O R B I T",0,0,25,clay,'Barlow');g.restore()
 text('06   /   CAST OFF',w-m,m,15,clay,'DMMono','right')
 if(!board){
   text((contact?'CONTACT':'FLEET')+'    /    '+calls[i],m,h-151*K,16,accent)
   text(names[i].toUpperCase(),m,h-97*K,65,clay,'Barlow')
   text(roles[i],m,h-46*K,20,'#BECED5','DMSans')
   let cursor=w-m;
   for(let j=2;j>=0;j--){
    let hot=j===S.focus;
    text(actions[i][j].toUpperCase(),cursor,h-55*K,16,hot?clay:dusk,'DMMono','right')
    line([cursor-88*K,h-31*K],[cursor,h-31*K],hot?accent:'#60707A',hot?3:1.2)
    cursor-=104*K
   }
 }else{
   text('ENCELADUS    /    '+(S.hold&&S.focus>3?['Hold','Blocked','Exposed'][S.focus-4]:actions[9][S.focus]).toUpperCase(),m,h-33*K,15,S.focus===3?ion:gold)
   text(S.titles,w-m,h-33*K,22,clay,'DMSans','right')
 }
 line([0,h-2*K],[w*S.clock/62,h-2*K],accent,3,.85)
 let fade=1-ease(0,i===0?.46:.13,S.elapsed)+ease(S.span-(board?.93:.12),S.span,S.elapsed)
 if(fade>0){g.fillStyle='rgba(1,4,9,'+sat(fade)+')';g.fillRect(0,0,w,h)}
 g.restore()
}

