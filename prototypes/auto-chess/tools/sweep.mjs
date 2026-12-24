// Balance sweep across every core: node tools/sweep.mjs [seeds] [bots] [level]
// e.g. node tools/sweep.mjs 1000 smart,casual standard
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { playRun } from './play.mjs';
import { RULES, COLONY } from '../src/data.js';

// Try numbers without editing the data: TUNE='{"rules":{"waveBudget":[...]}}' node tools/sweep.mjs
const T0 = JSON.parse(process.env.TUNE || '{}');
for (const [k, v] of Object.entries(T0.rules || {})) RULES[k] = Array.isArray(v) || typeof v !== 'object' ? v : { ...RULES[k], ...v };
Object.assign(COLONY, T0.colony || {});

const blank = () => ({ n: 0, won: 0, clean: 0, exp: 0, last: 0, colony: 0, fell: 0, secs: 0, fights: 0, rw: Array(8).fill(0), rn: Array(8).fill(0), plans: {} });
function run(style, level, from, to) {
  const o = blank();
  for (let i = from; i <= to; i++) {
    const { s, rounds } = playRun(i, style, level);
    o.n++; if (s.over.won) { o.won++; if (rounds.at(-1) === 'win') o.clean++; } else { if (s.colony.hp <= 0) o.fell++; }
    o.exp += s.exposure; o.last += rounds.length; o.colony += s.colony.hp;
    rounds.forEach((r, k) => { o.rn[k]++; if (r === 'win') o.rw[k]++; });
    for (const h of s.history) { o.secs += h.seconds; o.fights++; const p = o.plans[h.plan] || (o.plans[h.plan] = [0, 0]); p[0]++; if (h.result === 'win') p[1]++; }
  }
  return o;
}
if (!isMainThread) parentPort.postMessage(workerData.jobs.map(j => ({ style: j.style, o: run(j.style, workerData.level, j.from, j.to) })));
else {
  const N = +process.argv[2] || 300, styles = (process.argv[3] || 'smart,casual,varied,repeat,random,idle').split(','), level = process.argv[4] || 'standard';
  const T = Math.max(1, os.availableParallelism() - 1), size = Math.ceil(N / T);
  const res = (await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => {
    const jobs = styles.map(style => ({ style, from: t * size + 1, to: Math.min(N, (t + 1) * size) })).filter(j => j.from <= j.to);
    new Worker(new URL(import.meta.url), { workerData: { jobs, level } }).on('message', ok).on('error', no);
  })))).flat();
  for (const st of styles) {
    const a = blank();
    for (const { o } of res.filter(r => r.style === st)) {
      for (const k of ['n', 'won', 'clean', 'exp', 'last', 'colony', 'fell', 'secs', 'fights']) a[k] += o[k];
      for (let i = 0; i < 8; i++) { a.rw[i] += o.rw[i]; a.rn[i] += o.rn[i]; }
      for (const [p, [x, y]] of Object.entries(o.plans)) { const q = a.plans[p] || (a.plans[p] = [0, 0]); q[0] += x; q[1] += y; }
    }
    const pc = (x, y) => (y ? Math.round(100 * x / y) + '%' : '-');
    console.log(st.padEnd(7), 'survive', pc(a.won, a.n).padEnd(4), 'clean', pc(a.clean, a.n).padEnd(4), 'colony fell', pc(a.fell, a.n).padEnd(4), 'rounds', (a.last / a.n).toFixed(1), 'exposure', Math.round(a.exp / a.n),
      '| wins', a.rw.map((w, k) => pc(w, a.rn[k])).join(' '), '| fight', Math.round(a.secs / a.fights) + 's', '| plans', Object.entries(a.plans).map(([p, [x, y]]) => p + ' ' + pc(y, x)).join(', '));
  }
}
