// Form up keeps clear of bursting shells and ranged cells: node test-form.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd } from './src/sim.js';
import { BOARD, LOW } from './src/geo.js';
import { grade, openField } from './src/fields/fields.js';
import { planText } from './src/data.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
const at = (seed, rounds) => { const s = G.newRun(seed, 'standard'); for (let i = 0; i < rounds && s.phase === 'prep'; i++) { B.smartPrep(s); const b = G.startFight(s).battle; runToEnd(b); G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); } return s; };
const beside = s => { const d = G.deployed(s).filter(f => !B.helps(f)); let k = 0; for (const a of d) for (const b of d) if (a.uid < b.uid && a.placed.shell === b.placed.shell && BOARD[a.placed.cell].neighbours.includes(b.placed.cell)) k++; return k; };
{ let pairs = 0, ranged = 0, runs = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const s = at(seed, 4); if (s.phase !== 'prep') continue; runs++;
    for (const f of s.fleet) { G.unplace(s, f.uid); f.fresh = true; } // all free to place
    while (G.deployed(s).length < Math.min(G.cap(s), s.fleet.length)) { const k = G.deployed(s).length; B.formUp(s); if (G.deployed(s).length === k) break; }
    pairs += beside(s); ranged += G.deployed(s).filter(f => G.isRanged(s, f)).length;
  }
  console.log("     pairs side by side", pairs, "in", runs, "fleets"); ok('Form up leaves gaps from round 3 on (25 pairs before)', runs > 15 && pairs <= runs / 5);
  ok('Form up puts nobody in a cell the hunter has the range of', ranged === 0); }
{ const s = at(3, 3), f = s.fleet[0]; for (const o of s.fleet) { G.unplace(s, o.uid); o.fresh = true; } f.roles = ['picket']; f.power = 'margin'; s.fleet = [f];
  B.formUp(s); const was = { ...f.placed }; G.unplace(s, f.uid); s.wave.ranged = [was]; B.formUp(s);
  ok('it picks another cell when its first choice is ranged', f.placed.cell !== was.cell && f.placed.shell === LOW);
  { const g = { ...f, uid: 99, placed: null, fresh: true }; s.fleet.push(g); f.fresh = false; f.hull = 'corvette'; s.wave.ranged = [{ ...f.placed }]; s.roundStart[f.uid] = { ...f.placed };
    const r = B.formUp(s); ok('filling a berth says who still stands in a ranged cell, and a second press moves them', r.again === f && /again/.test(B.againText(s, f)) && (B.formUp(s), !G.isRanged(s, f))); G.unplace(s, 99); s.fleet.pop(); } }
{ let near = 0, seen = 0; // a blast of 120 is more than a small or damaged ship should be given
  for (let seed = 1; seed <= 40; seed++) { const s = G.newRun(seed, 'standard', { f: 1, fields: { 4: 'station' } }); s.round = 4; openField(s, G.colonyDir()); if (!s.field || s.field.id !== 'station') continue; seen++; s.flux = 30;
    B.casualPrep(s); for (const f of G.deployed(s)) if (grade(s.field, f.placed.shell, f.placed.cell, f) < 0) near++; }
  ok('Form up keeps small ships off the dying station', seen > 30 && near === 0); }
{ const w = ships => planText({ plan: 'siege', ships }), c = { pattern: 'spear', hull: 'corvette' }, h = { pattern: 'x', hull: 'cruiser' }, r = { pattern: 'rasp', hull: 'destroyer' };
  ok('a siege only promises the guns it has', !/heavy|Rasp/.test(w([c])) && /heavy/.test(w([c, h])) && !/Rasp/.test(w([c, h])) && /Rasp/.test(w([r])) && !/heavy/.test(w([r, c]))); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
