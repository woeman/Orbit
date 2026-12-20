// Flight inspection. Miniatures use the same GLBs and shader as the live encounter.
function dockScene(M,w,h){
 const D=M.dock,aspect=w/h,phone=aspect<1.10,K=phone?min(w/444,h/738):min(w/1344,h/786)
 const W=w/K,H=h/K,t=D.clock,dt=t-D.lastLook,theme=D.look
 const viewTime=M.reduced?0:t
 const rival=theme==='rival'
 const bird=theme==='kestrel'
 const turn=D.yaw+(D.directed??(bird?-.57+.32*sin(.38*viewTime):rival?-.19+.25*sin(.38*viewTime):-.87+.38*sin(.38*viewTime-.25)))
 const pitch=max(-1.45,min(1.46,D.pitch+(bird?.51:.32)+(D.directed!=null?0:.13*sin(.7*viewTime))))
 const cx=bird?(phone?.535:.651)*W:phone?W*(theme==='wings'?.50-.073*sin(turn):.50):W*.625,cy=D.kit.kestrel?(phone?(H-112)/2:(H-112)/2):phone?(H-(rival?177:163))/2:(H-91)/2
 const span=D.kit.kestrel?(phone?min(W-52,(H-490)*1.48):min(W*.59,(H-332)*1.67)):phone?min(W-48,(H-(rival?510:410))*1.28):min(W*.64,(H-293)*1.64)
 let scaleFactor=bird?(phone?5.02:4.88):rival?(phone?10.9:10.45):theme==='wings'?8.28:theme==='dish'?5.9:theme==='cargo'?6.8:5.32
 const fov=.475,fl=H/(2*tan(fov/2))
 const dist=scaleFactor*fl/span*(phone&&theme==='wings'?1.08:1)*(D.directed!=null?1:1+.14*(1-ease(0,1.3,dt)))/D.zoom
 const cam=camera(eyeDir(turn,pitch),zero,dist,aspect,cx*2/W-1,1-cy*2/H,fov)
 const S={w,h,W,H,K,aspect,phone,cam,cx,cy,board:false,shell:false,inspect:true,
   i:6,yaw:turn,t,ships:[],targets:[],buttons:[],picks:[],modal:false}
 S.project=p=>{let q=tr(cam.vp,p);return [(q[0]+1)*W/2,(1-q[1])*H/2]}
 if(bird){
   const obj={id:9,pos:zero,index:D.assignment==='guard'?0:3,hp:100,mat:model(zero,1,0,0,-.035+.065*sin(viewTime)),time:viewTime%6}
   S.hero=obj;S.ships.push(obj);return S
 }
 if(rival){
   const r=D.kit.rival
   for(const [n,type] of [r.pair[0],r.pair[1],'Listener'].entries()){
    const id=type==='Listener'?8:type==='Tick'?7:4
    const side=[-1,1,0][n]
    const pos=[side*3.09,(side?-.58:.34)+.11*sin(viewTime*1.33+n*2),side?1.37:-.46]
    const size=side?.66:1.02
    const a=-.46-side*.17+.17*sin(viewTime*.42+n)
    const obj={id,index:5+n,hp:100,pos,mat:model(pos,size,a,.1,-side*.16+.08*sin(viewTime+n*2)),time:(viewTime*.72+n*1.35)%5.95}
    S.ships.push(obj)
   }
   S.hero=S.ships[2]
   return S
 }
 const id=theme==='cargo'?0:theme==='dish'?6:5
 const spin=theme==='dish'?.56:0
 const obj={id,pos:zero,index:id===5?3:id===0?0:2,hp:100,mat:model(zero,1,spin,.01,.03*sin(viewTime)),time:id===6?3.5+1.3*sin(.47*t):id===5?.8+.21*sin(.53*t):.13}
 S.ships.push(obj)
 if(theme==='wings')addWings(S,obj,t,true)
 S.hero=obj
 return S
}
function inspection(g,M,S,atlas){
 if(M.dock.kit.kestrel)return recovery(g,M,S,atlas)
 const D=M.dock,A=M.map,k=D.kit
 const {ink,dim,cyan,gold,red,sea,night,body,mono,cond,text,line,rect,circle,light,poly}=instruments(g,S,D,atlas)
 const {phone,W,H,cx,cy,project:P}=S
 const C=W/2,L=phone?17:39,T=phone?31:44,b=H-(phone?250:174)
 const R=k.rival,rival=D.look==='rival'
 const rule='#415766',base='#061324ec',high=k.deadline<20?gold:k.deadline>20?sea:cyan
 const tag=(s,x,y,c=dim,size=13,a='left')=>text(s,x,y,size,c,mono,a,true)
 const hit=(key,x,y,w,h,label)=>S.buttons.push({key,x,y,w,h,label})
 const hot=key=>D.hover===key||D.focus===key
 function shade(a,z,c,d){let m=g.createLinearGradient(0,a,0,z);m.addColorStop(0,c);m.addColorStop(1,d);rect(0,a,W,z-a,m)}
 function small(key,label,x,y,width,active=false){
   let c=hot(key)||active?cyan:dim
   rect(x,y,width,36,hot(key)?'#153448':base,c===cyan?c:rule,4)
   text(label,x+width/2,y+18,14,c,body,'center')
   hit(key,x,y,width,36,label)
 }
 // A cylindrical fitting gauge visible through the scan. Project points in object space.
 if(D.look==='cargo'||D.look==='dish'){
   for(let n=0;n<4;n++){
     const shield=D.look==='cargo',u=(D.clock*.38+n*.25)%1
     const col=shield?cyan:gold,d=shield?1.03:.31+u*2.3
     let old
     for(let j=0;j<=86;j++){
      let a=j*tau/86,xyz=shield?[cos(a)*d,sin(a)*d,(u-.5)*4.5]:[cos(a)*d,.5+u*1.19,sin(a)*d]
      let p=P(tr(S.hero.mat,xyz))
      if(j&&j%8!==0)line(old,p,col,1.17,Math.pow(sin(u*PI),2)*(shield?.52:.72))
      old=p
     }
   }
 }
 if(S.wings)for(let o of S.wings){
   const e=tr(o.mat,[0,0,-2])
   if(dot(sub(S.cam.eye,e),sub(e,o.pos))>0)light(P(e),cyan,44,.70)
 }
 shade(0,132,'#030811fa','#050b1300')
 shade(b-77,b+28,'#03112000','#04101dfb');rect(0,b+28,W,H-b-28,'#04101dfb')
 g.save();g.translate(L+3,T);g.transform(1,0,-.31,1,0,0)
 for(let j=0;j<3;j++)rect(j*8,-10,6,20,[gold,red,cyan][j])
 text('ORBIT',31,-1,29,ink,cond);g.restore()
 if(!phone){
  line([L+115,T-17],[L+115,T+17],rule)
  tag('12 / KESTREL',L+137,T-9,gold)
  tag(k.practice?'ENCELADUS    /    DUEL':'ENCELADUS    /    LEG 1 OF 3',L+137,T+13,dim,12)
  tag((k.practice?'DUEL '+String(R.round).padStart(2,'0'):k.destination.toUpperCase())+'    /    SECTOR '+String(k.seed).padStart(3,'0'),W-L-356,T,'#c5dbe6',13,'right')
 }
 
 const step=phone?74:84
 small('sound',M.sound?'Mute':'Sound',W-L-step*4+4,T-18,step-5,M.sound)
 small('reset','Reset',W-L-step*3+4,T-18,step-5)
 small('inspect','Escort',W-L-step*2+4,T-18,step-5,!rival)
 small('rival','Rival',W-L-step+4,T-18,step-5,rival)
 line([L,phone?59:81],[W-L,phone?59:81],rule,1,.88)
 const title={cargo:'FREIGHTER',wings:'INTERCEPTOR  +  2',dish:'RELAY',escort:'INTERCEPTOR'}[D.look]
 const detail={cargo:'ABLATIVE PLATE',wings:'OUTRIDER PAIR',dish:'LONG RANGE LINK',escort:'SOLO ESCORT'}[D.look]
 if(rival){
   const c='#ffa481',pr=R.pair,extra=R.mod.name==='Stock'?'No upgrade':R.mod.name
   const fit=R.cost+' / '+R.budget+' CR'
   const versus=R.role.toUpperCase()
   if(!phone){
     const y=(82+b)/2-188
     let grad=g.createLinearGradient(0,0,W*.39,0)
     grad.addColorStop(0,'#030a14ef');grad.addColorStop(.64,'#0b1722b0');grad.addColorStop(1,'#02111b00')
     rect(0,82,W*.39,b-82,grad)
     tag('RIVAL FLEET    /    '+fit,L,y,c)
     text(versus,L,y+48,54,ink,cond)
     text(R.tactic,L,y+95,17,ink)
     for(const [i,label] of [...pr,extra].entries()){
       const py=y+147+i*46
       line([L,py-22],[L+285,py-22],rule)
       tag(i===2?'MOD':'0'+(i+1),L,py,dim)
       text(label,L+51,py,22,ink,cond)
       tag((i===2?R.mod.cost:R.hulls[i])+' CR',L+285,py,c,13,'right')
     }
     tag(R.mod.effect.toUpperCase(),L,y+278,c,12)
     if(k.practice)tag('QUICK DUEL    /    '+k.deadline+'s TO SIGNAL',L,y+326,cyan,13)
     else{
       tag(k.deadline+'s TO SIGNAL    /    '+Math.floor(A.heat)+'% EXPOSURE',L,y+329,high)
       tag((k.wings?'2 DRONES':'SOLO')+'    /    '+(k.veil?'6s VEIL':'NO VEIL'),L,y+356,dim)
     }
   }else{
     tag((k.practice?'DUEL '+R.round:'RIVAL')+'   /   '+fit,L,84,c,12)
     tag(k.deadline+'s TO SIGNAL',W-L,84,high,12,'right')
     text(versus,L,116,28,ink,cond)
     text(pr.join('  +  '),W-L,116,18,c,cond,'right')
     text(R.tactic,C,150,15,ink,body,'center')
   }
   const vx=phone?C:cx
   tag(phone?extra.toUpperCase()+'   /   '+R.mod.effect.toUpperCase():'LISTENER    /    ORBITAL PLACEMENT HIDDEN',vx,b-(phone?76:36),c,phone?11:13,'center')
   if(phone)tag((k.wings?'2 DRONES':'SOLO')+'   /   '+(k.veil?'6s VEIL':'NO VEIL')+'   /   '+(k.practice?'PRACTICE':Math.floor(A.heat)+'% EXPOSURE'),C,b-48,dim,12,'center')
 }else if(!phone){
   let grad=g.createLinearGradient(0,0,W*.4,0)
   grad.addColorStop(0,'#030b15f2');grad.addColorStop(.61,'#031124bf');grad.addColorStop(1,'#02111b00')
   rect(0,82,W*.4,b-82,grad)
   const y=(82+b)*.5-181
   tag('CONVOY   /   0'+(k.wings?7:5)+' HULLS',L,y,gold)
   text('FLEET REFIT',L,y+48,51,ink,cond)
   const rows=[
     [k.wings?'Two Outriders':'Solo Interceptor',k.wings?'Second yard   /   +35% fire':'One shipyard at Saturn',k.wings?sea:dim],
     [k.veil?'Freighter hidden for 6s':'No opening cover',quietArrivals(A)+' quiet flights   /   '+(k.veil?'covered':'2 needed'),k.veil?sea:dim],
     [k.deadline+'s to stop the signal',Math.floor(A.heat)+'% exposure at departure',high]]
   rows.forEach(([s,c,col],j)=>{
      let v=y+106+j*89
      line([L,v-13],[L+286,v-13],rule)
      rect(L,v,3,44,col)
      text(s,L+16,v+10,25,ink,cond);tag(c,L+16,v+35,col,13)
   })
 }else{
   tag(k.destination.toUpperCase()+'    /    '+Math.floor(A.heat)+'% EXPOSURE',L,82,gold,12)
   tag(k.deadline+'s TO SIGNAL',W-L,82,high,12,'right')
   text(k.wings?'Outriders   +35% fire':'Solo Interceptor',L,111,18,k.wings?sea:ink,cond)
   text(k.veil?'6s cargo veil':'No cargo veil',W-L,111,18,k.veil?sea:dim,cond,'right')
 }
 const v=phone?b-33:b-35,ax=phone?C:cx
 if(!rival)tag(detail+'    /    '+title,ax,phone?b-51:v,ink,phone?12:14,'center')
 if(!phone&&!k.practice)tag('DRAG TO ROTATE    /    SCROLL TO ZOOM',W-L,v,'#c5dbe6',11,'right')
 if(k.practice){
   if(phone){
     small('back','Galaxy',L,b+4,82)
     small('next','New rival',W-L-98,b+4,98)
   }else{
     small('back','Galaxy',L,b-54,95)
     small('next','New rival',L+105,b-54,115)
   }
 }
 const cash=Math.floor(A.credits+.00001),can=cash>=refitPrice
 const hint=D.clock<D.until?D.note:!k.practice?'Clear Enceladus to recover Kestrel.':can?'Choose one upgrade or keep the credits.':'Less than 20 credits. Fly with the current fleet.'
 const headY=b+(phone?19:25)
 line([L,b],[W-L,b],rule)
 if(phone){
  if(!k.practice){
   tag('LEG 1 / 3',L,headY,ink,13)
   small('leave','Map',C-33,b+1,66)
   tag(k.reserve+' CR LEFT',W-L,headY,gold,13,'right')
   text(hint,C,b+46,14,dim,body,'center')
  }else tag(k.reserve+' CR LEFT',C,b+21,gold,13,'center')
 }else{
  tag(k.reserve+' CR IN RESERVE',L,headY,gold,14)
  text(hint,L+218,headY,16,dim)
  if(!k.practice)small('leave','Back to map',W-L-136,b+6,136)
 }
 let gap=phone?6:12,wide=phone?W-2*L:W-2*L-294,cw=(wide-2*gap)/3,top=b+(phone?(k.practice?55:69):52),hh=phone?81:87
 const items=[['none','Standard','No cost','Keep credits'],['plate','Hull plate','20 CR','+30 shield'],['relay','Wide relay','20 CR','Range 4.1–7']]
 items.forEach(([key,label,price,effect],i)=>{
   const x=L+(gap+cw)*i,on=D.refit===key,avail=can||i===0
   const c=on?cyan:avail?ink:dim
   rect(x,top,cw,hh,on?'#123442':hot(key)?'#183147':'#091a2a',on?cyan:hot(key)?ink:rule,5,on?1.55:1)
   if(on)rect(x+1,top+11,3,hh-22,cyan)
   if(phone){
    text(label,x+cw/2,top+18,19,c,cond,'center')
    tag(effect,x+cw/2,top+41,ink,11,'center')
    tag(price,x+cw/2,top+62,on?cyan:dim,11,'center')
   }else{
    text(label,x+18,top+27,24,c,cond)
    tag(price,x+cw-16,top+27,on?cyan:dim,13,'right')
    text([effect,'Absorb 30 damage on cargo','Extend link range to 7'][i],x+18,top+59,16,avail?ink:dim)
   }
   hit(key,x,top,cw,hh,label+' '+effect+' '+price)
 })
 const x=phone?L:W-L-266,y=phone?b+165:top,w=phone?W-2*L:266,h=phone?59:hh
 rect(x,y,w,h,hot('fly')?'#ffcf93':'#ffaf68','#ffce9a',5)
 text('DEPLOY FLEET',x+w/2-13,y+h/2,phone?21:24,'#0f1a23',cond,'center')
 line([x+w-40,y+h/2],[x+w-22,y+h/2],night,2)
 for(let side of [1,-1])line([x+w-29,y+h/2+side*7],[x+w-22,y+h/2],night,2)
 hit('fly',x,y,w,h,'Deploy fleet. Inspect the orbital field.')
 g.restore()
}

// The recovery bay replaces the purchase screen once the convoy has a Kestrel.
function recovery(g,M,S,atlas){
 const D=M.dock,k=D.kit,R=k.rival,prev=M.map.log.at(-1),guard=k.kestrel==='guard'
 const {ink,dim,cyan,gold,red,sea,night,body,mono,cond,text,line,rect,circle,light,poly}=instruments(g,S,D,atlas)
 const {W,H,K,cx,cy,phone}=S,C=W/2,L=phone?17:39,A=W-2*L,T=phone?32:43,b=H-(phone?260:187)
 const tag=(s,x,y,c=dim,z=13,a='left')=>text(s,x,y,z,c,mono,a,true)
 const rule='#395469',rival=D.look==='rival',hot=q=>D.hover===q||D.focus===q
 function btn(key,name,x,y,w,h,style='',size=15){
   const main=style==='main',on=style==='on',off=style==='off'
   rect(x,y,w,h,main?(hot(key)?'#ffe09a':'#ffb16c'):on?'#113640':hot(key)?'#1b3544':'#081525f5',main?'#ffcf8f':on||hot(key)?cyan:rule,5)
   text(name,x+w/2,y+h/2,size,main?night:off?dim:on?cyan:ink,main?cond:body,'center')
   if(!off)S.buttons.push({key,x,y,w,h,label:name})
 }
 const fog=g.createLinearGradient(0,0,0,H)
 fog.addColorStop(0,'#020a16f2');fog.addColorStop(.29,'#05101b00');fog.addColorStop((b-92)/H,'#03131f00');fog.addColorStop(b/H,'#03111ef6');fog.addColorStop(1,'#020914')
 rect(0,0,W,H,fog)
 if(!phone){
   const band=g.createLinearGradient(0,0,W*.4,0)
   band.addColorStop(0,'#030d1af5');band.addColorStop(.73,'#04111fcb');band.addColorStop(1,'#04111f00')
   rect(0,0,W,b,band)
 }
 g.save();g.translate(L+3,T);g.transform(1,0,-.31,1,0,0)
 for(let j=0;j<3;j++)rect(j*8,-10,6,20,[gold,red,cyan][j])
 text('ORBIT',31,-1,29,ink,cond);g.restore()
 if(!phone)tag('12 / KESTREL    ·    RECOVERY BAY',L+136,T,gold)
 const row=phone?74:96
 for(const [i,[id,name,on]] of [['leave','Map',false],['sound',M.sound?'Mute':'Sound',M.sound],['inspect','Kestrel',!rival],['rival','Rival',rival]].entries())
   btn(id,name,W-L-(4-i)*row+5,T-19,row-5,39,on?'on':'',phone?14:15)
 const nav=phone?62:82
 line([L,nav],[W-L,nav],rule)
 const cap=rival?R.role.toUpperCase():'KESTREL'
 const accent=rival?red:cyan
 const warning=R.watch?'Tick on the far side. Your flank was spotted.':R.tactic
 const mode=rival?R.mod.effect:(guard?'Cargo cover   /   +40 shield':'Marked targets   /   +25% fire')
 const where='0'+k.leg+' / 03     '+k.moon.toUpperCase()
 if(phone){
   tag(where,L,87,gold,13);tag(k.deadline+'s TO SIGNAL',W-L,87,cyan,13,'right')
   text(cap,L,124,33,ink,cond)
   tag(rival?R.mod.name.toUpperCase():k.leg===2?'ESCORT RECOVERED':'REASSIGN ESCORT',W-L,124,accent,12,'right')
   text(rival?R.pair.join('  +  ')+'    /    '+mode:mode,C,158,15,ink,body,'center')
   tag((rival?'LISTENER':R.role.toUpperCase())+'   /   '+k.destination.toUpperCase(),C,b-63,red,12,'center')
   text(warning,C,b-33,15,ink,body,'center',true)
 }else{
   const y=(b+nav)/2-187
   tag(where+'    /    '+k.destination.toUpperCase(),L,y,gold)
   text(cap,L,y+51,59,ink,cond)
   tag(rival?R.mod.name.toUpperCase():k.leg===2?'ESCORT RECOVERED':'REASSIGN ESCORT',L,y+101,accent)
   text(mode,L,y+133,20,ink)
   line([L,y+170],[L+326,y+170],rule)
   tag('INCOMING    /    '+k.deadline+'s TO SIGNAL',L,y+203,red)
   text(R.role+'    /    '+R.pair.join(' + '),L,y+242,26,ink,cond)
   text(warning,L,y+280,16,ink)
   tag(R.mod.name.toUpperCase()+'    /    '+R.mod.effect.toUpperCase(),L,y+320,dim,12)
   tag('DRAG TO ROTATE    /    SCROLL TO ZOOM',cx,b-28,dim,12,'center')
 }
 if(!rival){
   const a=S.project(tr(S.hero.mat,[0,0,1.72]))
   if(dot(sub(S.cam.eye,zero),[0,0,1])>.25)light(a,cyan,phone?18:32,.39)
 }
 line([L,b],[W-L,b],rule)
 const tone=k.hull<40?red:k.hull<70?gold:sea
 const py=b+(phone?26:36),hp=k.hull+'% HULL'
 tag(hp,L,py,tone,phone?13:15)
 const bar=phone?78:115
 rect(L,py+15,bar,3,rule);rect(L,py+15,bar*k.hull/100,3,tone)
 const cash=k.reserve+' CR'
 const patch=prev.hull===100?'Hull intact':M.map.credits<10?'Need 10 CR':k.repair?'Undo repair':'+'+Math.min(25,100-prev.hull)+' hull   /   10 CR'
 const disabled=prev.hull===100||M.map.credits<10
 const bx=phone?C-89:L+148
 btn('patch',patch,bx,py-19,phone?178:180,41,disabled?'off':k.repair?'on':'',15)
 tag(cash,W-L,py,gold,phone?14:16,'right')
 if(!phone){
   tag('SALVAGE +'+prev.bounty+' CR',L+364,py,sea,14)
   tag((k.refit==='plate'?'HULL PLATE':k.refit==='relay'?'WIDE RELAY':'STANDARD')+'   /   '+(k.veil?'VEIL':'OPEN FLIGHT')+'   /   '+(k.wings?'2 OUTRIDERS':'SOLO'),W-L-137,py,dim,13,'right')
 }
 const top=b+(phone?66:75),gap=phone?9:13,area=phone?A:A-296,w=(area-gap)/2,h=phone?88:85
 for(const [j,[key,name,effect]] of [['guard','Guard','+40 cargo shield'],['strike','Strike','+25% vs marks']].entries()){
   const x=L+(w+gap)*j,active=key===k.kestrel,c=active?cyan:dim
   rect(x,top,w,h,active?'#103443':hot(key)?'#192f3f':'#091929',active?cyan:rule,5,active?1.8:1)
   if(active)rect(x+1,top+10,3,h-20,cyan)
   circle(x+22,top+25,7,null,c,1.4)
   if(active)circle(x+22,top+25,4,cyan)
   text(name,x+41,top+25,24,active?ink:dim,cond)
   text(phone?effect:j?'Boost Interceptor fire on marked targets':'Add 40 shield to the Freighter',x+16,top+58,phone?15:16,active?ink:dim)
   S.buttons.push({key,x,y:top,w,h,label:'Kestrel '+name+'  '+effect})
 }
 btn('fly','DEPLOY AT '+k.moon.toUpperCase(),phone?L:W-L-277,phone?b+169:top,phone?A:277,phone?63:h,'main',phone?22:25)
 g.restore()
}
