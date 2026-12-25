// Checks for the story layer: node test-story.mjs [runs]
// node test-story.mjs 200 odds none|first|last plays runs and prints how many survive.
import fs from 'node:fs';
import * as G from './src/game.js';
import * as B from './src/bot.js';
import * as Story from './src/story.js';
import * as T from './src/story-text.js';
import { runToEnd } from './src/sim.js';
import { VAULT, DERELICTS, REFITS } from './src/data.js';

let bad = 0;
const check = (name, cond, detail = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (detail ? '  (' + detail + ')' : '')); };

// Words.
const src = fs.readFileSync(new URL('./src/story-text.js', import.meta.url), 'utf8');
const strings = [];
(function walk(x) { if (typeof x === 'string') strings.push(x); else if (x && typeof x === 'object') Object.values(x).forEach(walk); })({ ...T });
check('Cosmic Attention never shows up', !/attention/i.test(src));
check('Australian spelling', !strings.some(l => /\b(color|gray|center|armor|harbor|favor|honor|realize|organiz|recogniz|defense|meters?|caliber)\w*\b/i.test(l)));
check('no em dashes', !strings.some(l => l.includes('—')));
const ids = [...VAULT, ...DERELICTS].map(v => v.id);
check('every ship has three lines of its own', ids.every(id => T.VOICES[id] && T.VOICES[id].length === 3), ids.filter(id => !T.VOICES[id]).join());
check('no line is used twice', new Set(Object.values(T.VOICES).flat()).size === Object.values(T.VOICES).flat().length);
check('ship lines are short enough for a phone', Object.values(T.VOICES).flat().every(l => l.length <= 64), Object.values(T.VOICES).flat().filter(l => l.length > 64).join(' | '));
check('every message but the first in Lisbon has a free answer', T.DISPATCHES.every(d => d.id === 'lisbon' || d.options.some(o => !o.needs && !(o.flux < 0) && !(o.exposure > 0) && !(o.colony < 0))));
check('every spare part exists', T.DISPATCHES.every(d => d.options.every(o => !o.part || REFITS[o.part])));

// Whole runs. `pick` chooses an answer from the ones allowed.
function play(seed, level, pick, story = true) {
  const s = G.newRun(seed, level), shown = [], notes = [];
  while (s.phase !== 'over') {
    if (story) {
      const d = Story.dispatchFor(s);
      if (d) {
        const again = JSON.stringify(Story.dispatchFor(s)) === JSON.stringify(d), before = JSON.stringify([s.wave, s.offers]);
        const can = d.options.map((o, i) => i).filter(i => d.options[i].can);
        const r = Story.answerDispatch(s, pick(can, seed + s.round, d));
        shown.push({ d, r, again, kept: before === JSON.stringify([s.wave, s.offers]), can: can.length });
      }
    }
    B.smartPrep(s);
    const f = G.startFight(s); runToEnd(f.battle);
    const e = G.resolveFight(s, f.battle).entry;
    if (story && s.phase === 'salvage') notes.push(Story.fieldNotes(s, e));
    if (s.phase === 'salvage') B.smartSalvage(s);
  }
  return { s, shown, notes, end: Story.ending(s, s.history.at(-1)) };
}
const N = +process.argv[2] || 120;
const first = c => c[0], last = c => c.at(-1), mixed = (c, n) => c[n % c.length];
if (process.argv[3] === 'odds') {
  const how = process.argv[4]; let w = 0;
  for (let i = 1; i <= N; i++) if (play(i, 'standard', how === 'last' ? last : first, how !== 'none').s.over.won) w++;
  console.log('survive on Standard, answers ' + how + ': ' + Math.round(100 * w / N) + '%');
  process.exit(0);
}
const a = [], kinds = {}, seen = new Set();
for (let i = 1; i <= N; i++) { const x = play(i, i % 2 ? 'standard' : 'relentless', mixed); a.push(x); kinds[x.end.kind] = (kinds[x.end.kind] || 0) + 1; x.shown.forEach(y => seen.add(y.d.id)); }
const all = a.flatMap(x => x.shown);
check('a message waits, unchanged, until it is answered', all.every(x => x.again));
check('answering never changes the wave or the vault', all.every(x => x.kept));
check('something can always be answered', all.every(x => x.can > 0 && x.r.ok));
check('every message turns up', seen.size === T.DISPATCHES.length, seen.size + ' of ' + T.DISPATCHES.length);
check('nothing prints undefined', !/undefined|\{[ab]\}|null/.test(JSON.stringify(a.map(x => [x.shown.map(y => [y.d.body, y.r.after]), x.notes.map(n => [n.sign || '', n.voices, n.news]), x.end]))));
check('no sign repeats in a run', a.every(x => { const l = x.notes.map(n => n.sign).filter(Boolean); return new Set(l).size === l.length; }));
{
  const n = a.flatMap(x => x.notes), bare = n.filter(x => !x.sign || !x.voices.length).length;
  check('nearly every fight has a sign and a voice', bare / n.length < 0.05, bare + ' of ' + n.length + ' without');
}
check('every ending turns up', Object.keys(kinds).length === Object.keys(T.ENDINGS).length, JSON.stringify(kinds));
check('the same seed tells the same story', JSON.stringify(play(7, 'standard', mixed)) === JSON.stringify(play(7, 'standard', mixed)));
{
  const s = G.newRun(3); delete s.story; s.round = 4;
  check('a run saved before the story still opens', !!Story.dispatchFor(s));
}

console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
