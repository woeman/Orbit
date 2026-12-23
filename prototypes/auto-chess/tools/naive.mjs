import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd, rng } from '../src/sim.js';
const N = 100; let won = 0, exp = 0; const rw = Array(8).fill(0);
for (let i = 1; i <= N; i++) {
  const s = G.newRun(i); const r = rng(i * 77);
  while (s.phase !== 'over') { B.smartPrep(s); const f = G.startFight(s); runToEnd(f.battle); G.resolveFight(s, f.battle); if (f.battle.result === 'win') rw[s.history.length - 1]++; if (s.phase === 'salvage') G.pickSalvage(s, Math.floor(r() * 3)); if (s.phase === 'event' && !G.pickEvent(s, 1).ok) G.pickEvent(s, 0); }
  if (s.over.won) won++; exp += s.exposure;
}
console.log('smart prep, random salvage: survive', won + '%', 'avgExp', exp / N, 'round wins', rw.join(' '));
