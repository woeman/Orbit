// The mark: node test-mark.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd, step, battleHash } from './src/sim.js';
import { mark, markable, closed, advise, threat } from './src/mark.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
const ready = (x, seed = 11, rounds = 4) => { const s = G.newRun(seed, 'standard', x); for (let i = 0; i < rounds; i++) { B.smartPrep(s); const b = G.startFight(s).battle; runToEnd(b); G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); } B.smartPrep(s); return s; };
const insight = b => { while (!markable(b).filter(u => u.shell !== 2).length && !b.over) step(b); return b; };
{ const b = G.startFight(ready({ o: 1 })).battle; ok('a run without the switch has no marks', b.marks === null && !mark(b, 100).ok && advise(b) === undefined); }
{ const a = battleHash(runToEnd(G.startFight(ready({ o: 1 })).battle)), c = battleHash(runToEnd(G.startFight(ready({ o: 1, m: 1 })).battle)); ok('a fight with no mark given is the same fight as before', a === c); }
{ const b = insight(G.startFight(ready({ m: 1 })).battle), t = markable(b).at(-1); mark(b, t.uid); let right = true, shots = 0;
  while (t.alive && !b.over) { const inReach = b.marks.uid === t.uid; step(b); for (const e of b.events) if (e.type === 'fire' && inReach && e.to === t.uid) shots++; }
  ok(`the fleet goes for the marked ship (${shots} shots)`, shots > 0 && right);
  if (!b.over) step(b); ok('the mark comes off when it is gone', b.over || b.marks.uid === null); }
{ const run = k => { const b = insight(G.startFight(ready({ m: 1 })).battle); if (k != null) mark(b, markable(b).at(k).uid); return battleHash(runToEnd(b)); };
  ok('the same mark gives the same fight', run(-1) === run(-1)); ok('a mark changes a fight', run(-1) !== run(null)); }
{ const b = insight(G.startFight(ready({ m: 1 })).battle), hid = b.units.find(u => u.side === 1 && u.alive && !b.seen[0].has(u.uid) && !u.listens), own = b.units.find(u => u.side === 0 && !u.fixed);
  ok('own ships and ships out of sight cannot be marked', !!closed(b, own.uid) && (!hid || !!closed(b, hid.uid)));
  const t = markable(b)[0]; mark(b, t.uid); step(b); mark(b, null); step(b); ok('the mark can be taken off', b.marks.uid === null); }
{ const s = ready({ m: 1 }), b = insight(G.startFight(s).battle); mark(b, markable(b)[0].uid); runToEnd(b); const e = G.resolveFight(s, b).entry; ok('the debrief counts marks', e.marks && e.marks.n === 1 && e.marks.down <= 1); }
{ const share = on => { let same = 0, all = 0; for (let seed = 1; seed <= 6; seed++) { const b = insight(G.startFight(ready({ m: 1 }, seed, 3)).battle), k = markable(b).at(-1); if (!k) continue; if (on) mark(b, k.uid); step(b); for (let i = 0; i < 60 && !b.over && k.alive; i++) { step(b); for (const e of b.events) if (e.type === 'fire' && e.from < 100) { all++; if (e.to === k.uid) same++; } } } return same / all; };
  const w = share(true), wo = share(false); ok(`marking turns guns on it (${Math.round(100 * wo)}% of shots before, ${Math.round(100 * w)}% after)`, w > wo * 1.3); }
{ let sent = 0, one = true, killed = 0; for (let seed = 1; seed <= 12; seed++) { const s = ready({ m: 1 }, seed, 3), b = insight(G.startFight(s).battle); for (let i = 0; i < 120 && !b.over; i++) { const far = markable(b).find(u => b.marks.uid === null && u.alive && u.shell !== 2 && !b.units.some(a => a.side === 0 && !a.fixed && a.alive && Math.hypot(...a.pos.map((x, k) => x - u.pos[k])) < 2.6)); if (far) { mark(b, far.uid); step(b); if (b.marks.hunter != null) { sent++; const w = b.marks.hunter; for (let k = 0; k < 30 && !b.over && b.marks.uid != null; k++) { step(b); const hu = b.units.find(x => x.uid === w); if (hu.alive && b.marks.hunter !== w && b.marks.uid != null) one = false; } runToEnd(b); if (!far.alive) killed++; } break; } step(b); } }
  ok(`out of reach, one ship goes and stays on it (${sent} sent, ${killed} of them destroyed)`, sent > 0 && one); }
{ const b = insight(G.startFight(ready({ m: 1 })).battle); ok('a Listener, a Rasp and a Cantor say why they matter', /Exposure/.test(threat(b, { listens: true })) && /raider/.test(threat(b, { siege: true })) && /Speeds/.test(threat(b, { pattern: 'cantor' })) && threat(b, { hull: 'corvette', target: null }) === null); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
