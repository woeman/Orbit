# Orbit playthrough: ten hand-played runs

Played in headless Chrome at 390×844 on `prototypes/orbit-auto-chess.html` from `main` (`0a380b9`). Each run used the on-screen controls: Play, vault cards, Scan, cell taps, Launch fight, salvage. Fights were watched, then skipped once the shape of the fight was clear. Seeds are fixed so a run can be replayed.

All ten runs ended in a loss. None reached round 8.

| Run | Seed | Plan | Ended | Why |
|---|---|---|---|---|
| Careful | 11 | Scan, mix roles, patch, a few defences | Round 5 | Colony fell after four stopped waves |
| Greedy | 22 | Dearest hulls, no repairs, no patch | Round 3 | Colony fell |
| One ship type | 33 | Lances only, high orbit | Round 3 | Colony fell; Lances never held the ice |
| All defences | 44 | Thin fleet, fill sites | Round 4 | Exposure hit 100; colony at 40 |
| No defences | 55 | Mixed fleet, never patch or build | Round 5 | Colony fell |
| All Titans | 66 | Save for a Titan | Round 2 | One Corvette could not hold; colony fell before a Titan was affordable |
| All Corvettes | 77 | Corvettes only | Round 2 | Colony fell |
| Far side only | 88 | Whole fleet on the far side | Round 3 | Ambush won twice, then the colony was open and fell |
| Low orbit only | 99 | Every ship in low orbit | Round 3 | Colony fell |
| Beginner | 7 | Only what the screen says | Round 2 | Never scanned; colony fell |

Screenshots sit in `docs/orbit-playthrough/screenshots/`. The machine log is `raw-play.json`.

## Careful, seed 11

Round 1. Decided to scan, pull Night Audit and Bylaw, place Night Audit low and Bylaw over the colony. Understood the scan line (“3 ships from the Saturn side”). The fight was won, 3/3 in 15 s, but the colony still took 145 damage. The debrief said the wave was destroyed and listed Exposure. It did not say which ship failed to cover the ice.

Round 2. Patched, pulled Rubber Stamp, scanned. Won again. Colony took 135. Still no sentence about the colony.

Round 3. Pulled Due Diligence into high orbit. Won. Colony damage dropped to 36 once a Lance sat behind the screen. That was readable from the hull numbers, not from the debrief.

Round 4. No new ship: Flux was 3 after the patch. Won. Colony took 32. The round felt like a repeat of round 3.

Round 5. Pulled Escrow. The wave was 8 ships from the leading side plus a pincer. The fight ran 44 s, destroyed 4/8, and the colony took 600. Loss. The debrief said the colony had fallen. It did not point at the gap.

Dull: round 4 repeated the same scan-patch-launch loop. Round 5 was a long clock with the ice dying in the background.

## Greedy, seed 22

Bought Due Diligence and Silent Partner, the dearest pair on offer. Round 1 won, colony −72. Round 2 took Cold Lantern from salvage and won, but the colony took 315 because nothing stood on the ice. Round 3 the remaining 213 hull was gone. Greed for hulls without a body over the colony is punished, which is right, but the punishment arrives as a silent drain rather than a readable mistake.

## One ship type (Lances), seed 33

Opening Balance and Due Diligence, both in high orbit. Round 1 won from the north pole; colony −96. Round 2 the Lances timed out at 45 s with 2/4 destroyed and 420 colony damage. High guns did not stop ships that dropped onto the ice. Round 3 the colony had 84 hull and fell in 6 s. A Lance-only fleet never occupied the front, and the screen never said that high orbit does not cover the colony.

## All defences, seed 44

Pulled Margin Call, then spent the rest on sites. Only two sites went up: Flux ran out, and the second ship had to wait. Round 1 lost on the clock, colony −236, even with two batteries. Rounds 3 and 4 also ran the full 45 s. The colony survived to 40 hull, but Exposure reached 100. Defences slowed the fall. They did not make a thin fleet able to finish a wave. Several fights were dull because the clock, not a last shot, decided them.

## No defences, seed 55

A mixed fleet with no patch and no battery. Rounds 1–3 were clean wins with zero colony damage, because the fleet happened to stand over the ice. Round 4 the wave grew to 6 and the colony took 407. Round 5 it fell. Ignoring the colony was survivable while the fleet sat on it, then suddenly fatal. The HUD never warned that the ice was the lose condition until the debrief.

## All Titans, seed 66

Titans cost 9 and open at round 5. Saving Flux left one Corvette, Rubber Stamp, in round 1. That fight ran 45 s, destroyed nothing, and the colony took 501. Round 2 the colony fell. The plan never reached a Titan. The vault cards do not say that a Titan is a late ship, only a 9 Flux price and a hull name.

## All Corvettes, seed 77

Three Corvettes in round 1. The fight timed out, 2/3 destroyed, colony −190. Round 2 a fourth Corvette was still unplaced under the cap of 3, and the colony fell from 410. Small hulls can win a scrap. They do not soak a wave that walks onto the colony.

## Far side only, seed 88

Scanned and hid both ships on the far side. Round 1 won with zero colony damage: the hunter came from the north pole and never saw the ice. Round 2 won, colony −34. Round 3 a pincer arrived and the unguarded colony took 566 and fell. Hiding works until the hunter knows the colony, then it is the worst seat. The scan line named the pincer as “the leading side + the Saturn-trailing side”, which does not say “some of them are coming round the moon”.

## Low orbit only, seed 99

Night Audit and Margin Call, both low. Round 1 won, colony −65. Round 2 timed out, colony −509. Low orbit alone, without a Lance behind it, let the wave sit on the ice for the whole clock. Round 3 the colony fell.

## Beginner, seed 7

Read the round 1 modal: pull ships, station them, keep the colony standing, Exposure under 100. Did not open How it works. Did not scan, because the button only says “Scan · 3 Enr” and the hunter line says the hunter will come in blind, which sounds like a fact rather than a prompt. Pulled the two cheapest readable cards, Carbon Copy and Tally Nine, and placed them low because the cards already said Low. The fight ran 45 s, destroyed nothing, colony −503. Round 2 the hunter line said the colony had glowed. Still no scan. Colony fell.

A new player can pull a ship. They cannot tell, from three short sentences on the prep screen, where to put it, why to scan, or that the colony can die in the first fight.

## What every round asked, and whether the fight answered

The decision each round was the same: what to pull, whether to scan, where to stand, whether to patch. The vault cards explain a ship’s power in one sentence, which helped. Low · front and High · back do not say which role belongs where. Energy is a number with no sentence. Exposure is a bar with no sentence on the prep screen.

The fight showed who was shooting, if the camera happened to face them. Often it did not: ships sat as specks on the limb, and the colony bar was the only clear event. After the fight, “The wave is destroyed” or “The wave holds the sky” named the result. It never named the ship that let the colony burn.
