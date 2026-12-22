import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd } from '../src/sim.js';
import { BEARINGS, scale } from '../src/geo.js';
const round = +process.argv[2] || 3, known = process.argv[3] !== 'unknown', ids = (process.argv[4] || 'margin,escrow,bylaw,audit').split(',');
const forms = { overColony: s => B.autoPlace(s, G.colonyDir()), awayFromColony: s => B.autoPlace(s, scale(G.colonyDir(), -1)), faceWave: s => B.autoPlace(s, BEARINGS[s.wave.approach].dir) };
for (const [name, fn] of Object.entries(forms)) {
  let w = 0, cd = 0; const N = 100;
  for (let i = 1; i <= N; i++) {
    const s = G.newRun(i); s.colony.known = known; s.round = 5; s.flux = 99; s.offers = ids.slice(); for (const id of ids) G.pull(s, id); s.round = round; G.buildWave(s);
    fn(s); const b = G.startFight(s).battle; runToEnd(b); if (b.result === 'win') w++; cd += b.colonyDamage;
  }
  console.log(name.padEnd(15), w + '%', 'colony dmg', Math.round(cd / N));
}
