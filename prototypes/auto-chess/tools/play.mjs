// Plays one whole run with a bot. Shared by the sweep and the tests.
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd } from '../src/sim.js';
export function playRun(seed, style, level) {
  const s = G.newRun(seed, level);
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
    runToEnd(f.battle);
    G.resolveFight(s, f.battle);
    rounds.push(f.battle.result);
    if (s.phase === 'salvage') B.smartSalvage(s);
  }
  return { s, rounds };
}
