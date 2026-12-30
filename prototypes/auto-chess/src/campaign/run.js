// A run on a campaign moon: which site comes next, what each one does, and how
// the moon ends. game.js calls in here. Pure logic. A plain run has no s.camp,
// and nothing here touches one.
import { REFITS, COLONY, STRIPE, STRIPES_MAX } from '../data.js';
import { BEARINGS } from '../geo.js';
import { MOONS } from './moons.js';
import { isSoot } from './rules.js';

export const moonOf = s => (s.camp ? MOONS[s.moon].play : null);
export const siteOf = (s, id = s.camp && s.camp.site) => (s.camp ? { id, ...moonOf(s).sites[id] } : null);
export const colonyName = s => (s.camp ? moonOf(s).colony : 'The colony');
export { STRIPE, STRIPES_MAX };
export const FALL_EXPOSURE = 30, LAST_LOSS = 20;

// The rule changes a moon starts with: its own, and everything the war has added.
export const startMods = x => [{ early: MOONS[x.moon].play.early }, ...((x.war && x.war.mods) || [])];

// Sets up a moon at the start of a run. x: { moon, war: { mods, fleet, out, exposure } }
// fleet: ships carried from the last moon. out: vault ids that are gone or on guard elsewhere.
export function open(s, x) {
  const m = MOONS[x.moon].play, w = x.war || {};
  s.moon = x.moon;
  s.camp = { rounds: m.rounds, site: m.start, path: [m.start], gone: [], rests: 0 };
  s.exposure += w.exposure || 0;
  const away = new Set([...(w.out || []), ...(w.fleet || []).map(f => f.id)]);
  s.vault = s.vault.filter(v => !away.has(v.id));
  s.derelictsLeft = s.derelictsLeft.filter(id => !away.has(id));
  for (const f of w.fleet || []) s.fleet.push({ ...JSON.parse(JSON.stringify(f)), uid: s.nextUid++, damaged: false, placed: null, arrived: 1, fresh: true, survived: 0, deployRounds: 0, lastCell: null });
  setField(s, 1);
}
// Hazards are keyed by round and read as each round opens (src/field/).
function setField(s, round) {
  const f = siteOf(s).field;
  if (f) s.x.fields = { ...s.x.fields, [round]: f };
}

export const waveSize = s => { const m = moonOf(s), site = siteOf(s); return m.waves[s.round - 1] * (site.wave || 1) + (site.last ? m.late * s.camp.rests : 0); };
export const fleetCap = s => moonOf(s).caps[s.round - 1];
// Bearings this site's wave can come from, or null for any.
export function bearings(s) {
  const face = s.camp && siteOf(s).face;
  if (!face || face === 'any') return null;
  return BEARINGS.map((b, i) => i).filter(i => BEARINGS[i].dir[1] === 0 && isSoot(BEARINGS[i].dir) === (face === 'soot'));
}

// ---------- the map ----------
export const nextSites = s => (s.camp && s.phase === 'route' ? siteOf(s).next.map(id => siteOf(s, id)) : []);
export function enter(s, id) {
  if (!nextSites(s).some(x => x.id === id)) return false;
  s.camp.site = id; s.camp.path.push(id);
  setField(s, s.round + 1);
  return true;
}
// A quiet round. Called after the round has begun.
export function rest(s) {
  s.camp.rests++;
  s.fleet.forEach(f => { if (f.power !== 'freight') f.damaged = false; });
  s.colony.hp = Math.min(COLONY.hp, s.colony.hp + 150);
}
export const restText = s => ['Repairs every ship', s.colony.hp < COLONY.hp ? '+' + Math.min(150, COLONY.hp - s.colony.hp) + ' colony hull' : 'The colony is already whole', 'The last wave grows by a ship'];

export function prizeText(site) {
  const p = site.prize || {};
  return p.flux ? '+' + p.flux + ' Flux' : p.part ? 'Spare part: ' + REFITS[p.part].name : p.derelict ? 'A salvaged derelict' : p.cruiser ? 'A free Cruiser'
    : p.energy ? '+1 Energy every round on this moon' : p.mend ? '+' + p.mend + ' colony hull' : p.stripe ? 'A stripe for your best ship: +8% hull and damage for the whole war' : '';
}
// Pays for a wave stopped. give: { derelict, cruiser } from game.js, which owns the vault.
export function settle(s, won, entry, give) {
  const site = siteOf(s), p = site.prize || {}, out = { id: site.id, prize: prizeText(site) || null, paid: won };
  if (!won || !out.prize) return out;
  if (p.flux) s.flux += p.flux;
  if (p.part) s.parts.push(p.part);
  if (p.energy) s.mods = { ...s.mods, energy: ((s.mods || {}).energy || 0) + p.energy };
  if (p.mend) s.colony.hp = Math.min(COLONY.hp, s.colony.hp + p.mend);
  if (p.derelict || p.cruiser) { const name = give[p.derelict ? 'derelict' : 'cruiser'](); if (name) out.got = name; else { s.flux += 4; out.got = '4 Flux, because there was no room for the ship'; } }
  if (p.stripe) {
    const best = entry.fleet.map(x => s.fleet.find(f => f.uid === x.uid)).find(f => f && (f.rank || 0) < STRIPES_MAX);
    if (best) { best.rank = (best.rank || 0) + 1; out.got = best.name; }
  }
  return out;
}

// ---------- ships lost for good ----------
// A ship destroyed while it was already damaged does not come back, on this moon or any other.
export const atRisk = (s, f) => !!s.camp && f.damaged && !!f.placed;
export function loseForGood(s, f) {
  s.fleet = s.fleet.filter(x => x !== f);
  s.camp.gone.push({ uid: f.uid, id: f.id, name: f.name, hull: f.hull, site: s.camp.site, round: s.round });
}

// ---------- how the moon ends ----------
export function outcome(s) {
  if (!s.over) return null;
  if (s.exposure >= 100) return 'found';
  if (s.over.fell) return 'fell';
  const last = s.history[s.history.length - 1];
  // Stop the last wave, and keep half the hull. Both: held. One: scarred. Neither: it falls.
  return ['fell', 'scarred', 'held'][(last.result === 'win') + (s.colony.hp >= COLONY.hp / 2)];
}
