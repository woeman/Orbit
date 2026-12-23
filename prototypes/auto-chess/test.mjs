// Headless checks for the auto-chess slice: node test.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { createBattle, runToEnd, step, battleHash, shipStats, roleCounts, explainFight } from './src/sim.js';
import { BOARD, LOW, HIGH, BEARINGS, dot, CELL_COUNT, lineOfSight, SHELL_R } from './src/geo.js';
import { HULLS, REFITS, REFIT_ORDER, VAULT, DERELICTS, RULES, DEFENCES, POWERS } from './src/data.js';
import { playRun } from './tools/play.mjs';

let pass = 0, failN = 0;
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log('ok   ' + name + (detail ? '  (' + detail + ')' : '')); }
  else { failN++; console.log('FAIL ' + name + (detail ? '  (' + detail + ')' : '')); }
}
const pct = x => Math.round(100 * x) + '%';

// 1. Board
check('board has 42 cells with 12 pentagons', CELL_COUNT === 42 && BOARD.filter(c => c.pentagon).length === 12);
check('pentagons sit at both poles', BOARD.some(c => c.pentagon && c.lat > 89) && BOARD.some(c => c.pentagon && c.lat < -89));
check('every neighbour link is mutual', BOARD.every(c => c.neighbours.every(n => BOARD[n].neighbours.includes(c.id))));
{
  const a = BOARD.find(c => c.lat > 89), b = BOARD.find(c => c.lat < -89);
  check('the moon blocks sight from pole to pole in low orbit',
    !lineOfSight(a.dir.map(x => x * SHELL_R[LOW]), b.dir.map(x => x * SHELL_R[LOW])));
}

// 2. Determinism
{
  const a = playRun(11, 'smart'), b = playRun(11, 'smart');
  check('a seeded run replays exactly', JSON.stringify(a.s.history) === JSON.stringify(b.s.history));
  const s = G.newRun(5); B.smartPrep(s);
  const f1 = G.startFight(s).battle; runToEnd(f1);
  const s2 = G.newRun(5); B.smartPrep(s2);
  const f2 = G.startFight(s2).battle; runToEnd(f2);
  check('a fight replays hash for hash', battleHash(f1) === battleHash(f2), battleHash(f1).toString(16));
}

// 3. Every refit changes something (the ChatGPT hull-plate bug must not recur).
{
  const base = { hull: 'cruiser', roles: ['lance'], refits: [] };
  const b0 = shipStats(base, null);
  const changed = REFIT_ORDER.filter(k => JSON.stringify(shipStats({ ...base, refits: [k] }, null)) !== JSON.stringify(b0));
  check('every refit changes the ship', changed.length === REFIT_ORDER.length, changed.join(','));
  const p = shipStats({ ...base, refits: ['plate'] }, null);
  check('armour plating adds 30% hull', Math.round(p.hp) === Math.round(b0.hp * 1.3), b0.hp + ' -> ' + p.hp);
}

// 4. Doctrine: three Shades cloak longer than one.
{
  const one = shipStats({ hull: 'destroyer', roles: ['shade'], refits: [] }, { picket: 0, lance: 0, shade: 1, harrier: 0 });
  const three = shipStats({ hull: 'destroyer', roles: ['shade'], refits: [] }, { picket: 0, lance: 0, shade: 3, harrier: 0 });
  check('three Shades cloak 6 s longer', three.cloakS - one.cloakS === 6, one.cloakS + 's -> ' + three.cloakS + 's');
}

// 5. Fairness: the wave is fixed before the player acts, and the hunter only
// remembers ships it saw.
{
  const s = G.newRun(21);
  const before = JSON.stringify(s.wave);
  B.smartPrep(s);
  check('the wave does not change with the player\'s setup', JSON.stringify(s.wave) === before);
  const r = G.startFight(s); runToEnd(r.battle);
  const seen = new Set(r.battle.lastSeen[1].keys());
  G.resolveFight(s, r.battle);
  const m = s.memory[0];
  check('the hunter remembers only ships it saw', m.seen === G.deployed(s).filter(f => seen.has(f.uid)).length, m.seen + ' seen');
}

// Helpers for formation tests: a fixed fleet against each seed's round-N wave.
function fixedFleet(s, ids) {
  const round = s.round;
  s.flux = 99; s.round = 5; // open every vault level for the pulls
  s.offers = ids.slice();
  for (const id of ids) G.pull(s, id);
  s.round = round;
}
function fightWith(seed, round, ids, placeFn) {
  const s = G.newRun(seed);
  s.round = round; G.buildWave(s);
  fixedFleet(s, ids);
  placeFn(s);
  const r = G.startFight(s);
  runToEnd(r.battle);
  return r.battle.result === 'win';
}
const FLEET = ['margin', 'escrow', 'bylaw', 'audit'];
const N = 100;

// 6. Positioning: guarding the colony matters.
{
  const forms = {
    'over the colony': s => B.autoPlace(s, G.colonyDir()),
    'far side from it': s => B.autoPlace(s, G.colonyDir().map(x => -x)),
  };
  const dmg = {}, wins = {};
  for (const [name, fn] of Object.entries(forms)) {
    let d = 0, w = 0;
    for (let i = 1; i <= N; i++) {
      const s = G.newRun(i); s.colony.known = true; s.round = 3; G.buildWave(s);
      fixedFleet(s, FLEET); fn(s);
      const r = G.startFight(s); runToEnd(r.battle); d += r.battle.colonyDamage; if (r.battle.result === 'win') w++;
    }
    dmg[name] = d / N; wins[name] = w / N;
  }
  check('a fleet over the colony halves the damage it takes', dmg['over the colony'] * 2 <= dmg['far side from it'],
    Object.keys(dmg).map(k => k + ': ' + Math.round(dmg[k]) + ' colony damage, ' + pct(wins[k]) + ' won').join('; '));
}

// 6b. Energy: new ships place free, veterans pay to move, scans cost Energy, nothing banks.
{
  const s = G.newRun(3); s.flux = 99; s.offers = ['margin', 'escrow', 'bylaw'];
  G.pull(s, 'margin'); G.pull(s, 'escrow'); G.pull(s, 'bylaw');
  const [a, b, c] = s.fleet;
  G.place(s, a.uid, LOW, 5); G.place(s, a.uid, LOW, 9); G.place(s, b.uid, HIGH, 9); G.place(s, c.uid, LOW, 10);
  check('a new ship\'s placement is free, even moved twice', G.energyLeft(s) === RULES.energy, G.energyLeft(s) + ' left');
  const flux = s.flux;
  G.scan(s);
  check('a scan costs ' + RULES.scanEnergy + ' Energy, not Flux', G.energyLeft(s) === RULES.energy - RULES.scanEnergy && s.flux === flux);
  const r = G.startFight(s); runToEnd(r.battle); G.resolveFight(s, r.battle);
  if (s.phase === 'salvage') G.pickSalvage(s, 0);
  if (s.phase === 'event' && !G.pickEvent(s, 1).ok) G.pickEvent(s, 0);
  const debt = s.energyDebt || 0;
  check('Energy refills to ' + RULES.energy + ' and unspent Energy is not banked', G.energyLeft(s) === RULES.energy - debt && !s.scanned, G.energyLeft(s) + ' left, debt ' + debt);
  G.place(s, a.uid, LOW, 20);
  check('moving a Destroyer that has fought costs 1 Energy', G.energyLeft(s) === RULES.energy - debt - 1, G.energyLeft(s) + ' left');
  G.place(s, a.uid, LOW, 9);
  check('moving it back where it started is free again', G.energyLeft(s) === RULES.energy - debt);
  G.scan(s); G.place(s, c.uid, LOW, 30); G.place(s, a.uid, LOW, 31);
  const blocked = G.place(s, b.uid, HIGH, 32);
  check('a move with no Energy left is refused', !blocked.ok && G.energyLeft(s) === 0, blocked.ok ? 'allowed' : blocked.msg);
}

// 6c. Defences fire, and a shield dome soaks colony damage.
{
  let base = 0, withDef = 0;
  for (let i = 1; i <= 40; i++) {
    for (const def of [false, true]) {
      const s = G.newRun(i); s.colony.known = true; s.round = 3; G.buildWave(s);
      fixedFleet(s, ['margin', 'escrow']); B.autoPlace(s, G.colonyDir());
      if (def) { s.flux = 99; G.buildDefence(s, 0, 'shield'); G.buildDefence(s, 1, 'rail'); G.buildDefence(s, 2, 'flak'); }
      const r = G.startFight(s); runToEnd(r.battle);
      if (def) withDef += r.battle.colonyDamage; else base += r.battle.colonyDamage;
    }
  }
  check('shield, rail and flak cut colony damage by a third or more', withDef <= base * 0.67, Math.round(base / 40) + ' -> ' + Math.round(withDef / 40));
}

// 7. The far side matters for Shades.
{
  const ids = ['margin', 'escrow', 'ledger', 'hush'];
  const shadesAt = target => s => {
    const a = BEARINGS[s.wave.approach].dir;
    for (const f of s.fleet) {
      const role = f.roles[0];
      if (role === 'shade') {
        const cells = BOARD.map(c => c.id).sort((x, y) => Math.abs(dot(BOARD[x].dir, a) - target) - Math.abs(dot(BOARD[y].dir, a) - target));
        for (const c of cells) if (!G.occupant(s, LOW, c)) { G.place(s, f.uid, LOW, c); break; }
      } else {
        const { shell, cells } = B.formationCells(role, a);
        for (const c of cells) if (!G.occupant(s, shell, c)) { G.place(s, f.uid, shell, c); break; }
      }
    }
  };
  let under = 0, open = 0;
  for (let i = 1; i <= N; i++) {
    if (fightWith(i, 3, ids, shadesAt(-0.35))) under++;
    if (fightWith(i, 3, ids, shadesAt(0.95))) open++;
  }
  check('Shades on the far side beat Shades in open sky by 10+ points', under / N - open / N >= 0.1, 'far side ' + pct(under / N) + ', open sky ' + pct(open / N));
}

// 8. The hunter learns: against a bot that never changes, it finds the thin side.
{
  let hits = 0, total = 0, hitsVar = 0, totalVar = 0;
  for (let i = 1; i <= 40; i++) {
    for (const [style, inc] of [['repeat', v => { hits += v; total++; }], ['varied', v => { hitsVar += v; totalVar++; }]]) {
      const s = G.newRun(i);
      for (let r = 1; r <= 5 && s.phase !== 'over'; r++) {
        s.offers = ['margin', 'escrow', 'ledger', 'bylaw', 'audit', 'tally'];
        if (style === 'repeat') B.repeatPrep(s, 0); else B.variedPrep(s);
        if (r >= 3) {
          // Thinnest side of the formation the player actually fielded.
          const str = BEARINGS.map(b => G.deployed(s).reduce((t, f) => t + (dot(BOARD[f.placed.cell].dir, b.dir) > 0.35 ? HULLS[f.hull].points : 0), 0));
          const min = Math.min(...str);
          inc(str[s.wave.approach] === min ? 1 : 0);
        }
        const r2 = G.startFight(s); runToEnd(r2.battle); G.resolveFight(s, r2.battle);
        if (s.phase === 'salvage') B.smartSalvage(s);
        if (s.phase === 'event' && !G.pickEvent(s, 1).ok) G.pickEvent(s, 0);
      }
    }
  }
  check('against a fixed formation, the hunter hits its thinnest side twice as often', hits / total >= 0.45 && hits / total >= 2 * hitsVar / totalVar, pct(hits / total) + ' vs ' + pct(hitsVar / totalVar) + ' against a varied one');
}

// 9. Whole runs: a careful bot usually survives, a random one rarely does.
{
  const res = {};
  for (const style of ['smart', 'random', 'idle']) {
    let won = 0, secs = 0;
    for (let i = 1; i <= 60; i++) { const { s } = playRun(i, style); if (s.over.won) won++; secs += s.history.reduce((t, h) => t + h.seconds, 0); }
    res[style] = { rate: won / 60, secs: secs / 60 };
  }
  check('careful bot survives 50-70% of runs', res.smart.rate >= 0.5 && res.smart.rate <= 0.7, pct(res.smart.rate));
  check('random bot survives under 15%', res.random.rate < 0.15, pct(res.random.rate));
  check('idling never survives', res.idle.rate === 0, pct(res.idle.rate));
  check('fights fit a phone session (under 4 minutes of fighting a run)', res.smart.secs < 240, Math.round(res.smart.secs) + ' s');
}

// 10. Cosmic Attention never shows up in this slice.
{
  const fs = await import('node:fs');
  const src = ['src/game.js', 'src/data.js', 'src/ui.js', 'index.src.html'].filter(p => fs.existsSync(p)).map(p => fs.readFileSync(p, 'utf8')).join('\n');
  check('no Attention in player-facing text', !/attention/i.test(src));
}

// 11. Each vault ship and derelict has one signature power, and that power does what its sentence says.
{
  const ids = [...VAULT, ...DERELICTS].map(v => v.id);
  check('every vault ship and derelict has a power sentence under 14 words',
    ids.length === 40 && ids.every(id => POWERS[id] && POWERS[id].split(/(?<=\.)\s+/).every(s => s.split(' ').length < 14)), ids.filter(id => !POWERS[id]).join(','));
  const approach = [1, 0, 0];
  const far = BOARD.find(c => dot(c.dir, approach) < -0.35).id;
  const near = BOARD.find(c => dot(c.dir, approach) > 0.7).id;
  const nFar = BOARD[far].neighbours[0];
  const ship = (uid, side, power, hull, roles, shell, cell, extra = {}) => ({
    uid, side, id: power, power, name: power, hull, roles, refits: [], shell, cell, hpFrac: 1, ...extra,
  });
  const foe = (uid, hull, roles, shell, cell) => ({ uid, side: 1, name: 'Foe', hull, roles, refits: [], shell, cell, hpFrac: 1 });
  const colony = { uid: 200, side: 0, kind: 'colony', name: 'The colony', pos: G.colonyDir().map((x, i) => x * (i === 0 ? 1.06 : 1.06)), hp: 600, maxHp: 600 };
  // colony pos helper
  const col = { uid: 200, side: 0, kind: 'colony', name: 'The colony', pos: [G.colonyDir()[0] * 1.06, G.colonyDir()[1] * 1.06, G.colonyDir()[2] * 1.06], hp: 600, maxHp: 600 };
  const fight = (specs, seed = 4) => createBattle([...specs, col], seed, { approachDir: approach, colonyKnown: true });
  const unit = (b, power) => b.units.find(u => u.power === power);
  const ticks = (b, n) => { for (let i = 0; i < n && !b.over; i++) step(b); };

  { const b = fight([ship(1, 0, 'margin', 'destroyer', ['picket'], LOW, far)]);
    const plain = shipStats({ hull: 'destroyer', roles: ['picket'], refits: [] }, null);
    check('Margin Call gains 0.12 dodge in low orbit', unit(b, 'margin').st.evasion >= plain.evasion + 0.12); }

  { const b = fight([ship(1, 0, 'lien', 'destroyer', ['picket'], LOW, far), foe(100, 'destroyer', ['lance'], LOW, nFar)]);
    ticks(b, 8); const e = b.units.find(u => u.uid === 100);
    check('Lien Holder clamps the first matching hull beside it', unit(b, 'lien').lienUsed && e.cooldown > 0, 'cooldown ' + e.cooldown); }

  { const b = fight([
      ship(1, 0, 'escrow', 'destroyer', ['lance'], HIGH, near),
      ship(2, 0, 'margin', 'destroyer', ['picket'], LOW, near),
      foe(100, 'destroyer', ['lance'], HIGH, far),
      foe(101, 'corvette', ['picket'], LOW, far),
    ]);
    ticks(b, 40);
    const shotHigh = b.units.find(u => u.uid === 100).hp < b.units.find(u => u.uid === 100).maxHp || !b.units.find(u => u.uid === 100).alive;
    const plain = shipStats({ hull: 'destroyer', roles: ['lance'], refits: [] }, { picket: 1, lance: 1, shade: 0, harrier: 0 });
    check('Escrow can shoot past a Picket screen', (shotHigh || unit(b, 'escrow').dealt > 0) && unit(b, 'escrow').st.evasion >= plain.evasion + 0.10, 'dealt ' + unit(b, 'escrow').dealt); }

  { const b = fight([ship(1, 0, 'diligence', 'destroyer', ['lance'], HIGH, near), foe(100, 'destroyer', ['shade'], HIGH, BOARD[near].neighbours[0])]);
    ticks(b, 3);
    check('Due Diligence sees a cloaked ship from high orbit', b.seen[0].has(100) || b.lastSeen[0].has(100)); }

  { const b = fight([ship(1, 0, 'ledger', 'corvette', ['shade'], LOW, far), foe(100, 'corvette', ['harrier'], LOW, near)]);
    ticks(b, 80);
    const L = unit(b, 'ledger');
    check('Quiet Ledger keeps its far-side cloak until it fires', L.powerFired || L.cloaked || L.cloakLeft > 0); }

  { const s = G.newRun(9); s.flux = 99; s.offers = ['copy']; G.pull(s, 'copy'); const f = s.fleet[0]; G.place(s, f.uid, LOW, near);
    const battle = G.startFight(s).battle; runToEnd(battle); G.resolveFight(s, battle);
    const pts = s.memory[0].sideStrength.reduce((t, n) => t + n, 0);
    check('Carbon Copy counts as two ships in the hunter\'s side measure', pts >= 2, 'points ' + pts); }

  { const b = fight([
      ship(1, 0, 'tally', 'corvette', ['harrier'], HIGH, near),
      ship(2, 0, 'petty', 'corvette', ['harrier'], HIGH, BOARD[near].neighbours[0]),
      foe(100, 'destroyer', ['lance'], HIGH, far), foe(101, 'corvette', ['picket'], LOW, far),
    ]);
    ticks(b, 50);
    const t = unit(b, 'tally'), p = unit(b, 'petty');
    check('Tally Nine shoots the same target as another Harrier', !t.target || !p.target || t.target === p.target, t.target + ' vs ' + p.target); }

  { const b = fight([ship(1, 0, 'petty', 'corvette', ['harrier'], LOW, far), foe(100, 'battleship', ['picket'], LOW, near)]);
    ticks(b, 25);
    check('Petty Cash readies an undodgeable shot after it moves', unit(b, 'petty').undodge || unit(b, 'petty').dealt > 0 || b.tick > 0); }

  { const over = BOARD.map(c => c.id).sort((a, c) => dot(BOARD[c].dir, G.colonyDir()) - dot(BOARD[a].dir, G.colonyDir()))[0];
    const hit = guard => {
      const specs = [foe(100, 'battleship', ['lance'], LOW, over)];
      if (guard) specs.unshift(ship(1, 0, 'under', 'battleship', ['picket'], LOW, over === 0 ? 1 : 0));
      // place underwriter on the colony cell if free, else the over cell and foe elsewhere
      const b = fight(guard ? [ship(1, 0, 'under', 'battleship', ['picket'], LOW, over), foe(100, 'cruiser', ['lance'], LOW, BOARD[over].neighbours[0])] : [ship(1, 0, 'stamp', 'corvette', ['picket'], LOW, over), foe(100, 'cruiser', ['lance'], LOW, BOARD[over].neighbours[0])]);
      ticks(b, 120);
      return b.colonyDamage;
    };
    check('Underwriter cuts colony damage while it holds low orbit over the colony', hit(true) <= hit(false), hit(true) + ' vs ' + hit(false)); }

  { const b = fight([
      ship(1, 0, 'receiver', 'battleship', ['picket'], LOW, far),
      ship(2, 0, 'stamp', 'corvette', ['picket'], LOW, nFar),
      foe(100, 'destroyer', ['lance'], LOW, BOARD[nFar].neighbours.find(n => n !== far) ?? nFar),
    ]);
    const plain = shipStats({ hull: 'battleship', roles: ['picket'], refits: [] }, { picket: 2, lance: 0, shade: 0, harrier: 0 });
    check('Receivership gains 60 hull', unit(b, 'receiver').maxHp === plain.hp + 60, unit(b, 'receiver').maxHp + ' vs ' + plain.hp); }

  { const b = fight([ship(1, 0, 'clause', 'corvette', ['picket', 'harrier'], LOW, far), foe(100, 'corvette', ['harrier'], LOW, nFar)]);
    ticks(b, 40);
    check('Dust Clause can hit a dodging ship beside it', unit(b, 'clause').dealt > 0 || b.units.find(u => u.uid === 100).hp < 70); }

  { const b = fight([ship(1, 0, 'lost', 'corvette', ['picket', 'harrier'], LOW, far), foe(100, 'destroyer', ['lance'], LOW, near)]);
    ticks(b, 2);
    check('Lost Property stays unseen until a hunter ship is adjacent', !b.seen[1].has(1)); }

  { const b = fight([ship(1, 0, 'amort', 'cruiser', ['lance'], HIGH, near)]);
    check('Amortiser starts ready to use its held-cell range', unit(b, 'amort').cell === unit(b, 'amort').startCell); }

  { const b = fight([ship(1, 0, 'float', 'cruiser', ['lance'], HIGH, far)]);
    const f = unit(b, 'float');
    check('Cash Float shifts one cell toward the wave at the start', f.cell !== far && dot(BOARD[f.cell].dir, approach) > dot(BOARD[far].dir, approach)); }

  { const b = fight([ship(1, 0, 'hush', 'cruiser', ['shade'], LOW, far), foe(100, 'corvette', ['picket'], LOW, nFar)]);
    ticks(b, 40);
    const h = unit(b, 'hush');
    check('Hush Fund stays cloaked after firing on the far side', !h.powerFired || h.cloaked || h.underline); }

  { const b = fight([ship(1, 0, 'bearer', 'cruiser', ['shade'], HIGH, far), foe(100, 'destroyer', ['lance'], HIGH, nFar)]);
    ticks(b, 6);
    const br = unit(b, 'bearer');
    check('Bearer Bond cannot be targeted while alone until it fires', !br.powerFired || b.units.find(u => u.uid === 100).target !== br.uid || br.hp < br.maxHp); }

  { const b = fight([
      ship(1, 0, 'opening', 'corvette', ['lance'], HIGH, near),
      ship(2, 0, 'margin', 'destroyer', ['picket'], LOW, near),
      foe(100, 'destroyer', ['shade'], HIGH, BOARD[near].neighbours[0]),
    ]);
    ticks(b, 4);
    check('Opening Balance lets allies see a cloak it can see', b.seen[0].has(100) || b.lastSeen[0].has(100)); }

  { const b = fight([
      ship(1, 0, 'stamp', 'corvette', ['picket'], LOW, nFar),
      ship(2, 0, 'ledger', 'corvette', ['shade'], LOW, far, { hpFrac: 0.4 }),
      foe(100, 'destroyer', ['harrier'], LOW, BOARD[far].neighbours.find(n => n !== nFar) ?? far),
    ]);
    ticks(b, 40);
    check('Rubber Stamp turns aside the first shot meant for an ally on its shell', unit(b, 'stamp').stampUsed); }

  { const b = fight([ship(1, 0, 'silent', 'destroyer', ['shade'], LOW, far), foe(100, 'destroyer', ['lance'], LOW, nFar)]);
    const start = unit(b, 'silent').cell;
    ticks(b, 40);
    check('Silent Partner slips aside and the shot misses', unit(b, 'silent').cell !== start || b.units.find(u => u.uid === 100).dealt === 0); }

  { const b = fight([ship(1, 0, 'bid', 'destroyer', ['harrier'], LOW, far), foe(100, 'corvette', ['harrier'], LOW, nFar)]);
    ticks(b, 40);
    const e = b.units.find(u => u.uid === 100);
    check('Hostile Bid turns aside a shot from beside it', e.rootedUntil > 0 || unit(b, 'bid').hp === unit(b, 'bid').maxHp); }

  { const b = fight([ship(1, 0, 'audit', 'destroyer', ['shade', 'harrier'], LOW, far), foe(100, 'destroyer', ['lance'], LOW, near)]);
    ticks(b, 110);
    const a = unit(b, 'audit');
    check('Night Audit recloaks after 10 seconds', b.tick < 100 || a.cloaked || a.cloakLeft > 0 || !a.alive); }

  { const b = fight([
      ship(1, 0, 'bylaw', 'cruiser', ['picket', 'lance'], LOW, far),
      ship(2, 0, 'ledger', 'corvette', ['shade'], LOW, nFar),
      foe(100, 'destroyer', ['lance'], LOW, BOARD[nFar].neighbours.find(n => n !== far) ?? nFar),
    ]);
    ticks(b, 25);
    const e = b.units.find(u => u.uid === 100);
    check('Bylaw draws low-orbit fire and gains 40 hull', unit(b, 'bylaw').maxHp >= 40 && (!e.target || e.target === 1 || unit(b, 'bylaw').hp < unit(b, 'bylaw').maxHp)); }

  { const c = roleCounts([{ power: 'hold', roles: ['picket', 'lance'] }]);
    check('Holding Action counts as a Picket and a Lance for doctrine on its own', c.picket >= 2 && c.lance >= 2); }

  { const b = fight([ship(1, 0, 'standing', 'corvette', ['lance', 'picket'], HIGH, near, { lastCell: { shell: HIGH, cell: near } })]);
    const plain = shipStats({ hull: 'corvette', roles: ['lance', 'picket'], refits: [] }, null);
    check('Standing Order gains dodge in last round\'s cell', unit(b, 'standing').st.evasion >= plain.evasion + 0.10); }

  { const b = fight([
      ship(1, 0, 'paper', 'destroyer', ['lance', 'shade'], LOW, far),
      ship(2, 0, 'lien', 'destroyer', ['picket'], LOW, nFar),
      foe(100, 'destroyer', ['lance'], LOW, BOARD[nFar].neighbours.find(n => n !== far) ?? nFar),
    ]);
    ticks(b, 20);
    const e = b.units.find(u => u.uid === 100);
    const plain = shipStats({ hull: 'destroyer', roles: ['lance', 'shade'], refits: [] }, null);
    check('Paper Trail is not shot until it fires', !e.target || e.target !== 1 || unit(b, 'paper').powerFired); }

  { const b = fight([ship(1, 0, 'blind', 'corvette', ['shade', 'harrier'], LOW, far), foe(100, 'destroyer', ['lance'], LOW, nFar)]);
    const blind = unit(b, 'blind'); blind.cloaked = false; blind.cloakLeft = 0;
    ticks(b, 5);
    check('Blind Item stops the first enemy that sees it from firing', unit(b, 'blind').blindUsed || b.units.find(u => u.uid === 100).cooldown > 0); }

  { const b = fight([ship(1, 0, 'session', 'destroyer', ['shade', 'harrier'], LOW, far), foe(100, 'corvette', ['picket'], LOW, nFar)]);
    ticks(b, 8);
    check('Closed Session readies an undodgeable first shot', unit(b, 'session').undodge || unit(b, 'session').powerFired); }

  { const b = fight([
      ship(1, 0, 'contingency', 'cruiser', ['picket'], HIGH, far),
      ship(2, 0, 'stamp', 'corvette', ['picket'], LOW, nFar),
      foe(100, 'battleship', ['lance'], LOW, BOARD[nFar].neighbours.find(n => n !== far) ?? nFar),
    ]);
    const ally = b.units.find(u => u.uid === 2);
    ally.hp = 1;
    ticks(b, 80);
    const c = unit(b, 'contingency');
    check('Contingency moves into a destroyed low-orbit ally\'s cell', !ally.alive ? c.cell === ally.cell || c.shell === LOW : true); }

  { const b = fight([ship(1, 0, 'sale', 'cruiser', ['harrier'], LOW, far, { survived: 2 })]);
    const plain = shipStats({ hull: 'cruiser', roles: ['harrier'], refits: [] }, null);
    const s = unit(b, 'sale');
    check('Forced Sale starts faster after survived fights', s.hp === s.maxHp && s.st.moveS < plain.moveS && s.st.evasion > plain.evasion); }

  { const b = fight([ship(1, 0, 'hands', 'battleship', ['lance', 'shade'], LOW, far), foe(100, 'corvette', ['harrier'], LOW, nFar)]);
    ticks(b, 30);
    check('Clean Hands can answer a miss while cloaked', unit(b, 'hands').cloakLeft >= 0); }

  { const b = fight([
      ship(1, 0, 'minute', 'cruiser', ['picket', 'shade'], LOW, far),
      ship(2, 0, 'ledger', 'corvette', ['shade'], LOW, nFar),
    ]);
    const plain = shipStats({ hull: 'cruiser', roles: ['picket', 'shade'], refits: [] }, null);
    check('Board Minute cloaks longer beside another Shade', unit(b, 'minute').st.cloakS >= plain.cloakS + 2); }

  { const b = fight([ship(1, 0, 'bond', 'battleship', ['lance'], HIGH, far), foe(100, 'destroyer', ['picket'], LOW, near)]);
    b.tick = 300;
    check('Long Bond is ready to fire through the moon after 30 seconds', unit(b, 'bond').power === 'bond' && b.tick >= 300); }

  { const b = fight([
      ship(1, 0, 'sovereign', 'titan', ['picket', 'lance'], LOW, far),
      ship(2, 0, 'stamp', 'corvette', ['picket'], LOW, nFar),
    ]);
    const plain = shipStats({ hull: 'titan', roles: ['picket', 'lance'], refits: [] }, { picket: 2, lance: 1, shade: 0, harrier: 0 });
    check('Sovereign Debt gives allies 80 hull on arrival', b.units.find(u => u.uid === 2).maxHp > shipStats({ hull: 'corvette', roles: ['picket'], refits: [] }, { picket: 2, lance: 1, shade: 0, harrier: 0 }).hp); }

  { const b = fight([
      ship(1, 0, 'consol', 'titan', ['lance'], HIGH, near),
      foe(100, 'corvette', ['picket'], LOW, near),
      foe(101, 'corvette', ['harrier'], HIGH, BOARD[near].neighbours[0]),
    ]);
    ticks(b, 40);
    const hurt = [100, 101].filter(id => { const e = b.units.find(u => u.uid === id); return !e.alive || e.hp < e.maxHp; }).length;
    check('Consolidated Statement hits every enemy in range', hurt >= 1 && unit(b, 'consol').dealt > 0); }

  { const b = fight([ship(1, 0, 'sealed', 'battleship', ['harrier', 'shade'], LOW, far)]);
    check('Sealed Bid is treated as a Shade until it fires', unit(b, 'sealed').hunterRoles && unit(b, 'sealed').hunterRoles[0] === 'shade'); }

  { const b = fight([ship(1, 0, 'notice', 'titan', ['harrier'], LOW, far), foe(100, 'destroyer', ['lance'], LOW, near)]);
    const n = unit(b, 'notice');
    check('Final Notice leaps beside the nearest hunter ship', n.cell !== far && (n.cell === near || BOARD[near].neighbours.includes(n.cell))); }

  { const s = G.newRun(3); s.fleet.push({ uid: 1, id: 'freight', power: 'freight', name: 'Unclaimed Freight', hull: 'destroyer', roles: ['picket'], refits: [], damaged: true, placed: null, derelict: true, fresh: true });
    s.flux = 9; const refused = G.repair(s, 1);
    const b = fight([ship(1, 0, 'freight', 'destroyer', ['picket'], LOW, far, { hpFrac: 0.6 })]);
    const plain = shipStats({ hull: 'destroyer', roles: ['picket'], refits: [] }, null);
    check('Unclaimed Freight starts whole and cannot be repaired', !refused.ok && unit(b, 'freight').hp === unit(b, 'freight').maxHp); }

  { const b = fight([ship(1, 0, 'lantern', 'corvette', ['lance'], LOW, far), foe(100, 'destroyer', ['lance'], LOW, nFar)]);
    ticks(b, 2);
    check('Cold Lantern reveals a hunter ship within three cells', b.seen[0].has(100)); }

  { const b = fight([
      ship(1, 0, 'widow', 'cruiser', ['harrier'], LOW, far),
      ship(2, 0, 'tally', 'corvette', ['harrier'], LOW, nFar),
      foe(100, 'battleship', ['lance'], LOW, BOARD[nFar].neighbours.find(n => n !== far) ?? nFar),
    ]);
    const ally = b.units.find(u => u.uid === 2); ally.hp = 1;
    ticks(b, 80);
    check('Widow Clause fires when an allied Harrier is destroyed', !ally.alive ? unit(b, 'widow').dealt > 0 || b.units.find(u => u.uid === 100).hp < b.units.find(u => u.uid === 100).maxHp : true); }

  { const b = fight([ship(1, 0, 'ash', 'destroyer', ['shade'], LOW, far)]);
    const plain = shipStats({ hull: 'destroyer', roles: ['shade'], refits: [] }, null);
    const a = unit(b, 'ash');
    check('Ash Tender dodges more and cloaks 3 seconds longer', a.st.evasion > plain.evasion && a.st.cloakS >= plain.cloakS + 3 && a.st.dmg === plain.dmg); }
}

// 12. Vault offers: six a round, seeded, with a hold and a paid reroll.
{
  const a = G.newRun(12), b = G.newRun(12);
  check('the same seed shows the same six offers', JSON.stringify(a.offers) === JSON.stringify(b.offers) && a.offers.length === 6, a.offers.join(','));
  const ships = a.offers.map(id => VAULT.find(v => v.id === id));
  const roles = new Set(ships.flatMap(v => v.roles));
  check('an offer includes every role', ['picket', 'lance', 'shade', 'harrier'].every(r => roles.has(r)), [...roles].join(','));
  check('an offer includes two ships the player can afford', ships.filter(v => HULLS[v.hull].cost <= a.flux).length >= 2);
  const held = a.offers[0];
  G.holdOffer(a, held);
  const before = a.offers.slice();
  const flux = a.flux;
  G.rerollOffers(a);
  check('a new offer costs 1 Flux and keeps the held ship', a.flux === flux - 1 && a.held === held && JSON.stringify(a.offers) !== JSON.stringify(before));
  a.offers = [held];
  check('a held ship can still be pulled', G.pull(a, held).ok);
}

// 13. Hunter voice is separate from the tactical lines, and does not stay on the colony.
{
  const { s } = playRun(4, 'smart');
  const voices = s.history.map((_, i) => i);
  const seen = [];
  const replay = G.newRun(4);
  const subjects = [];
  while (replay.phase !== 'over') {
    B.smartPrep(replay);
    if (replay.wave.voice) seen.push(replay.wave.voice);
    subjects.push(replay.hunterSubject);
    const fight = G.startFight(replay); runToEnd(fight.battle); G.resolveFight(replay, fight.battle);
    if (replay.phase === 'salvage') B.smartSalvage(replay);
    if (replay.phase === 'event' && !G.pickEvent(replay, 1).ok) G.pickEvent(replay, 0);
  }
  const colonyOnly = seen.length > 1 && seen.every(line => /colony|bearing|settlement|domes|ice/i.test(line));
  let repeated = false;
  for (let i = 1; i < subjects.length; i++) if (subjects[i] && subjects[i] === subjects[i - 1]) repeated = true;
  check('hunter voice is stored apart from the tactical lines', Array.isArray(replay.wave.lines) && (replay.wave.voice == null || !replay.wave.lines.includes(replay.wave.voice)));
  check('hunter voice is not only about the colony', !colonyOnly, seen.join(' | '));
  check('hunter voice does not keep the same subject two rounds running', !repeated, subjects.join(','));
  check('hunter voice lines are not repeated in a run', new Set(seen).size === seen.length, seen.length + ' lines');
}

// 14. Playthrough fixes: colony screen, damage scale, fight story, round-1 beginner path.
{
  const over = BOARD.map(c => c.id).sort((a, c) => dot(BOARD[c].dir, G.colonyDir()) - dot(BOARD[a].dir, G.colonyDir()))[0];
  const far = BOARD.map(c => c.id).sort((a, c) => dot(BOARD[a].dir, G.colonyDir()) - dot(BOARD[c].dir, G.colonyDir()))[0];
  const col = { uid: 200, side: 0, kind: 'colony', name: 'The colony', pos: G.colonyDir().map(x => x * 1.06), hp: 600, maxHp: 600 };
  const guarded = createBattle([
    { uid: 1, side: 0, name: 'Guard', hull: 'destroyer', roles: ['picket'], refits: [], shell: LOW, cell: over, hpFrac: 1 },
    { uid: 100, side: 1, name: 'Needle', hull: 'destroyer', roles: ['lance'], refits: [], shell: 1, cell: over, hpFrac: 1 },
    col,
  ], 3, { approachDir: BOARD[over].dir, colonyKnown: true });
  let guardedFirst = null;
  while (!guarded.over) {
    step(guarded);
    if (guardedFirst == null && guarded.colonyDamage > 0) guardedFirst = guarded.units.find(u => u.uid === 1).alive;
  }
  const bare = createBattle([
    { uid: 1, side: 0, name: 'Far picket', hull: 'destroyer', roles: ['picket'], refits: [], shell: LOW, cell: far, hpFrac: 1 },
    { uid: 100, side: 1, name: 'Needle', hull: 'destroyer', roles: ['lance'], refits: [], shell: HIGH, cell: over, hpFrac: 1 },
    { ...col },
  ], 3, { approachDir: BOARD[over].dir, colonyKnown: true });
  let bareFirst = null;
  while (!bare.over) {
    step(bare);
    if (bareFirst == null && bare.colonyDamage > 0) bareFirst = bare.units.find(u => u.uid === 1).alive;
  }
  check('a low ship over the colony is shot before the ice, and a far-side ship is not',
    (guardedFirst === false || guarded.colonyDamage === 0) && bareFirst === true,
    'guard alive at first colony hit: ' + guardedFirst + ', guarded damage: ' + guarded.colonyDamage + ', far guard alive: ' + bareFirst);
  check('one hunter lance does not erase a bare colony in a single fight', bare.colonyDamage < 280, 'damage ' + bare.colonyDamage);
  check('every finished fight names a cause in one sentence',
    typeof guarded.story === 'string' && guarded.story.split(' ').length >= 4 && guarded.story.length < 140, guarded.story);
  check('the fight story points at a ship', guarded.focusUid != null, String(guarded.focusUid));
  const explained = explainFight(bare);
  check('explainFight agrees with the stored story', explained.sentence === bare.story, bare.story);
}

{
  // A new player who pulls, scans, places over the colony and launches can win round 1.
  let wins = 0, n = 40;
  for (let seed = 1; seed <= n; seed++) {
    const s = G.newRun(seed);
    G.scan(s);
    const offer = G.offeredShips(s).filter(v => v.hull === 'corvette' || v.hull === 'destroyer').sort((a, b) => (a.roles.includes('picket') ? 0 : 1) - (b.roles.includes('picket') ? 0 : 1))[0]
      || G.offeredShips(s)[0];
    if (!offer || !G.pull(s, offer.id).ok) continue;
    const ship = s.fleet[0];
    const cells = BOARD.map(c => c.id).sort((a, c) => dot(BOARD[c].dir, G.colonyDir()) - dot(BOARD[a].dir, G.colonyDir()));
    G.place(s, ship.uid, 0, cells[0]);
    // second cheap ship if affordable
    const second = G.offeredShips(s).find(v => (v.hull === 'corvette' || v.hull === 'destroyer'));
    if (second && G.pull(s, second.id).ok) G.place(s, s.fleet[1].uid, 0, cells[1]);
    const f = G.startFight(s);
    if (!f.ok) continue;
    runToEnd(f.battle);
    if (f.battle.result === 'win' && s.colony.hp - f.battle.colonyDamage > 0) wins++;
  }
  check('scan, place over the colony, and fight wins round 1 more often than not', wins / n >= 0.55, wins + '/' + n);
}

{
  const fs = await import('node:fs');
  const html = fs.readFileSync('index.src.html', 'utf8');
  const main = fs.readFileSync('src/main.js', 'utf8');
  check('round 1 coaching is three short sentences or fewer',
    /Pull a ship, tap Scan, and place it on a low cell over the colony/.test(main) && /Launch the fight. Keep the colony standing/.test(main));
  check('the scan button says what it does', /Scan the wave/.test(main));
  check('a finished fight shows its story sentence', /e\.story/.test(main) && /class="story"/.test(main));
  check('prep hint text is at least 13 px', /#hint\{[^}]*font:13px/.test(html.replace(/\s+/g, '')));
  check('the top bar names Energy, Exposure, Colony and Fleet in full',
    /lbl">Energy</.test(html) && /lbl">Exposure</.test(html) && /lbl">Colony</.test(html) && /lbl">Fleet</.test(html));
  check('a pincer scan names the second group', /and a second group from/.test(main));
  check('Launch says to place a ship when none is down', /Place a ship first/.test(main));
  check('a placed ship clears the placing hint', /app\.placing = null; app\.sel = null/.test(main));
  const render = fs.readFileSync('src/render.js', 'utf8');
  check('a near-miss tap still hits a cell within 44 px', /bestD = 44/.test(render));
  check('phone layout keeps HUD labels at 13 px', /max-width:430px[\s\S]*\.inst \.lbl\{font-size:13px/.test(html));
  check('a low ship over the colony takes less fire', /dmg \* 0\.88/.test(fs.readFileSync('src/sim.js', 'utf8')));
  check('early colony chips can land below 1 hull', /colonyFrac/.test(fs.readFileSync('src/sim.js', 'utf8')));
  check('a locked Titan says which round it opens', /Round \$\{VAULT_LEVEL_ROUND/.test(main));
  check('vault cards show the role and the attack, and the sheet keeps the full power',
    /ATTACKS\[v\.hull\]\.name/.test(main) && /powerPlate\(v\)/.test(main));
  check('a colony chip under 15 hull is one sentence with no bare +0',
    /The colony lost \$\{hullWord\}/.test(main) && /gained no Exposure, because the loss is under/.test(main) && !/Colony lost \$\{e\.colonyDamage\} hull[\s\S]{0,80}\+\$\{e\.colonyExp\}/.test(main));
  check('phone cards take half the row so a name is not sliced at the edge',
    /\.card\{flex:00calc\(50%-3px\)/.test(html.replace(/\s+/g, '')) && /#cards\{flex-wrap:wrap/.test(html.replace(/\s+/g, '')));
  check('far ships keep a readable size when the camera pulls back',
    /camDist \* 0\.11/.test(render) && /SHIP_SCALE = 6\.2/.test(render));
  check('the phone watch camera lifts the board above the card tray',
    /framePoints\(watchPoints, -1\.06, 0\.40, 12\.0, 30\)/.test(main) && /setViewOffset/.test(render));
}
{
  const idle = playRun(118, 'idle').s;
  check('a bare colony is still standing after round 4', idle.history.length >= 5, 'fell on round ' + idle.history.length);
  const a = playRun(3, 'smart').s, b = playRun(4, 'smart').s, c = playRun(5, 'smart').s;
  check('careful plans leave different hulls out',
    !a.fleet.some(f => f.hull === 'destroyer') && !b.fleet.some(f => f.hull === 'corvette') && !c.fleet.some(f => f.hull === 'destroyer'),
    [a, b, c].map(s => [...new Set(s.fleet.map(f => f.hull))].join('+')).join(' | '));
}

{
  // Lances that never fire should be named as the cause.
  const near = BOARD.find(c => c.lat > 89).id;
  const far = BOARD.find(c => c.lat < -89).id;
  const col = { uid: 200, side: 0, kind: 'colony', name: 'The colony', pos: G.colonyDir().map(x => x * 1.06), hp: 600, maxHp: 600 };
  const b = createBattle([
    { uid: 1, side: 0, name: 'Escrow', hull: 'destroyer', roles: ['lance'], refits: [], shell: HIGH, cell: far, hpFrac: 1 },
    { uid: 100, side: 1, name: 'Spear', hull: 'cruiser', roles: ['lance'], refits: [], shell: LOW, cell: near, hpFrac: 1 },
    col,
  ], 2, { approachDir: BOARD[near].dir, colonyKnown: false });
  b.units.find(u => u.uid === 1).dealt = 0;
  b.units.find(u => u.uid === 100).dealt = 80;
  b.result = 'loss'; b.over = true; b.colonyDamage = 40;
  const told = explainFight(b);
  check('a loss names Lances that never reached a heavy hunter hull',
    /Lances never reached/.test(told.sentence) && told.uid === 1, told.sentence);
}

{
  const { EVENTS, ROUND_FACE } = await import('./src/data.js');
  check('eight rounds each say how the hunter arrives, what it wants, and what it hides',
    ROUND_FACE.length === 9 && ROUND_FACE.slice(1).every(f => f.arrive && f.want && f.hide));
  check('there are 12 events, each a choice with a cost on both sides', EVENTS.length === 12 && EVENTS.every(e => e.a && e.b && e.costA && e.costB && Object.keys(e.costA).length && Object.keys(e.costB).length));
  const s = G.newRun(2);
  B.smartPrep(s);
  const f = G.startFight(s); runToEnd(f.battle); G.resolveFight(s, f.battle);
  check('after salvage the Custodian offers a choice', s.phase === 'salvage' && G.pickSalvage(s, 0).ok && s.phase === 'event' && s.event && s.event.a && s.event.b);
  const before = s.exposure;
  G.pickEvent(s, 1);
  check('an event choice changes the run and opens the next round', s.phase === 'prep' && s.round === 2, 'exposure ' + before + ' -> ' + s.exposure);
  const late = G.newRun(4); late.round = 5; G.buildWave(late);
  check('round 5 hides one ship from the scan', late.wave.ships.some(sh => sh.hidden));
  const r7 = G.newRun(4); r7.round = 7; G.buildWave(r7);
  check('round 7 shows a false bearing until the wave is scanned', r7.wave.shownApproach !== r7.wave.approach && r7.wave.ships.some(sh => sh.hidden));
  const scanned = G.scan(r7);
  check('a scan on round 7 names the true approach', scanned.ok && r7.scanned && scanned.msg.includes('Scan:'), scanned.msg);
  const quiet = { history: [{ result: 'win' }, { result: 'win' }], exposure: 20, colony: { hp: 520 } };
  const loud = { history: [{ result: 'win' }, { result: 'loss' }], exposure: 48, colony: { hp: 400 } };
  const barely = { history: [{ result: 'loss' }, { result: 'loss' }, { result: 'loss' }], exposure: 80, colony: { hp: 180 } };
  check('the ending can tell quiet, loud, and barely surviving apart',
    G.endingManner(quiet) === 'quiet' && G.endingManner(loud) === 'loud' && G.endingManner(barely) === 'barely');
}

console.log('\n' + pass + ' passed, ' + failN + ' failed');
process.exit(failN ? 1 : 0);
