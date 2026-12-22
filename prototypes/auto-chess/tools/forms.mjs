import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd } from '../src/sim.js';
import { BOARD, BEARINGS, dot, LOW, HIGH } from '../src/geo.js';
import { rng } from '../src/sim.js';
const round = +process.argv[2] || 3, ids = (process.argv[3] || 'margin,escrow,bylaw,audit').split(',');
const forms = {
  face: s => B.autoPlace(s, BEARINGS[s.wave.approach].dir),
  away: s => B.autoPlace(s, BEARINGS[s.wave.approach].dir.map(x => -x)),
  side: s => { const a = BEARINGS[s.wave.approach].dir; B.autoPlace(s, [a[2], a[0], a[1]].map((x, i) => x)); },
  farLow: s => { const a = BEARINGS[s.wave.approach].dir; const far = BOARD.map(c => c.id).sort((x, y) => dot(BOARD[x].dir, a) - dot(BOARD[y].dir, a)); s.fleet.forEach((f, i) => G.place(s, f.uid, LOW, far[i])); },
  random: s => { const r = rng(s.seed * 7 + 1); for (const f of s.fleet) for (let k = 0; k < 30; k++) if (G.place(s, f.uid, r() < .5 ? LOW : HIGH, Math.floor(r() * 42)).ok) break; },
  allHighFront: s => { const a = BEARINGS[s.wave.approach].dir; const fr = BOARD.map(c => c.id).sort((x, y) => dot(BOARD[y].dir, a) - dot(BOARD[x].dir, a)); s.fleet.forEach((f, i) => G.place(s, f.uid, HIGH, fr[i])); },
};
for (const [name, fn] of Object.entries(forms)) {
  let w = 0, exp = 0; const N = 100;
  for (let i = 1; i <= N; i++) {
    const s = G.newRun(i); s.round = round; G.buildWave(s); s.flux = 99; s.offers = ids.slice();
    for (const id of ids) G.pull(s, id);
    fn(s);
    const b = G.startFight(s).battle; runToEnd(b);
    if (b.result === 'win') w++; exp += b.survey;
  }
  console.log(name.padEnd(13), w + '%', 'survey', (exp / N).toFixed(0));
}
