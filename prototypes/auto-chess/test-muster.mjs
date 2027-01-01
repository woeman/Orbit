// Already under way, and the faults fixed on 2 January: node test-muster.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd, step } from './src/sim.js';
import { BOARD } from './src/geo.js';
import { RULES, HULLS, VAULT } from './src/data.js';
import { musterAs, musterChoice, canMuster, FLEET_IDS, FROM } from './src/muster.js';
import { hashTail, extrasFromHash } from './src/replay/ui.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
const X = { b: 1, s: 1, f: 1, o: 1 }, fresh = (seed, level = 'standard', x = X) => G.newRun(seed, level, x);
{ let all = true, room = true, sane = true, three = true; for (let seed = 1; seed <= 20; seed++) { const run = fresh(seed, ['calm', 'standard', 'relentless'][seed % 3]), was = JSON.stringify(run), c = musterChoice(run);
    if (c.length !== 3 || new Set(c.map(x => x.id)).size !== 3) three = false; if (JSON.stringify(run) !== was) sane = false;
    for (const { s } of c) { if (s.round !== FROM || s.phase !== 'prep' || s.history.length !== 2 || s.memory.length !== 2 || !s.fleet.length) all = false;
      if (s.fleet.length > G.cap(s) + RULES.reserveMax || G.deployed(s).length > G.cap(s) || s.flux < 0 || s.fleet.some(f => f.refits.length > HULLS[f.hull].slots) || s.fleet.some(f => s.vault.some(v => v.id === f.id)) || s.offers.some(id => !s.vault.some(v => v.id === id))) room = false; } }
  ok('three different fleets, every time', three); ok('each stands at round 3 with two fights behind it', all); ok('and keeps the rules of the yard', room); ok('choosing changes nothing until you choose', sane); }
{ let aimed = 0, kind = true; for (let seed = 1; seed <= 15; seed++) for (const id of FLEET_IDS) { const s = musterAs(fresh(seed), id); aimed += s.fleet.filter(f => G.isRanged(s, f)).length; const has = r => s.fleet.some(f => f.roles.includes(r)), cost = s.fleet.map(f => HULLS[f.hull].cost);
    if ((id === 'ghost' && !has('shade')) || (id === 'guns' && !has('lance')) || (id === 'pack' && (cost.some(c => c > 3) || cost.length < 3)) || (id === 'big' && Math.max(...cost) < 4) || (id === 'ice' && !s.defences.length)) { kind = false; console.log(seed, id, s.fleet.map(f => f.name)); } }
  ok('no ship is handed over in a cell the hunter has the range of', aimed === 0); ok('every fleet is the kind its card says', kind); }
{ const s = fresh(1); ok('the vault is as it was after an early purchase', JSON.stringify((musterAs(s, 'big').mods || {}).early) === JSON.stringify((s.mods || {}).early)); }
{ const a = musterAs(fresh(9), 'pack'), b = musterAs(fresh(9), 'pack'); ok('the same seed and fleet give the same start', JSON.stringify(a) === JSON.stringify(b)); }
{ let over = 0; for (const id of FLEET_IDS) { const s = JSON.parse(JSON.stringify(musterAs(fresh(4), id))); while (s.phase !== 'over') { B.smartPrep(s); G.resolveFight(s, runToEnd(G.startFight(s).battle)); if (s.phase === 'salvage') B.smartSalvage(s); } over++; } ok('a saved one plays to its end', over === FLEET_IDS.length); }
ok('not in the daily, a moon or a run that has begun', !canMuster(fresh(1, 'standard', { ...X, daily: '2026-12-30' })) && canMuster(fresh(1)) && !canMuster(musterAs(fresh(1), 'pack')));
ok('a shared address keeps the fleet', extrasFromHash('#seed-7' + hashTail({ ...X, charter: 'night', m: 'ghost' })).m === 'ghost');
{ const s = fresh(3); s.fleet = ['bearer', 'copy', 'ledger'].map((id, i) => ({ ...VAULT.find(v => v.id === id), uid: i + 1, power: id, refits: [], placed: null, fresh: true })); B.formUp(s); const b = s.fleet[0].placed;
  ok('Form up keeps Bearer Bond on its own', !!b && !s.fleet.slice(1).some(f => f.placed.shell === b.shell && BOARD[b.cell].neighbours.includes(f.placed.cell))); }
{ let seen = 0, right = true; for (let seed = 1; seed <= 60 && seen < 6; seed++) { const s = fresh(seed, 'calm', { ...X, boss: undefined }); while (s.phase !== 'over' && s.round < 8) { B.smartPrep(s); G.resolveFight(s, runToEnd(G.startFight(s).battle)); if (s.phase === 'salvage') B.smartSalvage(s); }
    if (s.phase !== 'prep' || !G.battleSpecs(s).some(u => u.pattern === 'bell')) continue; B.smartPrep(s); const b = G.startFight(s).battle; if (!b.bell) continue; let act = 0; while (!b.over) { step(b); for (const e of b.events) { if (e.kind === 'act') act = b.tick; if (e.kind === 'toll' && act > 0) { seen++; if (b.tick - act > 5 * RULES.tickHz) right = false; act = -1; } } } }
  ok(`past half hull the Bell tolls within 5 seconds (${seen} seen)`, right && seen > 0); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
