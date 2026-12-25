# Auto-chess: boss fights

Branch `claude/boss-fights`, 25 Dec 2026, off main 9630e0f. Every last wave is led by one of five bosses. Each has its own entrance, fight style in two acts, and theme. The Grave Bell leads about two runs in three, and one of the four rare bosses leads the rest.

## The five

| Boss | Entrance | First act | Second act | Theme |
| --- | --- | --- | --- | --- |
| The Grave Bell | Darkness, then one stroke that sends a ring across the moon | Every 8 s it tolls, and every other hunter ship fires on the stroke | At half hull it tolls every 5 s | A slow march under a tolling bell. The pace rises with it |
| The Choir | Four lights and four notes, joined by lines | Each living Voice stops a quarter of the damage it takes. Lines show which ones | When the last Voice falls, it sings alone and fires half as fast again | Four-part harmony. Kill a Voice and its part goes missing |
| The Slow Door | Three knocks draw a frame of light in the sky, and it opens | No guns. A Splinter comes through every 5 s, up to eight | At half hull a Spear forces its way out | Clockwork in sevens, with knocking |
| The Returned | A friendly callsign in teal, then the same call again, wrong | Your hardest hitter's roles and refits. That ship does half damage to it | At half hull it appears beside the ship it copied | The game's own victory call, answered by a bad copy |
| The Long Quiet | No gate and no alarm. The stars go out | Cloaked. Every 7 s it silences your nearest ship for 4 s | At half hull it cloaks again and silences two at a time | A pulse, a ping nobody answers. The music stops when it silences a ship |

All five have a hull bar under the fight instruments, with a mark where the second act starts. (The Choir has no mark, because its Voices decide.) The bar is hatched while your fleet can't see the boss. When a boss breaks, the sky clears, the music lets go and the bar is struck through.

The rule is still shown in full before the fight, for the Grave Bell too.

## Balance

Careful bot on Standard, 157 fights a boss, with this branch merged onto `claude/style-balance` (986890f). "Survive" is the share of runs that get through all eight rounds.

| | Survive | Boss destroyed |
| --- | --- | --- |
| Boss rules off | 81% | |
| Boss rules on, usual mix | 83% | 68% of rare ones |
| The Choir every run | 81% | 57% |
| The Slow Door | 88% | 66% |
| The Returned | 81% | 75% |
| The Long Quiet | 85% | 69% |

Casual bot on Calm, 300 runs: 88% with the rules off, 90% with them on. Differences of 3 or 4 points are within the noise.

## Where things are

- Rules: `src/replay/battle.js` (numbers in `BELL`, `SOLO`, `DOOR` and `QUIET`). Words: `src/replay/bosses.js`.
- Entrances, ties, second acts and endings on screen: `src/replay/boss-fx.js`.
- Themes and entrance sounds: `src/boss-music.js`, made with the game's own synth. No recorded music and no downloads.
- The "Rare bosses" switch in Settings also turns off the Bell's toll. Its entrance and theme stay.
- `node tools/themes.mjs [folder]` measures the themes, and writes them as WAV files if given a folder. `node test-replay.mjs` checks the rules.

## Calls for Will

- All names of acts and endings ("It sings alone", "The callsign is free" and so on) are new words.
- The Grave Bell now has a rule. Before, it was only a large ship.
- An entrance takes 3.6 s at normal speed and is quicker at 2× and 4×. Skip still works during it.
- All five still use the hunter's Titan hull until they get models of their own.

## Not checked

- The music has been measured, not heard: level, clipping, and how much is left on a phone speaker.
- A real phone.
