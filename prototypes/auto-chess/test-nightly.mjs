// Small promises the page makes, kept: node test-nightly.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd } from './src/sim.js';
import { effectText } from './src/story.js';
import { COLONY } from './src/data.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
{ let same = true, right = true, some = 0; for (let seed = 1; seed <= 12; seed++) { const s = G.newRun(seed, 'standard', null); B.repeatPrep(s, 0); const b = runToEnd(G.startFight(s).battle); G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); G.scan(s); for (const f of s.fleet.filter(x => !x.placed)) G.sendBack(s, f.uid); const before = JSON.stringify(s), cost = B.formCost(s); if (JSON.stringify(s) !== before) same = false; const e = G.energyLeft(s); B.formUp(s); if (e - G.energyLeft(s) !== cost) right = false; if (cost) some++; }
  ok('pricing Form up changes nothing', same); ok(`and the price is right (${some} cost Energy)`, right && some > 2); }
{ const s = G.newRun(11, 'standard'); s.colony.hp = COLONY.hp; ok('a gift of hull to a whole colony says so', /already whole/.test(effectText({ colony: 120 }, s))); s.colony.hp = COLONY.hp - 50; ok('and a part gift says how much', /\+50 colony/.test(effectText({ colony: 120 }, s))); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
