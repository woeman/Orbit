# Stage 4: rounds that surprise

Each of the eight rounds now says how the hunter arrives, what it wants, and what it hides. The currencies stay Flux and Energy.

## Two new rules

1. **A scan can miss one contact.** Rounds 5 and 7 hide one ship from the scan. The missing ship still fights.
2. **Round 7 shows a false bearing until you scan.** The plot marks the wrong side. A scan names the true approach.

No other new rule was added. The hunter still learns, still pincers a far-side ambush, and still brings the Grave Bell on round 8.

## Round faces

| Round | Arrival | Aim | Concealment |
|---|---|---|---|
| 1 | Any side. A first look. | Whether the ice is empty. | Nothing. |
| 2 | The side left thin. | A gap in the screen. | Nothing. |
| 3 | More of the wave comes in dark. | Ships parked out of sight. | A far-side group if the last fight hid ships. |
| 4 | The colony's side, once it has been seen. | The colony, not the formation. | Nothing. |
| 5 | As before. | A long look at whatever is shown. | One ship missing from the scan. |
| 6 | Fast ships lead, heavy hulls follow. | High orbit. | Nothing. |
| 7 | The shown bearing is wrong without a scan. | Facing the empty side. | The true approach stays dark until a scan. |
| 8 | The Grave Bell with the main fleet. | The colony finished. | Nothing left to hide. |

## Twelve events

After salvage, the Custodian offers one of twelve choices. Both sides spend something the run already uses: Flux, Energy, Exposure, colony hull, a spare part, or a damaged ship. The voice is dry and short. No living human is asked to sit a watch.

## Endings

A finished run answers how it was played.

- **Quiet.** Exposure at most 35, no lost rounds, colony at least 450. The trail goes cold.
- **Barely surviving.** Exposure at least 70, colony under 220, or three lost rounds. The hunter nearly had the trail.
- **Loud.** Everything else that still finished. The fighting could be heard, and Earth stayed hidden.

## Fairness after these rounds

`node tools/fairness.mjs 300`. A win is a finished run.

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

A bare colony never fell on round 4. Of 300 idle runs, 91 ended on round 5, 208 on round 6, and 1 on round 7.

On careful wins, the Corvette and the Cruiser are each in 66.5%. Bylaw is in 54.7%. Drive bloom is in 65.4%. None is over 70%. On beginner wins the Cruiser is in 70.0%, Bylaw in 63.8%, and Coil battery in 62.5%.

A Titan fleet wins 50.7%, less often than the careful mixed planner at 59.7%.

## Choices

- **Last wave 23.** Wave 24 left the careful planner at 51% before the costlier events. After both sides of every event spent something, the last wave went back to 23 so the careful planner stayed in band and the beginner plan stayed under 30%.
- **Event costs stay small.** A beginner always takes the second choice. Exposure rises of 3 or 4, and colony losses of 40, dropped that plan under 20%. The second choice now costs 1 or 2 Exposure, or a small Energy or scan tax.
- **Round 7 is scanned by the careful planner, the beginner plan, and the four named fleets.** The false bearing is for a player who skips the scan. A planner that already reads the warning should not throw the run away.
- **The four fleets scan on the same rule as before, and on round 7.** Scanning every round spent the Energy those fleets need to move veterans, and the dive fleet fell under 30% in a 120-seed probe.
- **The dive fleet asks for two Pickets.** One Picket left the colony open while Harriers dived. The 300-seed dive rate is 47.7%.

## Still weak

The Cruiser sits on the 70% line in beginner wins. The four fleets win between 51.0% and 65.3%. The ambush fleet is the one left behind, for the reason in `stage-3.md`.
