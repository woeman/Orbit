// Does learning pay? The same players against the hunter as it is, and with
// parts of its mind switched off: node tools/adapt.mjs [seeds]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import * as H from '../src/hunter.js';
import { HUNTER } from '../src/data.js';
import { runToEnd } from '../src/sim.js';
import { STYLE_IDS, playStyle } from './players.mjs';
const WAYS = ['whole mind', 'one mind only', 'no habits', 'no cells or grudges'];
const base = structuredClone(HUNTER.standard);
if (!isMainThread) parentPort.postMessage(workerData.map(j => {
  Object.assign(HUNTER.standard, base, j.w === 2 ? { learn: 0 } : j.w === 3 ? { ranged: 0, grudgeFrom: 99 } : {});
  const x = playStyle({ G, B, runToEnd }, j.seed, j.player, 'standard', j.w === 1 ? H.MINDS[j.seed % H.MINDS.length] : null, H.buildWave);
  return { w: j.w, id: j.id, harm: x.harm, won: x.won, minds: Object.keys(x.s.minds).length };
}));
else {
  const N = +process.argv[2] || 60, T = os.availableParallelism(), players = JSON.parse(fs.readFileSync(new URL('./players-bred.json', import.meta.url)));
  const jobs = WAYS.flatMap((_, w) => STYLE_IDS.flatMap(id => players[id].flatMap(player => Array.from({ length: N }, (_, i) => ({ w, id, player, seed: 400000 + i })))));
  const out = (await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % T === t) }).on('message', ok).on('error', no))))).flat();
  const avg = (a, f) => a.reduce((t, x) => t + f(x), 0) / a.length;
  WAYS.forEach((n, w) => { const a = out.filter(x => x.w === w), m = avg(a, x => x.harm), se = Math.sqrt(avg(a, x => (x.harm - m) ** 2) / a.length); console.log(n.padEnd(20), 'players survive', Math.round(100 * avg(a, x => x.won)) + '%', 'harm', m.toFixed(3), '+/-', (2 * se).toFixed(3), 'minds used a run', avg(a, x => x.minds).toFixed(1), STYLE_IDS.map(id => id + ' ' + avg(a.filter(x => x.id === id), x => x.harm).toFixed(2)).join(' ')); });
}
