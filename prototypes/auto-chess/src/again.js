// The ship that comes back. One hunter ship the armada destroys early in a run
// is rebuilt and sent again every round after it, a little stronger each time
// it falls, and hardened against whichever ship hurt it most last time. It is paid
// for out of the wave, so waves are no bigger, and it sits out a round after a
// wave gets through, so it follows a player who is winning. Off unless a
// run has x.r. Same rule as sim.js: no DOM and no Math.random.
import { HUNTER_PATTERNS, STRIPE, patternPoints, lastRound } from './data.js';

export const AGAIN = { name: 'Recurring Charge', from: 3, half: 0.5, rank: 1.5, pays: 2, want: 1.2 };
const NEVER = ['listener', 'brood', 'splinter', 'bell'];
export const againOn = s => !!(s.x && s.x.r) && !s.camp && !s.duel;
const wasA = a => HUNTER_PATTERNS[a.pattern].name;

// ---------- the wave ----------
export const due = s => (againOn(s) && s.again && s.lastWon ? s.again : null);
export const cost = a => patternPoints(a.pattern);
// Turns one ship of its pattern in the new wave into the one that came back.
export function dress(ship, a) {
  ship.name = AGAIN.name; ship.rank = (a.falls - 1) * AGAIN.rank;
  ship.again = { ids: a.scars.slice(-1).map(x => x.id), want: a.scars.length ? a.scars.at(-1).id : null };
}

// ---------- the fight ----------
export const taken = (u, e, dmg) => (e.again && u.id && e.again.ids.includes(u.id) ? Math.round(dmg * AGAIN.half) : dmg);
export function hurt(e, u, real) {
  if (!u.id || u.side !== 0 || u.fixed) return;
  e.hurtBy = e.hurtBy || {}; e.hurtBy[u.id] = (e.hurtBy[u.id] || 0) + real;
}
// It would rather shoot the ship that taught it something.
export const pull = (u, e) => (u.again && u.again.want && e.id === u.again.want ? AGAIN.want : 0);

// ---------- after the fight ----------
export function settle(s, b) {
  if (!againOn(s) || s.round < AGAIN.from) return null;
  const last = s.round === lastRound(s), a = s.again;
  if (!a) {
    if (last) return null;
    const fell = b.units.filter(u => u.side === 1 && !u.alive && !u.dormant && u.pattern && HUNTER_PATTERNS[u.pattern] && !NEVER.includes(u.pattern) && u.hatchOf == null && u.guestOf == null)
      .sort((x, y) => patternPoints(y.pattern) - patternPoints(x.pattern) || y.dealt - x.dealt || x.uid - y.uid)[0];
    if (!fell) return null;
    s.again = { pattern: fell.pattern, since: s.round, falls: 0, scars: [] };
    return { what: 'new', ...learn(s, s.again, fell) };
  }
  const u = b.units.find(x => x.again);
  if (!u) return null;
  if (u.alive) return { what: 'away', last };
  s.flux += AGAIN.pays;
  return { what: 'down', last, pays: AGAIN.pays, ...learn(s, a, u) };
}
function learn(s, a, u) {
  a.falls++;
  const id = Object.entries(u.hurtBy || {}).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0]?.[0];
  const f = id && s.fleet.find(x => x.id === id);
  if (!f) return { by: null };
  const knew = a.scars.at(-1)?.id === id;
  a.scars.push({ id, name: f.name });
  return { by: f.name, knew };
}

// ---------- the words ----------
const more = a => Math.round((a.falls - 1) * AGAIN.rank * STRIPE * 100);
const foe = a => (a.scars.length ? a.scars.at(-1).name : null);
export function about(a) {
  return `A ${wasA(a)} you destroyed in round ${a.since}, rebuilt and sent again.` + (more(a) ? ` It has ${more(a)}% more hull and damage than a new one.` : '')
    + (foe(a) ? ` It takes half damage from ${foe(a)}, the ship that hurt it most last time, and would rather shoot that ship than any other.` : '')
    + ` Destroying it pays ${AGAIN.pays} Flux. It keeps returning until the last wave, but sits out the round after a wave gets through.`;
}
export const line = a => `${AGAIN.name} is in this wave.` + (foe(a) ? ` It takes half damage from ${foe(a)} and is looking for it.` : ' You have destroyed it before.');
export function report(e, a) {
  const r = e.again, next = e.result === 'win' ? 'in the next wave' : 'back in the sky once you stop a wave';
  if (!r) return '';
  if (r.what === 'new') return `One wreck was gone before salvage reached it. The hunter is rebuilding that ${wasA(a)}, and it will be ${next}. The armada has filed it as ${AGAIN.name}.` + (r.by ? ` ${r.by} hurt it most, so it will take half damage from ${r.by}.` : '');
  if (r.what === 'away') return `${AGAIN.name} was not destroyed.` + (r.last ? '' : ` It will be ${next}.`);
  const paid = `${AGAIN.name} was destroyed, and the wreck paid ${r.pays} Flux.`;
  if (r.last) return paid + ' There will be no further charges.';
  return paid + (r.by ? (r.knew ? ` ${r.by} hurt it most again, even at half damage.` : ` ${r.by} hurt it most, so next time it takes half damage from ${r.by} instead.`) : '') + ` It will be ${next}, and stronger.`;
}
