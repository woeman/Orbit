// ORBIT • Saturn. Radii are in units of the equator. +Y points north.
// One orthographic ray solve per viewing angle; zoom and pan reuse the plate.
function makeSaturn(makeCanvas) {
  const roll = -.17, cr = Math.cos(roll), sr = Math.sin(roll)
  const polar = .908, f = 1/(polar*polar), e = f-1
  const N = 384, limit = 2.31, scales = 8192
  const min=Math.min, max=Math.max, sq=Math.sqrt, abs=Math.abs
  const sat = x => min(1,max(0,x))
  function step(a,b,x) { const t=sat((x-a)/(b-a)); return t*t*(3-2*t) }
  let seed = 14414
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const table=Float32Array.from({length:65536},()=>rand()*2-1)
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y)
    let u=x-i,v=y-j
    u*=u*(3-2*u);v*=v*(3-2*v)
    const a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8
    return ((1-u)*table[c+a]+u*table[c+b])*(1-v)+((1-u)*table[d+a]+u*table[d+b])*v
  }
  function ramp(stops,x){
    let i=1
    while(i<stops.length-1&&x>stops[i][0]) i++
    let a=stops[i-1], b=stops[i], k=step(a[0],b[0],x)
    return a.slice(1).map((q,j)=>q+(b[j+1]-q)*k)
  }
  // Albedo varies with latitude. The north pole is seen through a blue haze.
  const zones=[
    [0,255,229,173],[.053,255,235,193],[.105,249,219,159],
    [.139,252,232,186],[.193,240,201,146],[.231,194,134,89],
    [.251,214,156,102],[.314,230,176,119],[.344,215,157,102],
    [.371,254,214,160],[.436,224,182,131],[.478,242,214,174],
    [.524,219,185,142],[.561,180,132,92],[.602,201,154,106],
    [.652,237,205,158],[.705,209,178,134],[.746,185,152,116],
    [.782,196,166,124],[.824,208,185,145],[.874,159,147,121],
    [.908,184,175,150],[.949,131,135,130],[.984,116,133,139],[1,51,74,82]
  ]
  const bands=Array.from({length:8193},(_,i)=>{
    const k=i/8192, rgb=ramp(zones,k)
    const d=noise(35*k,.56)*9+noise(118*k,22)*7+noise(301*k,7)*5+noise(702*k,61)*4
    return rgb.map(c=>c+d)
  })
  // Radial optical depth and ice reflectance of C, B and A rings.
  // Countless small changes in opacity, with the Cassini and Encke gaps.
  const rings=[
    [1.11,0,0],[1.19,.022,.4],[1.235,.10,.45],[1.269,.17,.54],
    [1.29,.08,.48],[1.34,.19,.68],[1.402,.13,.57],[1.451,.22,.61],
    [1.512,.18,.67],[1.522,.65,.77],[1.56,.66,.74],[1.61,1.1,.85],
    [1.665,.83,.75],[1.76,1.26,.88],[1.82,1.58,.97],[1.901,2,1.03],
    [1.939,1.7,1.01],[1.949,.035,.55],[1.97,.095,.67],[2.01,.08,.6],
    [2.018,.65,.9],[2.036,.5,.82],[2.115,.48,.86],[2.156,.43,.82],
    [2.20,.41,.89],[2.205,.025,.44],[2.212,.41,.85],[2.257,.42,.87],
    [2.263,.028,.44],[2.272,.33,.8],[2.275,0,0],[2.294,0,0],
    [2.297,.23,.9],[2.30,0,0]
  ]
  const count=Math.ceil(scales*limit)+160
  const tau=new Float32Array(count),albedo=new Float32Array(count)
  for(let i=0;i<count;i++){
    const r=i/scales, [d,a]=ramp(rings,r)
    const v=noise(r*49,1)*.19+noise(r*167,3)*.21+noise(r*607,4)*.30+noise(r*2193,6)*.32
    tau[i]=max(0,d*(1+v))
    albedo[i]=a*(1+v*.43+noise(r*109,1)*.13)
  }
  let cachedAngle=NaN, levels=[]
  function render(angle){
    const st=Math.sin(angle),ct=Math.cos(angle),inv=1/(abs(st)>1e-6?st:1e-6)
    const halfW=Math.ceil(N*limit)+2, halfH=Math.ceil(N*max(1.07,limit*sq(sr*sr+cr*cr*st*st)))+2
    const W=halfW*2,H=halfH*2
    const img=makeCanvas(W,H),ctx=img.getContext('2d'), pixels=ctx.createImageData(W,H),p=pixels.data
    const lx=-.808,ly=.481,lz=sq(1-lx*lx-ly*ly)
    const A=1+e*st*st, B=e*st*ct, C=1+e*ct*ct, lightA=1+e*ly*ly
    // Integrated alpha and premultiplied colour give a box filter matched to
    // the projected width of each ringlet. Shadows use the solar incidence.
    let alpha=new Float64Array(count),energy=new Float64Array(count),shade=new Float64Array(count)
    for(let i=1;i<count;i++){
      const a=1-Math.exp(-tau[i]*abs(inv))
      alpha[i]=alpha[i-1]+a
      energy[i]=energy[i-1]+a*albedo[i]
      shade[i]=shade[i-1]+1-Math.exp(-tau[i]/ly)
    }
    const shadow=(r,w)=>{const i=r*scales|0;return (shade[i+w]-shade[i-w])/(2*w)}
    for(let j=0,h=0;j<H;j++){
      const screenY=(j+.5-halfH)/N
      for(let i=0;i<W;i++,h+=4){
        const screenX=(i+.5-halfW)/N
        const x=cr*screenX+sr*screenY, v=cr*screenY-sr*screenX
        const rz=v*inv, rd=rz*ct, xx=x*x
        const b=B*v, c=C*v*v-1
        const disc=b*b-A*(xx+c), rr=sq(xx+rz*rz)
        let d=-Infinity, R=0,G=0,T=0,a=0
        if(disc>=0){
          d=(b+sq(disc))/A
          const y=st*d-ct*v, z=ct*d+st*v, ny=y*f
          const invn=1/sq(xx+ny*ny+z*z), incidence=(x*lx+ny*ly+z*lz)*invn
          const facing=(ny*st+z*ct)*invn
          // Advect the cloud field at different speeds on either side of
          // each jet. Small convolved eddies break up the edges of the belts.
          let lat=y/polar, phi=Math.atan2(x,z)
          const gust=noise(5*phi,30*lat)+.45*noise(15*phi,55*lat)
          let u=phi*9+2*gust+2.6*Math.sin(lat*31),w=lat*95+gust
          const curl=noise(u,w)+.52*noise(2.3*u,2.1*w)+.24*noise(5*u,5*w)
          const k=abs(lat+(.0048*gust+.003*curl+.0028*Math.sin(3*phi+lat*11))*step(1,.93,abs(lat)))
          const col=bands[min(8192,k*8192|0)]
          const fleck=table[(i+W*j)&65535]
          const cloud=3.2*curl+3*gust+1.75*fleck+7*step(.575,.63,k)*step(.71,.66,k)*curl
          let trans=1
          if(y<0&&incidence>-.1){
            const t=-y/ly, X=x+t*lx,Z=z+t*lz,r=sq(X*X+Z*Z)
            if(r>1.07&&r<limit) trans=1-.79*shadow(r,18+Math.floor(28*t))
          }
          const dawn=step(-.14,.18,incidence)
          const lambert=Math.pow(max(0,incidence),.48)
          const direct=(.18*dawn+.88*lambert)*trans
          const rim=Math.exp(-facing*10)
          const reflected=.064*(1-abs(lat))*(1-dawn*.8)
          const dusk=.25*step(.38,-.04,incidence)*dawn
          R=6+(col[0]+cloud)*(direct+reflected)+rim*(26+75*dawn)
          G=10+(col[1]+cloud)*(direct*(.982-dusk)+reflected*.89)+rim*(50+66*dawn)
          T=22+(col[2]+cloud)*(direct*(.956-dusk*1.7)+reflected*.83)+rim*(92+45*dawn)
          a=1
        } else if(disc>-.13){
          const sun=step(-.32,.38,x*lx-v*ly)
          a=Math.exp(disc*55)*(.35+.6*sun)
          R=(67+188*sun)*a;G=(130+100*sun)*a;T=(214-35*sun)*a
        }
        if(rr>1.08&&rr<limit&&rd>d){
          const index=rr*scales|0
          const dw=min(126,max(1,Math.round(.45*scales/N*sq((xx+rz*rz*inv*inv)/(rr*rr)))))
          const opacity=(alpha[index+dw]-alpha[index-dw])/(2*dw)
          const flux=(energy[index+dw]-energy[index-dw])/(2*dw)
          // Trace from the ring intersection to the Sun, allowing a thin penumbra.
          const L=x*lx+rz*lz
          const day=L>=0?1:step(.982,1.018,rr*rr-L*L/lightA)
          const lit=day*(st<0?.59:1)*(.845-.09*x+.032*table[(h>>2)&65535])
          const ice=step(1.91,2.03,rr)+step(1.55,1.4,rr)
          R=R*(1-opacity)+flux*(17+lit*(238-21*ice))
          G=G*(1-opacity)+flux*(22+lit*(200-3*ice))
          T=T*(1-opacity)+flux*(38+lit*(142+33*ice))
          a=a*(1-opacity)+opacity
        }
        if(a>0){ p[h]=R/a;p[h+1]=G/a;p[h+2]=T/a;p[h+3]=255*a }
      }
    }
    ctx.putImageData(pixels,0,0)
    // Force a one-time snapshot in the Node film renderer. Without it
    // @napi-rs/canvas replays putImageData on each draw. The temporary
    // encoder output is discarded; the source always retains full RGBA.
    if (typeof img.toBuffer==='function') img.toBuffer('image/jpeg',20)
    return img
  }
  function paintSaturn(g,cx,cy,r,t,tilt=.32){
    if(tilt!==cachedAngle){levels=[render(tilt)];cachedAngle=tilt}
    // Reduce by powers of two before the final resample. This keeps the
    // rings from shimmering when the entire system fits on a small screen.
    const m=g.getTransform && g.getTransform()
    const ratio=r*(m ? Math.hypot(m.a,m.b) : 1)/N
    let level=ratio<.12?3:ratio<.24?2:ratio<.50?1:0
    while(levels.length<=level){
      const prev=levels[levels.length-1]
      const sub=makeCanvas(Math.ceil(prev.width/2),Math.ceil(prev.height/2))
      sub.getContext('2d').drawImage(prev,0,0,sub.width,sub.height)
      if(typeof sub.toBuffer==='function') sub.toBuffer('image/jpeg',20)
      levels.push(sub)
    }
    const width=levels[0].width*r/N, height=levels[0].height*r/N
    g.drawImage(levels[level],cx-width*.5,cy-height*.5,width,height)
  }
  paintSaturn.project=function(X,Y,Z,cx,cy,r,tilt=.32){
    const s=Math.sin(tilt),c=Math.cos(tilt),v=Z*s-Y*c
    return [cx+r*(cr*X-sr*v),cy+r*(sr*X+cr*v),Z*c+Y*s]
  }
  return paintSaturn
}
