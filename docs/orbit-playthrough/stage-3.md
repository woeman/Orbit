# Stage 3: fairness

Measured with `node tools/fairness.mjs 300` on this branch. A win means the run finished all eight rounds.

## Table

| Plan | Wins | Rate |
|---|---|---|
| Careful planner | 155/300 | 51.7% |
| Beginner plan | 84/300 | 28.0% |
| Doing nothing | 0/300 | 0% |
| Titan fleet | 141/300 | 47.0% |
| Screen line | 190/300 | 63.3% |
| Far-side ambush | 129/300 | 43.0% |
| Harrier dive | 146/300 | 48.7% |
| Heavy hulls | 185/300 | 61.7% |

A bare colony, with the round-1 fleet left where it stands, never fell on round 4. Of 300 idle runs, 117 ended on round 5, 182 on round 6, and 1 on round 7.

On careful wins, the most common hull is the Cruiser at 66.5%. The most common power is Bylaw at 57.4%. The most common refit is Drive bloom at 68.4%. None of those is over 70%.

A Titan fleet wins 47.0%, less often than the careful mixed planner at 51.7%.

## Four fleets

These are the careful planner's cousins, not the careful planner itself. They win close to each other, and not as close as the target.

- **Screen line, 63.3%.** Pickets and Lances. Pickets hold low orbit over the colony. Lances shoot from high orbit. The fleet faces the scanned approach.
- **Heavy hulls, 61.7%.** Destroyers and a Cruiser until round 3, then Cruisers, Battleships and a Titan if the vault shows one. Slow ships, thick hulls, same facing as the screen line.
- **Harrier dive, 48.7%.** One Picket, then Harriers and Lances. Harriers ignore the low screen and dive the hunter's back line.
- **Far-side ambush, 43.0%.** A Picket and a Lance stay able to cover the colony. Shades start on the far side, cloaked, and take the first shots as an ambush.

The ambush fleet is the weak one. Shades win fights and still lose more runs than the screen line.

## Choices

- **Colony chips keep a fraction.** A 1-point floor on every hit meant a long shelling ignored the damage scale. Early rounds, through round 4, use 0.08 of the shot. Later rounds use 0.16. A bare colony then lasts past round 4.
- **Wave size 3, 5, 9, 8, 15, 20, 23, 24.** Round 3 stays at 9 so Shades on the far side still beat Shades in open sky. The last wave is 24 so the careful planner stays near half.
- **Cruiser 230 hull and 1.7 damage, Battleship 380 hull and 2.2 damage.** Fleets that leave Destroyers out needed a heavier middle, or they died on the late waves.
- **The careful planner uses three habits.** One leaves out Destroyers and Titans. One leaves out Corvettes and Cruisers. One leaves out Destroyers and Battleships. That is why no hull is in more than 70% of careful wins.
- **The beginner plan does not fit spare parts.** With spare parts fitted, the beginner finished 30.3% of 300 runs, just over the 30% line. Leaving the parts in the tray puts the same plan at 28.0%.
- **Income stays 6. Titan hull stays 470 and damage 2.15.** A Titan fleet already wins less often than the careful planner.

## Still weak

The four fleets do not win equally. The ambush fleet is about 20 points behind the screen line. Beginner wins still lean on Destroyers and Cruisers, and on Bylaw. The 70% rule is met on careful wins, which is the planner the band is written around.
