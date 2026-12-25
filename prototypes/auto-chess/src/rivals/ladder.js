// The reserve list: who stands where, who holds a grudge, and what a beaten rival
// does about it. Pure logic. The page keeps the result in its own storage key.
import ROSTER from './roster.json' with { type: 'json' };
import { rng, hashStr } from '../sim.js';
import { SHIP, fault, outcome } from './duel.js';
import { vary } from './breed.js';

// roster.json is written by tools/seat-rivals.mjs, weakest rival first:
// { id, style, fleet, books: [other fleets it knows], rate }.
export const RIVALS = Object.fromEntries(ROSTER.rivals.map(x => [x.id, x]));
export const YOU = 'you', REACH = 3, MAX_GRUDGE = 3, CALL_EVERY = 4;
const copy = f => f.map(x => ({ id: x.id, refits: x.refits.slice(), shell: x.shell, cell: x.cell }));
const blank = () => ({ grudge: 0, won: 0, lost: 0, fleet: null, seen: null, told: null });

// Best first, with the player last.
export function fresh() {
  return { v: 1, order: [...ROSTER.rivals.map(x => x.id).reverse(), YOU], at: {}, duels: 0, fleet: null, name: '', call: null, news: [], best: ROSTER.rivals.length + 1 };
}
// A saved list from another build, or one that has been tampered with, still opens.
export function mend(L) {
  const f = fresh();
  if (!L || L.v !== 1 || !Array.isArray(L.order)) return f;
  const out = { ...f, ...L, at: {}, news: Array.isArray(L.news) ? L.news.slice(0, 3).map(String) : [] };
  const known = L.order.filter((id, i) => (id === YOU || RIVALS[id]) && L.order.indexOf(id) === i);
  out.order = [...known, ...f.order.filter(id => !known.includes(id))];
  for (const id of Object.keys(RIVALS)) {
    const a = L.at && L.at[id]; if (!a) continue;
    out.at[id] = { ...blank(), ...a, fleet: a.fleet && !fault(a.fleet) ? a.fleet : null, seen: a.seen && !fault(a.seen) ? a.seen : null };
  }
  if (!Array.isArray(out.fleet)) out.fleet = null;
  if (!RIVALS[out.call]) out.call = null;
  return out;
}
export const stand = (L, id) => L.at[id] || (L.at[id] = blank());
export const rankOf = (L, id = YOU) => L.order.indexOf(id) + 1;
// The fleet a rival brings now. Without a list, the one it was bred with: this is
// what another mode asks for by id.
export const rivalFleet = (id, L = null) => copy((L && L.at[id] && L.at[id].fleet) || RIVALS[id].fleet);
export const rivalStyle = id => RIVALS[id].style;

// Who may be fought: up to three places above you for their place, and anyone
// you have already met for practice.
export function terms(L, id) {
  const up = rankOf(L) - rankOf(L, id);
  if (L.call) return id === L.call ? 'call' : 'wait';
  if (up > 0 && up <= REACH) return 'climb';
  return L.at[id] && L.at[id].won + L.at[id].lost ? 'practice' : up > 0 ? 'far' : 'practice';
}
function moveTo(L, who, rank) { L.order = L.order.filter(x => x !== who); L.order.splice(rank - 1, 0, who); L.best = Math.min(L.best, rankOf(L)); }

// Writes a finished duel into the list. ship: the name of our ship that did the most.
export function settle(L, id, won, theirs, ship) {
  const a = stand(L, id), kind = terms(L, id), was = rankOf(L);
  const out = { id, won, kind, was, owed: a.grudge, first: !(a.won + a.lost) };
  L.duels++;
  a.seen = copy(theirs); a.told = null;
  if (won) { a.lost++; a.ship = ship; } else a.won++;
  if (kind === 'climb' && won) moveTo(L, YOU, rankOf(L, id));
  if (kind === 'call') { L.call = null; if (!won) moveTo(L, id, rankOf(L)); }
  // Losing starts a grudge or feeds it. Winning, or losing the duel it asked for, ends it.
  if (won && kind === 'call') { a.grudge = 0; out.settled = true; }
  else if (won) a.grudge = Math.min(MAX_GRUDGE, a.grudge + 1);
  else { out.even = a.grudge > 0; a.grudge = 0; }
  out.now = rankOf(L);
  out.studies = won && a.grudge > 0;
  out.top = out.now === 1 && was !== 1;
  return out;
}
// Turning down a rival that calls you out gives it your place.
export function standDown(L) {
  const id = L.call; if (!id) return null;
  L.call = null; stand(L, id).grudge = 0; moveTo(L, id, rankOf(L));
  return id;
}
// After every fourth duel, the rival below you with the worst grudge may call you out.
export function callOut(L) {
  if (L.call || L.duels % CALL_EVERY) return null;
  const me = rankOf(L), l = L.order.slice(me, me + REACH + 1).filter(id => L.at[id] && L.at[id].grudge > 0).sort((a, b) => L.at[b].grudge - L.at[a].grudge);
  return (L.call = l[0] || null);
}
// Two neighbours elsewhere on the list fight for real. The lower one moves up if
// it takes two of three.
export function elsewhere(L, busy) {
  const r = rng(hashStr('list:' + L.duels)), pairs = [];
  for (let i = 1; i < L.order.length; i++) { const p = [L.order[i - 1], L.order[i]]; if (!p.includes(YOU) && !p.includes(busy) && !p.includes(L.call)) pairs.push(p); }
  if (!pairs.length) return null;
  const [up, low] = pairs[Math.floor(r() * pairs.length)];
  let n = 0; for (let q = 0; q < 3; q++) n += outcome(rivalFleet(low, L), rivalFleet(up, L), hashStr(L.duels + ':' + q)) > 0.5;
  if (n >= 2) { const i = L.order.indexOf(up); L.order[i] = low; L.order[i + 1] = up; }
  return { up, low, moved: n >= 2, rank: rankOf(L, low) + (n >= 2 ? 0 : -1) };
}

// ---------- studying ----------
// How many fleets it tries: a first grudge is a quick look, a third is an obsession.
export const tries = (L, id) => 1 + RIVALS[id].books.length + [0, 3, 8, 16][stand(L, id).grudge];

// A beaten rival works on the exact fleet that beat it: its other fleets first,
// then variations of its own, more of them the worse the grudge. It keeps to its
// own way of fighting and to the same Flux as everyone. A generator, so the page
// can spread the work over many frames. Returns { fleet, changed }.
export function* study(L, id, foe) {
  const a = stand(L, id), R = RIVALS[id], now = rivalFleet(id, L), r = rng(hashStr(id + ':' + L.duels + ':' + a.grudge));
  const near = L.order.filter(x => x !== YOU && x !== id).slice(Math.max(0, rankOf(L, id) - 3), rankOf(L, id) + 1).slice(0, 2);
  // Mostly the fleet that beat it, partly its neighbours, so it does not forget how to fight.
  const jobs = [...[1, 2, 3, 4].map(q => [foe, q, 1]), ...near.map(n => [rivalFleet(n, L), 9, 0.5])], total = jobs.reduce((t, j) => t + j[2], 0);
  const known = [now, ...R.books.map(copy)], all = tries(L, id);
  let best = now, top = -1;
  for (let i = 0; i < all; i++) {
    const f = known[i] || vary(i % 3 ? best : now, R.style, r, i % 4 ? 1 : 2);
    let m = 0;
    for (const [e, q, w] of jobs) { m += w * outcome(f, e, hashStr(id + q)); yield; }
    m /= total;
    if (m > top + (i ? 0.02 : 0)) { top = m; best = f; }
  }
  return { fleet: copy(best), changed: changes(now, best) };
}
export function learn(L, id, res) { const a = stand(L, id); a.fleet = res.fleet; a.told = res.changed; }
// What is different between two fleets, as counts and names. Used for the note
// the player sees, so it only ever states what really changed.
export function changes(was, now) {
  const ids = f => new Set(f.map(x => x.id)), A = ids(was), B = ids(now), old = new Map(was.map(x => [x.id, x]));
  const kept = now.filter(x => A.has(x.id));
  return { in: now.filter(x => !A.has(x.id)).length, out: was.filter(x => !B.has(x.id)).length,
    moved: kept.filter(x => { const o = old.get(x.id); return o.shell !== x.shell || o.cell !== x.cell; }).length,
    refit: kept.filter(x => { const o = old.get(x.id); return o.refits.slice().sort().join() !== x.refits.slice().sort().join(); }).length };
}
const n = (k, one, many) => (k === 1 ? 'one ' + one : (['no', 'one', 'two', 'three', 'four', 'five', 'six'][k] || k) + ' ' + many);
export function changeText(c) {
  if (!c) return '';
  const l = [c.in && 'brought in ' + n(c.in, 'new ship', 'new ships'), !c.in && c.out && 'dropped ' + n(c.out, 'ship', 'ships'), c.moved && 'moved ' + n(c.moved, 'ship', 'ships'), c.refit && 'refitted ' + n(c.refit, 'ship', 'ships')].filter(Boolean);
  return l.length ? 'It has ' + (l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0]) + ' since you beat it.' : 'It has changed nothing since you beat it. It thinks you were lucky.';
}
export const shipNames = f => f.map(x => SHIP[x.id].name);
