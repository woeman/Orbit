# ORBIT: Technical Architecture

Version 0.1, 18 December 2026. Owner: Claude (project lead). Source of truth for lore: [LORE_BIBLE.md](LORE_BIBLE.md).

> **Update, 18 December 2026:** Orbit is now real time with pause (Stellaris-style), not turn-based. Where this doc assumes a turn per cycle or battles decided before playback (§1.2, §2.2, §4, §5), [design/unity-migration.md](design/unity-migration.md) supersedes it. Everything else stands.

Target: Unity 6, URP, iOS and Android first. Repo conventions match Agora's Unity port: Git LFS for binary assets, URP, a decoupled C# core, one scene per mode.

The rule everything else follows: **the simulation is plain C# that knows nothing about Unity.** Unity only shows it and sends player commands in. That keeps the game deterministic, testable from the command line, cheap on garbage collection, and lets Gemini or anyone else check balance without opening the editor.

---

## 0. Assemblies and namespaces

| Assembly (`.asmdef`) | Namespace | Depends on | Holds |
|---|---|---|---|
| `Orbit.Sim` | `Orbit.Sim` | nothing (no `UnityEngine`) | `SimState`, `SimRng`, `Fix` (fixed-point), `CommandQueue`, `SimEvents` |
| | `Orbit.Sim.Economy` | `Orbit.Sim` | Shadow Capital, Mass, upkeep, Shadow Market, hijacks |
| | `Orbit.Sim.Threat` | `Orbit.Sim` | Cosmic Attention, the Veil, parasite waves, listening posts |
| | `Orbit.Sim.Protocols` | `Orbit.Sim` | HUSH, ARK, MIMIC meters and endings |
| | `Orbit.Sim.Battle` | `Orbit.Sim` | the orbital auto-battler (section 2) |
| `Orbit.Data` | `Orbit.Data` | `Orbit.Sim`, `UnityEngine` | ScriptableObjects and the baker that turns them into plain sim structs |
| `Orbit.View` | `Orbit.View` | all above | cameras, ship and planet presenters, VFX, the battle replay |
| `Orbit.UI` | `Orbit.UI` | all above | UI Toolkit screens, CRT HUD |
| `Orbit.Tests` | `Orbit.Tests` | `Orbit.Sim` | NUnit edit-mode tests, golden-run fixtures |
| `Orbit.Tools` (optional) | — | `Orbit.Sim` | a console runner: `dotnet run -- --seed 42 --cycles 60` prints a balance log |

`Orbit.Sim` has `noEngineReferences: true` in its asmdef. If anything in it needs `UnityEngine`, it is in the wrong place.

## 1. The strategic layer (the 4X tick)

### 1.1 State

```csharp
namespace Orbit.Sim {
  public sealed class SimState {
    public int Cycle;                 // one turn = one cycle; campaign 30–60
    public ulong Seed;                // run seed; every random draw comes from SimRng(Seed, Cycle, stream)
    public Fix ShadowCapital;         // ₵, starts 400
    public Fix Mass;                  // M (Requisitioned Mass), starts 60
    public Fix Attention;             // ATT 0..100, starts 8; 100 = extinction
    public Fix Veil;                  // VEIL 100..0, starts 96; 0 = public panic
    public ProtocolState Protocols;   // HUSH, ARK, MIMIC progress
    public FleetState Fleet;          // ships by id, hull class, location, damage
    public SectorState[] Sectors;     // Mars, Belt, Jupiter, Saturn, Uranus, Neptune, Earth-Moon
    public ThreatState Threat;        // inbound parasite packs, echoes, listening posts
    public EventDeck Events;          // EVT_001.. pending and resolved
    public int ForeclosureStreak;     // cycles in a row with ₵ < 0 after upkeep
  }
}
```

`Fix` is a 32.32 fixed-point struct so the same seed gives the same campaign on every phone. Floats are allowed only in `Orbit.View`.

### 1.2 Tick order (one cycle)

```
 player commands (queued during the cycle's UI)
            │
            ▼
 ┌──────────────────────────────────────────────────────────┐
 │ CycleRunner.Advance(state, commands)                      │
 │  1. Income        hype bubbles, ghost contracts, skims    │
 │  2. Upkeep        fleet, listening posts, cover-ups       │
 │                   ₵ < 0 three cycles running → Foreclosure│
 │  3. Shadow Market resolve player buys, hijacks, Custodian │
 │                   Event choices (EVT_xxx)                 │
 │  4. Deduction     posts listen; packs move; echoes update │
 │  5. Battle        for each engaged pack: BattleSim.Run    │
 │                   (section 2), apply losses and salvage   │
 │  6. Drift         ATT and VEIL drift; protocol progress;  │
 │                   quiet cycle ATT −0.8; VEIL 0 → ATT +25  │
 │                   then +5 a cycle; check endings          │
 └──────────────────────────────────────────────────────────┘
            │
            ▼
 SimEvents (plain structs in a pooled ring buffer)
            │
            ▼
 Orbit.View / Orbit.UI read events and animate them
```

Numbers above (start values, the quiet-cycle drop, the VEIL 0 rule, three-cycle foreclosure) are first-pass values from the systems draft ([ORBIT_Systems_And_Narrative.md](ORBIT_Systems_And_Narrative.md)). They live in data, not code, so Gemini can retune them.

### 1.3 The four gauges

| Gauge | Id | Range | Raised by | Lowered by | Fail state |
|---|---|---|---|---|---|
| Shadow Capital | `CAPITAL` | unbounded (can go negative) | bubbles, siphons, ghost contracts | upkeep, buys, bribes | Foreclosure: negative 3 cycles running |
| Requisitioned Mass | `MASS` | ≥ 0 | hijacks, salvage (+2 per parasite) | building, repairs | none, but nothing gets built |
| Cosmic Attention | `ATT` | 0..100 | loud hulls in battle (NeuralSwarm +4, OpticalLink +1, TapeHull +0), escapes, loud events | quiet cycles, HUSH | 100: the Entity wakes |
| The Veil | `VEIL` | 100..0 | cover-ups | battles near Mars (−2) and Earth-Moon (−5), leaks | 0: panic, ATT surges |

### 1.4 Protocols and the two play paths

`HUSH`, `ARK` and `MIMIC` are meters in `ProtocolState` filled by spending. The quiet path (fortify, hide, snipe) keeps ATT low and feeds HUSH; the loud path (expand, field swarms) grows power fast, pushes ATT up and pulls bigger parasite archetypes into the wave table, and suits ARK or MIMIC. The sim does not label the player; the wave table reads ATT, so the paths fall out of the numbers.

### 1.5 Commands, saves and determinism

- The UI never edits `SimState`. It pushes `ICommand` structs (`BuyHullCmd`, `HijackCmd`, `ChooseEventOptionCmd`, `StageShipCmd`, `EngageCmd`) into `CommandQueue`.
- A save is `Seed` + the list of commands per cycle, plus a full `SimState` snapshot every 10 cycles for quick loading. Replaying commands must reproduce the snapshot exactly; a test checks this.
- Randomness: `SimRng(seed, cycle, stream)` (a counter-based hash such as SplitMix64), never `UnityEngine.Random` or `System.Random` in the sim.

## 2. The orbital auto-battler

### 2.1 Space model

Ships move in **continuous 3D space** around one planet (and its moons). There are no cubes in the visuals and no voxel terrain.

For placement on a phone, the player stages ships on a **logical staging lattice**: three altitude decks (`Sub`, `Ecliptic`, `High`) by a small longitude and latitude grid, as in Gemini's prototype ([prototypes/battle-arena-gemini-v1.html](../prototypes/battle-arena-gemini-v1.html), 4 × 3 × 4). The lattice is only where ships start and the slice view the player taps on. Once Engage is pressed, everything is computed in continuous space.

The prototype's rules we keep:

- Planet on the ecliptic deck, moving along an orbit path each cycle.
- Gravity wells next to the planet pull ships one step inward at cycle end; a ship in the planet's way is slung outward.
- Move archetypes, renamed to fit our hulls: **king** (Ark flagship: one step any direction), **rook** (rail ships: straight lines incl. vertical, slingshot bonus leaving a well), **knight** (scouts: L-jumps plus one deck up or down), **bishop** (carriers and OpticalLink relays: diagonals).
- Sonar ping reveals one spot; enemies within two steps leave `?` echoes. Pinging costs Attention (+1), so the quiet path relies on passive posts.
- Two views: 3D free-look and a deck slice.

### 2.2 Battle tick

`BattleSim.Run(BattleSetup, SimRng) → BattleResult`, fixed 20 Hz, capped at 90 s (1,800 steps). Pure C#, no allocation inside the loop (structs in pre-sized arrays).

```
 BattleSetup (staged ships, revealed and hidden parasites, planet, moons, wells)
        │
        ▼  each step, in this order
  1. Sense      line of sight (planet and moon spheres block), passive echoes
  2. Link       OpticalLink ships check their beam to the flagship; broken → hold last order
  3. Decide     per-hull rules (TapeHull: follow formation only; NeuralSwarm: adaptive targeting)
  4. Move       arcade Newtonian: thrust + well pull = Σ k·m/r² (clamped), slingshot boost on exit
  5. Fire       hitscan or projectile with travel time; damage, shields
  6. Escape     parasite past the escape radius or finishing its signal → mark escaped
        │
        ▼
 BattleResult { kills, losses, escapes, attentionDelta, veilDelta, salvageMass,
                keyframes (positions every 5th step for the replay) }
```

The view replays `keyframes` with interpolation, so the battle looks smooth at 60 fps while the sim only ran at 20 Hz, and the result is decided before the first frame is drawn.

Line of sight: segment-versus-sphere tests against the planet and up to 4 moons. Cheap enough to run every step for 40 ships against 30 parasites.

### 2.3 Fog and echoes (the Battleship part)

Parasites start hidden. Each has a `signature` value; listening posts and passive sensors reveal it as an **echo** (position known to a radius) or a **contact** (exact). Echoes drift. The player stages against echoes, so a good guess matters.

## 3. Data (ScriptableObjects)

ScriptableObjects live in `Assets/_Orbit/Data/`. At load, `Orbit.Data.Baker` turns them into plain structs (`ShipClassData`, `ParasiteData` …) that the sim uses. The sim never holds a ScriptableObject reference.

Gemini's content arrives as JSON in `data/` (see [AI-GUIDE.md](../AI-GUIDE.md)); an editor importer (`Orbit.Data.Editor.JsonImporter`) creates or updates the matching assets, so text stays the source and the assets can be rebuilt.

### `ShipClassDef`

| Field | Type | Notes |
|---|---|---|
| `id` | string | `HULL_TAPE_FREIGHTER` |
| `displayName` | string | |
| `hull` | enum `HullClass` | `TapeHull`, `OpticalLink`, `NeuralSwarm` |
| `moveArchetype` | enum | `King`, `Rook`, `Knight`, `Bishop` |
| `costCapital`, `costMass`, `upkeep` | int | |
| `hp`, `armour`, `shield` | int | |
| `speed`, `turnRate`, `thrust` | float | baked to `Fix` |
| `weapons` | `WeaponDef[]` | range, damage, cooldown, projectile speed |
| `sensorRange`, `signature` | float | signature drives how far parasites notice it |
| `attentionPerBattle` | float | TapeHull 0, OpticalLink 1, NeuralSwarm 4 |
| `needsLineOfSight` | bool | true for OpticalLink |
| `improvises` | bool | false for TapeHull (formation only) |
| `prefab`, `icon` | asset refs | view only, ignored by the baker |

### `ParasiteArchetypeDef`

| Field | Type | Notes |
|---|---|---|
| `id` | string | `PAR_TICK`, `PAR_REMORA`, `PAR_LISTENER`, `PAR_SHADE`, `PAR_SCHISM`, `PAR_BROOD` |
| `hp`, `speed`, `damage` | numbers | |
| `signature` | float | how hard it is to spot |
| `escapeRadius`, `signalSeconds` | float | how it wins: get out, or finish transmitting |
| `attentionOnEscape` | float | |
| `minAttention` | float | only appears at or above this ATT (the loud path's bigger horrors) |
| `behaviour` | enum | `Rush`, `Skulk`, `Split`, `Hide`, `Spawn` |
| `salvageMass`, `mimicSample` | numbers | |

### `EventDef` (Custodian Events)

`id` (`EVT_001`), `title`, `body` (dry satirical text), `trigger` (min cycle, ATT and VEIL ranges, sector), `options[]` each with `label`, `effects[]` (gauge, delta), `followUp` (event id or empty), `weight`.

### `ProtocolDef`

`id` (`HUSH`, `ARK`, `MIMIC`), `stages[]` (cost, meter needed, unlocks), `attentionPerStage`, `endingText`, `failText`.

### `BalanceDef`

One asset of tunables: start values, drift rates, foreclosure rule, battle cap, directive slots by cycle. Gemini retunes this through `data/balance.json`.

## 4. Keeping sim and view apart

```
  Orbit.Sim ──(SimEvents ring buffer, BattleResult)──► Orbit.View / Orbit.UI
      ▲                                                       │
      └──────────────(ICommand structs)───────────────────────┘
```

- The view only reads the latest `SimState` (read-only interface `ISimReadModel`) and the event buffer.
- Presenters (`ShipPresenter`, `PlanetPresenter`, `GaugePresenter`) subscribe by id and pool their GameObjects.
- No `MonoBehaviour.Update` touches game rules. A single `GameLoop` MonoBehaviour calls `CycleRunner.Advance` when the player ends a cycle, then hands the results to the view.

## 5. Mobile URP budget (60 fps target, 30 fps floor on older phones)

| Item | Budget | How |
|---|---|---|
| Frame time | 16.6 ms total: sim 1 ms, scripts 3 ms, render 9 ms, spare 3.6 ms | battle sim runs before playback, not during |
| Draw calls (batches) | ≤ 120 in battle, ≤ 80 on the strategy map | SRP Batcher, GPU instancing for ships and parasites, one material per hull family |
| Triangles | ≤ 300k visible | ships 2–6k tris each, LOD0/1/2; planet 20k; parasites 1.5–3k |
| Textures | ≤ 150 MB GPU | ASTC 6×6, 1024 max for hero ships, atlases for parasites |
| Total memory | ≤ 600 MB on a 4 GB phone | Addressables per sector, unload on exit |
| GC allocation per frame | 0 bytes in battle playback and the cycle tick | structs, pooled arrays, no LINQ or boxing in the sim |
| Lights | 1 directional (the Sun) + baked or fake rim light | no realtime point lights in battle |
| Post-processing | bloom (low), colour grade LUT, film grain, light vignette | one pass, half-res bloom |
| Shadows | one cascade, 1024, ships only | planets use a baked terminator |

A profiler capture on a mid-range Android phone is a roadmap milestone check (see [ROADMAP.md](ROADMAP.md)).

## 6. Rendering notes and palette

Look: faded 70s and 80s science-fiction paperback (see [art/STYLE_GUIDE.md](art/STYLE_GUIDE.md)). Weathered, painted, never clean, never blocky.

| Role | Colour | Hex (from Gemini's prototype) |
|---|---|---|
| Void, background | charcoal-sepia | `#16121b`, ink `#120e17` |
| Our fleet, hull paint | oxidised teal | `#2f7274`, highlight `#63b4ae` |
| Gravity, thrust, warnings | burnt ochre | `#cf743a` |
| The Entity's flesh and rifts | faded magenta, violet | `#94436e`, `#6c4d94`, glow `#be89ff` |
| HUD text, CRT | amber | `#e5aa56` |
| Paper, labels | cream | `#eadec6` |
| Enemy contacts | crimson | `#d45252` |

- One colour-grade LUT holds the faded print look (lifted blacks, warm highlights). Grain and scanlines are post effects, not baked into textures.
- The HUD is UI Toolkit styled as amber CRT readouts; no text is ever painted into art.
- The nebula sky is a single shader on a sky sphere (the prototype's fbm nebula is a good starting point).

## 7. Repo layout and conventions

```
Assets/_Orbit/
  Scripts/Sim/       Orbit.Sim (+ Economy, Threat, Protocols, Battle)
  Scripts/Data/      Orbit.Data, Baker, JsonImporter (Editor/)
  Scripts/View/      Orbit.View
  Scripts/UI/        Orbit.UI
  Data/              ScriptableObject assets
  Art/               models, textures, materials (Git LFS)
  Prefabs/  Scenes/  Shaders/  Audio/
  Tests/             Orbit.Tests
data/                JSON content from Gemini and Grok (source of truth for content)
docs/                lore, architecture, design, art direction, playbook
prototypes/          browser prototypes (not shipped)
```

- Git LFS for every binary (see `.gitattributes`). Unity's `.meta` files are committed.
- Scenes: `Boot`, `Strategy`, `Battle`. Additive loading.
- Branches: `claude/…` for code, `gemini/…`, `chatgpt/…`, `grok/…` for content, each through a pull request.
- No Unity project is created on Will's Mac until there is disk space; the skeleton here is folders only.
