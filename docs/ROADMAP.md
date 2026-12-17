# ORBIT roadmap

Goal: a **playable vertical slice** on a phone. One full 4X cycle loop (Shadow Market, deduction, battle, drift) and one orbital battle at Saturn, with the real look.

## Who does what

| AI | Job | Saves to |
|---|---|---|
| **Claude** | Project lead. Unity code (sim core, battle, view, UI), the architecture, checking and merging pull requests. | `claude/…` branches |
| **Gemini in Antigravity** | Bulk content: design docs, balance tables, Custodian Events, ship and parasite data, HTML mockups and browser prototypes. Prompts in [GEMINI_ANTIGRAVITY_PLAYBOOK.md](GEMINI_ANTIGRAVITY_PLAYBOOK.md). | `gemini/…` branches |
| **ChatGPT** | Concept art, ship and parasite paintings, UI art. | `chatgpt/…` branches |
| **Grok** | Custodian logs, news-ticker headlines, event voice passes. Prompts in sets of four. | `grok/…` branches |

Where each one saves is in [AI-GUIDE.md](../AI-GUIDE.md).

## Milestones

### M0. Foundations (done with this PR)
Lore bible, architecture, style guide, AI guide, playbook, Unity folder skeleton, Git LFS, Gemini's battle arena prototype ([prototypes/battle-arena-gemini-v1.html](../prototypes/battle-arena-gemini-v1.html)).

### M1. Content first pass (Gemini, Grok)
- Gemini: audit and expand the systems draft; balance tables; events EVT_001–EVT_030 in three batches of 10; ship classes; parasite archetypes; story arc options for the quiet and loud paths.
- Grok: four prompts of Custodian logs and ticker headlines.
- Claude checks each PR against the JSON shapes and merges.

### M2. Simulation core (Claude, no Unity needed)
- `Orbit.Sim` in plain C#: state, fixed-point maths, seeded random, the six-step cycle, gauges, events, foreclosure.
- A console runner that plays 60 cycles from a seed and prints a balance log, so Gemini can retune numbers from the log.
- Tests: same seed gives the same campaign; replaying saved commands matches the snapshot.

### M3. Battle sim (Claude)
- `BattleSim.Run` in plain C#, following the prototype's rules: altitude decks for staging, gravity pull and slingshot, king/rook/knight/bishop moves, ping and echoes, moon line of sight blocking OpticalLink.
- 90-second cap, zero allocation per step, keyframes for replay.

### M4. Mockups and art (Gemini, ChatGPT)
- Gemini: HTML mockups of the Shadow Market screen, the deduction map and the battle HUD.
- ChatGPT: Saturn and its rings, three hulls, two parasites, the control room backdrop.

### M5. Unity slice (Claude, once Will's Mac has room or in the cloud)
- Unity 6 URP project from the skeleton; Strategy and Battle scenes.
- The cycle loop on screen with the four gauges.
- One battle at Saturn: stage on decks, Engage, watch the replay, results feed back into the gauges.
- Profile on a mid-range Android phone against the budget in the architecture doc (60 fps target, zero GC in battle).

### M6. Slice polish
Colour grade, grain, CRT HUD, sound, the title screen. Then Will plays it and decides what comes next.

## Not now
More sectors, the full HUSH/ARK/MIMIC endings, the story arc's later beats, store builds.
