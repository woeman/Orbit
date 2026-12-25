// Are the battlefield hazards fair, and do they matter?
//   node tools/fields.mjs [seeds] [level] [filter]
// Plays plain runs up to rounds 2, 4 and 6. From each, the same round is fought
// over: with no hazard, then with each hazard by a planner that ignores it, and
// by one that plans around it. The only difference is the hazard.
//   ignore, plan   waves stopped, in points against the calm round
//   careless       the same, with ships stood in the worst cells near where they wanted to be
//   changed        rounds whose result the hazard turned, either way
//   touched        rounds where it hurt or slowed at least one ship
//   ours, theirs   hull it took from each side a fight, and ships it finished
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { step } from '../src/sim.js';
import { FIELD_IDS, layField, grade, N } from '../src/fields/fields.js';
import { BOARD, dot } from '../src/geo.js';
import { inside } from '../src/fields/battle.js';

for (const [k, v] of Object.entries(JSON.parse(process.env.TUNE || '{}'))) Object.assign(N[k], v);
const ROUNDS = [2, 4, 6];
// Stands every ship in the worst cell near where it wanted to be.
function careless(s) {
  const taken = new Set();
  for (const f of G.deployed(s)) {
    const here = BOARD[f.placed.cell].dir;
    const c = BOARD.filter(x => !taken.has(f.placed.shell + ':' + x.id)).sort((a, b) => (grade(s.field, f.placed.shell, a.id, f) - grade(s.field, f.placed.shell, b.id, f)) * 0.7 + dot(b.dir, here) - dot(a.dir, here))[0];
    f.placed = { shell: f.placed.shell, cell: c.id }; taken.add(f.placed.shell + ':' + c.id);
  }
}
function fight(s0, bot, id, heed) {
  const s = JSON.parse(JSON.stringify(s0));
  if (id) { s.field = layField(s, id, G.colonyDir()); if (heed !== true) s.unwarned = true; }
  (bot === 'casual' ? B.casualPrep : B.smartPrep)(s);
  if (heed === 'careless') careless(s);
  const f = G.startFight(s); if (!f.ok) return null;
  let us = 0, them = 0;
  while (!f.battle.over) { step(f.battle); if (id) for (const u of f.battle.units) if (u.alive && inside(f.battle, u)) u.side ? them++ : us++; }
  const { entry } = G.resolveFight(s, f.battle);
  return { win: entry.result === 'win', exp: entry.exposureDelta, lost: entry.lost.length, secs: entry.seconds, field: entry.field, us, them };
}
function job(bot, level, from, to) {
  const out = [];
  for (let i = from; i <= to; i++) {
    const s = G.newRun(i, level);
    while (s.phase !== 'over' && s.round < 7) {
      if (ROUNDS.includes(s.round)) {
        const calm = fight(s, bot, null);
        if (calm) for (const id of FIELD_IDS) out.push({ bot, id, round: s.round, calm, blind: fight(s, bot, id, false), plan: fight(s, bot, id, true), bad: fight(s, bot, id, 'careless') });
      }
      (bot === 'casual' ? B.casualPrep : B.smartPrep)(s);
      const f = G.startFight(s); if (!f.ok) break;
      while (!f.battle.over) step(f.battle);
      G.resolveFight(s, f.battle);
      if (s.phase === 'salvage') B.smartSalvage(s);
    }
  }
  return out;
}
if (!isMainThread) parentPort.postMessage(workerData.jobs.flatMap(j => job(j.bot, workerData.level, j.from, j.to)));
else {
  const seeds = +process.argv[2] || 200, level = process.argv[3] || 'standard', only = process.argv[4] || '';
  const T = os.availableParallelism(), size = Math.ceil(seeds / T);
  const all = (await Promise.all(Array.from({ length: T }, (_, t) => new Promise((ok, no) => {
    const jobs = ['smart', 'casual'].map(bot => ({ bot, from: t * size + 1, to: Math.min(seeds, (t + 1) * size) })).filter(j => j.from <= j.to);
    new Worker(new URL(import.meta.url), { workerData: { jobs, level } }).on('message', ok).on('error', no);
  })))).flat();
  const mean = (a, f) => a.reduce((t, x) => t + +f(x), 0) / (a.length || 1), pt = x => ((x >= 0 ? '+' : '') + Math.round(100 * x)).padStart(4), one = x => x.toFixed(1);
  for (const bot of ['smart', 'casual']) for (const id of FIELD_IDS) {
    if (!id.includes(only)) continue;
    const a = all.filter(x => x.bot === bot && x.id === id && x.blind && x.plan), calm = mean(a, x => x.calm.win);
    console.log(bot.padEnd(7), id.padEnd(8), 'calm', Math.round(100 * calm) + '%', '| ignore', pt(mean(a, x => x.blind.win) - calm), 'plan', pt(mean(a, x => x.plan.win) - calm), 'careless', pt(mean(a, x => x.bad.win) - calm),
      '| exposure', one(mean(a, x => x.calm.exp)), '→', one(mean(a, x => x.blind.exp)), '/', one(mean(a, x => x.plan.exp)),
      '| changed', Math.round(100 * mean(a, x => x.plan.win !== x.calm.win)) + '%', 'touched', Math.round(100 * mean(a, x => x.plan.field.hurt[0] + x.plan.field.hurt[1] + x.plan.us + x.plan.them > 0)) + '%',
      '| ours', Math.round(mean(a, x => x.plan.field.hurt[0])), 'theirs', Math.round(mean(a, x => x.plan.field.hurt[1])), 'finished', one(mean(a, x => x.plan.field.kills[0])) + '/' + one(mean(a, x => x.plan.field.kills[1])),
      '| inside', one(mean(a, x => x.plan.us) / 10) + 's/' + one(mean(a, x => x.plan.them) / 10) + 's', '|', Math.round(mean(a, x => x.plan.secs)) + 's',
      '| by round', ROUNDS.map(r => { const q = a.filter(x => x.round === r); return pt(mean(q, x => x.plan.win) - mean(q, x => x.calm.win)).trim(); }).join(' '));
  }
}
