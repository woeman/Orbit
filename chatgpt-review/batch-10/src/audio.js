// Enceladus Feint · all audio is local. The context is created by the sound switch.
function makeAudio() {
  let ctx, input, master, enabled = false, closed = false, sleep;
  const voices = new Set(), cache = new Map(), last = new Map();
  const tau = 2 * Math.PI, {sin, cos, exp, min, max, round} = Math;
  const lengths = {pick:.21, move:.52, cloak:1.24, scan:1.81, found:1.2, miss:.86,
    engage:1.85, shot:.42, enemy:.59, death:1.91, repair:1.1, win:3.5, loss:3.7};

  // Two independent tape loops. Each partial and each swell completes an integer
  // number of cycles. The lower fifths and upper ninth drift together every 187 s.
  function drift(high) {
    const seconds = high ? 17 : 11, rate = 12000, n = rate * seconds;
    const buf = ctx.createBuffer(2, n, rate);
    const notes = high ? [174.61,329.63,440,523.25] : [73.42,110,146.83,220];
    const level = high ? [.012,.007,.005,.003] : [.025,.014,.017,.006];
    for (let side=0; side<2; side++) {
      const out = buf.getChannelData(side);
      notes.forEach((hz, j) => {
        const cycles = round(hz*seconds) + (j || high ? side*(j+2) : 0);
        const f = tau*cycles/n, w = tau*(1+j%3)/n, a = tau*(.27*j+.041*side),
              b = tau*(.37*j+.1*side+.14*high);
        const cf = 2*cos(f), cw = 2*cos(w);
        let p = sin(a-f), v = sin(a), q = sin(b-w), u = sin(b);
        for (let i=0; i<n; i++) {
          out[i] += level[j]*v*(.53+.47*u);
          const nv=cf*v-p, nu=cw*u-q;
          p=v; v=nv; q=u; u=nu;
        }
      });
      if (!high) {
        // Low ventilator hiss. A short taper keeps the noise seam inaudible.
        let lp = 0, bass = 0;
        for (let i=0; i<n; i++) {
          lp += .43*(Math.random()-.5-lp);
          bass += .085*(lp-bass);
          out[i] += (lp-bass)*.021*min(1,i/800,(n-i-1)/800);
        }
      }
    }
    return buf;
  }

  // Bake each cue once, with short envelopes and a pair of quiet tape returns.
  function cue(key) {
    const r=24000, n=round(lengths[key]*r), buf=ctx.createBuffer(1,n,r);
    const x=buf.getChannelData(0);
    function voice(start, duration, from, to, gain, attack=.004, fall=3.1, fm=0) {
      const k=round(start*r), count=round(duration*r);
      let phase=0, fast=0, slow=0;
      for (let j=0;j<count && j+k<n;j++) {
        const u=j/count, z=1-u, ramp=min(1,j/(r*attack));
        const env=ramp*(2-ramp)*exp(-fall*u)*(1-u*u);
        if (from===0) {
          fast+=to*(Math.random()*2-1-fast);
          slow+=to*.18*(fast-slow);
          x[j+k]+=gain*env*(fast-slow);
        } else {
          phase+=tau*(to+(from-to)*z*z*z)/r;
          x[j+k]+=gain*env*sin(phase+fm*z*z*sin(2.014*phase));
        }
      }
    }
    const ping=(t,f,g=.12,d=.4)=>voice(t,d,1.011*f,f,g,.007,3.6,.28);
    switch(key) {
      case 'pick':
        voice(0,.036,0,.7,.071); ping(.006,880,.082,.101); break;
      case 'move':
        voice(0,.14,200,92,.13); ping(.015,440,.085,.21); ping(.092,587.33,.11,.29); break;
      case 'cloak':
        voice(0,.93,0,.29,.125,.17,1.2);
        voice(.02,.98,587.33,73.42,.142,.05,1.3,.63);
        voice(.11,.81,880,146.83,.051,.035,1.8); break;
      case 'scan':
        voice(0,.65,0,.42,.081,.09); voice(.01,.8,145,73.42,.141,.035);
        voice(.09,1.33,1050,1174.66,.145,.008,4,.17);
        ping(.283,1174.66,.051,.95); ping(.49,587.33,.039,.96); break;
      case 'found':
        ping(0,587.33); ping(.1,880); ping(.21,1174.66,.125,.75); break;
      case 'miss':
        voice(0,.32,454,440,.093,.013); voice(.18,.52,312,293.66,.095,.02); break;
      case 'engage':
        voice(0,.31,0,.6,.24); voice(.015,.46,201,48,.25);
        voice(.04,1.37,55,146.83,.154,.25,1.65,1.24);
        [220,293.66,440].forEach((f,j)=>ping(.16+.122*j,f,.131,.99)); break;
      case 'shot':
        voice(0,.245,1290,238,.128,.002,3.2,.55); voice(0,.11,0,.71,.143); break;
      case 'enemy':
        voice(0,.39,146,415,.148,.024,3,1.98); voice(.056,.32,740,133,.08,.005,3,.5); break;
      case 'death':
        voice(0,.24,0,.78,.336); voice(0,1.03,152,39,.275,.006,4,.7);
        voice(.063,1.41,0,.13,.73,.02,3); voice(.1,1.46,82,34,.133,.044);
        for(let j=0;j<7;j++) voice(.15+j*j*.017,.11,0,.52,.089/(j+1)); break;
      case 'repair':
        [440,587.33,880].forEach((f,j)=>voice(.11*j,.71,f*.98,f,.082,.08,2.8,.3)); break;
      case 'win':
        [146.83,220,293.66,440,659.25,587.33].forEach((f,j)=>{
          voice(j*.147,2.41,f*1.002,f,.117,.029,2.7,.49);
          voice(j*.147,2.42,f*.998,f*.997,.056,.097,2.3);
        }); break;
      case 'loss':
        voice(0,2.73,146.83,73.42,.15,.084,1.3,.91);
        [440,349.23,293.66,220].forEach((f,j)=>voice(.336*j,2.3,f,f*.993,.11,.068,2.4)); break;
    }
    const d1=round(r*.162), d2=round(r*.247);
    for (let i=n-1;i>=0;i--) {
      x[i]=(x[i]+(i>=d1?.148*x[i-d1]:0)+(i>=d2?.078*x[i-d2]:0))*min(1,(n-i-1)/460);
    }
    return buf;
  }

  function emit(key,pan,loop) {
    if (!cache.has(key)) cache.set(key,loop ? drift(key==='upper') : cue(key));
    const s=ctx.createBufferSource();
    s.buffer=cache.get(key); s.loop=loop;
    const pos=loop || !ctx.createStereoPanner ? null : ctx.createStereoPanner();
    if (pos) {
      pos.pan.value=max(-1,min(1,Number(pan)||0));
      s.connect(pos); pos.connect(input);
    } else s.connect(input);
    s.onended=()=>{voices.delete(s); s.disconnect(); if(pos)pos.disconnect(); s.onended=null};
    s.start(); voices.add(s);
  }
  function play(name,pan=0) {
    if (!enabled || !Object.prototype.hasOwnProperty.call(lengths,name)) return;
    const t=ctx.currentTime;
    if (t-(last.get(name)??-1)<.048 || (voices.size>=18 && name!=='win' && name!=='loss')) return;
    last.set(name,t);
    emit(name,pan,false);
  }
  function enable(flag) {
    if (closed) return false;
    clearTimeout(sleep);
    if (!flag) {
      if (ctx) {
        enabled=false;
        master.gain.setTargetAtTime(0,ctx.currentTime,.004);
        for (const s of voices) s.stop(ctx.currentTime+.034);
        voices.clear(); last.clear();
        sleep=setTimeout(()=>{if (!enabled && ctx?.state==='running') ctx.suspend().catch(()=>{})},90);
      }
      return false;
    }
    try {
      if (!ctx) {
        const Audio=globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return false;
        ctx=new Audio();
        input=ctx.createDynamicsCompressor();
        input.threshold.value=-16; input.knee.value=9; input.ratio.value=5;
        input.attack.value=.005; input.release.value=.215;
        master=ctx.createGain(); master.gain.value=0;
        input.connect(master); master.connect(ctx.destination);
      }
      if (ctx.state!=='running') ctx.resume().catch(()=>{});
      if (!enabled) {
        emit('lower',0,true); emit('upper',0,true);
        master.gain.setTargetAtTime(.79,ctx.currentTime,.028);
        enabled=true;
      }
      return true;
    } catch (_) { close(); return false }
  }
  function close() {
    if (closed) return;
    closed=true; enabled=false; clearTimeout(sleep);
    cache.clear(); voices.clear(); last.clear();
    const old=ctx; ctx=null;
    if (old) {
      if (master) master.gain.setTargetAtTime(0,old.currentTime,.005);
      setTimeout(()=>{ if (old.state!=='closed') old.close().catch(()=>{}) },50);
    }
    master=input=null;
  }
  return {enable,play,close};
}
