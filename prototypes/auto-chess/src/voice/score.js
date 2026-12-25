// A score for each of Saturn's moons, made by the game's own synth. audio.js
// hands over its instruments and asks, for the moon in play: which chords the
// choir holds, where the drone sits, what the lone notes between fights do, and
// what happens on each beat of a fight. Enceladus keeps the score it always had.
// Phones play almost nothing under 220 Hz, so every part has something above it.
const D = 146.83, st = n => D * Math.pow(2, n / 12); // semitones above D3
const hz = list => list.map(c => c.map(st));

// Real orbital periods in days. On the war map each moon sounds once an orbit,
// so the score is Saturn's clockwork: Mimas twice for every Tethys, Enceladus
// twice for every Dione, Titan four times for every three of Hyperion.
export const ORBITS = { mimas: 0.942, enceladus: 1.370, tethys: 1.888, dione: 2.737, rhea: 4.518, titan: 15.945, hyperion: 21.277, iapetus: 79.32 };
const DAY = 1.7; // seconds of music to a day

export const MOONS = {
  enceladus: { name: 'Enceladus' },
  // One enormous crater. One blow, and everything after it is echo.
  mimas: { name: 'Mimas', root: 3, pad: 0.7, hold: 15, chords: hz([[3, 10, 15], [3, 11, 15], [1, 8, 13], [3, 10, 18]]) },
  // A canyon that runs three quarters of the way round. Footsteps, and their echoes.
  tethys: { name: 'Tethys', root: -5, pad: 0.8, hold: 11, chords: hz([[7, 10, 14], [3, 10, 15], [5, 8, 12], [7, 10, 15]]) },
  // Bright cliffs of ice. High, thin and never quite level.
  dione: { name: 'Dione', root: 2, pad: 0.6, hold: 12, chords: hz([[2, 9, 16], [4, 11, 16], [2, 7, 14], [5, 9, 16]]) },
  // Old, plain and battered. A hymn nobody remembers the words to.
  rhea: { name: 'Rhea', root: 5, pad: 1.2, hold: 9, chords: hz([[5, 8, 12], [3, 7, 12], [1, 5, 8], [0, 7, 10]]) },
  // Orange air, slow rain, no horizon. Every note arrives late and slides.
  titan: { name: 'Titan', root: -1, pad: 1.1, hold: 14, chords: hz([[-1, 6, 11], [-1, 5, 11], [2, 6, 11], [-1, 7, 10]]) },
  // It tumbles. No two bars are the same length.
  hyperion: { name: 'Hyperion', root: 1, pad: 0.7, hold: 7, chords: hz([[1, 7, 13], [4, 10, 13], [3, 7, 11], [1, 5, 9]]) },
  // One face white, one face black. The same tune, twice, and only one of them is kind.
  iapetus: { name: 'Iapetus', root: 0, pad: 0.9, hold: 10, chords: hz([[0, 7, 16], [0, 7, 15], [2, 9, 18], [1, 8, 15]]) },
  // It goes round the wrong way. So does the music.
  phoebe: { name: 'Phoebe', root: -3, pad: 0.8, hold: 13, chords: hz([[0, 7, 12], [1, 7, 12], [0, 5, 12], [0, 6, 10]]) },
};
export const MOON_IDS = Object.keys(MOONS);

export function moonScore({ ctx, bus, room, tone, hiss, bell, sing }) {
  const drum = (t, v, f = 92) => { tone(bus, 'sine', f, f * 0.4, t, 0.34, 0.5 * v); tone(bus, 'triangle', 250, 120, t, 0.09, 0.12 * v); hiss(bus, 'lowpass', 520, 100, 0.7, t, 0.08, 0.14 * v); };
  const click = (t, v, f = 3200) => hiss(bus, 'bandpass', f, f * 0.7, 4, t, 0.035, 0.12 * v);
  const both = (type, f, t, dur, v, o) => { tone(bus, type, f, f, t, dur, v, o); tone(room, type, f, f, t, dur, v * 0.6, o); };
  const at = (pan, make) => { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(bus); make(p); };
  // A note played backwards: it swells out of nothing and stops dead.
  function back(dst, type, f, t, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f * 0.985, t); o.frequency.linearRampToValueAtTime(f, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.02);
    o.connect(g); g.connect(dst); o.start(t); o.stop(t + dur + 0.05);
  }
  const reed = (n, t, dur, v, o) => sing(bus, st(n), t, dur, v, o);

  // ---- between fights ----
  // Each is called when the last phrase has died away: t, how bad things are
  // (0 to 1) and a dice. It returns the seconds to the next phrase.
  const CALM = {
    mimas(t, d, r) {
      tone(bus, 'sine', 96, 40, t, 1.1, 0.34); tone(bus, 'triangle', 290, 150, t, 0.4, 0.1); hiss(room, 'lowpass', 900, 120, 0.7, t, 0.5, 0.2);
      const n = [15, 10, 11, 8][Math.floor(r() * 4)];
      for (let i = 0; i < 5; i++) bell(i ? room : bus, st(n), t + 0.7 + i * 0.62, 1.9, 0.09 * Math.pow(0.66, i));
      if (d > 0.4) bell(room, st(n + 1), t + 1.02, 2, 0.06);
      return 7.5 + r() * 3;
    },
    tethys(t, d, r) {
      const run = r() < 0.5 ? [7, 10, 14, 15, 14, 10] : [19, 15, 14, 10, 7, 5];
      run.forEach((n, i) => { const k = t + i * 0.34; at(-0.6, p => tone(p, 'triangle', st(n), st(n), k, 0.5, 0.11, { a: 0.006 })); at(0.6, p => tone(p, 'triangle', st(n), st(n), k + 0.51, 0.5, 0.055, { a: 0.006 })); tone(room, 'sine', st(n), st(n), k + 1.02, 0.6, 0.08); });
      if (d > 0.4) bell(room, st(8), t + 2.2, 2.4, 0.08);
      return 5.5 + r() * 4;
    },
    dione(t, d, r) {
      const a = [21, 23, 26, 28, 33][Math.floor(r() * 5)], b = a + [-2, 5, 7][Math.floor(r() * 3)];
      for (const [n, k] of [[a, 0], [b, 0.8], [a - 5, 2.0]]) { tone(bus, 'sine', st(n), st(n), t + k, 2.4, 0.05, { a: 0.25 }); tone(room, 'sine', st(n) * 1.003, st(n), t + k, 2.8, 0.1, { a: 0.3 }); }
      if (d > 0.4) tone(room, 'sine', st(a + 1), st(a + 1), t + 1.2, 2.2, 0.06, { a: 0.5 });
      return 4 + r() * 3.5;
    },
    rhea(t, d, r) {
      const line = [[12, 10, 8, 7], [8, 10, 12, 5], [15, 12, 13, 12]][Math.floor(r() * 3)];
      line.forEach((n, i) => { reed(n, t + i * 1.15, 1.35, 0.12, { a: 0.2 }); sing(room, st(n - 5 - (i % 2)), t + i * 1.15, 1.4, 0.12, { a: 0.3 }); });
      if (d > 0.4) sing(room, st(13), t + 3.4, 2.2, 0.12, { a: 0.6 });
      return 8.5 + r() * 4;
    },
    titan(t, d, r) {
      const n = [11, 14, 18, 17][Math.floor(r() * 4)];
      const slide = (dst, v) => tone(dst, 'triangle', st(n + 1.6), st(n), t, 2.8, v, { a: 0.4, curve: 1.7 }); slide(bus, 0.1); slide(room, 0.12);
      // Rain. Big slow drops, falling a sixth as fast as they should.
      for (let i = 0, k = 0.4; i < 7; i++, k += 0.25 + r() * 0.6) { const f = 420 + r() * 700; at(r() * 1.4 - 0.7, p => tone(p, 'sine', f, f * 1.7, t + k, 0.13, 0.05, { a: 0.004, curve: 0.09 })); tone(room, 'sine', f, f * 1.5, t + k, 0.12, 0.05); }
      if (d > 0.4) tone(room, 'triangle', st(12), st(10.4), t + 1.8, 2.6, 0.12, { a: 0.8, curve: 2.4 });
      return 5 + r() * 3;
    },
    hyperion(t, d, r) {
      let k = 0, n = [13, 16, 19][Math.floor(r() * 3)]; const N = 4 + Math.floor(r() * 4);
      for (let i = 0; i < N; i++) { at(Math.sin(i * 2.1) * 0.7, p => bell(p, st(n), t + k, 0.9, 0.06)); bell(room, st(n), t + k, 1.4, 0.05); k += 0.16 + r() * 0.5; n += [3, -6, 6, -3, 1][Math.floor(r() * 5)]; if (n > 25) n -= 12; if (n < 7) n += 12; }
      if (d > 0.4) bell(room, st(8), t + k, 2, 0.08);
      return 4 + r() * 5;
    },
    iapetus(t, d, r) {
      // The white face, then the black: the same shape with every kind note turned.
      const [a, b] = r() < 0.5 ? [[12, 16, 19, 18], [12, 15, 19, 13]] : [[19, 21, 16, 14], [19, 20, 15, 13]];
      a.forEach((n, i) => at(-0.5, p => { bell(p, st(n), t + i * 0.42, 1.5, 0.08); tone(p, 'triangle', st(n), st(n), t + i * 0.42, 0.6, 0.05); }));
      const u = t + 2.9; b.forEach((n, i) => { at(0.5, p => sing(p, st(n), u + i * 0.5, 0.75, 0.13, { a: 0.05 })); tone(room, 'triangle', st(n - 12), st(n - 12), u + i * 0.5, 0.8, 0.14); });
      if (d > 0.4) tone(room, 'sine', st(25), st(25), u + 2, 2.2, 0.05, { a: 0.7 });
      return 8 + r() * 3.5;
    },
    phoebe(t, d, r) {
      const line = [[12, 7, 8, 0], [10, 12, 7, 6], [7, 3, 8, 12]][Math.floor(r() * 3)];
      line.forEach((n, i) => { const k = t + i * 0.95; back(bus, 'triangle', st(n), k, 0.85, 0.13); back(room, 'sine', st(n + 12), k, 0.85, 0.08); });
      if (d > 0.4) back(room, 'sawtooth', st(1), t + 3.8, 1.6, 0.06);
      return 6.5 + r() * 3.5;
    },
  };

  // ---- during a fight ----
  // The beat number, its time and k, how hard the fight is going (0.5 to 1).
  // Each returns the seconds to the next beat.
  const FIGHT = {
    mimas(n, t, k) { // the blow, and four echoes that never catch it
      const i = n % 16;
      if (i % 8 === 0) { drum(t, 1.15 * k, 104); hiss(bus, 'bandpass', 2400, 700, 3, t, 0.18, 0.16 * k); }
      if (i % 8 && i % 2 === 0) drum(t, 0.5 * k * Math.pow(0.72, (i % 8) / 2), 84);
      const m = { 0: 15, 3: 15, 6: 10, 8: 16, 11: 16, 14: 11 }[i]; if (m != null) { both('sawtooth', st(m - 12), t, 0.3, 0.075 * k, { a: 0.008 }); tone(bus, 'triangle', st(m), st(m), t, 0.35, 0.09 * k); }
      if (i === 12) reed(15, t, 1.2, 0.16 * k);
      return 0.29;
    },
    tethys(n, t, k) { // running, in sixes, with somebody a step behind
      const i = n % 12, bar = Math.floor(n / 12) % 4, base = [7, 3, 5, 8][bar], m = base + [0, 3, 7, 12, 7, 3, 0, 3, 8, 12, 8, 3][i];
      at(-0.55, p => tone(p, 'triangle', st(m), st(m), t, 0.17, 0.13 * k, { a: 0.004 })); at(0.55, p => tone(p, 'triangle', st(m), st(m), t + 0.27, 0.15, 0.06 * k, { a: 0.004 }));
      if (i % 6 === 0) { drum(t, k); tone(bus, 'sawtooth', st(base - 12), st(base - 12), t, 0.5, 0.09 * k); } if (i === 4 || i === 10) drum(t, 0.45 * k); if (i % 2) click(t, 0.5 * k);
      if (bar === 3 && i === 6) reed(20, t, 1, 0.13 * k, { bright: 0.5 });
      return 0.18;
    },
    dione(n, t, k) { // fives, on glass
      const i = n % 10, up = [2, 4, 0, 5][Math.floor(n / 10) % 4], m = [12, null, 19, 16, null, 14, 21, null, 16, 11][i];
      if (m != null) { tone(bus, 'sine', st(m + up), st(m + up), t, 0.45, 0.12 * k, { a: 0.004 }); tone(room, 'sine', st(m + up + 12), st(m + up + 12), t, 0.6, 0.07 * k, { a: 0.004 }); }
      if (i === 0) drum(t, k); if (i === 5 || i === 8) drum(t, 0.55 * k); if (i % 5 === 3) hiss(bus, 'highpass', 5600, 4200, 0.8, t, 0.05, 0.06 * k);
      tone(bus, 'sawtooth', st(up - 10), st(up - 10), t, 0.12, i % 5 ? 0.03 * k : 0.09 * k);
      return 0.22;
    },
    rhea(n, t, k) { // a dirge in three, carried on many shoulders
      const i = n % 12, c = [[5, 8, 12], [3, 7, 12], [1, 5, 8], [0, 7, 10]][Math.floor(n / 12) % 4];
      if (i % 6 === 0) { drum(t, 1.1 * k, 86); c.forEach((m, j) => reed(m, t + j * 0.02, 1.9, 0.1 * k, { a: 0.08 })); }
      if (i % 6 === 4) drum(t, 0.5 * k); if (i % 6 === 5) drum(t, 0.6 * k);
      if (i % 2 === 0) both('triangle', st(c[(i / 2) % 3] + 12), t, 0.4, 0.06 * k, { a: 0.01 });
      if (i === 8) hiss(bus, 'bandpass', 2600, 1900, 6, t, 0.2, 0.14 * k);
      return 0.33;
    },
    titan(n, t, k) { // sevens, wading
      const i = n % 14, m = [-1, null, 5, -1, null, 6, 2, -1, null, 5, -1, 8, 6, null][i];
      if (m != null) { tone(bus, 'sawtooth', st(m + 0.7), st(m), t, 0.26, 0.085 * k, { a: 0.02, curve: 0.12 }); tone(bus, 'triangle', st(m + 12.9), st(m + 12), t, 0.3, 0.08 * k, { a: 0.02, curve: 0.14 }); }
      if (i === 0 || i === 7) drum(t, k, 78); if (i === 4 || i === 11) drum(t, 0.55 * k, 78);
      if (i % 7 === 5) { const f = 620 + (n * 137) % 500; tone(room, 'sine', f, f * 1.7, t, 0.13, 0.12 * k, { curve: 0.09 }); }
      if (i === 0 && n % 28) tone(room, 'triangle', st(17), st(14), t, 2, 0.13 * k, { a: 0.3, curve: 1.6 });
      return 0.25;
    },
    hyperion(n, t, k) { // bars of five, seven, four and six: 22 beats before it lands the same way up
      const j = n % 22, starts = [0, 5, 12, 16], b = starts.filter(x => x <= j).length - 1, i = j - starts[b], r0 = [1, 7, 4, 10][b];
      if (i === 0) { drum(t, 1.1 * k); both('sawtooth', st(r0), t, 0.3, 0.08 * k); } else if (i === 3) drum(t, 0.5 * k);
      const m = r0 + [0, 6, 9, 3, 12, 9, 6][i]; at(Math.sin(n * 0.9) * 0.6, p => tone(p, 'triangle', st(m), st(m), t, 0.14, 0.12 * k, { a: 0.004 }));
      if (i % 2) click(t, 0.6 * k, 2600 + 300 * b); if (b === 3 && i === 2) bell(room, st(19), t, 1.5, 0.12 * k);
      return 0.205;
    },
    iapetus(n, t, k) { // two bars in the light, two in the dark
      const i = n % 16, dark = Math.floor(n / 16) % 2, w = [12, null, 16, 19, null, 18, 16, null, 14, null, 18, 21, null, 19, 14, null], b = [12, null, 15, 19, null, 13, 15, null, 13, null, 18, 20, null, 19, 13, null];
      const m = (dark ? b : w)[i];
      if (m != null) {
        if (dark) { tone(bus, 'sawtooth', st(m - 12), st(m - 12), t, 0.24, 0.09 * k, { a: 0.008 }); at(0.5, p => tone(p, 'triangle', st(m), st(m), t, 0.22, 0.1 * k, { a: 0.008 })); }
        else at(-0.5, p => { bell(p, st(m), t, 0.7, 0.09 * k); tone(p, 'triangle', st(m), st(m), t, 0.2, 0.1 * k, { a: 0.004 }); });
      }
      if (i % 4 === 0) drum(t, (dark ? 1.1 : 0.7) * k, dark ? 80 : 104); if (dark && i % 8 === 6) drum(t, 0.6 * k);
      if (!dark && i % 2) click(t, 0.6 * k, 4200); if (dark && i === 0) sing(room, st(1), t, 2.4, 0.22 * k, { a: 0.1 });
      // The ridge: the one line that runs unbroken across both.
      tone(bus, 'triangle', st(dark ? 0 : 7), st(dark ? 0 : 7), t, 0.1, 0.05 * k);
      return 0.22;
    },
    phoebe(n, t, k) { // every hit is the end of a sound
      const i = n % 16, d = 0.24;
      if (i % 4 === 2) back(bus, 'triangle', 250, t, 2 * d, 0.16 * k); if (i % 4 === 0) drum(t, 0.9 * k);
      const m = [null, 12, null, 8, null, 7, null, 10, null, 12, null, 13, null, 7, null, 3][i]; if (m != null) { back(bus, 'sawtooth', st(m), t, d * 0.95, 0.09 * k); back(room, 'triangle', st(m), t, d * 0.95, 0.12 * k); }
      if (i === 8) back(bus, 'sine', st(24), t, 8 * d, 0.07 * k); if (i % 2 === 0) click(t, 0.5 * k, 1900);
      tone(bus, 'triangle', st(i > 7 ? 1 : 0), st(0), t, 0.1, 0.05 * k);
      return d;
    },
  };

  // ---- the war map ----
  const PITCH = { mimas: 24, enceladus: 19, tethys: 17, dione: 14, rhea: 12, titan: 7, hyperion: 5, iapetus: 1 };
  let due = null;
  function map(t, ahead) {
    if (!due || Math.min(...Object.values(due)) < t - 4) { due = {}; Object.keys(ORBITS).forEach((id, i) => { due[id] = t + 0.4 + i * 0.35; }); }
    Object.keys(ORBITS).forEach((id, i) => { while (due[id] < t + ahead) {
      const slow = ORBITS[id] > 10, f = st(PITCH[id]); at(-0.7 + i * 0.2, p => bell(p, f, Math.max(t, due[id]), slow ? 4 : 1.4, slow ? 0.11 : 0.05)); bell(room, f, Math.max(t, due[id]), slow ? 4 : 1.8, slow ? 0.14 : 0.05);
      due[id] += ORBITS[id] * DAY; } });
  }

  let id = 'enceladus';
  return {
    set(m) { id = MOONS[m] ? m : 'enceladus'; return id; }, get id() { return id; },
    // Null where Enceladus's own score, in audio.js, should play instead.
    chords: () => MOONS[id].chords || null, root: () => MOONS[id].root || 0, level: () => (MOONS[id].chords ? [0.6, 0.62 * MOONS[id].pad] : [1, 1]), // drone, choir
    hold: fight => (MOONS[id].hold ? MOONS[id].hold * (fight ? 0.55 : 1) : fight ? 7.4 : 13),
    calm: () => CALM[id] || null, fight: () => FIGHT[id] || null, map,
  };
}
