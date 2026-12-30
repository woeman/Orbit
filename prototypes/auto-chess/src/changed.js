// What comes back. The first time a ship is destroyed, something in the wreck
// has mended it, and mended it differently. The player keeps the change, which
// brings the ship back whole, or scrubs it. Off unless a run has x.r. Same rule
// as sim.js: no DOM and no Math.random.
import { rng, hashStr } from './sim.js';
import { HULLS } from './data.js';

export const MOST = 3; // changed ships in one run
export const N = { hollow: [1.4, 0.7], reply: [1.25, 1.25, 2], root: 1.4, awake: 1.2, twice: [3, 0.5], hunger: [0.4, 0.08] };
export const WAVE = 1.03; // a fleet that can come back meets a slightly bigger wave
const up = x => '+' + Math.round((x - 1) * 100) + '%', part = x => Math.round(x * 100) + '%';
// good and bad are shown side by side, so each is one plain line.
export const CHANGES = {
  hollow: { name: 'Hollow', good: `${up(N.hollow[0])} damage`, bad: `${part(1 - N.hollow[1])} less hull`,
    text: 'It weighs less than the parts list says it should. The guns have not noticed.' },
  awake: { name: 'Unblinking', good: `${up(N.awake)} damage, and its shots cannot be dodged`, bad: 'Every hunter ship that can reach it shoots at it first',
    text: 'Every sensor on it is open, and none will take the order to close. They can be seen from a long way off.' },
  root: { name: 'Rooted', good: `Fires ${up(N.root).slice(1)} faster`, bad: 'It can never be moved again, so the hunter may get the range of its cell',
    text: 'It has chosen a place to stand. It was not asked to choose one.' },
  twice: { name: 'Unfinished', good: `Destroyed once in a fight, it gets up again with ${part(N.twice[1])} hull`, bad: `+${N.twice[0]} Exposure each time it does`,
    text: 'Its log ends when it was destroyed. Then there are eleven more minutes of log.' },
  hunger: { name: 'Hungry', good: `Mends itself by ${part(N.hunger[0])} of the damage it does`, bad: `All your other ships start each fight ${part(N.hunger[1])} short of hull`,
    text: 'The plating has grown back. The ships docked near it are missing some.' },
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
// Both sides of a change must matter to the ship it lands on, or it is not offered:
// no thin hull for a shield, no roots for a ship that has to get close.
const WANDERS = ['float', 'notice', 'silent', 'contingency', 'moving'];
function fits(f, k) {
  const tank = f.roles[0] === 'picket';
  if (k === 'awake' || k === 'hollow') return !tank && (k === 'awake' || f.hull !== 'corvette');
  if (k === 'root') return f.roles[0] === 'lance' && !!f.placed && !WANDERS.includes(f.power);
  if (k === 'twice') return f.power !== 'grace';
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
  s.back = { uid: f.uid, options, body: s.backTold = ((s.backTold ?? Math.floor(r() * BODY.length)) + 1) % BODY.length };
}
// The choice that waits before the round, or null.
export function waiting(s) {
  if (s.phase !== 'prep' || !s.back) return null;
  const f = s.fleet.find(x => x.uid === s.back.uid);
  if (!f || f.change) return null;
  return { ship: f, title: f.name + ' came back', body: BODY[s.back.body].replaceAll('{ship}', f.name), options: s.back.options.map(k => ({ id: k, ...CHANGES[k] })),
    scrub: 'It goes back to how it was' };
}
export function choose(s, id) {
  const w = waiting(s);
  if (!w || (id !== 'scrub' && !s.back.options.includes(id))) return { ok: false, msg: 'You cannot do that now.' };
  w.ship.askedChange = true; s.back = null;
  if (id === 'scrub') return { ok: true, msg: w.ship.name + ' is as it was.' };
  w.ship.change = id;
  if (id === 'root') w.ship.root = { ...w.ship.placed };
  return { ok: true, msg: `${w.ship.name}: ${CHANGES[id].name}.` };
}
// What each changed ship did in a fight: { name, id, n }, n being damage added,
// hull mended, or Exposure.
export function report(b) {
  const extra = { hollow: 1 - 1 / N.hollow[0], reply: N.reply[2], root: 1 - 1 / N.root, awake: 1 - 1 / N.awake };
  return b.units.filter(u => u.side === 0 && u.change).map(u => ({ name: u.name, id: u.change,
    n: u.change === 'reply' ? N.reply[2] : u.change === 'twice' ? (u.risen ? N.twice[0] : 0) : u.change === 'hunger' ? Math.round(u.fedBy || 0) : Math.round(u.dealt * extra[u.change]) }));
}
export const exposure = list => list.filter(x => x.id === 'reply' || x.id === 'twice').reduce((t, x) => t + x.n, 0);
export const says = x => ({ hollow: `did ${x.n} more damage`, root: `did about ${x.n} more damage`, awake: `did ${x.n} more damage, and drew their fire`,
  hunger: `mended ${x.n} of its own hull`, reply: `answered: +${x.n} Exposure`, twice: x.n ? `got up again: +${x.n} Exposure` : 'did not need to get up' }[x.id]);
// A rooted ship only ever stands where it rooted.
export const rootOf = f => (f.change === 'root' && f.root) || null;

// ---------- in a fight ----------
export function stats(k, st) {
  if (!k) return st;
  if (k === 'hollow') return { ...st, dmg: +(st.dmg * N.hollow[0]).toFixed(1), hp: Math.round(st.hp * N.hollow[1]) };
  if (k === 'reply') return { ...st, dmg: +(st.dmg * N.reply[0]).toFixed(1), hp: Math.round(st.hp * N.reply[1]) };
  if (k === 'root') return { ...st, everyS: +(st.everyS / N.root).toFixed(2) };
  if (k === 'awake') return { ...st, dmg: +(st.dmg * N.awake).toFixed(1) };
  return st;
}
export function setup(b) {
  for (const u of b.units) if (u.change === 'hunger' && u.alive)
    for (const o of b.units) if (o !== u && o.alive && !o.fixed && o.side === u.side) o.hp = Math.max(1, Math.round(o.hp - o.maxHp * N.hunger[1]));
}
export function fed(b, u, real) {
  if (u.change !== 'hunger' || !u.alive) return;
  const was = u.hp, before = Math.floor((u.fedBy || 0) / 50);
  u.hp = Math.min(u.maxHp, u.hp + real * N.hunger[0]); u.fedBy = (u.fedBy || 0) + u.hp - was;
  if (Math.floor(u.fedBy / 50) > before) b.events.push({ type: 'strange', kind: 'fed', uid: u.uid, n: Math.round(u.fedBy) });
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
  const want = { hollow: 4, root: 3, reply: s.exposure < 45 ? 5 : 0, twice: 3.5, hunger: 2.5, awake: 2 };
  const best = w.options.map(o => o.id).sort((a, b) => want[b] - want[a])[0];
  return want[best] ? best : 'scrub';
}
