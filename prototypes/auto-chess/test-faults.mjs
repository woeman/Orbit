// Faults found in play on 2 January, kept fixed: node test-faults.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd, step } from './src/sim.js';
import { BOARD } from './src/geo.js';
import { RULES, VAULT } from './src/data.js';
import { storyOf, dispatchFor } from './src/story.js';
import { DISPATCHES } from './src/story-text.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
const X = { b: 1, s: 1, f: 1, o: 1 }, fresh = (seed, level = 'standard', x = X) => G.newRun(seed, level, x);
{ const s = fresh(1), st = storyOf(s); s.round = 4; st.asked = 4; st.dispatch = { id: DISPATCHES.find(d => d.options.some(o => o.needs === 'hurt')).id }; const o = dispatchFor(s).options.find(x => !x.can);
  ok('a closed answer gives its reason once', !!o && /colony is already whole/.test(o.why) && !/already whole/.test(o.effect)); }
{ const s = fresh(3); s.fleet = ['bearer', 'copy', 'ledger'].map((id, i) => ({ ...VAULT.find(v => v.id === id), uid: i + 1, power: id, refits: [], placed: null, fresh: true })); B.formUp(s); const b = s.fleet[0].placed;
  ok('Form up keeps Bearer Bond on its own', !!b && !s.fleet.slice(1).some(f => f.placed.shell === b.shell && BOARD[b.cell].neighbours.includes(f.placed.cell))); }
{ let seen = 0, right = true; for (let seed = 1; seed <= 60 && seen < 6; seed++) { const s = fresh(seed, 'calm', { ...X, boss: undefined }); while (s.phase !== 'over' && s.round < 8) { B.smartPrep(s); G.resolveFight(s, runToEnd(G.startFight(s).battle)); if (s.phase === 'salvage') B.smartSalvage(s); }
    if (s.phase !== 'prep' || !G.battleSpecs(s).some(u => u.pattern === 'bell')) continue; B.smartPrep(s); const b = G.startFight(s).battle; if (!b.bell) continue; let act = 0; while (!b.over) { step(b); for (const e of b.events) { if (e.kind === 'act') act = b.tick; if (e.kind === 'toll' && act > 0) { seen++; if (b.tick - act > 5 * RULES.tickHz) right = false; act = -1; } } } }
  ok(`past half hull the Bell tolls within 5 seconds (${seen} seen)`, right && seen > 0); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
