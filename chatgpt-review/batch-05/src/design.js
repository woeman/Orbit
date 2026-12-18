function overlay(g,S,film){
 const {i,t,w,h,aspect,narrow,project}=S;
 const K=min(w/1240,h/720),clay='#F1E7D0',ice='#83DFEC',fire='#FF7847',gold='#FFBA6A',dusk='#96ABB8',ion='#ACBBFF',night='#030813';
 const board=i===4,contact=i>1&&i<4,accent=contact?fire:gold;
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
 if(board){
   const {jet,relay,ear,tick,travel,chase}=S;
   if(!narrow&&S.mode!=='top'){
    let j=[[-6,4.5],[-6,-4.5],[6,4.5],[6,-4.5]].sort((a,b)=>project([a[0],0,a[1]])[0]-project([b[0],0,b[1]])[0])[0];
    let at=y=>project([j[0],y,j[1]]);
    line(at(-3.3),at(3.3),ice,1,.7,[2,5])
    for(let k=0;k<4;k++){
     let [x,y]=at((k-1.5)*2.2);
     if(x>85*K&&y>75*K&&y<h-68*K){
      let col=k===(travel>.5?2:1)?gold:ice;
      line([x-16*K,y],[x,y],col,1.5,.85)
      text(['SUB','ECLIPTIC','HIGH','FAR'][k],x-21*K,y,13,col,'DMMono','right')
     }
    }
   }
   for(let ship of S.ships){
    const c=ship.id>1?fire:gold,v=ship.pos,r=.85,level=v[1]-.31;
    for(let k=0;k<40;k++){
     let p=x=>project([v[0]+r*cos(x*PI/20),level,v[2]+r*sin(x*PI/20)])
     if(k%10!==0)line(p(k),p(k+1),c,1.45,.60)
    }
   }
   let trk=S.trace,go=travel;
   let jNode=add(jet,[0,.16,0]),rNode=add(relay,[.34,.46,.13]);
   beacon(rNode,jNode,gold,trk*(1-.7*go),.74*t+.2);
   flare(project(rNode),gold,33,.98*trk)
   flare(project(jNode),gold,27,(1-go)*trk);
   if(t>6.85)flare(project(add(jet,[-1.1,-.22,0])),ice,28,Math.sin(travel*PI))
   if(t>7.5){
    let end=add(tick,[0,.18,0]);
    beacon(end,ear,ion,.78*ease(8.45,10,t)*(1-ease(12,13.7,t)),.95*t);
    flare(project(end),fire,24,.91*chase)
   }
   if(t>10&&t<15.4){
     let center=project(add(ear,[0,.41,0]));
     for(let j=0;j<3;j++){
      let p=sat((t-10-j*.55)/3.5);if(!p||p>=1)continue;
      let q=sin(PI*p);flare(center,ion,80,q*.5)
      g.save();g.globalAlpha=q*.61;g.strokeStyle=ion;g.lineWidth=(2.7-2.1*p)*K;
      g.beginPath();g.ellipse(...center,K*(16+260*p),K*(11+127*p),-.22,0,2*PI);g.stroke();g.restore()
     }
   }
   if(S.mode==='orbit'&&abs(S.yaw)<.45&&abs(S.pitch)<.35){
    idmark(relay,gold,'TH–1',65,27);idmark(jet,gold,'OL–1',44,-44);
    idmark(tick,fire,'TICK',53,33);idmark(ear,ion,'LISTENER',56,-31)
   }
 }else if(i===0&&t>2.25&&t<4.95){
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
 text('05   /   FIRST CONTACT',w-m,m,15,clay,'DMMono','right')
 if(!board){
   text((contact?'CONTACT':'FLEET')+'    /    '+calls[i],m,h-151*K,16,accent)
   text(names[i].toUpperCase(),m,h-97*K,65,clay,'Barlow')
   text(['Optical pursuit','Command link','Reconnaissance','Long-range transmission'][i],m,h-46*K,20,'#BECED5','DMSans')
   let cursor=w-m;
   for(let j=2;j>=0;j--){
    let hot=j===S.focus;
    text(actions[i][j].toUpperCase(),cursor,h-55*K,16,hot?clay:dusk,'DMMono','right')
    line([cursor-88*K,h-31*K],[cursor,h-31*K],hot?accent:'#60707A',hot?3:1.2)
    cursor-=104*K
   }
 }else{
   text('ENCELADUS    /    '+actions[4][S.focus].toUpperCase(),m,h-33*K,15,S.focus===3?ion:gold)
   text(['Four levels. Two contacts.','Relay linked to OL–1.','The Tick breaks for Far.','The Listener sends the signal.'][S.focus],w-m,h-33*K,22,clay,'DMSans','right')
 }
 line([0,h-2*K],[w*(i*6+t)/40,h-2*K],accent,3,.85)
 let fade=1-ease(0,i===0?.46:.14,t)+ease(i===4?15.05:5.87,i===4?16:6,t)
 if(fade>0){g.fillStyle='rgba(1,4,9,'+sat(fade)+')';g.fillRect(0,0,w,h)}
 g.restore()
}
