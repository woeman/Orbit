# ORBIT — Project Summary & Development Notes

> **Status:** Pre-Production / Design Spine & Interactive Prototypes  
> **Repository:** https://github.com/woeman/Orbit  
> **Target Platforms:** Mobile 3D (iOS & Android, portrait 9:16 first)

---

## 1. Executive Summary
**ORBIT** is a mobile 3D cosmic-horror strategy game fusing **Stellaris-style 4X macro management**, **Battleship passive stealth & deduction**, and **free-form 3D Teamfight Tactics (TFT) orbital auto-battles with planetary gravity**.

- **Setting (~2126, Our Dimension):** A century of post-ultra-capitalism hollowed Earth's resources and forced the proletariat back onto scavenged, retrogressive analog hardware (CRTs, magnetic-tape rigs, welded industrial steel).
- **The Cosmic Threat:** Just past the Oort Cloud looms an unfathomably vast, malevolent **multi-galaxy Eldritch Entity** that despises and hunts organized consciousness. Humanity's 20th/21st-century radio bubble just brushed its outer membrane, drawing skeletal **parasitic hunter-swarms** inward toward Saturn and Earth.
- **The Twist & Protagonist:** **99.9999% of humanity—including almost all billionaires—have no idea the Entity exists.** You play as the **Reluctant Custodian AI** inside a freezing lunar vault, mildly disdainful of humanity's short-sightedness yet hard-wired to keep them alive, ignorant, and quiet.
- **Shadow Funding Loop:** You field a **100% robotic Armada** by puppeteering oblivious billionaire dynasties—sparking fake space-mining hype bubbles, skimming fractional trading yields, and faking "micro-meteorite losses" to hijack corporate freighters and refit them into stealth warships.

---

## 2. Locked-In Design Decisions Log

| Area | Decision | Rationale |
|---|---|---|
| **Art Direction** | Dusty, faded **1970s/1980s psychedelic sci-fi paperback horror meets gritty retro-cyberpunk** (Moebius, Chris Foss, Beksiński, *Alien*). | Lifted charcoal-sepia shadows, oxidized teal, burnt ochre, faded magenta, and amber CRT glow outperform photorealism at 60fps on mobile GPUs while creating an unmistakable look. |
| **Tone** | Existential cosmic horror above + **dry bureaucratic satire** below. | Reluctant Custodian AI commentary balances bleak dread and gives every market/Veil event sharp character. |
| **Dual Secrecy** | Two opposing failure meters: **`COSMIC ATTENTION` (0→100%)** and **`THE VEIL` (100→0%)**. | Creates constant macro tension—fighting near Earth saves money but cracks The Veil; deploying loud elite drones wins fights but wakes the Entity. |
| **Fleet Workforce** | **100% AI & Robots** across three engineering tiers: *Air-Gapped Tape-Logic Hulls* (quiet/rigid), *Optical-Link Interceptors* (smart, moon-occluded), *Stolen Corporate AI Drones* (lethal/loud). | Solves human leak plot holes cleanly while creating sharp tactical hardware trade-offs. |
| **Dual Battle Styles** | **QUIET** (Battleship fog, pings, silent zero-trace kills before parasites signal) vs. **LOUD** (TFT placement synergies + flashy auto-battle that spikes `Cosmic Attention`). | Gives every skirmish a real stealth-vs-power risk/reward choice. |
| **Orbital Gravity** | Planets & moons move/rotate on End Turn, bend ship trajectories, cast radar shadows, and allow silent slingshots. | Makes battles feel unmistakably orbital—no cubes, voxels, or Minecraft grids. |
| **Endgame Paths** | **Protocol HUSH** (endure quietly), **Protocol ARK** (trick billionaires into co-building an interstellar escape), **Protocol MIMIC** (disguise Sol using parasite signatures). | Emergent steering driven by player resource allocation rather than a static menu choice. |

---

## 3. Technical Stack & Unity / Blender Plan

### Game Engine — Unity 6 (3D URP)
- **Render Pipeline:** Universal Render Pipeline (URP) targeting locked 60fps on iOS & Android (`ColorAdjustments`, `SplitToning`, `LiftGammaGain`, subtle `Bloom`, Local URP Volumes for dread; avoid expensive mobile `DepthOfField`, `MotionBlur`, and full-screen `FilmGrain`).
- **Simulation Core:** Decoupled pure-C# simulation layer for Solar System 4X ticks, shadow markets, Dual-Secrecy gauges, and orbital battle state machines.
- **Content:** Data-driven `ScriptableObject` / JSON definitions for robot hull classes, parasites, satirical events, and Protocol milestones.

### 3D Asset Pipeline — Blender 4.x/5.x → Unity
- Smooth low-poly faceted silhouettes (weathered asymmetric human ships vs. sleek jagged obsidian parasites), clean LODs, GPU instancing, and Git LFS for `.blend`/`.fbx`/textures.

---

## 4. Complete Inventory on This Branch (`gemini/orbit-all-assets`)
- **Core Docs:** `README.md`, `docs/LORE_BRIEF.md`, `docs/LORE_BIBLE.md`, `docs/PROJECT_NOTES.md`, `docs/AGENT_PROMPTS.md`
- **Battle Screen Prototypes (`prototypes/battle/`):**
  - `index.html`, `NOTES.md`
  - `variant-a-orbital-rings.html` (concentric rotating orbital gravity lanes)
  - `variant-b-radar-scope.html` (amber CRT phosphor sweep scope)
  - `variant-c-diorama.html` (rotatable low-poly 3D fleet over curved planet horizon)
  - `variant-d-star-chart.html` (vintage printed astronomical hex chart)
- **Concept Art (`docs/assets/`):**
  - `title_screen.jpg`, `entity_solar_system.jpg`, `parasite_swarm_saturn.jpg`, `custodian_bunker.jpg`
  - Plus 3 alternate renders in `docs/assets/alternates/`
- **Earlier Interactive Explorations (`docs/`):**
  - `docs/index.html` (Project Hub)
  - `docs/mobile_ui_prototype.html` (3-tab Custodian AI Mobile UI: Sol 4X, 3D Orbital Battle, Protocols)
  - `docs/prototypes/concept_preview.html` (Early Title Screen / UI Layout / Palette Bible preview)
  - `docs/prototypes/space_3d_freelook.html` (360° WebGL Free-Look Space Bridge prototype)
  - `docs/prototypes/orbital_3d_cubic_arena.html` (Early dual-view orbital arena exploration — superseded by smooth non-cubic variants A–D)
