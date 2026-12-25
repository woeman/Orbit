// Checks for the reserve list: fair duels, legal rivals, fleet codes, the ladder's
// rules and what a grudge does.   node test-rivals.mjs      about 20 seconds
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rng } from './src/sim.js';
import { VAULT, REFITS, POWERS } from './src/data.js';
import { BUDGET, SHIPS, OUR_CELLS, turned, isOurs, fault, fleetCost, duel, outcome } from './src/rivals/duel.js';
import { STYLES, randomFleet, vary, cross, inStyle } from './src/rivals/breed.js';
import { SHIP_LIST, REFIT_LIST, encode, decode, cleanName } from './src/rivals/code.js';
import { PEOPLE, INTRO, TOP, say } from './src/rivals/people.js';
import * as L from './src/rivals/ladder.js';
import * as D from './src/rivals/draft.js';
import * as G from './src/game.js';
let pass = 0, failed = 0;
const test = (name, f) => { try { f(); pass++; console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); } };
const IDS = Object.keys(STYLES), r = rng(5);

test('the two halves match cell for cell', () => {
  assert.equal(OUR_CELLS.length, 19);
  for (const c of OUR_CELLS) { assert.equal(turned[turned[c]], c); assert.ok(!isOurs(turned[c])); }
});
test('neither side has the edge', () => {
  let w = 0; const N = 1200;
  for (let i = 0; i < N; i++) { const a = randomFleet(IDS[i % 13], r), b = randomFleet(IDS[(i * 7 + 3) % 13], r); w += outcome(a, b, i) > 0.5; w += outcome(b, a, i + 9000) > 0.5; }
  assert.ok(Math.abs(w / (2 * N) - 0.5) < 0.045, 'first side won ' + w / (2 * N));
});
test('the same duel ends the same way twice', () => { for (let i = 0; i < 20; i++) { const a = randomFleet('free', r), b = randomFleet('free', r); assert.equal(outcome(a, b, i), outcome(a, b, i)); } });
test('every power works on either side', () => {
  for (const v of VAULT) for (const sd of [0, 1]) { const f = [{ id: v.id, refits: [], shell: 1, cell: OUR_CELLS[4] }], e = randomFleet('free', r); const x = outcome(...(sd ? [e, f] : [f, e]), 3); assert.ok(x >= 0 && x <= 1, v.id); }
});
test('thirteen rivals, each legal, in its own style, with words', () => {
  assert.equal(Object.keys(L.RIVALS).length, 13);
  for (const [id, x] of Object.entries(L.RIVALS)) {
    for (const f of [x.fleet, ...x.books]) { assert.equal(fault(f), null, id); assert.ok(inStyle(f, x.style), id + ' is out of style'); }
    for (const k of ['name', 'job', 'way', 'meet', 'win', 'lose', 'grudge', 'callout', 'paint']) assert.ok(PEOPLE[id][k], id + ' has no ' + k);
    assert.ok(!/[{}]|undefined/.test(say(id, 'grudge', 'Bylaw')));
  }
});
test('the words follow the house rules', () => {
  const all = JSON.stringify([PEOPLE, INTRO, TOP]);
  assert.ok(!/—|crew|pilot|captain|attention|color\b|armor/i.test(all), (all.match(/—|crew|pilot|captain|attention|color\b|armor/i) || [])[0]);
});
test('the list gets harder towards the top', () => {
  const rate = L.fresh().order.filter(x => x !== L.YOU).map(id => L.RIVALS[id].rate);
  for (let i = 1; i < rate.length; i++) assert.ok(rate[i] <= rate[i - 1], rate.join());
  assert.ok(rate[12] < 0.12 && rate[0] > 0.7);
});
test('breeding stays legal and in style', () => { for (const k of IDS) { let f = randomFleet(k, r); for (let i = 0; i < 25; i++) { f = i % 5 ? vary(f, k, r, 1 + i % 3) : cross(f, randomFleet(k, r), k, r); assert.equal(fault(f), null, k); assert.ok(inStyle(f, k), k); } } });
test('a code brings back the same fleet', () => { for (let i = 0; i < 300; i++) { const f = randomFleet(IDS[i % 13], r), c = decode('look: https://x.test/a.html#fleet-' + encode(f, 'Iron  Tide!') + ' '); assert.ok(c.ok, c.msg); assert.equal(c.name, 'IRON TIDE'); const flat = z => z.map(x => [x.id, x.shell, x.cell, ...x.refits.slice().sort()].join()).join('|'); assert.equal(flat(c.fleet), flat(f)); } });
test('codes cover every ship and refit', () => { for (const v of VAULT) assert.ok(SHIP_LIST.includes(v.id), v.id); for (const k of Object.keys(REFITS)) assert.ok(REFIT_LIST.includes(k), k); });
test('a damaged or made-up code is turned away', () => {
  const good = encode(randomFleet('free', r), 'A'); let slipped = 0;
  for (let i = 0; i < 3000; i++) { const at = 2 + Math.floor(r() * (good.length - 2)), ch = 'ABCxyz019-_'[Math.floor(r() * 11)]; if (ch === good[at]) continue; const c = decode(good.slice(0, at) + ch + good.slice(at + 1)); if (c.ok) { slipped++; assert.equal(fault(c.fleet), null); } }
  assert.ok(slipped < 5, slipped + ' got through');
  for (const t of ['', null, 'hello', '~~~', 'A~' + 'A'.repeat(50), 'A~' + '_'.repeat(5000), '<img src=x>~AAAAAAAAAAAA', '__proto__~AAAAAAAAAA', good.slice(0, -4)]) assert.equal(decode(t).ok, false, String(t).slice(0, 20));
  assert.equal(cleanName('<b>x</b>"&'), 'BXB');
});
test('bad fleets are named as such', () => {
  const x = (o = {}) => ({ id: 'margin', refits: [], shell: 1, cell: OUR_CELLS[0], ...o });
  for (const f of [null, [], [x(), x()], [x({ cell: turned[OUR_CELLS[0]] })], [x({ id: 'constructor' })], [x({ refits: ['toString'] })], [x({ refits: ['coil', 'coil'] })], [x({ shell: 2.5 })], [x({ cell: 99 })], [x({ refits: null })], Array.from({ length: SHIPS + 1 }, (_, i) => x({ id: VAULT[i].id, cell: OUR_CELLS[i] }))]) assert.ok(fault(f), JSON.stringify(f));
});
test('you climb by winning and only within reach', () => {
  const l = L.fresh(); assert.equal(L.rankOf(l), 14);
  assert.equal(L.terms(l, l.order[9]), 'far'); assert.equal(L.terms(l, l.order[10]), 'climb');
  const id = l.order[11], o = L.settle(l, id, true, L.rivalFleet(id), 'Bylaw');
  assert.equal(o.now, 12); assert.equal(L.rankOf(l, id), 13); assert.equal(L.stand(l, id).grudge, 1); assert.ok(o.studies);
  const p = L.settle(l, id, true, L.rivalFleet(id), 'Bylaw'); assert.equal(p.kind, 'practice'); assert.equal(L.rankOf(l), 12); assert.equal(L.stand(l, id).grudge, 2);
  const q = L.settle(l, id, false, L.rivalFleet(id), 'Bylaw'); assert.ok(q.even); assert.equal(L.rankOf(l), 12); assert.equal(L.stand(l, id).grudge, 0);
  assert.equal(new Set(l.order).size, 14);
});
test('a grudge leads to a call-out, and standing down costs a place', () => {
  for (const how of ['win', 'lose', 'down']) {
    const l = L.fresh(), id = l.order[12]; L.settle(l, id, true, L.rivalFleet(id), 'x'); l.duels = 4; assert.equal(L.callOut(l), id); assert.equal(L.terms(l, id), 'call'); assert.equal(L.terms(l, l.order[11]), 'wait');
    const was = L.rankOf(l); if (how === 'down') L.standDown(l); else L.settle(l, id, how === 'win', L.rivalFleet(id), 'x');
    assert.equal(L.rankOf(l), how === 'win' ? was : was + 1, how); assert.equal(l.call, null); assert.equal(L.stand(l, id).grudge, 0);
  }
});
test('study keeps the style and the Flux, and says only what changed', () => {
  for (const id of IDS.slice(0, 6)) for (const g of [1, 3]) {
    const l = L.fresh(), foe = randomFleet('free', r), was = L.rivalFleet(id, l); L.stand(l, id).grudge = g;
    let n = 0, x; const it = L.study(l, id, foe); do { x = it.next(); n++; } while (!x.done);
    assert.equal(n - 1, 6 * L.tries(l, id)); assert.equal(fault(x.value.fleet), null); assert.ok(inStyle(x.value.fleet, id));
    assert.deepEqual(x.value.changed, L.changes(was, x.value.fleet)); assert.ok(!/undefined|NaN/.test(L.changeText(x.value.changed)));
    L.learn(l, id, x.value); assert.deepEqual(L.rivalFleet(id, l), x.value.fleet);
  }
});
test('study makes a rival better against the fleet that beat it', () => {
  let a = 0, b = 0;
  for (const id of IDS) { const l = L.fresh(), foe = vary(L.RIVALS.free.fleet, 'free', r, 1), now = L.rivalFleet(id, l); L.stand(l, id).grudge = 2; const it = L.study(l, id, foe); let x; do x = it.next(); while (!x.done); for (let q = 0; q < 20; q++) { a += outcome(now, foe, 500 + q); b += outcome(x.value.fleet, foe, 500 + q); } }
  console.log('     before ' + (a / 260).toFixed(2) + ', after ' + (b / 260).toFixed(2)); assert.ok(b > a * 1.1);
});
test('a broken or old save still opens', () => {
  for (const x of [null, 5, {}, { v: 1, order: 'no' }, { v: 1, order: ['ghost', 'you', 'you', 'pack'], at: { pack: { grudge: 1, fleet: [{ id: 'gone' }] }, ghost: {} }, call: 'ghost', news: [1, 2, 3, 4], fleet: 'x' }]) {
    const l = L.mend(x); assert.equal(l.order.length, 14); assert.equal(new Set(l.order).size, 14); assert.equal(l.call, null); for (const id of IDS) assert.equal(fault(L.rivalFleet(id, l)), null);
  }
  const l = L.fresh(); L.settle(l, l.order[12], true, L.rivalFleet(l.order[12]), 'x'); assert.deepEqual(L.mend(JSON.parse(JSON.stringify(l))), l);
});
test('building a fleet always gives back what it cost', () => {
  const s = D.newDraft(null, { id: 'pack', name: 'x', theirs: L.rivalFleet('pack') }, 1); assert.equal(s.flux, BUDGET);
  for (let i = 0; i < 40; i++) { const f = randomFleet('free', r); D.load(s, f); assert.equal(s.flux, BUDGET - fleetCost(f)); D.fitOut(s); assert.ok(s.flux >= 0); assert.equal(fault(D.fleetOf(s)), null); assert.equal(s.vault.length + s.fleet.length, VAULT.length); const y = s.fleet.find(z => z.refits.length); if (y) D.strip(s, y.uid, y.refits[0]); assert.equal(s.flux, BUDGET - fleetCost(D.fleetOf(s))); }
  for (const f of s.fleet.slice()) G.sendBack(s, f.uid); assert.equal(s.flux, BUDGET); assert.equal(s.fleet.length, 0);
});
test('ships cannot stand on the other half', () => { const s = D.newDraft(randomFleet('free', r), { id: 'pack', name: 'x', theirs: L.rivalFleet('pack') }, 1); const f = s.fleet[0], was = { ...f.placed }; assert.equal(G.place(s, f.uid, 1, turned[OUR_CELLS[0]]).ok, false); assert.deepEqual(f.placed, was); });
test('logic uses no clock and no Math.random', () => { for (const f of ['duel', 'breed', 'code', 'ladder', 'draft']) assert.ok(!/Math\.random|Date\.now|performance/.test(fs.readFileSync(new URL('./src/rivals/' + f + '.js', import.meta.url), 'utf8').replace(/\/\/.*/g, '')), f); });
console.log(`${pass} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
