// Plays one whole run with a bot. Shared by the sweep and the tests.
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd, step } from '../src/sim.js';
import * as C from '../src/chase.js';
import { advise, give } from '../src/orders.js';
// Fight to the end, with the planner giving orders if the run has them.
export function fightOut(b) { while (!b.over) { const id = advise(b); if (id) give(b, id); step(b); } return b; }
export function playRun(seed, style, level, x = process.env.X ? Object.fromEntries([...process.env.X].map(k => [k, 1])) : process.env.ORDERS ? { o: 1 } : null) {
  const s = G.newRun(seed, level, x);
  const rounds = [];
  while (s.phase !== 'over') {
    if (style === 'smart') B.smartPrep(s);
    else if (style === 'casual') B.casualPrep(s);
    else if (style === 'repeat') B.repeatPrep(s, 0);
    else if (style === 'varied') B.variedPrep(s);
    else if (style === 'random') B.randomPrep(s);
    else if (style === 'idle') { if (s.round === 1) B.repeatPrep(s, 0); }
    const f = G.startFight(s);
    if (!f.ok) { s.phase = 'over'; s.over = { won: false, why: f.msg }; break; }
    if (G.ordersOn(s)) fightOut(f.battle); else runToEnd(f.battle);
    G.resolveFight(s, f.battle);
    rounds.push(f.battle.result);
    if (s.chase && (process.env.CHASE === 'all' || (process.env.CHASE !== 'none' && C.worthIt(s)))) {
      const c = G.startChase(s); if (G.ordersOn(s)) fightOut(c.battle); else runToEnd(c.battle);
      G.settleChase(s, c.battle);
    }
    if (s.phase === 'salvage') B.smartSalvage(s);
  }
  return { s, rounds };
}
