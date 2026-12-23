// Plays one whole run with a bot. Shared by the sweep and the tests.
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd } from '../src/sim.js';
export function playRun(seed, style) {
  const s = G.newRun(seed);
  const rounds = [];
  while (s.phase !== 'over') {
    if (style === 'smart') B.smartPrep(s);
    else if (style === 'beginner') B.beginnerPrep(s);
    else if (style === 'screen') B.screenPrep(s);
    else if (style === 'ambush') B.ambushPrep(s);
    else if (style === 'dive') B.divePrep(s);
    else if (style === 'heavy') B.heavyPrep(s);
    else if (style === 'titan') B.titanPrep(s);
    else if (style === 'mixed') B.mixedPrep(s);
    else if (style === 'repeat') B.repeatPrep(s, 0);
    else if (style === 'varied') B.variedPrep(s);
    else if (style === 'random') B.randomPrep(s);
    else if (style === 'idle') { if (s.round === 1) B.repeatPrep(s, 0); }
    const f = G.startFight(s);
    if (!f.ok) { s.phase = 'over'; s.over = { won: false, why: f.msg }; break; }
    runToEnd(f.battle);
    G.resolveFight(s, f.battle);
    rounds.push(f.battle.result);
    if (s.phase === 'salvage') {
      if (style === 'beginner') {
        G.pickSalvage(s, 0);
        if (s.phase === 'event' && !G.pickEvent(s, 1).ok) G.pickEvent(s, 0);
      } else B.smartSalvage(s);
    }
  }
  return { s, rounds };
}
