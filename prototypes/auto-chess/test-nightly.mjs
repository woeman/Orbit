// Small promises the page makes, kept: node test-nightly.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd, shipStats, paced } from './src/sim.js';
import { effectText, fieldNotes } from './src/story.js';
import { COLONY, VAULT, planText } from './src/data.js';
import { learnedLines } from './src/hunter.js';
import { wary } from './src/fields/battle.js';
import { restText } from './src/campaign/run.js';
import { MOON_DISPATCHES } from './src/campaign/text.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
{ let same = true, right = true, some = 0; for (let seed = 1; seed <= 12; seed++) { const s = G.newRun(seed, 'standard', null); B.repeatPrep(s, 0); const b = runToEnd(G.startFight(s).battle); G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); G.scan(s); for (const f of s.fleet.filter(x => !x.placed)) G.sendBack(s, f.uid); const before = JSON.stringify(s), cost = B.formCost(s); if (JSON.stringify(s) !== before) same = false; const e = G.energyLeft(s); B.formUp(s); if (e - G.energyLeft(s) !== cost) right = false; if (cost) some++; }
  ok('pricing Form up changes nothing', same); ok(`and the price is right (${some} cost Energy)`, right && some > 2); }
{ const s = G.newRun(11, 'standard'); s.colony.hp = COLONY.hp; ok('a gift of hull to a whole colony says so', /already whole/.test(effectText({ colony: 120 }, s))); s.colony.hp = COLONY.hp - 50; ok('and a part gift says how much', /\+50 colony/.test(effectText({ colony: 120 }, s))); }
ok('a siege with no Rasps does not promise any', !/Rasp/.test(planText({ plan: 'siege', ships: [{ pattern: 'spear' }] })) && /Rasp/.test(planText({ plan: 'siege', ships: [{ pattern: 'rasp' }] })));
{ const s = G.newRun(1, 'standard'); s.colony.known = true; ok('a hunter that knows the colony does not come in blind', !/blind/.test(learnedLines([], s)[0]) && /blind/.test(learnedLines([], G.newRun(1, 'standard'))[0])); }
{ let sum = true, capped = 0; for (let seed = 1; seed <= 12; seed++) { const s = G.newRun(seed, 'relentless'); while (s.phase !== 'over') { if (s.round < 3) B.repeatPrep(s, 0); else if (s.exposure < 90) s.exposure = 90; const was = s.exposure, { entry: h } = G.resolveFight(s, runToEnd(G.startFight(s).battle)); if (was + h.gained !== h.exposure) sum = false; if (h.gained < h.exposureDelta) { capped++; if (h.exposure !== 100) sum = false; } if (s.phase === 'salvage') B.smartSalvage(s); } }
  ok(`each round's Exposure is what was really added (${capped} stopped at 100)`, sum && capped > 0); }
{ const s = G.newRun(1, 'standard'), m = [{ roles: { picket: 0, lance: 0, shade: 0, harrier: 0 }, highFrac: 0, hiddenFrac: 0, sideStrength: [] }]; s.plans = { listen: { n: 1, score: 0.9 } };
  s.history = [{ plan: 'listen', heard: 0 }]; const quiet = learnedLines(m, s).join(' '); s.history[0].heard = 3; ok('a Listener is blamed only if it was heard', !/Listener has hurt/.test(quiet) && /Listener has hurt/.test(learnedLines(m, s).join(' '))); }
{ const s = G.newRun(1, 'standard'), v = VAULT.find(x => x.id === 'bylaw'); s.fleet.push({ ...v, uid: 1, refits: [], placed: { shell: 0, cell: 3 } });
  const u = G.startFight(s).battle.units.find(x => x.uid === 1); ok('a ship sheet shows the hull a fight gives it', paced(shipStats(s.fleet[0], G.playerRoleCounts(s)), 'bylaw').hp === u.maxHp); }
{ const s = G.newRun(7, 'standard'); B.repeatPrep(s, 0); const f = s.fleet[0]; f.fresh = false; f.placed = null; for (const x of s.fleet) x.fresh = false; for (const x of s.fleet.slice(1)) s.roundStart[x.uid] = { ...x.placed }; s.burned = G.energyUsed(s) - 6; // no Energy left
  const r = B.formUp(s); ok('Form up says when a berth is empty for want of Energy', !f.placed && r.short === f); }
{ const u = { side: 0, hp: 60, shell: 0, cell: 3 }, b = { field: { id: 'geysers', cells: [5] }, tick: 0 }; const weak = wary(b, u, 0, 5), strong = wary(b, { ...u, hp: 300 }, 0, 5); ok('a ship that a vent would destroy goes a longer way round it', weak > strong && strong > 0 && !wary(b, u, 0, 6)); }
{ const s = { colony: { hp: COLONY.hp } }; ok('a rest does not promise hull to a whole colony', /already whole/.test(restText(s).join()) && /\+50 colony/.test(restText({ colony: { hp: COLONY.hp - 50 } }).join())); }
{ const o = Object.values(MOON_DISPATCHES).flat().flatMap(d => d.options).filter(x => x.colony > 0 && !x.flux && !x.part); ok('hull that costs Exposure is closed when the domes are whole', o.length > 0 && o.every(x => x.needs === 'hurt')); }
{ let bad1 = 0; for (let seed = 1; seed <= 60; seed++) { const s = G.newRun(seed, 'standard', null); while (s.phase !== 'over') { B[seed % 2 ? "repeatPrep" : "smartPrep"](s, 0); const v = s.wave.voice || ''; if (/did not work|wrong way|teaching me/.test(v) && s.round < 3) bad1++;
    G.resolveFight(s, runToEnd(G.startFight(s).battle)); if (s.phase === 'salvage') B.smartSalvage(s); } }
  ok('after one fight it does not claim to have changed its ways', !bad1); }
{ const e = { round: 3, result: 'loss', plan: 'pincer', kills: 0, waveSize: 3, lost: [], fleet: [], exposure: 0, sector: { id: 'glass' } }; let seen = 0, clear = 0; for (let seed = 1; seed < 40; seed++) for (const id of ['glass', 'loud']) { const s = G.newRun(seed, 'standard'); if (/line of sight/.test(fieldNotes(s, { ...e, sector: { id } }).sign || '')) { if (id === 'glass') seen++; else clear++; } } ok('nothing is hidden by a moon made of glass', !seen && clear > 0); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
