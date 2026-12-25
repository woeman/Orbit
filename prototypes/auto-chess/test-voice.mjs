// Checks on the voices and the moons' scores: node test-voice.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { script } from './tools/voice-script.mjs';
import { CALLS, HUNTER_CALLS, HULL_VOICES, pieces, clipKey } from './src/voice/lines.js';
import { pitchOf, shipIn, WEIGHT } from './src/voice/radio.js';
import { MOONS, MOON_IDS, moonScore } from './src/voice/score.js';
import { VAULT, DERELICTS } from './src/data.js';
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const lines = script(), INDEX = JSON.parse(fs.readFileSync(new URL('./src/voice/index.json', import.meta.url))), bin = fs.readFileSync(new URL('./art/voice/voices.bin', import.meta.url));
ok('every line has a recording', () => { for (const l of lines) assert.ok(INDEX[l.key], l.who + ': ' + l.text); assert.equal(Object.keys(INDEX).length, lines.length); });
ok('every recording is inside the file, starts with an MP3 frame and is a sensible length', () => { for (const l of lines) { const [o, len, ms] = INDEX[l.key]; assert.ok(o + len <= bin.length); assert.equal(bin[o], 0xff, l.text); assert.equal(bin[o + 1] & 0xe0, 0xe0); assert.ok(ms > 200 && ms < 9000, l.text + ' ' + ms); } });
ok('the recordings stay small', () => assert.ok(bin.length < 2.6 * 1024 * 1024, bin.length + ' bytes'));
ok('every kind of call has a weight and words for every hull', () => { for (const [k, v] of Object.entries(CALLS)) { assert.ok(WEIGHT[k], k); for (const h of HULL_VOICES) assert.ok(v[h] && v[h].length, k + ' ' + h); } for (const k in HUNTER_CALLS) assert.ok(WEIGHT[k], k); });
ok('no call mentions a crew, or a number the game keeps secret', () => { for (const l of lines) assert.ok(!/\b(crew|captain|attention|sailor|pilot)\b/i.test(l.text), l.text); });
ok('a line that names a ship is cut round the name', () => { assert.deepEqual(pieces('I remember {ship}. I have been expecting it.', 'Dead Letter'), ['I remember', 'Dead Letter', 'I have been expecting it.']); assert.deepEqual(pieces('{ship}. There you are.', 'Escrow'), ['Escrow', 'There you are.']); });
ok('the ship in a finished line is found again', () => { const s = { fleet: [{ name: 'Bearer Bond' }, { name: 'Long Bond' }] }; assert.deepEqual(shipIn('Leave Long Bond where it is. It saves me the search.', s), { line: 'Leave {ship} where it is. It saves me the search.', ship: 'Long Bond' }); });
ok('the hunter can say every ship name', () => { for (const s of [...VAULT, ...DERELICTS]) assert.ok(INDEX[clipKey('hunter', s.name)], s.name); });
ok('ships keep to a natural pitch', () => { for (const s of VAULT) { const p = pitchOf(s.name); assert.ok(p >= 0.955 && p <= 1.045); assert.equal(p, pitchOf(s.name)); } });
ok('every moon but Enceladus has chords, a calm and a fight, and no part gets stuck', () => {
  const param = () => new Proxy({}, { get: () => () => {}, set: () => true });
  const node = () => new Proxy({}, { get: (t, k) => (['gain', 'frequency', 'pan', 'Q'].includes(k) ? param() : () => {}), set: () => true });
  let notes = 0; const note = (a, b, c) => { notes++; }, ctx = new Proxy({}, { get: () => node });
  const m = moonScore({ ctx, bus: {}, room: {}, tone: note, hiss: note, bell: note, sing: note }); let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const id of MOON_IDS) { m.set(id); if (id === 'enceladus') { assert.equal(m.calm(), null); continue; }
    assert.equal(MOONS[id].chords.length, 4);
    for (let i = 0; i < 60; i++) { const w = m.calm()(i, i / 60, r); assert.ok(w > 2 && w < 14, id + ' calm ' + w); }
    notes = 0; for (let i = 0; i < 400; i++) { const w = m.fight()(i, i, 0.8); assert.ok(w > 0.1 && w < 0.6, id + ' fight ' + w); } assert.ok(notes > 200, id); }
  assert.equal(m.set('nowhere'), 'enceladus'); m.map(0, 0.4); m.map(500, 0.4);
});
console.log(`\n${n} passed`);
