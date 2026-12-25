# Battle openings

Asked for by Will, 25 December 2026: a big picture of the galaxy, a zoom to where
the battle is, scouts, a reason to be defending, and epic teleports. Built by four
helpers at once and joined on `claude/battle-intros`. Not merged.

## What plays

| When | What | Seconds |
|---|---|---|
| First run on a phone | Galaxy, sun, Saturn, the moon in play, then scouts find the colony | 19 |
| Every later run | Galaxy, sun, Saturn, the moon in play | 6 |
| Round 1 | Fleet folds away, scouts search, the gate opens, fleet jumps back in | 5.2 |
| Other fights | The same, quicker | 3.7 |
| Boss fights, duels | Only the jump in, around their own entrances | about 2 to 3 |
| 4x speed | Nothing | 0 |

A tap skips any of it; so does Skip in a fight. The clock of a fight starts after
its opening, and the opening never touches the rules or the battle's result.
Settings has "Opening shots". It starts off for people who ask for reduced motion.

## Where it is

`src/intro/`: `film.js` (order, timing, skipping, `ON` switch), `galaxy.js`,
`scouts.js`, `jump.js`, `sound.js`, `text.js` (every word shown), `intro.css`.
All shaders are built while the game loads, not in the middle of a shot.

Colours carry meaning: your jumps are amber, ivory and teal; the hunter is
crimson; the gate is violet. Bigger ships tear a bigger hole and sound deeper.

## Checking it

- `node tools/film.mjs <page> <folder> full 1,6,9,14,18` makes stills of any moment.
- `node tools/intro-sounds.mjs` measures every sound.
- A sound value that follows a curve must end well before the next one is booked:
  a live phone clock starts the curve late, and the browser then refuses the
  overlap. Offline checks do not show this. Test with a real tap.

## Calls for Will

- The captions in `text.js`, and all the lengths above.
- A soft dark patch in one arm of the galaxy, where the stars are out.
- In a fight your fleet goes dark first, then jumps back when the hunter commits.

## Not checked

By ear, and on a real phone.
