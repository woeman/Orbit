// Rare bosses. About one run in three, something other than the Grave Bell
// leads the last wave. Its rule is shown in full before the fight, so it is a
// new problem to solve and never a trick. battle.js holds what each one does.
import { HUNTER_PATTERNS, HULLS } from '../data.js';
import { rng, hashStr } from '../sim.js';

export const RARE_CHANCE = 0.34;
export const BOSSES = {
  choir: { pattern: 'choir', escort: ['voice', 'voice', 'voice'], cost: 17,
    title: 'The Choir', eyebrow: 'Four contacts, one signal',
    warn: 'Four contacts are holding one note between them. When a buoy drifts out of range, the note does not get any quieter.',
    rule: 'Three Voices sing with the Choir. Each one alive stops a quarter of the damage it takes. Break the Voices first.',
    hunterLine: 'Four contacts, one note. The largest is the quietest.',
    end: 'The note stopped when the last hull broke. My recording of it is eleven seconds longer than the battle.' },
  door: { pattern: 'door', escort: [], cost: 13,
    title: 'The Slow Door', eyebrow: 'A contact with nothing behind it',
    warn: 'The largest contact has no far side. Buoys on the other side of it report open space, and a faint light around the edges.',
    rule: 'It has no guns and a very thick hull. Every 5 seconds it opens and lets another Splinter through. Close it quickly.',
    hunterLine: 'A frame with nothing in it. Something is using it.',
    end: 'It folded shut instead of breaking. The buoy closest to it now reports from a place I cannot match to any chart.' },
  returned: { pattern: 'returned', escort: [], cost: 9,
    title: 'The Returned', eyebrow: 'One of your callsigns',
    warn: 'The largest contact is answering to the callsign {ship}. {ship} is in its berth. I have checked twice.',
    rule: 'It carries the roles and refits of {ship}, your hardest hitter, on a Titan’s hull. {ship} does half damage to it, so bring something else.',
    hunterLine: '{ship} is reporting in from the wrong side of the wave.',
    end: 'The wreck carried a hull number from our own yard. The yard has not cut that number yet.' },
  quiet: { pattern: 'quiet', escort: [], cost: 9,
    title: 'The Long Quiet', eyebrow: 'A gap in the sky',
    warn: 'I cannot show you the largest contact. I can show you where the stars are missing.',
    rule: 'It arrives cloaked. Every 7 seconds the nearest of your ships it can see goes silent and cannot fire for 4 seconds. Sensor masts and spires find it.',
    hunterLine: 'Every buoy on that side is working. None of them is saying anything.',
    end: 'Sound came back to every channel at once. Each ship asked how long it had been, and each gave a different number.' },
};
Object.assign(HUNTER_PATTERNS, {
  choir:    { name: 'The Choir', hull: 'titan', roles: ['lance'], note: 'Each Voice alive stops a quarter of the damage it takes.' },
  voice:    { name: 'Voice', hull: 'cruiser', roles: ['picket'], note: 'Shields the Choir while it lives. Kill it first.' },
  door:     { name: 'The Slow Door', hull: 'titan', roles: ['picket'], note: 'No guns. Lets another Splinter through every 5 seconds.' },
  returned: { name: 'The Returned', hull: 'titan', roles: ['lance'], note: 'Wears one of your ships. That ship does half damage to it.' },
  quiet:    { name: 'The Long Quiet', hull: 'titan', roles: ['shade'], note: 'Cloaked. Silences the nearest of your ships it can see.' },
});

// Your hardest hitter so far, if it is still in the fleet.
export function hardestHitter(s) {
  const dealt = new Map();
  for (const h of s.history) for (const f of h.fleet || []) dealt.set(f.uid, (dealt.get(f.uid) || 0) + f.dealt);
  return s.fleet.filter(f => dealt.get(f.uid) > 0).sort((a, b) => dealt.get(b.uid) - dealt.get(a.uid) || a.uid - b.uid)[0] || null;
}
// Which rare boss this run ends on, or null for the Grave Bell.
export function rareFor(s) {
  if (!s.x || !s.x.b) return null;
  if (BOSSES[s.x.boss]) return s.x.boss; // forced, for tests and links
  const r = rng(hashStr(s.seed + ':rare'));
  if (r() >= RARE_CHANCE) return null;
  const ids = Object.keys(BOSSES), id = ids[Math.floor(r() * ids.length)];
  return id === 'returned' && !hardestHitter(s) ? 'choir' : id;
}
// Fills in what the wave needs. Runs when the last wave is built.
export function dressBoss(s, id, ship) {
  if (id !== 'returned') return null;
  const f = hardestHitter(s);
  if (!f) return null;
  Object.assign(ship, { name: f.name + ', again', roles: f.roles.slice(), refits: f.refits.slice(0, HULLS.titan.slots), copyOf: f.uid });
  return f.name;
}
// The words for a boss, with the copied ship's name in place.
export function bossText(id, ship) {
  const fill = t => t.replaceAll('{ship}', ship || 'one of your ships'), b = BOSSES[id];
  return { title: b.title, eyebrow: b.eyebrow, warn: fill(b.warn), rule: fill(b.rule), hunterLine: fill(b.hunterLine), end: fill(b.end) };
}
// The last screen's observation, only when the boss was destroyed.
export const bossEnding = (s, e) => (e && e.boss && e.boss.down ? bossText(e.boss.id, s.wave.copied).end : '');
