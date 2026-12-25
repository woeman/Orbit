// The sounds of the opening shots, added to the list in audio.js. All in D
// Phrygian, like the score that keeps playing underneath them.
//
// While a film is on, its voices go through gates of their own and a room of
// their own, so that filmEnd can take everything away at once, echoes included.
export function introVoices({ ctx, place, tone, hiss, bell, room, noise, sfxBus }) {
  let film = null; // { t0, len, room, wet, gates, runs }
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filter = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const chain = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[0]; };
  // A value that follows f(0..1) over len seconds. It stops early, so that what
  // is booked at the end does not overlap it: on a busy phone the clock may have
  // moved on by the time this runs, and the whole curve then starts late.
  function ride(param, t, len, f) {
    const n = Math.max(12, Math.ceil(len * 30)), c = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) c[i] = f(i / n);
    param.setValueCurveAtTime(c, t, len - Math.min(0.15, len * 0.03));
  }
  // A hump: up over the first `at` of its length, down over the rest, zero at both ends.
  const hump = (vol, at, sharp = 2) => x => vol * (x < at ? Math.pow(x / at, sharp) : Math.pow(0.5 + 0.5 * Math.cos(Math.PI * (x - at) / (1 - at)), 1.4));
  const slide = (a, b) => x => a * Math.pow(b / a, x);
  // Warmth: rounds a wave over and adds the overtones a phone can play.
  const warm = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = i / 256 - 1; warm[i] = (Math.tanh(2.6 * x + 0.35) - Math.tanh(0.35)) / 1.25; }
  const drive = () => { const w = ctx.createWaveShaper(); w.curve = warm; return w; };

  // One second of ice: hundreds of tiny struck splinters in the key, scattered
  // left and right. It loops, and stands in for stars and static as well.
  const ice = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.1), ctx.sampleRate);
  {
    let s = 60013; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const L = ice.getChannelData(0), R = ice.getChannelData(1), n = L.length, notes = [293.7, 311.1, 349.2, 392, 440, 466.2, 523.3];
    for (let k = 0; k < 420; k++) {
      const f = notes[Math.floor(r() * 7)] * Math.pow(2, Math.floor(Math.pow(r(), 1.25) * 4)) * (1 + (r() - 0.5) * 0.03);
      const w = 2 * Math.PI * f / ctx.sampleRate, c = 2 * Math.cos(w), life = Math.floor(ctx.sampleRate * (0.006 + 0.03 * r() * r())), fall = Math.exp(-5 / life);
      const v = 0.3 * (0.25 + r() * r()) * Math.pow(400 / f, 0.25), p = r(), at = Math.floor(r() * n);
      let y1 = 0, y0 = Math.sin(w), a = v;
      for (let i = 0; i < life * 1.4; i++) { const j = (at + i) % n, x = y1 * a; L[j] += x * (1 - p); R[j] += x * p; a *= fall; const y2 = c * y0 - y1; y1 = y0; y0 = y2; }
    }
  }

  const keep = n => { if (film) film.runs.push(n); return n; };
  function osc(type, f, t, len) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(t); o.stop(t + len); return keep(o); }
  function loop(buffer, t, len, from = 0, rate = 1) { const n = ctx.createBufferSource(); n.buffer = buffer; n.loop = true; n.playbackRate.value = rate; n.start(t, from); n.stop(t + len); return keep(n); }
  // place(), but inside a film it can be cut.
  function spot(o, send = 0) {
    if (!film) return place(o, send);
    const g = gain(1); g.connect(place(o)); film.gates.push(g);
    if (send) chain(g, gain(send * (o.vol ?? 1)), film.room);
    return g;
  }
  // Fades what the film still has sounding, then lets its room go.
  function cut(t, tau) {
    const f = film; if (!f) return; film = null;
    for (const g of [...f.gates, f.wet]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, tau); }
    for (const n of f.runs) n.stop(t + tau * 9);
    const last = ctx.createConstantSource(); last.onended = () => { f.wet.disconnect(); f.room.disconnect(); }; last.offset.value = 0; last.start(t); last.stop(t + tau * 9);
  }
  // A short breath drawn in: grows like a sound played backwards.
  function inhale(d, t, len, vol, f0, f1) {
    const g = gain(0), b = filter('bandpass', f0, 1.3), o = ctx.createOscillator(), n = ctx.createBufferSource();
    ride(g.gain, t, len, x => vol * x * x * x * Math.min(1, (1 - x) * 12)); ride(b.frequency, t, len, slide(f0, f1)); ride(o.frequency, t, len, slide(f0 * 0.75, f1 * 0.6));
    n.buffer = noise; n.loop = true; o.type = 'triangle';
    chain(n, b, g); chain(o, gain(0.45), g); g.connect(d);
    n.start(t, 0.3); o.start(t); n.stop(t + len); o.stop(t + len);
  }
  // Metal under strain: detuned saws falling together through a closing filter, shaken by `rough` Hz.
  function tear(d, t, len, vol, notes, drop, top, rough) {
    const g = gain(0), lp = filter('lowpass', top, 1.2), sh = gain(0.62), m = ctx.createOscillator();
    ride(g.gain, t, len, x => vol * Math.min(1, x * 40) * Math.pow(1 - x, 1.7)); ride(lp.frequency, t, len, slide(top, 240));
    m.type = 'sawtooth'; ride(m.frequency, t, len, slide(rough, rough * 0.35)); chain(m, filter('lowpass', 420, 0.5), gain(0.38), sh.gain); m.start(t); m.stop(t + len);
    for (const f of notes) { const o = ctx.createOscillator(); o.type = 'sawtooth'; ride(o.frequency, t, len, x => f * Math.pow(drop, Math.sqrt(x))); chain(o, gain(0.6 / notes.length), lp); o.start(t); o.stop(t + len); }
    chain(lp, drive(), sh, g, d);
  }

  return {
    // The galaxy: a choir with no mouths, open fifths and wind, calm at first,
    // then falling faster and faster towards one star. Loudest exactly at P.
    filmStart(o, t) {
      cut(t, 0.03);
      const P = o.full ? 9 : 3.4, calm = o.full ? 2 / 9 : 0.16, end = P + 1.7;
      const echo = ctx.createConvolver(), wet = gain(0.3); echo.buffer = room.buffer; chain(echo, wet, sfxBus);
      film = { t0: t, len: o.len || 6, room: echo, wet, gates: [], runs: [] };
      const fall = gain(0.19); fall.connect(spot(o, 0.7)); fall.gain.setTargetAtTime(0, t + P, 0.24);
      // k: 0 while calm, then climbing ever more steeply to 1.
      const k = x => { const y = Math.max(0, (x - calm) / (1 - calm)); return 0.2 * y * y + 0.8 * Math.pow(y, 4); };
      const up = (param, f) => ride(param, t, P, f), swell = x => Math.min(1, x * P / 1.4);
      // As it passes, everything sinks in pitch together.
      const bend = ctx.createConstantSource(); bend.offset.value = 0; bend.offset.setTargetAtTime(-1500, t + P, 0.5); bend.start(t); bend.stop(t + end); keep(bend);
      const sing = (type, f, dst) => { const n = osc(type, f, t, end); bend.connect(n.detune); n.connect(dst); return n; };
      // The choir: two moving vowels over D and A.
      const choir = gain(0), v1 = filter('bandpass', 430, 3.2), v2 = filter('bandpass', 880, 4), body = filter('lowpass', 420, 0.6);
      up(choir.gain, x => swell(x) * (0.1 + 0.75 * k(x))); up(v1.frequency, x => 400 + 40 * Math.sin(x * 7) + 380 * k(x)); up(v2.frequency, x => 820 + 90 * Math.sin(x * 5 + 1) + 1300 * k(x)); up(body.frequency, x => 380 + 700 * k(x));
      for (const v of [v1, v2, body]) { v.connect(choir); v.frequency.setTargetAtTime(240, t + P, 0.4); } choir.connect(fall);
      for (const [f, v] of [[146.8, 0.26], [147.5, 0.07], [220, 0.23], [221.1, 0.07], [293.7, 0.13], [440.9, 0.08]]) { const g = gain(v); chain(g, v1); g.connect(v2); chain(g, gain(0.5), body); sing('sawtooth', f, g); }
      // Breath: air tuned to the same fifth.
      const air = gain(0); up(air.gain, x => swell(x) * (0.3 + 0.7 * k(x))); air.connect(fall);
      for (const [f, at] of [[440, 0.1], [587.3, 0.7], [880, 1.2]]) chain(loop(noise, t, end, at), filter('bandpass', f, 16), air);
      // The deep swell, with overtones a phone can play.
      const low = gain(0), lp = filter('lowpass', 300, 0.8); up(low.gain, x => swell(x) * (0.05 + 0.012 * Math.sin(x * 9) + 0.36 * k(x))); up(lp.frequency, x => 260 + 600 * k(x)); chain(lp, drive(), low, fall);
      for (const [f, v] of [[36.7, 0.34], [73.4, 0.5], [73.8, 0.12]]) { const g = gain(v); g.connect(lp); sing('sawtooth', f, g); }
      // Dread: the flat second comes in under the fifth, and two voices climb. All of it beats faster and faster.
      const dread = gain(0), pulse = gain(0.7), beat = osc('sine', 1, t, end), dl = filter('lowpass', 700, 1); up(beat.frequency, x => 1 + 11 * k(x)); chain(beat, gain(0.3), pulse.gain);
      up(dread.gain, x => 1.3 * Math.pow(k(x), 1.15)); up(dl.frequency, x => 500 + 1700 * k(x)); chain(dl, pulse, dread, fall);
      for (const [f, v] of [[155.6, 0.16], [311.1, 0.13], [466.2, 0.09]]) { const g = gain(v); g.connect(dl); sing('sawtooth', f, g); }
      for (const f of [110, 110.9]) { const g = gain(0.17); g.connect(dl); up(sing('sawtooth', f, g).frequency, x => f * Math.pow(2, 2 * k(x))); }
      // The wind of stars: two streams of air and one of splinters, rushing past either side.
      for (const [side, f, at] of [[-1, 300, 0.2], [1, 370, 1.1]]) {
        const b = filter('bandpass', f, 0.9), g = gain(0), p = ctx.createStereoPanner(); up(b.frequency, x => f * Math.pow(5, k(x))); up(g.gain, x => 0.05 * swell(x) + 1.7 * k(x)); up(p.pan, x => side * (0.75 - 0.5 * Math.abs(Math.sin(x * 4 + 26 * k(x)))));
        b.frequency.setTargetAtTime(260, t + P, 0.3); chain(loop(noise, t, end, at), b, g, p, fall);
      }
      const stars = loop(ice, t, end, 0.2), sg = gain(0), sf = filter('bandpass', 700, 0.6); up(stars.playbackRate, x => 0.45 + 1.1 * k(x)); up(sg.gain, x => 0.12 * swell(x) + 3.4 * k(x)); up(sf.frequency, x => 700 + 1300 * k(x)); chain(stars, sf, sg, fall);
    },
    // The film is over. If the player cut it short, all of it goes at once;
    // if it ran its course, the last echo is let out gently.
    filmEnd(o, t) { if (film) cut(t, t - film.t0 < film.len - 0.05 ? 0.034 : 0.4); },
    // Past the rings: a rush of ice from one side to the other.
    ringPass(o, t) {
      const d = spot(o, 0.3), p = ctx.createStereoPanner(), L = 1.6; ride(p.pan, t, L, x => -0.95 + 1.9 * x * x * (3 - 2 * x)); p.connect(d);
      const g = gain(0), f = filter('bandpass', 700, 0.5), n = loop(ice, t, L, 0, 0.8); ride(g.gain, t, L, hump(0.62, 0.45)); ride(f.frequency, t, L, x => 600 + 1500 * Math.sin(Math.PI * x)); ride(n.playbackRate, t, L, x => 1.15 - 0.5 * x); chain(n, f, g, p);
      const n2 = loop(ice, t, L, 0.5, 0.42), g2 = gain(0); ride(g2.gain, t, L, hump(0.5, 0.5)); chain(n2, g2, p);
      const w = loop(noise, t, L, 0.4), b = filter('bandpass', 400, 1), wg = gain(0); ride(wg.gain, t, L, hump(0.24, 0.48)); ride(b.frequency, t, L, x => 320 + 520 * Math.sin(Math.PI * x)); chain(w, b, wg, p);
    },
    // Very far off, something very large comes open.
    gateFar(o, t) {
      const d = spot(o, 1), L = 1.8, g = gain(0), lp = filter('lowpass', 220, 2.2); ride(g.gain, t, L, hump(0.11, 0.5, 1.6)); ride(lp.frequency, t, L, x => 230 + 760 * Math.pow(Math.sin(Math.PI * Math.pow(x, 0.8)), 2)); chain(lp, drive(), g, d);
      for (const [f, to, v] of [[73.4, 77.8, 0.3], [110, 116.5, 0.2], [146.8, 155.6, 0.24], [147.9, 155.6, 0.2], [233.1, 220, 0.16]]) { const n = osc('sawtooth', f, t, L); ride(n.frequency, t, L, slide(f, to)); chain(n, gain(v), lp); }
      const w = loop(noise, t, L, 0.9), b = filter('bandpass', 260, 2.5), wg = gain(0); ride(wg.gain, t, L, hump(0.3, 0.55)); ride(b.frequency, t, L, x => 240 + 380 * Math.sin(Math.PI * x)); chain(w, b, wg, d);
      const s = osc('sine', 55, t, L), sg = gain(0); ride(s.frequency, t, L, slide(62, 34)); ride(sg.gain, t, L, hump(0.12, 0.45)); chain(s, sg, d);
      bell(d, 311.1, t + 0.75, 0.9, 0.035);
    },
    // One scout going by: iron, turning fast, sinking in pitch as it passes.
    scoutPass(o, t) {
      const d = spot({ ...o, pan: 0, foe: true }, 0.18), L = 0.7, p = ctx.createStereoPanner(), at = o.pan || 0; ride(p.pan, t, L, x => Math.max(-1, Math.min(1, at - 0.55 + 1.1 * x))); p.connect(d);
      // Pitch by where it is: steady, a quick fall as it goes by, steady again.
      const pass = x => 1.22 - 0.5 / (1 + Math.exp(-(x - 0.42) * 15)), g = gain(0), ring = gain(0.5), f = filter('bandpass', 700, 0.8); ride(g.gain, t, L, hump(0.05, 0.4, 2.4)); ride(f.frequency, t, L, x => 760 * pass(x));
      for (const [hz, type, v] of [[293.7, 'sawtooth', 0.5], [311.1, 'square', 0.3], [811, 'square', 0.13]]) { const n = osc(type, hz, t, L); ride(n.frequency, t, L, x => hz * pass(x)); chain(n, gain(v), f); }
      const m = osc('sine', 187, t, L); ride(m.frequency, t, L, x => 187 * pass(x)); chain(m, gain(0.5), ring.gain); chain(f, ring, g, p);
      const w = loop(noise, t, L, 1.3), b = filter('bandpass', 900, 2), wg = gain(0); ride(wg.gain, t, L, hump(0.06, 0.42)); ride(b.frequency, t, L, x => 1050 * pass(x)); chain(w, b, wg, p);
    },
    // The scanning fan: a narrow buzz in grains, sliding over and back.
    sweep(o, t) {
      const d = spot({ ...o, foe: true }, 0.22), L = 1.4, p = ctx.createStereoPanner(); ride(p.pan, t, L, x => -0.6 + 1.2 * x); p.connect(d);
      const g = gain(0), chop = gain(0.5), f = filter('bandpass', 480, 7), f2 = filter('bandpass', 960, 9), at = x => 430 + 640 * Math.pow(Math.sin(Math.PI * Math.pow(x, 0.85)), 1.5); ride(g.gain, t, L, x => 0.36 * Math.min(1, x * 7, (1 - x) * 5)); ride(f.frequency, t, L, at); ride(f2.frequency, t, L, x => at(x) * 1.9);
      const m = osc('square', 23, t, L); ride(m.frequency, t, L, x => 21 + 17 * x); chain(m, filter('lowpass', 260, 0.5), gain(0.46), chop.gain);
      const mix = gain(1); for (const [hz, v] of [[110, 0.5], [116.5, 0.42]]) chain(osc('sawtooth', hz, t, L), gain(v), mix); chain(loop(ice, t, L, 0.1, 0.7), gain(0.8), mix); chain(loop(noise, t, L, 0.6), gain(0.16), mix);
      mix.connect(f); chain(mix, f2, gain(0.4), chop); chain(f, chop, g, p);
    },
    // It has you. Two wrong intervals, D with E flat and E flat with A, then nothing at all.
    found(o, t) {
      const cutAt = t + 0.46;
      if (film) { for (const g of film.gates) g.gain.setTargetAtTime(0, cutAt, 0.02); const w = film.wet.gain; w.setTargetAtTime(0, cutAt, 0.02); w.setTargetAtTime(0.3, cutAt + 0.75, 0.05); }
      const d = spot(o), all = gain(1), lp = filter('lowpass', 1500, 1); all.gain.setTargetAtTime(0, cutAt, 0.007); chain(lp, drive(), gain(0.3), all, d);
      for (const [k, len, notes] of [[0, 0.15, [146.8, 293.7, 311.1]], [0.19, 0.4, [155.6, 311.1, 440, 443]]]) {
        for (const f of notes) tone(lp, 'sawtooth', f, f * 0.995, t + k, len * 2.2, 0.4, { a: 0.005 });
        tone(all, 'sine', 110, 46, t + k, 0.2, 0.34); hiss(all, 'bandpass', 1300, 420, 1, t + k, 0.07, 0.24);
      }
    },
    // Its call home: one note beating against itself, then the same, further away.
    signal(o, t) {
      const d = spot({ ...o, foe: true }, 1.3);
      for (const [k, L, v] of [[0, 0.85, 0.017], [0.8, 0.6, 0.008]]) {
        const g = gain(0); ride(g.gain, t + k, L, x => v * Math.min(1, x * 9) * Math.pow(1 - x, 0.8)); const w = filter('lowpass', 1700, 0.8); chain(w, drive(), g, d);
        for (const [f, a] of [[146.8, 0.2], [293.7, 0.3], [300.2, 0.3], [440, 0.16], [449.5, 0.16]]) { const n = osc('sawtooth', f, t + k, L); ride(n.frequency, t + k, L, x => f * (1 - 0.055 * Math.exp(-x * 16))); chain(n, gain(a), w); }
      }
    },
    // One hull goes dark: a breath in, and a small tock where it was.
    fold(o, t) { const d = place(o); inhale(d, t, 0.26, 0.24, 340, 1100); tone(d, 'triangle', 466, 220, t + 0.255, 0.035, 0.13); hiss(d, 'bandpass', 900, 500, 2, t + 0.255, 0.02, 0.12); },
    // The fleet coming back, one voice a hull, each heavier than the last.
    jumpCorvette(o, t) { const d = place(o, 0.1); hiss(d, 'bandpass', 2300, 520, 0.8, t, 0.15, 0.8); tone(d, 'sawtooth', 1250, 233, t, 0.22, 0.2); tone(d, 'triangle', 587, 196, t, 0.34, 0.6); },
    jumpDestroyer(o, t) { const d = place(o, 0.16); hiss(d, 'lowpass', 2400, 260, 0.8, t, 0.34, 0.3); tone(d, 'sawtooth', 880, 147, t, 0.34, 0.11); tone(d, 'triangle', 440, 110, t, 0.42, 0.27); tone(d, 'sine', 165, 55, t, 0.36, 0.09); },
    jumpCruiser(o, t) { const d = place({ ...o, vol: (o.vol ?? 1) * 0.82 }, 0.28); hiss(d, 'lowpass', 2200, 170, 0.8, t, 0.46, 0.27); tear(d, t, 0.65, 0.25, [440, 466.2], 0.3, 1900, 46); tone(d, 'triangle', 330, 73, t, 0.5, 0.26); tone(d, 'sine', 130, 40, t, 0.52, 0.24); },
    jumpBattleship(o, t) { const d = place({ ...o, vol: (o.vol ?? 1) * 0.76 }, 0.7); hiss(d, 'lowpass', 2000, 100, 0.8, t, 0.75, 0.42); tear(d, t, 1.05, 0.56, [293.7, 311.1, 220], 0.33, 1700, 38); tone(d, 'triangle', 262, 55, t, 0.7, 0.38); tone(d, 'sine', 98, 26, t, 0.85, 0.46); hiss(d, 'bandpass', 620, 170, 0.9, t + 0.14, 0.7, 0.26); },
    // Space draws in, then the whole weight of it lands, and the hull groans like a bell.
    jumpTitan(o, t) {
      const d = place({ ...o, vol: (o.vol ?? 1) * 0.85 }, 1), b = t + 0.35; inhale(d, t, 0.35, 0.8, 190, 980); tone(d, 'sine', 36, 110, t, 0.03, 0.3, { a: 0.3, curve: 0.33 });
      hiss(d, 'lowpass', 1700, 45, 0.8, b, 2.0, 0.58); tone(d, 'sine', 73.4, 18, b, 2.2, 0.64); tear(d, b, 1.9, 0.56, [220, 233.1, 146.8], 0.42, 1500, 30); hiss(d, 'bandpass', 420, 150, 0.8, b + 0.2, 1.7, 0.36);
      for (const [f, to, v] of [[146.8, 138.6, 0.2], [155.6, 146.8, 0.14], [295, 277, 0.13], [405, 385, 0.1], [793, 760, 0.03]]) tone(d, 'sine', f, to, b, 2.1 * Math.sqrt(146.8 / f) + 0.2, v, { a: 0.02, curve: 2.2 });
    },
  };
}
