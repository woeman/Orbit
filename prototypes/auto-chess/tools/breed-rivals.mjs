// Breeds the rival commanders: hundreds of fleets a generation, thirteen ways of
// fighting side by side, each fleet marked by duels against the best of the others.
//   node tools/breed-rivals.mjs [generations] [bred.json]     about 5 minutes for 40
// Writes every champion along the way, with a rating each. Then
// tools/seat-rivals.mjs picks which of them sit on which rung.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import { outcome } from '../src/rivals/duel.js';
import { STYLES, randomFleet, vary, cross } from '../src/rivals/breed.js';
import { rng } from '../src/sim.js';

if (!isMainThread) parentPort.on('message', jobs => parentPort.postMessage(jobs.map(j => outcome(j[0], j[1], j[2]))));
else {
  const GENS = +process.argv[2] || 40, OUT = process.argv[3] || '/tmp/rivals-bred.json', ISLE = 16, KEEP = 5;
  const T = os.availableParallelism(), pool = Array.from({ length: T }, () => new Worker(new URL(import.meta.url)));
  const play = jobs => new Promise((ok, no) => {
    const out = new Array(jobs.length), size = Math.max(4, Math.ceil(jobs.length / (T * 8))); let next = 0, left = 0;
    const give = w => { if (next >= jobs.length) { if (!left) ok(out); return; } const at = next; next += size; left++; w.removeAllListeners('message'); w.once('message', m => { left--; m.forEach((v, i) => { out[at + i] = v; }); give(w); }); w.postMessage(jobs.slice(at, at + size)); };
    for (const w of pool) { w.removeAllListeners('error'); w.on('error', no); give(w); }
  });
  const r = rng(20261226), IDS = Object.keys(STYLES), t0 = Date.now(); let duels = 0, bred = 0;
  const born = f => { bred++; return { f, n: 0, m: 0 }; };
  const isle = Object.fromEntries(IDS.map(k => [k, Array.from({ length: ISLE }, () => born(randomFleet(k, r)))]));
  const everyday = Array.from({ length: 80 }, (_, i) => randomFleet(IDS[2 + i % (IDS.length - 2)], r)); // what a person might throw together
  const champs = Object.fromEntries(IDS.map(k => [k, isle[k][0].f])), hall = [], line = Object.fromEntries(IDS.map(k => [k, []]));
  // Fleets that borrow the same few ships as every other champion are marked down.
  const shared = (f, k) => f.reduce((t, x) => t + IDS.filter(o => o !== k && champs[o].some(y => y.id === x.id)).length, 0) / f.length;
  const fit = (h, k) => h.m - 0.012 * shared(h.f, k);
  for (let gen = 0; gen <= GENS; gen++) {
    const jobs = [], who = [];
    for (const k of IDS) {
      const foes = [...IDS.filter(o => o !== k).map(o => champs[o]), ...Array.from({ length: 4 }, () => (hall.length && r() < 0.8 ? hall : everyday)[Math.floor(r() * (hall.length || 80))] || everyday[0])];
      for (const h of isle[k]) foes.forEach((e, i) => { jobs.push([h.f, e, gen * 100 + i]); who.push(h); });
    }
    const res = await play(jobs); duels += jobs.length;
    const sum = new Map(); res.forEach((v, i) => { const x = sum.get(who[i]) || [0, 0]; x[0] += v; x[1]++; sum.set(who[i], x); });
    for (const [h, [a, n]] of sum) { h.n++; h.m += Math.max(0.3, 1 / h.n) * (a / n - h.m); }
    for (const k of IDS) {
      isle[k].sort((a, b) => fit(b, k) - fit(a, k));
      const top = isle[k].find(h => h.n >= 2) || isle[k][0];
      champs[k] = top.f; if (gen % 2 === 0) hall.push(top.f);
      if ([0, 1, 2, 4, 6, 9, 13, 20, 30, GENS].includes(gen)) line[k].push({ gen, f: top.f });
      if (gen === GENS) continue;
      const kept = isle[k].slice(0, KEEP), p = () => kept[Math.floor(r() * KEEP)].f;
      while (kept.length < ISLE) kept.push(born(r() < 0.06 ? randomFleet(k, r) : vary(r() < 0.35 ? cross(p(), p(), k, r) : p(), k, r, r() < 0.3 ? 2 : 1)));
      isle[k] = kept;
    }
    if (gen % 5 === 0) console.log('generation', gen, IDS.map(k => k + ' ' + isle[k][0].m.toFixed(2)).join('  '), Math.round((Date.now() - t0) / 1000) + 's');
  }
  // Other fleets each rival can turn to: the best left on its island that share no more than three ships.
  const books = Object.fromEntries(IDS.map(k => { const b = [champs[k]]; for (const h of isle[k]) if (b.length < 3 && b.every(f => f.filter(x => h.f.some(y => y.id === x.id)).length <= 4)) b.push(h.f); for (const l of line[k].slice().reverse()) if (b.length < 3 && b.every(f => f.filter(x => l.f.some(y => y.id === x.id)).length <= 3)) b.push(l.f); return [k, b]; }));
  // Everyone against everyone, twice, for a rating.
  const all = IDS.flatMap(k => line[k].map(l => ({ k, ...l }))), day = everyday.slice(0, 40), vs = [], at = [];
  all.forEach((a, i) => { day.forEach((e, q) => { vs.push([a.f, e, 7000 + q]); at.push([i, 'day']); }); all.forEach((c, j) => { if (c.gen === GENS && c.k !== a.k) for (let q = 0; q < 4; q++) { vs.push([a.f, c.f, 9000 + q]); at.push([i, 'top']); } }); });
  const res = await play(vs); duels += vs.length;
  all.forEach(a => { a.day = [0, 0]; a.top = [0, 0]; });
  res.forEach((v, n) => { const x = all[at[n][0]][at[n][1]]; x[0] += v > 0.5; x[1]++; });
  for (const a of all) for (const q of ['day', 'top']) a[q] = +(a[q][0] / a[q][1]).toFixed(3);
  fs.writeFileSync(OUT, JSON.stringify({ about: { generations: GENS, bred, duels }, all, books }));
  for (const k of IDS) console.log(k.padEnd(12), all.filter(a => a.k === k).map(a => 'g' + a.gen + ' ' + Math.round(100 * a.day) + '/' + Math.round(100 * a.top)).join('  '), '|', champs[k].map(x => x.id + (x.refits.length ? '+' + x.refits.length : '')).join(' '));
  console.log(bred, 'fleets bred,', duels, 'duels,', Math.round((Date.now() - t0) / 1000) + 's');
  pool.forEach(w => w.terminate());
}
