# Real-time-with-pause mechanics prototype

Claude, 18 December 2026. Branch `claude/two-cycle-prototype`. Lore source: [LORE_BIBLE.md](../LORE_BIBLE.md) as of PR #3 (commit `032c9022`).

> **Rework (same day).** Will asked for real time with pause, Stellaris-style, with 3D space as the main view. The first, turn-based version is in this branch's history (commit `4a0d49f`). Everything below describes the real-time version.

**Play it:** open [`prototypes/orbit-two-cycle.html`](../../prototypes/orbit-two-cycle.html) on a phone or desktop. It is one self-contained file. Add `?seed=2` (or `#seed-2` on the hosted copy) to get the seed used in the tests.

**Rebuild and test:** `node prototypes/claude-two-cycle/build.mjs`, then `node prototypes/claude-two-cycle/test.mjs` (Node 18+). `SEED=n` picks another seed.

## How it plays

- **One clock.** It runs at 20 Hz of game time. A month lasts 15 s at 1×, so one second is two days.
  - **Run, Pause** (or the space bar) and **1×/2×/4×** sit on the 3D view.
  - Alerts **auto-pause** the game: first echoes, "Ticks closing", contact, link break, kill, escape, sighting and engagement over. Auto-pause can be turned off.
  - The economy, the yard, gate crossings, the Frontier mine, the hive's approach and the fight all share this clock.
- **The 3D view is the main screen.**
  - Drag to orbit, pinch or scroll to zoom, and tap a ship to select it. **Moon** and **Approach** buttons jump the camera between close and far.
  - The view shows Enceladus (lit, with the dock under the south pole), Saturn and its rings towards −x, and the edge of the engagement volume.
  - It also shows ships, planned routes (dashed ochre), optical links (amber when clear, red-dashed when blocked) and buoy echoes (violet clouds that tighten as the Ticks close).
  - A Tick appears as a red contact only while a hull sees it.
  - Rendering interpolates between 20 Hz sim states at the display rate. The sim costs about 0.1 ms per game second in Node.
- **Tabs under the view.**
  - **Fleet:** ship chips, a station grid (longitude × latitude, per deck), orders and the relay. It also holds intel and the ping, and after the fight the debrief, replay and rewind.
  - **Saturn:** the yard, worked hot or cold, the observation forecast and the human sightings.
  - **Gate:** the monthly manifest, the survey kit and the OL-1 escort.
  - **Frontier:** the mine and research.
  - **Earth:** the funding stance.
  - **Log:** everything that has happened.

### The opening, in real time

- **Saturn yard** (₵150, 20 M). Hot work builds the yard in 20 s and lays TH-4 in 25 s more. Cold work in the moon's shadow is 3× slower.
  - The forecast says when the Lisbon observer's window opens and closes.
  - Hot work while the window is open gives one sighting and VEIL −3.
  - Waiting the window out, or working cold, avoids it. That held on 100 of 100 seeds.
  - You can switch between hot and cold at any time.
- **Frontier survey kit** (₵120, 30 M). It takes 30 of the gate's 40 M this month and crosses in 60 days.
  - On arrival it stakes a mine (+7 Frontier M a month) and unlocks *Expansion · Ballast Survey* (+10 M gate capacity).
  - OL-1 can cross as an escort (15 M), but not in the same month as the kit.
- **Earth.** Quiet (+₵100 a month) or the Ring Platinum Rush (+₵170, VEIL slips). Upkeep settles monthly.

### The hunt at Enceladus

1. **Echoes, around month 1.** Two Ticks start about 420 out and cruise in. The Saturn buoy's fixes carry an error that shrinks with range, so the cloud tightens as they come. An optional **active ping** pins one Tick for a moment. It costs internal attention: the sky heard a noise.
2. **Staging, while they come.** Ships fly to the stations you pick in real time, so repositioning takes time. TapeHulls are slow. Orders are:
   - Hold.
   - Flank over the north or south pole. The ship swings over the pole and comes down on the longitude of the nearest thing the fleet knows about.
   - Intercept (OpticalLink only).
3. **"Ticks closing" (r 170) auto-pauses.** This is the last chance to reposition TapeHulls.
4. **Drums cut (r 110).** This is the real-time form of "lock orders at Engage". TapeHulls refuse new orders and fly their last programme. OpticalLinks still take orders, but only while the beam to the relay holds. Pausing never changes the outcome.
5. **The hive flanks too.** At r 130 each Tick reads your formation and takes the least-exposed approach: an east swing, a west swing, a north-pole pass or a south-pole pass. After 12 s of watching, a Tick bolts for the edge at r 150. Battle rules are otherwise as in the first version: line of sight past the moon, each hull fires only on what it sees, and Ticks bite at close range.
6. **Debrief** shows losses and damage, salvage, the hive's routes, link breaks and one research unlock chosen by evidence. It also offers:
   - **Watch replay.** Keyframes of what the fleet knew, never a hidden position.
   - **Rewind to before contact.** This re-runs the seed and your command log to 30 s before the alert, so you can try different orders against the same hive.
   - **The next decision:** reinforce Saturn or send an expedition.
   - A table compares every attempt on the seed. Each attempt is re-verified hash for hash from scratch.

### Determinism and the C# port

- A run is **(seed, command log)**. Commands are `{ t: tick, type, … }`.
- A tap while paused applies the command at the current tick, which is identical to replaying the log (tested).
- Saves, replays and rewinds are all "re-run the log". A rewind to tick T followed by a continued run equals one straight run (tested).
- This maps directly onto the architecture's `CommandQueue` and `CycleRunner`, with `step()` as the 20 Hz tick.
- Only +, −, ×, ÷ and √ touch sim numbers. Sine is polynomial, and `atan2` has been removed. The C# port swaps in `Fix` 32.32.

### Hidden pressure

Cosmic Attention exists only in `world.hidden`. These raise it internally:
- bold funding
- hot work
- each crossing
- a ping
- an OpticalLink present when the drums are cut
- each escape
- monthly drift.

A quiet month lowers it. A test scans everything the page reads for `att`, `attention`, `pressure` or `hidden`. Another test checks that no Tick position reaches the page without a contact or a ping, on every tick of a full run.

## Test results (`SEED=2 node test.mjs`)

All 17 checks pass. Seed 2 has an open observer window, and its two flank orders end differently.

| Check | Result |
|---|---|
| Yard, hot | Over by month 7. ₵664, Sol 44 M, **1 sighting** (VEIL 96), TH-4 delivered. Both Ticks killed. |
| Yard, cold | No sighting (VEIL 99). TH-4 still being laid when the fight ends. Both Ticks killed. |
| Survey kit | ₵712, Sol 34 M, **Frontier 28 M**, *Ballast Survey*, no sighting. Both Ticks killed. |
| Sighting timing | Over 100 seeds, hot work from day 1 was seen 73 times. Starting after the window closed was seen 0 times. |
| Gate | Kit and escort together are refused within one month. The escort is allowed next month. |
| Same log twice | Same hash in-process (`454d3cad`) and from a separate Node process. The worlds are deep-equal. |
| Pause independence | An order given live while paused at the alert gives the same world as the logged replay. |
| Rewind | Replaying a prefix and continuing equals one straight run. |
| Two flank orders, one seed | OL-1 at 90°/Eq/High, ordered at the "Ticks closing" alert (73.6 s). **Over the north pole:** one kill, Tick A escapes at 122.95 s, because the hive switched A to the west swing. **Under the south pole:** both killed by TapeHulls, zero trace. |
| Hive flanks | 4 rotated copies of one formation drew 3 different route pairs. |
| Drums and beams | TapeHull orders are refused after the drums are cut. A blind OL-1 refuses orders. |
| Hidden values | None in any public view. The page script never touches hidden state. |
| Information | Across a full run, 3,533 Tick-ticks were shown only as echoes or nothing. No leak. |
| Performance | 0.06 ms per game second in Node. |

The OpticalLink's order, given at the "Ticks closing" alert, across 200 seeds (zero trace = no Tick escaped):

| Order | Kills | Zero trace |
|---|---|---|
| Hold | 0.77 | 15% |
| Flank N | 0.34 | 4% |
| Flank S | 0.54 | 8% |
| Intercept | 1.54 | 61% |

The default formation, with no orders at all, scores about 50% zero trace.

## Trade-offs and open questions for Will

1. **Flanks are weak in real time.** Ordered at the alert, a flank commits the interceptor early. The hive reads the gap and routes around it, as designed. Intercept dominates. Flanks probably want a timed trigger, such as "flank on contact", or a speed bonus from slingshot research.
2. **Drums cut at r 110** is my real-time translation of "lock orders at Engage". It keeps the TapeHull and OpticalLink identities: rigid against adaptive, with the beam as the leash.
3. **The yard barely changes this fight.** TH-4 rolls out at the south pole and the hive usually avoids it. The yard's value shows up later. The survey kit's Frontier mass and gate capacity show up at once.
4. **The 3D view is canvas 2D with its own projection.** It is light, smooth and has no dependencies, but has no lighting, models or bloom. The Unity port brings the real look.
5. **Ticks still never destroy a hull,** and research unlocks are still free.

## Conflicts between existing docs and the new lore

The lore bible wins. These need reconciling in the older docs, and I have not edited any of them:

1. **ATT shown to the player.** The README, the architecture doc (§1.3 "four gauges") and the systems draft present ATT as a visible gauge. The lore makes it simulation-only. The architecture's `ISimReadModel` and `BattleResult.attentionDelta` need a filtered player read model. Event `trigger.attention` in AI-GUIDE is fine internally, but previews must not show it.
2. **Ping.** The architecture says ATT +1. The systems draft says ATT +2 and "reveals every pack". The lore says it resolves one location. The prototype resolves one Tick and costs +1.
3. **Staging lattice and moves.** The architecture keeps the 4 × 3 × 4 lattice, chess move archetypes and a planet that orbits and pulls ships each cycle. The lore wants longitude, latitude and height around an anchor, with continuous motion after Engage. The prototype drops the chess moves and the step-wise wells and keeps the three decks.
4. **Optical relay.** The architecture links to "the flagship" and the systems draft to "its relay". The prototype uses a player-chosen TapeHull relay, which makes the link a staging decision.
5. **Strategic map.** The architecture's `SimState` has seven sectors and one Mass pool. The lore needs two theatres (Sol and Frontier), a two-way gate with a shared capacity, mass bound to its location, cargo in transit, human sightings and dated memories. None of these exist in `SimState` yet.
6. **Research.** The systems draft buys R&D with ₵ and cycles. The lore opens research through field evidence.
7. **Location VEIL costs.** The systems draft charges VEIL for battles at Mars and Earth-Moon. The lore makes observation windows and independent sightings the mechanism. The two can coexist, but the window model should lead.
8. **Starting buoys.** The systems draft starts with buoys at Saturn and Jupiter. The prototype has only Saturn, per the lore's test.
9. **Tick observation time.** The systems draft says 10 s. The prototype uses 12 s after tuning.
10. **Who oversaw the armada.** Will's canon: the armada is entirely AI-run, a secret human body once oversaw it, and its last informed member has died. The lore bible (the Board and the Last Briefing) and the README agree. The systems draft still notes superseded "founders vanished" wording.
11. **Turn-based cycles.** The README, the architecture doc (the cycle tick) and the systems draft describe turns. Will now wants real time with pause. This prototype keeps their numbers per month and runs everything on one clock.
12. **Prototype ownership.** AI-GUIDE assigns browser prototypes to Gemini. This one is Claude's mechanics testbed, so it sits under `prototypes/claude-two-cycle/`.
