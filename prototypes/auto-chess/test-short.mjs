// The short run: node test-short.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd } from './src/sim.js';
import { SHORT, RULES, roundNo, roundCount, lastRound } from './src/data.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
const play = x => { const s = G.newRun(7, 'calm', x); while (s.phase !== 'over') { B.smartPrep(s); const b = G.startFight(s).battle; runToEnd(b); G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); } return s; };
{ const s = G.newRun(7, 'standard', { q: 1, s: 1 });
  ok('it opens as round 1 of 6', roundNo(s) === 1 && roundCount(s) === 6 && s.round === SHORT.from);
  ok('it starts with the Flux it skipped', s.flux === RULES.startFlux + SHORT.flux);
  ok('it starts with a whole fleet of berths', G.cap(s) === 4);
  ok('the vault comes before any strange sector', !s.sector);
  ok('the first wave is not the last', !s.wave.boss && lastRound(s) === 8);
  ok('the hunter can still remember you', (G.meetAgain(s, { runs: 1, memory: [] }), !!s.dossier)); }
{ const s = play({ q: 1 }); ok('it is six fights to the end', s.history.length === 6 && s.over.won && roundNo(s, s.history[0].round) === 1 && roundNo(s, s.history[5].round) === 6); }
{ const s = G.newRun(7, 'standard', { q: 1, daily: '2027-01-03' }); ok('a daily challenge is never short', s.round === 1 && !s.from); }
{ const s = G.newRun(7, 'standard', { o: 1 }); ok('a full run is as it was', s.round === 1 && roundNo(s) === 1 && roundCount(s) === 8 && !('from' in s)); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
