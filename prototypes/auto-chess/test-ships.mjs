// Tests for ship attacks, desks and matched refits: node test-ships.mjs
import { BOARD, LOW, HIGH, dot, lineOfSight, cellPos } from './src/geo.js';
import { VAULT, DERELICTS, REFITS } from './src/data.js';
import { SIGNATURES, DESKS, DESK_ORDER, attackText, attackValue, deskOf, deskCounts } from './src/ships.js';
import { createBattle, step, runToEnd, battleHash } from './src/sim.js';
import * as G from './src/game.js';

let pass = 0, failed = 0;
const check = (name, ok, more = '') => { ok ? pass++ : failed++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (more !== '' ? '  (' + more + ')' : '')); };
const ALL = [...VAULT, ...DERELICTS];

// ---------- the data ----------
check('all 49 ships have a signature, and nothing else does', ALL.length === 49 && Object.keys(SIGNATURES).length === 49 && ALL.every(v => SIGNATURES[v.power]));
check('no two ships share a job or an attack name', new Set(ALL.map(v => SIGNATURES[v.power].job)).size === 49 && new Set(ALL.map(v => SIGNATURES[v.power].name)).size === 49);
check('every matched refit exists', ALL.every(v => REFITS[SIGNATURES[v.power].match]));
const texts = ALL.flatMap(v => [attackText(v), attackText({ ...v, refits: [SIGNATURES[v.power].match] })]);
check('every attack has a plain sentence of at most 16 words', texts.every(t => t && !/NaN|undefined/.test(t) && t.split(' ').length <= 16), texts.find(t => t.split(' ').length > 16) || '');
check('the matched refit changes the sentence', ALL.every(v => attackText(v) !== attackText({ ...v, refits: [SIGNATURES[v.power].match] })), ALL.filter(v => attackText(v) === attackText({ ...v, refits: [SIGNATURES[v.power].match] })).map(v => v.id).join());
const same = {};
for (const v of ALL) { const g = SIGNATURES[v.power], k = [v.hull, v.roles[0], g.kind].join(); (same[k] = same[k] || []).push(v.id); }
check('no two ships of one hull and role share a kind of attack', Object.values(same).every(l => l.length === 1), Object.values(same).filter(l => l.length > 1).join(' | '));
check('every desk has at least six ships, and three by round 3', DESK_ORDER.every(d => ALL.filter(v => deskOf(v) === d).length >= 6 && VAULT.filter(v => deskOf(v) === d && v.level <= 2).length >= 3));

// ---------- a bench for one attack ----------
const up = [1, 0, 0];
const by = dir => BOARD.map(c => c.id).sort((a, c) => dot(BOARD[c].dir, dir) - dot(BOARD[a].dir, dir));
const [c0, c1, c2] = by(up);
const col = { uid: 200, side: 0, kind: 'colony', name: 'The colony', pos: G.colonyDir().map(x => x * 1.06), hp: 600, maxHp: 600 };
const mine = (uid, id, over = {}) => { const v = ALL.find(x => x.id === id); return { uid, side: 0, id, power: v.power, name: v.name, hull: v.hull, roles: v.roles, refits: [], shell: LOW, cell: c1, hpFrac: 1, ...over }; };
const foe = (uid, over = {}) => ({ uid, side: 1, name: 'Foe', hull: 'battleship', roles: ['picket'], refits: [], shell: LOW, cell: c0, hpFrac: 1, ...over });
const fight = (specs, seed = 4) => { const b = createBattle([...specs, col], seed, { approachDir: up, colonyKnown: true }); for (const u of b.units) if (!u.fixed) { u.cloaked = false; u.cloakLeft = 0; u.ambushShots = 0; } return b; };
const U = (b, uid) => b.units.find(u => u.uid === uid);
const run = (b, n, fn) => { for (let i = 0; i < n && !b.over; i++) { step(b); fn && fn(b); } };
const sigs = (b, n) => { const s = {}; run(b, n, x => { for (const e of x.events) { const k = e.type === 'sig' ? e.kind : e.type; s[k] = (s[k] || 0) + 1; } }); return s; };

{ const b = fight([mine(1, 'lien'), foe(100)]); check('a hold keeps its target in place', sigs(b, 60).hold > 0 && U(b, 100).rootedUntil > 0); }
{ const b = fight([mine(1, 'diligence', { shell: HIGH }), foe(100)]); check('a mark lands and lasts', sigs(b, 60).mark > 0 && U(b, 100).markedUntil > 0); }
{ const shots = id => { const b = fight([mine(1, id, { hull: 'battleship', roles: ['picket'] }), foe(100, { uid: 100 })]); let n = 0; run(b, 200, x => { n += x.events.filter(e => e.type === 'fire' && e.from === 100).length; }); return n; };
  check('jams slow the target\'s guns', shots('hold') < shots('margin'), shots('margin') + ' -> ' + shots('hold') + ' shots'); }
{ const b = fight([mine(1, 'letter'), foe(100)]); check('a leak hurts between shots', sigs(b, 80).leak > 3); }
{ const b = fight([mine(1, 'petty'), foe(100)]); const t = []; run(b, 60, x => { if (x.events.some(e => e.type === 'fire' && e.from === 1)) t.push(x.tick); });
  check('a burst is three quick shots, then a wait', t[1] - t[0] <= 3 && t[2] - t[1] <= 3 && t[3] - t[2] >= 6, t.slice(0, 5).join()); }
{ const b = fight([mine(1, 'notice'), foe(100), foe(101, { cell: c2 })]); check('a splash reaches the ship beside the target', sigs(b, 80).splash > 0); }
{ const b = fight([mine(1, 'under'), mine(2, 'arrears', { cell: c2, hpFrac: 0.3 }), foe(100)]); check('a mending attack repairs the worst hurt ship', sigs(b, 60).mend > 0); }
{ const b = fight([mine(1, 'bid'), foe(100)]), st = U(b, 1).st.dmg; let far = 0; run(b, 40, x => { for (const e of x.events) if (e.type === 'fire' && e.from === 1 && e.hit) far = Math.max(far, e.dmg); }); check('a close attack hits harder from the next cell', far >= Math.round(st * 1.25), st + ' -> ' + far); }
check('a matched refit makes the effect half as strong again', attackValue({ power: 'lien', refits: ['plate'] }) === 3 && attackValue({ power: 'petty', refits: ['drive'] }) === 4);

// ---------- reworked powers ----------
{ const b = fight([mine(1, 'tally', { shell: HIGH }), mine(2, 'petty'), mine(3, 'moving', { cell: c2 }), foe(100, { hull: 'titan' })]); let free = 0; run(b, 200, x => { free += x.events.filter(e => e.type === 'power' && e.uid === 1).length; });
  check('Tally Nine answers every ninth hit', free >= 1, free + ' free shots'); }
{ const b = fight([mine(1, 'petty', { shell: HIGH }), foe(100, { hull: 'corvette', roles: ['picket'], hpFrac: 0.05 })]); runToEnd(b); check('Petty Cash brings home 1 Flux if it lives', b.result === 'win' && b.loot === 1, b.loot); }
{ const b = createBattle([mine(1, 'hush'), mine(2, 'arrears', { cell: c2 }), foe(100), col], 4, { approachDir: up }); check('Hush Fund cloaks the ship beside it', U(b, 2).cloaked);
  let shown = 0, shots = 0; run(b, 30, x => { if (x.events.some(e => e.type === 'fire' && e.from === 1)) { shots++; if (!U(x, 1).cloaked && U(x, 1).cloakLeft > 0) shown++; } }); check('and firing does not break its cloak', shots > 0 && shown === 0, shots + ' shots'); }
{ const taken = pal => { const b = fight([mine(1, 'bearer'), ...(pal ? [mine(2, 'freight', { cell: BOARD[c1].neighbours.find(c => c !== c0) })] : []), foe(100, { hull: 'titan' })]); for (const u of b.units) u.rootedUntil = 9999; U(b, 1).hp = U(b, 1).maxHp = 5000; let d = 0; run(b, 200, x => { for (const e of x.events) if (e.type === 'fire' && e.to === 1 && e.hit) d = Math.max(d, e.dmg); }); return d; };
  check('Bearer Bond takes a third less while alone', taken(false) > 0 && taken(false) <= taken(true) * 0.72, taken(true) + ' -> ' + taken(false)); }
{ const b = fight([mine(1, 'minute', { hull: 'titan' }), foe(100, { hull: 'titan' })]); let at = 0; run(b, 100, x => { if (x.events.some(e => e.type === 'sig' && e.kind === 'jam')) at = at || x.tick; }); check('Board Minute jams everything in sight at 10 seconds', at === 100, at / 10 + ' s'); }
{ const anti = by([-1, 0, 0])[0]; const b = fight([mine(1, 'bond', { cell: anti }), foe(100)]); const L = U(b, 1), F = U(b, 100); L.st = { ...L.st, range: 9 }; L.rootedUntil = F.rootedUntil = 999;
  for (let i = 0; i < 60; i++) { b.lastSeen[0].set(100, { pos: F.pos, tick: b.tick }); step(b); }
  const s = [mine(1, 'bond', { cell: anti }), mine(2, 'freight', { cell: c1 }), foe(100, { hull: 'titan' })]; const d = fight(s); U(d, 1).st = { ...U(d, 1).st, range: 9 }; let through = 0;
  run(d, 40, x => { for (const e of x.events) if (e.type === 'fire' && e.from === 1 && !lineOfSight(U(x, 1).pos, U(x, 100).pos)) through++; }); check('Long Bond shoots through the moon at what the fleet can see', through > 0, through + ' shots'); }

// ---------- desks ----------
check('desk counts follow the fleet', deskCounts([{ power: 'lien' }, { power: 'bid' }, { power: 'petty' }]).collections === 2);
{ const b = fight([mine(1, 'lien'), mine(2, 'margin', { cell: c2 }), foe(100)]); check('two ships of a desk switch its bonus on, three raise it', b.desk.collections === 1 && fight([mine(1, 'lien'), mine(2, 'margin', { cell: c2 }), mine(3, 'bid', { shell: HIGH }), foe(100)]).desk.collections === 2); }
{ // Ships from our side never carry a desk to the hunter's, and its ships have no attacks of their own.
  const b = fight([mine(1, 'lien'), foe(100)]); check('hunter ships have no signature', !U(b, 100).sig); }
{ const b = fight([mine(1, 'escrow', { shell: HIGH }), mine(2, 'silent'), mine(3, 'bylaw', { cell: c2 }), foe(100)]); check('Counsel at three turns the first shot aside', sigs(b, 60).object > 0); }
{ const b = fight([mine(1, 'widow', { cell: c1 }), mine(2, 'ash', { cell: c2, hpFrac: 0.02 }), mine(3, 'under', { shell: HIGH, hpFrac: 0.5 }), foe(100, { hull: 'titan', roles: ['lance'] })]);
  let healed = 0, dead = false; run(b, 200, x => { if (x.events.some(e => e.type === 'destroyed' && e.uid === 2)) { dead = true; healed += x.events.filter(e => e.type === 'sig' && e.kind === 'mend' && e.uid === 2).length; } }); check('Claims patches the rest when a ship is lost', dead && healed >= 1, healed + ' patched'); }
{ const s = G.newRun(11); let seen = 0, n = 0; for (let i = 1; i <= 60; i++) { const r = G.newRun(i); r.flux = 20; r.fleet = [{ uid: 1, ...ALL.find(v => v.id === 'lien'), refits: [], placed: null }]; r.vault = r.vault.filter(v => v.id !== 'lien'); G.refreshOffers(r); n++; if (G.offeredShips(r).some(v => deskOf(v) === 'collections')) seen++; }
  check('the vault always offers a ship from a desk you have started', seen === n && s, seen + '/' + n); }
{ const go = () => { const b = fight([mine(1, 'blind'), mine(2, 'moving', { cell: c2 }), mine(3, 'hands', { shell: HIGH }), foe(100), foe(101, { shell: HIGH })], 9); return battleHash(runToEnd(b)); }; check('the same fight plays out the same way', go() === go()); }

console.log(`\n${pass} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
