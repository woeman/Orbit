// Balance of the replay extras, across every core:
//   node tools/replay.mjs [seeds] [level] [bot] [filter]
// Plays plain runs, then each sector, boss, charter and twist on its own, then
// everything together.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd } from '../src/sim.js';
import { SECTORS, chooseSector } from '../src/replay/sectors.js';
import { BOSSES } from '../src/replay/bosses.js';
import { CHARTERS } from '../src/replay/charters.js';
import { TWISTS } from '../src/replay/daily.js';
import { rng, hashStr } from '../src/sim.js';

// pick: 'random', or a sector id to cross every time one is offered.
export function playExtras(seed, level, bot, x, pick = 'random', twist) {
  const s = G.newRun(seed, level, x);
  const r = rng(hashStr(seed + ':pick'));
  while (s.phase !== 'over') {
    if (s.sector) {
      if (SECTORS[pick]) s.sector.options[0] = pick;
      chooseSector(s, s.sector.options[SECTORS[pick] ? 0 : Math.floor(r() * 2)]);
    }
    (bot === 'casual' ? B.casualPrep : B.smartPrep)(s);
    const f = G.startFight(s);
    if (!f.ok) { s.phase = 'over'; s.over = { won: false, why: f.msg }; break; }
    runToEnd(f.battle);
    G.resolveFight(s, f.battle);
    if (s.phase === 'salvage') B.smartSalvage(s);
  }
  return s;
}
// A day whose twist is this one, so a twist can be tried on any seed.
import { dailyFor } from '../src/replay/daily.js';
const dayFor = id => { for (let i = 0; i < 40; i++) { const k = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10); if (dailyFor(k).twist.id === id) return k; } };
const SETS = [['plain', null], ['sectors random', { s: 1 }], ...Object.keys(SECTORS).map(k => ['sector ' + k, { s: 1 }, k]),
  ['bosses 1 in 3', { b: 1 }], ...Object.keys(BOSSES).map(k => ['boss ' + k, { b: 1, boss: k }]),
  ...CHARTERS.slice(1).map(c => ['charter ' + c.id, { charter: c.id }]), ...TWISTS.map(t => ['twist ' + t.id, { daily: dayFor(t.id) }]),
  ['sectors and bosses', { s: 1, b: 1 }]];
if (!isMainThread) {
  const { jobs, level, bot } = workerData;
  parentPort.postMessage(jobs.map(([set, from, to]) => {
    const o = { set, n: 0, won: 0, exp: 0, sn: 0, sw: 0, bn: 0, bd: 0, last: 0, secs: 0 };
    for (let i = from; i <= to; i++) {
      const s = playExtras(i, level, bot, SETS[set][1], SETS[set][2]);
      o.n++; o.won += s.over.won; o.exp += s.exposure;
      for (const h of s.history) { if (h.sector) { o.sn++; o.sw += h.result === 'win'; o.secs += h.seconds; } if (h.boss) { o.bn++; o.bd += h.boss.down; } if (h.round === 8) o.last += h.result === 'win'; }
    }
    return o;
  }));
} else if (process.argv[1] === new URL(import.meta.url).pathname) {
  const N = +process.argv[2] || 200, level = process.argv[3] || 'standard', bot = process.argv[4] || 'smart', only = process.argv[5] || '';
  const T = os.availableParallelism(), list = [], step = Math.ceil(N / 4);
  SETS.forEach(([name], i) => { if (name.includes(only)) for (let f = 1; f <= N; f += step) list.push([i, f, Math.min(N, f + step - 1)]); });
  const got = (await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { jobs: list.filter((_, i) => i % T === t), level, bot } }).on('message', ok).on('error', no))))).flat();
  SETS.forEach(([name], i) => {
    const a = got.filter(o => o.set === i); if (!a.length) return;
    const sum = k => a.reduce((t, o) => t + o[k], 0), pc = (x, y) => Math.round(100 * x / y) + '%', n = sum('n');
    console.log(name.padEnd(20), 'survive', pc(sum('won'), n).padEnd(5), 'last wave', pc(sum('last'), n).padEnd(5), 'exposure', String(Math.round(sum('exp') / n)).padEnd(4), sum('sn') ? 'sector fights won ' + pc(sum('sw'), sum('sn')) + ' in ' + Math.round(sum('secs') / sum('sn')) + 's' : '', sum('bn') ? 'boss down ' + pc(sum('bd'), sum('bn')) + ' of ' + sum('bn') : '');
  });
}
