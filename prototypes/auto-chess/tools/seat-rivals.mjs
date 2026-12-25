// Seats the bred rivals on the reserve list, easiest at the bottom.
//   node tools/seat-rivals.mjs /tmp/rivals-bred.json        about 1 minute
// Every style has fleets of every strength: raw ones, half bred and fully bred.
// All of them fight one mixed panel, and each rung takes the fleet nearest to the
// strength that rung should have. Writes src/rivals/roster.json.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import { outcome, fault, fleetCost } from '../src/rivals/duel.js';
import { STYLES, randomFleet, vary, inStyle } from '../src/rivals/breed.js';
import { rng } from '../src/sim.js';

if (!isMainThread) parentPort.on('message', jobs => parentPort.postMessage(jobs.map(j => outcome(j[0], j[1], j[2]) > 0.5)));
else {
  const { about, all, books } = JSON.parse(fs.readFileSync(process.argv[2] || '/tmp/rivals-bred.json')), r = rng(77), IDS = Object.keys(STYLES);
  const T = os.availableParallelism(), run = async jobs => (await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url)), mine = jobs.map((j, i) => [i, j]).filter(x => x[0] % T === t); w.on('error', no); w.on('message', m => { w.terminate(); ok(m.map((v, i) => [mine[i][0], v])); }); w.postMessage(mine.map(x => x[1])); })))).flat().sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const lots = IDS.slice(2);
  const everyday = Array.from({ length: 16 }, (_, i) => randomFleet(lots[i % lots.length], r));
  const half = all.filter(a => a.gen >= 1 && a.gen <= 6), panel = [...everyday, ...Array.from({ length: 12 }, () => half[Math.floor(r() * half.length)].f), ...IDS.map(k => books[k][0])];
  const pool = IDS.flatMap(k => [...Array.from({ length: 26 }, () => randomFleet(k, r)), ...all.filter(a => a.k === k).map(a => a.f), ...books[k], ...all.filter(a => a.k === k && a.gen > 0).flatMap(a => [vary(a.f, k, r, 3), vary(vary(a.f, k, r, 3), k, r, 3)])].map(f => ({ k, f })));
  const jobs = pool.flatMap(p => panel.map((e, i) => [p.f, e, 31 + i])), res = await run(jobs);
  pool.forEach((p, i) => { const l = res.slice(i * panel.length, (i + 1) * panel.length); p.rate = l.filter(Boolean).length / l.length; p.day = l.slice(0, 16).filter(Boolean).length / 16; });
  const top = k => Math.max(...pool.filter(p => p.k === k).map(p => p.rate));
  // The Custodian's predecessor holds first place; the rest sit in the order of how good they can get.
  const order = ['free', ...IDS.filter(k => k !== 'free').sort((a, b) => top(b) - top(a))].reverse(), N = order.length, LOW = 0.06, HIGH = top('free');
  const used = new Map(), rivals = order.map((k, i) => {
    const want = LOW + (HIGH - LOW) * Math.pow(i / (N - 1), 0.95), mine = pool.filter(p => p.k === k);
    const near = t => mine.slice().sort((a, b) => Math.abs(a.rate - t) - Math.abs(b.rate - t));
    const seat = near(want)[0], same = (a, b) => a.f.filter(x => b.f.some(y => y.id === x.id)).length;
    const next = []; for (const p of near(Math.min(want + 0.12, top(k)))) if (next.length < 2 && p !== seat && [seat, ...next].every(o => same(o, p) <= 4)) next.push(p);
    for (const x of seat.f) used.set(x.id, (used.get(x.id) || 0) + 1);
    for (const p of [seat, ...next]) if (fault(p.f) || !inStyle(p.f, k)) throw new Error(k + ' ' + fault(p.f));
    console.log(String(N - i).padStart(2), k.padEnd(12), 'wants', want.toFixed(2), 'has', seat.rate.toFixed(2), 'everyday', seat.day.toFixed(2), 'books', next.map(p => p.rate.toFixed(2)).join(' '), '|', fleetCost(seat.f), seat.f.map(x => x.id + '+' + x.refits.length).join(' '));
    return { id: k, style: k, rate: +seat.rate.toFixed(2), fleet: seat.f, books: next.map(p => p.f) };
  });
  console.log('most used', [...used].sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x.join(' ')).join(', '), '| ships used', used.size);
  fs.writeFileSync(new URL('../src/rivals/roster.json', import.meta.url), JSON.stringify({ about, rivals }).replace(/\{"id":"(\w+)","style"/g, '\n{"id":"$1","style"') + '\n');
}
