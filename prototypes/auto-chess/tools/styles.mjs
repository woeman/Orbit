// How each player style fares, all in parallel: node tools/styles.mjs [seeds] [level] [older build's src folder]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { STYLES, STYLE_IDS, playStyle } from './players.mjs';

if (!isMainThread) {
  const { src, jobs, level } = workerData, load = f => import(pathToFileURL(path.resolve(src, f)).href);
  const [G, B, S] = await Promise.all(['game.js', 'bot.js', 'sim.js'].map(load)), out = [];
  for (const [id, seed] of jobs) {
    const { s, harm, won } = playStyle({ G, B, runToEnd: S.runToEnd }, seed, STYLES[id], level);
    out.push({ id, harm, won, plans: new Set(s.planLog).size, heard: s.history.reduce((t, e) => t + (e.heard || 0), 0), minds: s.minds || {}, exp: s.exposure, clean: s.history.filter(e => e.exposureDelta === 0).length / s.history.length });
  }
  parentPort.postMessage(out);
} else {
  const N = +process.argv[2] || 60, level = process.argv[3] || 'standard', src = process.argv[4] || new URL('../src', import.meta.url).pathname;
  const T = Math.max(1, os.availableParallelism()), jobs = STYLE_IDS.flatMap(id => Array.from({ length: N }, (_, i) => [id, 9000 + i]));
  const out = (await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { src, level, jobs: jobs.filter((_, i) => i % T === t) } }).on('message', ok).on('error', no))))).flat();
  const pc = x => Math.round(100 * x) + '%', avg = (a, f) => a.reduce((t, x) => t + f(x), 0) / a.length;
  for (const id of [...STYLE_IDS, 'all']) {
    const a = id === 'all' ? out : out.filter(x => x.id === id), minds = {};
    for (const x of a) for (const [k, m] of Object.entries(x.minds)) minds[k] = (minds[k] || 0) + m.n;
    const n = Object.values(minds).reduce((t, x) => t + x, 0);
    console.log(id.padEnd(9), 'survive', pc(avg(a, x => x.won)).padEnd(5), 'harm', avg(a, x => x.harm).toFixed(3), 'exposure', Math.round(avg(a, x => x.exp)), 'rounds with no Exposure', pc(avg(a, x => x.clean)), 'plans', avg(a, x => x.plans).toFixed(1), 'heard', avg(a, x => x.heard).toFixed(1), Object.entries(minds).map(([k, v]) => k + ' ' + pc(v / n)).join(' '));
  }
}
