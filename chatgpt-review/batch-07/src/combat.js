// Ten fixed updates per second. The renderer may interpolate these tracks at any frame rate.
// Positions are in deck space, Y is altitude and local +Z is the nose of each unit.
function simulate(units, seed=7, orders=[]) {
  const {sin,cos,atan2,hypot,min,max,PI,abs} = Math
  const [cargo,tanker,relay,jet,swarm,remora,tick,listener] = [0,1,2,3,4,5,6,7]
  const frames=[], events=[], bounds=[6.5,3.3,4.25], timeLimit=180
  const clamp=(v,a,b)=>min(b,max(a,v))
  const plus=(a,b,k=1)=>a.map((v,i)=>v+k*b[i])
  const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  // Point-up hex rows narrow at each end of the arena. Both layouts use
  // the same continuous flight controls, with limits from their lattice.
  const hex=units.every(u=>abs(u.p[2]/1.845-Math.round(u.p[2]/1.845))<1e-6)
  function contain(p){
    const y=clamp(p[1],-bounds[1],bounds[1])
    const z=clamp(p[2],-bounds[2],bounds[2])
    const edge=hex?min(bounds[0],7.11-.571*abs(z)):bounds[0]
    return [clamp(p[0],-edge,edge),y,z]
  }
  const U=units.map((u,id)=>({
    p:u.p.slice(),v:[0,0,0],hp:100,heading:id<5?PI/2:-PI/2,pitch:0,roll:0,
    marked:id>=5&&!!u.seen, visible:id<5||!!u.seen, cloaked:id<5&&!!u.cloak,
    phase:((Number(seed)||0)*.61803399+id*.41421356)%1*PI*2,
    cooldown:0, boosted:0, home:u.p.slice(), goal:null, cloakUntil:60
  }))
  const alive=i=>i>=0&&U[i].hp>0
  const range=(i,j)=>distance(U[i].p,U[j].p)
  const locked=i=>alive(i)&&U[i].visible&&!U[i].cloaked
  const first=ids=>ids.find(locked)??-1
  const announce=new Set()
  let step=0
  function event(type,from,to,text,once){
    const e={t:step/10,type,from,to}
    if(text&&!announce.has(once)&&announce.size<4) { e.text=text;announce.add(once) }
    events.push(e)
  }
  function record(){
    frames.push(U.map(({p,hp,heading,pitch,roll,visible,cloaked})=>({
      p:p.slice(),hp,heading,pitch,roll,visible,cloaked
    })))
  }
  function hit(type,from,to,power,text,once){
    const u=U[to]
    U[from].cloaked=false
    event(type,from,to,text,once)
    const amp=from<5&&step<U[from].boosted?1.32:1
    u.hp=max(0,u.hp-Math.round(power*amp*(u.marked?1.15:1)))
    if(u.hp===0)event('death',to,to)
  }
  // Steer weapons towards their quarry. A small turning radius keeps the
  // tangential component of a pass without spinning in place at close range.
  function steer(i,goal,speed,look){
    const u=U[i],delta=plus(goal,u.p,-1),d=hypot(...delta)
    const v=plus([0,0,0],delta,min(.95,speed/max(.01,d)))
    u.v=plus(u.v,plus(v,u.v,-1),i===jet?.33:.21)
    const focus=look?plus(look,u.p,-1):u.v
    if(hypot(...focus)>.09){
      const dir=atan2(focus[0],focus[2])-u.heading
      const angle=atan2(sin(dir),cos(dir))
      const maxRate=i===jet?.225:i===swarm?.19:i<3?.046:.132
      const turn=clamp(angle*.27,-maxRate,maxRate)
      u.heading+=turn // deliberately continuous through +/- pi
      const pitch=atan2(focus[1],hypot(focus[0],focus[2]))
      u.pitch+=.18*(clamp(pitch,-.95,.95)*(i<3?.45:.85)-u.pitch)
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
        steer(i,u.goal,i<3?1.6:2.45)
        if(distance(u.p,u.goal)<.39||step>=u.until)u.goal=null
      }else if(i===cargo){
        steer(i,plus(home,[.139*t,.18*wav,-.12*home[2]*sin(.13*t)]),.24)
      }else if(i===tanker||i===relay){
        const follow=i===tanker?U[cargo].p:U[alive(jet)?jet:swarm].p
        const drift=plus(home,[min(t*.106,1.64),wav*.28,.36*cos(a+t*.45)])
        const k=i===tanker?.19:.31
        steer(i,plus(drift,plus(follow,drift,-1),k),i===tanker?.30:.57,i===relay?follow:null)
      }else if(i===listener){
        steer(i,plus(home,[.29*wav,.39*cos(t*.52+a),.65*sin(.48*t)]),.49,U[cargo].p)
      }else if(goal){
        // Each attacker has its own bearing and standoff radius.
        let offset,speed
        if(i===jet){
          const b=.63*t+.44*sin(a)
          offset=[-2.05+.69*cos(b),1.32*sin(b),1.83*cos(b)]
          speed=1.71
        }else if(i===swarm){
          offset=[-1.46,-.82+.84*wav,1.56*cos(a+.77*t)]
          speed=1.41
        }else if(i===tick){
          offset=[2.11+.47*wav,.57+1.16*cos(.77*t+a),-1.64*sin(.77*t+a)]
          speed=1.28
        }else{
          offset=[1.24,.73+.12*wav,.26*cos(a+t)]
          speed=1.42
        }
        // Project the destination onto the board, then run separation below.
        steer(i,contain(plus(goal,offset)),speed,goal)
      }else{
        steer(i,plus(home,[.88,.24*wav,.26*cos(.55*t)]),.55)
      }
    }
    for(let i=0;i<U.length;i++)if(alive(i))U[i].p=contain(plus(U[i].p,U[i].v,.1))
    // Resolve contacts symmetrically. A heavy transport gives way less than a fighter.
    const weight=[.15,.34,.27,1,.86,.95,.84,.12]
    for(let pass=0;pass<3;pass++)for(let i=0;i<7;i++)if(alive(i))for(let j=i+1;j<8;j++)if(alive(j)){
      const gap=i===cargo&&j===remora?1.26:i===swarm||j===swarm?1.89:1.76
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
      if(cmd.point){u.home=cmd.point.slice();u.goal=cmd.point.slice();u.until=step+64}
      else if(cmd.scan){u.marked=true;u.visible=true;event('reveal',cmd.id,cmd.id)}
      else if(cmd.hide){u.cloaked=true;u.cloakUntil=step+60}
    }
    for(const [i,reveal] of [[tick,10],[remora,22],[listener,37]]){
      if(!U[i].visible&&step>=reveal){
        U[i].visible=true
        event('reveal',i,i,i===listener?'The Listener is charging.':null,'listener')
      }
    }
    // A direct scan of the Listener or identification of the Tick decoy
    // lets the Interceptor break off and attack the Listener on discovery.
    const target=[
      -1,-1,-1,
      first((U[listener].marked||U[tick].marked)?[listener,tick,remora]:[tick,listener,remora]),
      first([remora,listener,tick]),
      first([cargo,tanker,relay,swarm,jet]),
      first([jet,swarm,relay,tanker,cargo]),
      first([swarm,jet,relay,cargo,tanker])
    ]
    move(target)
    // Relay grants a short fire-control lock even as an escort leaves its radius.
    if(step%26===4&&alive(relay))for(const i of [jet,swarm])if(alive(i)&&range(relay,i)<4.1){
      U[i].boosted=step+38
      event('link',relay,i,'Relay boosts nearby weapons.','link')
    }
    if(alive(tanker)&&step>=U[tanker].cooldown){
      const j=[cargo,jet,swarm,relay].find(i=>alive(i)&&U[i].hp<=92&&range(i,tanker)<4.5)
      if(j!==undefined){
        U[j].hp=min(100,U[j].hp+13)
        U[tanker].cooldown=step+24
        event('repair',tanker,j)
      }
    }
    // The channel closes at exactly t = 18. Terminal frames have no late hit.
    if(step===timeLimit){record();break}
    for(const i of [jet,swarm,remora,tick,listener]){
      const u=U[i],j=target[i]
      if(!alive(i)||!u.visible||!locked(j)||u.cooldown>step)continue
      const d=range(i,j)
      if(i===jet&&step>=10&&d<=5.05){
        hit('shot',i,j,j===tick?21:5,j===listener?(U[j].marked?'Interceptor locks onto the marked Listener.':'Interceptor targets the Listener.'):null,'jet')
        u.cooldown=step+12
      }else if(i===swarm&&step>=15&&d<=3.85){
        hit('shot',i,j,j===remora?13:4.5)
        u.cooldown=step+12
      }else if(i===remora&&d<=2.06){
        hit('latch',i,j,20,j===cargo?'Remora is draining the Freighter.':null,'drain')
        u.cooldown=step+12
      }else if(i===tick&&step>=(u.marked?44:21)&&d<=4.52){
        hit('shot',i,j,8)
        u.cooldown=step+14
      }else if(i===listener&&step>=49){
        hit('pulse',i,j,14,'The Listener sends a pulse.','pulse')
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
