// The soundtrack, played by the game's own synth (src/audio.js): the score
// follows the cuts, and every shot and blast sounds where it happened on screen.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { hunterLine } from './voice.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const game = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../prototypes/auto-chess');
const { build } = createRequire(game + '/package.json')('esbuild');
const JINGLES = new Set(['win', 'lose', 'tick']); // they belong to the debrief, not to a trailer

export async function score(cuts, dir, wav) {
  const events = []; let at = 0;
  for (const c of cuts) {
    const add = (file, off, keep = 99) => { for (const [t, kind, ...a] of JSON.parse(fs.readFileSync(path.join(dir, file + '.json'))).heard) {
      if (kind === 'play' && !JINGLES.has(a[0]) && t < keep) events.push([at + off + t, 'play', ...a]);
      if (kind === 'say' && c.radio && t + a[2] < c.len + 0.4) events.push([at + off + t, 'say', a[0], a[1]]); // no line is cut off by the next shot
    } };
    for (const [t, text] of c.say || []) events.push([at + t, 'say', [hunterLine(text).mp3], { hunter: true, vol: 1.15 }]);
    if (c.phones) for (const [id, off] of c.phones) add(id, off, c.len - off); else add(c.id, 0);
    if (c.score) {
      const { mood, heat, boss, wait, act, calmAt, toll, moon } = c.score;
      if (moon) events.push([at, 'moon', moon]);
      if (mood) events.push([at, 'mood', mood]);
      if (heat != null) events.push([at, 'heat', heat]);
      if (boss) events.push([at, 'boss', boss, wait]);
      if (act) events.push([at, 'cue', { act }]);
      if (calmAt) events.push([at + calmAt, 'mood', 'prep']);
      if (toll) events.push([at + toll, 'play', 'toll', {}]);
    }
    at += c.len;
  }
  events.sort((a, b) => a[0] - b[0]);
  const js = (await build({ entryPoints: [game + '/src/audio.js'], bundle: true, format: 'iife', globalName: 'A', write: false })).outputFiles[0].text;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await browser.newPage(); p.setDefaultTimeout(300000); await p.goto('about:blank'); await p.addScriptTag({ content: js });
  const b64 = await p.evaluate(async ({ events, N }) => {
    const R = 48000, STEP = 0.02, c = new OfflineAudioContext(2, Math.ceil(R * N), R), s = A.makeSound(c, { sfx: 0.62, music: 0.62 });
    // The synth keeps quiet while its clock is stopped. Here it is stopped at every step, on purpose.
    Object.defineProperty(c, 'state', { value: 'running' });
    const voices = new Map(); for (const e of events) if (e[1] === 'say') for (const m of e[2]) if (!voices.has(m)) voices.set(m, await c.decodeAudioData(Uint8Array.from(atob(m), x => x.charCodeAt(0)).buffer));
    let i = 0, heat = 0.3;
    s.start(); s.setMood('title');
    for (let k = 1; k * STEP < N; k++) c.suspend(k * STEP).then(() => {
      const t = k * STEP;
      for (; i < events.length && events[i][0] <= t; i++) { const [, kind, a, b] = events[i];
        if (kind === 'play') s.play(a, b); else if (kind === 'mood') s.setMood(a, 0.6); else if (kind === 'boss') s.setBoss(a, b, 0.6); else if (kind === 'cue') s.cue(a); else if (kind === 'heat') heat = a; else if (kind === 'moon') s.setMoon(a); else if (kind === 'say') s.speech.play(a.map(m => voices.get(m)), b); }
      s.setHeat(heat); if (k % 5 === 0) s.tick(); c.resume();
    });
    const b = await c.startRendering(), L = b.getChannelData(0), Q = b.getChannelData(1), out = new Int16Array(L.length * 2);
    for (let i = 0; i < L.length; i++) { out[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; out[i * 2 + 1] = Math.max(-1, Math.min(1, Q[i])) * 32767; }
    let bin = ''; const u = new Uint8Array(out.buffer); for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode(...u.subarray(i, i + 8192));
    return btoa(bin);
  }, { events, N: at });
  await browser.close();
  const d = Buffer.from(b64, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
  fs.writeFileSync(wav, Buffer.concat([h, d]));
  return at;
}
