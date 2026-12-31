// Expend a ship: node test-expend.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd, step, battleHash } from './src/sim.js';
import { send, closed, marks, able, forecast, strikeOf, advise, EXPEND, LAST, report } from './src/expend.js';
import { extrasFromHash, hashTail } from './src/replay/ui.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
const ready = (x, seed = 11, rounds = 3) => { const s = G.newRun(seed, 'standard', x); for (let i = 0; i < rounds; i++) { B.smartPrep(s); const b = G.startFight(s).battle; runToEnd(b); G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); } B.smartPrep(s); return s; };
const until = (b, f) => { while (!b.over && !f()) step(b); return b; };
const open = s => { const b = G.startFight(s).battle; return until(b, () => !closed(b)); };
{ const b = G.startFight(ready({ o: 1 })).battle; ok('a run without the switch cannot expend', b.expend === null && !!closed(b) && advise(b) === null); }
{ const a = runToEnd(G.startFight(ready({ o: 1 })).battle), b = runToEnd(G.startFight(ready({ o: 1, e: 1 })).battle); ok('having the choice changes nothing until it is used', battleHash(a) === battleHash(b)); }
{ const s = ready({ e: 1 }), b = open(s), u = able(b)[0], t = marks(b)[0], fleet = s.fleet.length, said = forecast(u, t);
  ok('the number shown is drive plus hull', said.dmg === Math.round(EXPEND.drive + EXPEND.hull * u.hp) && said.dmg === strikeOf(u));
  ok('it goes', send(b, u.uid, t.uid).ok && !send(b, able(b)[1].uid, t.uid).ok);
  until(b, () => b.expend.did || !u.alive); ok('it hits and is gone', !u.alive && u.expended && b.expend.did.dmg > 0);
  runToEnd(b); const e = G.resolveFight(s, b).entry;
  ok('it leaves the fleet for good', s.fleet.length === fleet - 1 && !s.fleet.some(f => f.uid === u.uid) && !s.vault.some(v => v.id === u.id) && !e.lost.includes(u.name));
  ok('the register and the debrief remember it', s.register.length === 1 && report(e).includes(u.name)); }
{ let many = 0, clash = 0, last = 0; for (let i = 1; i <= 40; i++) { const s = ready({ e: 1, f: 1 }, i), b = open(s); if (b.over) continue; const u = able(b)[i % able(b).length], t = marks(b)[0]; send(b, u.uid, t.uid); many++;
    while (!b.over) { step(b); const live = b.units.filter(o => o.alive && !o.fixed && !o.expending && !o.move); if (new Set(live.map(o => o.shell + ':' + o.cell)).size !== live.length) clash++; if (u.pos.some(Number.isNaN)) clash++; } last += !!(b.expend.did || u.alive); }
  ok(`${many} strikes: no two ships share a cell and every flight ends`, many > 30 && !clash && last === many); }
{ const s = ready({ e: 1 }); s.register = [1, 2, 3].slice(0, EXPEND.perRun); const b = G.startFight(s).battle; until(b, () => marks(b).length); ok('there is a limit for the run', b.expend.left === 0 && /this run/.test(closed(b))); }
{ const b = open(ready({ e: 1 })); for (const u of able(b).slice(1)) u.alive = false; ok('the last ship cannot be expended', /last ship/.test(closed(b))); }
{ const run = () => { const b = open(ready({ e: 1 })); send(b, able(b)[0].uid, marks(b)[0].uid); return battleHash(runToEnd(b)); }; ok('the same choice gives the same fight', run() === run()); }
{ const s = JSON.parse(JSON.stringify(ready({ o: 1, b: 1 }))); ok('a run saved before this existed plays on without it', G.startFight(s).battle.expend === null); }
ok('a shared address carries it', hashTail({ o: 1, e: 1 }) === '~oe' && extrasFromHash('#seed-4-calm~oe').e === 1 && !extrasFromHash('#seed-4-calm~o').e);
ok('no crew, no dashes, nothing hidden', !/crew|captain|Attention|—/i.test(JSON.stringify(LAST)));
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
