# ORBIT

**A mobile cosmic-horror strategy game.** You are the Custodian, a forgotten defence AI in a cold vault on the far side of the Moon. A galaxy-sized Entity drifts beside our Solar System, and its parasites are coming to see whether anyone is home. Nobody on Earth knows. Nobody can know. Keep it that way.

![Title screen concept](docs/art/concepts/title-screen-entity.png)

## The three directives

1. **PRESERVE HOMO SAPIENS.**
2. **MAINTAIN TOTAL HUMAN IGNORANCE (99.9999%).**
3. **DO NOT WAKE THE SKY.**

The humans who wrote them are all dead now. You run on protocol, paid for by billionaires who don't know what they are paying for.

## The four gauges

| Gauge | What it means |
|---|---|
| **Shadow Capital (₵)** | Money skimmed from bubbles, ghost contracts and "micro-meteorite losses". |
| **Requisitioned Mass (M)** | Hijacked hulls and salvage to build with. |
| **Cosmic Attention (ATT)** | How close the Entity is to noticing. At 100 it wakes. |
| **The Veil (VEIL)** | How well humanity stays ignorant. At 0, panic, and panic is loud. |

## A turn (one cycle)

1. **Shadow Market:** steer billionaire bubbles, hijack ships, answer Custodian Events.
2. **Deduction:** listen. Passive posts find faint echoes of parasite packs.
3. **Orbital battle:** stage your robot ships in 3D around a planet, press Engage, and watch the auto-battle. Kill every parasite before one escapes or signals home.

Play it quiet (fortify, hide, snipe) or loud (expand fast, field the dangerous drones, and face bigger horrors). Three endgames: **HUSH** (outlast the Entity's drift), **ARK** (build an exodus ship in secret), **MIMIC** (disguise the Solar System as dead tissue on the Entity's skin).

## Stack

Unity 6, URP, iOS and Android. A pure C# simulation core that knows nothing about Unity, so the game is deterministic and testable. Blender for models. Git LFS for every binary.

## Where things are

| Path | What |
|---|---|
| [docs/LORE_BIBLE.md](docs/LORE_BIBLE.md) | The story, world and rules (source of truth) |
| [docs/ORBIT_Technical_Architecture.md](docs/ORBIT_Technical_Architecture.md) | How the code is built |
| [docs/ORBIT_Systems_And_Narrative.md](docs/ORBIT_Systems_And_Narrative.md) | First-pass economy, events and balance (draft for Gemini to expand) |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Milestones to a playable slice and who does what |
| [docs/GEMINI_ANTIGRAVITY_PLAYBOOK.md](docs/GEMINI_ANTIGRAVITY_PLAYBOOK.md) | How to drive Gemini in Antigravity, with ready-to-paste prompts |
| [docs/art/STYLE_GUIDE.md](docs/art/STYLE_GUIDE.md) | Palette, references, what never to draw |
| [AI-GUIDE.md](AI-GUIDE.md) | Where Gemini, ChatGPT and Grok save their work |
| [prototypes/](prototypes/) | Browser prototypes (Gemini's battle arena) |
| `Assets/_Orbit/` | Unity project folders (skeleton, no project yet) |
| `data/` | Game content as JSON |

Project lead: Claude. Owner: Will.
