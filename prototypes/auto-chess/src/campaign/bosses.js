// The bosses of the campaign's moons. Each belongs to one moon and is built on
// that moon's rule, so it is never drawn as a rare boss in a plain run. What it
// does is in rules.js, its entrance in replay/boss-fx.js.
import { HUNTER_PATTERNS } from '../data.js';

export const MOON_BOSSES = {
  lamp: { pattern: 'lamp_boss', escort: ['lamp', 'lamp'], cost: 12,
    title: 'The Lamplighter', eyebrow: 'A light on the ridge',
    warn: 'Something is standing off Long Ear with a light. It moves the beam across the black half slowly, the way you would look for a dropped key.',
    rule: 'Every 7 seconds its lamp sweeps the black half for 3 seconds. A ship of yours caught there cannot dodge. At half hull it puts the lamp out, and the whole moon goes dark: every ship dodges 15% more, and nobody fires faster.',
    act: 'The lamp goes out', fall: 'The light is gone',
    hunterLine: 'Long Ear reports a sunrise on the side that has just had one.',
    end: 'The lamp was still warm. It had been wired to run from our station’s supply, and the meter shows eleven years of use.' },
};
Object.assign(HUNTER_PATTERNS, {
  lamp_boss: { name: 'The Lamplighter', hull: 'titan', roles: ['lance'], note: 'Its lamp sweeps the black half. A ship caught in it cannot dodge.' },
});
