// The hunter tournament. Hundreds of hunter strategies hunt the same players;
// the best breed, while the players they hunt are bred to survive them.
//   node tools/tournament.mjs [generations] [out.json]
// Four ways of hunting are bred side by side, each marked partly on staying true
// to its own hulls, so the hunter ends up with different characters to switch
// between instead of four copies of one trick.
// Writes the winners to src/hunter-minds.json (or out.json) with a casebook:
// how each winner did against each kind of player, which is what lets the
// hunter pick its approach in a real run. Then run tools/even-minds.mjs.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import * as H from '../src/hunter.js';
import { runToEnd, rng } from '../src/sim.js';
import { PLANS, patternPoints } from '../src/data.js';
import { STYLES, STYLE_IDS, mutate, playStyle } from './players.mjs';

const know = s => { const f = H.features(H.habits(s.memory)); return H.FEATURES.map(k => f[k]); };
export const WAYS = {
  tide:     ['seeker', 'needle', 'brood'],            // many, fast, from all sides
  hunger:   ['rasp', 'spear', 'lamp'],                // wants the colony
  patience: ['veiled', 'hollow', 'listener'],         // unseen, and late
  weight:   ['warden', 'bulwark', 'cantor'],          // slow and heavy
};
const spread = c => { const v = Object.values(c), n = v.reduce((a, b) => a + b, 0); return -v.reduce((t, x) => t + x / n * Math.log(x / n), 0) / Math.log(11); };

if (!isMainThread) {
  parentPort.on('message', ({ id, jobs }) => parentPort.postMessage({ id, out: jobs.map(j => {
    const x = playStyle({ G, B, runToEnd }, j.seed, j.player, 'standard', j.mind, H.buildWave, j.know ? know : null);
    return { h: j.h, p: j.p, harm: x.harm, won: x.won, spread: spread(x.hulls), hulls: x.hulls, feats: x.feats };
  }) }));
} else {
  const GENS = +process.argv[2] || 40, OUT = process.argv[3] || new URL('../src/hunter-minds.json', import.meta.url).pathname;
  const ISLE = 14, r = rng(20261225), T = os.availableParallelism();
  const pool = Array.from({ length: T }, () => new Worker(new URL(import.meta.url)));
  // Small batches, handed out as workers come free.
  const play = jobs => new Promise((ok, no) => {
    const out = []; let next = 0, left = 0;
    const size = Math.max(4, Math.ceil(jobs.length / (T * 6)));
    const give = w => { if (next < jobs.length) { left++; w.postMessage({ jobs: jobs.slice(next, next += size) }); } else if (!left) ok(out); };
    for (const w of pool) { w.removeAllListeners(); w.on('error', no); w.on('message', m => { left--; out.push(...m.out); give(w); }); give(w); }
  });

  // ---------- breeding ----------
  const HULL = ['seeker', 'needle', 'lamp', 'spear', 'warden', 'veiled', 'bulwark', 'rasp', 'cantor', 'brood', 'hollow'], PLAN = Object.keys(PLANS);
  const bell = () => (r() + r() + r() - 1.5) * 1.15, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), round = x => +x.toFixed(2);
  const RANGE = { pull: [0, 20], split: [0.2, 0.6], waitS: [5, 14], feintS: [3, 10], focus: [0.1, 0.8], trust: [0.3, 2], noise: [0.25, 0.7] };
  function vary(g0, k) {
    const g = structuredClone(g0), some = p => r() < p;
    for (const h of HULL) if (some(0.35)) g.hull[h] = round(clamp((g.hull[h] || 0.3) * Math.exp(bell() * k * 1.6), 0.15, 6));
    for (const p of PLAN) if (some(0.3)) g.plan[p] = round(clamp((g.plan[p] || 0) + bell() * k * 0.4, -0.4, 0.4));
    for (const f of H.FITS) if (some(0.3)) g.fit[f] = round(clamp((g.fit[f] || 0.3) * Math.exp(bell() * k * 1.4), 0.05, 5));
    for (const f of H.FEATURES) {
      if (some(0.45)) { const h = HULL[Math.floor(r() * HULL.length)]; (g.see[f] ||= {})[h] = round(clamp((g.see[f][h] || 0) + bell() * k * 2.4, -2.5, 2.5)); }
      if (some(0.3)) { const p = PLAN[Math.floor(r() * PLAN.length)]; (g.answer[f] ||= {})[p] = round(clamp((g.answer[f][p] || 0) + bell() * k * 0.7, -0.6, 0.6)); }
      if (some(0.2)) { const h = H.FITS[Math.floor(r() * H.FITS.length)]; (g.fitSee[f] ||= {})[h] = round(clamp((g.fitSee[f][h] || 0) + bell() * k * 2.2, -2.5, 2.5)); }
    }
    for (const [key, [a, b]] of Object.entries(RANGE)) if (some(0.25)) g[key] = round(clamp(g[key] + bell() * k * (b - a) * 0.4, a, b));
    return g;
  }
  const cross = (a, b) => { const g = {}; for (const k of Object.keys(a)) {
    g[k] = structuredClone((r() < 0.5 ? a : b)[k]);
    if (['see', 'answer', 'fitSee'].includes(k)) for (const f of H.FEATURES) { const v = (r() < 0.5 ? a : b)[k][f]; if (v) g[k][f] = structuredClone(v); else delete g[k][f]; }
  } return g; };

  let nid = 0;
  const IDS = Object.keys(WAYS);
  // How much of what it sent, by size, was its own kind of hull.
  const own = (way, hulls) => { let a = 0, b = 0; for (const [k, n] of Object.entries(hulls)) { if (k === 'bell') continue; const p = patternPoints(k) * n; b += p; if (WAYS[way].includes(k)) a += p; } return a / (b || 1); };
  const born = (g, gen, way) => ({ id: 'm' + nid++, g, gen, way, own: 0, n: 0, by: Object.fromEntries(STYLE_IDS.map(k => [k, 0])), spread: 0 });
  const first = JSON.parse(fs.readFileSync(new URL('./hunter-ancestor.json', import.meta.url)));
  const seed = way => { const g = structuredClone(first); for (const k of WAYS[way]) if (g.hull[k]) g.hull[k] = round(Math.min(6, g.hull[k] * 3)); return g; };
  let pop = IDS.flatMap(way => Array.from({ length: ISLE }, (_, i) => born(i ? vary(seed(way), i % 2 ? 1 : 0.5) : seed(way), 0, way)));
  // Each kind of player keeps its original and the best survivor bred from it.
  const players = Object.fromEntries(STYLE_IDS.map(k => [k, [STYLES[k], STYLES[k]]]));
  const mean = h => STYLE_IDS.reduce((t, k) => t + h.by[k], 0) / STYLE_IDS.length;
  // Harm first; a little credit for sending a mixed wave, so it stays interesting to fight.
  const fit = h => mean(h) + 0.08 * h.spread + 0.25 * Math.min(1, h.own / 0.5);
  const t0 = Date.now(); let games = 0;

  for (let gen = 1; gen <= GENS; gen++) {
    const jobs = [];
    pop.forEach((h, hi) => STYLE_IDS.forEach(k => players[k].forEach((pl, v) => jobs.push({ h: hi, p: k, player: pl, mind: h, seed: 100000 + gen * 50 + v }))));
    const res = await play(jobs); games += jobs.length;
    // A strategy that lasts is judged on everything it has played, recent games most.
    pop.forEach((h, hi) => {
      const mine = res.filter(x => x.h === hi), a = h.n ? Math.max(0.3, 1 / (h.n + 1)) : 1;
      for (const k of STYLE_IDS) { const m = mine.filter(x => x.p === k); h.by[k] += a * (m.reduce((t, x) => t + x.harm, 0) / m.length - h.by[k]); }
      h.spread += a * (mine.reduce((t, x) => t + x.spread, 0) / mine.length - h.spread); h.own += a * (mine.reduce((t, x) => t + own(h.way, x.hulls), 0) / mine.length - h.own); h.n++;
    });
    const isle = Object.fromEntries(IDS.map(w => [w, pop.filter(h => h.way === w).sort((a, b) => fit(b) - fit(a))]));
    const kept = Object.fromEntries(IDS.map(w => [w, isle[w].slice(0, 5)]));
    // Every third generation the players adapt to the current best hunters.
    if (gen % 3 === 0) {
      const best = IDS.map(w => isle[w].find(h => h.n >= 2) || isle[w][0]), pj = [], cand = {};
      for (const k of STYLE_IDS) { cand[k] = [players[k][1], ...Array.from({ length: 5 }, () => mutate(players[k][Math.floor(r() * 2)], r))];
        cand[k].forEach((pl, i) => { for (const h of best) for (let q = 0; q < 1; q++) pj.push({ h: i, p: k, player: pl, mind: h, seed: 500000 + gen * 50 + q }); }); }
      const pr = await play(pj); games += pj.length;
      for (const k of STYLE_IDS) { const sc = cand[k].map((_, i) => pr.filter(x => x.p === k && x.h === i).reduce((t, x) => t + x.harm, 0)); players[k][1] = cand[k][sc.indexOf(Math.min(...sc))]; }
    }
    if (gen % 4 === 0 || gen === 1) console.log('generation', gen, IDS.map(w => w + ' ' + mean(isle[w][0]).toFixed(3) + ' (own ' + Math.round(100 * isle[w][0].own) + '%)').join('  '), 'bred', nid, 'games', games, Math.round((Date.now() - t0) / 1000) + 's');
    pop = IDS.flatMap(w => kept[w]);
    if (gen === GENS) break;
    for (const w of IDS) for (let i = kept[w].length; i < ISLE; i++) { const p = () => kept[w][Math.floor(r() * kept[w].length)], a = p(), b = p(); pop.push(born(vary(r() < 0.6 ? cross(a.g, b.g) : a.g, r() < 0.3 ? 0.9 : 0.4), gen, w)); }
  }

  // ---------- the final: fresh seeds, every finalist against every player ----------
  pop = IDS.flatMap(w => pop.filter(h => h.way === w).sort((a, b) => fit(b) - fit(a)).slice(0, 3)); pop.push(born(first, 0, 'tide'));
  const N = 20, fj = [];
  pop.forEach((h, hi) => STYLE_IDS.forEach(k => players[k].forEach((pl, v) => { for (let q = 0; q < N; q++) fj.push({ h: hi, p: k + v, player: pl, mind: h, seed: 900000 + q, know: true }); })));
  const fr = await play(fj); games += fj.length;
  const KINDS = STYLE_IDS.flatMap(k => [k + 0, k + 1]), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  const table = pop.map((_, hi) => Object.fromEntries(KINDS.map(k => [k, avg(fr.filter(x => x.h === hi && x.p === k).map(x => x.harm))])));
  // One winner for each way of hunting.
  const true_ = i => fr.filter(x => x.h === i), last = i => avg(KINDS.map(k => table[i][k])) + 0.08 * avg(true_(i).map(x => x.spread)) + 0.25 * Math.min(1, avg(true_(i).map(x => own(pop[i].way, x.hulls))) / 0.5);
  const NAMES = IDS, team = IDS.map(w => pop.map((_, i) => i).filter(i => pop[i].way === w && i < pop.length - 1).sort((a, b) => last(b) - last(a))[0]);
  const minds = team.map((i, j) => ({ id: NAMES[j], g: pop[i].g }));
  const cases = KINDS.map(k => { const fs_ = fr.filter(x => x.p === k).flatMap(x => x.feats); return { who: k, f: H.FEATURES.map((_, j) => round(avg(fs_.map(f => f[j])))), harm: team.map(i => +table[i][k].toFixed(3)) }; });
  fs.writeFileSync(OUT, JSON.stringify({ about: { generations: GENS, bred: nid, games }, minds, cases }, null, 1) + '\n');
  fs.writeFileSync(new URL('./players-bred.json', import.meta.url), JSON.stringify(players) + '\n');
  const old = pop.length - 1;
  console.log('\nharm by kind of player'.padEnd(24), 'ancestor', ...NAMES);
  for (const k of KINDS) console.log(k.padEnd(24), table[old][k].toFixed(3).padEnd(8), team.map(i => table[i][k].toFixed(3)).join('  '));
  console.log('all'.padEnd(24), avg(KINDS.map(k => table[old][k])).toFixed(3).padEnd(8), team.map(i => avg(KINDS.map(k => table[i][k])).toFixed(3)).join('  '), ' best of team', avg(KINDS.map(k => Math.max(...team.map(i => table[i][k])))).toFixed(3));
  console.log(nid, 'strategies bred,', games, 'runs,', Math.round((Date.now() - t0) / 1000) + 's');
  pool.forEach(w => w.terminate());
}
