// Angles in degrees, increasing east and north. Each sector is reproducible.
function contactCells(seed=9) {
  if(seed===9)return [[45,-15,1],[15,15,1],[105,15,2]]
  let state=(Math.imul(seed,0x71cf29)+379)>>>0
  const pick=a=>a[Math.floor(((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)*a.length)]
  return [
    [pick([15,45,75]),pick([-45,-15,-15,15]),pick([0,1,2])],
    [pick([15,45]),pick([15,45]),pick([1,2,3])],
    [pick([75,105,105,135]),pick([-45,-15,15,45]),pick([0,1,2,3])]
  ].map((point,i,list)=>{
    // A contact must occupy its own shell cell.
    if(i===1&&point.every((x,k)=>x===list[0][k]))point[1]=45
    if(i===2&&point.every((x,k)=>x===list[0][k]))point[0]=105
    return point
  })
}
// A beam crosses the shadow if the closest point on its finite segment is
// within the moon's 2.22-unit radius plus 0.08 for rough ice and beam width.
function clearBeam(a,b) {
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
  const t=Math.max(0,Math.min(1,-(a[0]*x+a[1]*y+a[2]*z)/(x*x+y*y+z*z||1)))
  return Math.hypot(a[0]+x*t,a[1]+y*t,a[2]+z*t)>2.30
}
// Replay is deterministic at 10 Hz. Local +Z is the nose of each unit.
function simulate(units, seed=9, orders=[], kit={}) {
  const {sin,cos,atan2,hypot,min,max,PI,abs} = Math
  const [cargo,tanker,relay,jet,swarm,remora,tick,listener] = [0,1,2,3,4,5,6,7]
  const pair=kit.rival?.pair||['Remora','Tick']
  const drains=i=>i>=5&&i<=6&&pair[i-5]==='Remora'
  const shoots=i=>i>=5&&i<=6&&!drains(i)
  const mod=kit.rival?.mod.name
  const drainers=[5,6].filter(drains),gunners=[5,6].filter(shoots)
  const frames=[], events=[], timeLimit=Math.round((kit.deadline??20)*10)
  const linkRange=kit.refit==='relay'?7:4.1
  const clamp=(v,a,b)=>min(b,max(a,v))
  const plus=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]]
  const mul=(a,k)=>[k*a[0],k*a[1],k*a[2]]
  const prod=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  function contain(p) {
    const r=hypot(...p)
    return r<.001?[0,0,3.35]:r>=3.35&&r<=8.15?p:mul(p,clamp(r,3.35,8.15)/r)
  }
  function orbit([x,y,z],angle,dy){
    return contain([x*cos(angle)+z*sin(angle),y+dy,z*cos(angle)-x*sin(angle)])
  }
  const U=units.map((u,id)=>({
    p:u.p.slice(),v:[0,0,0],hp:100,heading:atan2(u.p[0],u.p[2])+(id<5?PI/2:-PI/2),pitch:0,roll:0,
    marked:id>=5&&!!u.seen, visible:id<5||!!u.seen, cloaked:id<5&&!!u.cloak,
    phase:((Number(seed)||0)*.61803399+id*.41421356)%1*PI*2,
    cooldown:0, boosted:0, home:u.p.slice(), goal:null, cloakUntil:60
  }))
  // Hull percentages always describe the original, repairable hull. The new
  // ablative layer is consumed first and never replenished by the Tanker.
  U[cargo].hp=kit.hull??100
  U[cargo].shield=kit.shield??(kit.refit==='plate'?30:0)
  if(kit.veil){
    U[cargo].cloakUntil=U[cargo].cloaked?120:60
    U[cargo].cloaked=true
  }
  const alive=i=>i>=0&&U[i].hp>0
  const range=(i,j)=>distance(U[i].p,U[j].p)
  const beam=(i,j)=>clearBeam(U[i].p,U[j].p)
  const locked=i=>alive(i)&&U[i].visible&&!U[i].cloaked
  const first=ids=>ids.find(locked)??-1
  const announce=new Set()
  let step=0
  function event(type,from,to,text,once){
    const e={t:step/10,type,from,to}
    if(text&&!announce.has(once)&&announce.size<5){e.text=text;announce.add(once)}
    events.push(e)
  }
  function record(){
    const frame=U.map(({p,hp,heading,pitch,roll,visible,cloaked})=>({
      p:p.slice(),hp,heading,pitch,roll,visible,cloaked
    }))
    frame[cargo].shield=U[cargo].shield
    frames.push(frame)
  }
  function hit(type,from,to,power,text,once){
    const u=U[to]
    U[from].cloaked=false
    event(type,from,to,text,once)
    // Outriders remain attached to their Interceptor as a single combat unit.
    // They fire in the same volley with the same lock and sight line.
    const wings=kit.wings&&from===jet&&type==='shot'
    if(wings)events[events.length-1].wings=true
    const strike=kit.kestrel==='strike'&&from===jet&&type==='shot'&&u.marked
    if(strike)events[events.length-1].kestrel=true
    const amp=from<5&&step<U[from].boosted?1.32:1
    const damage=Math.round(power*amp*(u.marked?1.23:1)*(wings?1.35:1)*(strike?1.25:1))
    const absorbed=to===cargo?min(damage,u.shield):0
    if(absorbed)u.shield-=absorbed
    u.hp=max(0,u.hp-damage+absorbed)
    if(u.hp===0)event('death',to,to)
  }
  // Move along a shortest great circle and climb independently. A chord
  // between opposite cells would cut through the ice. At antipodes the
  // bearing is ambiguous, so choose a reproducible perpendicular direction.
  function steer(i,goal,speed,look){
    const u=U[i],r=hypot(...u.p),h=hypot(...goal)
    const normal=mul(u.p,1/r),proj=prod(normal,goal)
    let tangent=plus(goal,normal,-proj),len=hypot(...tangent)
    const arc=atan2(len,proj)*r
    if(len<1e-6&&proj<0){
      tangent=abs(normal[1])<.98?[normal[2],0,-normal[0]]:[normal[1],-normal[0],0]
      len=hypot(...tangent)
    }
    const d=hypot(arc,h-r)
    const aim=plus(mul(normal,h-r),tangent,arc/max(len,1e-6))
    const v=mul(aim,min(1.38,speed/max(.01,d)))
    u.v=plus(u.v,plus(v,u.v,-1),i===jet?.37:.25)
    const focus=look&&clearBeam(u.p,look)?plus(look,u.p,-1):u.v
    if(hypot(...focus)>.09){
      const dir=atan2(focus[0],focus[2])-u.heading
      const angle=atan2(sin(dir),cos(dir))
      const maxRate=i===jet?.225:i===swarm?.19:i<3?.058:.132
      const turn=clamp(angle*.27,-maxRate,maxRate)
      u.heading+=turn
      const pitch=atan2(focus[1],hypot(focus[0],focus[2]))
      u.pitch+=.18*(clamp(pitch,-1.22,1.22)*(i<3?.52:.89)-u.pitch)
      u.roll+=.21*(-turn/maxRate*(i===jet?.63:i<3?.11:.31)-u.roll)
    }
  }
  function move(targets){
    const t=step/10
    for(let i=0;i<U.length;i++)if(alive(i)){
      const u=U[i],home=u.home,j=targets[i],a=u.phase
      const goal=alive(j)?U[j].p:null
      const wav=sin(t*.66+a)
      if(u.goal){
        steer(i,u.goal,i<3?1.86:2.75)
        if(distance(u.p,u.goal)<.42||step>=u.until)u.goal=null
      }else if(i===cargo){
        steer(i,orbit(home,.029*(t-(u.moved||0)),.16*wav),.28)
      }else if(i===tanker||i===relay){
        const follow=i===tanker?U[cargo].p:U[alive(jet)?jet:swarm].p
        const drift=orbit(home,.027*(t-(u.moved||0)),wav*.28)
        const k=i===tanker?.19:.31
        steer(i,contain(plus(drift,plus(follow,drift,-1),k)),i===tanker?.39:.64,i===relay?follow:null)
      }else if(i===listener){
        steer(i,orbit(home,.095*sin(.48*t),.46*cos(t*.52+a)),.51,goal)
      }else if(goal){
        let offset,speed
        if(i===jet){
          const b=.63*t+.44*sin(a)
          offset=[-1.81+.69*cos(b),1.37*sin(b),1.82*cos(b)]
          speed=1.94
        }else if(i===swarm){
          offset=[-1.46,-.82+.84*wav,1.56*cos(a+.77*t)]
          speed=1.47
        }else if(shoots(i)){
          offset=[2.11+.47*wav,.57+1.16*cos(.77*t+a),-1.64*sin(.77*t+a)]
          speed=1.49
        }else{
          offset=[1.24,.73+.12*wav,.26*cos(a+t)]
          speed=1.65
        }
        if(i>=5&&mod==='Afterburn')speed*=1.12
        steer(i,contain(plus(goal,offset)),speed,goal)
      }else{
        steer(i,orbit(home,.18,.24*wav),.56)
      }
    }
    for(let i=0;i<U.length;i++)if(alive(i))U[i].p=contain(plus(U[i].p,U[i].v,.1))
    // Resolve contacts symmetrically, with more inertia on heavy vessels.
    const weight=[.15,.34,.27,1,.86,.95,.84,.12]
    for(let pass=0;pass<4;pass++)for(let i=0;i<7;i++)if(alive(i))for(let j=i+1;j<8;j++)if(alive(j)){
      const gap=i===cargo&&drains(j)?1.26:i===swarm||j===swarm?1.67:1.54
      const d=range(i,j)
      if(d>=gap)continue
      const n=d>.0001?plus(U[i].p,U[j].p,-1):[1,0,0]
      const k=(gap-d)/((d||1)*(weight[i]+weight[j]))
      U[i].p=contain(plus(U[i].p,n,k*weight[i]))
      U[j].p=contain(plus(U[j].p,n,-k*weight[j]))
    }
  }
  record()
  for(step=1;step<=timeLimit;step++){
    for(const u of U)if(step>=u.cloakUntil)u.cloaked=false
    for(const cmd of orders)if(cmd.step===step&&alive(cmd.id)){
      const u=U[cmd.id]
      if(cmd.point){
        u.home=cmd.point.slice()
        u.goal=cmd.point.slice()
        u.moved=step/10
        u.until=step+Math.ceil(10*hypot(...u.p)*PI/(cmd.id<3?1.86:2.75))+20
      }else if(cmd.scan){u.marked=true;u.visible=true;event('reveal',cmd.id,cmd.id)}
      else if(cmd.hide){
        // Manual cloak can extend the opening veil without wasting either.
        u.cloakUntil=(u.cloaked?u.cloakUntil:step)+60
        u.cloaked=true
      }
    }
    for(const [i,reveal] of [[5,drains(5)?22:10],[6,drains(6)?22:10],[listener,37]]){
      if(!U[i].visible&&step>=reveal){
        U[i].visible=true
        event('reveal',i,i,i===listener?'The Listener is charging.':null,'listener')
      }
    }
    const target=[
      -1,-1,-1,
      first((U[listener].marked||gunners.some(i=>U[i].marked))?[listener,...gunners,...drainers]:[...gunners,listener,...drainers]),
      first([...drainers,listener,...gunners]),
      ...[5,6].map(i=>first(drains(i)?[cargo,tanker,relay,swarm,jet]:[jet,swarm,relay,tanker,cargo])),
      first([cargo,swarm,jet,relay,tanker])
    ]
    move(target)
    if(step%26===4&&alive(relay))for(const i of [jet,swarm])if(alive(i)&&range(relay,i)<linkRange&&beam(relay,i)){
      U[i].boosted=step+38
      event('link',relay,i,'Relay boosts nearby weapons.','link')
    }
    if(alive(tanker)&&step>=U[tanker].cooldown){
      // A tanker can mend damage sustained on this leg. Older structural
      // damage requires a dock repair, so a guard and a patch do different jobs.
      const j=[cargo,jet,swarm,relay].find(i=>alive(i)&&U[i].hp<=(i===cargo?(kit.hull??100):100)-8&&range(i,tanker)<4.5&&beam(tanker,i))
      if(j!==undefined){
        U[j].hp=min(j===cargo?(kit.hull??100):100,U[j].hp+13)
        U[tanker].cooldown=step+24
        event('repair',tanker,j)
      }
    }
    if(step===timeLimit){record();break}
    for(const i of [jet,swarm,remora,tick,listener]){
      const u=U[i]
      if(!alive(i)||!u.visible||u.cooldown>step)continue
      let j=target[i],defending=false
      if(i===listener){
        if(step<49)continue
        // Visible close threats take priority. Sending a lone attacker round
        // the ice gives the Listener a clean shot back, even if cargo is in view.
        defending=kit.rival&&locked(jet)&&range(i,jet)<5.1&&beam(i,jet)
        j=defending?jet:[cargo,swarm,jet,relay,tanker].find(n=>locked(n)&&beam(i,n))??-1
      }
      if(!locked(j)||!beam(i,j))continue
      const d=range(i,j)
      if(i===jet&&step>=10&&d<=5.05){
        hit('shot',i,j,shoots(j)?21:7,j===listener?(U[j].marked?'Interceptor locks onto the marked Listener.':'Interceptor targets the Listener.'):null,'jet')
        u.cooldown=step+12
      }else if(i===swarm&&step>=15&&d<=3.85){
        hit('shot',i,j,drains(j)?13:4.5)
        u.cooldown=step+12
      }else if(drains(i)&&d<=2.06){
        hit('latch',i,j,(drainers.length===2?13:20)+(mod==='Barbs'?2:0),j===cargo?'Remora drains the Freighter.':null,'drain')
        u.cooldown=step+12
      }else if(shoots(i)&&step>=(u.marked?44:21)&&d<=(mod==='Long shot'?5.32:4.52)){
        hit('shot',i,j,gunners.length===2?5:7)
        u.cooldown=step+14
      }else if(i===listener){
        const shadow=!defending&&locked(cargo)&&!beam(i,cargo)
        hit('pulse',i,j,mod==='Deep pulse'?20:17,defending?'The Listener fires back at your Interceptor.':shadow?'Ice shields the Freighter. Pulse diverted.':'The Listener sends a pulse.',shadow?'shadow':'pulse')
        u.cooldown=step+40
      }
      if(!alive(cargo)||!alive(listener))break
    }
    record()
    if(!alive(cargo)||!alive(listener))break
  }
  const win=alive(cargo)&&!alive(listener)
  const reason=win?'The Listener fell silent. The Freighter escaped.':
    !alive(cargo)?'The Freighter was destroyed.':'The Listener transmitted our coordinates.'
  return {frames,events,win,reason,duration:(frames.length-1)/10}
}
