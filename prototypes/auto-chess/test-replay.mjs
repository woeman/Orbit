// Checks for the replay extras: node test-replay.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd, createBattle, step } from './src/sim.js';
import { HUNTER_PATTERNS, RULES, COLONY, VAULT_LEVEL_ROUND } from './src/data.js';
import { SECTORS, STRAYS, SECTOR_ROUNDS, chooseSector, sectorOf } from './src/replay/sectors.js';
import { BOSSES, rareFor, RARE_CHANCE, bossText, hardestHitter, GRAVE_BELL } from './src/replay/bosses.js';
import { CHARTERS, charterOf, earned } from './src/replay/charters.js';
import { TWISTS, dailyFor, dayKey, isDay, score, streak, shareText, MAX_SCORE } from './src/replay/daily.js';
import { modText } from './src/replay/mods.js';
import { RAIN, GUEST_UID } from './src/replay/battle.js';
import { playExtras } from './tools/replay.mjs';
import { playRun } from './tools/play.mjs';
let bad = 0, n = 0;
const check = (name, ok, more = '') => { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (more !== '' ? '  (' + more + ')' : '')); };
const strip = s => JSON.stringify(s);

// ---------- each one switches off on its own ----------
check('a plain run carries nothing from the extras', (s => !('x' in s) && !('mods' in s) && !('sector' in s) && !s.wave.rare && s.history.every(h => !h.sector && !h.boss))(playRun(4, 'smart', 'standard').s));
{ const a = playExtras(7, 'standard', 'smart', { b: 1 }), b = playExtras(7, 'standard', 'smart', null);
  check('bosses alone change nothing before the last wave', strip(a.history.slice(0, 7)) === strip(b.history.slice(0, 7)) && !a.metSectors);
  const c = playExtras(7, 'standard', 'smart', { s: 1 });
  check('sectors alone change nothing before round 3', strip(c.history.slice(0, 2)) === strip(b.history.slice(0, 2)) && !c.wave.rare);
  check('a run with everything replays exactly', strip(playExtras(9, 'standard', 'smart', { b: 1, s: 1, charter: 'inherit' })) === strip(playExtras(9, 'standard', 'smart', { b: 1, s: 1, charter: 'inherit' })));
  check('a run saves and comes back whole', strip(JSON.parse(strip(a))) === strip(a)); }

// ---------- sectors ----------
const toRound = (s, r) => { while (s.round < r) { if (s.sector && !s.sector.pick) chooseSector(s, 'none'); B.smartPrep(s); const b = G.startFight(s).battle; runToEnd(b); G.resolveFight(s, b); B.smartSalvage(s); } return s; };
{ const s = toRound(G.newRun(11, 'standard', { s: 1 }), 3), ships = s.wave.ships.length, two = s.sector.options.slice();
  check('round 3 offers two different sectors', two.length === 2 && two[0] !== two[1] && !s.sector.pick);
  check('a sector that was not offered is refused', !chooseSector(s, Object.keys(SECTORS).find(k => !two.includes(k))).ok && !chooseSector(s, 'nope').ok);
  check('crossing brings one stray', chooseSector(s, two[0]).ok && s.wave.ships.length === ships + 1 && s.wave.ships[ships].pattern === STRAYS[3]);
  check('the choice is final', !chooseSector(s, two[1]).ok && s.wave.ships.length === ships + 1);
  check('no two ships of the wave share a cell', new Set(s.wave.ships.map(w => w.cell)).size === s.wave.ships.length);
  const t = toRound(G.newRun(11, 'standard', { s: 1 }), 3); chooseSector(t, 'none');
  check('ordinary space adds nothing', t.wave.ships.length === ships && sectorOf(t) === null);
  const seen = []; const u = toRound(G.newRun(12, 'standard', { s: 1 }), 7); seen.push(...u.metSectors);
  check('six sectors in a run, none twice', seen.length === 6 && new Set(seen).size === 6 && SECTOR_ROUNDS.includes(u.round)); }
{ // A sector's pay: only for a wave stopped, and what the choice said.
  let paid = 0, unpaid = 0, wrong = 0;
  for (let i = 1; i <= 12; i++) for (const h of playExtras(i, 'relentless', 'smart', { s: 1 }).history) if (h.sector) { if (h.sector.prize) paid++; else unpaid++; if (!!h.sector.prize !== (h.result === 'win')) wrong++; }
  check('only a stopped wave pays', paid > 0 && unpaid > 0 && !wrong, paid + ' paid, ' + unpaid + ' not'); }

// Small fights for one rule at a time.
const ship = (uid, side, o = {}) => ({ uid, side, name: 'T' + uid, hull: 'destroyer', roles: ['picket'], refits: [], shell: 0, cell: 1, hpFrac: 1, ...o });
const fight = (specs, sector) => createBattle(specs, 5, { sector });
const crowd = [ship(1, 0, { shell: 1, cell: 2 }), ship(2, 0, { cell: 3 }), ship(3, 0, { roles: ['shade'], cell: 30 }), ship(100, 1, { shell: 1, cell: 5 }), ship(101, 1, { shell: 1, cell: 7, roles: ['shade'] })];
{ const plain = fight(crowd), by = (b, uid) => b.units.find(u => u.uid === uid);
  check('the Dim halves sight', Math.abs(by(fight(crowd, 'dim'), 1).st.sight * 2 - by(plain, 1).st.sight) < 0.02);
  check('the long second halves speed and leaves the guns', by(fight(crowd, 'slow'), 1).st.moveS === +(by(plain, 1).st.moveS * 2).toFixed(2) && by(fight(crowd, 'slow'), 1).st.everyS === by(plain, 1).st.everyS);
  check('in plume season everyone starts cloaked', fight(crowd, 'plumes').units.every(u => u.cloaked));
  const l = fight(crowd, 'loud'); let hid = l.units.some(u => u.cloaked); while (!l.over) { step(l); hid = hid || l.units.some(u => u.cloaked); }
  check('nothing cloaks under a loud sky, all fight long', !hid);
  const r = fight([ship(1, 0, { shell: 1, cell: 2, hull: 'corvette' }), ship(2, 0, { cell: 2 }), ship(100, 1, { shell: 2, cell: 40 })], 'rain'); let low = 1e9; r.units[2].rootedUntil = 1e9;
  const h0 = r.units[0].hp, h1 = r.units[1].hp; r.units.forEach(u => { u.cooldown = 1e9; u.rootedUntil = 1e9; });
  for (let i = 0; i < 40; i++) step(r); const once = r.units[0].hp; for (let i = 0; i < 380 && !r.over; i++) { step(r); low = Math.min(low, r.units[0].hp); }
  check('ring rain hits high orbit only, and never destroys', once === h0 - RAIN.dmg && r.units[1].hp === h1 && low === 1 && r.units[0].alive, low);
  }
{ // Glass: opposite sides of the moon, close enough in a straight line.
  const far = [ship(1, 0, { cell: 0, roles: ['lance'] }), ship(100, 1, { cell: 41, roles: ['lance'] })];
  const opp = (await import('./src/geo.js')).BOARD.slice().sort((a, b) => a.dir[0] - b.dir[0]);
  far[0].cell = opp[0].id; far[1].cell = opp[opp.length - 1].id;
  check('the glass moon lets ships see through it', fight(far, 'glass').seen[0].has(100) && !fight(far).seen[0].has(100)); }
{ const duel = [ship(1, 0, { hull: 'battleship', shell: 1, cell: 2 }), ship(2, 0, { shell: 1, cell: 3 }), ship(100, 1, { hull: 'corvette', shell: 1, cell: 5 }), ship(101, 1, { hull: 'corvette', shell: 1, cell: 6 })];
  const b = fight(duel, 'echo'); let back = [], hp = null; while (!b.over) { step(b); for (const e of b.events) if (e.type === 'strange' && e.kind === 'echo') { back.push(e.uid); hp ??= b.units.find(u => u.uid === e.uid); } }
  const sides = back.map(id => (id >= 100 ? 1 : 0));
  check('each side gets one second chance', back.length >= 1 && new Set(sides).size === sides.length, back.join());
  const red = fight(duel, 'red'), pl = fight(duel); runToEnd(red); runToEnd(pl);
  check('the red hour ends fights sooner', red.tick <= pl.tick, red.tick + ' against ' + pl.tick); }
check('every sector has a rule, a colour and a prize', Object.values(SECTORS).every(c => c.name && c.text && c.rule && /^#/.test(c.tint) && (c.flux || c.part)));

// ---------- bosses ----------
{ let rare = 0; const kinds = {};
  for (let i = 0; i < 3000; i++) { const id = rareFor({ seed: i, x: { b: 1 }, history: [{ fleet: [{ uid: 1, dealt: 5 }] }], fleet: [{ uid: 1 }] }); if (id) { rare++; kinds[id] = (kinds[id] || 0) + 1; } }
  check('about one run in three meets a rare boss', Math.abs(rare / 3000 - RARE_CHANCE) < 0.03, (rare / 30).toFixed(0) + '%');
  check('all four turn up about as often', Object.keys(kinds).length === 4 && Math.min(...Object.values(kinds)) > rare / 4 * 0.75, JSON.stringify(kinds));
  check('with nothing to copy, the Returned stays away', Array.from({ length: 800 }, (_, i) => rareFor({ seed: i, x: { b: 1 }, history: [], fleet: [] })).every(k => k !== 'returned')); }
const last = id => { const s = toRound(G.newRun(21, 'standard', { b: 1, boss: id }), 8); return s; };
for (const id of Object.keys(BOSSES)) {
  const s = last(id), w = s.wave;
  check(BOSSES[id].title + ' leads the last wave', w.rare === id && w.ships[0].pattern === BOSSES[id].pattern && !w.ships.some(x => x.pattern === 'bell') && w.voice === bossText(id, w.copied).hunterLine);
  B.smartPrep(s); const b = G.startFight(s).battle, me = b.units.find(u => u.pattern === BOSSES[id].pattern); const ev = {}; let shots = 0, doors = 0;
  while (!b.over) { step(b); for (const e of b.events) { if (e.type === 'strange') ev[e.kind] = (ev[e.kind] || 0) + 1; if (e.type === 'fire' && e.from === me.uid) shots++; } }
  const e = G.resolveFight(s, b).entry;
  check('  and the fight finishes and is recorded', s.phase === 'over' && e.boss && e.boss.id === id && e.boss.down === !me.alive);
  if (id === 'door') { check('  it never fires, and it lets Splinters in', shots === 0 && ev.door > 0 && b.units.filter(u => u.uid >= GUEST_UID && !u.dormant && !u.big).length === ev.door, ev.door); }
  if (id === 'quiet') check('  it silences ships', ev.quiet > 0, ev.quiet);
}
// ---------- second acts ----------
{ const { BELL, SOLO, QUIET } = await import('./src/replay/battle.js');
  const { bossOf, bellTolls } = await import('./src/replay/bosses.js');
  // A boss alone against one harmless ship, with its hull set by hand.
  const act = (pattern, extra = {}, more = [], opts = {}) => { const b = createBattle([ship(1, 0, { hull: 'titan', shell: 1, cell: 20 }), ship(100, 1, { hull: 'titan', shell: 1, cell: 2, pattern, ...extra }), ...more], 5, opts);
    for (const u of b.units) { u.rootedUntil = 1e9; if (u.uid === 1) u.cooldown = 1e9; } return { b, u: b.units.find(x => x.uid === 100) }; };
  const run = (b, n) => { const ev = []; for (let i = 0; i < n && !b.over; i++) { step(b); for (const e of b.events) if (e.type === 'strange') ev.push({ ...e, tick: b.tick }); } return ev; };
  for (const [k, more] of [['door', [ship(300, 1, { guestOf: 100, pattern: 'splinter' }), ship(308, 1, { guestOf: 100, big: true, pattern: 'spear' })]], ['returned', []], ['quiet', []]]) {
    const { b, u } = act(k, k === 'returned' ? { copyOf: 1 } : {}, more), early = run(b, 10).filter(e => e.kind === 'act').length; u.hp = Math.floor(u.maxHp / 2);
    const turned = run(b, 30).filter(e => e.kind === 'act');
    check(BOSSES[k].title + ' changes once, at half hull', !early && turned.length === 1 && u.act === 2);
    if (k === 'door') check('  and the Spear comes through', b.units.find(o => o.uid === 308).alive);
    if (k === 'returned') check('  and stands beside the ship it copied, in a cell of its own', b.units[0].shell === u.shell && b.units[0].cell !== u.cell && b.occ.get(u.shell * 64 + u.cell) === 100 && [...b.occ.values()].filter(x => x === 100).length === (u.move ? 2 : 1));
    if (k === 'quiet') check('  and is cloaked again', u.cloakLeft > (QUIET.hideS - 4) * RULES.tickHz);
  }
  { const { b, u } = act('choir', {}, [ship(101, 1, { shell: 1, cell: 9, pattern: 'voice' })]), every = u.st.everyS, early = run(b, 10).length; const v = b.units.find(o => o.uid === 101); v.alive = false;
    check('the Choir sings alone when its last Voice falls', !early && run(b, 2).some(e => e.kind === 'act') && u.st.everyS === +(every / SOLO.haste).toFixed(2)); }
  { const { b, u } = act('bell', {}, [ship(101, 1, { shell: 1, cell: 9 })], { bell: true }), o = b.units.find(x => x.uid === 101); let ready = 0; const at = [];
    for (let i = 0; i < 300; i++) { if (at.length === 2) u.hp = Math.floor(u.maxHp / 2); o.cooldown = 50; step(b); if (b.events.some(e => e.kind === 'toll')) { at.push(b.tick); ready += o.cooldown <= 1; } }
    check('the Bell tolls, the wave is ready on the stroke, and it speeds up', at[1] - at[0] === BELL.everyS * 10 && at.at(-1) - at.at(-2) === BELL.fastS * 10 && ready === at.length, at.join(' '));
    const q = act('bell'); q.u.hp = 1; check('with bosses off it never tolls', !run(q.b, 200).length); }
  { const on = toRound(G.newRun(23, 'standard', { b: 1 }), 8), off = toRound(G.newRun(23, 'standard', null), 8);
    check('the Bell is announced only when bosses are on', bossOf(on) === 'bell' && bellTolls(on) && bossOf(off) === 'bell' && !bellTolls(off)); }
  const c = last('choir').wave.ships; check('the Voices arrive with the Choir', c.slice(0, 4).every(w => !w.arriveS && w.group === 'main'));
}
{ const s = last('returned'), f = hardestHitter(s), w = s.wave.ships[0];
  check('the Returned wears your hardest hitter', w.copyOf === f.uid && w.name.startsWith(f.name) && w.roles.join() === f.roles.join() && f.refits.slice(0, 4).every(r => w.refits.includes(r)), w.name);
  check('its words name the ship, with no gaps left', !/\{|undefined/.test(Object.values(bossText('returned', s.wave.copied)).join())); }
{ // The Choir's ward and the copied ship's half damage, measured on one shot.
  const { applyDamage } = await import('./src/sim.js');
  const b = fight([ship(1, 0), ship(2, 0, { cell: 2 }), ship(100, 1, { hull: 'titan', pattern: 'choir', cell: 8 }), ship(101, 1, { pattern: 'voice', cell: 9 }), ship(102, 1, { pattern: 'voice', cell: 10 }), ship(103, 1, { pattern: 'returned', copyOf: 1, hull: 'titan', cell: 12 })]);
  const by = uid => b.units.find(u => u.uid === uid), hit = (u, e) => { const h = by(e).hp; applyDamage(b, by(u), by(e), 100, {}); return h - by(e).hp; };
  const two = hit(1, 100); by(101).alive = false; const one = hit(1, 100); by(102).alive = false;
  check('each living Voice stops a quarter', two === 50 && one === 75 && hit(1, 100) === 100, two + ', ' + one);
  check('the copied ship does half damage', hit(1, 103) === 50 && hit(2, 103) === 100); }

// ---------- charters and twists ----------
for (const [what, list, make] of [['charter', CHARTERS.slice(1), c => ({ charter: c.id })], ['twist', TWISTS, null]]) {
  const days = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
  for (const c of list) {
    const x = make ? make(c) : { daily: days.find(d => dailyFor(d).twist.id === c.id) }, s = G.newRun(3, 'standard', x), p = G.newRun(3, 'standard'), m = c.mods;
    const ok = s.flux === p.flux + (m.flux || 0) && s.exposure === (m.exposure || 0) && s.colony.hp === COLONY.hp + (m.colony || 0) && G.cap(s) === G.cap(p) + (m.cap || 0) && G.energyMax(s) === RULES.energy + (m.energy || 0)
      && G.incomePreview(s).base === RULES.income + (m.income || 0) && s.fleet.length === (m.gift ? 1 : 0) && s.defences.length === (m.build || []).length && s.colony.known === !!m.known && G.levelRound(s, 2) === VAULT_LEVEL_ROUND[2] - (m.early || 0);
    check(what + ' ' + c.name + ' does what it says', ok && modText(m).length >= 1 && s.flux >= 0 && G.offeredShips(s).length > 0, modText(m).join('; '));
  }
}
check('a gift ship leaves the vault', (s => !s.vault.some(v => v.id === s.fleet[0].id))(G.newRun(8, 'calm', { charter: 'inherit' })));
{ const r = { won: true, clean: true, level: 'relentless', colony: 600, exposure: 0, boss: 'choir' }, zero = { won: false, level: 'calm', colony: 0, exposure: 100, boss: null };
  check('every charter can be earned, and none twice', earned(r, { runs: 1 }, []).length === CHARTERS.length - 1 && !earned(r, { runs: 1 }, CHARTERS.map(c => c.id)).length);
  check('a first loss earns only Salvage rights', earned(zero, { runs: 1 }, []).join() === 'scrap' && charterOf('gone').id === 'standard'); }

// ---------- daily ----------
{ const d = i => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), year = Array.from({ length: 365 }, (_, i) => dailyFor(d(i)));
  check('the same day is the same run', strip(dailyFor('2026-12-25')) === strip(dailyFor('2026-12-25')));
  check('a year of days has a year of seeds', new Set(year.map(x => x.seed)).size >= 363, new Set(year.map(x => x.seed)).size);
  check('every twist comes up as often as the rest', TWISTS.every(t => { const c = year.filter(x => x.twist.id === t.id).length; return c >= 35 && c <= 38; }));
  check('dates are checked', isDay('2026-12-25') && !isDay('2026-02-31') && !isDay('today') && isDay(dayKey()));
  check('a day is the player’s own day', dayKey(new Date(2026, 0, 5, 23, 59)) === '2026-01-05');
  const log = { '2026-12-22': 1, '2026-12-23': 1, '2026-12-24': 1, '2026-12-20': 1 };
  check('a streak counts back from today or yesterday', streak(log, '2026-12-25') === 3 && streak(log, '2026-12-24') === 3 && streak(log, '2026-12-26') === 0);
  const perfect = { over: { won: true }, exposure: 0, colony: { hp: COLONY.hp }, history: Array.from({ length: 8 }, () => ({ result: 'win' })) };
  check('a perfect run is the top score', score(perfect).total === MAX_SCORE);
  const s = playExtras(dailyFor('2026-12-25').seed, 'standard', 'smart', { daily: '2026-12-25' });
  check('a finished daily has a score and a result to share', score(s).total > 0 && /ORBIT daily, 25 December/.test(shareText(s, '2026-12-25', 1)), score(s).total); }

// ---------- words ----------
{ const words = [...Object.values(SECTORS).flatMap(c => [c.name, c.text, c.rule]), ...Object.values(BOSSES).flatMap(b => [b.title, b.eyebrow, b.warn, b.rule, b.hunterLine, b.end, b.act, b.fall]), ...Object.values(GRAVE_BELL), ...CHARTERS.flatMap(c => [c.name, c.note, c.how]), ...TWISTS.flatMap(t => [t.name, t.note])].join('\n');
  check('nothing says someone is aboard, or names the hidden Attention value', !/\b(crew|pilot|captain|sailor|attention)\b/i.test(words));
  check('Australian spelling', !/\b(armor|color|gray|center|defense)\b/i.test(words) && !words.includes('—')); }
check('every stray and boss is a real pattern', [...Object.values(STRAYS), ...Object.values(BOSSES).flatMap(b => [b.pattern, ...b.escort])].every(k => HUNTER_PATTERNS[k]));
console.log('\n' + (n - bad) + ' passed, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
