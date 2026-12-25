// Suggests a damage multiplier for every ship so none is a trap or a must-buy:
// node tools/tune.mjs [seeds] [passes] [ids]. It aims each ship at the same edge over a
// plain ship of its hull and role, and prints the numbers. It edits nothing.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { SIGNATURES } from '../src/ships.js';
import { fight, JOBS } from './worth.mjs';

const TARGET = 0.03, LOWER = { petty: 0, letter: 0.01 }; // these two also earn Flux
const mean = (id, k, n) => { const j = JOBS['ship ' + id]; let t = 0; for (let i = 1; i <= n; i++) t += fight(i + 500, j.lv, j[k]).margin / n; return t; };
if (!isMainThread) {
  const { ids, n, passes, muls } = workerData;
  for (const id in muls) SIGNATURES[id].mul = muls[id];
  parentPort.postMessage(ids.map(id => {
    const off = mean(id, 'off', n), g = SIGNATURES[id], aim = LOWER[id] ?? TARGET;
    let best = [9, g.mul, 0];
    for (let p = 0; p < passes; p++) {
      const edge = mean(id, 'on', n) - off;
      if (Math.abs(edge - aim) < Math.abs(best[0])) best = [edge - aim, g.mul, edge];
      g.mul = +Math.min(1.5, Math.max(0.7, g.mul * (1 - 1.6 * (edge - aim)))).toFixed(2);
    }
    g.mul = muls[id];
    return { id, mul: best[1], edge: best[2] };
  }));
} else {
  const n = +process.argv[2] || 60, passes = +process.argv[3] || 5, T = Math.max(1, os.availableParallelism() - 1);
  const ids = Object.keys(SIGNATURES).filter(i => !process.argv[4] || process.argv[4].split(',').includes(i)), muls = Object.fromEntries(Object.keys(SIGNATURES).map(i => [i, SIGNATURES[i].mul]));
  const out = (await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { ids: ids.filter((_, i) => i % T === t), n, passes, muls } }).on('message', ok).on('error', no))))).flat();
  for (const o of out.sort((a, b) => a.edge - b.edge)) console.log(o.id.padEnd(12), 'mul', o.mul, ' edge', (100 * o.edge).toFixed(1));
}
