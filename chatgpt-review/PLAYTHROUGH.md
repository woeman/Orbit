# Orbit session log

## 1. The campaign

I used the campaign’s command interface on seed 5. I started a cold shipyard at Enceladus and took a contract. I answered seven events and rewound once. The times below are positions in [the tactical replay](Orbit-Replay.mp4). It runs at variable speed.

| Replay | Encounter | What I did and what happened |
| --- | --- | --- |
| 00:00 | 1 · First attempt | Left OL-1 on direct intercept. Both scouts saw the dock and escaped. |
| 00:20 | 1 · Retry | Rewound to 23.2 seconds of simulation time. Sent OL-1 under the south pole. It destroyed both scouts. I kept this timeline. |
| 00:34 | 2 | Added a buoy and built OL-2 before the telescope pass. Once the signal returned, I ordered it north. OL-2 and TH-3 covered opposite approaches. Both scouts stopped. |
| 00:47 | 3 | Scanned three echoes. E and G resolved, F stayed hidden. I spread four heavy ships around the moon. The interceptors took F and E, then TH-1 caught G. |
| 01:05 | 4 | Brought ore home and built the swarm NS-1. It destroyed the first Remora and one scout. OL-1 got the other scout. |
| 01:18 | 5 | Quietened the swarm, moved three ships and researched Remora Solvent. OL-1 killed the attached Remora. NS-1 caught a fleeing scout with 0.4 seconds between flight and interception. Four stopped. |
| 01:38 | 6 | Kept the formation. OL-1 stopped a transmitting Listener and OL-2 destroyed its own attached Remora. All four enemies destroyed. |
| 01:51 | 7 | Finished Throat Shadow research to slow transmissions. Kept the orders. NS-1 took three enemies and OL-1 the fourth in 6.35 seconds. |
| 02:05.5 | End | Ran out the remaining campaign clock. HUSH after 30 months with 1,806 points, 22 destroyed, zero escapes, no hulls lost, no human sightings, 64 Veil and 279 credits. |

## 2. Replay and balance checks

Replayed the [36 commands](data/seed-5.json) and matched the [entire saved result](data/seed-5-result.json). Ran the engine’s 21 checks. Compared default, south and north openings across the same 100 seeds each. Reproduced a separate ending that counted 9 of 11 kills. The [review](REVIEW.md) explains how the trials differed from my campaign.

## 3. Flight and formation

Followed the galaxy view through Saturn to Enceladus, inspected OL-1 and tested the single-plane formation. In the Four Levels prototype, I placed OL-1 at A2 Far above TH-1 at A2 Ecliptic, switched to Top and placed TH-3 at A3 Ecliptic. Both scouts were stopped. In a separate reset, I changed only the levels of OL-1 and TH-3 and confirmed that each move added one interception.
