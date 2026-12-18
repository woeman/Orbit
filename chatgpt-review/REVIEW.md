# Orbit playthrough review

**Keep Earth hidden for 30 months.** That goal clicked for me when two scouts escaped with the location of the dock. I rewound, changed one ship’s order and watched it catch both scouts. That is the encounter I would put in front of a new player.

I finished the [campaign at 2735351](https://github.com/woeman/Orbit/tree/2735351c0e9f5e5b52a78ef33584f145f84c95c0/prototypes/claude-two-cycle) with **HUSH, 1,806 points, 22 enemies destroyed, no escapes and no ships lost** after one rewind. I made decisions through the simulation’s command interface. The [replay](Orbit-Replay.mp4) reconstructs those decisions. I tested the camera and placement ideas separately in two browser prototypes.

The hunt was fun. The hardest part was understanding the first decision. Once the fleet covered both poles, the last two waves asked very little of me. Here are the changes I would make, in priority order.

## 1. Teach the ambush with one ship and one retry

**What I saw.** The guide told me to look for the brightest route. All four routes showed the same “moderate” rating at the first echo in all 100 starting setups. The opening scouts took different routes in 71 of them. On seed 5, both scouts [escaped the direct attack](screenshots/campaign/04-Escapes.png). From 23.2 seconds, sending OL-1 [under the south pole](screenshots/campaign/05-South-Flank.png) stopped both.

**Why it matters.** The guide asks the player to spot a distinction the sensors cannot yet make. The retry taught me why it matters where my ship approaches from and what a scout can see.

**What I’d change.** Start high above the galaxy, let the player pick Sol and follow the two echoes down to Enceladus. Hold the camera steady while they choose a route for OL-1. Draw the predicted flight path and show what the scouts are watching. After an escape, show what they saw and offer a rewind with the old path still visible. Introduce purchases after the player has tried the ambush.

## 2. Make the final score agree with the battle log

**What I saw.** In a separate seed 5 run, I ordered a south flank at the start, bought nothing and let events time out. The log counted **11 kills**, but the ending credited **9**. The campaign stopped during a fight. The score calculation summed completed engagements. In the north-flank trials, 65 of 93 victories occurred during open engagements.

**Why it matters.** A last-second interception can disappear from the result. An open fight makes a discrepancy possible, although it does not guarantee one. My 1,806-point run ended between fights.

**What I’d change.** At the deadline, count kills and escapes already recorded in the active engagement exactly once. Mark that fight unfinished and withhold its clean-fight bonus. Test the deadline one tick before, on and one tick after a kill. Keep the [11-versus-9 case](data/verify.cjs) as a regression test and update its expected scorecard once fixed.

## 3. Give veterans a reason to move the fleet again

**What I saw.** I issued my last ship order at 261 seconds. The fleet handled two more waves, cleared the last four enemies in 6.35 seconds and then waited 47.35 seconds for the ending. In [300 controlled campaigns](data/balance.json), one opening order had an outsized effect.

| Opening order for OL-1 | Clean first battle | HUSH ending | HUSH during a fight |
| --- | ---: | ---: | ---: |
| Default intercept | 46/100 | 39/100 | 24/39 |
| South flank | 87/100 | 87/100 | 60/87 |
| North flank | 85/100 | 93/100 | 65/93 |

Each row used seeds 1–100, the same four starting ships, no purchases and the final option immediately at every event. These results compare orders. They cannot predict how often new players will win.

**Why it matters.** The opening rewards a clever flank, but the same standing order can carry a whole campaign. The player has less reason to use sensors, research and reserves.

**What I’d change.** Keep the generous opening. In a later wave, place a transmitting Listener beyond the usual patrol and give the player an early bearing. Pulling the interceptor away should leave a real gap. Compare an unchanged formation with one deliberate redeployment on the same seeds. Offer a jump to the next decision during quiet stretches.

## 4. Make height part of the order

**What I saw.** The [first flight study](screenshots/flight/4-Formation.jpg) let me orbit the ships, but I could place them on only one plane. In [Four Levels](prototype.html), moving OL-1 from High to Far and TH-3 from Sub to Ecliptic changed the first wave from zero stops to one and then two. The ships kept the same horizontal coordinates.

**Why it matters.** Two ships can appear to share a square and still cover different approaches. The [side view](screenshots/board/Desktop-side.jpg) made that obvious. A tilted camera alone did not explain it.

**What I’d change.** Keep Orbit, Side and Top views linked to the selected ship. Illuminate its level, draw a vertical guide through the chosen square and preview which approach it covers. Fade the grid during combat. Test these controls on the campaign’s curved orbital grid before expanding the prototype’s 48 positions.

## 5. Let the player aim a scan and understand the cost

**What I saw.** In month ten, three faint contacts approached. One [scan](screenshots/campaign/08-Scan.png) resolved E and G, left F hidden and silenced buoy S-1 for a month. F came over the north pole.

**Why it matters.** Choosing which patch of space to search was one of the most satisfying decisions. The remaining unknown gave me a reason to spread the fleet.

**What I’d change.** Show the uncertainty around each echo. Let the player move a scan volume over it, preview the area covered and see “S-1 offline for 30 days” before committing. Offer a quiet wait. Briefly bracket confirmed contacts and leave the unresolved cloud in place. Keep exact enemy paths in the teaching exercise only.

## 6. Preview when the moon will cut the signal

**What I saw.** OL-2 lost its link twice near battle two. The second outage began before the fight and lasted into it, yet the fight report showed zero new breaks. In a separate seed 22 test, moving a relay shortened a blackout from 28.7 to 2.05 seconds. Both reports counted one break.

**Why it matters.** A count cannot tell me whether I lost control for the decisive moment. A disabled order can look like an input failure.

**What I’d change.** Draw the beam to the relay and shade the part of the planned route where Enceladus blocks it. Show time to reconnection and the order the ship will carry out while isolated. Report seconds offline during a fight, including outages already in progress.

## 7. Put the shipyard’s two clocks together

**What I saw.** I had 31.3 seconds before a telescope pass. Building a second interceptor at full speed took 25 seconds. I returned the yard to cold operation before the pass. No human spotted it.

**Why it matters.** The interesting decision is whether the extra ship is worth the exposure. It becomes easy to read when the player can compare those times directly.

**What I’d change.** Put build completion and the next telescope pass on [one timeline](art/03-Shipyard.png). Preview the remaining margin when switching modes. Offer a return to cold operation on completion.

## 8. Give the last half-second of a chase room to breathe

**What I saw.** In battle five, a Remora latched onto OL-1 just after Solvent research finished. OL-1 destroyed it. A scout then broke away at 291.6 seconds and NS-1 [caught it](screenshots/campaign/12-Caught.png) at 292.0.

**Why it matters.** The 0.4-second chase was the payoff for buying the swarm. It is easy to miss while reading a research alert.

**What I’d change.** Keep hunter and target together in frame, briefly slow the decisive shot and defer routine notifications. End with a one-line explanation of what prevented the escape. Let the player replay that exchange without rewinding the campaign.
