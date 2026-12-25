// The hunter: fair, truthful, and different against different players.
//   node test-hunter.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import * as H from './src/hunter.js';
import { pickVoice } from './src/hunter-voice.js';
import { createBattle, runToEnd, step } from './src/sim.js';
import { BOARD, LOW, HIGH, BEARINGS, dot } from './src/geo.js';
import { HULLS, HUNTER, LEVELS, RULES } from './src/data.js';
import { STYLES, prep, playStyle } from './tools/players.mjs';

let pass = 0, bad = 0;
const check = (name, ok, x = '') => { ok ? pass++ : bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (x === '' ? '' : '  (' + x + ')')); };
const M = { G, B, runToEnd };
// Plays a style and calls back at the start of every prep phase and after every fight.
function watch(seed, p, level, onPrep, onDone = () => {}, extra = null, notes = null) {
  const s = G.newRun(seed, level, extra);
  if (notes) G.meetAgain(s, notes);
  while (s.phase !== 'over') {
    onPrep(s); prep(G, s, p);
    const f = G.startFight(s); if (!f.ok) break;
    runToEnd(f.battle); G.resolveFight(s, f.battle); onDone(s, f.battle);
    if (s.phase === 'salvage') B.smartSalvage(s);
  }
  return s;
}
const pts = w => w.ships.filter(x => x.pattern !== 'splinter').reduce((t, x) => t + HULLS[x.hull].points, 0);

// ---------- fair ----------
{
  let moved = 0;
  const run = seed => watch(seed, STYLES.parker, 'standard', s => { const was = JSON.stringify(s.wave); const t = JSON.parse(JSON.stringify(s)); prep(G, t, STYLES.dancer); if (JSON.stringify(t.wave) !== was) moved++; });
  for (let i = 1; i <= 4; i++) run(i);
  check('nothing the player does in a round changes that round\'s wave', !moved);
  const a = watch(5, STYLES.ghost, 'standard', () => {}), b = watch(5, STYLES.ghost, 'standard', () => {});
  check('the same run plays out the same twice', G.snapshot(a) === G.snapshot(b));
}
{ // Knowing more never buys a bigger wave.
  const seen = []; let over = 0;
  for (const id of ['parker', 'ghost', 'swarm', 'sniper']) for (let i = 1; i <= 6; i++) for (const level of Object.keys(LEVELS)) {
    watch(i, STYLES[id], level, s => { const cap = Math.max(2, Math.round(RULES.waveBudget[s.round - 1] * LEVELS[level].wave)); const n = pts(s.wave); seen.push(n / cap); if (n > cap) over++; });
  }
  check('no wave is ever over its budget, whatever it has learned', !over, seen.length + ' waves');
}
{ // Ranged cells: only known after two fights, never over the level's limit, and gone when the ship moves.
  let early = 0, many = 0, wrong = 0, n = 0;
  for (const level of Object.keys(LEVELS)) for (let i = 1; i <= 5; i++) watch(i, STYLES.parker, level, s => {
    const r = s.wave.ranged; n += r.length;
    if (r.length && s.round < HUNTER[level].rangeFrom) early++;
    if (r.length > HUNTER[level].ranged) many++;
    const [a, b] = s.memory.slice(-2);
    for (const c of r) if (![a, b].every(m => m.cells.some(o => o.uid === c.uid && o.cell === c.cell && o.shell === c.shell))) wrong++;
  });
  check('it ranges only cells where a ship it saw stood for two fights', n > 0 && !early && !many && !wrong, n + ' cells');
}
const ship = (uid, side, x = {}) => ({ uid, side, id: 't', power: 'none', name: 's' + uid, hull: 'cruiser', roles: ['picket'], refits: [], shell: LOW, cell: 0, hpFrac: 1, ...x });
const col = { uid: 200, side: 0, kind: 'colony', name: 'The colony', pos: G.colonyDir().map(x => x * 1.06), hp: 600, maxHp: 600 };
{
  const hits = ranged => { let miss = 0, shots = 0; for (let k = 1; k <= 25; k++) { const b = createBattle([ship(1, 0, { ranged, hull: 'corvette', power: 'none' }), ship(100, 1, { cell: BOARD[0].neighbours[0], roles: ['lance'] })], k, { approachDir: [0, 1, 0] });
    for (let i = 0; i < 60 && !b.over; i++) { step(b); for (const e of b.events) if (e.type === 'fire' && e.from === 100) { shots++; if (!e.hit) miss++; } } } return miss / shots; };
  const plain = hits(false), held = hits(true);
  check('fire on a ranged cell cannot be dodged', held < plain * 0.6, 'misses ' + (100 * plain).toFixed(0) + '% -> ' + (100 * held).toFixed(0) + '%');
  const s = G.newRun(3); s.fleet = [{ uid: 1, placed: { shell: LOW, cell: 4 } }]; s.wave.ranged = [{ uid: 1, name: 'x', shell: LOW, cell: 4 }];
  const was = G.isRanged(s, s.fleet[0]); s.fleet[0].placed = { shell: LOW, cell: 5 };
  check('moving one cell spoils the aim', was && !G.isRanged(s, s.fleet[0]));
}
{ // The Listener.
  const far = BOARD.map(c => c.id).sort((a, b) => dot(BOARD[a].dir, G.colonyDir()) - dot(BOARD[b].dir, G.colonyDir()))[0], home = G.COLONY_CELL;
  const fight = (mine, level) => { const b = createBattle([...mine, ship(100, 1, { hull: 'destroyer', listens: true, shell: HIGH, cell: far }), col], 7, { approachDir: G.colonyDir(), listen: HUNTER[level], colonyKnown: true }); let moved = 0; while (!b.over) { step(b); if (b.units.find(u => u.uid === 100).move) moved++; } return { b, moved }; };
  const alone = fight([ship(1, 0, { cell: home, st: 0 })], 'standard'), guard = fight([ship(1, 0, { cell: home }), ship(2, 0, { hull: 'destroyer', roles: ['harrier'], shell: HIGH, cell: BOARD[far].neighbours[0] })], 'standard');
  check('a ship kept on the far side silences a Listener early', guard.b.heard < alone.b.heard, alone.b.heard + ' -> ' + guard.b.heard);
  check('a Listener never moves', !alone.moved && !guard.moved);
  let over = 0, sat = 0, quiet = 0, away = 0;
  for (const level of Object.keys(LEVELS)) for (let i = 1; i <= 8; i++) watch(i, STYLES.parker, level, s => { if (s.wave.plan !== 'listen') return; sat++;
    const l = s.wave.ships.filter(x => x.listens); if (l.length !== 1 || l[0].shell !== HIGH) over++; if (dot(BOARD[l[0].cell].dir, BEARINGS[s.wave.approach].dir) < 0.5) away++; }, (s, b) => { if (b.heard > HUNTER[level].listenMax) over++; quiet += s.history.at(-1).heard; });
  check('a parked fleet meets Listeners, one at a time, away from the wave and within their limit', sat >= 8 && !over && away === sat, sat + ' Listeners, ' + quiet + ' Exposure');
}

// ---------- truthful ----------
{
  const wrong = [], again = []; let lines = 0; const heard = new Set();
  for (const id of Object.keys(STYLES)) for (let i = 1; i <= 8; i++) {
    const said = []; let fought = [];
    watch(40 + i, STYLES[id], 'standard', s => {
      const v = s.wave.voice, m = s.memory.at(-1), all = s.wave.lines.concat(v || []); if (v) { said.push(v); heard.add(v); lines++; }
      const role = r => m && fought.some(f => f.roles.includes(r));
      for (const l of all) {
        if (/Shade/.test(l) && !role('shade')) wrong.push(l); if (/Lance/.test(l) && !role('lance')) wrong.push(l);
        if (/Your Pickets|Picket that|Picket never/.test(l) && !role('picket')) wrong.push(l); if (/Your Harriers|A Harrier/.test(l) && !role('harrier')) wrong.push(l);
        if (/\{ship\}/.test(l) || /sentence I can finish/.test(l)) wrong.push(l);
      }
      // A ship it names must be one it has met.
      if (s.wave.grudge && !s.memory.some(x => x.dealers.some(d => d.uid === s.wave.grudge.uid))) wrong.push('grudge');
      const sends = k => s.wave.ships.some(x => x.pattern === k);
      if (v && ((/Warden/.test(v) && !sends('warden')) || (/Seekers/.test(v) && !sends('seeker')) || (/masts/.test(v) && !s.wave.ships.some(x => x.refits.includes('mast'))))) wrong.push(v);
    }, s => { fought = G.deployed(s); });
    if (new Set(said).size !== said.length) again.push(id + i);
  }
  check('it never names ships you did not bring, or promises ships it is not sending', !wrong.length, wrong.slice(0, 2).join(' / ') || lines + ' lines');
  check('it never repeats itself in a run', !again.length, again.join(','));
  check('it has plenty to say', heard.size >= 60, heard.size + ' different lines');
}

// ---------- adapts ----------
{
  const use = id => { const plans = {}, hulls = {}; let n = 0; for (let i = 1; i <= 14; i++) watch(70 + i, STYLES[id], 'standard', s => { if (s.round < 4) return; n++; plans[s.wave.plan] = (plans[s.wave.plan] || 0) + 1; for (const x of s.wave.ships) hulls[x.pattern] = (hulls[x.pattern] || 0) + 1; }); return { plans, hulls, n }; };
  const [park, ghost, swarm] = ['parker', 'ghost', 'swarm'].map(use);
  const gap = (a, b) => { const k = new Set([...Object.keys(a), ...Object.keys(b)]), sa = Object.values(a).reduce((x, y) => x + y, 0), sb = Object.values(b).reduce((x, y) => x + y, 0); return [...k].reduce((t, x) => t + Math.abs((a[x] || 0) / sa - (b[x] || 0) / sb), 0) / 2; };
  check('it sends different ships against different players', Math.min(gap(park.hulls, ghost.hulls), gap(park.hulls, swarm.hulls), gap(ghost.hulls, swarm.hulls)) > 0.08, [gap(park.hulls, ghost.hulls), gap(park.hulls, swarm.hulls), gap(ghost.hulls, swarm.hulls)].map(x => x.toFixed(2)).join(' '));
  check('it uses at least four plans against each', [park, ghost, swarm].every(x => Object.keys(x.plans).length >= 4), [park, ghost, swarm].map(x => Object.keys(x.plans).length).join(' '));
}
{ // Between runs.
  const s = watch(90, STYLES.ghost, 'standard', () => {}), d = H.keepNotes(s, null);
  check('it keeps notes from a finished run', d.runs === 1 && d.habits.roles.shade > 0 && JSON.stringify(d).length < 8000, JSON.stringify(d).length + ' bytes');
  const a = G.newRun(91), b = G.newRun(91); G.meetAgain(b, d);
  check('meeting again changes what it says, not how much it sends', !a.wave.voice && !!b.wave.voice && pts(a.wave) === pts(b.wave), b.wave.voice);
  const day = G.newRun(91, 'standard', { daily: '2026-12-25' }), was = JSON.stringify(day.wave); G.meetAgain(day, d);
  check('the daily challenge is the same for everyone', JSON.stringify(day.wave) === was);
  let echo = 0; const first = new Set(s.hunterSaid); for (let i = 0; i < 6; i++) { const t = watch(92 + i, STYLES.ghost, 'standard', () => {}, () => {}, null, d); echo += t.hunterSaid.filter(l => first.has(l)).length; }
  check('it rarely repeats a line from the run before', echo <= 6, echo + ' in six runs');
  const old = G.newRun(8); delete old.wave.ranged; delete old.wave.grudge; delete old.wave.focus; delete old.wave.mind; const f = (B.smartPrep(old), G.startFight(old)); runToEnd(f.battle);
  check('a run saved before this hunter still plays on', G.resolveFight(old, f.battle).ok && (B.smartSalvage(old), old.round === 2));
}
console.log('\n' + pass + ' passed, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
