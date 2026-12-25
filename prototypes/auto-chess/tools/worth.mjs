// What is each ship, refit and doctrine really worth? node tools/worth.mjs [seeds]
// Fights a standard fleet with and without the thing being measured, over the
// same seeds. "margin" is our hull left minus theirs, as a share of each fleet.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { createBattle, runToEnd } from '../src/sim.js';
import { VAULT, DERELICTS, REFIT_ORDER, REFITS, HULLS } from '../src/data.js';

const BASE = { 1: ['lien', 'escrow'], 2: ['lien', 'escrow', 'bylaw', 'audit'], 3: ['lien', 'escrow', 'bylaw', 'audit', 'amort'] };
const ROUND = { 1: 3, 2: 5, 3: 7 };
const mk = (id, uid, over = {}) => { const v = [...VAULT, ...DERELICTS].find(x => x.id === id); return { uid, id, power: v.power, name: v.name, hull: v.hull, roles: v.roles.slice(), refits: [], damaged: false, placed: null, fresh: true, survived: 0, lastCell: null, ...over }; };
function fight(seed, level, extra) {
  const s = G.newRun(seed); s.round = ROUND[level]; s.colony.known = true;
  s.memory = [{ round: 1, seen: 2, roles: { picket: 1, lance: 1, shade: 0, harrier: 0 }, highFrac: 0.5, hiddenFrac: 0, big: 0, small: 0, sideStrength: Array(8).fill(2), approach: 0 }];
  G.buildWave(s);
  s.fleet = BASE[level].map((id, i) => mk(id, i + 1));
  extra(s);
  s.scanned = true;
  const cap = G.cap(s); s.round = 8; // room for the extra ship
  const dir = B.faceDir(s); B.autoPlace(s, dir); s.round = ROUND[level];
  const b = createBattle(G.battleSpecs(s), seed * 7919, { approachDir: G.approachDirOf(s), colonyKnown: true, focus: s.round >= 4 });
  for (const d in b.desk) b.desk[d] = 0; // the ship alone: desk bonuses are measured in tools/desks.mjs
  runToEnd(b);
  const share = sd => { const u = b.units.filter(x => x.side === sd && !x.fixed && !(x.dormant && x.hatchOf)); return u.reduce((t, x) => t + (x.alive ? x.hp : 0), 0) / u.reduce((t, x) => t + x.maxHp, 0); };
  return { win: b.result === 'win' ? 1 : 0, margin: share(0) - share(1), col: b.colonyDamage };
}
const JOBS = {
  ...Object.fromEntries([...VAULT, ...DERELICTS].map(v => ['ship ' + v.id, { lv: v.level || 2, on: s => s.fleet.push(mk(v.id, 9)), off: s => s.fleet.push(mk(v.id, 9, { power: 'none' })), none: () => {}, info: v }])),
  ...Object.fromEntries(REFIT_ORDER.flatMap(k => ['margin:picket', 'opening:lance', 'audit:shade', 'moving:harrier'].map(x => { const [id, role] = x.split(':'); return ['refit ' + k + ' on ' + role, { lv: 2, on: s => s.fleet.push(mk(id, 9, { power: 'none', hull: 'cruiser', refits: [k] })), off: s => s.fleet.push(mk(id, 9, { power: 'none', hull: 'cruiser' })), none: () => {} }]; }))),
};
export { fight, JOBS };
function measure(name, n) {
  const j = JOBS[name], r = { on: [0, 0, 0], off: [0, 0, 0], none: [0, 0, 0] };
  for (const k of ['on', 'off', 'none']) for (let i = 1; i <= n; i++) { const f = fight(i, j.lv, j[k]); r[k][0] += f.win / n; r[k][1] += f.margin / n; r[k][2] += f.col / n; }
  return { name, r };
}
if (!isMainThread && workerData.names) parentPort.postMessage(workerData.names.map(x => measure(x, workerData.n)));
else if (isMainThread && process.argv[1].endsWith('worth.mjs')) {
  const n = +process.argv[2] || 80, names = Object.keys(JOBS).filter(k => !process.argv[3] || k.includes(process.argv[3])), T = Math.max(1, os.availableParallelism() - 1);
  const out = (await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { n, names: names.filter((_, i) => i % T === t) } }).on('message', ok).on('error', no))))).flat();
  const pc = x => (100 * x).toFixed(0).padStart(4);
  const show = (title, list) => { console.log('\n' + title); for (const o of list) console.log(o.name.padEnd(28), o.tag.padEnd(18), 'power', pc(o.p), ' | ship over nothing', pc(o.s), ' per Flux', o.pf.toFixed(1).padStart(5), '| win', pc(o.r.on[0]), '| colony', Math.round(o.r.on[2] - o.r.off[2])); };
  const rows = out.map(({ name, r }) => { const v = JOBS[name].info, cost = v ? HULLS[v.hull].cost : REFITS[name.split(' ')[1]].cost; const p = r.on[1] - r.off[1], s = r.on[1] - r.none[1]; return { name, r, p, s, pf: 100 * (v ? s : p) / cost, tag: v ? 'L' + (v.level || 'S') + ' ' + v.hull : cost + ' Flux' }; });
  for (const l of ['L1', 'L2', 'L3', 'LS']) show('Ships ' + l + ' (points of margin)', rows.filter(r => r.tag.startsWith(l)).sort((a, b) => b.p - a.p));
  show('Refits', rows.filter(r => r.name.startsWith('refit')).sort((a, b) => b.pf - a.pf));
}
