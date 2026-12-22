import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd, step } from '../src/sim.js';
import { BOARD, BEARINGS, dot } from '../src/geo.js';
const seed = +process.argv[2] || 2, flip = process.argv[3] === 'away';
const s = G.newRun(seed); s.round = +(process.argv[4] || 3); G.buildWave(s); s.flux = 99;
s.offers = ['margin', 'escrow', 'ledger', 'bylaw', 'audit'];
for (const id of ['margin', 'escrow', 'ledger', 'bylaw', 'audit']) G.pull(s, id);
const a = BEARINGS[s.wave.approach].dir;
B.autoPlace(s, flip ? a.map(x => -x) : a);
const b = G.startFight(s).battle;
const z = u => { const c = dot(BOARD[u.cell].dir, a); return (u.shell === 0 ? 'L' : u.shell === 1 ? 'H' : 'A') + (c > 0.35 ? 'f' : c < -0.35 ? 'u' : 'm'); };
let shots = [0, 0];
while (!b.over) {
  step(b);
  for (const e of b.events) if (e.type === 'fire') shots[b.units.find(u => u.uid === e.from).side]++;
  if (b.tick % 30 === 0 || b.over) console.log((b.tick / 10).toFixed(0).padStart(3) + 's', b.units.filter(u => u.alive).map(u => (u.side ? 'h' : 'A') + u.name.slice(0, 5) + ':' + z(u) + ':' + u.hp + (u.cloaked ? '~' : '')).join(' '), 'shots', shots.join('/'), 'survey', b.survey.toFixed(0));
}
console.log(b.result, b.why);
