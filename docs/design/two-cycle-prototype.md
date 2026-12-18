# Two-cycle mechanics prototype

Claude, 18 December 2026. Branch `claude/two-cycle-prototype`. Lore source: [LORE_BIBLE.md](../LORE_BIBLE.md) as of PR #3 (commit `032c9022`), section 5 "First playable test".

**Play it:** open [`prototypes/orbit-two-cycle.html`](../../prototypes/orbit-two-cycle.html) on a phone or desktop. It is one self-contained file with no network calls. Add `?seed=19` (or `#seed-19` on the hosted copy) to the address to replay the seed used in the tests below.

**Rebuild and test:** `node prototypes/claude-two-cycle/build.mjs` then `node prototypes/claude-two-cycle/test.mjs` (Node 18+).

## What is in the build

| File | What |
|---|---|
| `prototypes/claude-two-cycle/sim.js` | Deterministic simulation core. No DOM. The page and the tests run the same code. Laid out like the planned C# `Orbit.Sim` so it ports one to one. |
| `prototypes/claude-two-cycle/index.src.html` | The phone-first page. It reads only `publicView()`, the deduction and staging views and the battle's public block. |
| `prototypes/claude-two-cycle/build.mjs` | Inlines the sim into `prototypes/orbit-two-cycle.html`. |
| `prototypes/claude-two-cycle/test.mjs` | 14 headless checks (results below). |

## The two cycles as built

### Cycle 1 · one clock, four tabs

Sol, Gate, Frontier and Earth are tabs on the same cycle. Switching spends no time. An amber dot marks a tab with news.

- **Earth.** Quiet skimming (+₵100) or a Ring Platinum Rush (+₵170, VEIL −2).
- **Sol, the opening.** Pick one:
  - **Saturn yard** (₵150, 20 M from Sol stock). A fourth TapeHull is ready for Cycle 2. *Ignite now* is hot: if the published civilian forecast shows the Lisbon observer's window open, she photographs it (one human sighting, VEIL −3). *Cold start in moon shadow* is invisible, but TH-4 misses the fight.
  - **Frontier survey kit** (₵120, 30 M through the gate). Arrives next cycle, stakes a mine beside the Reliquary (+14 M of **Frontier** stock, not spendable at Saturn until shipped back) and unlocks *Expansion · Ballast Survey* (+10 M gate capacity).
- **Gate.** 40 M a cycle, shared by outbound and returning cargo. OL-1 can cross as an escort (15 M). Kit and escort together (45 M) are refused. An escort cannot also fight at Saturn.
- Mass is tracked per theatre (Sol, Frontier). Human sightings are a dated list with their status, not a meter.

### Cycle 2 · hunting two Ticks at Enceladus

1. **Deduction.** The Saturn buoy returns one echo cloud: "two Ticks, somewhere in here". An optional **active ping** resolves one Tick to a point. It adds Cosmic Attention internally, and the player is told only that "the sky heard a noise".
2. **Stage.** Each ship takes a station by **longitude** (8 × 45°, "out" = Neptune-ward, "Sat" = Saturn-ward), **latitude** (S60 to N60) and **height** (`Sub` 16, `Ecliptic` 24, `High` 34; the moon's radius is 10). A slice grid serves the thumb and the 3D view orbits and pinches. Undo and Default formation are provided.
   - **Orders.** Hold, Flank over the north pole, Flank under the south pole, and Intercept (OpticalLink only). A flank is a great-circle arc over the chosen pole to the opposite longitude. The view draws it before commitment.
   - **Optical relay.** The player makes one TapeHull the relay. The OpticalLink's beam to it is drawn amber when clear and red-dashed when Enceladus blocks it, so a bad link shows before Engage.
   - Legal stations are the same on every seed, so an unavailable station never betrays an enemy (tested).
3. **Engage locks orders.** 20 Hz, 90 s cap, seeded. In order, each step does:
   - **Sense.** Line of sight is a segment-versus-sphere test against the moon.
   - **Link.** A broken beam leaves the OpticalLink drifting on its last heading.
   - **Hive observation.** A Tick reads a hull within 30 × hull signature, or the dock within 30.
   - **Decide and move.** Arcade Newtonian motion under the moon's gravity.
   - **Fire.** Each hull fires only at what it sees itself. TapeHulls share nothing.
   - **Bite and escape.**
4. **Both sides flank.** Each Tick chooses among an east swing, a west swing, a north-pole pass and a south-pole pass. It takes the one least exposed to the hulls it can read at the start, plus a fixed per-seed tie-break. Rotating the same formation changes the hive's routes (tested).
5. **Tick rules** follow the systems draft: HP 2, fast, and after **12 s** of watching anything it bolts for the edge. Crossing the edge or surviving to 90 s counts as an escape.
6. **Replay** comes from keyframes every 0.25 s, with play and pause, 1×, 2× and 4×, and a scrub bar. A Tick's true position appears only while some hull holds contact. Otherwise only an echo shows: a buoy fix, or a last-seen point whose radius grows. The keyframes themselves carry no hidden position (tested), so orbiting the camera cannot reveal a unit.
7. **Debrief** shows losses and damage, salvage (+2 M a husk), the hive's routes, link breaks and **one research unlock** chosen by evidence:
   - A recovered husk unlocks *Xenobiology · Tick Gait Model* (echo clouds 30% tighter).
   - Otherwise a logged link break unlocks *Concealment · Relay Mirrors*.
   - Otherwise the battle unlocks *Echo Calibration*.

   The outcome line never claims to know what the hive heard.
8. **Restage on the same seed** re-runs with new orders. A table compares every run on that seed, and a ✓ marks each run that was re-run and matched hash for hash. **Accept** then presents the next decision: reinforce Saturn or send an expedition, with the gate capacity.

### Hidden pressure

Cosmic Attention (ATT) exists only in `state.hidden` and in the battle's `hidden` block. The internal costs are:

| Cause | Internal ATT |
|---|---|
| Bold funding | +0.5 |
| Hot ignition | +0.3 |
| Gate crossing | +0.6 |
| Ping | +1 |
| OpticalLink deployed | +1 |
| Each escape | +3 |
| Drift | +0.3 a cycle |
| Quiet cycle | −0.8 |

A test checks that no field named `att`, `attention`, `pressure` or `hidden` appears in any view the page reads, and that the page script never touches hidden state. No tooltip, replay or debrief shows a value, a delta or a bar.

## Test results (`node test.mjs`, seed 19)

All 14 checks pass. Seed 19 was picked because the Lisbon window is open and the Ticks split over both poles.

| Check | Result |
|---|---|
| Opening A, Saturn yard, ignite now | ₵388, Sol 40 M, VEIL 93.5, **1 sighting**, 5 hulls at Saturn. Default battle: 1 kill, 1 lost at the edge (23.8 s). End: Sol 42 M, *Tick Gait Model*. |
| Opening A2, yard, cold start | No sighting, VEIL 96.5, but only 4 hulls for the fight. |
| Opening B, survey kit | ₵424, Sol 30 M, **Frontier 14 M**, no sighting, *Ballast Survey*. Default battle: 1 kill, 1 lost (22.75 s). Next gate capacity 50. |
| Gate limit | Kit + escort refused. An escorting OL-1 is absent from the Saturn fight. |
| Identical commands twice | Same hash in-process (`e23d6bac`) and from a separate Node process. Full results deep-equal. |
| Two flank orders, one seed | OL-1 at 90°/Eq/High. **Over the north pole: both Ticks destroyed, zero trace (19.6 s).** **Under the south pole: Tick B escapes at 25.05 s.** The hive split, A over the north pole and B under the south pole, so the north arc caught B on its way out and the south arc arrived behind it. |
| The hive flanks | 4 rotated copies of one formation produced 2 different route pairs. |
| Moon breaks links | An OL-1 opposite its relay shows BLOCKED at staging and logs a break. |
| Hidden values | None in any public view. The sim still tracks ATT internally. |
| Replay privacy | 92 keyframes. 67 Tick entries are echoes only. |
| Cap | Longest of 100 adversarial battles: 632 of 1,800 steps. |
| Trig | Polynomial sine within 1e-12 of `Math.sin` over ±720°. |

Aggregates over 300 seeds, OL-1 at 90°/Eq/High (zero trace = no Tick escaped):

| Opening | Hold | Flank N | Flank S | Intercept |
|---|---|---|---|---|
| Yard | 20% | 79% | 74% | 86% |
| Survey | 10% | 67% | 68% | 79% |

The default formation scores 55% zero trace with the yard and 41% with the survey kit. All ships on the equator score 72% and 67%. The survey kit costs about 10 to 15 points of zero-trace rate in this fight. It buys 14 Frontier M, +10 gate capacity, ₵36 more in hand and no sighting risk.

## Trade-offs and open questions for Will

1. **A browser page instead of Unity.** There is no Unity project yet, and a phone can open this today. The sim mirrors the architecture so it ports to C# `Orbit.Sim` with `Fix` 32.32. Determinism here relies on IEEE double +, −, ×, ÷ and √ (exact in every engine) plus a polynomial sine. One `Math.atan2` picks the Ticks' heading. Its result is rounded to a whole degree, but it should go in the port.
2. **Intercept beats a planned flank on average.** A flank wins when the hive splits (seed 19). Flanks need a reason to exist beyond the OpticalLink, such as slingshot speed (Cold Propellant), or TapeHulls ambushing from the far side.
3. **Ticks never destroy a hull.** They are scouts. The debrief shows damage, but losses will come with Remoras and later archetypes.
4. **The hive reads the starting formation.** That makes flanking two-sided and legible. It also means the hive "knows" where hulls are before contact. Low-signature TapeHulls count for less, which keeps the quiet path meaningful.
5. **Battles last 10 to 30 s,** well inside the 90 s cap. That suits a phone. Listeners (a 40 s signal) will use more of the cap.
6. **Research unlocks are free here.** The lore says evidence opens research and money makes it useful. A ₵ cost per unlock is the next step.
7. **The hot yard's sighting is all or nothing** on a published forecast window. Independent corroboration turning curiosity into a discovery is not modelled yet.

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
11. **Prototype ownership.** AI-GUIDE assigns browser prototypes to Gemini. This one is Claude's mechanics testbed, so it sits under `prototypes/claude-two-cycle/`.
