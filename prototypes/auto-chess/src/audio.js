// All of Orbit's sound, made in the browser: no files to download. Effects are
// short synth voices; the score is a slow drone that tightens during a fight.
// makeSound() also runs on an OfflineAudioContext, which is how tests check it.
import { bossMusic } from './boss-music.js';
import { moonScore } from './voice/score.js';
import { voiceChain } from './voice/fx.js';
import { introVoices } from './intro/sound.js';

const LOUD = 2.1; // voices are written quiet; this brings them up to a phone speaker
const GAP = { cannon: 0.07, flak: 0.09, laser: 0.08, hit: 0.05, hitHeavy: 0.08, crack: 0.06, missile: 0.1, boomSmall: 0.06, tap: 0.03, fold: 0.012, jumpCorvette: 0.02, jumpDestroyer: 0.02 };

export function makeSound(ctx, { sfx = 0.8, music = 0.55, voice = 0.9 } = {}) {
  const now = () => ctx.currentTime;
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -16; out.ratio.value = 5; out.attack.value = 0.004; out.release.value = 0.22;
  const top = ctx.createGain(); top.gain.value = 0.82; out.connect(top);
  // Last in line, a soft ceiling: the biggest blasts lean on it instead of crackling.
  const ceil = ctx.createWaveShaper(), curve = new Float32Array(1025);
  for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, m = Math.abs(x); curve[i] = Math.sign(x) * (m < 0.6 ? m : 0.6 + 0.34 * Math.tanh((m - 0.6) / 0.34)); }
  ceil.curve = curve; top.connect(ceil); ceil.connect(ctx.destination);
  // Everything meets here first. A phone speaker plays almost nothing under
  // 220 Hz, so the deep end is held back a little and its overtones, which a
  // phone can play, are added. The ear fills the missing bass back in.
  const pre = ctx.createGain(), floor = ctx.createBiquadFilter(), shelf = ctx.createBiquadFilter(), harsh = ctx.createBiquadFilter();
  floor.type = 'highpass'; floor.frequency.value = 32;
  shelf.type = 'lowshelf'; shelf.frequency.value = 130; shelf.gain.value = -7;
  harsh.type = 'peaking'; harsh.frequency.value = 4600; harsh.Q.value = 0.9; harsh.gain.value = -3;
  pre.connect(floor); floor.connect(shelf); shelf.connect(harsh); harsh.connect(out);
  const deep = ctx.createBiquadFilter(), push = ctx.createGain(), bend = ctx.createWaveShaper(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), over = ctx.createGain();
  deep.type = 'lowpass'; deep.frequency.value = 210; push.gain.value = 3.2;
  const bc = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; bc[i] = Math.tanh(2.4 * x + 0.5) - Math.tanh(0.5) + 0.25 * Math.sin(x * 9); }
  bend.curve = bc; hp.type = 'highpass'; hp.frequency.value = 230; hp.Q.value = 0.8; lp.type = 'lowpass'; lp.frequency.value = 1500; over.gain.value = 0.42;
  pre.connect(deep); deep.connect(push); push.connect(bend); bend.connect(hp); hp.connect(lp); lp.connect(over); over.connect(out);

  // Everything but a voice goes through here, so it can step back when somebody speaks.
  const aside = ctx.createGain(); aside.connect(pre);
  const sfxBus = ctx.createGain(); sfxBus.gain.value = sfx * LOUD; sfxBus.connect(aside);
  // The score steps aside for the biggest blasts.
  const duck = ctx.createGain(); duck.connect(aside);
  const musBus = ctx.createGain(); musBus.gain.value = music; musBus.connect(duck);
  let level = music;
  const DUCK = { boom: 0.6, boomBig: 0.3, boomTitan: 0.12, beam: 0.55, toll: 0.4, knell: 0.25, hinge: 0.5, shriek: 0.4, hollow: 0.15, release: 0.3, lose: 0.4, win: 0.5, jumpBattleship: 0.55, jumpTitan: 0.15, found: 0.12, gateFar: 0.6 };
  function dip(name, t) {
    const d = DUCK[name]; if (!d) return;
    duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(d, t, 0.03); duck.gain.setTargetAtTime(1, t + 0.35 + (1 - d) * 0.9, 0.5);
  }

  // Two seconds of noise, shared by everything.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = noise.getChannelData(0); let s = 1234567; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } }
  // A long dark room, for the big blasts and the score.
  const room = ctx.createConvolver();
  { const n = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, n, ctx.sampleRate); let s = 99991;
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const k = i / n; lp += ((s / 1073741823.5 - 1) - lp) * (0.5 - 0.42 * k); d[i] = lp * Math.pow(1 - k, 2.6); } }
    room.buffer = ir; }
  const wet = ctx.createGain(); wet.gain.value = 0.5; room.connect(wet); wet.connect(aside);
  const speech = voiceChain({ ctx, out, room, noise, aside, volume: voice });

  const env = (g, t, a, peak, d, end = 0.0001) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); };

  // Where a sound sits: pan by screen side, and muffled when the moon is in the way.
  function place(o = {}, send = 0) {
    const g = ctx.createGain(); g.gain.value = (o.vol ?? 1) * (o.far ? 0.5 : 1);
    let head = g;
    // Hunter fire comes through something: a hollow, tuned resonance yours lacks.
    if (o.foe) {
      const n = ctx.createBiquadFilter(), c = ctx.createDelay(0.05), fb = ctx.createGain(), m = ctx.createGain();
      n.type = 'peaking'; n.frequency.value = 311; n.Q.value = 3; n.gain.value = 9; c.delayTime.value = 0.0129; fb.gain.value = 0.55; m.gain.value = 0.7;
      n.connect(g); n.connect(c); c.connect(fb); fb.connect(c); c.connect(m); m.connect(g); head = n;
    }
    if (o.far) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.connect(head); head = f; }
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

  const themes = bossMusic({ ctx, bus: musBus, room, noise, tone, hiss, bell });
  // A moon's own parts stand in front of the drone, so they get a little more.
  const moonBus = ctx.createGain(), moonRoom = ctx.createGain(), far = m => 1.5 * m / 0.55; moonBus.gain.value = 1.7; moonBus.connect(musBus); moonRoom.gain.value = far(music); moonRoom.connect(room);
  const moons = moonScore({ ctx, bus: moonBus, room: moonRoom, tone, hiss, bell, sing: themes.sing });
  const V = {
    ...themes.voices(place),
    ...introVoices({ ctx, place, tone, hiss, bell, room, noise, sfxBus }),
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
    tick(o, t) { const d = place(o), f = [392, 440, 523.3, 587.3][(o.step || 0) % 4]; hiss(d, 'bandpass', 2300, 1500, 3, t, 0.02, 0.14); tone(d, 'triangle', f, f, t, 0.13, 0.11); tone(d, 'sine', f * 2, f * 2, t, 0.09, 0.04); },
    tab(o, t) { const d = place(o); hiss(d, 'bandpass', 1500, 900, 2.5, t, 0.03, 0.2); tone(d, 'triangle', 294, 262, t, 0.045, 0.1); },
    heart(o, t) { const d = place(o); for (const [k, v] of [[0, 1], [0.19, 0.62]]) { tone(d, 'sine', 96, 44, t + k, 0.17, 0.42 * v); tone(d, 'triangle', 262, 131, t + k, 0.1, 0.11 * v); hiss(d, 'lowpass', 700, 180, 0.8, t + k, 0.06, 0.12 * v); } },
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
    last[name] = t; dip(name, t); v(o, t);
  }

  // ---- score ----
  // Everything sits in D Phrygian: the flat second is where the unease lives.
  const drone = ctx.createGain(), low = ctx.createBiquadFilter(); drone.gain.value = 0.0001; low.type = 'lowpass'; low.frequency.value = 240; low.Q.value = 2.5;
  low.connect(drone); drone.connect(musBus); { const s = ctx.createGain(); s.gain.value = 0.3; drone.connect(s); s.connect(room); }
  const tense = ctx.createGain(); tense.gain.value = 0; tense.connect(low);
  const choir = ctx.createGain(); choir.gain.value = 0.0001; let reed = null, chord = 0, nextChord = 0, peril = 0, nextHeart = 0;
  let started = false, mood = 'title', heat = 0, dread = 0, nextBeat = 0, beat = 0, quiet = false, nextNote = 0, seed = 5;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // The drone and its harmonics move to the key of the moon in play. Boss themes
  // are all written in D, so a boss brings it home.
  const keyed = []; let shift = 0;
  function retune() { if (!started) return; const to = mood === 'boss' ? 0 : moons.root(); if (to === shift) return; shift = to; const t = now(); for (const [o, f] of keyed) o.frequency.setTargetAtTime(f * Math.pow(2, to / 12), t, 1.2); }
  function start() {
    if (started) return; started = true;
    const t = now();
    const osc = (f, type, vol, dst) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = vol; o.connect(g); g.connect(dst); o.start(t); keyed.push([o, f]); return o; };
    osc(36.71, 'sawtooth', 0.32, low); osc(36.86, 'sawtooth', 0.32, low); osc(73.42, 'triangle', 0.24, low); osc(55.1, 'sine', 0.26, low);
    osc(77.78, 'sawtooth', 0.16, tense); osc(78.1, 'sawtooth', 0.16, tense);
    // A phone speaker loses everything under 200 Hz, so the unease also has to live higher up.
    const air = ctx.createGain(); air.gain.value = 0.5; air.connect(drone);
    for (const [f, v, w] of [[146.8, 0.10, 0.071], [220, 0.085, 0.053], [293.2, 0.05, 0.037], [294.4, 0.05, 0.043]]) {
      const g = ctx.createGain(), m = ctx.createOscillator(), mg = ctx.createGain(); g.gain.value = v; m.frequency.value = w; mg.gain.value = v * 0.8; m.connect(mg); mg.connect(g.gain); m.start(t); g.connect(air); osc(f, 'triangle', 1, g);
    }
    // Voices with no mouths: a reedy chord through two moving vowels, right
    // where a phone speaker is strongest.
    choir.gain.setValueAtTime(0.0001, t); choir.gain.linearRampToValueAtTime(0.5, t + 7); choir.connect(musBus); { const s = ctx.createGain(); s.gain.value = 0.7; choir.connect(s); s.connect(room); }
    const reeds = ctx.createGain(); reeds.gain.value = 0.16;
    reed = [146.8, 220.2, 293.1].map((f, i) => { const o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; v.frequency.value = 0.17 + i * 0.06; vg.gain.value = f * 0.004; v.connect(vg); vg.connect(o.frequency); o.connect(reeds); o.start(t); v.start(t); return o; });
    for (const [f0, sweep, rate, q, vol] of [[430, 130, 0.031, 6, 1], [860, 240, 0.047, 8, 0.6]]) {
      const b = ctx.createBiquadFilter(), l = ctx.createOscillator(), d = ctx.createGain(), g = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f0; b.Q.value = q; l.frequency.value = rate; d.gain.value = sweep; g.gain.value = vol;
      l.connect(d); d.connect(b.frequency); l.start(t); reeds.connect(b); b.connect(g); g.connect(choir);
    }
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.045; lg.gain.value = 85; lfo.connect(lg); lg.connect(low.frequency); lfo.start(t);
    drone.gain.setValueAtTime(0.0001, t); drone.gain.linearRampToValueAtTime(0.42, t + 5);
    nextBeat = t + 0.5; nextNote = t + 2.5; nextChord = t + 11; retune();
  }
  // Three slow chords. The last leans on the flat second and never quite resolves.
  const CHORDS = [[146.8, 220.2, 293.1], [155.6, 233.1, 293.7], [130.8, 196, 311.1], [146.8, 207.7, 293.1]];
  const SCALE = [146.8, 155.6, 174.6, 196, 220, 233.1, 261.6, 293.7];
  // Call often (each frame is fine): books the next half second of the score.
  function tick() {
    if (!started) return;
    const t = now(), fight = mood === 'fight' || mood === 'boss';
    if (nextBeat < t - 1) nextBeat = t + 0.05; // back from the background
    if (nextNote < t - 1) nextNote = t + 1;
    if (nextChord < t) {
      const own = mood === 'boss' ? themes.chords() : mood !== 'title' && moons.chords(), list = own || CHORDS;
      nextChord = t + (mood === 'boss' ? 7.4 : moons.hold(fight)); chord = (chord + 1) % (own ? own.length : dread > 0.35 || fight ? 4 : 3);
      reed.forEach((o, i) => o.frequency.setTargetAtTime(list[chord][i], t, fight ? 0.5 : 1.8));
    }
    // A pulse you notice only when things go badly.
    if (peril > 0.05 && nextHeart < t + 0.1) { const at = Math.max(nextHeart, t + 0.02); V.heart({ vol: 0.35 + 0.65 * peril }, at); nextHeart = at + 1.25 - 0.45 * peril; }
    while (nextBeat < t + 0.4) {
      if (mood === 'boss') { nextBeat += themes.step(beat++, nextBeat, heat); continue; }
      const own = fight && moons.fight();
      if (own) { nextBeat += own(beat++, nextBeat, 0.5 + 0.5 * heat); continue; }
      if (fight) {
        const at = nextBeat, k = 0.5 + 0.5 * heat;
        if (beat % 4 === 0 || (heat > 0.35 && beat % 8 === 6)) { tone(musBus, 'sine', 84, 35, at, 0.36, 0.55 * k); hiss(musBus, 'lowpass', 460, 90, 0.7, at, 0.09, 0.15 * k); }
        if (heat > 0.2 && beat % 2 === 0) hiss(musBus, 'highpass', 5200, 4000, 0.8, at, 0.035, 0.05 * heat);
        const line = [0, 0, 3, 0, 1, 0, 0, 4];
        const n = SCALE[line[beat % 8]] / 2;
        const g = ctx.createBiquadFilter(); g.type = 'lowpass'; g.frequency.value = 260 + 680 * heat; g.connect(musBus);
        tone(g, 'sawtooth', n, n, at, 0.2, 0.1 + 0.07 * heat, { a: 0.008 });
        tone(musBus, 'triangle', n * 4, n * 4, at, 0.16, 0.018 + 0.03 * heat, { a: 0.006 });
      }
      beat++; nextBeat += 0.46;
    }
    if (mood === 'map') { moons.map(t, 0.4); return; }
    const calm = !fight && mood !== 'title' && moons.calm();
    if (calm) { if (nextNote < t + 0.4) nextNote += calm(nextNote, dread, r); return; }
    if (nextNote < t + 0.4) {
      const f = SCALE[Math.floor(r() * SCALE.length)] * (r() < 0.3 ? 2 : 1), v = fight ? 0.03 : 0.085;
      bell(room, f, nextNote, 2.6, v); if (r() < 0.35) bell(room, f * (dread > 0.55 ? 1.0595 : 1.5), nextNote + 0.6, 2.4, v * 0.7);
      nextNote += (fight ? 4 : 3) + r() * (6 - 2.5 * dread);
    }
  }
  function setMood(m, d = 0) {
    mood = m; dread = d; retune(); const t = now(), fight = m === 'fight' || m === 'boss';
    tense.gain.cancelScheduledValues(t); tense.gain.setTargetAtTime(fight ? 0.85 : 0.65 * Math.max(0, d - 0.35), t, 1.4);
    low.Q.setTargetAtTime(fight ? 4 : 2.5, t, 1);
    const [low1, pad] = m === 'boss' ? themes.level() : m === 'title' ? [1, 1] : m === 'map' ? [0.5, 0.45] : moons.level();
    if (started) { choir.gain.setTargetAtTime((fight ? 0.3 : 0.5 + 0.25 * d) * pad, t, 1.5); if (low1 !== 1 || quiet) { drone.gain.cancelScheduledValues(t); drone.gain.setTargetAtTime(0.42 * low1, t, 0.8); quiet = low1 !== 1; } }
  }
  function setHeat(h) { heat += (h - heat) * 0.05; }
  // A boss fight: its theme starts on the first beat after the entrance.
  function setBoss(id, wait, d) { themes.set(id); setMood('boss', d); beat = 0; nextBeat = now() + wait; nextChord = 0; chord = -1; }
  // What the fight just did: { act }, { voices } or { hush: seconds }.
  function cue(c) {
    const T = themes.S, t = now();
    if (c.act && c.act !== T.act) { T.act = c.act; beat = 0; }
    if (c.voices != null) T.voices = c.voices;
    if (c.hush && T.id === 'quiet') { T.hush = t + c.hush; musBus.gain.cancelScheduledValues(t); musBus.gain.setTargetAtTime(0.0001, t, 0.04); musBus.gain.setTargetAtTime(level, t + c.hush, 0.35); }
  }
  // Which moon this is. The next phrase, chord and beat are that moon's.
  function setMoon(id) { const was = moons.id; if (moons.set(id) === was) return; beat = 0; chord = -1; nextChord = 0; nextNote = now() + 1.2; setMood(mood, dread); }
  return { setBoss, cue, setMoon, speech, ctx, play, start, tick, setMood, setHeat, setDanger(k) { peril = k; }, names: Object.keys(V),
    setVolumes(s, m, v = 0.9) { speech.volume(v); sfxBus.gain.setTargetAtTime(s * LOUD, now(), 0.05); level = m; musBus.gain.setTargetAtTime(m, now(), 0.15); moonRoom.gain.setTargetAtTime(far(m), now(), 0.15); },
    // For the offline check only: play a voice at an exact time.
    at(name, t, o = {}) { V[name](o, t); } };
}

// The page's sound: created on the first touch (phones insist), silent until then.
export const sound = {
  s: null, vol: { sfx: 0.8, music: 0.55, voice: 0.9 }, moonId: 'enceladus', mood: ['title', 0],
  unlock() {
    if (!this.s) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { this.s = makeSound(new AC({ latencyHint: 'interactive' }), this.vol); } catch { return; }
      this.s.setMoon(this.moonId); this.s.start(); if (this.mood[0] === 'boss') this.s.setBoss(this.theme, 0.2, this.mood[1]); else this.s.setMood(...this.mood);
    }
    if (this.s.ctx.state !== 'running' && !document.hidden) this.s.ctx.resume().catch(() => {});
  },
  play(n, o) { if (this.s && this.vol.sfx > 0) this.s.play(n, o); },
  setMood(m, d) { this.mood = [m, d]; if (this.s) this.s.setMood(m, d); },
  // The moon in play: an id from voice/score.js. Anything else means Enceladus.
  moon(id) { id = id || 'enceladus'; if (id === this.moonId) return; this.moonId = id; if (this.s) this.s.setMoon(id); },
  theme: 'bell',
  boss(id, wait, d) { this.theme = id; this.mood = ['boss', d]; if (this.s) this.s.setBoss(id, wait, d); },
  cue(c) { if (this.s && this.vol.music > 0) this.s.cue(c); },
  danger(k) { if (this.s) this.s.setDanger(k); },
  heat(h) { if (this.s) this.s.setHeat(h); },
  tick() { if (this.s && this.vol.music > 0 && this.s.ctx.state === 'running') this.s.tick(); },
  volumes(sfx, music, voice = 0.9) { this.vol = { sfx, music, voice }; if (this.s) this.s.setVolumes(sfx, music, voice); },
  sleep() { if (this.s && this.s.ctx.state === 'running') this.s.ctx.suspend().catch(() => {}); },
};
