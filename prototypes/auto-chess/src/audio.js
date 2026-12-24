// All of Orbit's sound, made in the browser: no files to download. Effects are
// short synth voices; the score is a slow drone that tightens during a fight.
// makeSound() also runs on an OfflineAudioContext, which is how tests check it.

const LOUD = 2.1; // voices are written quiet; this brings them up to a phone speaker
const GAP = { cannon: 0.07, flak: 0.09, laser: 0.08, hit: 0.05, hitHeavy: 0.08, crack: 0.06, missile: 0.1, boomSmall: 0.06, tap: 0.03 };

export function makeSound(ctx, { sfx = 0.8, music = 0.55 } = {}) {
  const now = () => ctx.currentTime;
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -16; out.ratio.value = 5; out.attack.value = 0.004; out.release.value = 0.22;
  const top = ctx.createGain(); top.gain.value = 0.82; out.connect(top);
  // Last in line, a soft ceiling: the biggest blasts lean on it instead of crackling.
  const ceil = ctx.createWaveShaper(), curve = new Float32Array(1025);
  for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, m = Math.abs(x); curve[i] = Math.sign(x) * (m < 0.6 ? m : 0.6 + 0.34 * Math.tanh((m - 0.6) / 0.34)); }
  ceil.curve = curve; top.connect(ceil); ceil.connect(ctx.destination);
  const sfxBus = ctx.createGain(); sfxBus.gain.value = sfx * LOUD; sfxBus.connect(out);
  const musBus = ctx.createGain(); musBus.gain.value = music; musBus.connect(out);

  // Two seconds of noise, shared by everything.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = noise.getChannelData(0); let s = 1234567; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } }
  // A long dark room, for the big blasts and the score.
  const room = ctx.createConvolver();
  { const n = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, n, ctx.sampleRate); let s = 99991;
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const k = i / n; lp += ((s / 1073741823.5 - 1) - lp) * (0.5 - 0.42 * k); d[i] = lp * Math.pow(1 - k, 2.6); } }
    room.buffer = ir; }
  const wet = ctx.createGain(); wet.gain.value = 0.5; room.connect(wet); wet.connect(out);

  const env = (g, t, a, peak, d, end = 0.0001) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); };

  // Where a sound sits: pan by screen side, and muffled when the moon is in the way.
  function place(o = {}, send = 0) {
    const g = ctx.createGain(); g.gain.value = (o.vol ?? 1) * (o.far ? 0.5 : 1);
    let head = g;
    if (o.far) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.connect(g); head = f; }
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, o.pan || 0)); g.connect(p); p.connect(sfxBus);
    if (send) { const s = ctx.createGain(); s.gain.value = send * sfxBus.gain.value * 0.6; g.connect(s); s.connect(room); }
    return head;
  }
  function tone(dst, type, f0, f1, t, dur, vol, { a = 0.003, curve = dur } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(12, f1), t + curve);
    env(g, t, a, vol, dur); o.connect(g); g.connect(dst); o.start(t); o.stop(t + a + dur + 0.05);
  }
  function hiss(dst, kind, f0, f1, q, t, dur, vol, { a = 0.002, rate = 1 } = {}) {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise; n.loop = true; n.playbackRate.value = rate; f.type = kind; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, a, vol, dur); n.connect(f); f.connect(g); g.connect(dst); n.start(t, (f0 * 0.0137) % 1.5); n.stop(t + a + dur + 0.05);
  }
  function bell(dst, f, t, dur, vol) { for (const [r, v] of [[1, 1], [2.01, 0.5], [2.76, 0.42], [5.4, 0.16]]) tone(dst, 'sine', f * r, f * r * 0.998, t, dur / Math.sqrt(r), vol * v, { a: 0.006 }); }

  const V = {
    cannon(o, t) { const d = place(o); for (let i = 0; i < 3; i++) { hiss(d, 'bandpass', 1900, 700, 1.2, t + i * 0.06, 0.07, 0.3); tone(d, 'triangle', 240, 80, t + i * 0.06, 0.07, 0.26); } },
    flak(o, t) { const d = place(o); for (let i = 0; i < 4; i++) { hiss(d, 'bandpass', 1300, 420, 1, t + i * 0.055, 0.06, 0.32); tone(d, 'triangle', 170, 60, t + i * 0.055, 0.06, 0.25); } },
    laser(o, t) { const d = place(o); for (let i = 0; i < 3; i++) { tone(d, 'sawtooth', 1250 - i * 120, 210, t + i * 0.07, 0.11, 0.085); tone(d, 'sine', 820, 140, t + i * 0.07, 0.13, 0.2); } },
    missile(o, t) { const d = place(o); for (let i = 0; i < 4; i++) hiss(d, 'bandpass', 480, 1700, 1.6, t + i * 0.08, 0.36, 0.13, { a: 0.05 }); tone(d, 'sine', 95, 45, t, 0.22, 0.32); },
    broadside(o, t) { const d = place(o, 0.35); for (let i = 0; i < 4; i++) { tone(d, 'sine', 135, 34, t + i * 0.055, 0.34, 0.42); hiss(d, 'lowpass', 1500, 130, 0.7, t + i * 0.055, 0.24, 0.36); } },
    charge(o, t) { const d = place(o, 0.3); tone(d, 'sawtooth', 48, 200, t, 0.62, 0.12, { a: 0.4, curve: 0.62 }); tone(d, 'sine', 190, 1150, t, 0.56, 0.12, { a: 0.45, curve: 0.6 }); hiss(d, 'bandpass', 250, 2800, 4, t, 0.6, 0.13, { a: 0.45 }); },
    beam(o, t) { const d = place(o, 0.5); tone(d, 'sawtooth', 74, 50, t, 0.75, 0.26); tone(d, 'sawtooth', 111.6, 74, t, 0.7, 0.16); tone(d, 'sine', 48, 26, t, 0.95, 0.55); hiss(d, 'bandpass', 2500, 380, 0.8, t, 0.7, 0.26); },
    rail(o, t) { const d = place(o, 0.25); hiss(d, 'highpass', 3600, 900, 0.7, t, 0.09, 0.32); tone(d, 'square', 1700, 85, t, 0.1, 0.11); tone(d, 'sine', 160, 40, t, 0.28, 0.42); },
    hit(o, t) { const d = place(o); hiss(d, 'bandpass', 1500, 420, 1.4, t, 0.07, 0.24); tone(d, 'triangle', 330, 110, t, 0.06, 0.15); },
    hitHeavy(o, t) { const d = place(o, 0.12); hiss(d, 'lowpass', 2300, 220, 0.8, t, 0.22, 0.38); tone(d, 'sine', 135, 42, t, 0.24, 0.42); },
    crack(o, t) { const d = place(o, 0.15); hiss(d, 'lowpass', 2700, 260, 1, t, 0.15, 0.4); tone(d, 'sine', 185, 52, t, 0.16, 0.36); },
    boomSmall(o, t) { const d = place(o, 0.2); hiss(d, 'lowpass', 2400, 110, 0.8, t, 0.4, 0.46); tone(d, 'sine', 125, 32, t, 0.38, 0.52); },
    boom(o, t) { const d = place(o, 0.4); hiss(d, 'lowpass', 2100, 70, 0.8, t, 0.75, 0.55); tone(d, 'sine', 98, 24, t, 0.75, 0.68); hiss(d, 'bandpass', 700, 150, 1, t + 0.18, 0.55, 0.2); },
    boomBig(o, t) { const d = place(o, 0.75); hiss(d, 'lowpass', 1800, 48, 0.8, t, 1.35, 0.68); tone(d, 'sine', 78, 19, t, 1.4, 0.82); tone(d, 'triangle', 52, 23, t, 1.0, 0.3); hiss(d, 'bandpass', 480, 110, 0.9, t + 0.2, 1.1, 0.25); },
    boomTitan(o, t) { const d = place(o, 1); hiss(d, 'lowpass', 1500, 32, 0.8, t, 2.4, 0.75); tone(d, 'sine', 66, 16, t, 2.4, 0.9); bell(d, 58, t + 0.05, 3.2, 0.24); hiss(d, 'bandpass', 380, 75, 0.8, t + 0.3, 2.0, 0.3); },
    shield(o, t) { const d = place(o); tone(d, 'sine', 640, 910, t, 0.2, 0.13); tone(d, 'sine', 967, 1370, t, 0.16, 0.06); },
    gate(o, t) { const d = place(o, 0.6); tone(d, 'sine', 76, 290, t, 0.4, 0.3, { a: 0.24, curve: 0.38 }); hiss(d, 'bandpass', 270, 2100, 3, t, 0.4, 0.17, { a: 0.24 }); tone(d, 'sine', 230, 42, t + 0.38, 0.6, 0.42); bell(d, 370, t + 0.4, 0.9, 0.05); },
    scan(o, t) { const d = place(o, 0.8); for (let i = 0; i < 3; i++) tone(d, 'sine', 1175, 1165, t + i * 0.32, 0.36, 0.17 / (i + 1), { a: 0.008 }); },
    tap(o, t) { const d = place(o); hiss(d, 'bandpass', 2500, 1700, 3, t, 0.022, 0.16); tone(d, 'triangle', 520, 380, t, 0.025, 0.08); },
    buy(o, t) { const d = place(o); hiss(d, 'bandpass', 1200, 750, 2, t, 0.045, 0.24); tone(d, 'triangle', 392, 390, t, 0.1, 0.12); tone(d, 'triangle', 587, 585, t + 0.07, 0.17, 0.12); },
    fit(o, t) { const d = place(o, 0.1); for (const k of [0, 0.075, 0.14]) { hiss(d, 'bandpass', 3000, 1300, 5, t + k, 0.04, 0.24); tone(d, 'square', 150, 88, t + k, 0.035, 0.07); } bell(d, 659, t + 0.17, 0.45, 0.045); },
    deny(o, t) { const d = place(o); tone(d, 'square', 125, 118, t, 0.09, 0.13); tone(d, 'square', 105, 99, t + 0.11, 0.12, 0.13); },
    alarm(o, t) { const d = place(o, 0.5); for (let i = 0; i < 2; i++) { tone(d, 'sawtooth', 146, 138, t + i * 0.44, 0.34, 0.1, { a: 0.05 }); tone(d, 'sawtooth', 155, 147, t + i * 0.44, 0.34, 0.085, { a: 0.05 }); } tone(d, 'sine', 58, 39, t, 1.1, 0.5); },
    lost(o, t) { const d = place(o, 0.4); tone(d, 'triangle', 330, 233, t, 0.42, 0.15, { a: 0.02 }); tone(d, 'sine', 165, 110, t, 0.5, 0.18, { a: 0.02 }); },
    win(o, t) { const d = place(o, 0.8); [[196, 0], [293.7, 0.13], [392, 0.26], [587.3, 0.45]].forEach(([f, k]) => { tone(d, 'triangle', f, f, t + k, 1.3, 0.13, { a: 0.02 }); bell(d, f, t + k, 1.1, 0.045); }); },
    lose(o, t) { const d = place(o, 1); [[220, 0], [207.7, 0.32], [155.6, 0.68]].forEach(([f, k]) => { tone(d, 'triangle', f, f * 0.985, t + k, 1.6, 0.16, { a: 0.03 }); tone(d, 'sine', f / 2, f / 2.04, t + k, 1.8, 0.2, { a: 0.03 }); }); },
    toll(o, t) { const d = place(o, 1); bell(d, 73.4, t, 4.2, 0.4); tone(d, 'sine', 36.7, 35, t, 3.2, 0.42, { a: 0.01 }); },
  };

  const last = {};
  function play(name, o = {}) {
    const v = V[name]; if (!v || ctx.state === 'suspended') return;
    const t = now() + 0.005;
    if (t - (last[name] ?? -9) < (GAP[name] ?? 0.04)) return;
    last[name] = t; v(o, t);
  }

  // ---- score ----
  // Everything sits in D Phrygian: the flat second is where the unease lives.
  const drone = ctx.createGain(), low = ctx.createBiquadFilter(); drone.gain.value = 0.0001; low.type = 'lowpass'; low.frequency.value = 240; low.Q.value = 2.5;
  low.connect(drone); drone.connect(musBus); { const s = ctx.createGain(); s.gain.value = 0.3; drone.connect(s); s.connect(room); }
  const tense = ctx.createGain(); tense.gain.value = 0; tense.connect(low);
  let started = false, mood = 'title', heat = 0, dread = 0, nextBeat = 0, beat = 0, nextNote = 0, seed = 5;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function start() {
    if (started) return; started = true;
    const t = now();
    const osc = (f, type, vol, dst) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = vol; o.connect(g); g.connect(dst); o.start(t); return o; };
    osc(36.71, 'sawtooth', 0.32, low); osc(36.86, 'sawtooth', 0.32, low); osc(73.42, 'triangle', 0.24, low); osc(55.1, 'sine', 0.26, low);
    osc(77.78, 'sawtooth', 0.16, tense); osc(78.1, 'sawtooth', 0.16, tense);
    // A phone speaker loses everything under 200 Hz, so the unease also has to live higher up.
    const air = ctx.createGain(); air.gain.value = 0.5; air.connect(drone);
    for (const [f, v, w] of [[146.8, 0.10, 0.071], [220, 0.085, 0.053], [293.2, 0.05, 0.037], [294.4, 0.05, 0.043]]) {
      const g = ctx.createGain(), m = ctx.createOscillator(), mg = ctx.createGain(); g.gain.value = v; m.frequency.value = w; mg.gain.value = v * 0.8; m.connect(mg); mg.connect(g.gain); m.start(t); g.connect(air); osc(f, 'triangle', 1, g);
    }
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.045; lg.gain.value = 85; lfo.connect(lg); lg.connect(low.frequency); lfo.start(t);
    drone.gain.setValueAtTime(0.0001, t); drone.gain.linearRampToValueAtTime(0.42, t + 5);
    nextBeat = t + 0.5; nextNote = t + 2.5;
  }
  const SCALE = [146.8, 155.6, 174.6, 196, 220, 233.1, 261.6, 293.7];
  // Call often (each frame is fine): books the next half second of the score.
  function tick() {
    if (!started) return;
    const t = now(), fight = mood === 'fight' || mood === 'boss';
    if (nextBeat < t - 1) nextBeat = t + 0.05; // back from the background
    if (nextNote < t - 1) nextNote = t + 1;
    while (nextBeat < t + 0.4) {
      const step = mood === 'boss' ? 0.4 : 0.46;
      if (fight) {
        const at = nextBeat, k = 0.5 + 0.5 * heat;
        if (beat % 4 === 0 || (heat > 0.35 && beat % 8 === 6)) { tone(musBus, 'sine', 84, 35, at, 0.36, 0.55 * k); hiss(musBus, 'lowpass', 460, 90, 0.7, at, 0.09, 0.15 * k); }
        if (heat > 0.2 && beat % 2 === 0) hiss(musBus, 'highpass', 5200, 4000, 0.8, at, 0.035, 0.05 * heat);
        const line = mood === 'boss' ? [0, 0, 1, 0, 0, 5, 1, 0] : [0, 0, 3, 0, 1, 0, 0, 4];
        const n = SCALE[line[beat % 8]] / 2;
        const g = ctx.createBiquadFilter(); g.type = 'lowpass'; g.frequency.value = 260 + 680 * heat; g.connect(musBus);
        tone(g, 'sawtooth', n, n, at, 0.2, 0.1 + 0.07 * heat, { a: 0.008 });
        if (mood === 'boss' && beat % 16 === 0) bell(room, 73.4, at, 3.6, 0.26);
      }
      beat++; nextBeat += step;
    }
    if (nextNote < t + 0.4) {
      const f = SCALE[Math.floor(r() * SCALE.length)] * (r() < 0.3 ? 2 : 1), v = fight ? 0.03 : 0.085;
      bell(room, f, nextNote, 2.6, v); if (r() < 0.35) bell(room, f * (dread > 0.55 ? 1.0595 : 1.5), nextNote + 0.6, 2.4, v * 0.7);
      nextNote += (fight ? 4 : 3) + r() * (6 - 2.5 * dread);
    }
  }
  function setMood(m, d = 0) {
    mood = m; dread = d; const t = now(), fight = m === 'fight' || m === 'boss';
    tense.gain.cancelScheduledValues(t); tense.gain.setTargetAtTime(fight ? 0.85 : 0.65 * Math.max(0, d - 0.35), t, 1.4);
    low.Q.setTargetAtTime(fight ? 4 : 2.5, t, 1);
  }
  function setHeat(h) { heat += (h - heat) * 0.05; }
  return { ctx, play, start, tick, setMood, setHeat, names: Object.keys(V),
    setVolumes(s, m) { sfxBus.gain.setTargetAtTime(s * LOUD, now(), 0.05); musBus.gain.setTargetAtTime(m, now(), 0.15); },
    // For the offline check only: play a voice at an exact time.
    at(name, t, o = {}) { V[name](o, t); } };
}

// The page's sound: created on the first touch (phones insist), silent until then.
export const sound = {
  s: null, vol: { sfx: 0.8, music: 0.55 }, mood: ['title', 0],
  unlock() {
    if (!this.s) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { this.s = makeSound(new AC({ latencyHint: 'interactive' }), this.vol); } catch { return; }
      this.s.start(); this.s.setMood(...this.mood);
    }
    if (this.s.ctx.state !== 'running' && !document.hidden) this.s.ctx.resume().catch(() => {});
  },
  play(n, o) { if (this.s && this.vol.sfx > 0) this.s.play(n, o); },
  setMood(m, d) { this.mood = [m, d]; if (this.s) this.s.setMood(m, d); },
  heat(h) { if (this.s) this.s.setHeat(h); },
  tick() { if (this.s && this.vol.music > 0 && this.s.ctx.state === 'running') this.s.tick(); },
  volumes(sfx, music) { this.vol = { sfx, music }; if (this.s) this.s.setVolumes(sfx, music); },
  sleep() { if (this.s && this.s.ctx.state === 'running') this.s.ctx.suspend().catch(() => {}); },
};
