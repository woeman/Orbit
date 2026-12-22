import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { step } from '../src/sim.js';
import { BOARD, BEARINGS, dot, LOW } from '../src/geo.js';
const seed = +process.argv[2] || 2, target = +process.argv[3], round = +(process.argv[4] || 2);
const s = G.newRun(seed); s.round = 5; s.flux = 99; s.offers = ['margin','escrow','ledger','hush']; for (const id of ['margin','escrow','ledger','hush']) G.pull(s, id); s.round = round; G.buildWave(s);
const a = BEARINGS[s.wave.approach].dir;
for (const f of s.fleet) { const role = f.roles[0];
  if (role === 'shade') { const cells = BOARD.map(c => c.id).sort((x, y) => Math.abs(dot(BOARD[x].dir, a) - target) - Math.abs(dot(BOARD[y].dir, a) - target)); for (const c of cells) if (!G.occupant(s, LOW, c)) { G.place(s, f.uid, LOW, c); break; } }
  else { const { shell, cells } = B.formationCells(role, a); for (const c of cells) if (!G.occupant(s, shell, c)) { G.place(s, f.uid, shell, c); break; } } }
const b = G.startFight(s).battle;
const z = u => { const c = dot(u.pos.map(x=>x/Math.hypot(...u.pos)), a); return (u.shell === 0 ? 'L' : u.shell === 1 ? 'H' : 'A') + c.toFixed(1); };
while (!b.over) { step(b);
  for (const e of b.events) if (e.type==='fire') { const f=b.units.find(u=>u.uid===e.from); if (f.roles[0]==='shade') console.log('   ', (b.tick/10).toFixed(1), f.name, '->', b.units.find(u=>u.uid===e.to).name, e.hit?e.dmg:'miss', e.tags.join()); }
  if (b.tick % 20 === 0 || b.over) console.log((b.tick / 10).toFixed(0).padStart(3) + 's', b.units.filter(u => u.alive).map(u => (u.side ? 'h' : 'A') + u.name.slice(0, 5) + ':' + z(u) + ':' + u.hp + (u.cloaked ? '~'+u.cloakLeft : '')).join(' ')); }
console.log(b.result);
