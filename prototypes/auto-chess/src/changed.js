// What comes back. The first time a ship is destroyed, something in the wreck
// has mended it, and mended it differently. The player keeps the change, which
// brings the ship back whole, or scrubs it. Off unless a run has x.r. Same rule
// as sim.js: no DOM and no Math.random.
import { rng, hashStr } from './sim.js';
import { HULLS } from './data.js';

export const MOST = 3; // changed ships in one run
export const N = { hollow: [1.35, 0.7], reply: [1.25, 1.25, 2], root: 1.3, twice: [0.75, 0.4], hunger: [0.3, 0.2] };
export const WAVE = 1.03; // a fleet that can come back meets a slightly bigger wave
const up = x => '+' + Math.round((x - 1) * 100) + '%', down = x => Math.round((1 - x) * 100) + '%', part = x => Math.round(x * 100) + '%';
// good and bad are shown side by side, so each is one plain line.
export const CHANGES = {
  hollow: { name: 'Hollow', good: `${up(N.hollow[0])} damage`, bad: `${down(N.hollow[1])} less hull`,
    text: 'It weighs less than the parts list says it should. The guns have not noticed.' },
  awake: { name: 'Unblinking', good: 'Its shots cannot be dodged', bad: 'It cannot cloak or ambush, and the hunter sees it through anything',
    text: 'Every sensor on it is open. None of them will take the order to close.' },
  root: { name: 'Rooted', good: `Fires ${up(N.root).slice(1)} faster`, bad: 'It never leaves its cell during a fight',
    text: 'It has chosen a place to stand. It was not asked to choose one.' },
  twice: { name: 'Twice', good: `Destroyed once in a fight, it gets up again with ${part(N.twice[1])} hull`, bad: `${down(N.twice[0])} less damage`,
    text: 'Its log ends when it was destroyed. Then there are eleven more minutes of log.' },
  hunger: { name: 'Hungry', good: `Mends itself by ${part(N.hunger[0])} of the damage it does`, bad: `Your ships beside it start each fight ${part(N.hunger[1])} short of hull`,
    text: 'The plating has grown back. The ships docked next to it are missing some.' },
  reply: { name: 'Answering', good: `${up(N.reply[0])} hull and damage`, bad: `+${N.reply[2]} Exposure after every fight it is in`,
    text: 'Something calls it, far out past Saturn, once an hour. It has started to answer.' },
};
export const CHANGE_LIST = Object.keys(CHANGES);
const BODY = [
  'The wreck of {ship} docked itself. You had not sent anything to fetch it.',
  'You counted the pieces of {ship} twice. This morning {ship} was in its berth, and the pieces were still out there.',
  '{ship} is home, and warm to the touch. It was cold when you found it.',
  'Four drones went out to tow {ship}. It passed them on the way in.',
];
// A change that a ship's own power would undo, or that costs it nothing, is not offered.
const HIDES = ['lost', 'ledger', 'ash', 'hush', 'audit', 'sunk'], WANDERS = ['float', 'notice', 'silent', 'contingency'];
function fits(f, k) {
  if (k === 'awake') return !HIDES.includes(f.power);
  if (k === 'root') return !WANDERS.includes(f.power) && !f.roles.includes('harrier');
  if (k === 'twice') return f.power !== 'grace';
  if (k === 'hollow') return f.hull !== 'corvette';
  return true;
}

export const on = s => !!(s.x && s.x.r) && !s.camp && !s.duel;
// After a fight: the biggest ship lost for the first time is the one that comes back wrong.
export function settle(s, lost) {
  if (!on(s) || s.fleet.filter(f => f.change).length >= MOST) return;
  const f = lost.filter(x => x.power !== 'freight' && !x.change && !x.askedChange).sort((a, b) => HULLS[b.hull].points - HULLS[a.hull].points || a.uid - b.uid)[0];
  if (!f) return;
  const r = rng(hashStr(s.seed + ':' + s.round + ':back:' + f.uid)), bag = CHANGE_LIST.filter(k => fits(f, k));
  const taken = new Set(s.fleet.map(x => x.change)), fresh = bag.filter(k => !taken.has(k)), from = fresh.length > 1 ? fresh : bag;
  const options = [];
  while (options.length < 2) options.push(from.splice(Math.floor(r() * from.length), 1)[0]);
  s.back = { uid: f.uid, options, body: Math.floor(r() * BODY.length) };
}
// The choice that waits before the round, or null.
export function waiting(s) {
  if (s.phase !== 'prep' || !s.back) return null;
  const f = s.fleet.find(x => x.uid === s.back.uid);
  if (!f) return null;
  return { ship: f, title: f.name + ' came back', body: BODY[s.back.body].replaceAll('{ship}', f.name), options: s.back.options.map(k => ({ id: k, ...CHANGES[k] })),
    scrub: 'Nothing changes' + (f.damaged ? ', and it still needs repair' : '') };
}
export function choose(s, id) {
  const w = waiting(s);
  if (!w || (id !== 'scrub' && !s.back.options.includes(id))) return { ok: false, msg: 'You cannot do that now.' };
  w.ship.askedChange = true; s.back = null;
  if (id === 'scrub') return { ok: true, msg: w.ship.name + ' is as it was.' };
  w.ship.change = id; w.ship.damaged = false;
  return { ok: true, msg: `${w.ship.name} is ${CHANGES[id].name}, and whole.` };
}
export const exposure = s => s.fleet.filter(f => f.placed && f.change === 'reply').length * N.reply[2];

// ---------- in a fight ----------
export function stats(k, st) {
  if (!k) return st;
  if (k === 'hollow') return { ...st, dmg: +(st.dmg * N.hollow[0]).toFixed(1), hp: Math.round(st.hp * N.hollow[1]) };
  if (k === 'reply') return { ...st, dmg: +(st.dmg * N.reply[0]).toFixed(1), hp: Math.round(st.hp * N.reply[1]) };
  if (k === 'root') return { ...st, everyS: +(st.everyS / N.root).toFixed(2) };
  if (k === 'twice') return { ...st, dmg: +(st.dmg * N.twice[0]).toFixed(1) };
  if (k === 'awake') return { ...st, cloakS: 0, ambush: 0 };
  return st;
}
// beside(a, b): whether two ships start next to each other.
export function setup(b, beside) {
  for (const u of b.units) if (u.change === 'hunger' && u.alive)
    for (const o of b.units) if (o !== u && o.alive && !o.fixed && o.side === u.side && beside(u, o)) o.hp = Math.max(1, Math.round(o.hp - o.maxHp * N.hunger[1]));
}
export function fed(b, u, real) {
  if (u.change === 'hunger' && u.alive) u.hp = Math.min(u.maxHp, u.hp + real * N.hunger[0]);
}
// Twice: true if the ship gets up again.
export function rises(b, e) {
  if (e.change !== 'twice' || e.risen) return false;
  e.risen = true; e.hp = Math.max(1, Math.round(e.maxHp * N.twice[1]));
  b.events.push({ type: 'strange', kind: 'echo', uid: e.uid });
  return true;
}
// The planner's pick: the change that suits the ship, or none.
export function advise(s) {
  const w = waiting(s); if (!w) return null;
  const want = { hollow: 4, root: 3, reply: s.exposure < 45 ? 5 : 0, twice: 3.5, hunger: 2.5, awake: w.ship.roles.includes('shade') ? 0 : 2 };
  const best = w.options.map(o => o.id).sort((a, b) => want[b] - want[a])[0];
  return want[best] ? best : 'scrub';
}
