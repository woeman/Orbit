// The show (src/watch): every scene can be reached and played by the rules, and
// has had its length measured.
import assert from 'node:assert';
import fs from 'node:fs';
import * as G from './src/game.js';
import * as Bot from './src/bot.js';
import * as War from './src/campaign/war.js';
import * as P from './src/watch/players.js';
import * as Draft from './src/rivals/draft.js';
import { fault } from './src/rivals/duel.js';
import { RIVALS } from './src/rivals/ladder.js';
import { STYLES, every, nameOf, scenesOf } from './src/watch/program.js';

const times = JSON.parse(fs.readFileSync(new URL('./src/watch/times.json', import.meta.url)));
let fights = 0, won = 0;
for (const [key, [sc]] of every()) {
  assert(times[key] > 2, 'not timed: ' + JSON.stringify(sc));
  if (sc.film || sc.paint) continue;
  if (sc.duel) { for (const id of sc.duel) assert.equal(fault(RIVALS[id].fleet), null); assert(Draft.start(Draft.newDraft(RIVALS[sc.duel[0]].fleet, { theirs: RIVALS[sc.duel[1]].fleet }, sc.seed)).ok); fights++; continue; }
  const w = sc.moon && War.newWar(sc.seed, sc.level || 'standard');
  const s = sc.moon ? G.newRun(War.seedFor(w, sc.moon), w.level, { ...War.runExtras(w, sc.moon), o: 1 }) : G.newRun(sc.seed, sc.level || 'standard', { b: 1, s: 1, f: 1, o: 1, ...(sc.x || {}) });
  assert(P.skipTo(s, sc.who, sc.from, sc), 'the run ends before round ' + sc.from + ': ' + JSON.stringify(sc));
  assert.equal(s.round, sc.from);
  if (sc.sights) { P.prep(s, sc.who, 'none'); assert(G.deployed(s).length >= 3); continue; }
  P.skipTo(s, sc.who, sc.to + 1, sc, (x, b) => { fights++; won += b.result === 'win'; });
  assert(s.history.length >= sc.to, 'the run stops short: ' + JSON.stringify(sc));
}
// The same style always adds up, whichever take it picks.
for (const st of Object.values(STYLES)) for (const r of [0, 0.5, 0.99]) for (const c of scenesOf(st, () => r)) for (const x of c.scenes) assert(times[nameOf(x, st)], 'no length for a take in ' + st.name);
assert(won < fights, 'a show with no lost fight is not much of a show');
console.log('show: ' + every().length + ' scenes, ' + fights + ' fights, ' + won + ' won. All reachable and timed.');
