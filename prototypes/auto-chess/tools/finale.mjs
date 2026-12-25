// Does the last wave matter? Plays seven rounds well, then sends one ship to the last fight.
// node tools/finale.mjs [seeds] [last-fight colony limit] [Exposure for losing it]
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd } from '../src/sim.js';
import { LEVELS, RULES } from '../src/data.js';
const N = +process.argv[2] || 60; 
for (const level of Object.keys(LEVELS)) {
  if (+process.argv[3]) LEVELS[level].lastFight = +process.argv[3];
  if (+process.argv[4]) RULES.exposure.bossLossBase = +process.argv[4];
  const r = { smart: 0, casual: 0, surrender: 0 };
  for (const style of Object.keys(r)) for (let i = 1; i <= N; i++) {
    const s = G.newRun(i, level);
    while (s.phase !== 'over') {
      (style === 'casual' ? B.casualPrep : B.smartPrep)(s);
      if (style === 'surrender' && s.wave.boss) for (const f of G.deployed(s).slice(1)) G.unplace(s, f.uid);
      const f = G.startFight(s); runToEnd(f.battle); G.resolveFight(s, f.battle);
      if (s.phase === 'salvage') B.smartSalvage(s);
    }
    r[style] += s.over.won;
  }
  console.log(level.padEnd(10), Object.entries(r).map(([k, v]) => k + ' ' + Math.round(100 * v / N) + '%').join('  '));
}
