// What comes back: node test-changed.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import * as Back from './src/changed.js';
import { createBattle, runToEnd, shipStats, step, applyDamage, battleHash } from './src/sim.js';
import { VAULT, DERELICTS } from './src/data.js';
import { playRun } from './tools/play.mjs';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
const run = (seed, x) => playRun(seed, 'casual', 'standard', x).s;
{ let off = true, most = 0, some = 0, whole = true; for (let seed = 1; seed <= 25; seed++) { if (run(seed, { o: 1 }).fleet.some(f => f.change || f.askedChange)) off = false; const k = run(seed, { o: 1, r: 1 }).fleet.filter(f => f.change).length; most = Math.max(most, k); some += k; }
  ok('nothing changes with the switch off', off); ok(`never more than ${Back.MOST} in a run (${some} in 25 runs)`, most <= Back.MOST && some > 20); }
const lost = (id, x = { r: 1 }) => { const s = G.newRun(5, 'standard', x), v = [...VAULT, ...DERELICTS].find(y => y.id === id); s.fleet.push({ ...v, power: v.power || v.id, uid: 1, refits: [], damaged: true, fresh: false, placed: { shell: 0, cell: 3 } }); Back.settle(s, [s.fleet[0]]); return s; };
{ const s = lost('escrow'), w = Back.waiting(s); ok('a lost ship offers two different changes', w.options.length === 2 && w.options[0].id !== w.options[1].id);
  const json = JSON.stringify(s); ok('the offer survives a save', JSON.stringify(Back.waiting(JSON.parse(json)).options) === JSON.stringify(w.options));
  ok('a change that was not offered is refused', !Back.choose(s, Back.CHANGE_LIST.find(k => !s.back.options.includes(k))).ok);
  Back.choose(s, w.options[0].id); ok('keeping one is no free repair', s.fleet[0].change === w.options[0].id && s.fleet[0].damaged && !Back.waiting(s));
  Back.settle(s, [s.fleet[0]]); ok('and it is asked only once', !s.back); }
{ const s = lost('escrow'); Back.choose(s, 'scrub'); ok('scrubbing leaves it damaged and unchanged', !s.fleet[0].change && s.fleet[0].damaged); Back.settle(s, [s.fleet[0]]); ok('and is final', !s.back); }
{ const s = lost('escrow'); ok('the fight can start with the choice unmade', G.startFight(s).ok && !s.back); }
{ const s = lost('freight', { r: 1 }); ok('Unclaimed Freight never changes', s.fleet[0].power === 'freight' && !s.back); }
const ship = (uid, side, cell, more = {}) => ({ uid, side, name: 'S' + uid, hull: 'cruiser', roles: ['picket'], refits: [], shell: 0, cell, ...more });
const base = shipStats(ship(1, 0, 3), null);
{ const h = shipStats(ship(1, 0, 3, { change: 'hollow' }), null); ok('Hollow: more damage, less hull', h.dmg > base.dmg * 1.35 && h.hp < base.hp * 0.8); }
{ const b = createBattle([ship(1, 0, 3, { change: 'root' }), ship(101, 1, 40)], 1); let moved = false; while (!b.over && b.tick < 300) { step(b); if (b.units[0].move || b.units[0].cell !== 3) moved = true; } ok('Rooted: it never leaves its cell', !moved && b.units[0].st.everyS < base.everyS); }
{ const b = createBattle([ship(1, 0, 3, { change: 'twice' }), ship(101, 1, 40)], 1), [u, foe] = b.units; applyDamage(b, foe, u, 9999, {}); const up = u.alive && u.hp > 0; applyDamage(b, foe, u, 9999, {}); ok('Unfinished: it gets up once, and that costs Exposure', up && !u.alive && Back.exposure(Back.report(b)) === Back.N.twice[0]); }
{ const b = createBattle([ship(1, 0, 3, { change: 'hunger' }), ship(2, 0, G.DEFENCE_SITES ? (await import('./src/geo.js')).BOARD[3].neighbours[0] : 4), ship(101, 1, 40)], 1), [u, mate, foe] = b.units; const short = mate.hp < mate.maxHp && u.hp === u.maxHp; u.hp = 50; applyDamage(b, u, foe, 60, {}); ok('Hungry: it feeds, and the others pay', short && u.hp > 50); }
{ const s = lost('escrow'), f = s.fleet[0]; s.back.options = ['root', 'hollow']; Back.choose(s, 'root'); const stay = !G.place(s, 1, 0, 9).ok && f.placed.cell === 3; G.unplace(s, 1); G.place(s, 1, 0, 9); ok('Rooted: it cannot be moved, and comes back to its own cell from reserve', stay && f.placed.cell === 3);
  s.fleet.push({ ...f, uid: 2, name: 'Mate', change: null, root: null, placed: { shell: 0, cell: 9 } }); ok('and nobody can swap it out of there', !G.place(s, 2, 0, 3).ok && f.placed.cell === 3);
  B.formUp(s); ok('and Form up leaves it alone', f.placed && f.placed.cell === 3); }
{ const b = createBattle([ship(1, 0, 3), ship(2, 0, (await import('./src/geo.js')).BOARD[3].neighbours[1], { change: 'awake' }), ship(101, 1, (await import('./src/geo.js')).BOARD[3].neighbours[0], { shell: 1 })], 1); let first = null; while (!first && b.tick < 100) { step(b); first = b.events.find(e => e.type === 'fire' && e.from === 101); } ok('Unblinking: the hunter shoots it first', first && first.to === 2); }
{ let real = true; for (const v of VAULT) for (let seed = 1; seed < 9; seed++) { const s = lost(v.id); if (!s.back) { real = real && v.power === 'freight'; continue; } if (s.back.options.includes('root') && v.roles[0] !== 'lance') real = false; if (v.roles[0] === 'picket' && s.back.options.some(k => k === 'hollow' || k === 'awake')) real = false; if (new Set(s.back.options).size !== 2 || s.back.options.includes(undefined)) real = false; } ok('every ship gets two changes that suit it', real); }
{ const s = lost('escrow'); s.fleet[0].change = 'reply'; const f = G.startFight(s); G.resolveFight(s, runToEnd(f.battle)); ok('Answering: Exposure after the fight, and the report says so', s.history[0].answered === Back.N.reply[2]); }
{ const s = lost('escrow'); s.fleet[0].change = 'hollow'; G.sendBack(s, 1); ok('the vault takes a change off', !s.vault.find(v => v.id === 'escrow').change); }
{ const a = playRun(9, 'smart', 'standard', { r: 1, o: 1 }).s, b = playRun(9, 'smart', 'standard', { r: 1, o: 1 }).s; ok('the same seed plays the same', JSON.stringify(a.history) === JSON.stringify(b.history)); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
