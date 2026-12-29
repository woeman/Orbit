// Small promises the page makes, kept: node test-nightly.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd, shipStats, paced } from './src/sim.js';
import { effectText } from './src/story.js';
import { COLONY, VAULT, DERELICTS, planText } from './src/data.js';
import { learnedLines } from './src/hunter.js';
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
{ const off = []; for (const shell of [0, 1]) for (const v of VAULT.concat(DERELICTS)) { const s = G.newRun(1, 'standard'); s.fleet = [{ ...v, power: v.power || v.id, uid: 1, refits: [], survived: 2, placed: { shell, cell: 3 } }, { id: 'x', power: 'x', name: 'x', hull: 'corvette', roles: ['picket'], uid: 2, refits: [], placed: { shell, cell: 30 } }];
    const card = G.cardStats(s, s.fleet[0]), mate = G.cardStats(s, s.fleet[1]), us = G.startFight(s).battle.units, u = us.find(x => x.uid === 1);
    if (card.hp !== u.maxHp || Math.abs(card.evasion - u.st.evasion) > 0.001 || card.everyS !== u.st.everyS && v.id !== 'notice') off.push(v.name + ' ' + shell); if (mate.hp !== us.find(x => x.uid === 2).maxHp) off.push('beside ' + v.name); }
  ok('every ship\'s card shows the hull, dodge and pace the fight gives it' + (off.length ? ': ' + off.join(', ') : ''), !off.length); }
{ let low = 0; for (let seed = 1; seed <= 30; seed++) { const s = G.newRun(seed, 'standard', { o: 1 }); for (let r = 0; r < 4 && s.phase !== 'over'; r++) { B.smartPrep(s); for (const f of s.fleet) if (f.placed && !f.fresh) G.place(s, f.uid, 1, (f.placed.cell + 7) % 42); if (B.formCost(s) < 0) low++; G.resolveFight(s, runToEnd(G.startFight(s).battle)); if (s.phase === 'salvage') B.smartSalvage(s); } } ok('Form up never costs less than nothing', !low); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
