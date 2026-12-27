// The hunter's mind. It builds each wave at the start of the round, before the
// player does anything, from what its own ships saw in earlier fights. It never
// reads the current setup, and its waves cost the same whatever it has learned.
//
// It has several ways of hunting ("minds"), bred in tools/tournament.mjs. Each
// round it picks the one that did best against players who fight like this one,
// then leans on whichever has really hurt this player.
import { BOARD, HIGH, APPROACH, BEARINGS, dot, scale } from './geo.js';
import { HULLS, HUNTER_PATTERNS, RULES, PLANS, LEVELS, HUNTER, patternPoints, lastRound } from './data.js';
import { rng, hashStr } from './sim.js';
import { bossDef, rareFor, dressBoss, bossText } from './replay/bosses.js';
import { pickVoice } from './hunter-voice.js';
import * as Camp from './campaign/run.js';
import * as Again from './again.js';
import BRED from './hunter-minds.json' with { type: 'json' };

export const MINDS = BRED.minds;
export const CASES = BRED.cases;

const sub = (seed, ...tags) => hashStr(seed + ':' + tags.join(':'));
const clamp = x => Math.max(0, Math.min(1, x));
const levelOf = s => LEVELS[s.level || 'standard'];
const ruleOf = s => HUNTER[s.level || 'standard'];
export const FITS = ['mast', 'drive', 'spine', 'coil', 'flak', 'plate'];

// ---------- what it has seen ----------
const SEEN = ['shade', 'lance', 'picket', 'harrier'];
const TRAITS = ['high', 'hidden', 'big', 'small', 'seen', 'nest', 'still', 'guns'];
// Habits over the last three fights, recent ones counting more. Notes kept from
// an earlier run count as one old fight, until there are three new ones.
export function habits(memory, dossier) {
  const recent = memory.slice(-3).map((m, i) => ({ k: i + 1, m }));
  if (dossier && dossier.habits && memory.length < 3) recent.push({ k: 1, m: dossier.habits });
  const h = { fights: memory.length };
  for (const key of [...SEEN, ...TRAITS]) h[key] = 0;
  const w = recent.reduce((t, r) => t + r.k, 0);
  if (!w) return h;
  for (const { k, m } of recent) {
    for (const r of SEEN) h[r] += k * (m.roles[r] || 0) / w;
    for (const t of TRAITS) h[t] += k * ((t === 'high' ? m.highFrac : t === 'hidden' ? m.hiddenFrac : m[t]) || 0) / w;
  }
  return h;
}
// The same habits as numbers from 0 to 1, which is what a mind reads.
export const FEATURES = ['dark', 'high', 'wall', 'dive', 'big', 'small', 'nest', 'still', 'guns'];
export function features(h) {
  return {
    dark: clamp(Math.max(h.shade / 2.5, h.hidden)), high: clamp(Math.max(h.lance / 3, h.high)), wall: clamp(h.picket / 3), dive: clamp(h.harrier / 3),
    big: clamp(h.big / 3), small: clamp(h.small / 3), nest: clamp(h.nest), still: clamp(h.still), guns: clamp(h.guns / 4),
  };
}
// Lower is thinner. Recent fights count more.
export function bearingWeakness(memory) {
  const recent = memory.slice(-3);
  return BEARINGS.map((b, bi) => recent.reduce((t, m, i) => t + (i + 1) * m.sideStrength[bi], 0));
}

// Cells it has the range of: a ship it saw stood there at the start of both of
// the last two fights. Biggest hulls first, a few at most.
export function rangedCells(s) {
  const rule = ruleOf(s), [a, b] = s.memory.slice(-2);
  if (!b || s.round < rule.rangeFrom || !a.cells || !b.cells) return [];
  return b.cells.filter(c => s.fleet.some(f => f.uid === c.uid) && a.cells.some(o => o.uid === c.uid && o.shell === c.shell && o.cell === c.cell))
    .sort((x, y) => y.pts - x.pts || x.uid - y.uid).slice(0, rule.ranged).map(({ uid, name, shell, cell }) => ({ uid, name, shell, cell }));
}
// The one ship it wants most: whatever did most of the killing lately.
export function grudgeOf(s) {
  const recent = s.memory.slice(-2);
  if (s.round < ruleOf(s).grudgeFrom || recent.length < 2) return null;
  const by = new Map(); let all = 0;
  for (const m of recent) for (const d of m.dealers || []) if (s.fleet.some(f => f.uid === d.uid)) { by.set(d.uid, { uid: d.uid, name: d.name, dealt: d.dealt + (by.get(d.uid) || { dealt: 0 }).dealt }); }
  for (const d of by.values()) all += d.dealt;
  const top = [...by.values()].sort((x, y) => y.dealt - x.dealt || x.uid - y.uid)[0];
  return top && all && top.dealt / all >= HUNTER.grudgeShare ? { uid: top.uid, name: top.name } : null;
}

// ---------- choosing how to hunt ----------
// Compare this player with the ones each mind was bred against, then correct
// for how each mind has really done in this run.
export function pickMind(s, f, r) {
  const m = MINDS.map((mind, i) => {
    let t = 0, w = 0;
    for (const c of CASES) {
      const d = FEATURES.reduce((n, k, j) => n + (f[k] - c.f[j]) ** 2, 0), k = Math.exp(-d * 6);
      t += k * c.harm[i]; w += k;
    }
    const past = (s.minds || {})[mind.id];
    const known = w > 1e-6 ? t / w : 0.5;
    const v = past ? (known * 2 + past.score) / (2 + past.n) : known;
    return { mind, v: v + r() * 0.05 };
  });
  return m.sort((a, b) => b.v - a.v)[0].mind;
}
const lean = (table, f, key, learn) => {
  let t = 0;
  for (const k of FEATURES) t += f[k] * ((table[k] || {})[key] || 0);
  return t * learn;
};
function pickPlan(s, g, f, r, learn) {
  if (s.round === 1) return 'mass';
  let best = 'mass', bs = -Infinity;
  for (const [k, p] of Object.entries(PLANS)) {
    const roll = r();
    if (s.round < p.from + (k === 'listen' ? ruleOf(s).listenLate : 0) || (k === 'siege' && !s.colony.known)) continue;
    if (k !== 'mass' && s.planLog[s.planLog.length - 1] === k) continue; // never the same trick twice running
    // A Listener needs an empty side, and it has to have seen two fights to know one.
    if (k === 'listen' && (s.round === lastRound(s) || s.memory.length < 2)) continue;
    const t = s.plans[k];
    let v = (t ? (t.score + 0.35) / (t.n + 1) : 0.35) * g.trust + roll * g.noise + (g.plan[k] || 0) + lean(g.answer, f, k, learn);
    // Never a rut: a plan it leans on too often costs more.
    v -= 0.15 * s.planLog.filter(x => x === k).length + (k === 'mass' && s.planLog.at(-1) === k ? 0.2 : 0);
    if (v > bs) { bs = v; best = k; }
  }
  return best;
}

function antipode(bi) {
  const d = scale(BEARINGS[bi].dir, -1);
  let best = 0, bs = -2;
  BEARINGS.forEach((b, i) => { const c = dot(b.dir, d); if (c > bs) { bs = c; best = i; } });
  return best;
}
// A Listener sits where the player keeps nobody, well away from the main wave.
function quietSide(s, approach) {
  const weak = bearingWeakness(s.memory);
  let best = null, bs = Infinity;
  BEARINGS.forEach((b, i) => { const c = dot(b.dir, BEARINGS[approach].dir); if (c > 0.3) return; const v = weak[i] + c * 2; if (v < bs) { bs = v; best = i; } });
  return best;
}

// No wave is a trick with one hull. The first tournament bred nothing but
// Seekers and Rasps, which won and was dull to fight, so copies are limited.
const most = (k, round, plan) => k === 'seeker' ? 1 + Math.ceil(round / 3) : k === 'rasp' ? (plan === 'siege' ? 2 : 1) + (round >= 6 ? 1 : 0) : round >= 6 ? 3 : 2;
const FROM = { bulwark: 4, rasp: 3, cantor: 3, brood: 4, hollow: 5 };
export function buildWave(s, colonyDir, force) {
  const r = rng(sub(s.seed, s.round, 'wave'));
  const h = habits(s.memory, s.dossier), f = features(h), rule = ruleOf(s), learn = rule.learn;
  const mind = force || pickMind(s, f, rng(sub(s.seed, s.round, 'mind'))), g = mind.g;
  const boss = s.round === lastRound(s), sides = Camp.bearings(s); // a campaign site may say which half of the moon it comes from
  // Approach: the side it found thinnest, with a little noise.
  let approach;
  if (!s.memory.length) approach = sides ? sides[Math.floor(r() * sides.length)] : Math.floor(r() * BEARINGS.length);
  else {
    const weak = bearingWeakness(s.memory);
    let best = 0, bs = Infinity;
    // Once it knows where the colony is, it comes in on that side of the moon.
    weak.forEach((w, i) => { const sc = w + r() * 1.2 + (s.colony.known ? g.pull * (1 - dot(BEARINGS[i].dir, colonyDir)) : 0); if (sc < bs && (!sides || sides.includes(i))) { bs = sc; best = i; } });
    approach = best;
  }
  const plan = pickPlan(s, g, f, rng(sub(s.seed, s.round, 'plan')), learn);
  // What to build: the mind's own taste, bent by the habits it has seen.
  const weights = {};
  for (const k of Object.keys(g.hull)) {
    if (s.round < (FROM[k] || 1) || (k === 'rasp' && !s.colony.known)) continue;
    weights[k] = g.hull[k] * Math.exp(lean(g.see, f, k, learn));
  }
  if (plan === 'siege' && weights.rasp) weights.rasp = Math.max(2.5, weights.rasp * 2);
  let budget = Math.max(2, Math.round((s.camp ? Camp.waveSize(s) : RULES.waveBudget[s.round - 1]) * levelOf(s).wave * (g.size || 1) * ((s.mods && s.mods.wave) || 1)));
  const units = [], rare = boss ? rareFor(s) : null;
  if (rare) { units.push(bossDef(rare).pattern, ...bossDef(rare).escort); budget -= bossDef(rare).cost; }
  else if (boss) { units.push('bell'); budget -= HULLS.titan.points; }
  if (plan === 'listen') { units.push('listener'); budget -= patternPoints('listener'); }
  const again = Again.due(s); // paid for out of the wave, like any other ship
  const back = again ? units.push(again.pattern) - 1 : -1;
  if (again) budget -= Again.cost(again);
  if (f.dark >= 0.5 && budget >= 2) { units.push('lamp'); budget -= 2; }
  let guard = 50;
  while (budget > 0 && guard-- > 0) {
    // Early waves are several small ships rather than one big one.
    const maxPts = s.round <= 2 ? 2 : budget;
    // Each copy also makes the next one less likely.
    const can = Object.entries(weights).filter(([k]) => patternPoints(k) <= Math.min(budget, maxPts));
    const few = can.filter(([k]) => units.filter(x => x === k).length < most(k, s.round, plan));
    const opts = (few.length ? few : can)
      .map(([k, w]) => [k, w * 0.7 ** units.filter(x => x === k).length]);
    if (!opts.length) break;
    const tot = opts.reduce((t, [, w]) => t + w, 0);
    let x = r() * tot, pick = opts[0][0];
    for (const [k, w] of opts) { x -= w; if (x <= 0) { pick = k; break; } }
    units.push(pick);
    budget -= patternPoints(pick);
  }
  const ships = units.map(k => {
    const p = HUNTER_PATTERNS[k];
    return { pattern: k, name: p.name, hull: p.hull, roles: p.roles.slice(), refits: (p.refits || []).slice(), ...(p.siege ? { siege: true } : {}), ...(p.hatch ? { hatch: p.hatch } : {}), ...(p.listens ? { listens: true } : {}) };
  });
  if (again) Again.dress(ships[back], again);
  const copied = rare ? dressBoss(s, rare, ships[0]) : null;
  // Refits: more as the run goes on, aimed at what it learned.
  const refitCount = Math.floor((s.round - 1) / 2) + (boss ? 2 : 0);
  const fw = FITS.map(k => (g.fit[k] || 0.2) * Math.exp(lean(g.fitSee, f, k, learn))), ft = fw.reduce((a, b) => a + b, 0);
  for (let i = 0; i < refitCount; i++) {
    const ship = ships[Math.floor(r() * ships.length)];
    let x = r() * ft, j = 0;
    while (j < FITS.length - 1 && (x -= fw[j]) > 0) j++;
    if (!ship.listens && !ship.refits.includes(FITS[j]) && ship.refits.length < HULLS[ship.hull].slots) ship.refits.push(FITS[j]);
  }
  // A plan needs enough ships to split.
  const how = plan === 'siege' || plan === 'listen' || ships.length >= 3 ? plan : 'mass';
  let pincer = null;
  if (how === 'pincer') pincer = antipode(approach);
  else if (how === 'listen') pincer = quietSide(s, approach);
  else if (how === 'feint') {
    // The decoys show on a side well away from the real one.
    const away = BEARINGS.map((_, i) => i).filter(i => dot(BEARINGS[i].dir, BEARINGS[approach].dir) < 0.6 && i !== approach);
    pincer = away[Math.floor(r() * away.length)];
  }
  // Place on the approach shell, nearest cells first.
  const used = new Set();
  const cellsNear = dir => BOARD.map(c => c.id).sort((a, b) => dot(BOARD[b].dir, dir) - dot(BOARD[a].dir, dir));
  const order = ships.map((sh, i) => i).sort((a, b) => (ships[a].roles[0] === 'picket' ? 0 : 1) - (ships[b].roles[0] === 'picket' ? 0 : 1));
  const part = Math.max(1, Math.min(ships.length - 1, Math.round(ships.length * g.split)));
  // The part that splits off is spread through the order, so both groups are mixed.
  const every = order.filter((_, j) => Math.floor((j + 1) * part / ships.length) > Math.floor(j * part / ships.length));
  let split = [];
  if (how === 'pincer') split = every;
  else if (how === 'listen') split = order.filter(i => ships[i].listens);
  else if (how === 'feint') split = order.slice().sort((a, b) => HULLS[ships[a].hull].points - HULLS[ships[b].hull].points || a - b).slice(0, Math.max(1, Math.floor(ships.length / 3)));
  const apart = new Set(split);
  if (how === 'feint') for (const i of order) if (!apart.has(i)) ships[i].arriveS = Math.round(g.feintS);
  if (how === 'reserve') every.forEach(i => { ships[i].arriveS = Math.round(g.waitS); });
  if (rare) for (let i = 0; i <= bossDef(rare).escort.length; i++) { apart.delete(i); delete ships[i].arriveS; } // a rare boss leads its wave, and its Voices come with it
  if (again && ships.length > 1) { apart.delete(back); ships[back].arriveS = Again.AGAIN.lateS; } // it lets the rest go first
  for (const i of order) {
    const dir = BEARINGS[apart.has(i) ? pincer : approach].dir;
    const skip = Math.floor(r() * 2);
    let n = 0;
    for (const c of cellsNear(dir)) { if (!used.has(c)) { if (n++ >= skip) { used.add(c); ships[i].cell = c; break; } } }
    ships[i].shell = ships[i].listens ? HIGH : APPROACH;
    ships[i].group = apart.has(i) ? { feint: 'feint', listen: 'listen' }[how] || 'pincer' : ships[i].arriveS && how === 'reserve' ? 'reserve' : 'main';
  }
  const ranged = rangedCells(s), grudge = grudgeOf(s);
  s.wave = { approach, pincer, ships, lines: [], voice: null, boss, plan: how, mind: mind.id, ranged, grudge, focus: s.round >= rule.focusFrom ? g.focus : 0 };
  s.wave.lines = learnedLines(s.memory, s);
  if (again) s.wave.lines.unshift(Again.line(again));
  if (rare) { s.wave.rare = rare; s.wave.copied = copied; }
  s.wave.voice = rare ? bossText(rare, copied).hunterLine : pickVoice(s, h, colonyDir);
  s.scanned = false;
}

// ---------- the record the player can read ----------
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
// Every line here must be true of the fleet it last fought.
export function learnedLines(memory, s) {
  const h = habits(memory), last = memory[memory.length - 1], lines = [];
  if (!last && s && s.colony.known) return [(s.dossier ? 'It kept notes from last time. It has not seen this fleet yet, but' : 'It has never seen your fleet, but') + ' it already knows where the colony is.'];
  if (!last) return [s && s.dossier ? 'It kept notes from last time. It has not seen this fleet yet.' : 'It has never seen your fleet. It will come in blind.'];
  const has = r => (last.had ? last.had[r] : last.roles[r]) >= 1;
  if (s) {
    const w = s.wave || {};
    if (s.colony.known) lines.push('It knows where the colony is. It is coming for it.');
    if (w.ranged && w.ranged.length) lines.push('It has the range of ' + (w.ranged.length === 1 ? 'a cell' : 'the cells') + ' where ' + list(w.ranged.map(c => c.name)) + ' stood for two fights. Hunter fire there cannot be dodged and hits harder. Move to spoil it.');
    if (w.grudge) lines.push('It remembers what ' + w.grudge.name + ' did. Its guns will look for that ship first.');
    if (memory.length >= 2 && h.nest >= 0.6 && s.round >= PLANS.listen.from) lines.push('Your fleet sits over the colony. It may set a Listener on the side you leave empty.');
  }
  if (h.hidden >= 0.34 && last.ambushed) lines.push('Ships behind the moon have fired on it before it found them. It may send a group round.');
  if (h.shade >= 1.5 && has('shade')) lines.push('It has seen your Shades. It is learning to look for them.');
  if (h.lance >= 1.6 && has('lance')) lines.push('It has seen your Lances. It is learning to close the distance.');
  else if (h.high >= 0.6 && last.highFrac > 0) lines.push('Your fleet hangs back in high orbit. It is learning to climb.');
  if (h.picket >= 1.6 && has('picket')) lines.push('It knows your Pickets hold the front. It is learning how to break them.');
  if (h.big >= 1 && last.big) lines.push('It has seen your big hulls. It is looking for something to crack them.');
  if (h.small >= 2.5 && last.small) lines.push('It has seen a swarm of small hulls. It is adjusting its guns.');
  if (h.harrier >= 1.6 && has('harrier')) lines.push('Your Harriers dive its backline. It is guarding its rear.');
  if (s) { const p = planLine(s); if (p) lines.push(p); }
  // The most useful few, so the record stays short enough to read.
  return lines.length > 2 ? lines.slice(0, 5) : [...lines, 'It remembers which side you left thin.'];
}
// What it has learned about its own plans, in plain words.
function planLine(s) {
  const best = Object.entries(s.plans).filter(([, p]) => p.score / p.n >= 0.4).sort((a, b) => b[1].score / b[1].n - a[1].score / a[1].n)[0];
  if (!best) return null;
  return { mass: 'Coming in all at once has hurt you.', reserve: 'Its second wave has hurt you.', pincer: 'Its pincer round the far side has hurt you.',
    feint: 'Its feint has worked on you.', siege: 'Laying siege has worked on you.', listen: 'Its Listener has hurt you.' }[best[0]] + ' It may do that again.';
}

// ---------- after a fight ----------
// Extra notes for the memory of a fight: where the ships it saw stood, how close
// they kept to the colony, and which of them did the damage.
export function notes(s, b, seen, starts, colonyDir) {
  const prev = s.memory[s.memory.length - 1];
  const cells = seen.map(f => { const st = starts.get(f.uid); return { uid: f.uid, name: f.name, shell: st.shell, cell: st.cell, pts: HULLS[f.hull].points }; });
  const all = cells.reduce((t, c) => t + c.pts, 0) || 1;
  const near = cells.filter(c => dot(BOARD[c.cell].dir, colonyDir) > 0.6).reduce((t, c) => t + c.pts, 0);
  const same = cells.filter(c => prev && prev.cells && prev.cells.some(o => o.uid === c.uid && o.shell === c.shell && o.cell === c.cell)).length;
  const had = { picket: 0, lance: 0, shade: 0, harrier: 0 }; // real ships by role, for what it says
  for (const f of seen) for (const r of f.roles) had[r]++;
  // It only counts as an ambush if a ship on the far side fired on it.
  const ambushed = seen.filter(f => { const u = b.units.find(x => x.uid === f.uid); return u.underline && u.shots > 0; }).length;
  return { cells, had, ambushed, nest: near / all, still: same / Math.max(1, cells.length), guns: b.units.filter(u => u.kind === 'defence' && b.seen[1].has(u.uid)).length,
    dealers: seen.map(f => { const u = b.units.find(x => x.uid === f.uid); return { uid: f.uid, name: f.name, dealt: Math.round(u.dealt), kills: u.kills }; }).filter(d => d.dealt > 0) };
}
// Score the mind it used, on the same scale as its plans.
export function scoreMind(s, harm) {
  if (!s.wave.mind) return;
  s.minds = s.minds || {};
  const m = s.minds[s.wave.mind] || (s.minds[s.wave.mind] = { n: 0, score: 0 });
  m.n++; m.score += harm;
}

// ---------- between runs ----------
// What it keeps from a finished run. It holds only habits it saw and the lines
// it has used, and it changes what a wave is made of, never how big it is.
export function keepNotes(s, old) {
  if (!s.memory.length) return old || null;
  const h = habits(s.memory), b = old && old.habits, mix = (x, y) => +(b ? 0.6 * x + 0.4 * (y || 0) : x).toFixed(3);
  const roles = {};
  for (const r of SEEN) roles[r] = mix(h[r], b && b.roles[r]);
  const now = { roles, highFrac: mix(h.high, b && b.highFrac), hiddenFrac: mix(h.hidden, b && b.hiddenFrac) };
  for (const t of ['big', 'small', 'seen', 'nest', 'still', 'guns']) now[t] = mix(h[t], b && b[t]);
  const by = new Map();
  for (const m of s.memory) for (const d of m.dealers || []) by.set(d.name, (by.get(d.name) || 0) + d.dealt);
  const top = [...by].sort((x, y) => y[1] - x[1])[0];
  return { runs: ((old && old.runs) || 0) + 1, habits: now, won: !!(s.over && s.over.won), foe: top ? top[0] : null,
    said: [...((old && old.said) || []), ...(s.hunterSaid || [])].slice(-60) };
}
