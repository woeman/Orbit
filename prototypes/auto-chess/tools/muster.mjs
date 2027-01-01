// Is starting at round 3 as good as playing the first two waves? node tools/muster.mjs [seeds] [level]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { musterAs, FLEETS, FLEET_IDS } from '../src/muster.js';
import { fightOut } from './play.mjs';
const N = +process.argv[2] || 60, level = process.argv[3] || 'standard', K = 4;
if (isMainThread) {
  const all = (await Promise.all([...Array(K)].map((_, k) => new Promise((ok, no) => new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: k }).on('message', ok).on('error', no))))).flat();
  for (const id of ['none', ...FLEET_IDS]) { const a = all.filter(x => x.id === id), g = a.filter(x => x.start), m = k => (g.reduce((t, x) => t + x.start[k], 0) / Math.max(1, g.length)).toFixed(1);
    console.log(id.padEnd(6), ...['smart', 'casual'].map(st => { const q = a.filter(x => x.style === st); return st + ' ' + Math.round(100 * q.filter(x => x.won).length / q.length) + '%'; }), g.length ? `| at round 3: Flux ${m(0)} ships ${m(1)} hull points ${m(2)} exposure ${m(3)} colony ${m(4)} waves stopped ${m(5)} refits ${m(6)} hurt ${m(7)}` : '', a.length - g.length && id !== 'none' ? (a.length - g.length) + ' failed' : ''); }
} else {
  const out = [];
  for (let seed = 1 + workerData; seed <= N; seed += K) for (const id of ['none', ...FLEET_IDS]) for (const style of ['smart', 'casual']) {
    let s = G.newRun(seed, level, { b: 1, s: 1, f: 1, o: 1 }), start = null;
    if (id !== 'none') { s = musterAs(s, id); if (!s) { out.push({ id, style, won: false }); continue; } }
    while (s.phase !== 'over') {
      if (!start && s.round === 3) { const p = s.fleet.reduce((t, f) => t + ({ corvette: 1, destroyer: 2, cruiser: 3, battleship: 5, titan: 8 })[f.hull], 0); start = [s.flux, s.fleet.length, p, s.exposure, s.colony.hp, s.history.filter(h => h.result === 'win').length, s.fleet.reduce((t, f) => t + f.refits.length, 0) + s.parts.length + s.defences.length, s.fleet.filter(f => f.damaged).length]; }
      if (style === 'smart') B.smartPrep(s); else B.casualPrep(s);
      const f = G.startFight(s); if (!f.ok) break;
      G.resolveFight(s, fightOut(f.battle));
      if (s.phase === 'salvage') B.smartSalvage(s);
    }
    out.push({ id, style, won: !!(s.over && s.over.won), start });
  }
  parentPort.postMessage(out);
}
