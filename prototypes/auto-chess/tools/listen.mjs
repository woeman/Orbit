// Renders every sound offline in headless Chrome and measures it, because the
// tests cannot listen: node tools/listen.mjs [out.wav]
// Fails on silence, clipping, clicks at the end, or a voice that is far too loud.
import { build } from 'esbuild';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const here = new URL('.', import.meta.url).pathname;
const js = (await build({ entryPoints: [here + '../src/audio.js'], bundle: true, format: 'iife', globalName: 'A', write: false })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.goto('about:blank'); await p.addScriptTag({ content: js });
const rows = await p.evaluate(async () => {
  const out = [];
  const measure = (buf) => { let pk = 0, e = 0, tail = 0; const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length;
    for (let i = 0; i < n; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (v > pk) pk = v; e += L[i] * L[i]; if (i > n - 2000) tail = Math.max(tail, v); }
    // crude brightness: zero crossings a second
    let z = 0; for (let i = 1; i < n; i++) if (L[i] * L[i - 1] < 0) z++;
    return { peak: +pk.toFixed(3), rms: +Math.sqrt(e / n).toFixed(4), tail: +tail.toFixed(4), hz: Math.round(z / 2 / (n / 44100)) }; };
  const probe = new OfflineAudioContext(2, 100, 44100), names = A.makeSound(probe).names;
  for (const n of names) { if (n === 'filmEnd') continue; const c = new OfflineAudioContext(2, 44100 * 7, 44100); const s = A.makeSound(c, { sfx: 0.8, music: 0 }); s.at(n, 0.05); out.push({ name: n, ...measure(await c.startRendering()) }); }
  return out;
});
// A busy ten seconds: the score at full heat with a battle's worth of shots on top.
const mix = await p.evaluate(async () => {
  const c = new OfflineAudioContext(2, 44100 * 20, 44100), s = A.makeSound(c, { sfx: 0.8, music: 0.55 });
  s.start(); s.setMood('title'); let k = 9; const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
  const seq = ['cannon', 'laser', 'missile', 'broadside', 'hit', 'hitHeavy', 'flak', 'rail', 'boomSmall', 'boom'];
  for (let t = 0; t < 20; t += 0.25) c.suspend(t).then(() => { if (t === 8) s.setMood('boss', 0.7); if (t >= 8) for (let i = 0; i < 30; i++) s.setHeat(1); s.tick(); if (t > 9 && t < 18.5 && r() < 0.8) s.at(seq[Math.floor(r() * seq.length)], t + 0.01, { pan: r() * 1.4 - 0.7, far: r() < 0.3 }); if (t === 18.5) s.at('boomTitan', t + 0.01); c.resume(); });
  const b = await c.startRendering(); const L = b.getChannelData(0), R = b.getChannelData(1); const out = new Int16Array(L.length * 2); let pk = 0;
  const lv = []; for (let sec = 0; sec < 20; sec++) { let e = 0; for (let i = sec * 44100; i < (sec + 1) * 44100; i++) e += L[i] * L[i]; lv.push(+Math.sqrt(e / 44100).toFixed(3)); }
  for (let i = 0; i < L.length; i++) { pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); out[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; out[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  let bin = ''; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192)); return { pk, lv, wav: btoa(bin) };
});
await b.close();
let bad = 0;
for (const r of rows) { const why = r.peak < 0.03 ? 'silent' : r.peak > 0.99 ? 'clips' : r.tail > 0.01 ? 'does not end' : ''; if (why) bad++; console.log((why ? 'FAIL ' : 'ok   ') + r.name.padEnd(10), 'peak', r.peak, 'rms', r.rms, 'tail', r.tail, '~' + r.hz + ' Hz', why); }
console.log((mix.pk > 0.99 ? 'FAIL ' : 'ok   ') + 'busy fight mix peak', mix.pk.toFixed(3), 'level by second', mix.lv.join(' ')); if (mix.pk > 0.99) bad++;
if (process.argv[2]) { const d = Buffer.from(mix.wav, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(process.argv[2], Buffer.concat([h, d])); }
process.exit(bad ? 1 : 0);
