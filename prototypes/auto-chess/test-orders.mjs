// Fleet orders: node test-orders.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd, step, battleHash } from './src/sim.js';
import { give, closed, ORDER, ORDERS, ORDER_LIST, advise } from './src/orders.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
const ready = (x, seed = 11, rounds = 0) => { const s = G.newRun(seed, 'standard', x); for (let i = 0; i < rounds; i++) { B.smartPrep(s); const b = G.startFight(s).battle; runToEnd(b); G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); } B.smartPrep(s); return s; };
const at = (b, t) => { while (b.tick < t && !b.over) step(b); return b; };
{ const b = G.startFight(ready(null)).battle; ok('a run without the switch has no orders', b.orders === null && !!closed(b, 'guns') && advise(b) === null); }
{ const s = ready({ o: 1 }), left = G.energyLeft(s), b = G.startFight(s).battle; ok('the Energy left at launch is what pays', b.orders.energy === left);
  b.orders.energy = ORDER.cost; ok('an order costs what it says', give(b, 'brace').ok && b.orders.energy === 0); ok('no Energy, no order', !give(b, 'guns').ok);
  b.orders.energy = 9; ok('each order is once a fight', !give(b, 'brace').ok); }
{ const run = plan => { const b = G.startFight(ready({ o: 1 }, 11, 3)).battle; b.orders.energy = 9; for (const [t, id] of plan) { at(b, t); give(b, id); } return runToEnd(b); };
  const plan = [[70, 'guns'], [110, 'brace'], [130, 'dark']];
  ok('the same orders at the same moments give the same fight', battleHash(run(plan)) === battleHash(run(plan)));
  ok('orders change a fight', battleHash(run(plan)) !== battleHash(run([]))); }
{ const b = at(G.startFight(ready({ o: 1 }, 11, 3)).battle, 60); b.orders.energy = 9; give(b, 'guns'); const was = b.tick; step(b); ok('All guns reaches every ship on the next tick', b.tick === was + 1 && b.events.some(e => e.type === 'order') && b.units.filter(u => u.side === 0 && !u.fixed && u.alive).every(u => u.volley || u.shots > 0)); }
{ const b = at(G.startFight(ready({ o: 1 }, 11, 3)).battle, 20); b.sector = 'loud'; b.orders.energy = 9; ok('nothing goes dark under a loud sky', !give(b, 'dark').ok && b.orders.energy === 9); }
{ const s = JSON.parse(JSON.stringify(ready({ b: 1, s: 1, f: 1 }))); ok('a run saved before orders existed plays on without them', !G.ordersOn(s) && G.startFight(s).battle.orders === null); }
{ const s = ready({ o: 1 }, 11, 4), b = G.startFight(s).battle; b.orders.energy = 9; at(b, 60); give(b, 'guns'); at(b, 90); give(b, 'brace'); runToEnd(b); const e = G.resolveFight(s, b).entry; ok('the debrief says what each order did', e.orders.length === 2 && e.orders[0].n > 0 && e.orders[0].n <= b.units.filter(u => u.side === 0).reduce((n, u) => n + u.dealt, 0) && e.orders[1].n >= 0); }
{ const words = ORDER_LIST.map(k => ORDERS[k].name + ' ' + ORDERS[k].text).join(' '); ok('no crew, no dashes, nothing hidden', !/crew|captain|Attention|—/i.test(words)); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
