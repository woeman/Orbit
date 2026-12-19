# Moving Orbit to Unity: real time with pause

Claude, 18 December 2026. Branch `claude/unity-rtwp-foundation`. Builds on [ORBIT_Technical_Architecture.md](../ORBIT_Technical_Architecture.md) and the browser prototype on `claude/two-cycle-prototype`.

## What Will asked for

- **Real time with pause**, like Stellaris, not turn-based.
- **A Stellaris-style 3D space view**: you look at the system and its moons in 3D and move the camera freely.
- **Really smooth on his phone** (iPhone and Android). Not a Steam game.
- **Both at once**: the browser prototype is reworked to real time with pause in its own thread, and the game itself moves to Unity here.

## The plan in one picture

```
 player taps (pause, speed, orders)          real time, 60 to 120 fps
            │                                          ▲
            ▼                                          │
  ICommand stamped with a tick             Orbit.View: interpolate between
            │                              the last two ticks, draw 3D space
            ▼                                          ▲
 ┌──────────────────────────────┐                      │
 │ SimClock (pause, 1×, 2×, 4×) │── N fixed ticks ──► Orbit.Sim (plain C#, fixed point)
 └──────────────────────────────┘    per frame         strategy + battles, one timeline
```

1. **One clock for everything.** The sim always advances in fixed 20 Hz ticks. Pause runs zero ticks; 2× and 4× run more ticks per real second. A tick never changes size, so 4× gives exactly the same game as 1× (tested).
2. **The view interpolates.** Ships are drawn between the last two ticks, so motion is smooth at 60, 90 or 120 fps while the sim only does 20 steps a second. This is what makes it feel smooth on a phone without spending battery on simulation.
3. **Orders are commands stamped with a tick.** The player can pause and order any ship; the order applies at the next tick. A battle or a campaign is reproduced exactly by its seed plus its command list, which is also the save format (tested).
4. **The sim stays plain C# with no Unity in it** (`Orbit.Sim`, `noEngineReferences`). It uses 32.32 fixed-point maths, so the same seed plays the same on every phone. It can be tested and balanced from a terminal with `dotnet` (see below).

### What changes from the architecture doc

The architecture doc was written for a turn-based game. Under real time with pause:

| Was | Now |
|---|---|
| §1.2 `CycleRunner.Advance` runs once when the player ends a cycle | The strategic layer ticks continuously. A **cycle becomes a calendar pulse** (like Stellaris's monthly pulse): income, upkeep, drift and the gate's capacity are paid out on the pulse, while fleets, cargo and threats move every tick. |
| §2.2 Battle orders locked at Engage, result decided before the first frame, then replayed | **Battles run live in the same clock.** Pause, re-order a hull, resume. Staging on longitude, latitude and deck still sets where ships start. |
| §4 `GameLoop` calls the sim when a cycle ends | `GameLoop` feeds real time to `SimClock` every frame and runs the ticks that are due. |
| §5 "battle sim runs before playback" | The battle sim runs inside the frame: measured at about 12 µs a step here, so even a phone ten times slower spends well under 1 ms a frame on it. |

Cosmic Attention stays simulation-only: it is `internal` in `Orbit.Sim`, so the view and UI assemblies cannot read it at all (tested).

### Open design questions for Will

These came out of the switch and are creative calls, not technical ones:

1. **How long is a cycle in real time?** Stellaris pulses monthly and a month passes in a few seconds at normal speed. A starting suggestion: one cycle is about 60 s at 1×.
2. **Does the game auto-pause** when a battle starts, a Custodian Event arrives, or an OpticalLink loses its beam? Stellaris lets players choose. The Unity slice already pauses when the phone app is backgrounded and when a battle ends.
3. **Restage on the same seed** was the prototype's way to learn a fight. With live orders it could stay as a training option or go.

## The 3D space view (Stellaris-style)

- **Free camera:** one finger orbits, two fingers pinch to zoom and drag to pan; mouse equivalents in the editor. Smoothed so it glides rather than jumps.
- **Zoom levels, later:** Sol system map (planets, the gate, cargo in transit) ⇄ a moon theatre (the battle). Zooming into a moon where a fight is happening opens the fight in place, without a separate battle screen, the way Stellaris zooms from galaxy to system.
- **What the player sees is only what the fleet knows:** contacts are solid, echoes are rings that grow with age, and the buoy's deduction cloud shows before first contact. The view never receives a hidden position.
- Placeholder visuals now are smooth primitives (no cubes) in the palette from the architecture doc, plus deck rings and the escape edge drawn as lines. ChatGPT's art replaces them without touching the sim.

## Smooth on phones

| What | How |
|---|---|
| Frame rate | `Application.targetFrameRate` set to the display's rate (60 to 120 Hz), vsync off; 20 Hz sim with interpolation. |
| Build | IL2CPP, ARM64, URP with a mobile asset (MSAA 4×, no HDR, short shadow distance). Set by the menu command below. |
| GPU | One directional light (the Sun), instanced ships, one material per hull family, budget in architecture §5. |
| CPU | Fixed-point sim with no per-step allocation in the hot loop (strings only for log lines). |
| Interruptions | A phone call or app switch pauses the game; after a hitch the clock catches up at most 8 ticks and drops the rest instead of stuttering. |
| Check | Profile a development build on a mid-range Android phone and an iPhone against architecture §5 (roadmap M5). |

## What is built on this branch

| Path | What |
|---|---|
| `Assets/_Orbit/Scripts/Sim/Core/` | `Fix` (32.32), `FixVec3`, `FixMath` (deterministic sin, cos, atan2, sqrt, line of sight), `SimRng` (SplitMix64 streams), `StableHash`, `SimClock` (pause, 1×, 2×, 4×). |
| `Assets/_Orbit/Scripts/Sim/Battle/` | The Enceladus Tick hunt ported from `sim.js`: same step order, staging lattice, hive routing, optical links, buoy echoes, observation and flight, research by evidence. New: live orders by tick-stamped commands. |
| `Assets/_Orbit/Scripts/View/` | `GameLoop`, Stellaris-style `OrbitCameraRig`, `BattlePresenter` (interpolated 3D), placeholder visuals, an input shim for touch and mouse. |
| `Assets/_Orbit/Scripts/UI/` | `OrbitBoot` (press Play in any scene and the slice builds itself) and a first-pass phone HUD: play and pause, 1× 2× 4×, fleet list, orders for the selected hull, battle log, debrief. |
| `Assets/_Orbit/Scripts/Editor/` | Menu `Orbit > 1. Install packages` (also offered on first open) and `Orbit > 2. Configure for phones`. |
| `Assets/_Orbit/Tests/EditMode/` | NUnit tests for the Unity Test Runner. |
| `Tools/Orbit.SimCheck/` | Headless checker: `dotnet run -c Release --project Tools/Orbit.SimCheck` compiles the same sim files without Unity. |

Not yet ported: the campaign layer (cycles 1 and 2, the gate, the Frontier, sightings). It is being reworked to real time with pause in the browser prototype thread, so it is ported once that settles, rather than twice.

### Headless results (`Tools/Orbit.SimCheck`, 10 of 10 pass)

| Check | Result |
|---|---|
| Fixed-point maths | Worst error against doubles: sin 4.5e-9, atan2 1.5e-7°, sqrt 1.2e-10. |
| Determinism | Same setup twice gives the same hash. |
| Live order | Ordering OL-1 to flank north 3 s in changes the fight (2 kills becomes 1 kill and 1 escape on seed 19), and replaying the recorded command reproduces it hash for hash. |
| Speed | 1× at 60 fps and 4× at 30 fps give the same hash, with an order at the same tick. A paused clock runs no ticks. |
| Hive flanks | Rotating one formation four ways gives two different route pairs. |
| Optical link | An OpticalLink behind the moon from its relay logs a break. |
| Hidden state | No public member of `Orbit.Sim` mentions attention; the sim still tracks it internally. |
| Balance parity with the JS prototype, 300 seeds, OL-1 at 90°/Eq/High, zero-trace rate | Hold 20% (JS 20%), Flank N 77% (79%), Flank S 72% (74%), Intercept 82% (86%). |
| Cap and cost | Longest battle 668 of 1,800 steps; about 12 µs a step. |

Per-seed results differ from the JS prototype because the random streams differ (SplitMix64 here, a 32-bit hash there); the rules match, which the 300-seed rates show. Seed 19 with the default formation gives 2 kills here and 1 kill plus 1 escape in JS.

## Alignment with the Deduction screen spec

Will accepted the suggestions below on 18 December 2026 (a lens on the live map with auto-pause on new contacts; and, from a later voice call, **3D for the Deduction view**). Will shared [deduction-screen-spec.md](deduction-screen-spec.md) on 18 December 2026 (copied into this folder). What already matches, what the Unity plan adopts, and where the two clash.

**Already matches**

- Attention is `internal` to `Orbit.Sim` and visible only to tests, so `Orbit.View` and `Orbit.UI` cannot compile a reference to it (spec §9). The battle result has no attention field; the internal delta is separate (spec conflict 3).
- The public API is scanned for the spec's banned words (attention, awareness, threat level, danger, risk, discovery) as well as the prototype's (`Tools/Orbit.SimCheck`, "hidden state stays hidden").
- The ping resolves one location (spec §5, conflict 1). The battle already takes pinged Ticks as exact contacts at the start.
- Sim commands are stamped and replayable, so `PingCmd` fits as is. The spec's notebook commands (pins, assumptions, archive) are saved beside the sim, outside `SimState`, so they cannot change outcomes.
- The view only shows echoes, contacts and the deduction cloud, never a hidden position.

**Adopted into the plan (step U3)**

- `Orbit.Sim.Threat`: an `ObservationLog` of dated records, a `DeductionSnapshotBuilder` that reads only that log, and the `DeductionSnapshot` read model from spec §9. The view gets the snapshot, never `SimState`.
- The spec's leak test: two campaigns with identical records and different hidden Attention must produce byte-identical snapshots and battle records.
- Echo ageing, deaf buoys and memory retirement run on the calendar pulse (a cycle).

**Conflicts for Will to settle**

1. **A phase or a lens?** The spec makes Deduction a screen you pass through each cycle before staging (Stage ▸). Under real time with pause there is no between-cycles moment. Suggestion: Deduction becomes a lens on the live map, like Stellaris's map modes, and the game can auto-pause when a new contact group is heard.
2. **Flat scope or 3D space?** Settled by Will (18 Dec 2026): **3D.** The spec's flat phosphor scope is not built. Its records draw in the 3D map at every zoom level: echoes as amber phosphor shells that fade with age, candidate lanes as glowing 3D paths weighted by support, coverage as range shells, and moon and planet shadow cones as dim hatched volumes marked UNWATCHED. The spec's look (phosphor amber, fading ghosts, slow cosmetic sweep, CRT vignette) carries over as the lens's styling, and the signal trail becomes an outward 3D path from Sol. The spec's touch rules still apply: tap a contact chip to fly the camera to its group, tap a lane to pin it, and pinch is never required.
3. **Portrait or landscape?** Settled by Will (18 Dec 2026): **portrait on phones, landscape on desktop.** `Orbit > 2. Configure for phones` sets iOS and Android to portrait and desktop to a resizable 1600 × 900 window. The HUD picks its layout from the screen's shape (fleet row and orders in the thumb zone in portrait, side columns in landscape) and keeps clear of the notch. The camera widens its field of view in portrait.
4. **Battle's Read step and head start.** The spec's pinned lane becomes the starting cloud and unpinged groups keep an obscured head start. The ported battle has the deduction cloud but no head start yet. It comes with U3.

The spec's art asks were not commissioned from this thread.

## What Will needs to do

1. **Free up about 25 GB** on the Mac for Unity and its build tools.
2. **Install Unity Hub**, then **Unity 6.7 LTS** with **iOS Build Support** and **Android Build Support** (including the Android SDK, NDK and OpenJDK it offers). The free Personal licence is enough.
3. For iPhone: **Xcode** from the App Store and your Apple ID (free for your own phone; the paid developer programme is only needed for TestFlight or the App Store).
4. In Unity Hub: **Add project from disk** and pick the `Orbit` folder checked out on `claude/unity-rtwp-foundation`. Open it with Unity 6.7.
5. When it asks, click **Install** (URP, Input System, Test Framework). Then run **Orbit > 2. Configure for phones**, open `Assets/_Orbit/Scenes/Battle.unity` and press **Play**.
6. Unity will generate `.meta` files and `ProjectSettings/`. Those need committing once; tell Claude and it will do it, or commit them on the branch.

Claude cannot run the Unity editor in its cloud workspace, so the C# under `Assets/_Orbit/Scripts/View`, `UI` and `Editor` has been written against Unity 6 APIs but not yet compiled by Unity. The sim under `Sim/` is compiled and tested. If the editor shows compile errors on first open, send a screenshot of the Console.

## Next steps

| # | What | Who |
|---|---|---|
| U1 | Open the project, fix any first-compile issues, commit `.meta` and settings | Will opens it, Claude fixes |
| U2 | First phone build (Android is quickest; iPhone through Xcode) and a profile against the budget | Will runs, Claude tunes |
| U3 | Port the real-time strategic layer once the browser prototype settles: the calendar pulse, the gate, the Frontier, sightings, Custodian Events | Claude |
| U4 | JSON importer for Gemini's balance, ship and parasite data; replace `BattleTuning` constants | Claude |
| U5 | Swap placeholders for ChatGPT's Saturn, Enceladus, hulls and Ticks; nebula sky; colour grade | ChatGPT art, Claude integration |
| U6 | UI Toolkit CRT HUD replaces the IMGUI first pass | Claude, from Gemini's mockups |
