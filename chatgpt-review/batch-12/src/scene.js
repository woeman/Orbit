function blocked(a,b,r=2.22){
 const d=sub(b,a),u=sat(-dot(a,d)/(dot(d,d)||1))
 return hypot(...add(a,scale(d,u)))<r
}
function scene(G,w,h){
 const aspect=w/h,phone=aspect<1.04,K=phone?min(w/444,h/696):min(w/1336,h/794)
 const W=w/K,H=h/K
 const live=!!G.battle,deploy=G.phase==='field'&&!G.review,scan=deploy,slice=deploy&&G.slice
 const tm=live?G.time:G.clock,b=G.time,top=G.cam==='top'
 const S={leg:G.kit.leg||1,w,h,W,H,K,phone,aspect,live,deploy,scan,slice,i:9,t:tm,board:true,yaw:G.yaw,ships:[],shell:true,targets:[],assets:[],decks:[],buttons:[],orbs:[],hot:null}
 const poses=live?snapshot(G,b):null;S.poses=poses
 const shipScales=[.361,.351,.308,.325,.321,.33,.302,.416]
 G.fleet.slice(0,8).forEach(({id,m,c,seen},j)=>{
   let f=poses?.[j],p=f?f.p:cellPosition(c)
   if(slice&&(f?levelOf(f.p):c.l)!==G.deck)return
   let visible=f?f.visible:seen
   if(!visible)return
   if(!live&&j===G.move?.id)p=transfer(G.move.from,p,ease(0,.65,tm-G.move.start))
   let phase=((live?b:tm)+j*1.38)%6,a=f?.heading??(c.lon*PI/180+(j>=5?-1.57:1.57)),bank=f?.roll??0,el=f?.pitch??0
   const dead=f&&f.hp<=0,delta=dead?b-G.battle.events.find(e=>e.type==='death'&&e.to===j)?.t:0
   if(dead&&!(delta<.36))return
   const modelRole=m===4?5:m===7?6:j
   let t=[.12,.15+.23*sin(phase*1.047)**2,2.92+1.1*sin(tm*.68),live?3.87+.67*sin(b*2):.49,live?1.14+3.12*(.5-.5*cos(.98*b)):.20+.17*sin(tm),live?2.42+1.8*sin(b*.91):2.19,phase,live?min(4.25,b*.27):1.51+.59*sin(tm)][modelRole]
   let pos=p,sc=shipScales[modelRole]*(dead?1-ease(-.01,.37,delta):1)
   let obj={id:m,index:j,pos,ground:p,sc,time:t,mat:model(pos,sc,a,el,bank+.037*sin(tm+j)),cloaked:f?f.cloaked:j===G.cloak||j===0&&G.kit.veil,hp:f?.hp??(j===0?(G.kit.hull??100):100)}
   S.ships.push(obj);S.assets[j]=obj
 })
 if(G.kit.wings&&S.assets[3])addWings(S,S.assets[3],tm)
 if(G.kit.kestrel){
   const guard=G.kit.kestrel==='guard',leader=S.assets[guard?0:3]
   if(leader&&leader.hp>0){
     const at=tr(leader.mat,guard?[2.78+.25*sin(tm),1.16+.4*cos(tm),.9*sin(tm*.7)]:[.26,2.52+.19*sin(tm),-1.28])
     const p=scale(norm(at),min(8.45,max(3,hypot(...at))))
     const mat=mm(leader.mat,model(zero,.51,.05*sin(tm),.03,.17*sin(tm*.92)))
     mat[12]=p[0];mat[13]=p[1];mat[14]=p[2]
     const craft={id:9,index:leader.index,kestrel:true,wing:2,pos:p,ground:p,hp:leader.hp,time:tm%6,mat}
     S.ships.push(craft);S.kestrel=craft
   }
 }
 for(let j=0;j<4;j++){
   if(slice&&j!==G.deck)continue
   let opacity=live&&G.playing?(j===G.deck?.42:.095):G.deck===j?1:.18
   S.decks.push({level:j,opacity})
 }
 // Fit angular diameter with a slight overscan for the faint outer wireframe.
 const left=phone?14:deploy?272:36,right=phone?14:deploy?181:36
 const topPx=phone?161:94,botPx=phone?H-(deploy?241:146):H-151
 const target=zero,dir=eyeDir(G.yaw,G.pitch)
 const fov=.51,fl=H/(2*tan(fov/2))
 const diameter=max(220,min(W-left-right,botPx-topPx))
 let radius=slice?radiusOf(G.deck)+.75:Math.max(6.68,radiusOf(G.deck))
 let distance=max(10.1,Math.hypot(radius,2*radius*fl/diameter)/G.zoom)
 let dx=(left-right)/W,dy=1-(botPx+topPx)/H
 let camTarget=target,camDir=dir
 let shot=G.cine
 if(live&&G.cam==='follow'){
   const k=G.focusShip??3
   let unit=poses[k].hp>0?poses[k]:poses[0]
   camTarget=unit.p;camDir=norm(add(scale(norm(unit.p),1.07),eyeDir(G.yaw-.49,G.pitch)))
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
 // A follow camera placed on the inward side of a ship must never pass through ice.
 if(hypot(...camTarget)>2.2&&dot(camDir,camTarget)<-.22*hypot(...camTarget))camDir=norm(add(camDir,scale(norm(camTarget),1.28)))
 S.cam=camera(camDir,camTarget,distance,aspect,dx,dy,fov)
 S.project=p=>{let [u,v]=tr(S.cam.vp,p);return [(u+1)*W/2,(1-v)*H/2]}
 S.depth=p=>tr(S.cam.vp,p)[2]
 S.zoomUnit=p=>fl/max(1,hypot(...sub(p,S.cam.eye)))
 S.occult=p=>blocked(S.cam.eye,p,2.22)
 S.near=p=>dot(p,sub(S.cam.eye,p))>=-.045
 if(deploy&&G.cam!=='follow'&&!G.cine?.strength){
   G.cells.forEach((c,j)=>{
    if(c.l!==G.deck||c.kind!=='home'||!S.near(cellPosition(c)))return
    S.targets.push({key:'cell:'+j,at:S.project(cellPosition(c)),poly:corners(c).map(S.project)})
   })
 }
 if(deploy){
  for(let a of G.fleet.slice(5)){
   if(a.seen||!G.pings||slice&&a.c.l!==G.deck||poses?.[a.id]?.visible)continue
   const p=poses?.[a.id]?.p||cellPosition(a.c),at=S.project(p)
   if(S.occult(p))continue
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
 for(let o of S.targets){let d=hypot(x-o.at[0],y-o.at[1]);if(d<best&&d<(S.phone?15:10)){key=o.key;best=d}}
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


// Both drones fly in the Interceptor's local frame, sharing its target and life.
// Fold the formation inwards near the edge of the orbital corridor.
function addWings(S,leader,t,display=false){
 S.wings=[]
 const center=leader.pos
 for(let side of [-1,1]){
  const b=Math.sin(t*1.41+side*.73),a=display?3.25:2.09
  let at=tr(leader.mat,[side*(a+b*.12),.14+.32*b,-(display?1.68:1.13)+.17*side])
  if(!display){
    let r=hypot(...at)
    if(r>8.48||r<3)at=scale(norm(at),min(8.48,max(3,r)))
  }
  const M=mm(leader.mat,model(zero,display?.51:.43,.075*side,.04*b,side*(.13+.045*b)))
  M[12]=at[0];M[13]=at[1];M[14]=at[2]
  let ship={id:2,index:3,wing:side,pos:at,ground:at,mat:M,time:(t+side*.36+6)%6,hp:leader.hp}
  S.ships.push(ship);S.wings.push(ship)
 }
}
