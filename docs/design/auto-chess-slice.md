# Auto-chess: first playable slice

Claude's build of the first playable Orbit auto-chess slice, from Will's voice call and the Drive review "Orbit auto-chess review (Claude)". Branch `claude/auto-chess-prototype`. Nothing here is merged; every number is a first guess for playtests to tune.

Play: `prototypes/orbit-auto-chess.html` (one self-contained file, works offline). `#seed-N` replays a seed; `#seed-N-watch` opens watch mode.

## What Will decided (built as asked)

- Auto-chess is the core loop. The sphere board round the moon is the centrepiece, on a **hex grid** (Will's pick, 20 Dec).
- No random shop and no star-ups. One-off ships sleep in a vault; Flux pulls them through the gate and pays for refits. Refits show on the hull. Only post-fight salvage is random.
- Vessel types instead of synergies: Stellaris-style hulls (Corvette, Destroyer, Cruiser, Battleship, Titan) plus roles, one or two per ship, with doctrine bonuses for stacking.
- Altitude lines: low orbit is the front line, high orbit the back line, and the far side of the moon is the hidden Underline for ambushes.
- One hunter AI that learns the player's habits. Lost rounds raise Exposure; at 100 Earth is found.
- First slice: sphere only, a handful of vault ships, Flux, a few refits, the hunter, eight rounds, no attack boards. Reads on a phone, I/J/K/L camera on a computer, and a watch-me-play mode.
- Canon: the armada is entirely AI-run; Cosmic Attention never appears (a test checks the player-facing source for it).

## The board

- A Goldberg hex sphere: **42 cells per shell** (30 hexes, 12 pentagons), with pentagons at both poles. Two shells the player can use: **low orbit** (radius 1.45 moons) and **high orbit** (2.0). The hunter's wave enters on an outer approach shell (2.75) and drops in.
- 42 cells keeps each tap target around 70 px on a 390 px phone. The next size up (92 cells) shrinks them to about 44 px.
- The moon blocks sight and shots (sphere occlusion, as in the existing sims). High orbit sees further round the curve than low orbit.
- The hunter comes from one of eight sides: six round the equator, named against Saturn (which sits on screen off the Saturn side), and the two poles.

## Round flow

1. **Prep.** Pull ships, refit, repair, place on cells, optionally scan. The hunter's wave is already built and does not change.
2. **Fight.** Up to 45 s, deterministic at 10 ticks a second. Pause, 1×, 2×, 4× and skip; no orders once it starts.
3. **Result.** Exposure change, damaged ships, then pick one of three salvage offers.
4. Next round: income, new wave. Round 8 is the hunter's main fleet with a Titan.

## Economy

| | |
|---|---|
| Start | 8 Flux |
| Income | +6 a round, +1 after a win, +1 per 10 banked (max +2) |
| Pull a ship | Corvette 2, Destroyer 3, Cruiser 4, Battleship 6, Titan 9 |
| Refits | 2 to 4 Flux; slots Corvette 1, Destroyer 2, Cruiser 2, Battleship 3, Titan 4 |
| Repair | a third of the hull's cost, rounded up |
| Send back | half the hull's cost; the ship keeps its refits in the vault |
| Scan | 2 Flux (free in round 1): shows the approach side, the Underline and the whole wave |
| Fleet cap | 3 ships placed, 4 from round 3, 5 from round 5, 6 from round 7; up to 3 more in reserve |
| Vault levels | level 2 opens at round 3, level 3 at round 5 |

Destroyed ships are not lost: they come back damaged and start the next fight at 60% hull until repaired.

## Ships

Hulls: Corvette 70 hull, 30% dodge, moves a cell in 0.7 s; Destroyer 120, 18%, 1.0 s; Cruiser 190, 10%, 1.3 s; Battleship 320, 4%, 1.8 s; Titan 520, 0%, 2.6 s. Damage scales 0.7× to 2.6× with hull size.

Roles (the first role sets the main gun, a second role adds a smaller trait):

| Role | Gun | Identity | Two ships | Three ships |
|---|---|---|---|---|
| Picket | short, 9 dmg/1 s, +20% hull | holds low orbit and soaks fire | +15% hull | +30% hull, enemies must shoot Pickets first |
| Lance | long, 16 dmg/1.8 s | shoots from high orbit | +15% range | +15% range, shots pierce into a second ship |
| Shade | medium, 14 dmg/1.4 s | starts cloaked (6 s); cloak only burns while an enemy has a sightline | cloak +3 s | cloak +6 s, first shot from cloak +50% |
| Harrier | short and fast, 7 dmg/0.6 s, +35% speed | ignores the low-orbit screen, dives the backline | +20% speed | +20% speed, +25% damage on ships in high orbit |

Refits: Coil battery (2, +25% damage), Lance spine (4, +0.5 range and +15% damage), Flak lattice (3, +50% damage on Corvettes and Destroyers and halves their dodge), Cloak veil (4, +5 s cloak), Sensor mast (2, sees cloaked ships within 2.0, +8% accuracy), Armour plating (2, +30% hull), Drive bloom (2, +35% speed, +8% dodge). Each is a modelled part on the hull: turret, spinal barrel, flak ring, dark vanes, dish, cream armour sleeves, extra engine bells.

Vault (12 named one-offs): Quiet Ledger, Tally Nine, Margin Call, Escrow, Night Audit, Bylaw (level 1); Amortiser, Hush Fund, Dust Clause, Underwriter (level 2); Clean Hands, Sovereign Debt (level 3, the Titan). Salvage adds four derelicts.

## Lines and the Underline

- **Low orbit screens high orbit**: while a shooter can hit a ship in low orbit, it must pick one of those. Harriers ignore the screen.
- **The Underline**: armada ships that start on the far side from the wave (more than about 110° from the approach) are hidden by the moon, and their first three shots are an ambush: +30%, or double damage for Shades.
- Ships in the hunter's transfer orbit cannot fire until they drop into high orbit, so a fleet facing the wave gets the first volley.
- **Survey**: a hunter ship that nobody has fought for 3 s is surveying the moon. Every 8 ship-seconds of survey adds 1 Exposure (max 8 a fight), so hiding the whole fleet on the far side costs something.

## The hunter

- It builds each wave at the start of the round from what it saw in past fights, so it can never read the current setup (a test checks this).
- It remembers only ships it actually saw, from its last three fights, weighting recent fights more.
- **Side:** it attacks the side where it saw the fewest hull points. Against a bot that never changes formation it hits the thinnest side 89% of the time; against one that varies, 37%.
- **Counters:** Shades or Underline ambushes → Sensor masts and Lamps (sensor pickets), and after being ambushed it sends a third of the wave round the far side. A fleet that hangs back in high orbit → fast Seekers. Picket stacks → long guns. Big hulls → more Lances and coil batteries. Swarms of small hulls → flak. Harrier stacks → Wardens and armour.
- The prep screen shows what it has learned in plain words ("Your fleet hangs back in high orbit. It is building fast Seekers.").
- Wave size in hull points by round: 3, 5, 8, 11, 13, 16, 19, 21 (the last includes the Grave Bell Titan). Rounds 1 and 2 use only small hulls.

## Exposure

Lost round: +8 (+35 in the final round) plus 2 per surviving hunter hull point. Won round: +1 per hull point that slipped away. Plus survey. At 100 the run ends: "Earth is found". Surviving round 8 below 100 wins; beating the final wave too is the clean win, "The hunter loses the trail".

## Watch mode

"Watch it play" hands the fleet to the armada's own planner (the same bot the tests use). It explains each choice in a caption: what it pulls and why, refits, the scan, where each role goes, salvage. "Take over" hands control back at any moment; the menu can also hand a running game to the planner.

## Test results (`node test.mjs`, 20 checks, all pass)

- Board: 42 cells, 12 pentagons with two at the poles, mutual neighbours, the moon blocks pole-to-pole sight in low orbit.
- Determinism: a seeded run and a single fight replay exactly.
- Every refit changes the ship; armour plating adds exactly 30% hull (the Umbra Passage plate bug must not recur). Three Shades cloak 6 s longer than one.
- Fairness: the wave never changes with the player's setup; the hunter's memory holds only ships it saw.
- Placement, same four ships against 100 round-3 waves: facing the wave 86%, facing away 71%, scattered at random 59%, all hidden on the far side 78%. Spread 27 points; the review doc's target was 30, so this is close but not there yet.
- Underline, same fleet, round 3: Shades on the far side win 39%, in open sky 24%.
- Whole runs over 60 to 100 seeds: the planner survives 86% (clean win in the final fight 27%); the planner with random salvage picks 75%; random play 1%; idling 0%. A run is about 3 minutes of fighting; with prep it should be 12 to 15 minutes, though nobody has timed a person yet.

Tools: `tools/sweep.mjs` (whole-run sweep per bot), `tools/forms.mjs` and `tools/shade.mjs` (formation checks), `tools/one.mjs` and `tools/trace.mjs` (one run or fight, tick by tick).

## Calls Claude made that Will may want to change

1. **The fourth role is Harrier, not Hunter**, so it doesn't clash with the hunter AI. One rename if Will prefers Hunter.
2. **Damaged, not destroyed.** Losing a one-off ship forever felt too harsh for an eight-round slice, so destroyed ships come back damaged.
3. **Survey** (unfought hunter ships add Exposure) was added because without it hiding everything on the far side was the best plan.
4. **Low orbit screens high orbit** is a rule, not physics: the hunter drops in from outside, so high orbit is physically nearer to it. The rule keeps Will's "low is the front".
5. **The hunter's ships** are dark hulls with crimson trim and plain class names (Seeker, Needle, Lamp, Spear, Warden, Veiled, Bulwark, Grave Bell). Who the hunter is stays open.
6. **The moon is Enceladus** with Saturn on screen, and the wormhole is the Saturn gate, matching the lore's single gate.
7. Placeholder procedural ships, not ChatGPT's GLBs: the refit parts need hardpoints, and the batch-10 GLBs are 1 to 5 MB each. ChatGPT can draw the five hulls and seven refit parts to these hardpoints.

## Open questions for Will

1. What does the hunter attack in a defend round: only the fleet (as built), or something on the sphere you must protect?
2. Should losing a ship ever be permanent?
3. Eight rounds feel right for a slice; does the full game go to 15 with strike rounds as in the review doc?
4. Is the far-side ambush strong enough? It is the weakest of the positioning effects in the tests.
