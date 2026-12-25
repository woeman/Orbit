// Finds the recording for a line and plays it. Everything still works with no
// recordings: the line is shown, and nobody is heard.
import INDEX from './index.json' with { type: 'json' };
import { clipKey, pieces } from './lines.js';
import { sound } from '../audio.js';

let bytes = null, now = null, turn = 0;
const ready = new Map(); // the last few decoded, newest last

// The recordings arrive as base64 text after the art. See assets.js.
export function loadVoices(text) {
  if (!text) return;
  const s = atob(text), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  bytes = b;
}
export const recorded = (who, line, ship) => pieces(line, ship).every(p => INDEX[clipKey(who, p)]);

async function clip(who, text) {
  const key = clipKey(who, text), at = INDEX[key];
  if (!at || !bytes) return null;
  if (ready.has(key)) { const b = ready.get(key); ready.delete(key); ready.set(key, b); return b; }
  const b = await sound.s.ctx.decodeAudioData(bytes.slice(at[0], at[0] + at[1]).buffer);
  ready.set(key, b); if (ready.size > 16) ready.delete(ready.keys().next().value);
  return b;
}
export const canSpeak = () => !!(bytes && sound.s && sound.vol.voice > 0 && sound.s.ctx.state === 'running');
export const speaking = () => !!now && sound.s && sound.s.ctx.currentTime < now.end;
export function hushVoices() { turn++; if (now) { for (const p of now.plays) p.stop(); now = null; } }

// Says a line, cutting off whatever was being said. who is a hull, 'hunter', or a
// list of hulls to speak as one. Resolves to the seconds it takes, or 0 if silent.
export async function speak(who, line, { ship = '', ...how } = {}) {
  hushVoices();
  if (!canSpeak()) return 0;
  const mine = turn, all = [].concat(who);
  let sets;
  try { sets = await Promise.all(all.map(w => Promise.all(pieces(line, ship).map(p => clip(w, p))))); } catch { return 0; }
  if (mine !== turn || !canSpeak() || sets.some(s => s.some(b => !b))) return 0;
  const plays = sets.map((bufs, i) => sound.s.speech.play(bufs, { hunter: all[i] === 'hunter', ...how, ...(all.length > 1 ? { vol: 0.75, pan: i ? 0.5 : -0.5 } : {}) }));
  now = { plays, end: Math.max(...plays.map(p => p.end)) };
  return now.end - sound.s.ctx.currentTime;
}
