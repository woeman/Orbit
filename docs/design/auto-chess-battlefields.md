# Living battlefields

Branch `claude/living-battlefields`, off main `d97bcbe`. Not merged.

In rounds 2, 4 and 6 the moon takes part in the fight. The player is told as the round opens, sees every marked cell and time while placing ships, and gets a countdown in the fight. Strange sectors keep rounds 3, 5 and 7; the last wave stands alone. Calm skips round 2. No run meets the same hazard twice.

| Hazard | What it does | How to plan |
|---|---|---|
| Open vents | Seven vents blow at 5 s, then every 6 s. A ship in low orbit over one loses 80 hull and is thrown to high orbit. | Keep off the marked cells in low orbit. |
| Ice storm | Crosses the moon on a marked track. Guns under it take three times as long to reload. | Stand clear and fire into it. |
| Debris ring | Marked cells of high orbit give 30% more dodge. Flying in during the fight costs 30 hull. | Start long guns inside it. |
| Dying station | Ships beside it fire a third faster. It blows at 18 s for 120 hull. | Use the guns, and leave only ships that can take the blast. |

Each one hits both sides by the same rule. The armada has the chart and steers round it; the hunter does not. The colony and its defences are never touched. Hazards sit near the colony, so the fight reaches them, and never depend on the wave's bearing, so they give nothing away.

## What the bots found

The same round was fought calm, by a planner that ignored the hazard, by one that planned for it, and by one that placed carelessly. 240 seeds, Standard. Change in waves stopped against the calm round, in points:

| Hazard | Good player: ignores / plans / careless | Casual player: ignores / plans / careless |
|---|---|---|
| Open vents | +1 / +1 / 0 | +3 / +2 / -3 |
| Ice storm | -1 / -1 / -1 | -3 / -1 / -6 |
| Debris ring | 0 / +2 / -2 | -3 / +1 / -4 |
| Dying station | +1 / +1 / +1 | +2 / +2 / +2 |

Differences of a point or two are within the noise. They touched ships in 64 to 99% of fights and changed who won in 6 to 15%. For the vents and the station, planning shows little gain over ignoring them.

Whole runs survived, 300 seeds, off then on: Standard good 71 to 73%, Standard casual 24 to 27%, Calm casual 86 to 89%, Relentless good 31 to 27%. All within the noise.

Seven were tried and three thrown out:

- **Saturn's shadow** (dull): it changed 2 to 3% of fights.
- **Loose mountain** (unfair): it hurt the armada far more than the hunter, and planning did not help a casual player.
- **Lightning** (unfair the other way): it gave the player 4 to 8 points whatever they did. Two retunes did not fix it.

## For whoever combines it

- **Switch:** `SHIPPED.fields` in `src/replay/ui.js`. Off, no run rolls a hazard. Players also have "Battlefields" in Settings.
- **Set by hand:** `s.x.fields = { round: id }`, read as each round opens. Ids: `geysers`, `storm`, `debris`, `station`. Any other id is a calm round.
- **Code:** `src/fields/` (`fields.js` numbers, words and places; `battle.js` rules; `view.js` looks; `ui.js` page). Small hooks in `sim.js`, `game.js`, `bot.js`, `render.js`, `main.js`, `replay/ui.js`, `build.mjs`.
- **Tests:** `node test-fields.mjs`. Balance: `node tools/fields.mjs [seeds] [level] [filter]`.
- With it off, 75 whole runs matched main exactly.
- It adds 2 to 6 draw calls to a fight that had 81. Software graphics showed no slowdown.
- Old saves have no `s.field` and carry on as calm rounds.
- The balance above is against main alone. Measure again once the other features are in.

## Not checked

A real phone, sound by ear, watch mode played through, and hazards together with a commander or a boss.

## Calls for Will

The four hazards, their names and words, and rounds 2, 4 and 6.
