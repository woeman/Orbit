// Headless checks for the auto-chess slice: node test.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import { createBattle, runToEnd, step, battleHash, shipStats, roleCounts } from './src/sim.js';
import { BOARD, LOW, HIGH, BEARINGS, dot, CELL_COUNT, lineOfSight, SHELL_R } from './src/geo.js';
import { HULLS, REFITS, REFIT_ORDER, VAULT, RULES } from './src/data.js';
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

// 6. Positioning matters.
{
  const forms = {
    'faces the wave': s => B.autoPlace(s, BEARINGS[s.wave.approach].dir),
    'faces away': s => B.autoPlace(s, BEARINGS[s.wave.approach].dir.map(x => -x)),
    'scattered at random': s => {
      let x = s.seed * 9301 + 49297;
      const r = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
      for (const f of s.fleet) for (let k = 0; k < 40; k++) if (G.place(s, f.uid, r() < 0.5 ? LOW : HIGH, Math.floor(r() * CELL_COUNT)).ok) break;
    },
    'all low, far side': s => {
      const far = BOARD.map(c => c.id).sort((a, b) => dot(BOARD[a].dir, BEARINGS[s.wave.approach].dir) - dot(BOARD[b].dir, BEARINGS[s.wave.approach].dir));
      s.fleet.forEach((f, i) => G.place(s, f.uid, LOW, far[i]));
    },
  };
  const rates = {};
  for (const [name, fn] of Object.entries(forms)) {
    let w = 0; for (let i = 1; i <= N; i++) if (fightWith(i, 3, FLEET, fn)) w++;
    rates[name] = w / N;
  }
  const vals = Object.values(rates);
  const spread = Math.max(...vals) - Math.min(...vals);
  check('placement swings the win rate by 20+ points', spread >= 0.2, Object.entries(rates).map(([k, v]) => k + ' ' + pct(v)).join(', '));
  check('no formation wins over 90% of round-3 fights', Math.max(...vals) <= 0.9);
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
  check('against a fixed formation, the hunter hits its thinnest side', hits / total >= 0.6, pct(hits / total) + ' vs ' + pct(hitsVar / totalVar) + ' against a varied one');
}

// 9. Whole runs: a careful bot usually survives, a random one rarely does.
{
  const res = {};
  for (const style of ['smart', 'random', 'idle']) {
    let won = 0, secs = 0;
    for (let i = 1; i <= 60; i++) { const { s } = playRun(i, style); if (s.over.won) won++; secs += s.history.reduce((t, h) => t + h.seconds, 0); }
    res[style] = { rate: won / 60, secs: secs / 60 };
  }
  check('careful bot survives 60-95% of runs', res.smart.rate >= 0.6 && res.smart.rate <= 0.95, pct(res.smart.rate));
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
