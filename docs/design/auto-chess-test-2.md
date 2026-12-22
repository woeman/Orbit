# Auto-chess: test 2

Second test version of the auto-chess slice, built from Will's feedback on the first one (22 Dec 2026). Branch `claude/auto-chess-v2`, on top of `claude/auto-chess-prototype`. Nothing is merged. Everything in [auto-chess-slice.md](auto-chess-slice.md) still holds except where this page says otherwise.

Play: `prototypes/orbit-auto-chess.html` (one file, works offline). `#seed-N` replays a seed; `#seed-N-watch` opens watch mode.

## What Will asked for

- **Two resources.** Energy pays for moving ships and scanning, and refills each round without banking. Flux pays for teleporting ships in. A new ship's first placement is free.
- **Ships** with clearly different silhouettes, and attacks that look very different at each cost, plus a ChatGPT brief for the real hull art ([docs/art/briefs/auto-chess-hulls.md](../art/briefs/auto-chess-hulls.md)).
- **Something to protect:** a glowing colony on the surface, with defences the player sets up round it.
- Keep two orbit layers for now.

## Energy and Flux

| | |
|---|---|
| Energy | 6 a round, refilled at the start of each round, never banked |
| Scan | 3 Energy (was Flux; the free first-round scan is gone, it is simply affordable) |
| Moving a ship that has fought | Corvette 1, Destroyer 1, Cruiser 2, Battleship 2, Titan 3 |
| Free moves | a ship that arrived this round (any number of times), and putting a ship back where it started the round |
| Benching a ship | free |
| Flux | pulls ships, refits, repairs, defences and colony patches, as before |

The cost is worked out from where each ship started the round, so dragging a ship about and back again never costs twice. A move that would overspend is refused with the reason.

## The colony

- One settlement of glowing domes on the ice at about 32° north, with 600 hull that carries over between rounds.
- Every 15 damage it takes adds 1 Exposure. If it falls, the run is lost ("Its records lead the hunter to Earth").
- Patch: 2 Flux for +150 hull.
- The hunter does not know where it is at first. Once a wave sees it, every later wave comes from its side, and the hunter's Lances, Pickets and heavy hulls go for it. The Hunter line says so.
- The survey rule from test 1 (hunter ships nobody fights add Exposure) is gone: the colony replaces it as the thing the hunter is looking for.

## Defences

Six sites round the colony, built from the Colony tab or by tapping a site on the moon. They stay until destroyed; scrapping refunds half.

| Defence | Flux | Hull | Does |
|---|---|---|---|
| Flak battery | 3 | 90 | fast short-range guns; +50% damage to Corvettes and Destroyers and halves their dodge |
| Rail tower | 5 | 120 | slow, heavy, long-range shot |
| Shield dome | 3 | 140 | soaks the first 160 damage aimed at the colony each fight |
| Sensor spire | 2 | 80 | sees cloaked ships near the colony and spots the wave early |

Defences never move and do not count against the fleet cap.

## Ships and attacks

Each hull has its own silhouette (placeholders built in code until ChatGPT's models arrive) and its own attack:

| Hull | Shape | Attack | On screen |
|---|---|---|---|
| Corvette | small dart with three fins | Twin cannons | two quick tracer rounds |
| Destroyer | tuning fork with a dorsal fin | Pulse laser | three short laser bolts |
| Cruiser | capsule in a ring with radiator wings | Missile salvo | two missiles that arc in with smoke and burst |
| Battleship | hammerhead with three turrets | Broadside | four heavy shells side by side, a light screen shake |
| Titan | long spire with rings, glowing core and crown | Spinal beam | charges for half a second, then a thick beam, shockwave and a hard screen shake |

Hunter ships carry thorns (more on bigger hulls) and a red eye. Hull bars now drop when a shot lands rather than when it is fired, and ships explode on the killing hit. Flak batteries fire tracers and rail towers fire an instant blue line.

## Waves

Wave budgets were raised so the colony is under real pressure: 3, 5, 8, 12, 14, 17, 20, 22 (round 8 is the main fleet with a Titan).

## Test results (node test.mjs: 26 checks pass)

- A fleet placed over the colony takes 66 colony damage on average against 156 when it sits on the far side.
- Shield, rail and flak together cut colony damage from 594 to 354 in the same fight.
- Energy: new ships move free, a scan costs 3, a veteran Destroyer move costs 1, moving back is free, overspending is refused, unspent Energy does not carry over.
- Planner bot (scans, builds defences, patches the colony) survives 62% of runs; round wins 98 97 98 97 92 77 76 57%.
- Bots that never build defences or patch the colony (varied, repeat, random, idle) all lose by round 4 or 5: the colony falls. **Ignoring the colony is fatal in this version.** That may be too harsh; it is the first number to tune after Will plays.
- Shades on the far side still beat Shades in open sky (51% vs 34%). Fights average 25 s; about 3 minutes of fighting a run.

## Checked in a browser

Headless Chrome (software rendering) at 360 × 740, 390 × 844 and 1280 × 720: title, intro, Colony tab, site sheet, fleet cards with attack names and move costs, a round 5 fight, result and watch mode, with no console errors. Every attack style was fired on its own to check it lands and cleans up.

**Not checked:** a real phone or touch screen, frame rate on a phone GPU, sound (there is none), and how the effects feel at full speed (headless rendering runs at a few frames a second).

## Open calls for Will

- Is ignoring the colony being fatal right, or should a bare colony survive a few rounds?
- Energy 6 and scan 3 mean a scan plus one big move a round. Too tight or about right?
- Should the colony move between runs, or have more than one (a second one to choose between)?
- Two orbit layers kept as asked; still open.
