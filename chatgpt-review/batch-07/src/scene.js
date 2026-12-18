function scene(G,w,h){
 const aspect=w/h,phone=aspect<1.04,K=phone?min(w/444,h/696):min(w/1336,h/794)
 const W=w/K,H=h/K
 const live=!!G.battle,deploy=G.phase==='field'&&!G.review,scan=deploy,slice=deploy&&G.slice
 const tm=live?G.time:G.clock,b=G.time,top=G.cam==='top'
 const S={w,h,W,H,K,phone,aspect,live,deploy,scan,slice,i:9,t:tm,board:true,yaw:G.yaw,ships:[],hex:G.hex,targets:[],assets:[],decks:[],buttons:[],orbs:[],hot:null}
 const poses=live?snapshot(G,b):null;S.poses=poses
 const shipScales=[.361,.351,.308,.325,.321,.33,.302,.416]
 G.fleet.slice(0,8).forEach(({id,m,c,seen},j)=>{
   let f=poses?.[j],p=f?f.p:cellPosition(c)
   if(slice&&(f?Math.round(f.p[1]/2.2+1.5):c.l)!==G.deck)return
   let visible=f?f.visible:seen
   if(!visible)return
   if(!live&&j===G.move?.id)p=arc(G.move.from,p,ease(0,.65,tm-G.move.start),.61)
   let phase=((live?b:tm)+j*1.38)%6,a=f?.heading??(j>=5?-1.57:1.57),bank=f?.roll??0,el=f?.pitch??0
   const dead=f&&f.hp<=0,delta=dead?b-G.battle.events.find(e=>e.type==='death'&&e.to===j)?.t:0
   if(dead&&!(delta<.36))return
   let t=[.12,.15+.23*sin(phase*1.047)**2,2.92+1.1*sin(tm*.68),live?3.87+.67*sin(b*2):.49,live?1.14+3.12*(.5-.5*cos(.98*b)):.20+.17*sin(tm),live?2.42+1.8*sin(b*.91):2.19,phase,live?min(4.25,b*.27):1.51+.59*sin(tm)][j]
   // Deck is the floor beneath the miniature. The board model occupies one cell.
   const lift=[.32,.31,.23,.22,.20,.23,.29,.36][j]+.036*sin(1.36*tm+.9*j)
   let pos=add(p,[0,lift,0]),sc=shipScales[j]*(dead?1-ease(-.01,.37,delta):1)
   let obj={id:m,index:j,pos,ground:p,sc,time:t,mat:model(pos,sc,a,el,bank+.037*sin(tm+j)),cloaked:f?f.cloaked:j===G.cloak,hp:f?.hp??100}
   S.ships.push(obj);S.assets[j]=obj
 })
 for(let j=0;j<4;j++){
   let opacity=live&&G.playing?(top?.09:.46):G.deck===j?1:.255
   if(slice&&j!==G.deck)continue
   let cells=G.cells.filter(c=>c.l===j).map(c=>{
    const hot=deploy&&(c===G.fleet[G.pick].c||G.hover==='cell:'+G.cells.indexOf(c))
    return {...c,hot}
   })
   S.decks.push({cells,y:heightAt(j),opacity})
 }
 // Fit the actual 3D hull of the board in the opening between the controls.
 const pad=phone?18:34
 const left=phone?pad:deploy?272:56,right=phone?pad:deploy?181:56
 let available=W-left-right,topPx=phone?180:100,botPx=phone?H-(deploy?235:158):H-141
 const target=slice?[0,heightAt(G.deck)+.12,0]:[0,.14,0],dir=eyeDir(G.yaw,G.pitch)
 const m=view(dir,zero),fov=.51,fl=H/(2*tan(fov/2))
 let minDist=0
 for(let {x,z,l} of G.cells){
   if(slice&&l!==G.deck)continue
   if(abs(z)<2&&abs(x)<4)continue
   for(let X of [-1.09,1.09])for(let Z of [-1.10,1.10]){
    let [u,v,d]=tr(m,sub([x+X,heightAt(l),z+Z],target))
    minDist=max(minDist,d+1+fl*max(abs(u)*2/available,abs(v)*2/(botPx-topPx)))
   }
 }
 let distance=max(10,minDist*1.001)/G.zoom
 let dx=(left-right)/W,dy=1-(botPx+topPx)/H
 let camTarget=target,camDir=dir
 let shot=G.cine
 if(live&&G.cam==='follow'){
   const k=G.focusShip??3
   let unit=poses[k].hp>0?poses[k]:poses[0]
   camTarget=add(unit.p,[0,.16,0]);camDir=eyeDir(G.yaw-.41,G.pitch)
   distance=(phone?20:12.2)/G.zoom
   dx=0;dy=0
   for(let d of S.decks)d.opacity*=.27
 }
 if(shot){
   camTarget=mix(camTarget,shot.target,shot.strength)
   camDir=norm(mix(camDir,eyeDir(shot.yaw,shot.pitch),shot.strength))
   distance=lerp(distance,shot.dist,shot.strength)
   dx=lerp(dx,0,shot.strength);dy=lerp(dy,.018,shot.strength)
   for(let d of S.decks)d.opacity*=1-.85*shot.strength
 }
 S.cam=camera(camDir,camTarget,distance,aspect,dx,dy,fov)
 S.project=p=>{let [u,v]=tr(S.cam.vp,p);return [(u+1)*W/2,(1-v)*H/2]}
 S.depth=p=>tr(S.cam.vp,p)[2]
 S.zoomUnit=p=>fl/max(1,hypot(...sub(p,S.cam.eye)))
 if(deploy){
   G.cells.forEach((c,j)=>{
    if(c.l!==G.deck||c.kind!=='home')return
    S.targets.push({key:'cell:'+j,at:S.project(cellPosition(c)),poly:corners(c).map(S.project)})
   })
 }
 if(deploy){
  for(let a of G.fleet.slice(5)){
   if(a.seen||!G.pings||slice&&a.c.l!==G.deck||poses?.[a.id]?.visible)continue
   const p=poses?.[a.id]?.p||cellPosition(a.c),at=S.project(add(p,[0,.2,0]))
   S.orbs.push({a,at,p,origin:at.slice()})
  }
 }
 if(scan){
   // Separate projected blips even when several levels share a column.
   let items=S.orbs.filter(o=>!o.a.seen)
   const dist=phone?43:55
   for(let k=0;k<18;k++)for(let i=0;i<items.length;i++){
    let A=items[i].at
    for(let j=i+1;j<items.length;j++){
      let B=items[j].at,dx=A[0]-B[0],dy=A[1]-B[1],d=hypot(dx,dy)
      if(d<dist){
       if(!d){dx=1;d=1}
       let s=(dist-d)*.52/d
       A[0]+=dx*s;B[0]-=dx*s;A[1]+=dy*s;B[1]-=dy*s
      }
    }
    A[0]=min(W-27,max(phone?27:280,A[0]))
    A[1]=min(H-(phone?251:198),max(phone?175:135,A[1]))
   }
 }
 return S
}
function targetAt(S,x,y){
 for(let j=S.buttons.length-1;j>=0;j--){
  const o=S.buttons[j]
  if(x>=o.x&&x<o.x+o.w&&y>=o.y&&y<o.y+o.h)return o.key
 }
 if(S.modal)return ''
 let best=1e5,key=''
 for(let {at:[u,v],r,key:k} of S.picks){
  let d=hypot(x-u,y-v)
  if(d<=r&&d<best){key=k;best=d}
 }
 if(key)return key
 for(let o of S.targets){
   let inside=false,P=o.poly
   for(let k=0,j=P.length-1;k<P.length;j=k++){
     let [u,v]=P[k],[a,b]=P[j]
     if((v>y)!==(b>y)&&x<(a-u)*(y-v)/(b-v)+u)inside=!inside
   }
   if(inside)return o.key
 }
 return ''
}
