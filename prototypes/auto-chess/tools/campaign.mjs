// AI players across a campaign moon, from the first fight to the last.
//   node tools/campaign.mjs [wars per row] [moon] [smart,casual,...] [calm,standard,relentless]
// Routes are chosen at random, so every site gets its share, and each site's
// record is printed under the levels.
import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import * as Camp from '../src/campaign/run.js';
import * as War from '../src/campaign/war.js';
import { dispatchFor, answerDispatch } from '../src/story.js';
import { runToEnd, rng } from '../src/sim.js';

const PREP = { smart: B.smartPrep, casual: B.casualPrep, varied: B.variedPrep, random: B.randomPrep, repeat: B.repeatPrep };
// Plays a moon to its end. route(s, sites) picks the way on.
export function playMoon(w, id, style = 'smart', route) {
  const s = G.newRun(War.seedFor(w, id), w.level, War.runExtras(w, id)), r = rng(w.seed * 7 + 13);
  route = route || ((_, n) => n[Math.floor(r() * n.length)].id);
  while (s.phase !== 'over') {
    if (s.phase === 'route') { G.takeRoute(s, route(s, Camp.nextSites(s))); continue; }
    if (s.phase === 'salvage') { B.smartSalvage(s); continue; }
    const d = dispatchFor(s);
    if (d) answerDispatch(s, d.options.findIndex(o => o.can));
    PREP[style](s);
    const f = G.startFight(s);
    if (!f.ok) throw new Error('stuck: ' + f.msg + ' seed ' + w.seed + ' round ' + s.round);
    G.resolveFight(s, runToEnd(f.battle));
  }
  return s;
}
const pc = (x, y) => (y ? Math.round(100 * x / y) + '%' : '-');
if (process.argv[1] && process.argv[1].endsWith('/campaign.mjs')) {
  const N = +process.argv[2] || 200, moon = process.argv[3] || 'iapetus', styles = (process.argv[4] || 'smart,casual,varied,random').split(','), levels = (process.argv[5] || 'calm,standard,relentless').split(',');
  for (const level of levels) {
    const sites = {};
    for (const style of styles) {
      const out = { held: 0, scarred: 0, fell: 0, found: 0 }, rw = [], rn = []; let exp = 0, gone = 0, left = 0, boss = 0, last = 0, hull = 0;
      for (let i = 1; i <= N; i++) {
        const s = playMoon(War.newWar(i, level), moon, style); out[Camp.outcome(s)]++;
        exp += s.exposure; gone += s.camp.gone.length; left += s.fleet.length; hull += s.colony.hp;
        for (const h of s.history) { rn[h.round] = (rn[h.round] || 0) + 1; const q = sites[h.site.id] || (sites[h.site.id] = [0, 0]); q[0]++; if (h.result === 'win') { q[1]++; rw[h.round] = (rw[h.round] || 0) + 1; } if (h.boss) { last++; if (h.boss.down) boss++; } }
      }
      console.log(level.padEnd(10), style.padEnd(7), Object.entries(out).map(([k, v]) => k + ' ' + pc(v, N).padEnd(4)).join(' '), '| waves stopped', rn.slice(1).map((n, k) => pc(rw[k + 1] || 0, n)).join(' '), '| boss broken', pc(boss, last), '| exposure', Math.round(exp / N), '| hull', Math.round(hull / N), '| ships gone', (gone / N).toFixed(1), 'left', (left / N).toFixed(1));
    }
    console.log('  ' + Object.entries(sites).map(([k, [n, w]]) => k + ' ' + pc(w, n)).join('  '));
  }
}
