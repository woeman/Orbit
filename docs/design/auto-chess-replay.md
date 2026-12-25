# Auto-chess: replay value

Branch `claude/replay-value`, 25 Dec 2026, built on `claude/swarm-test` (c81a3df) so that it already fits the new ships, story and look. Four separate prototypes, so Will can keep only the best. With all four off, 75 scripted runs came out identical to the version without them.

## Keeping or dropping one

- **For a test:** Settings has a switch for each, used from the next run.
- **For good:** set it to `false` in `SHIPPED` at the top of `src/replay/ui.js`. Its switch and screens go too.

| Extra | What it is | Files in `src/replay/` |
| --- | --- | --- |
| Daily challenge | One shared run a day on Standard, with one of 10 twists. The first finish sets the score, out of 1,700. Streaks, and a result to copy. | `daily.js` |
| Charters (unlocks) | Six other ways to start a run, earned by playing. No ship or refit is ever locked. | `charters.js` |
| Rare bosses | About one run in three, one of four bosses replaces the Grave Bell. Its rule is shown in full before the fight. | `bosses.js` |
| Strange sectors | Before rounds 3, 5 and 7, cross one of two strange skies or stay in ordinary space. Each of the eight changes one rule for both sides, adds one hunter ship, and pays if the wave is stopped. | `sectors.js` |

`battle.js` holds what bosses and sectors do in a fight, `mods.js` the shared run changes, `log.js` what the phone remembers.

## Rare bosses

| Boss | Rule |
| --- | --- |
| The Choir | Three Voices. Each one alive stops a quarter of the damage the Choir takes. |
| The Slow Door | No guns. Every 5 s it lets another Splinter through, up to eight. |
| The Returned | Carries the roles and refits of your hardest hitter. That ship does half damage to it. |
| The Long Quiet | Arrives cloaked. Every 7 s the nearest ship of yours that it can see cannot fire for 4 s. |

They use the hunter Titan's model. If Will keeps them, each deserves its own model from ChatGPT.

## Balance

Careful bot, Standard, 160 to 200 seeds. "Survive" is the share of runs that get through all eight rounds.

| | Survive |
| --- | --- |
| None of the extras | 77% |
| Rare bosses on (one run in three) | 77% |
| The Choir / Slow Door / Returned / Long Quiet every run | 72 / 85 / 76 / 76% |
| Strange sectors, one of the two at random every time | 74% |
| One sector at every chance | 58% (the Dim) to 83% (Ring rain) |
| Bosses and sectors together | 74% |
| Charters, one at a time | 66 to 81% |
| Daily twists, one at a time | 60 to 84% |

The bot never turns a sector down and does not change its fleet to suit one, so a person who chooses well should do better than these numbers. The Dim and Second chances are the riskiest. The daily is hard for a new player: the casual bot survives 8% of plain Standard runs. The score counts waves stopped, so a lost run still scores.

`node tools/replay.mjs [seeds] [level] [bot] [filter]` measures all of this. `node test-replay.mjs` runs 69 checks.

## Calls for Will

- Names, numbers, and all the words for the bosses, sectors, twists and charters are new lore.
- The daily has no leaderboard, because the game has no server. Scores stay on the phone and are shared by copying.
- A run that the planner played any part of earns nothing.

## Limits

- Clearing the browser's data clears scores and charters.
- The daily follows the phone's own date.
- A shared address replays a run with the same extras. An older address plays without any.
- Tested in headless Chrome at 390×844 and 360×640, not on a real phone.
