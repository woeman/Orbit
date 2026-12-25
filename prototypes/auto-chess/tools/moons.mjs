// Renders every moon's score offline and measures it: node tools/moons.mjs [folder] [moon,moon]
// 40 seconds each: calm, uneasy from 12 s, then a fight from 20 s that heats up.
// With a folder it also writes a WAV for each. "map" is the war map.
import { build } from 'esbuild';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const here = new URL('.', import.meta.url).pathname, dir = process.argv[2];
const js = (await build({ stdin: { contents: "export * from './src/audio.js'; export { MOON_IDS } from './src/voice/score.js';", resolveDir: here + '..' }, bundle: true, format: 'iife', globalName: 'A', write: false })).outputFiles[0].text;
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const first = await browser.newPage(); await first.addScriptTag({ content: js });
const ids = process.argv[3] ? process.argv[3].split(',') : [...await first.evaluate(() => A.MOON_IDS), 'map'];
const render = async id => {
  const p = await browser.newPage(); await p.goto('about:blank'); await p.addScriptTag({ content: js });
  const r = await p.evaluate(async id => {
    const N = 40, SR = 32000, c = new OfflineAudioContext(2, SR * N, SR), s = A.makeSound(c, { sfx: 0.8, music: 0.55 });
    s.setMoon(id); s.start(); s.setMood(id === 'map' ? 'map' : 'prep', 0.1);
    for (let t = 0.25; t < N; t += 0.25) c.suspend(t).then(() => {
      if (id !== 'map') { if (t === 12) s.setMood('prep', 0.6); if (t === 20) s.setMood('fight', 0.6); }
      for (let i = 0; i < 6; i++) s.setHeat(t < 20 ? 0 : t < 30 ? 0.4 : 0.95);
      s.tick(); c.resume();
    });
    const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), lv = []; let pk = 0;
    for (let k = 0; k < N; k++) { let e = 0; for (let i = k * SR; i < (k + 1) * SR; i++) { e += L[i] * L[i]; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); } lv.push(+Math.sqrt(e / SR).toFixed(3)); }
    // How much is struck, rather than held: rises in level, 40 to the second.
    const rises = (a, z) => { let last = 0, sum = 0; const w = SR / 40; for (let i = a * SR; i < z * SR - w; i += w) { let e = 0; for (let j = 0; j < w; j++) { const d = L[i + j + 1] - L[i + j]; e += d * d; } e = Math.log(Math.sqrt(e / w) + 1e-5); if (i > a * SR) sum += Math.max(0, e - last); last = e; } return sum / (z - a); };
    const busy = rises(30, 40) / rises(6, 20);
    const o = new OfflineAudioContext(1, SR * N, SR), n = o.createBufferSource(), h = o.createBiquadFilter(); n.buffer = b; h.type = 'highpass'; h.frequency.value = 220; n.connect(h); h.connect(o.destination); n.start();
    const H = (await o.startRendering()).getChannelData(0); let e1 = 0, e2 = 0; for (let i = 0; i < H.length; i++) { e1 += H[i] * H[i]; e2 += L[i] * L[i]; }
    const out = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { out[i * 2] = L[i] * 32767; out[i * 2 + 1] = R[i] * 32767; }
    let bin = ''; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
    return { busy, pk, lv, phone: Math.sqrt(e1 / e2), wav: btoa(bin) };
  }, id);
  await p.close(); return r;
};
let bad = 0;
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
for (let i = 0; i < ids.length; i += 4) (await Promise.all(ids.slice(i, i + 4).map(async id => [id, await render(id)]))).forEach(([id, r]) => {
  const calm = mean(r.lv.slice(6, 20)), hot = mean(r.lv.slice(31, 40)), why = r.pk > 0.99 ? 'clips' : calm < 0.015 ? 'too quiet' : r.phone < 0.4 ? 'lost on a phone speaker' : id !== 'map' && r.busy < 1.25 ? 'the fight is no busier' : '';
  if (why) bad++;
  console.log((why ? 'FAIL ' : 'ok   ') + id.padEnd(10), 'peak', r.pk.toFixed(2), 'on a phone', Math.round(r.phone * 100) + '%', 'calm', calm.toFixed(3), 'fight', hot.toFixed(3), id === 'map' ? '' : 'busier by ' + r.busy.toFixed(2), why);
  if (dir) { const d = Buffer.from(r.wav, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(32000, 24); h.writeUInt32LE(128000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${dir}/${id}.wav`, Buffer.concat([h, d])); }
});
await browser.close();
process.exit(bad ? 1 : 0);
