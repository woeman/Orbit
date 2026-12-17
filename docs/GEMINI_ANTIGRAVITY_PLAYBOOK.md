# Driving Gemini in Antigravity: a playbook for ORBIT

Antigravity is Google's coding workspace with Gemini built in. Think of Gemini there as a fast junior who can read the whole repo, write files and use git, but needs one clear job at a time. This page is the how-to, then a set of prompts you can copy and paste.

## Part 1. How to use it

### Set-up (once)

1. Open Antigravity and sign in with your Google account.
2. Choose **Open folder** (or **Clone repository**) and open `woeman/orbit`. If it asks, clone it from `https://github.com/woeman/orbit`.
3. Make sure it is signed in to GitHub as **woeman** (it will ask the first time it pushes).
4. Check you are on `main` and it is up to date: ask Gemini "Pull the latest main".

### Plan mode or fast mode

- **Plan mode** (the agent writes a plan, you approve it, then it works): use it for anything bigger than one file: a batch of events, a design doc, a mockup.
- **Fast mode** (it just does it): fine for small fixes like "rename this field" or "fix the typo in events-001-010.json".
- If the plan looks wrong, say so before you approve. Changing a plan is cheap; undoing files is not.

### The four habits that make it work

1. **Point it at the rules first.** Every prompt below starts with "Read AI-GUIDE.md and docs/LORE_BIBLE.md". Gemini forgets otherwise.
2. **One deliverable per prompt.** "Write 10 events" works. "Write the whole game" does not. Wait for one prompt to finish before pasting the next.
3. **Named branch and a pull request.** Each prompt names its branch (`gemini/...`) and ends with "commit, push and open a pull request into main". Nothing lands on `main` directly.
4. **Look at the changes before you accept.** Antigravity shows a diff (green lines added, red removed). Check it only touched the files the prompt named. If it changed anything else, say "Undo the changes to <file>".

### When it goes wrong

- **It made cubes or blocky art:** reply "No cubes, voxels, blocky terrain or pixel textures. Redo it as painted, smooth, faded 70s paperback sci-fi."
- **It saved to the wrong place:** "Move <file> to <path> and update the pull request."
- **It can't push:** "Save the files and show me the list of paths"; then send them to me (Claude) and I'll commit them.
- **It stops halfway:** "Continue from where you stopped. Don't redo finished files."
- **It invents new rules that clash with the lore:** "The lore bible is the source of truth. Change <thing> to match it."

When a pull request is open, tell me (in the Orbit channel) and I'll check and merge it.

## Part 2. Prompts to paste

Run them in order within each batch. Batches A to D can run in any order; E needs B, C and D merged first.

---

### Batch A. Design

**A1. Audit the systems draft**

```
Read AI-GUIDE.md, docs/LORE_BIBLE.md, docs/ORBIT_Technical_Architecture.md and docs/ORBIT_Systems_And_Narrative.md.
Create branch gemini/systems-audit.
Write docs/design/systems-audit.md: list every place the systems draft contradicts the lore bible or the architecture doc, every number that looks unbalanced (with a reason), and anything missing for a 30–60 cycle campaign. Keep it under 1,500 words. Then fix the clear contradictions directly in docs/ORBIT_Systems_And_Narrative.md and list each fix at the end of the audit.
Don't change any other file. Commit, push and open a pull request into main titled "Systems draft audit".
```

**A2. Quiet path and loud path**

```
Read AI-GUIDE.md and docs/LORE_BIBLE.md (especially "Two ways to play").
Create branch gemini/play-paths.
Write docs/design/play-paths.md: how the quiet path (fortify, hide, snipe parasites without anyone noticing) and the loud path (aggressive TFT-style expansion, Attention climbs, bigger horrors) play out cycle by cycle. For each path: the first 10 cycles in a table (cycle, likely choices, gauges at the end), what the player feels, and what tempts them to switch. Then three different story arc options built on the AI running alone with no living overseers. Each arc: 5 beats, and which ending (HUSH, ARK or MIMIC) it leans to. Under 2,000 words.
Don't change any other file. Commit, push and open a pull request into main titled "Play paths and story arc options".
```

---

### Batch B. Economy and balance

**B1. Balance tables**

```
Read AI-GUIDE.md, docs/ORBIT_Technical_Architecture.md (sections 1 and 3, BalanceDef) and docs/ORBIT_Systems_And_Narrative.md.
Create branch gemini/balance-v1.
Write data/balance/balance.json with every tunable: start values (CAPITAL 400, MASS 60, ATT 8, VEIL 96), income sources per sector, upkeep per hull and per listening post, drift rates, the quiet-cycle Attention drop, the VEIL 0 rule, foreclosure, battle cap, directive slots by cycle. Use the numbers in the systems draft where they exist.
Also write docs/design/balance-v1.md explaining each value in one line and showing a worked example of cycles 1 to 5 for a quiet player and a loud player.
Use plain JSON (no comments). Don't change any other file. Commit, push and open a pull request into main titled "Balance tables v1".
```

---

### Batch C. Custodian Events (three prompts, run one after another)

**C1. Events 1 to 10**

```
Read AI-GUIDE.md (the event JSON shape), docs/LORE_BIBLE.md and the events section of docs/ORBIT_Systems_And_Narrative.md.
Create branch gemini/events-001-010.
Write data/events/events-001-010.json: a JSON array of 10 Custodian Events, EVT_001 to EVT_010, using the shape in AI-GUIDE.md exactly. Each event is dry corporate satire seen by an AI that must keep humanity ignorant: oblivious billionaires, bureaucrats, influencers, loud rockets. Each has 2 or 3 options with real trade-offs between CAPITAL, MASS, ATT and VEIL. Mix quiet-path and loud-path temptations. Base them on the matching events in the systems draft where they exist, and improve them.
Also write docs/design/events-001-010.md with the same events as readable text (title, body, options and effects).
No real people, brands or countries' leaders. Australian spelling. Don't change any other file. Commit, push and open a pull request into main titled "Custodian Events 001–010".
```

**C2. Events 11 to 20:** paste C1 again with every `001-010` changed to `011-020`, `EVT_001 to EVT_010` changed to `EVT_011 to EVT_020`, and add: "Read data/events/events-001-010.json first and don't repeat its ideas."

**C3. Events 21 to 30:** the same, with `021-030`, `EVT_021 to EVT_030`, and "Read events 001–020 first and don't repeat their ideas. Include at least two follow-up chains using followUp."

---

### Batch D. Ships and parasites

**D1. Ship classes**

```
Read AI-GUIDE.md, docs/LORE_BIBLE.md (the robotic fleet) and docs/ORBIT_Technical_Architecture.md section 3 (ShipClassDef) and section 2.1 (move archetypes).
Create branch gemini/ships-v1.
Write data/ships/ships.json: 9 ship classes, three per hull (TapeHull, OpticalLink, NeuralSwarm), using exactly the ShipClassDef field names (leave prefab and icon out). Give each a move archetype (King, Rook, Knight or Bishop); exactly one ship is the King (the Ark flagship). Follow the attention rule: TapeHull 0, OpticalLink 1, NeuralSwarm 4 per battle. TapeHulls never improvise; OpticalLink needs line of sight.
Also write docs/design/ships-v1.md: one paragraph per ship on what it is (which hijacked hull it was), how it plays and what it looks like (weathered, painted, never blocky).
Don't change any other file. Commit, push and open a pull request into main titled "Ship classes v1".
```

**D2. Parasite archetypes**

```
Read AI-GUIDE.md, docs/LORE_BIBLE.md (the Entity and its parasites) and docs/ORBIT_Technical_Architecture.md section 3 (ParasiteArchetypeDef).
Create branch gemini/parasites-v1.
Write data/parasites/parasites.json: the six archetypes PAR_TICK, PAR_REMORA, PAR_LISTENER, PAR_SHADE, PAR_SCHISM, PAR_BROOD with exactly the ParasiteArchetypeDef field names. Use minAttention so the bigger horrors only arrive when Attention is high (the loud path's cost). Also add a wave table: data/parasites/waves.json, listing which packs appear at Saturn for Attention bands 0–20, 20–40, 40–60, 60–80, 80–100.
Also write docs/design/parasites-v1.md: one paragraph per parasite on how it behaves and how to beat it quietly.
Don't change any other file. Commit, push and open a pull request into main titled "Parasite archetypes v1".
```

---

### Batch E. Mockups and prototypes (after B, C and D are merged)

Every prompt here says it, and so should you if it drifts: **no cubes, voxels, blocky terrain or pixel textures.**

**E1. Shadow Market screen mockup**

```
Read AI-GUIDE.md, docs/art/STYLE_GUIDE.md and docs/LORE_BIBLE.md.
Create branch gemini/mockup-shadow-market.
Make docs/art/mockups/shadow-market.html: one self-contained HTML file showing the Shadow Market screen at phone size (390 × 844, portrait). The four gauges along the top as amber CRT readouts, a list of three Custodian Events from data/events/events-001-010.json as cards with their options, and a fleet strip at the bottom. Use only the palette in the style guide. Faded 70s paperback sci-fi: grain, lifted blacks, worn edges. No cubes, voxels, blocky shapes or pixel art. No images from the internet; draw with CSS and SVG.
Don't change any other file. Commit, push and open a pull request into main titled "Mockup: Shadow Market".
```

**E2. Battle prototype v2 (free-form, no cubes)**

```
Read AI-GUIDE.md, docs/ORBIT_Technical_Architecture.md section 2, docs/art/STYLE_GUIDE.md and prototypes/battle-arena-gemini-v1.html.
Create branch gemini/battle-v2.
Make prototypes/battle-arena-gemini-v2.html, a new file (don't edit v1). Keep v1's rules (three altitude decks for staging, planet orbit and gravity pull, king/rook/knight/bishop moves, ping and echoes, 3D view plus deck-slice view) but:
- show no cubes or wireframe boxes in the 3D view: ships float in open space around a painted Saturn with rings and one moon; the staging spots are small glowing markers only while placing;
- add an Engage button that runs a short auto-battle (ships move and fire on their own for up to 90 seconds) and shows kills, losses, escapes and the Attention change;
- the moon blocks line of sight: an OpticalLink ship behind it loses its beam (draw the beam);
- load ship and parasite stats from data/ships/ships.json and data/parasites/parasites.json if they are there, else use built-in defaults.
One self-contained HTML file, no Tailwind or other CDN. Palette from the style guide. No cubes, voxels, blocky terrain or pixel textures.
Don't change any other file. Commit, push and open a pull request into main titled "Battle prototype v2".
```

**E3. Deduction map mockup**

```
Read AI-GUIDE.md, docs/art/STYLE_GUIDE.md and docs/LORE_BIBLE.md.
Create branch gemini/mockup-deduction.
Make docs/art/mockups/deduction-map.html: a phone-size (390 × 844) map of the Solar System from Mars to Neptune drawn as an old amber radar screen. Listening posts as small dishes, faint parasite echoes as drifting ? marks with uncertainty circles, one pack closing on Saturn. A small panel explains what a passive post hears. Self-contained HTML with CSS and SVG only. No cubes, voxels, blocky shapes or pixel art.
Don't change any other file. Commit, push and open a pull request into main titled "Mockup: deduction map".
```

---

## After each prompt

1. Look at the diff: only the files the prompt named?
2. Accept, and let it push and open the pull request.
3. Tell me in the Orbit channel. I check the JSON against the architecture doc and merge it.
