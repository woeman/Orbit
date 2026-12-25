// Building a fleet for a duel. It wears the same shape as a round of a run, so the
// board, the cards and the ship panels all work on it. game.js asks here whenever
// s.duel is set.
import { VAULT, RULES, HULLS, REFITS, REFIT_ORDER } from '../data.js';
import { SIGNATURES } from '../ships.js';
import { BUDGET, SHIPS, ENEMY, HOME, isOurs, fleetCost, fault, duel } from './duel.js';

// foe: { id or null, name, theirs: fleet, seen: fleet or null }
export function newDraft(fleet, foe, seed) {
  const s = { seed: seed >>> 0, round: RULES.rounds, phase: 'prep', level: 'standard', duel: { ...foe }, flux: BUDGET, exposure: 0, lastWon: false,
    vault: VAULT.map(v => ({ ...structuredClone(v), refits: [] })), fleet: [], parts: [], nextUid: 1, scanned: true, memory: [], history: [], salvage: null, over: null,
    derelictsLeft: [], colony: { hp: 600, known: false }, defences: [], roundStart: {}, log: [], plans: {}, planLog: [], offers: VAULT.map(v => v.id), held: null, offerRoll: 0,
    wave: { ships: [], lines: [], ranged: [], approach: 0, dir: ENEMY, plan: 'mass' } };
  load(s, fleet && !fault(fleet) ? fleet : []);
  return s;
}
export function load(s, fleet) {
  for (const f of s.fleet.slice()) giveBack(s, f);
  for (const x of fleet) {
    const v = s.vault.find(o => o.id === x.id);
    s.vault = s.vault.filter(o => o !== v); s.offers = s.offers.filter(id => id !== x.id);
    s.fleet.push({ ...v, uid: s.nextUid++, refits: x.refits.slice(), damaged: false, placed: { shell: x.shell, cell: x.cell }, fresh: true, survived: 0, deployRounds: 0, lastCell: null });
  }
  s.flux = BUDGET - fleetCost(fleet);
}
// The fleet as it stands, ready for a duel, a save or a code. Ships in reserve are left out.
export const fleetOf = s => s.fleet.filter(f => f.placed).map(f => ({ id: f.id, refits: f.refits.slice(), shell: f.placed.shell, cell: f.placed.cell }));
export const room = s => s.fleet.length < SHIPS;
export const barred = cell => (isOurs(cell) ? null : 'That is their half of the moon.');
// Everything goes back for what it cost, so trying things out is free.
export function giveBack(s, f) {
  s.fleet = s.fleet.filter(x => x !== f);
  s.flux += HULLS[f.hull].cost + f.refits.reduce((t, k) => t + REFITS[k].cost, 0);
  s.vault.push({ ...structuredClone(VAULT.find(v => v.id === f.id)), refits: [] });
  s.vault.sort((a, b) => VAULT.findIndex(v => v.id === a.id) - VAULT.findIndex(v => v.id === b.id));
  s.offers = s.vault.map(v => v.id);
}
export function strip(s, uid, k) {
  const f = s.fleet.find(x => x.uid === uid);
  if (s.phase !== 'prep' || !f || !f.refits.includes(k)) return { ok: false, msg: 'Not fitted.' };
  f.refits = f.refits.filter(x => x !== k); s.flux += REFITS[k].cost;
  return { ok: true, msg: REFITS[k].name + ' taken off.' };
}
// Spend what is left on refits, the matched one first.
export function fitOut(s) {
  let n = 0;
  for (const own of [true, false]) for (const f of s.fleet.slice().sort((a, b) => HULLS[b.hull].points - HULLS[a.hull].points)) for (const k of own ? [SIGNATURES[f.power].match] : ['plate', 'coil', 'mend', ...REFIT_ORDER]) {
    if (f.refits.length < HULLS[f.hull].slots && !f.refits.includes(k) && REFITS[k].cost <= s.flux) { f.refits.push(k); s.flux -= REFITS[k].cost; n++; }
  }
  return n;
}
export function start(s) {
  const ours = s.fleet.filter(f => f.placed);
  if (s.phase !== 'prep') return { ok: false, msg: 'Not now.' };
  if (!ours.length) return { ok: false, msg: 'Place at least one ship.' };
  s.phase = 'fight';
  return { ok: true, battle: duel(ours.map(f => ({ uid: f.uid, id: f.id, refits: f.refits, shell: f.placed.shell, cell: f.placed.cell })), s.duel.theirs, s.seed) };
}
export { ENEMY, HOME, BUDGET, SHIPS };
