# Stage 3: fairness

Measured with `node tools/fairness.mjs 300` on this branch. A win means the run finished all eight rounds.

## Table

| Plan | Wins | Rate |
|---|---|---|
| Careful planner | 179/300 | 59.7% |
| Beginner plan | 80/300 | 26.7% |
| Doing nothing | 0/300 | 0% |
| Titan fleet | 152/300 | 50.7% |
| Screen line | 196/300 | 65.3% |
| Far-side ambush | 153/300 | 51.0% |
| Harrier dive | 196/300 | 65.3% |
| Heavy hulls | 187/300 | 62.3% |

A bare colony, with the round-1 fleet left where it stands, never fell on round 4. Of 300 idle runs, 91 ended on round 5, 208 on round 6, and 1 on round 7.

The 70% rule is measured on wins. A hull, power, or refit counts once for a win if any surviving ship has it.

On careful wins, the most common hulls are the Corvette and the Cruiser, each in 119 of 179 wins, 66.5%. The Battleship is in 65.9%. The most common power is Bylaw at 54.7%. The most common refit is Drive bloom at 65.4%. None of those is over 70%.

On beginner wins, the most common hull is the Cruiser at 56 of 80 wins, 70.0%. The Destroyer is in 65.0%, the Corvette in 62.5%, the Battleship in 48.8%, and the Titan in 42.5%. The most common power is Bylaw at 63.8%. The most common refit is Coil battery at 62.5%. None of those is over 70%. The rule fails only above 70%.

A Titan fleet wins 50.7%, less often than the careful mixed planner at 59.7%.

## Four fleets

These are the careful planner's cousins, not the careful planner itself.

- **Screen line, 65.3%.** Pickets and Lances. Pickets hold low orbit over the colony. Lances shoot from high orbit. The fleet faces the scanned approach.
- **Harrier dive, 65.3%.** Two Pickets, then Harriers and Lances. Harriers ignore the low screen and dive the hunter's back line.
- **Heavy hulls, 62.3%.** Destroyers and a Cruiser until round 3, then Cruisers, Battleships and a Titan if the vault shows one. Slow ships, thick hulls, same facing as the screen line.
- **Far-side ambush, 51.0%.** Two Pickets and a Lance stay able to cover the colony. Shades start on the far side, cloaked, and take the first shots as an ambush.

Screen, dive, and heavy hulls sit within 3 points of each other. The ambush fleet is 14.3 points behind the screen line.

A closer ambush result would break a kept rule. Shades on the far side must still beat Shades left in open sky, and the hunter still sends a pincer group round to that far side. Round 3 stays at 9 hull points so that far-side fight stays the better Shade fight. Three ambush changes were tried and each one lowered the ambush win rate on the same 120 seeds: a second Lance, a scan every round, and a sensor spire. Scanning every round spent the Energy the fleet needs to move veterans, which is the same reason the four fleets do not scan every round.

## Choices

- **Colony chips keep a fraction.** A 1-point floor on every hit meant a long shelling ignored the damage scale. Early rounds, through round 4, use 0.08 of the shot. Later rounds use 0.16. A bare colony then lasts past round 4.
- **Wave size 3, 5, 9, 8, 14, 19, 22, 23.** Round 3 stays at 9 so Shades on the far side still beat Shades in open sky. Round 5 is 14 so the careful planner stays in band after the beginner shelf. The last wave is 23.
- **Cruiser 230 hull and 1.7 damage, Battleship 380 hull and 2.2 damage.** Fleets that leave Destroyers out needed a heavier middle, or they died on the late waves.
- **The careful planner uses three habits.** One leaves out Destroyers and Titans. One leaves out Corvettes and Cruisers. One leaves out Destroyers and Battleships. That is why no hull is in more than 70% of careful wins.
- **The beginner plan leaves one hull on the shelf.** The shelf rotates with the seed: Destroyer, Cruiser, or Corvette. Fleets that left Destroyers or Cruisers fit parts and buy a light defence. That keeps every hull, Bylaw, and Coil battery at or under 70% of beginner wins, and the beginner still finishes 26.7% of runs.
- **Income stays 6. Titan hull stays 470 and damage 2.15.** A Titan fleet already wins less often than the careful planner.

## Still weak

The ambush fleet is 14.3 points behind the screen line. The Cruiser sits on the 70% line in beginner wins, at 56 of 80. Bylaw is in 63.8% of beginner wins.
