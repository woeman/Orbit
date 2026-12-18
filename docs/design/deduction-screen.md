# ORBIT · Deduction screen (design spec)

Version 0.1, 18 December 2026. Spec only: nothing here is built. Mechanics are built in Will's separate Orbit project.

Sources: `docs/LORE_BIBLE.md`, `docs/ORBIT_Systems_And_Narrative.md` and `docs/ORBIT_Technical_Architecture.md` as they stand on `chatgpt/orbit-two-skies` (the newest lore bible, with "What the Custodian knows" and "One cycle"); look from Gemini's `prototypes/battle/variant-b-radar-scope.html` on `gemini/battle-prototypes`; palette from `docs/art/STYLE_GUIDE.md`. Where this spec and the lore bible disagree, the lore bible wins.

## Key ideas (the short version)

1. **Two questions, never mixed.** *Where are they coming from?* can be estimated from buoys. *What do they know about us?* can never be estimated, only argued. The screen has one half for each.
2. **The scope answers "where".** A phosphor radar of the theatre. Echoes fade with age. Candidate approach lanes glow brighter when more evidence supports them. No percentages unless the evidence truly supports one.
3. **The board answers "what do they know".** Each anomaly comes with several authored explanations, always at least one harmless and one frightening. The player pins evidence for and against. The game never says which is true.
4. **Memories are not sensor reports.** Remembered futures are cream, dashed and dated ("MEMORY · 2240"). When an intervention breaks their assumptions they are retired, never deleted.
5. **The ping is a visible trade.** It resolves one location. The player can see exactly what it costs: that buoy goes deaf next cycle, and the ping joins the player's own signal trail for good. What the hive makes of it is never shown.
6. **Attention never reaches the screen.** Not as a number, a bar, a colour, a sound, a sweep speed or a word. The view layer cannot even read it.

---

## 1. The player's goal on this screen

Before battle staging, decide:

- **Where each inbound pack is most likely coming from**, so the fleet is staged against a reasoned guess rather than a revealed answer.
- **Whether that guess is worth a ping.** Certainty for one location, paid for in silence.
- **What story to act on** about what the hive may have noticed: an anomaly argued over with evidence, held as a working assumption the player chose, and free to change.

A good Deduction phase ends with: a pinned lane per contact group, a ping spent or deliberately held, and the player's own reading of the latest anomalies. It should take under a minute on a quiet cycle and two or three on a busy one.

## 2. Inputs and how each is drawn

Every input is an **observation record**: something the Custodian's own instruments, memory or battles actually logged, with a date. The screen is built only from these records.

| Input | What it is | How it is drawn |
|---|---|---|
| **Buoy echo** | A passive return from a listening buoy: a bearing arc (one buoy) or a smaller zone (two buoys). With Deep Listening I, a class hint. | Amber phosphor smear on the scope. Brightest the cycle it is heard, then fades over 3 cycles to a ghost outline with its age ("+2 cyc"). One buoy gives a wedge; two give a lens-shaped overlap. |
| **Coverage and shadow** | Where buoys can and cannot hear: range rings and the radar shadow cones behind planets and moons. | Dim sepia hatching for unwatched space, labelled UNWATCHED. Shadow cones taken straight from Variant B. Absence of echoes in unwatched space is never drawn as "empty". |
| **Missing star** | A Shade's only passive sign: a background star that should be there and isn't. | A star in the starfield that blinks out and leaves a small cream ring. Logged as evidence, never as a contact. |
| **Dated memory** | A remembered future (for example the 2240 defence of Jupiter): a route, a turn, a failure the Custodian remembers. | Cream dashed overlay with a date stamp, never amber and never phosphor. Lists its assumptions ("assumes no yard at Enceladus"). Retired memories go grey with RETIRED · ASSUMPTION BROKEN and move to the archive drawer. |
| **Escape** | A parasite that left a battle volume alive. | An ochre outbound vector from the battle site, with when it left and what of ours was in its sight, and for how long ("12 s near Yard 2"). |
| **Partial transmission** | A Listener that got part of its signal out before dying or being blocked. | A short waveform strip with a hard cut and the visible fraction it reached (the Listener's progress bar is already player-visible in battle). No claim about who received it. |
| **Broken optical link** | An OpticalLink's beam cut by a moon or planet. | A severed amber line between the two hulls, the occluding body named, the length of the break, and any contacts that were in sight during it. |
| **Patrol behaviour change** | Packs changing route, timing, spacing or heading compared with earlier cycles, as seen by buoys. | Two traces on the scope: before (thin ghost) and now (solid), with a small delta arrow and the first cycle it was seen. Only for space that was watched both times. |
| **Own emission** | The player's own loud acts: pings, NeuralSwarm deployments, hot launches, gate transits, a leaked telescope plate. | The **signal trail** lens: an outward strip from Sol towards the edge of the Entity, with each emission as a dated tick moving outward each cycle. Drawn by kind (icon), all the same weight. Ticks never stop, fade or change when they pass anything. |

### Lenses on the scope

One tap on the lens chip above the scope cycles through:

1. **Approaches** (default): echoes, lanes, coverage, memories.
2. **Signal trail**: only the player's own emissions and how far they have travelled.
3. **Human sky**: the shared Human Perspective lens (what civilian instruments could see). Defined in the lore bible; this screen only borrows it.

## 3. Where: estimating approaches

For each inbound **contact group** the scope shows two to four **candidate lanes**: the plausible paths the group could take into the battle volume, worked out from its echoes, elapsed time, speed class and occlusion.

- **Support** for each lane is shown as glow and line weight in three steps (weak, moderate, strong). It comes only from the group's records.
- **Fix quality** is a plain label on the group chip: `CONTACT` (exact, after a ping), `TWO-BUOY`, `ONE-BUOY`, `BEARING ONLY`, `UNWATCHED`.
- **Numbers** appear only when the possible outcomes are enumerable and the evidence supports them (for example two lanes and a two-buoy fix might show "about 2 to 1"). Otherwise, words and glow only.
- **Pin a lane** to record a working guess. The pinned lane becomes the starting cloud in battle's Read step.
- **Rule:** lanes are computed from records alone. Two campaigns with identical records and different hidden truth must draw identical lanes (see section 8).

## 4. What they know: the explanation board

Some records raise an **anomaly**: a pattern the Custodian cannot explain from geometry alone. Example: "Three contacts turned towards the new yard at ignition." Each anomaly opens a board.

**What the board holds**

- The anomaly's evidence cards (records), each dated.
- Two to four **explanations**, authored per anomaly kind. Example kinds: turn towards an asset, route shift, new archetype sighted, timing shift, escape that saw something, partial transmission.
- Under each explanation: evidence the player has pinned **for** and **against**, and a line or two on **what would tell it apart** ("A second buoy at Neptune would date the turn"; "Move the next burn behind Titan and see whether they follow the heat").
- An optional **working assumption**: the explanation the player chooses to act on. One per anomaly, changeable any time, and labelled as the player's choice.

**Rules that stop the board leaking hidden state**

- Every explanation set contains at least one harmless reading (coincidence, an old current, a decoy working, "always there, first time watched") and at least one frightening one (it heard us, it saw Earth, the fragment was received).
- The set and its order are fixed per anomaly kind. They are never filtered, re-ordered, weighted or reworded by anything the player cannot see.
- The board shows no verdict, no confidence score, no "most likely" tag and no tally of for/against.
- The Custodian may comment, but its lines are chosen by record content and seed only. It may doubt; it may not know ("I have retained both reports").
- A new archetype that only appears on the loud path is real evidence. The board treats it like any other sighting and never says why it appeared.

**Pinning evidence** is a tap, not a drag: tap a card, tap For or Against on an explanation. A card can sit under several explanations.

## 5. The ping

Canon: an active tactical ping resolves **one location** and disturbs the silence.

**Choosing.** Select a contact group (or a lane, or a missing-star ring). The bottom button becomes **Hold to ping**. The ping is sent from the nearest powered buoy with line of sight to that spot.

**The preview card shows only what the player can see**

> PING · Contact group B, Saturn
> Resolves: this location only.
> Buoy S-1 is deaf next cycle (Saturn unwatched).
> Recorded on your signal trail.
> Cannot be undone.

Nothing about danger, risk, discovery or attention. No "are you sure?" beyond the hold.

**Committing.** Press and hold for about 1.2 seconds. The sweep stops, the scope draws a breath, one hard ring goes out. A ping is a sim command and cannot be undone.

**Result**

- A group at that spot becomes exact contacts (types and positions), loses its obscured head start in battle, and its lanes collapse to one.
- A ping at empty space says so honestly: "Nothing at that point." It still costs the same.
- A missing star pinged reveals the Shade if one is there.
- The ping appears at once as a new tick on the signal trail.

**Hidden cost.** The simulation also raises Cosmic Attention. The view never sees by how much (see conflicts, section 11).

## 6. What the results feed

| Into | What carries over |
|---|---|
| **Battle staging (Read step)** | Each group's starting cloud is its pinned lane, or the strongest lane if none is pinned. Pinged groups start as contacts; the rest start as echoes with their head start. Memories that are still valid can be toggled on as a faint dated overlay while staging. |
| **Research** | Evidence cards that qualify for a research branch carry a small tab (Concealment, Expansion, Xenobiology). Example: "Listener waveform dropped out behind Miranda" opens the Xenobiology option to plan around that shadow. Evidence opens research; money makes it useful. |
| **Next cycle** | Echoes age and fade; anomalies and the player's working assumptions persist; memories are re-checked and retired if broken; deaf buoys show their status; escapes and transmissions from this battle arrive as new records. |
| **Shadow Market** | Working assumptions may be shown beside relevant directives as the player's own note ("You are assuming they heard the yard"). They never change costs or outcomes unless Will decides otherwise (open question 1). |

## 7. Phone layout and touch (portrait, one thumb)

Reference frame 390 × 844 pt. Everything the thumb needs sits in the lower half.

```
┌───────────────────────────────┐
│ SOL | FRONTIER   CYCLE 12 · DED │  top bar: theatre switch, cycle, lens chip
│          [ lens: Approaches ]   │
│                                 │
│        ╭───────────────╮        │
│       ╱  phosphor scope ╲       │  ~360 pt circle, Sun at centre,
│      │   echoes, lanes,  │      │  log radius Mars → Neptune,
│      │   shadow cones    │      │  six buoy sectors on the rim
│       ╲                 ╱       │
│        ╰───────────────╯        │
│ [A·Neptune·1-buoy] [B·Saturn·2] │  contact chips, swipe sideways
├─────────────────────────────────┤
│ Evidence | Anomalies | Memories │  bottom sheet, drag up for full height
│  cards list…                    │
├─────────────────────────────────┤
│ [ Hold to ping ]  [ Stage ▸ ]   │  thumb zone
└─────────────────────────────────┘
```

**Gestures**

- Tap a contact chip: selects the group, the scope zooms to its sector, its lanes light up.
- Tap a lane: pins it (tap again to unpin).
- Tap a sector on the rim: zoom there. Double tap the scope: zoom out. Pinch also works, but is never required.
- Tap any mark on the scope: its evidence card rises in the sheet.
- Bottom sheet: three heights (peek, half, full). Swipe between tabs.
- Hold to ping: press and hold; release early to cancel.
- Stage ▸ ends Deduction and opens battle staging. On a cycle with nothing inbound it reads Continue ▸.

**Look**

- Variant B's mood: sepia-amber phosphor, slow sweep wedge, ghosts that fade, moon shadow cones, light CRT vignette and scanlines.
- Contacts crimson only once they are exact. Echoes amber. Memories cream dashed. Escapes ochre. The Entity's violet never appears on this screen as a gauge or wash.
- The sweep is cosmetic. Records are already decided when the screen opens; the sweep only reveals them. Reduced Motion turns it off.
- Shape and line style carry meaning as well as colour, for colour-blind players.

## 8. States and edge cases

| Situation | What the screen does |
|---|---|
| Nothing inbound | Scope still opens with trail, memories and anomalies. Button reads Continue ▸. Optional setting to skip quiet cycles (open question 5). |
| No buoys, all deaf, or unpaid hulls gone dark | Scope shows static in those sectors with LISTENING POSTS DARK. Ping unavailable, with the reason. |
| Group in an unwatched sector | Chip reads UNWATCHED: "Arrival known only at contact." No lanes drawn. |
| Ping hits nothing | "Nothing at that point." Costs still apply. Lanes for nearby groups unchanged. |
| A ping or new record breaks a memory's assumption | Memory retires with its stamp during the phase and moves to the archive. |
| Frontier | Its own scope, buoys and trail; gate transits appear on both trails. An amber badge on the inactive tab if it has contacts. |
| Too many records | Echoes older than 3 cycles collapse into the archive drawer; anomalies stay until the player archives them. |
| App closed mid-phase | Pins and notes are saved as they are made. A committed ping is already in the command queue. |
| Replay or reload | Same seed and commands rebuild the screen exactly, pins and notes included. |
| Tutorial (cycle 2) | Follows the lore bible's first playable test: two Ticks, Saturn buoy, guard the equator, go over a pole or ping. |

## 9. Data the view needs from the simulation

The view reads one snapshot built from observation records. It never reads `SimState` directly.

```csharp
namespace Orbit.Sim.Threat {
  // Built by DeductionSnapshotBuilder from ObservationLog only.
  public readonly struct DeductionSnapshot {
    public int Cycle; public TheatreId Theatre;
    public BuoyView[] Buoys;            // Id, Sector, Pos, Status (Listening/Deaf/Dark/Lost), DeafUntilCycle, CoverageCones
    public EchoRecord[] Echoes;         // Id, GroupId, BuoyIds, HeardCycle, Region (Arc or Lens), Strength (Faint/Clear), ClassHint
    public ContactGroupView[] Groups;   // Id, Sector, Fix (Contact/TwoBuoy/OneBuoy/Bearing/Unwatched), Lanes[], Pinged, Contacts[] (only if pinged)
    public LaneEstimate[] Lanes;        // Id, GroupId, Path, Support (Weak/Moderate/Strong), OddsText (null unless justified)
    public StarGapRecord[] StarGaps;    // Id, Pos, SeenCycle
    public MemoryRecord[] Memories;     // Id, RememberedYear, TextKey, Overlay, Assumptions[], Status (Valid/Retired), RetiredCycle, RetiredBy
    public EscapeRecord[] Escapes;      // BattleId, Cycle, ArchetypeSeen, ExitVector, SecondsInSight, AssetsInSight[]
    public TransmissionRecord[] Fragments; // BattleId, Cycle, FractionReached, Cut (Killed/Occluded/Completed)
    public LinkBreakRecord[] LinkBreaks;   // BattleId, ShipIds, OccluderBodyId, Start, Duration, ContactsInSight[]
    public BehaviourChange[] Changes;   // Id, Kind (RouteShift/TimingShift/Turn/NewArchetype/Spacing), Sector, Before, After, FirstSeenCycle, ObservedBy[]
    public EmissionRecord[] OwnEmissions; // Id, Cycle, Kind (Ping/SwarmDeploy/HotLaunch/GateTransit/LeakedPlate), Origin
    public AnomalyView[] Anomalies;     // Id, Kind, EvidenceIds[], Explanations[] (Id, TextKey, Discriminators[])
    public PingPreview Ping;            // Available, UnavailableReason, BuoyId, DeafCycles, Recorded = true
  }
}
```

**Commands**

- Sim: `PingCmd(theatre, target, buoyId)`.
- Player notebook (saved with the campaign but outside `SimState`, so it cannot affect outcomes): `PinLaneCmd(groupId, laneId)`, `PinEvidenceCmd(anomalyId, explanationId, evidenceId, For|Against)`, `SetAssumptionCmd(anomalyId, explanationId | none)`, `ArchiveCmd(recordId)`.

**Keeping Attention out (enforced, not just promised)**

- `SimState.Attention` becomes `internal`, visible only to `Orbit.Sim` and `Orbit.Tests`. `Orbit.View` and `Orbit.UI` cannot compile a reference to it.
- No view-facing type or field uses the words attention, awareness, threat level, danger, risk or discovery. A test scans `Orbit.View` and `Orbit.UI` for them.
- **Leak test:** run two campaigns with identical observation records but different hidden Attention. The `DeductionSnapshot` (and the battle replay data) must be byte-identical.
- Audio, music, sweep speed, vignette and colour grading may respond to records only.

## 10. Three play moments

**1. First contact (cycle 2).** The Saturn buoy hears two faint returns. Two lanes: one along the equator, one curling over Rhea's pole through its shadow cone. The memory overlay (2240) shows Ticks once used a polar line at Jupiter. The player pins the polar lane and holds the ping. In battle the cloud starts over the pole. The Ticks come in along the equator; one escapes. Next cycle an ochre escape vector appears with "11 s in sight of Yard 1", and a new anomaly card waits.

**2. The turn towards the yard.** Three contacts turned towards the new yard at ignition. A delayed fix from Neptune puts the turn six months *before* construction began. The board offers: they heard the ignition; they were coming anyway; they follow the gate's trace, not the yard; it happens in the remembered future regardless. The player pins the Neptune fix *against* the first reading and sets "they were coming anyway" as the working assumption. They still build a decoy yard, because the board's discriminator line suggests a test: burn behind Titan and see who follows. The game never says who was right.

**3. The fragment and the missing star.** Last cycle a Listener reached 76% before Miranda cut it off; the waveform card sits in Evidence with a Xenobiology tab. This cycle the Uranus packs have tightened their spacing, and a star near the Uranus approach has gone out. The player switches to the signal trail lens: last cycle's swarm deployment is a tick already well on its way outward. They hold to ping the missing star. The preview: "Buoy U-1 deaf next cycle. Recorded on your signal trail." A Shade resolves. Battle starts with it exact. A new tick joins the trail.

## 11. Conflicts found in the current docs

1. **Ping reach.** Lore bible: resolves one location. Systems doc 1.1 and 2.3: reveals every pack this cycle. This spec follows the lore bible.
2. **Ping Attention.** Systems doc says +2, architecture 2.1 says +1. Either way it stays hidden; the number needs one source.
3. **The view can read Attention.** Architecture 1.1 and 4 give the view all of `SimState` through `ISimReadModel`, name a `GaugePresenter` that could draw it, and put `attentionDelta` in `BattleResult`. Suggest splitting `BattleResult` into a view-safe battle record and internal deltas, and narrowing the read model as in section 9.
4. **Old playbook prompt.** Gemini playbook E3 ("Deduction map mockup") predates this spec; art ask 1 below replaces it.
5. **Gemini Variant B** shows Cosmic Attention ("sweeps at x% Cosmic Attention", ping "raises Cosmic Attention"). Take its look only.

## 12. Open questions for Will

1. Should a working assumption ever change anything in the game (a doctrine with costs), or stay a notebook?
2. Is "buoy deaf next cycle plus a permanent trail entry" enough of a visible ping cost, or should it also cost Shadow Capital?
3. Confirm the ping resolves one location, not every pack.
4. Show own emissions by kind only (this spec), or with how loud each was?
5. Skip the Deduction screen automatically on cycles with nothing inbound?
6. How far does the signal trail travel per cycle? A cycle has no fixed calendar length yet, and light crosses the Solar System in hours, so the trail needs a scale (light-years towards the Entity's edge, say).
7. Should Grok write the explanation sets per anomaly kind? Proposed save: branch `grok/deduction-explanations`, file `data/text/deduction-explanations.json`.

## 13. Art asks

Every Gemini prompt must say: no cubes, voxels, blocky terrain or pixel textures. No text baked into art. Never save to main; each goes through a pull request.

| # | Who | Ask | Branch | Save to |
|---|---|---|---|---|
| 1 | Gemini (Antigravity) | Clickable HTML mockup of this screen at 390 × 844, rebuilt from Variant B's look, with lenses, contact chips, bottom sheet and hold-to-ping. No Attention anywhere. Replaces playbook E3. | `gemini/mockup-deduction` | `docs/art/mockups/deduction-map.html` |
| 2 | ChatGPT | Painted scope bezel and console frame for the screen (worn brass and teal enamel, phosphor glass, lunar vault mood), phone size, empty glass. | `chatgpt/deduction-ui` | `docs/art/mockups/deduction-scope-frame.png` (1170 × 2532) |
| 3 | ChatGPT | Card frames for the eight evidence kinds (echo, missing star, memory, escape, fragment, link break, behaviour change, own emission), one PNG each, matching set. | `chatgpt/deduction-ui` | `Assets/_Orbit/Art/UI/Deduction/cards/card-<kind>.png` |
| 4 | Gemini | Icon set for the same eight kinds plus buoy states (listening, deaf, dark, lost), single-colour SVG, readable at 24 px. | `gemini/deduction-icons` | `Assets/_Orbit/Art/UI/Deduction/icons/<name>.svg` |
| 5 | ChatGPT | Concept painting "The Listening Room": the Custodian's scope console in the lunar vault, one star missing from the window. | `chatgpt/deduction-ui` | `docs/art/concepts/listening-room.png` |
