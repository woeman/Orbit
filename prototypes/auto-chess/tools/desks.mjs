// What are the desk bonuses worth? node tools/desks.mjs [seeds]
// Desks: a round 6 fleet of that desk's own ships, with the bonus off, at two and at three.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { createBattle, runToEnd } from '../src/sim.js';
import { VAULT, DERELICTS } from '../src/data.js';
import { DESK_ORDER, deskOf } from '../src/ships.js';

const ALL = [...VAULT, ...DERELICTS];
function fight(seed, desk, tier) {
  const s = G.newRun(seed); s.round = 6; s.colony.known = true;
  s.memory = [{ round: 1, seen: 2, roles: { picket: 1, lance: 1, shade: 0, harrier: 0 }, highFrac: 0.5, hiddenFrac: 0, big: 0, small: 0, sideStrength: Array(8).fill(2), approach: 0 }];
  G.buildWave(s);
  // Three ships of the desk, picked by seed, and two from anywhere else.
  const pick = (list, n, k) => list.map((v, i) => [(seed * 7 + i * (k + 3)) % 31, v]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  const small = ALL.filter(v => v.hull !== 'titan' && v.hull !== 'battleship');
  const ids = [...pick(small.filter(v => deskOf(v) === desk), 3, 1), ...pick(small.filter(v => deskOf(v) !== desk), 2, 5)];
  s.fleet = ids.map((v, i) => ({ uid: i + 1, id: v.id, power: v.power, name: v.name, hull: v.hull, roles: v.roles.slice(), refits: [], damaged: false, placed: null, fresh: true, survived: 0, lastCell: null }));
  s.scanned = true; B.autoPlace(s, B.faceDir(s));
  const b = createBattle(G.battleSpecs(s), seed * 7919, { approachDir: G.approachDirOf(s), colonyKnown: true, focus: true });
  for (const d in b.desk) b.desk[d] = d === desk ? tier : 0;
  runToEnd(b);
  const share = sd => { const u = b.units.filter(x => x.side === sd && !x.fixed && !(x.dormant && x.hatchOf)); return u.reduce((t, x) => t + (x.alive ? x.hp : 0), 0) / u.reduce((t, x) => t + x.maxHp, 0); };
  return [share(0) - share(1), b.result === 'win' ? 1 : 0];
}
if (!isMainThread) parentPort.postMessage(workerData.desks.map(d => [d, [0, 1, 2].map(t => { const r = [0, 0]; for (let i = 1; i <= workerData.n; i++) { const f = fight(i, d, t); r[0] += 100 * f[0] / workerData.n; r[1] += 100 * f[1] / workerData.n; } return r; })]));
else {
  const n = +process.argv[2] || 300, T = Math.max(1, os.availableParallelism() - 1);
  const out = (await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { n, desks: DESK_ORDER.filter((_, i) => i % T === t) } }).on('message', ok).on('error', no))))).flat();
  for (const [d, r] of out) console.log(d.padEnd(12), 'margin', r.map(x => x[0].toFixed(1).padStart(6)).join(' '), '| win', r.map(x => x[1].toFixed(0) + '%').join(' '), '(none, two, three)');
}
