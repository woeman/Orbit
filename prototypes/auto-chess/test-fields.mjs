// Checks for the battlefield hazards: node test-fields.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { createBattle, step, runToEnd } from './src/sim.js';
import { RULES } from './src/data.js';
import { BOARD, BEARINGS, LOW, HIGH, dot } from './src/geo.js';
import { FIELDS, FIELD_IDS, FIELD_ROUNDS, N, layField, openField, spotAt, beside, passes, grade, cellNote } from './src/fields/fields.js';
import { nextStrike } from './src/fields/battle.js';
import { playExtras } from './tools/replay.mjs';
let bad = 0, n = 0;
const check = (name, ok, more = '') => { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (more !== '' ? '  (' + more + ')' : '')); };
const str = s => JSON.stringify(s), home = G.colonyDir(), T = s => Math.round(s * RULES.tickHz);
const play = (seed, x, level = 'standard', bot = 'smart') => playExtras(seed, level, bot, x);
const toRound = (s, r) => { while (s.round < r && s.phase !== 'over') { B.smartPrep(s); const b = G.startFight(s).battle; runToEnd(b); G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); } return s; };

// ---------- the switch ----------
{ const a = play(5, null), b = play(5, { f: 1 });
  check('a plain run carries nothing from the battlefields', !('field' in a) && a.history.every(h => !h.field));
  check('round 1 is the same with battlefields on', str(a.history[0]) === str(b.history[0]));
  check('a run with battlefields replays exactly', str(b) === str(play(5, { f: 1 })));
  check('a run saves and comes back whole', str(JSON.parse(str(b))) === str(b));
  const s = toRound(G.newRun(5, 'standard', { f: 1 }), 4), t = JSON.parse(G.snapshot(s));
  const end = q => { B.smartPrep(q); const f = G.startFight(q).battle; runToEnd(f); G.resolveFight(q, f); return str(q.history[q.history.length - 1]); };
  check('a run saved in a hazard round fights it the same after loading', !!s.field && end(s) === end(t), s.field && s.field.id); }

// ---------- which rounds ----------
const opened = (seed, level, x) => { const s = G.newRun(seed, level, x), got = {}; for (let r = 1; r <= RULES.rounds; r++) { s.round = r; openField(s, home); if (s.field) got[r] = s.field.id; } return got; };
{ const all = Array.from({ length: 30 }, (_, i) => opened(i + 1, 'standard', { f: 1 })), ids = new Set(all.flatMap(Object.values));
  check('hazards come in rounds 2, 4 and 6 only', all.every(g => str(Object.keys(g).map(Number)) === str(FIELD_ROUNDS)));
  check('no run meets the same hazard twice', all.every(g => new Set(Object.values(g)).size === FIELD_ROUNDS.length));
  check('every hazard turns up', ids.size === FIELD_IDS.length, [...ids].join());
  check('Calm leaves round 2 alone', !opened(3, 'calm', { f: 1 })[2] && !!opened(3, 'calm', { f: 1 })[4]);
  check('rounds set by hand get exactly those hazards', str(opened(3, 'standard', { fields: { 1: 'debris', 5: 'storm' } })) === str({ 1: 'debris', 5: 'storm' }));
  check('an unknown hazard is a calm round, not a crash', str(opened(3, 'standard', { fields: { 2: 'arc', 3: 'constructor', 4: null, 5: 'geysers' } })) === str({ 5: 'geysers' }));
  const s = toRound(G.newRun(9, 'standard', { fields: {} }), 1); s.x.fields[2] = 'station';
  check('a hazard written just before a round opens is used', toRound(s, 2).field.id === 'station'); }

// ---------- where they go ----------
{ let same = true, near = true, whole = true;
  for (let seed = 1; seed <= 40; seed++) for (const id of FIELD_IDS) {
    const s = { seed, round: 4 }, f = layField(s, id, home);
    if (str(f) !== str(layField({ ...s, wave: { approach: 'polar' }, scanned: true }, id, home))) same = false;
    if (f.cells && !f.cells.some(c => dot(BOARD[c].dir, home) > 0.3)) near = false;
    if (id === 'geysers' && new Set(f.cells).size !== N.geysers.vents) whole = false;
    if (id === 'storm' && !Array.from({ length: 31 }, (_, t) => dot(spotAt(f, t), home)).some(d => d > Math.cos(N.storm.reach))) near = false;
    if (id === 'storm' && (Math.abs(dot(f.from, f.to)) > 1e-6 || Math.abs(dot(f.from, f.from) - 1) > 1e-6)) whole = false;
  }
  check('a hazard does not give away where the wave comes from', same);
  check('every hazard is laid where the fight goes', near);
  check('seven vents, all different, and a true circle for the storm', whole); }

// ---------- what they do ----------
// The same fight with a hazard laid on it, watched tick by tick.
const base = toRound(G.newRun(21, 'standard', null), 4); B.smartPrep(base);
const battle = (id, seed = 21) => createBattle(G.battleSpecs(base), 99, { approachDir: BEARINGS[base.wave.approach].dir, field: id && layField({ seed, round: 4 }, id, home) });
const each = (b, fn) => { while (!b.over) { b.events.length = 0; step(b); fn(b.tick, b.events.filter(e => e.type === 'field')); } return b; };
{ const calm = battle(null), none = createBattle(G.battleSpecs(base), 99, { approachDir: BEARINGS[base.wave.approach].dir }); runToEnd(calm); runToEnd(none);
  check('no hazard fights just as if there were no such thing', str(calm.units) === str(none.units) && calm.tick === none.tick); }
{ let when = [], warned = [], onVent = true, low = true, dmgOk = true, thrown = 0, hits = 0;
  for (let seed = 1; seed <= 50; seed++) { const b = battle('geysers', seed); let up = [];
    each(b, (t, es) => {
      for (const [uid, at] of up.splice(0)) { const u = b.units.find(q => q.uid === uid); if (!u.alive) continue; if (t < at) up.push([uid, at]); else if (u.shell === HIGH) thrown++; }
      for (const e of es) {
        if (e.kind === 'vent') when.push(t); if (e.kind === 'warn') warned.push(t);
        if (e.kind === 'hit') { hits++; const u = b.units.find(q => q.uid === e.uid); if (u.fixed) onVent = false; if (e.dmg > N.geysers.dmg + 1e-6) dmgOk = false; if (u.alive && u.move && u.move.toShell === HIGH) up.push([e.uid, t + 7]); if (!u.move && u.shell !== LOW) low = false; }
      } }); }
  const due = t => t >= T(5) && (t - T(5)) % T(6) === 0;
  check('vents blow at 5 seconds and every 6 after', when.length > 12 && when.every(due));
  check('and warn two seconds ahead each time', when.every(t => warned.includes(t - T(2))));
  check('they reach ships in low orbit, never the colony, for 80 at most', hits > 5 && onVent && low && dmgOk, hits + ' hits');
  check('a ship that lives is thrown to high orbit', thrown > 3, thrown);
  const f = { id: 'geysers' };
  check('the countdown shown matches the blow', nextStrike(f, T(5) - 10) === 1 && nextStrike(f, T(5) + 10) === 5); }
{ let blows = [], caught = 0, fair = true, cooled = 0;
  for (let seed = 1; seed <= 12; seed++) { const b = battle('station', seed), c = b.field.cells[0];
    each(b, (t, es) => { for (const e of es) { if (e.kind === 'blow') blows.push(t); if (e.kind === 'hit') { caught++; const u = b.units.find(q => q.uid === e.uid); if (u.fixed || !beside(c, u.cell) || e.dmg > N.station.dmg + 1e-6) fair = false; } } }); }
  check('the station blows once, at 18 seconds', blows.length > 6 && blows.every(t => t === T(18)));
  check('and hurts only the ships beside it', caught > 3 && fair, caught + ' caught');
  check('after it goes there is no countdown', nextStrike({ id: 'station' }, T(18) + 1) === null && nextStrike({ id: 'station' }, 0) === 18); }
{ const reload = id => { let slow = 0, fast = 0; for (let seed = 1; seed <= 6; seed++) { const b = battle(id, seed); let was = new Map();
    each(b, t => { for (const u of b.units) { if (!u.alive || u.fixed) continue; const w = was.get(u.uid); if (w && u.cooldown > 0 && w > u.cooldown) { fast += w - u.cooldown; slow++; } else if (w && w === u.cooldown && w > 0) slow++; was.set(u.uid, u.cooldown); } }); } return fast / slow; };
  const calm = reload(null), storm = reload('storm'), station = reload('station');
  check('guns reload slower in the storm and faster beside the station', storm < calm - 0.02 && station > calm + 0.005, [calm, storm, station].map(x => x.toFixed(3)).join(', ')); }
{ let hits = 0, ok = true, clean = true, inside = 0; // several fights: in any one, nobody may fly into it
  for (let seed = 3; seed <= 8; seed++) { const b = battle('debris', seed), mine = b.units.filter(u => u.side === 0 && !u.fixed && u.shell === HIGH && b.field.cells.includes(u.cell)).map(u => u.uid); inside += mine.length;
    each(b, (t, es) => { if (t < 3 && es.some(e => mine.includes(e.uid))) clean = false; for (const e of es) if (e.kind === 'hit') { hits++; const u = b.units.find(q => q.uid === e.uid); if (e.dmg > N.debris.dmg + 1e-6 || u.fixed) ok = false; } }); }
  check('a ship that starts in the debris is not hurt by it', clean && inside > 0, inside + ' started inside');
  check('flying into it costs 30 at most', ok && hits > 0, hits + ' hits'); }
{ let sum = true; for (const id of FIELD_IDS) { const b = battle(id, 5); let told = 0; each(b, (t, es) => es.forEach(e => { told += e.dmg || 0; })); if (told > 0 && b.fieldHurt[0] + b.fieldHurt[1] <= 0) sum = false; if (b.units.some(u => u.uid < 0 && u.name === 'The field')) sum = false; }
  check('harm by the place is counted, and the place is never a ship', sum); }

// ---------- planning ----------
{ let off = 0, on = 0;
  for (let seed = 1; seed <= 25; seed++) for (const [k, v] of [['plan', false], ['blind', true]]) {
    const s = toRound(G.newRun(seed, 'standard', { fields: { 4: 'geysers' } }), 4); if (s.phase === 'over') continue;
    if (v) s.unwarned = true; B.smartPrep(s);
    const c = s.fleet.filter(f => f.placed && grade(s.field, f.placed.shell, f.placed.cell, f) < 0).length; if (v) off += c; else on += c; }
  check('the planner keeps ships off the vents', on < off / 3, on + ' on vents, against ' + off + ' unwarned');
  const f = layField({ seed: 4, round: 4 }, 'storm', home), c = BOARD.find(q => passes(f, q.id)).id;
  check('tapping a cell under the track gives its times', /^Storm overhead \d+ to \d+ s$/.test(cellNote(f, LOW, c)), cellNote(f, LOW, c)); }

// ---------- the words ----------
{ const all = Object.values(FIELDS).map(f => [f.name, f.text, f.rule, f.plan].join(' ')).join(' ');
  check('each hazard says what it is, what it does and how to plan', Object.values(FIELDS).every(f => f.name && f.text && f.rule && f.plan && f.tint));
  check('no crew, no dashes, Australian spelling', !/\bcrew\b|—|–|\b(color|gray|armor|center)\b/i.test(all)); }

console.log(`${n - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
