// Fleet orders: the player's hand in a fight. Energy left over at launch pays
// for them, and each can be given once a fight. Off unless a run has x.o, and
// then only with a player or the planner giving them. Same rule as sim.js: no
// DOM and no Math.random, so the same orders at the same ticks give the same fight.
import { RULES } from './data.js';

const S = s => Math.round(s * RULES.tickHz);
export const ORDER = { cost: 3, gunsMul: 1.25, braceS: 4, braceCut: 0.6, darkS: 4, wave: 1.04 };
export const ORDERS = {
  guns: { name: 'All guns', text: `Every ship is ready to fire at once. Its next shot cannot miss through dodging and hits ${Math.round((ORDER.gunsMul - 1) * 100)}% harder.` },
  brace: { name: 'Brace', text: `For ${ORDER.braceS} seconds your ships and the colony take ${Math.round((1 - ORDER.braceCut) * 100)}% less damage.` },
  dark: { name: 'Go dark', text: `Every ship cloaks for up to ${ORDER.darkS} seconds. Firing still gives a ship away.` },
};
export const ORDER_LIST = Object.keys(ORDERS);

// energy: what the player did not spend before launch.
export function setup(b, energy) { b.orders = energy == null ? null : { energy, used: [], queue: [], braceUntil: 0 }; }
const crew = b => b.units.filter(u => u.side === 0 && u.alive && !u.fixed);
// Why an order cannot be given now, or null if it can.
export function closed(b, id) {
  const o = b.orders;
  if (!o || !ORDERS[id]) return 'No such order.';
  if (b.over) return 'The fight is over.';
  if (o.used.includes(id)) return ORDERS[id].name + ' is spent for this fight.';
  if (o.energy < ORDER.cost) return 'That needs ' + ORDER.cost + ' Energy, saved from before the launch.';
  if (id === 'dark' && b.sector === 'loud') return 'Nothing can cloak under this sky.';
  if (!crew(b).length) return 'There is no fleet left to order.';
  return null;
}
// Takes effect on the next tick, so it can be given while the fight is paused.
export function give(b, id) {
  const why = closed(b, id);
  if (why) return { ok: false, msg: why };
  b.orders.energy -= ORDER.cost; b.orders.used.push(id); b.orders.queue.push(id);
  return { ok: true, msg: ORDERS[id].name + '.' };
}

// Called by sim.js at the start of a tick.
export function tick(b) {
  if (!b.orders || !b.orders.queue.length) return;
  for (const id of b.orders.queue.splice(0)) {
    if (id === 'guns') for (const u of crew(b)) { u.cooldown = 0; u.volley = true; }
    if (id === 'brace') b.orders.braceUntil = b.tick + S(ORDER.braceS);
    if (id === 'dark') for (const u of crew(b)) { u.cloakLeft = Math.max(u.cloakLeft, S(ORDER.darkS)); u.cloaked = true; u.revealUntil = 0; }
    b.events.push({ type: 'order', id });
  }
}
export const bracing = b => !!b.orders && b.tick < b.orders.braceUntil;
export const taken = (b, e, dmg) => (e.side === 0 && bracing(b) ? Math.round(dmg * ORDER.braceCut) : dmg);

// The planner's own judgement, for watch mode and the balance bots. Call it once a tick.
export function advise(b) {
  if (!b.orders || b.orders.energy < ORDER.cost || b.over) return null;
  const mine = crew(b), foes = b.units.filter(u => u.side === 1 && u.alive), near = foes.filter(u => b.seen[0].has(u.uid) && u.shell !== 2).length;
  const left = mine.reduce((t, u) => t + u.hp, 0) / Math.max(1, b.units.filter(u => u.side === 0 && !u.fixed).reduce((t, u) => t + u.maxHp, 0));
  const can = id => (!ORDER.only || ORDER.only === id) && !closed(b, id); // only: for measuring one at a time
  if (can('guns') && near >= Math.min(2, foes.length) && near) return 'guns';
  if (can('brace') && (left < 0.6 || (b.colonyDamage > 60 && !b.sealed))) return 'brace';
  if (can('dark') && left < 0.4) return 'dark';
  return null;
}
