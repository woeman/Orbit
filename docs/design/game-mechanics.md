# ORBIT · game mechanics

Status: working design, December 2026. Mechanics lead: Claude. Creative direction: Will. Art: ChatGPT. Bulk content: Gemini.
Playable build: `prototypes/orbit-campaign.html`, built from `prototypes/claude-two-cycle/` (`campaign.js` sim, `index.src.html` page, `build.mjs`, `test.mjs`).
Every number below lives in `campaign.js` (`BAL`, `SHIPS`, `PARASITES`, `W`, `RESEARCH`, `EVENTS`) so the C# port reads one table.

## 1. The game in one paragraph

You are the Custodian, the AI that runs a secret armada at Saturn. Something vast is passing the Sun and does not know humanity exists. Parasites (its scouts) keep probing Enceladus, where your hidden dock sits. For **30 months** you hunt every pack before it gets away with what it saw, fund the war in secret from Earth's markets, and keep eight billion people from looking up at the wrong moment. Hold out and you reach **HUSH**: nobody will ever know. Real time with pause, 3D space view, a session of about 8 to 15 minutes.

## 2. Core loop

```
 ┌──── Earth money (quiet or bold) ────┐
 │                                     ▼
 │        Saturn yard builds hulls ── Research (needs evidence + ₵)
 │                 │                     ▲
 ▼                 ▼                     │
Veil ◄── sightings  Fleet staged on the lattice
                    │
     echoes ──► Deduction (lanes, ping) ──► stage, arm flanks
                    │
                 Engagement (drums cut, 90 s cap)
                    │
   zero trace ◄─────┴─────► escapes: hive learns where hulls were,
   husks = evidence + salvage       packs grow, the Eye gets closer
```

Two clocks run on one 20 Hz sim: the **campaign clock** (1 month = 15 s at 1×) and the **fight** inside it. The game pauses itself only when a new pack is first heard, when the pack is about to arrive and lock the TapeHulls, on event cards and on an overdrawn month-end (playtest 19 Dec: the old rules paused 40 to 57 times a campaign). Speeds 1×, 2× and 4×.

## 3. Pacing across a session

| Months | What happens | What the player learns |
|---|---|---|
| 0 | Briefing card. 3 TapeHulls, 1 OpticalLink, buoy S-1, ₵400, 60 M. | Goal, blind spot, flank. |
| 1 to 4 | First pack: 2 Ticks. Build the yard (hot or cold). First event (Billboard Probe). | Echoes, lanes, flank on contact. |
| 5 to 9 | Packs of 2 to 3; Remoras appear from month 6. Freighter, Prototype Gala (NeuralSwarm unlock). First research. | Remoras punish visible hulls; cold vs hot yard against observer windows. |
| 9 to 17 | Packs of 3+; Listeners from month 10 (more often if the hive is stirred). Frontier mine pays off; Underwriters event. | Listeners must be killed or shadowed by the moon; gate budgeting. |
| 17 to 25 | Packs of 4+. Ham Radio, Rule Three (research speed vs noise). | Fleet composition, quiet vs loud. |
| 25 to 30 | Last pack, then the Entity's edge passes. | Ending. |

Seven packs at months 1, 5, 9, 13, 17, 21, 25 (±0.3). A pack never sets out while another is still in the shell; the next one waits 0.6 months of calm. Each pack takes about 24 s to come in from 300 out (echoes the whole way), then a fight of 10 to 60 s. A full run is 450 s of sim, which is 7.5 min at 1× plus paused thinking time.

## 4. Deduction

Spec: `docs/design/deduction-screen-spec.md` (on the Unity branch). The prototype follows it as a layer over the live 3D map, auto-pausing on new contact.

- **Buoys.** S-1 from the start; S-2 can be seeded (₵50, 5 M). Every 2 s each listening buoy with line of sight returns a noisy echo: error `8 + 0.06 × range`, halved with two buoys (fix **TWO-BUOY**), ×0.7 with Tick Gait Model research. Fix labels: CONTACT, TWO-BUOY, ONE-BUOY, BEARING ONLY.
- **Lanes.** Each echo group has four lanes (east swing, west swing, north-pole pass, south-pole pass), each ending at its own **vantage** over the dock. Support (strong, moderate, weak) comes only from public records: the echoes, and what escaped parasites reported. With no escapes the hive is choosing blind and no lane stands out.
- **The hive learns.** Whatever gets away tells the hive where our hulls were. The next pack picks the lane least exposed to those remembered positions (plus a fixed seeded tie-break). So a zero-trace record keeps the hive ignorant and unpredictable; escapes make it smarter but also more predictable. Remoras do the opposite and go for exposure.
- **Ping.** Hold 1.2 s on a target point. Resolves anything within 30 of that point for 3 s. The buoy goes deaf for a month. Logged on the signal trail. Feeds hidden pressure.
- **Notebook.** Lane pins and anomaly "working assumptions" are UI-only and never reach the sim.
- **Memories.** MEM-2240 ("two Ticks came over the north pole") is drawn as a dashed overlay and retires when its assumption (no yard at Enceladus) breaks.

## 5. Combat and flanking

**Space.** Enceladus radius 10. Staging lattice: 8 longitudes × 5 latitudes, plus one **pole cell** over each pole (lon 0, lat ±90), × 4 decks (Sub 16, Ecliptic 24, High 34, **Far 48**): 42 stations a deck. Will chose this square cage with pole cells on 20 Dec (see `battle-grid-choice.md`). Arcade Newtonian motion with moon gravity. Line of sight is blocked by the moon (optical links, sensors, guns, Listener transmissions).

**Drums cut.** When the first parasite crosses 110 out, the engagement starts. TapeHulls lock to their last programme (Drum Compression research gives each one extra order). OpticalLinks still take orders while their laser beam to the relay holds; NeuralSwarms always do. The fight is capped at **90 s**: anything still alive slips away (Remoras burst, Listeners finish).

**Blind spot.** Parasites stare at the moon. A hull outside a parasite (direction from parasite to hull within about 75° of straight outward) is in its blind spot: the parasite does not see it, and the hull hits it with **+20%**.

**Ticks watch.** A Tick learns 0.5 a second from seeing the dock plus 1 a second per unit of hull signature it can see (TapeHull 0.6, OpticalLink 1, NeuralSwarm 1.6). At 12 it runs for the edge (150 out) and is gone. Blind-spot hulls do not count. Charging straight in shows it everything and it bolts in seconds.

**Hit chance.** `0.75 − 0.4 × distance/range` (+0.2 from the blind spot), one roll per shot, counter-based random stream in world state.

**Orders.** Move to a lattice cell, hold, intercept (improvisers only), **flank over the north pole** or **under the south pole**. A flank given with nothing in sight is *armed*: it fires on the first contact or the moment the drums are cut, whichever comes first. The hull climbs over the pole to the Far deck, comes down behind the nearest known contact, and hunts it from outside.

First fight, 100 seeds, default fleet, only OL-1's order changed (from `test.mjs`):

| OL-1 order | zero trace | destroyed per fight |
|---|---|---|
| hold | 3% | 0.26 |
| intercept | 46% | 1.30 |
| flank over N pole | 85% | 1.83 |
| flank under S pole | 87% | 1.84 |

**Ships.**

| Class | ₵ | M | Build | Hull | Speed | Range | Dmg / cooldown | Sensor | Signature | Upkeep | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TapeHull | 80 | 20 | 20 s | 6 | 4 | 22 | 1 / 2.0 s | 30 | 0.6 | 6 | Locks at drums cut. Can be the optical relay. |
| OpticalLink | 130 | 15 | 25 s | 4 | 9 | 20 | 1 / 1.2 s | 34 | 1.0 | 10 | Deaf without a beam to the relay. Each fight with one adds hidden pressure. |
| NeuralSwarm | 240 | 25 | 30 s | 5 | 11 | 24 | 2 / 0.8 s | 40 | 1.6 | 18 | Needs the Prototype Gala theft. Very loud (4 pressure, +1 per extra). |

**Parasites.**

| Type | Hull | What it does | How it wins |
|---|---|---|---|
| Tick | 2 | Fast scout. Flies its lane to a vantage, watches. | Watches to 12 and reaches 150 out. |
| Remora | 7 | Slow. Seeks the most visible hull, latches within 3, eats 0.4 a second. Double damage taken while latched (triple with Remora Solvent). | Still latched at the cap: bursts outward. Worse if the host was a loud hull. |
| Listener | 4 | Perches 55 out at ±25° and transmits for 40 s (52 s with Throat Shadow) while it has line of sight to deep space. | Finishes the transmission. Killed after 75% still leaks a fragment. |

## 6. Economy

| Item | Value |
|---|---|
| Start | ₵400, 60 M at Saturn, Veil 80 |
| Income | quiet skimming ₵100 a month; Ring Platinum Rush ₵170 a month, Veil −1.5 a month and loud |
| Ghost defence contract | ₵60 now, +₵35 a month for 8 months, at most 3 running |
| Upkeep | TapeHull 6, OpticalLink 10, NeuralSwarm 18, buoy 3 a month |
| Sol mass | +4 M a month from the foundry, +2 M salvage per kill |
| Yard | ₵150 + 20 M, 20 s hot. Cold work in the moon's shadow is 3× slower and invisible. Queue of 3. |
| Gate | 40 M a month both ways (+10 with Ballast Survey). Crossing 30 s. Each crossing is loud. |
| Frontier | survey kit ₵120 + 30 M; the mine then yields 7 M a month (+7 with Frontier Foundry). Ore must come home through the gate. |
| Cover-ups | cover story ₵40, Veil +2; buy out an observatory ₵150, Veil +5, cancels that observer's windows |
| Repairs | 1 hull point a month outside fights |

**Observers.** Four named observers with seeded windows (0.8 to 1.8 months long, every 2.5 to 5 months), shown in the Yard forecast. Hot work during an open window is a **sighting**: Veil −6. Veil also slips 0.5 a month as amateurs get better.

**Research** is paid in ₵, takes 20 s (×0.6 or ×2 after Rule Three), one at a time, and each project needs **evidence** first:

| Branch | Project | ₵ | Evidence | Effect |
|---|---|---|---|---|
| Xenobiology | Tick Gait Model | 80 | Recover a Tick husk | Echoes 30% tighter |
| Xenobiology | Remora Solvent | 100 | Recover a Remora husk | Latched Remoras take triple damage |
| Xenobiology | Throat Shadow | 120 | Watch a Listener transmit | Listeners transmit 30% slower |
| Concealment | Relay Mirrors | 120 | Log an optical link break | OpticalLinks keep their last thrust 5 s after the beam breaks |
| Concealment | Cold Propellant | 120 | Complete a pole flank | Flanking hulls 40% faster |
| Concealment | Drum Compression | 150 | Fight with TapeHulls | One new order per TapeHull after drums are cut |
| Concealment | Swarm Dampers | 200 | Fight with a NeuralSwarm | Swarm pressure halved |
| Expansion | Ballast Survey | 100 | Open a Frontier mine | Gate +10 M a month |
| Expansion | Frontier Foundry | 160 | Ship Frontier ore home | Mine +7 M a month |

**Events** (one at a time, the game pauses; unanswered for 2 months, the last option stands). Text is placeholder for Gemini. The seven events are shuffled across the seven slot months per seed (months 3, 6, 8, 12, 16, 20, 24), with the Freighter always before the Underwriters and Rule Three never in the first three slots.

| Default month | Event | Options |
|---|---|---|
| 3 | The Billboard Probe | sabotage (₵40, Veil −2) · bribe (₵120) · let it fly (loud) |
| 6 | A Freighter Named Optimism | keep the hull (₵30, Veil −1, free TapeHull) · strip it (+25 M) · let it pass |
| 8 | The Prototype Gala | steal (₵100, Veil −1, unlock NeuralSwarm) · decline |
| 12 | Leaked Telescope Plates | buy (₵90) · purge (₵40, Veil −1, slightly loud) · let it go (Veil −5) |
| 16 | The Underwriters Notice a Pattern | pay (₵150) · 3 quiet months · ignore (Veil −4) |
| 20 | Ham Radio Revival | buy frequencies (₵80, Veil +1) · jam (loud, Veil −1) · ignore (Veil −3) |
| 24 | Rule Three, Revisited | prune (research ×0.6) · keep growing (research ×2, loud) |

## 7. Hidden pressure (Cosmic Attention)

Simulation-only (`world.hidden.att`). The page never sees its value, deltas, bars or odds; tests scan the public view and the page script. The player sees only consequences: bigger packs and the "loud" tag on choices.

| Source | Pressure |
|---|---|
| Start | 8 |
| Each escaped Tick | +10 |
| Listener finishes | +12; killed after 75%: +3 |
| Remora bursts | +5 from a loud host, +1 from a TapeHull |
| Fight with OpticalLinks | +1 |
| Fight with NeuralSwarms | +4, +1 per extra (halved with Dampers) |
| Ping | +1 |
| Gate crossing | +0.6 |
| Bold money | +0.5 a month |
| Hot yard work | +0.3 a month |
| Every month | +0.3 drift; −0.8 if the month was quiet |

Pack size = 2, +1 from month 6, +1 from month 12, +1 from month 20, +1 at pressure 30, +1 at 55. Listeners come from month 10 in half the packs, in all of them at 45+. At **100 the Eye Opens**.

## 8. Win and lose

| Ending | Trigger |
|---|---|
| **HUSH** (win) | Reach the end of month 30. |
| **Foreclosure** | Three month-ends in a row overdrawn. |
| **Panic** | Veil reaches 0. |
| **The Eye Opens** | Hidden pressure reaches 100. Never announced in advance; the player feels it as larger packs. |

Score on a win: `1000 + 60 × zero-trace fights − 80 × got away − 50 × sightings + 5 × Veil + 3 × destroyed − 40 × hulls lost`.

**Balance** (`test.mjs`, 30 seeds each, bot players):

| Player | Wins | Endings | Zero-trace fights | Got away |
|---|---|---|---|---|
| Does nothing | 33% | Eye 20, HUSH 10 | 1.4 | 7.3 |
| Basic: quiet money, cold yard, intercept | 57% | Eye 13, HUSH 17 | 1.9 | 7.2 |
| Smart: ambush on the Far deck at likely vantages, flank on contact, dodge observer windows, mine | 93% | Eye 2, HUSH 28 | 4.7 | 2.2 |
| Loud: bold money, hot yard, swarms, pings | 27% | Eye 14, Panic 8, HUSH 8 | 4.4 | 1.8 |

Loud play wins fights and banks money but tends to lose the war; that is the intended tension.

## 9. Art placeholders for ChatGPT

Every placeholder in the page is a dashed box carrying its id (`data-art` attribute), so art can drop in by id.

| Id | Where | Shape |
|---|---|---|
| ART-BRIEFING | Opening briefing card | 16:7 |
| ART-EVT_001, _005, _006, _008, _016, _021, _029 | Event cards | 16:7 |
| ART-END-HUSH, ART-END-FORECLOSURE, ART-END-PANIC, ART-END-THE-EYE-OPENS | End screen | 16:7 |
| ART-SHIP-TAPEHULL, ART-SHIP-OPTICALLINK, ART-SHIP-NEURALSWARM | Fleet tab portrait | square |
| ART-PARASITE-TICK, ART-PARASITE-REMORA, ART-PARASITE-LISTENER | Intel codex | square |
| ART-YARD | Yard tab | 16:7 |
| ART-FRONTIER-RELIQUARY | Gate tab | 16:7 |
| ART-EARTH-MARKETS | Earth tab | 16:7 |

The 3D view itself still uses simple shapes (diamonds, hexagons, dots, a shaded moon); models and textures come with the Unity view.

## 10. Layout

Portrait on phones: 3D view on top (52% of height), tabs and panel below. Landscape at 900 px and wider: 3D view fills the left, a 440 px panel on the right. Deduction is drawn in the same 3D view at every zoom (lanes, vantage rings, echo clouds), not a flat radar.

## 11. Determinism and the C# port

A run is (seed, command log). Commands are tick-stamped and applied at once, which is identical to applying them at the start of that tick in a replay. Only + − × ÷ and square root touch sim numbers; sine is a polynomial; longitude is found by scanning whole degrees; randomness is a counter hash. Rewind rebuilds a prefix of the log. The tests check the same hash in a fresh process. The port to `Orbit.Sim` (32.32 fixed point) on `claude/unity-rtwp-foundation` should copy `campaign.js` table by table.

## 12. New design decisions to confirm (Will)

1. **Far deck (48 out)** added to the lattice so hulls can sit outside the vantages. The old three decks are unchanged.
2. **Blind spot** rule (parasites stare at the moon). This is what makes flanking work; without it a flank was worse than charging in.
3. **The hive learns from escapes** and plans around remembered hull positions. Lanes are only predictable after you have let something get away.
4. **Flank on contact** fires on first contact *or* when the drums are cut, because the pack is often unseen until it arrives.
5. **Cosmic Attention thresholds**: 100 is the Eye; escapes are the main source (+10). The lore bible may want different numbers.
6. **Seven packs in 30 months**, one at a time. More would crowd a phone session.
7. Event ids reuse the lore's EVT numbers but the text and costs here are mechanics placeholders.

## 13. Playtest changes, 19 Dec 2026

From the bot playtest (doing nothing won 34% of campaigns, no hull was ever lost, 40 to 57 auto-pauses per campaign, same events every seed):

- **Ticks shoot back.** A Tick stings any hull it can see within 16 out (one hit per 2.5 s, 50% chance, 1 damage). Hulls in its blind spot are never stung, so ambushing from outside matters and sitting in view costs hulls. Remora bite raised from 0.4 to 0.7 hull a second.
- **OL-1 starts on Hold**, not Intercept, so the starting fleet does not fight well on its own.
- **Packs grow earlier:** +1 from months 6, 12 and 20 (was 9 and 18).
- **Fewer auto-pauses** (see section 1). Contacts, escapes, latches, research, yard and fight-over messages are toasts now.
- **Events shuffled** per seed (section 6).
- **Panic beats HUSH**: Veil at 0 on the last month-end is now a loss (it used to count as a win).

Bot sweep after the changes (30 seeds): doing nothing wins 0% (was 33%), basic play 40% (57%), careful play 87% (93%), loud play 3% (27%). Careful play now loses about 2.4 hulls a campaign.

### Round 2 (19 Dec): reading the lanes

Packs now carry a habit. Each wave drifts sideways (east or west) as it comes in, and keeps that way: a pack drifting east usually takes the east swing, one coming in high north usually dives over the north pole. The hive's lane cost is exposure (as before) + habit (drift and height) + a little noise. The page reads drift from a public **echo track** (one averaged buoy fix per pack per sweep) and height from the echo centre, so the read firms up as the pack closes and sharpens with two buoys. Only a **strong** lane gets violet cells in the Fleet grid.

Bot sweep (30 seeds): careful play wins 83%, a tour bot that only guards violet lanes 93%, the same careful bot guarding the *wrong* (weak) lanes 53%, no flanking 73%, basic 43%, doing nothing 0%. When a strong lane is called it is right about 9 times in 10.

ChatGPT art wired in (cropped from chatgpt/orbit-review, files in prototypes/art/): fleet-sheet portraits for TapeHull (TH-3 sheet), OpticalLink (OL-1), NeuralSwarm, Tick, Remora, Listener; the HUSH and The Eye Opens endings; Set the Ambush (flank lesson) and the Remora painting (fight lesson).
