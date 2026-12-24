# Auto-chess: test 3 (the overnight upgrade)

Built 24 Dec 2026 after Will asked for a big overnight quality pass and approved four areas: battle feel, phone polish, balance, and more ships with a smarter hunter. Everything in [auto-chess-slice.md](auto-chess-slice.md) and [auto-chess-test-2.md](auto-chess-test-2.md) still holds except where this page says otherwise.

Play: `prototypes/orbit-auto-chess.html`. `#seed-N` replays a run, `#seed-N-calm` or `#seed-N-relentless` sets its level, and `-watch` on the end opens watch mode.

## Battle feel

- Every hull class and defence has its own weapon effect, impact and explosion (`src/fx.js`). Destroyed ships tumble, blacken and burn away.
- A fight camera follows the action, closes in on big kills and slows time for them. Dragging takes control back. It can be turned off.
- All sound is synthesised in the page (`src/audio.js`): weapons, explosions, interface sounds and a score that tightens with the fight and with Exposure. No audio files.

## Phone polish

- A guided first run (`src/guide.js`): tips point at the real buttons, wait for the player and can be skipped. Settings can bring them back.
- The run saves itself every round, and the title offers Continue. Leaving in the middle of a fight returns to just before it.
- Settings: effects, music, vibration, fight camera, screen shake, graphics quality. Auto quality lowers the resolution if the phone cannot keep up.
- **Form up** places waiting ships sensibly. Every number along the top explains itself when tapped. The report shows what each ship did.

## New rules (Claude's calls, for Will to veto)

| | |
|---|---|
| Levels | Calm (waves ×0.8, 2 more Flux, domes mend 90 a round), Standard (mend 60), Relentless (waves ×1.1, mend 30). A new player starts on Calm. |
| Bulkheads | The colony cannot lose more than 240 hull in one fight. |
| Ambush | From the far side the first 3 shots deal ×1.6 (Shades ×2.2) and stagger the target for 0.6 s. |
| Last pass | With the armada gone, the wave gets 8 s at the colony, then leaves. |
| Exposure | Lost round 7 (was 8), 1 a point for surviving hunter hulls (was 2), 1 for every 16 colony damage (was 15). |
| Wave size | 3, 5, 8, 11, 14, 17, 22, 28 points (rounds 1 to 8). |

**Hunter plans.** Each wave comes in one of five ways: massed, second wave, pincer, feint or siege. The hunter scores each plan by how much it hurt and leans on what worked. A scan names the plan. It still builds the wave before the player acts and learns only from ships it saw. From round 4 its ships focus their fire.

**New hunter hulls.** Rasp (goes for the colony), Cantor (ships beside it fire faster), Brood (splits into two Splinters), Hollow (a cloaked battleship).

**New vault ships.** Golden Handshake, Loss Leader, Arrears, Dead Letter, Grace Period, Moving Costs, Write-Off, Compound Interest, Sunk Cost.

**New refits.** Cold baffles, Grapnel, Aegis coil, Mender drones, Command relay. Their models are procedural placeholders on the existing hardpoints; final art is ChatGPT's.

**Changed powers.**

| Ship | Now |
|---|---|
| Lien Holder | stops the first enemy of any hull beside it, not only a matching one |
| Silent Partner | slips one shot every 3 s (it used to dodge nearly everything) |
| Hostile Bid | turns aside four shots, not every shot |
| Clean Hands | reflects misses whether or not it is cloaked |
| Long Bond | shoots through the moon after 10 s (was 30, longer than most fights) |
| Sealed Bid | its first shot deals triple |
| Final Notice | leaps to high orbit beneath the wave, where it can shoot |
| Consolidated Statement | fires every 6.3 s (was 5.4) |

The cloak veil costs 2 (was 4), and its first shot from cloak deals double.

## Balance

Share of runs survived, from bots over 150 to 300 seeds a level:

| Player | Calm | Standard | Relentless |
|---|---|---|---|
| Careful planner | 100% | 79% (50% also win the last fight) | 48% |
| Casual (never scans, swaps or plans) | 59% | 13% | 6% |
| Random | 2% | | |
| Does nothing after round 1 | 0% | | |

Bots are not people: these numbers rank the levels, they do not promise how a person will find them.

- `node tools/sweep.mjs [seeds] [bots] [level]` plays whole runs. `TUNE='{"rules":{...}}'` tries numbers without editing the data.
- `node tools/worth.mjs [seeds] [filter]` measures what each ship and refit adds.
- `node tools/listen.mjs` renders the sound offline and checks levels.
- `node test.mjs` runs 93 checks.

Weak spots: a few powers add little by this measure (Tally Nine, Petty Cash, Hush Fund, Bearer Bond, Board Minute), partly because the planner does not play to them. Consolidated Statement is still the strongest ship.

## Not checked

Nobody has listened to the sound or played this on a real phone. It was tested in headless Chrome at 390×844, 360×640, 360×740 and 1280×720 with software rendering, so frame rate on a phone is unmeasured.
