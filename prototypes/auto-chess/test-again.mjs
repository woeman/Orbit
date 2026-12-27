// The ship that comes back: node test-again.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { runToEnd, step, battleHash } from './src/sim.js';
import { AGAIN, markOf, about, report, line, due, cost, taken } from './src/again.js';
import { planText } from './src/data.js';
import { learnedLines } from './src/hunter.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
const play = (seed, x, see = () => {}, level = 'standard') => { const s = G.newRun(seed, level, x); while (s.phase !== 'over') { B.smartPrep(s); see(s, null); const b = G.startFight(s).battle; runToEnd(b); G.resolveFight(s, b); see(s, b); if (s.phase === 'salvage') B.smartSalvage(s); } return s; };
let waves = 0, once = true, right = true, rest = true, paid = true, words = '', same = true, size = true, told = true, falls = 0;
for (let seed = 1; seed <= 30; seed++) {
  let won = false, flux = 0;
  play(seed, { r: 1 }, (s, b) => {
    const it = s.wave.ships.filter(w => w.again);
    if (!b) {
      flux = s.flux;
      if (due(s)) { waves++; if (it.length !== 1 || it[0].pattern !== s.again.pattern || it[0].name !== AGAIN.name) once = false; if (!s.wave.lines.includes(line(s.again))) told = false; words += about(s.again) + line(s.again); }
      else if (it.length) once = false;
      if (s.again && s.round > 3 && !won && it.length) rest = false;
      if (s.round < 4 && it.length) once = false;
      return;
    }
    const e = s.history.at(-1), u = b.units.find(x => x.again);
    won = e.result === 'win';
    if (e.again) words += report(e, s.again);
    if (u && u.alive !== (e.again.what === 'away')) right = false;
    if (e.again && e.again.what === 'down') { falls++; if (s.flux !== flux + b.loot + AGAIN.pays + 0 && !e.sector) paid = false;
      const top = Object.entries(u.hurtBy || {}).sort((x, y) => y[1] - x[1])[0]; if (top && s.again.scars.at(-1).id !== top[0] && u.hurtBy[s.again.scars.at(-1).id] !== top[1]) right = false; }
  });
}
ok(`it is in the wave when it should be, once (${waves} waves)`, once && waves > 60);
ok('it stays away after a wave gets through', rest);
ok(`it is destroyed often, and the report agrees with the fight (${falls})`, right && falls > 30);
ok('its wreck pays what it says', paid);
ok('the hunter record names it', told);
{ const e = { again: { ids: ['bylaw'] } }; ok('half damage from the ship it learned, all of it from the rest', taken({ id: 'bylaw' }, e, 40) === 20 && taken({ id: 'escrow' }, e, 40) === 40 && taken({}, e, 40) === 40); }
for (const seed of [3, 9, 14]) { const a = [], b = []; play(seed, { r: 1 }, (s, x) => x && a.push(battleHash(x))); play(seed, { r: 1 }, (s, x) => x && b.push(battleHash(x))); if (a.join() !== b.join()) same = false; }
ok('the same run twice is the same run', same);
{ const a = [], b = []; play(5, null, (s, x) => x && a.push(battleHash(x))); play(5, { b: 0 }, (s, x) => x && b.push(battleHash(x))); ok('without the switch nothing returns', a.join() === b.join()); }
{ const s = play(7, { r: 1 }), t = JSON.parse(JSON.stringify(s)); ok('it survives a save', JSON.stringify(t.again) === JSON.stringify(s.again)); }
ok('no crew, no dashes, nothing hidden, nothing missing', !/crew|captain|Attention|—|undefined|null|NaN/i.test(words));
{ let hunts = 0, reached = 0; // it goes for its ship, and usually gets a shot at it
  for (let seed = 1; seed <= 40; seed++) { const s = G.newRun(seed, 'standard', { r: 1 }); for (let i = 0; i < 4 && s.phase !== 'over'; i++) { B.smartPrep(s); const b = G.startFight(s).battle, u = b.units.find(x => x.again), m = u && markOf(b, u); let shot = false; while (!b.over) { step(b); if (m && b.events.some(e => e.type === 'fire' && e.from === u.uid && e.to === m.uid)) shot = true; } if (m) { hunts++; if (shot) reached++; } G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); } }
  ok(`it hunts the ship it says it hunts (${reached} of ${hunts})`, hunts > 15 && reached / hunts > 0.5); }
{ const a = { pattern: 'spear', since: 3, falls: 2, scars: [{ id: 'bylaw', name: 'Bylaw' }] }, f = { id: 'bylaw', placed: { shell: 1, cell: 1 } }; ok('it says so when its ship is not on the board', /hunts Bylaw/.test(about(a, { fleet: [f] })) && /nobody to hunt/.test(about(a, { fleet: [{ ...f, placed: null }] })) && /nobody to hunt/.test(about(a, { fleet: [] }))); }
{ const w = { plan: 'siege', ships: [{ pattern: 'spear' }] }; ok('a siege with no Rasps does not promise any', !/Rasp/.test(planText(w)) && /Rasp/.test(planText({ plan: 'siege', ships: [{ pattern: 'rasp' }] }))); }
{ const s = G.newRun(1, 'standard'); s.colony.known = true; ok('a hunter that knows the colony does not come in blind', !/blind/.test(learnedLines([], s)[0])); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
