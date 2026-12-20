// ORBIT • view from above the disc. Distances are in luminous disc radii,
// time in seconds, yaw in radians. The camera is orthographic at this scale.
function makeGalaxy(makeCanvas) {
  const Math = globalThis.Math;
  const PI2 = 2 * Math.PI, ca = Math.cos(-.22), sa = Math.sin(-.22);
  const tilt = .58, rise = Math.sqrt(1 - tilt * tilt);
  const radius = 1.24, N = 1952;
  let seed = 98309;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed * (1 / 4294967296);
  }
  function norm() { return rand()+rand()+rand()+rand()+rand()+rand()-3; }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function bell(x) { return Math.exp(-x*x); }
  const table = new Float32Array(65536);
  for (let i=0; i<table.length; i++) table[i]=rand()*2-1;
  function noise(x,y) {
    const u = Math.floor(x), v = Math.floor(y);
    x-=u; y-=v;
    x=x*x*(3-2*x); y=y*y*(3-2*y);
    const a = (u+(v<<8))&65535;
    return (table[a]*(1-x)+table[(a+1)&65535]*x)*(1-y) +
           (table[(a+256)&65535]*(1-x)+table[(a+257)&65535]*x)*y;
  }
  function clouds(x,y) {
    return noise(x,y)+.67*noise(2.03*x,2.03*y)+.45*noise(4.1*x,4.1*y)+
      .31*noise(8.1*x,8.1*y)+.24*noise(16.4*x,16.4*y)+.18*noise(33*x,33*y)
      +.12*noise(66*x,66*y);
  }
  // Fuzzy emission, pinpoint stars and their diffraction spikes share a
  // small procedural light integrator. It adds radiance in bitmap space.
  function light(d,w,h,x,y,size,c,b,spikes) {
    const xx=Math.round(x), yy=Math.round(y), r=Math.ceil(size*5.6);
    const rr=1/(size*size);
    for(let j=Math.max(0,yy-r);j<=Math.min(h-1,yy+r);j++) {
      for(let i=Math.max(0,xx-r);i<=Math.min(w-1,xx+r);i++) {
        const dx=(i-x),dy=(j-y),q=(dx*dx+dy*dy)*rr;
        let lum=b*(Math.exp(-q*2.6)+.12*Math.exp(-q*.40)+.032*Math.exp(-q*.09));
        if(spikes) lum+=b*.17*Math.exp(-q*.1)*Math.exp(-Math.min(dx*dx,dy*dy)*rr*40);
        const k=4*(j*w+i);
        d[k]+=lum*c[0]; d[k+1]+=lum*c[1]; d[k+2]+=lum*c[2];
      }
    }
  }
  const colors=[[.61,.87,1],[.79,.93,1],[1,.82,.6],[.91,.95,1],[1,.61,.39]];
  function color(){ return colors[Math.floor(rand()*4.14)]; }
  function stars(d,w,h,n) {
    for(let i=0;i<n;i++) {
      const x=rand()*w,y=rand()*h, c=color();
      const m=rand(), size=m>.9984?1.3+rand()*1.85:.48+m*.75;
      const b=12+32*rand()+Math.pow(m,11)*153+((m>.9984)?170:0);
      if(m>.83) light(d,w,h,x,y,size,c,b,m>.9984);
      else {
        const k=((y|0)*w+(x|0))*4;
        d[k]+=b*c[0]; d[k+1]+=b*c[1]; d[k+2]+=b*c[2];
      }
    }
  }
  function deepField() {
    const w=2160,h=1400, field=makeCanvas(w,h), g=field.getContext('2d');
    const im=g.createImageData(w,h), d=im.data;
    // The nearly black background only needs a low-frequency dust field.
    for(let j=0;j<h;j+=4) for(let i=0;i<w;i+=4) {
      const x=i/w,y=j/h;
      const n=clouds(x*6+47,y*4+63);
      const mist=bell((y-.78+.63*x+.14*noise(4*x,4*y))/.24)*Math.max(0,n+.64);
      const v=Math.max(0,n)*1.35;
      for(let q=0;q<4;q++) for(let l=0;l<4;l++){
        const k=((j+q)*w+i+l)*4,b=v+rand()*2;
        d[k]=2+b+mist*1.3; d[k+1]=5+b+mist*3.6; d[k+2]=11+b+mist*6.2; d[k+3]=255;
      }
    }
    stars(d,w,h,24200);
    g.putImageData(im,0,0);
    return field;
  }
  function twist(r) {return -3.9*Math.log(.145+r)+.13;}
  // Generate the thin gaseous layer in its own reference plane. Separate
  // turbulent extinction filaments break up the spiral density waves.
  function gas() {
    // Diffuse clouds are sampled at half the stellar resolution. Reconstruct
    // smoothly before adding star-forming regions and fine-grained light.
    const M=N/2, scale=N/(2*radius);
    const fog=makeCanvas(M,M), fg=fog.getContext('2d');
    const field=fg.createImageData(M,M), rgb=field.data;
    for(let j=0;j<M;j++) for(let i=0;i<M;i++) {
      const x=(i-M*.5)*2/scale,y=(j-M*.5)*2/scale;
      const r=Math.sqrt(x*x+y*y), k=4*(j*M+i);
      rgb[k+3]=255;
      if(r>radius) continue;
      const a=Math.atan2(y,x), t=twist(r);
      const n=clouds(x*11+13.3,y*11+29.4);
      const warp=noise(4.9*x+39,4.9*y+71)*.24+.082*n;
      const w=a-t+warp;
      const d1=Math.cos(w*2), d2=Math.cos(w*4+.75*Math.sin(3*a+t)+.55*noise(x*6,y*6));
      const gas1=bell((1-d1)*1.65),gas2=bell((1-d2)*1.33);
      const taper=clamp((radius-r)*4.5)*bell(r/.81);
      const lane=.7*gas1+.43*gas2+.13;
      const f=clouds(20*x-65,20*y+81);
      const arcs=.5+.5*Math.cos(16*w-5.1*warp+.4*f+6*r);
      const dust=clamp((.6+.55*f+.28*n)*(.54+.42*Math.cos(4*w-1.27)+.22*arcs));
      const ion=Math.max(0,1+.48*n+.36*f);
      const hi=clamp((r-.075)*4.3);
      const blue=lane*taper*(.16+ion*ion*.86)*(.07+.93*hi)*(.86+.27*arcs);
      const red=taper*(.25+gas2+.8*gas1)*(.18+Math.max(0,.25+n)*.54);
      const old=63*bell(r/.32)+33*bell(r/.62)+71*bell(r/.15)+51*bell(r/.061);
      const extinction=dust*clamp((r-.018)*10);
      const warm=old*(.8+.08*n)+red*19;
      const pale=44*bell(r/.077);
      rgb[k]   =(warm+29*blue)*(1-extinction*.69)+pale;
      rgb[k+1] =(.645*warm+82*blue)*(1-extinction*.8)+pale;
      rgb[k+2] =(.387*warm+110*blue)*(1-extinction*.83)+pale;
    }
    fg.putImageData(field,0,0);
    const map=makeCanvas(N,N), g=map.getContext('2d');
    g.drawImage(fog,0,0,N,N);
    const im=g.getImageData(0,0,N,N), d=im.data;
    for(let k=0;k<d.length;k+=4){
      if(d[k+1]<1) continue;
      const grain=(rand()+rand()-1)*Math.sqrt(d[k]+d[k+1])*1.32;
      d[k]+=grain;d[k+1]+=grain;d[k+2]+=grain;
    }
    // Keep star placement identical despite interpolation differences between renderers.
    seed=3428964733;
    // Star-forming complexes, young hot stars and pink hydrogen emission.
    for(let i=0;i<1020;i++) {
      const r=.105+Math.pow(rand(),.88)*.96;
      const a=twist(r)+Math.floor(rand()*4)*Math.PI/2+norm()*.27;
      const x=N*.5+Math.cos(a)*r*scale,y=N*.5+Math.sin(a)*r*scale;
      const s=1+rand()*9, c=rand()<.18?[1,.30,.26]:[.44,.81,1];
      const heat=clamp((1.18-r)*1.9)*(.21+.79*rand());
      light(d,N,N,x,y,s*1.65,c,heat*33,false);
      for(let j=0;j<18;j++) light(d,N,N,x+norm()*s,y+norm()*s,rand()+.48,c,heat*rand()*164,false);
    }
    for(let i=0;i<191000;i++){
      const r=rand()*1.14,a=twist(r)+Math.floor(rand()*4)*Math.PI/2+norm()*.41;
      const x=Math.floor(N*.5+Math.cos(a)*r*scale),y=Math.floor(N*.5+Math.sin(a)*r*scale);
      const k=(x+y*N)*4,c=r<.21?colors[2]:color();
      const b=(13+91*Math.pow(rand(),2))*clamp((1.12-r)*2.6)*(.42+.58*clamp(r*5));
      d[k]+=b*c[0]; d[k+1]+=b*c[1]; d[k+2]+=b*c[2];
    }
    g.putImageData(im,0,0);
    return map;
  }
  function volume() {
    const sprites=colors.map(c=>{
      const s=makeCanvas(36,36), g=s.getContext('2d'), im=g.createImageData(36,36);
      for(let k=3;k<im.data.length;k+=4) im.data[k]=255;
      light(im.data,36,36,17.5,17.5,2.96,c,391,true);
      g.putImageData(im,0,0); return s;
    });
    const list=[];
    for(let i=0;i<4150;i++) {
      const halo=rand()<.235,r=halo?rand()*1.61:.042+rand()*.99;
      const a=halo?rand()*PI2:twist(r)+(i%4)*Math.PI*.5+norm()*.39;
      const z=norm()*(halo?.326:.026+.093*bell(r/.28));
      list.push([Math.cos(a)*r,Math.sin(a)*r,z,
        (i<325?7+Math.pow(rand(),5)*20:.55+rand()*.85),
        i<325?sprites[Math.floor(rand()*4.14)]:null,rand()*PI2]);
    }
    return list;
  }
  function camera(W,H,t,o){
    const yaw=(o.yaw??0)+t*.004, c=Math.cos(yaw),s=Math.sin(yaw);
    const K=W*.455*(o.zoom??1);
    return [(ca*c-sa*s*tilt)*K,(sa*c+ca*s*tilt)*K,
            (-ca*s-sa*c*tilt)*K,(-sa*s+ca*c*tilt)*K,
            o.cx??W*.51,o.cy??H*.46,sa*rise*K,-ca*rise*K];
  }
  let disc,voidField,particles,sky,bulge;
  function paintGalaxy(g,W,H,t=0,o={}) {
    if(!disc){ voidField=deepField(); disc=gas(); particles=volume(); }
    const [a,b,c,d,e,f,u,v]=camera(W,H,t,o), zoom=o.zoom??1;
    // At effectively infinite distance the faint background is fixed. Cache
    // it at device scale to avoid refiltering the entire sky on every frame.
    if(!sky || sky.width!==Math.ceil(W) || sky.height!==Math.ceil(H)) {
      sky=makeCanvas(Math.ceil(W),Math.ceil(H));
      const w=Math.max(W,H*2160/1400), h=w*1400/2160;
      sky.getContext('2d').drawImage(voidField,(W-w)*.5,(H-h)*.5,w,h);
    }
    g.save();
    g.globalAlpha*=o.opacity??1;
    g.drawImage(sky,0,0);
    g.globalCompositeOperation='lighter';
    g.save();
    g.transform(a,b,c,d,e,f);
    g.drawImage(disc,-radius,-radius,2*radius,2*radius);
    g.restore();
    // A spheroidal, vertically extended concentration of old stars sits
    // above the colder disc. Its projection remains round as the disc turns.
    if(!bulge){
      bulge=makeCanvas(256,256);
      const bctx=bulge.getContext('2d'), grad=bctx.createRadialGradient(128,128,0,128,128,128);
      grad.addColorStop(0,'rgb(137,131,104)');
      grad.addColorStop(.11,'rgb(91,77,63)');
      grad.addColorStop(.32,'rgb(34,23,11)');
      grad.addColorStop(.62,'rgb(8,5,2)');
      grad.addColorStop(1,'black');
      bctx.fillStyle=grad;
      bctx.fillRect(0,0,256,256);
    }
    const r=W*zoom*.074;
    g.drawImage(bulge,e-r,f-r,2*r,2*r);
    const unit=Math.max(.75,Math.sqrt(W/1680))*Math.pow(zoom,.24);
    const base=g.globalAlpha;
    let small=false;
    g.fillStyle='#96b7ce';
    for(let i=0;i<particles.length;i++) {
      const p=particles[i],x=a*p[0]+c*p[1]+e+u*p[2],y=b*p[0]+d*p[1]+f+v*p[2];
      if(x< -20||x>W+20||y< -20||y>H+20) continue;
      const l=p[3]*unit;
      if(p[4]){
        g.globalAlpha=base*(.87+.13*Math.sin(.68*t+p[5]));
        g.drawImage(p[4],x-l/2,y-l/2,l,l);
      } else {
        if(!small){g.globalAlpha=base*.62;small=true;}
        g.fillRect(x,y,l,l);
      }
    }
    g.restore();
  }
  paintGalaxy.project=function(x,y,z,W,H,t=0,o={}) {
    const [a,b,c,d,e,f,u,v]=camera(W,H,t,o);
    return [a*x+c*y+e+u*z,b*x+d*y+f+v*z];
  };
  return paintGalaxy;
}
