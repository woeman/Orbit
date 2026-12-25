// Renders the five boss themes offline and measures them: node tools/themes.mjs [folder]
// 32 seconds each: the entrance, the first act, then the second act from 18 s.
// With a folder it also writes one WAV per boss.
import { build } from 'esbuild';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const here = new URL('.', import.meta.url).pathname, dir = process.argv[2];
const js = (await build({ entryPoints: [here + '../src/audio.js'], bundle: true, format: 'iife', globalName: 'A', write: false })).outputFiles[0].text;
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const render = async id => {
  const p = await browser.newPage(); await p.goto('about:blank'); await p.addScriptTag({ content: js });
  const r = await p.evaluate(async id => {
    const N = 32, c = new OfflineAudioContext(2, 44100 * N, 44100), s = A.makeSound(c, { sfx: 0.8, music: 0.55 });
    s.start(); s.setMood('prep', 0.5);
    for (let t = 0; t < N; t += 0.25) c.suspend(t).then(() => {
      if (t === 0.5) s.setBoss(id, 3, 0.5);
      if (t === 10 && id === 'choir') s.cue({ voices: 2 }); if (t === 14 && id === 'choir') s.cue({ voices: 1 });
      if (t === 12 && id === 'quiet') s.cue({ hush: 2 });
      if (t === 18) s.cue({ act: 2 });
      for (let i = 0; i < 6; i++) s.setHeat(t < 18 ? 0.5 : 0.9);
      s.tick(); c.resume();
    });
    const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), lv = []; let pk = 0;
    for (let k = 0; k < N; k++) { let e = 0; for (let i = k * 44100; i < (k + 1) * 44100; i++) { e += L[i] * L[i]; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); } lv.push(+Math.sqrt(e / 44100).toFixed(3)); }
    // What a phone speaker would play: everything above 220 Hz.
    const o = new OfflineAudioContext(1, 44100 * N, 44100), n = o.createBufferSource(), h = o.createBiquadFilter(); n.buffer = b; h.type = 'highpass'; h.frequency.value = 220; n.connect(h); h.connect(o.destination); n.start();
    const H = (await o.startRendering()).getChannelData(0); let e1 = 0, e2 = 0; for (let i = 0; i < H.length; i++) { e1 += H[i] * H[i]; e2 += L[i] * L[i]; }
    const out = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { out[i * 2] = L[i] * 32767; out[i * 2 + 1] = R[i] * 32767; }
    let bin = ''; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
    return { pk, lv, phone: Math.sqrt(e1 / e2), wav: btoa(bin) };
  }, id);
  await p.close(); return r;
};
const ids = ['bell', 'choir', 'door', 'returned', 'quiet'], got = await Promise.all(ids.map(render)); let bad = 0;
await browser.close();
ids.forEach((id, i) => {
  const r = got[i], why = r.pk > 0.99 ? 'clips' : Math.max(...r.lv.slice(4)) < 0.03 ? 'too quiet' : r.phone < 0.4 ? 'lost on a phone speaker' : '';
  if (why) bad++;
  console.log((why ? 'FAIL ' : 'ok   ') + id.padEnd(9), 'peak', r.pk.toFixed(2), 'heard on a phone', Math.round(r.phone * 100) + '%', r.lv.join(' '), why);
  if (dir) { const d = Buffer.from(r.wav, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${dir}/${id}.wav`, Buffer.concat([h, d])); }
});
process.exit(bad ? 1 : 0);
