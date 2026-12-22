// Headless checks for the auto-chess slice: node test.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { createBattle, runToEnd, step, battleHash, shipStats, roleCounts } from './src/sim.js';
import { BOARD, LOW, HIGH, BEARINGS, dot, CELL_COUNT, lineOfSight, SHELL_R } from './src/geo.js';
import { HULLS, REFITS, REFIT_ORDER, VAULT, RULES, DEFENCES } from './src/data.js';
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
  const s = G.newRun(3); s.flux = 99;
  G.pull(s, 'margin'); G.pull(s, 'escrow'); G.pull(s, 'bylaw');
  const [a, b, c] = s.fleet;
  G.place(s, a.uid, LOW, 5); G.place(s, a.uid, LOW, 9); G.place(s, b.uid, HIGH, 9); G.place(s, c.uid, LOW, 10);
  check('a new ship\'s placement is free, even moved twice', G.energyLeft(s) === RULES.energy, G.energyLeft(s) + ' left');
  const flux = s.flux;
  G.scan(s);
  check('a scan costs ' + RULES.scanEnergy + ' Energy, not Flux', G.energyLeft(s) === RULES.energy - RULES.scanEnergy && s.flux === flux);
  const r = G.startFight(s); runToEnd(r.battle); G.resolveFight(s, r.battle);
  if (s.phase === 'salvage') G.pickSalvage(s, 0);
  check('Energy refills to ' + RULES.energy + ' and unspent Energy is not banked', G.energyLeft(s) === RULES.energy && !s.scanned);
  G.place(s, a.uid, LOW, 20);
  check('moving a Destroyer that has fought costs 1 Energy', G.energyLeft(s) === RULES.energy - 1, G.energyLeft(s) + ' left');
  G.place(s, a.uid, LOW, 9);
  check('moving it back where it started is free again', G.energyLeft(s) === RULES.energy);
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
        if (style === 'repeat') B.repeatPrep(s, 0); else B.variedPrep(s);
        if (r >= 3) {
          // Thinnest side of the formation the player actually fielded.
          const str = BEARINGS.map(b => G.deployed(s).reduce((t, f) => t + (dot(BOARD[f.placed.cell].dir, b.dir) > 0.35 ? HULLS[f.hull].points : 0), 0));
          const min = Math.min(...str);
          inc(str[s.wave.approach] === min ? 1 : 0);
        }
        const r2 = G.startFight(s); runToEnd(r2.battle); G.resolveFight(s, r2.battle);
        if (s.phase === 'salvage') B.smartSalvage(s);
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
  check('careful bot survives 50-90% of runs', res.smart.rate >= 0.5 && res.smart.rate <= 0.9, pct(res.smart.rate));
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

console.log('\n' + pass + ' passed, ' + failN + ' failed');
process.exit(failN ? 1 : 0);
