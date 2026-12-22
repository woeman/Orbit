import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd } from '../src/sim.js';
import { BOARD, BEARINGS, dot, LOW, HIGH } from '../src/geo.js';
const round = +process.argv[2] || 2, ids = (process.argv[3] || 'margin,escrow,ledger,hush').split(',');
for (const target of [-0.9, -0.35, 0, 0.5, 0.95]) {
  let w = 0;
  for (let i = 1; i <= 100; i++) {
    const s = G.newRun(i); s.round = 5; s.flux = 99; s.offers = ids.slice(); for (const id of ids) G.pull(s, id); s.round = round; G.buildWave(s);
    const a = BEARINGS[s.wave.approach].dir;
    for (const f of s.fleet) {
      const role = f.roles[0];
      if (role === 'shade') { const cells = BOARD.map(c => c.id).sort((x, y) => Math.abs(dot(BOARD[x].dir, a) - target) - Math.abs(dot(BOARD[y].dir, a) - target)); for (const c of cells) if (!G.occupant(s, LOW, c)) { G.place(s, f.uid, LOW, c); break; } }
      else { const { shell, cells } = B.formationCells(role, a); for (const c of cells) if (!G.occupant(s, shell, c)) { G.place(s, f.uid, shell, c); break; } }
    }
    const b = G.startFight(s).battle; runToEnd(b); if (b.result === 'win') w++;
  }
  console.log('shades at', target, w + '%');
}
