// Renders the sounds of the opening shots offline and measures them, because
// the tests cannot listen: node tools/intro-sounds.mjs [folder for WAVs]
// Each voice beside a familiar one, the film bed's shape, a skip at 4 s, a
// second film after a skip, and a volley of nine jumps in a second.
import { build } from 'esbuild';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const here = new URL('.', import.meta.url).pathname, dir = process.argv[2];
const js = (await build({ entryPoints: [here + '../src/audio.js'], bundle: true, format: 'iife', globalName: 'A', write: false })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.goto('about:blank'); await p.addScriptTag({ content: js });
// list: [name, time, options]. Everything is measured after the compressor and ceiling, as heard.
const render = (list, secs, music = 0) => p.evaluate(async ([list, secs, music]) => {
  const SR = 44100, c = new OfflineAudioContext(2, SR * secs, SR), s = A.makeSound(c, { sfx: 0.8, music });
  if (music) { s.start(); s.setMood('fight', 0.5); for (let t = 0; t < secs; t += 0.25) c.suspend(t).then(() => { s.tick(); c.resume(); }); }
  for (const [n, t, o] of list) s.at(n, t, o || {});
  const buf = await c.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length;
  let pk = 0, nan = 0, flat = 0, run = 0, runs = 0, last = 0, first = -1;
  for (let i = 0; i < n; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (!(v < 9)) nan++; if (v > pk) pk = v; if (v > 0.878) { flat++; runs = Math.max(runs, ++run); } else run = 0; if (v > 0.003) { last = i; if (first < 0) first = i; } }
  // Loudness every 50 ms (100 ms window).
  const lv = []; for (let i = 0; i + 4410 <= n; i += 2205) { let e = 0; for (let j = i; j < i + 4410; j++) e += L[j] * L[j] + R[j] * R[j]; lv.push(Math.sqrt(e / 8820)); }
  let loud = 0; for (let i = 0; i + 4 <= lv.length; i++) loud = Math.max(loud, Math.sqrt((lv[i] ** 2 + lv[i + 1] ** 2 + lv[i + 2] ** 2 + lv[i + 3] ** 2) / 4));
  // Energy by band, 4096-point spectra.
  const N = 4096, band = [0, 0, 0, 0], re = new Float64Array(N), im = new Float64Array(N);
  for (let at = 0; at + N <= n; at += N / 2) {
    for (let i = 0; i < N; i++) { let r = 0; for (let k = 0, x = i; k < 12; k++, x >>= 1) r = r * 2 + (x & 1); re[r] = (L[at + i] + R[at + i]) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); im[r] = 0; }
    for (let m = 2; m <= N; m *= 2) for (let k = 0; k < m / 2; k++) { const a = -2 * Math.PI * k / m, cr = Math.cos(a), ci = Math.sin(a); for (let i = k; i < N; i += m) { const j = i + m / 2, x = re[j] * cr - im[j] * ci, y = re[j] * ci + im[j] * cr; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } }
    for (let i = 1; i < N / 2; i++) { const f = i * SR / N; band[f < 220 ? 0 : f < 1000 ? 1 : f < 4000 ? 2 : 3] += re[i] ** 2 + im[i] ** 2; }
  }
  const all = band.reduce((a, x) => a + x, 0) || 1;
  // A click is a step far bigger than those around it: the worst, with where it is.
  let click = 0, clickAt = 0; for (let w = 1; w + 512 < n; w += 256) { let e = 0, m = 0, mi = 0; for (let i = w; i < w + 512; i++) { const d = Math.abs(L[i] - L[i - 1]); e += d * d; if (d > m) { m = d; mi = i; } } if (m > 0.01) { const q = m / Math.sqrt(e / 512); if (q > click) { click = q; clickAt = mi / SR; } } }
  let endStep = 0; for (let i = Math.max(1, last - 100); i < Math.min(n, last + 2205); i++) endStep = Math.max(endStep, Math.abs(L[i] - L[i - 1]));
  const out = new Int16Array(n * 2); for (let i = 0; i < n; i++) { out[i * 2] = L[i] * 32767; out[i * 2 + 1] = R[i] * 32767; }
  let bin = ''; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
  return { pk, nan, flat, runs, loud, from: first / SR, to: last / SR, band: band.map(x => x / all), click, clickAt, endStep, lv, wav: btoa(bin) };
}, [list, secs, music]);
function save(name, r) {
  if (!dir) return; const d = Buffer.from(r.wav, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${dir}/${name}.wav`, Buffer.concat([h, d]));
}
let bad = 0; const db = x => (20 * Math.log10(x + 1e-9)).toFixed(1), pc = x => String(Math.round(x * 100)).padStart(3) + '%';
const say = (why, ...a) => { if (why) bad++; console.log(why ? 'FAIL' : 'ok  ', ...a, why || ''); };
const faults = r => (r.nan ? 'not a number' : r.pk > 0.99 ? 'clips' : r.endStep > 0.01 ? 'clicks at the end' : '');

console.log('voice            peak  loud dB, on a phone | <220 -1k -4k above | heard until (s)');
const row = (n, r, ref) => say(ref ? '' : faults(r) || (r.pk < 0.03 ? 'silent' : r.band[1] < 0.2 ? 'lost on a phone speaker' : ''), (ref ? '  = ' : '') + n.padEnd(ref ? 11 : 15), r.pk.toFixed(2), db(r.loud).padStart(6), db(r.loud * Math.sqrt(1 - r.band[0])).padStart(6), '|', ...r.band.map(pc), '|', (r.to - 0.05).toFixed(2), ' click', r.click.toFixed(1), '@' + (r.clickAt - 0.05).toFixed(2));
const one = {};
for (const n of ['=laser', '=boom', '=boomTitan', '=missile', 'ringPass', 'gateFar', 'scoutPass', 'sweep', 'found', 'signal', 'fold', 'jumpCorvette', 'jumpDestroyer', 'jumpCruiser', 'jumpBattleship', 'jumpTitan']) {
  const ref = n[0] === '=', id = n.replace('=', ''), r = one[id] = await render([[id, 0.05]], 6); row(id, r, ref); save(id, r);
}
const J = ['Corvette', 'Destroyer', 'Cruiser', 'Battleship', 'Titan'].map(x => 'jump' + x);
say(J.every((n, i) => !i || one[n].loud > one[J[i - 1]].loud * 1.05) ? '' : 'not heavier each time', 'jumps grow   ', J.map(n => db(one[n].loud)).join(' '));

// The bed: its loudest moment is the end of the galaxy shot.
for (const [name, o, P, secs] of [['filmFull', { len: 19, full: true }, 9, 21], ['filmShort', { len: 6, full: false }, 3.4, 8]]) {
  const r = await render([['filmStart', 0, o], ['filmEnd', o.len]], secs), at = r.lv.indexOf(Math.max(...r.lv)) * 0.05 + 0.05; save(name, r);
  say(faults(r) || (Math.abs(at - P) > 0.2 ? 'peaks at the wrong time' : r.lv[Math.round((P + 1.25) * 20)] > 0.25 * Math.max(...r.lv) ? 'hangs on' : ''), name.padEnd(13), 'peak', r.pk.toFixed(2), 'loud', db(r.loud), 'loudest at', at.toFixed(2), 'heard until', r.to.toFixed(2), 'bands', ...r.band.map(pc));
  console.log('       by half second', Array.from({ length: Math.ceil((P + 2) * 2) }, (_, i) => db(r.lv[i * 10])).join(' '));
}
// Skipped at 4 s, in the middle of it, with a scout and a gate still sounding.
{
  const r = await render([['filmStart', 0, { len: 19, full: true }], ['gateFar', 3.2], ['signal', 3.6], ['filmEnd', 4]], 21), late = Math.max(...r.lv.slice(86)); save('skip', r);
  say(faults(r) || (late > 0.001 ? 'still sounding' : ''), 'skip at 4 s  ', 'heard until', r.to.toFixed(3), 'after 4.3 s', late.toExponential(1), 'biggest step', r.endStep.toFixed(4));
  const q = await render([['filmEnd', 0.1], ['filmStart', 0.5, { len: 6 }], ['filmEnd', 1.5], ['filmEnd', 1.7], ['filmStart', 2, { len: 6 }], ['filmEnd', 8], ['sweep', 8.5]], 11);
  say(faults(q) || (Math.max(...q.lv.slice(36, 39)) > 0.001 ? 'still sounding' : q.lv[110] < 0.01 ? 'no second film' : ''), 'end with nothing on, skip, end twice, film again: loud by second', q.lv.filter((_, i) => i % 20 === 0).map(db).join(' '));
}
// After the lock-on, nothing.
{ const r = await render([['filmStart', 0, { len: 6 }], ['gateFar', 1], ['found', 2]], 4), hole = Math.max(...r.lv.slice(52, 63)); say(hole > 0.003 ? 'no hole' : '', 'hole after found, 2.6 to 3.2 s:', db(hole)); }
// Nine jumps in a second, the fold of all nine before them, then the same over the score.
const V = [['jumpCorvette', 0], ['jumpCorvette', 0.12], ['jumpCorvette', 0.24], ['jumpDestroyer', 0.36], ['jumpDestroyer', 0.48], ['jumpCruiser', 0.6], ['jumpCruiser', 0.72], ['jumpBattleship', 0.86], ['jumpTitan', 1]].map(([n, k], i) => [n, 1.2 + k, { pan: (i % 3 - 1) * 0.5 }]);
const folds = V.map((_, i) => ['fold', 0.05 + i * 0.045, { pan: (i % 3 - 1) * 0.5 }]);
const ref = await render([['boomBig', 0.5], ['boom', 0.6], ['boomTitan', 0.7]], 6);
console.log('  = boomBig + boom + boomTitan: peak', ref.pk.toFixed(3), 'samples on the ceiling', ref.flat, 'longest', ref.runs, 'loud', db(ref.loud));
for (const [n, m] of [['volley', 0], ['volleyScore', 0.55]]) { const r = await render([...folds, ...V], 7, m); save(n, r); say(m ? (r.nan || r.pk > 0.99 ? 'clips' : '') : faults(r) || (r.runs > 44 ? 'crackles' : ''), n.padEnd(13), 'peak', r.pk.toFixed(3), 'samples on the ceiling', r.flat, 'longest', r.runs, 'loud', db(r.loud), 'above 4 kHz', pc(r.band[3])); }
{ const r = await render(folds, 3); say(faults(r), 'nine folds   ', 'peak', r.pk.toFixed(2), 'loud', db(r.loud)); }
await b.close(); process.exit(bad ? 1 : 0);
