// Lists every line that needs a recording, as JSON: node tools/voice-script.mjs
// tools/voices.py reads it. Each entry: { key, who, text }.
import { CALLS, HUNTER_CALLS, HULL_VOICES, clipKey, pieces } from '../src/voice/lines.js';
import { VOICE_LINES } from '../src/hunter-voice.js';
import { VOICES, VOICE_SPARE, UNISON, LAST_WORDS } from '../src/story-text.js';
import { DERELICTS, VAULT } from '../src/data.js';
import GROK from '../../../docs/lore/grok/auto-chess/hunter-lines.json' with { type: 'json' };

export function script() {
  const out = new Map(), add = (who, text) => { const key = clipKey(who, text), had = out.get(key); if (had && had.text !== text) throw new Error('Two lines share a key: ' + text); out.set(key, { key, who, text }); };
  const ships = [...VAULT, ...DERELICTS];
  for (const ev of Object.values(CALLS)) for (const h of HULL_VOICES) for (const l of ev[h]) add(h, l);
  for (const s of ships) for (const l of VOICES[s.id] || VOICE_SPARE) add(s.hull, l);
  for (const h of HULL_VOICES) for (const l of [...VOICE_SPARE, ...UNISON]) add(h, l);
  const lines = [...VOICE_LINES, ...Object.values(GROK).flat(), ...Object.values(HUNTER_CALLS).flat(), ...LAST_WORDS];
  for (const l of lines) for (const p of pieces(l, '')) add('hunter', p);
  for (const s of ships) add('hunter', s.name);
  return [...out.values()];
}
if (import.meta.url === 'file://' + process.argv[1]) console.log(JSON.stringify(script(), null, 1));
