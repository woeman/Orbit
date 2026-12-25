// Rules added after the AI playtests: node test-rules.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import * as Story from './src/story.js';
import { runToEnd, shipStats, createBattle, step } from './src/sim.js';
import { HULLS, RULES, COLONY, LEVELS, REINFORCE, DEFENCES } from './src/data.js';
import { LOW, HIGH, BOARD } from './src/geo.js';
let bad = 0, n = 0;
const check = (name, ok, more = '') => { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (more ? '  (' + more + ')' : '')); };
const flush = s => { const f = G.startFight(s); runToEnd(f.battle); return G.resolveFight(s, f.battle).entry; };

{ // The dead end a playtester found: spend everything in round 1 and own nothing.
  const s = G.newRun(33);
  s.flux = 1;
  check('with no ships and no Flux the round can still start', G.stranded(s) && G.startFight(s).ok);
  const t = G.newRun(33);
  check('with Flux in hand an empty fleet cannot launch', !G.stranded(t) && !G.startFight(t).ok);
  const u = G.newRun(33); u.flux = 0; const e = flush(u);
  check('holding out alone is a loss, not a crash', e.result === 'loss' && u.phase === 'salvage'); }

{ const s = G.newRun(5); s.flux = 40;
  const four = G.offeredShips(s).slice(0, 4).map(v => G.pull(s, v.id).uid);
  G.place(s, four[0], LOW, 1); G.place(s, four[1], LOW, 2); G.place(s, four[2], HIGH, 3);
  check('a full fleet refuses an empty cell', !G.place(s, four[3], LOW, 9).ok);
  const r = G.place(s, four[3], LOW, 1);
  check('a ship from reserve can take a place, and says who left', r.ok && /reserve/.test(r.msg) && !s.fleet[0].placed && G.deployed(s).length === 3, r.msg); }

{ // Form up once swapped a damaged Titan out for a derelict and spent Energy doing it.
  const s = G.newRun(5); s.flux = 40; s.round = 3;
  for (const v of G.offeredShips(s).slice(0, 5)) G.pull(s, v.id);
  const on = s.fleet.slice(0, G.cap(s)); on.forEach((f, i) => G.place(s, f.uid, LOW, 10 + i)); on[0].damaged = true;
  B.formUp(s);
  check('Form up never benches a placed ship', on.length === 4 && on.every(f => f.placed), on.filter(f => !f.placed).map(f => f.name).join(', ')); }

{ // With one Energy left, Form up spends it on the ship the hunter is aiming at.
  const s = G.newRun(5); s.flux = 40; s.round = 3;
  for (const v of G.offeredShips(s).slice(0, 4)) G.pull(s, v.id);
  s.fleet.forEach((f, i) => { G.place(s, f.uid, LOW, 10 + i); f.fresh = false; f.lastCell = { ...f.placed }; });
  G.startFight(s); s.phase = 'prep';
  const f = s.fleet[3]; s.wave.ranged = [{ uid: f.uid, name: f.name, ...f.placed }];
  const r = B.formUp(s);
  check('Form up moves a ranged ship first', !G.isRanged(s, f) && !r.aimed.length && G.energyLeft(s) >= 0, 'Energy left ' + G.energyLeft(s)); }

{ // Small ships fight better together, big ones never get the bonus, and heavy hunter shells burst.
  const ship = hull => ({ hull, roles: ['lance'], refits: [] }), at = n => shipStats(ship('corvette'), { picket: 0, lance: 0, shade: 0, harrier: 0, pack: n });
  check('the pack starts at three', at(2).hp === at(0).hp && at(3).hp > at(2).hp && at(6).dmg > at(4).dmg);
  check('a Titan is not in the pack', shipStats(ship('titan'), { picket: 0, lance: 0, shade: 0, harrier: 0, pack: 6 }).hp === shipStats(ship('titan'), null).hp);
  const hurt = cells => { let sum = 0; for (let seed = 1; seed <= 12; seed++) { const specs = cells.map((cell, i) => ({ uid: i + 1, side: 0, name: 'S' + i, id: 'x', hull: 'cruiser', roles: ['picket'], refits: [], shell: LOW, cell, hpFrac: 1 }));
    specs.push({ uid: 100, side: 1, name: 'Bell', hull: 'titan', roles: ['lance'], refits: [], shell: HIGH, cell: cells[0], hpFrac: 1 }); const b = createBattle(specs, seed, { approachDir: BOARD[cells[0]].dir }); for (let i = 0; i < 60; i++) step(b); sum += b.burst; } return sum; };
  const a = BOARD[20], n = a.neighbours, far = BOARD.filter(c => c.id !== 20 && !n.includes(c.id) && !c.neighbours.some(x => n.includes(x)))[0].id;
  check('heavy shells burst onto ships side by side', hurt([20, n[0]]) > 0 && hurt([20]) === 0, hurt([20, n[0]]) + ' together'); }

{ const seen = new Set(); for (let i = 0; i < 80; i++) { const t = G.newRun(i); t.round = 4; Story.storyOf(t).told = ['dome', 'early', 'pension', 'dish']; seen.add(Story.dispatchFor(t).id); }
  check('messages read lately wait their turn', seen.size > 3 && !['dome', 'early', 'pension', 'dish'].some(x => seen.has(x)), [...seen].join(' ')); }

{ const s = G.newRun(5); s.flux = 20;
  const start = s.flux; for (let i = 0; i < 5; i++) G.burnFlux(s);
  check('Flux burns for Energy, up to a limit', G.energyLeft(s) === RULES.energy + RULES.burnMax && s.flux === start - RULES.burnMax * RULES.burnFlux);
  G.pull(s, G.offeredShips(s).sort((a, b) => HULLS[a.hull].cost - HULLS[b.hull].cost)[0].id); B.formUp(s); flush(s); G.pickSalvage(s, 0);
  check('burned Energy does not carry over', G.energyMax(s) === RULES.energy); }

{ const s = G.newRun(5); s.flux = 20;
  G.buildDefence(s, 0, 'shield'); const a = s.flux; const r = G.reinforceDefence(s, 0);
  check('a defence is reinforced once', r.ok && s.flux === a - REINFORCE.cost && !G.reinforceDefence(s, 0).ok);
  const b = s.flux; G.scrapDefence(s, 0);
  check('scrapping never pays more than was spent', s.flux - b < DEFENCES.shield.cost + REINFORCE.cost, '+' + (s.flux - b)); }

for (const level of Object.keys(LEVELS)) { // One ship against the main fleet must cost more than the old limit allowed.
  let most = 0, over = false;
  for (let i = 1; i <= 12; i++) {
    const s = G.newRun(i, level); s.round = RULES.boss; s.colony.known = true; G.buildWave(s); s.flux = 9; G.pull(s, G.offeredShips(s)[0].id) ; B.formUp(s);
    if (!G.deployed(s).length) continue; const e = flush(s); most = Math.max(most, e.colonyDamage); if (e.colonyDamage > LEVELS[level].lastFight) over = true;
  }
  check(level + ': the main fleet breaks the bulkheads', most > COLONY.perFight && !over, 'worst ' + most);
}
{ const s = G.newRun(8); s.flux = 0; s.colony.known = true; const e = flush(s);
  const sum = e.raiders.reduce((t, r) => t + r.dmg, 0);
  check('the report names who hit the colony', !e.colonyDamage || Math.abs(sum - e.colonyDamage) <= e.raiders.length, e.raiders.map(r => r.name).join(', ')); }

console.log(bad ? '\n' + bad + ' of ' + n + ' failed' : '\nall ' + n + ' passed');
process.exit(bad ? 1 : 0);
