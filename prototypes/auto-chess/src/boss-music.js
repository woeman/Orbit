// A theme for each boss, and the sounds of its entrance. audio.js hands over
// its synth and calls step() for each beat of a boss fight. Themes follow the
// fight: each has a second act, the Choir's harmony is sung by the Voices still
// alive, and the Long Quiet takes the music away when it silences a ship.
// Phones play almost nothing under 220 Hz, so every part has something above it.
const D = 146.83, st = n => D * Math.pow(2, n / 12); // semitones above D3

export function bossMusic({ ctx, bus, room, noise, tone, hiss, bell }) {
  // A sung note: a reed through two vowels.
  function sing(dst, f, t, dur, vol, { bright = 0, a = 0.12, bend = 1 } = {}) {
    const o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * bend, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.18);
    v.frequency.value = 4.6; vg.gain.value = f * 0.006; v.connect(vg); vg.connect(o.frequency);
    for (const [hz, q, k] of [[520 + 260 * bright, 5, 1], [1050 + 300 * bright, 8, 0.6]]) {
      const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = q; bg.gain.value = k; o.connect(b); b.connect(bg); bg.connect(g);
    }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + Math.max(a, dur * 0.6)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(dst); for (const x of [o, v]) { x.start(t); x.stop(t + dur + 0.05); }
  }
  const drum = (t, v) => { tone(bus, 'sine', 92, 36, t, 0.34, 0.5 * v); tone(bus, 'triangle', 250, 120, t, 0.09, 0.12 * v); hiss(bus, 'lowpass', 520, 100, 0.7, t, 0.08, 0.14 * v); };
  const knock = (dst, t, v) => { tone(dst, 'triangle', 310, 150, t, 0.13, 0.42 * v); tone(dst, 'sine', 118, 52, t, 0.24, 0.5 * v); hiss(dst, 'bandpass', 900, 380, 1.6, t, 0.06, 0.4 * v); };
  const anvil = (t, v) => { hiss(bus, 'bandpass', 2900, 2100, 7, t, 0.22, 0.22 * v); tone(bus, 'square', 587, 583, t, 0.12, 0.022 * v); };
  const both = (type, f, t, dur, v, o) => { tone(bus, type, f, f, t, dur, v, o); tone(room, type, f, f, t, dur, v * 0.6, o); };

  const S = { id: 'bell', act: 1, voices: 3, hush: 0 };
  // Each takes the beat number, its time and k, how hard the fight is going.
  // It returns the seconds to the next beat.
  const THEMES = {
    // A slow march under one tolling bell. It doubles its pace when the Bell does.
    bell(n, t, k) {
      const i = n % 32, two = S.act > 1;
      if (i % (two ? 8 : 16) === 0) { bell(bus, st(12), t, 2.6, 0.11); bell(room, st(0), t, 3.6, 0.26); }
      if (i % 4 === 0 || (two && i % 4 === 3)) drum(t, k);
      if (i % 8 === 4) anvil(t, k);
      const m = { 0: 12, 4: 13, 6: 12, 8: 10, 12: 7, 16: 8, 20: 7, 22: 5, 24: 7 }[i];
      if (m != null) { sing(bus, st(m), t, m === 7 ? 1.7 : 1.1, 0.17 + 0.08 * k); if (two) sing(room, st(m + 12), t, 0.9, 0.1); }
      if (i % 2 === 1) tone(bus, 'triangle', st(two ? 1 : 0) * 2, st(0) * 2, t, 0.12, 0.03 + 0.03 * k);
      return two ? 0.25 : 0.34;
    },
    // Four parts, one for each contact. Kill a Voice and its part goes missing.
    choir(n, t, k) {
      const parts = [[12, 13, 15, 12], [7, 10, 12, 8], [3, 7, 8, 5], [0, 3, 5, 1]];
      if (S.act > 1) { // alone, too fast, and arguing with itself a semitone away
        const m = [12, 13, 12, 15, 13, 12, 10, 13][n % 8];
        sing(bus, st(m), t, 0.42, 0.26, { bright: 1, a: 0.03, bend: 0.94 }); if (n % 2) sing(room, st(m + 1), t, 0.5, 0.14, { bright: 1, a: 0.03 });
        if (n % 4 === 0) drum(t, k); if (n % 4 === 2) drum(t, 0.55 * k);
        return 0.27;
      }
      if (n % 6 === 0) { const c = Math.floor(n / 6) % 4; for (let p = 0; p <= S.voices; p++) sing(bus, st(parts[p][c]), t + p * 0.03, 2.75, 0.13, { bright: p === 0 ? 0.7 : 0.2 }); sing(room, st(parts[0][c]), t, 2.6, 0.16); }
      if (n % 6 === 0) drum(t, 0.8 * k); if (n % 6 === 4) drum(t, 0.4 * k);
      return 0.44;
    },
    // Clockwork in sevens, and something knocking from the other side.
    door(n, t, k) {
      const i = n % 14, bar = Math.floor(n / 14), up = S.act > 1 ? bar % 6 : 0;
      if (i === 0 || i === 3 || i === 5) knock(bus, t, i === 0 ? 0.62 : 0.44);
      hiss(bus, 'bandpass', i % 7 ? 3600 : 2400, 2000, 5, t, 0.03, (i % 7 ? 0.05 : 0.11) * (0.6 + 0.4 * k));
      const m = [0, null, 0, 1, null, 6, 5, 0, null, 0, 1, null, 8, 6][i];
      if (m != null) { tone(bus, 'sawtooth', st(m + up), st(m + up), t, 0.15, 0.06 + 0.04 * k, { a: 0.006 }); tone(bus, 'triangle', st(m + up + 12), st(m + up + 12), t, 0.15, 0.06, { a: 0.006 }); }
      if (i === 7 && bar % 2) hinge(room, t, 1.3, 0.1);
      return S.act > 1 ? 0.165 : 0.205;
    },
    // Your own victory call, and then something else getting it slightly wrong.
    returned(n, t, k) {
      const i = n % 16, two = S.act > 1, own = [196, 293.7, 392, 587.3], its = [196, 277.2, 392, 554.4];
      if (i < 4) both('triangle', own[i], t, 0.7, 0.11, { a: 0.01 });
      const j = two ? i - 1 : i - 8; // it answers sooner and sooner
      if (j >= 0 && j < 4) { const f = its[j]; tone(bus, 'sawtooth', f, f * 0.985, t, 0.6, 0.06, { a: 0.02 }); tone(bus, 'triangle', f * 1.012, f, t, 0.7, 0.09, { a: 0.02 }); bell(room, f, t, 1.2, 0.07); }
      if (two && i >= 8 && i < 12) { const f = its[11 - i]; both('triangle', f, t, 0.5, 0.09, { a: 0.01 }); }
      if (i % 4 === 0) drum(t, k); if (two && i % 4 === 2) drum(t, 0.6 * k);
      if (i % 2) tone(bus, 'triangle', st(i > 8 ? 1 : 0), st(0), t, 0.2, 0.09 * k);
      return two ? 0.27 : 0.36;
    },
    // Hardly music. A pulse, a ping nobody answers, a breath drawn in.
    quiet(n, t, k) {
      const two = S.act > 1;
      if (t < S.hush) return 0.3;
      const i = n % 16;
      if (i % (two ? 4 : 8) === 0) { drum(t, 0.75); drum(t + 0.2, 0.4); }
      if (i === 5) { tone(bus, 'sine', 1174, 1168, t, 0.5, 0.1, { a: 0.006 }); tone(room, 'sine', 1174, 1168, t, 0.5, 0.12, { a: 0.006 }); }
      if (i === 10) hiss(room, 'bandpass', 500, 1500, 2, t, 0.25, 0.3, { a: 1.6 });
      if (two && i % 8 === 2) for (const f of [587.3, 622.3, 880]) tone(room, 'sine', f, f, t, 1.6, 0.075 + 0.04 * k, { a: 0.9 });
      return two ? 0.3 : 0.42;
    },
    // A lighthouse. One figure goes round and round, passing you every eighth
    // beat. When the lamp goes out the figure stays and the light does not.
    lamp(n, t, k) {
      const i = n % 16, two = S.act > 1, turn = [12, 7, 8, 7, 3, 7, 8, 10][i % 8] + (Math.floor(n / 32) % 2 ? -2 : 0), near = 0.5 + 0.5 * Math.cos((i % 8) / 8 * Math.PI * 2);
      tone(bus, 'triangle', st(turn + 12), st(turn + 12), t, 0.22, (0.04 + 0.1 * near) * (two ? 0.6 : 1), { a: 0.006 }); tone(room, 'sine', st(turn + 12), st(turn + 12), t, 0.5, 0.05 + 0.05 * near, { a: 0.006 });
      if (i % 8 === 0) { if (!two) { bell(bus, st(19), t, 1.8, 0.09); hiss(room, 'bandpass', 700, 3200, 1.6, t, 0.2, 0.22, { a: 0.7 }); } else tone(room, 'sine', st(0), st(-1), t, 1.8, 0.22, { a: 0.3 }); }
      if (i % 8 === 0 || i % 8 === 3 || (two && i % 8 === 5)) drum(t, k * (i % 8 ? 0.6 : 1));
      if (two && i % 4 === 2) sing(bus, st([13, 12, 8, 7][Math.floor(n / 4) % 4]), t, 0.9, 0.16 + 0.06 * k, { a: 0.05 });
      return two ? 0.21 : 0.27;
    },
  };
  // What the slow chord underneath does: null leaves it alone.
  const CHORDS = {
    choir: [[146.8, 146.8, 146.8]], quiet: [[146.8, 155.6, 293.1]],
    door: [[146.8, 207.7, 293.1], [155.6, 220.2, 311.1]], returned: [[196, 293.7, 392], [196, 277.2, 392]],
    lamp: [[146.8, 220, 349.2], [130.8, 196, 311.1]],
  };
  const LEVEL = { bell: [1, 1], choir: [0.6, 0.25], door: [0.8, 0.8], returned: [0.8, 0.9], quiet: [0.35, 0.2], lamp: [0.7, 0.45] };

  function hinge(dst, t, dur, vol) { // a very heavy hinge
    const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(), w = ctx.createOscillator(), wg = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(58, t); o.frequency.linearRampToValueAtTime(97, t + dur); w.type = 'square'; w.frequency.setValueAtTime(9, t); w.frequency.linearRampToValueAtTime(23, t + dur); wg.gain.value = 16; w.connect(wg); wg.connect(o.frequency);
    b.type = 'bandpass'; b.Q.value = 3.5; b.frequency.setValueAtTime(420, t); b.frequency.linearRampToValueAtTime(980, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(b); b.connect(g); g.connect(dst); for (const x of [o, w]) { x.start(t); x.stop(t + dur + 0.05); }
  }

  // Sounds for the entrances and second acts, played like any other effect.
  const voices = place => ({
    knell(o, t) { const d = place(o, 1); bell(d, st(12), t, 4.6, 0.3); bell(d, st(0), t, 5, 0.3); bell(d, st(13), t + 0.02, 3, 0.07); tone(d, 'sine', 73.4, 70, t, 3.6, 0.4, { a: 0.01 }); hiss(d, 'bandpass', 2600, 900, 2, t, 0.12, 0.3); },
    chant(o, t) { const d = place(o, 0.9); sing(d, st([12, 7, 3, 0][(o.step || 0) % 4]), t, 2.6, 0.5, { bright: o.step ? 0.2 : 0.7, a: 0.08 }); },
    shriek(o, t) { const d = place(o, 0.9); for (const [f, k] of [[24, 0.4], [25, 0.3], [13, 0.4]]) sing(d, st(f), t, 1.5, k, { bright: 1, a: 0.02, bend: 0.6 }); },
    knocks(o, t) { const d = place(o, 0.9); for (const k of [0, 0.42, 0.84]) knock(d, t + k, 1.1); },
    hinge(o, t) { const d = place(o, 0.7); hinge(d, t, 1.5, 0.75); tone(d, 'sine', 58, 92, t, 1.4, 0.35, { a: 0.6 }); },
    hail(o, t) { const d = place(o, 0.6); [196, 293.7, 392, 587.3].forEach((f, i) => { tone(d, 'triangle', f, f, t + i * 0.13, 0.55, 0.24, { a: 0.01 }); }); },
    mimic(o, t) { const d = place(o, 0.9); [196, 277.2, 392, 554.4].forEach((f, i) => { tone(d, 'sawtooth', f * 1.01, f * 0.96, t + i * 0.17, 0.9, 0.12, { a: 0.02 }); tone(d, 'triangle', f, f * 0.97, t + i * 0.17, 1, 0.2, { a: 0.02 }); }); },
    hollow(o, t) { const d = place(o, 0.5); hiss(d, 'bandpass', 300, 1900, 1.4, t, 0.06, 0.5, { a: 1.1 }); tone(d, 'sine', 110, 40, t + 1.2, 0.6, 0.6); tone(d, 'triangle', 262, 90, t + 1.2, 0.2, 0.25); },
    mute(o, t) { const d = place(o, 0.2); tone(d, 'sine', 700, 90, t, 0.3, 0.26); hiss(d, 'lowpass', 1800, 90, 0.8, t, 0.32, 0.26); },
    release(o, t) { const d = place(o, 1); for (const [m, k] of [[0, 0], [7, 0.12], [12, 0.24], [16, 0.5]]) sing(d, st(m), t + k, 3 - k, 0.3, { bright: 0.4, a: 0.3 }); bell(d, st(12), t, 2.6, 0.1); },
  });
  return {
    voices, S, sing,
    set(id) { S.id = THEMES[id] ? id : 'bell'; S.act = 1; S.voices = 3; S.hush = 0; },
    step: (n, t, heat) => THEMES[S.id](n, t, 0.5 + 0.5 * heat),
    chords: () => CHORDS[S.id] || null, level: () => LEVEL[S.id],
  };
}
