// Press on: node test-chase.mjs
import fs from 'node:fs';
import * as G from './src/game.js';
import * as B from './src/bot.js';
import * as C from './src/chase.js';
import { runToEnd, battleHash } from './src/sim.js';
import { STRIPES_MAX } from './src/data.js';
import { playRun } from './tools/play.mjs';
let n = 0, bad = 0; const ok = (name, v, more = '') => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name + (more ? '  (' + more + ')' : '')); };
const X = { b: 1, s: 1, f: 1, o: 1, c: 1 };
let offers = 0, wrong = 0, wins = 0, losses = 0, stripesOk = true, expOk = true, hullOk = true, same = true, spent = true, over = 0, early = 0, last = 0, high = 0, colonyOk = true, text = '';
for (let seed = 1; seed <= 40; seed++) {
  const s = G.newRun(seed, seed % 3 ? 'standard' : 'relentless', { ...X });
  while (s.phase !== 'over') {
    B.smartPrep(s); const f = G.startFight(s).battle; runToEnd(f); G.resolveFight(s, f);
    if (s.chase) {
      offers++; if (f.result !== 'win') wrong++; if (s.round < 3) early++; if (s.round >= 8) last++;
      text += C.namesOf(s.chase) + ' ';
      const copy = JSON.parse(JSON.stringify(s)), left = s.chase.fit, was = s.exposure, col = s.colony.hp, ranks = new Map(s.fleet.map(x => [x.uid, x.rank || 0]));
      const b = G.startChase(s).battle; if (b.orders.energy !== f.orders.energy) spent = false;
      for (const u of b.units) if (u.side === 0) { const w = left.find(x => x.uid === u.uid); if (!w || Math.abs(u.hp - u.maxHp * w.frac) > 1) hullOk = false; }
      runToEnd(b); const again = runToEnd(G.startChase(copy).battle); if (battleHash(b) !== battleHash(again)) same = false;
      const c = G.settleChase(s, b).entry.chase; c.won ? wins++ : losses++;
      if (s.colony.hp !== col) colonyOk = false;
      if (s.exposure !== Math.min(100, was + c.gained) || (!c.won && c.gained < 3 && s.exposure < 100)) expOk = false;
      for (const x of s.fleet) { const up = (x.rank || 0) - ranks.get(x.uid), alive = b.units.some(u => u.uid === x.uid && u.alive); if (up !== (c.won && alive && ranks.get(x.uid) < STRIPES_MAX ? 1 : 0)) stripesOk = false; high = Math.max(high, x.rank || 0); }
      if (!c.won && s.phase !== 'over' && s.salvage.length) wrong++; if (s.phase === 'over') over++; else if (s.phase !== 'salvage' || s.chase || G.startChase(s).ok) wrong++;
    }
    if (s.phase === 'salvage') B.smartSalvage(s);
  }
}
ok('an offer comes only after a wave is stopped, and only once', offers > 80 && !wrong, offers + ' offers');
ok('never before round 3 or in the last round', !early && !last);
ok('it can be won and lost', wins > 10 && losses > 10, wins + ' won, ' + losses + ' lost');
ok('ships go in with the hull they had left', hullOk);
ok('Energy left for orders carries over', spent);
ok('only ships still flying after a win earn a stripe, up to three', stripesOk && high === STRIPES_MAX);
ok('Exposure is what the report says', expOk, over + ' runs ended there');
ok('the colony is never touched', colonyOk);
ok('the same chase plays out the same way', same);
ok('no offer with the switch off, or in the war', (() => { for (let i = 1; i <= 6; i++) { const { s } = playRun(i, 'smart', 'standard', { b: 1, f: 1, o: 1 }); if (s.chase || s.fleet.some(f => f.rank)) return false; } return !playRun(3, 'smart', 'standard', { ...X, moon: 'iapetus' }).s?.chase; })());
ok('the tail is named in plain words', /^(a|\d) \w/.test(text) && !/undefined|NaN/.test(text));
{ let two = 0, none = 0, fine = true; for (let seed = 1; seed <= 25; seed++) { const s = G.newRun(seed, 'standard', { ...X }); while (s.phase !== 'over' && s.round < 6) { B.smartPrep(s); const f = G.startFight(s).battle; runToEnd(f); G.resolveFight(s, f); if (s.phase !== 'salvage') break; const was = s.round;
    if (!s.chase) { G.pickSalvage(s, 0); if (s.round !== was + 1) fine = false; continue; }
    const c = G.startChase(s).battle; runToEnd(c); G.settleChase(s, c); if (s.phase !== 'salvage') break; const re = JSON.parse(JSON.stringify(s)); s.salvage = re.salvage;
    if (c.result === 'win') { two++; G.pickSalvage(s, 0); if (s.round !== was || s.salvage.length !== 2) fine = false; G.pickSalvage(s, 0); } else { none++; if (s.salvage.length) fine = false; G.pickSalvage(s, 0); }
    if (s.round !== was + 1 || s.salvageTwice) fine = false; } }
  ok('a win pays two pieces of salvage, a loss none, and the run goes on', fine && two > 5 && none > 2, two + ' and ' + none); }
const src = fs.readFileSync(new URL('./src/chase.js', import.meta.url), 'utf8');
ok('no clock and no Math.random', !/Math\.random\(|Date\./.test(src));
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
