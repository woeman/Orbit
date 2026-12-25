// Makes the tournament's winners equally dangerous, then rewrites the casebook:
//   node tools/even-minds.mjs [target harm]
// Left alone, the strongest would hunt everybody. The stronger ones get smaller
// waves instead (never bigger than the level allows), so the hunter's choice
// depends on who it is facing.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import * as H from '../src/hunter.js';
import { runToEnd } from '../src/sim.js';
import { STYLE_IDS, playStyle } from './players.mjs';

if (!isMainThread) parentPort.postMessage(workerData.map(j => { const x = playStyle({ G, B, runToEnd }, j.seed, j.player, 'standard', j.mind, H.buildWave, s => { const f = H.features(H.habits(s.memory)); return H.FEATURES.map(k => f[k]); }); return { m: j.m, k: j.k, z: j.z, harm: x.harm, feats: x.feats }; }));
else {
  const file = new URL('../src/hunter-minds.json', import.meta.url), D = JSON.parse(fs.readFileSync(file)), players = JSON.parse(fs.readFileSync(new URL('./players-bred.json', import.meta.url)));
  const T = os.availableParallelism(), avg = a => a.reduce((x, y) => x + y, 0) / a.length, kinds = STYLE_IDS.flatMap(k => [[k + 0, players[k][0]], [k + 1, players[k][1]]]);
  const play = async jobs => (await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % T === t) }).on('message', ok).on('error', no))))).flat();
  const jobs = (sizes, N, from) => D.minds.flatMap((mind, m) => sizes[m].flatMap(z => kinds.flatMap(([k, player]) => Array.from({ length: N }, (_, q) => ({ m, k, z, player, mind: { ...mind, g: { ...mind.g, size: z } }, seed: from + q })))));
  const SIZES = [0.7, 0.8, 0.9, 1];
  const curve = await play(jobs(D.minds.map(() => SIZES), 8, 700000)), at = (m, z) => avg(curve.filter(x => x.m === m && x.z === z).map(x => x.harm));
  const goal = +process.argv[2] || Math.min(...D.minds.map((_, m) => at(m, 1)));
  D.minds.forEach((mind, m) => { // where the harm curve crosses the goal
    let z = 1; for (let i = SIZES.length - 1; i > 0; i--) { const [a, b] = [at(m, SIZES[i - 1]), at(m, SIZES[i])]; if (b >= goal) z = a >= goal ? SIZES[i - 1] : SIZES[i - 1] + (goal - a) / (b - a) * (SIZES[i] - SIZES[i - 1]); else break; }
    mind.g.size = +Math.min(1, z).toFixed(3); console.log(mind.id.padEnd(9), SIZES.map(q => q + ': ' + at(m, q).toFixed(3)).join('  '), ' size', mind.g.size);
  });
  const res = await play(jobs(D.minds.map(x => [x.g.size]), 24, 800000));
  D.cases = kinds.map(([k]) => { const f = res.filter(x => x.k === k).flatMap(x => x.feats); return { who: k, f: H.FEATURES.map((_, j) => +avg(f.map(x => x[j])).toFixed(2)), harm: D.minds.map((_, m) => +avg(res.filter(x => x.m === m && x.k === k).map(x => x.harm)).toFixed(3)) }; });
  fs.writeFileSync(file, JSON.stringify(D, null, 1) + '\n');
  console.log('\n' + 'player'.padEnd(11), D.minds.map(m => m.id.padEnd(9)).join(''));
  for (const c of D.cases) console.log(c.who.padEnd(11), c.harm.map((h, i) => (h.toFixed(3) + (h === Math.max(...c.harm) ? '*' : '')).padEnd(9)).join(''), H.FEATURES.map((k, i) => k + ' ' + c.f[i]).join(' '));
  console.log('all'.padEnd(11), D.minds.map((_, m) => avg(D.cases.map(c => c.harm[m])).toFixed(3).padEnd(9)).join(''), 'best for each', avg(D.cases.map(c => Math.max(...c.harm))).toFixed(3));
}
