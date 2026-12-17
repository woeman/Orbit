# ORBIT: Systems and Narrative Design

Companion to [LORE_BIBLE.md](LORE_BIBLE.md), which wins any disagreement. This document turns the lore into numbers: the economy each cycle, balance tables for a full campaign, thirty Custodian events, the six parasite archetypes, and the three endgame protocols with their win and loss curves. Ids and units match [ORBIT_Technical_Architecture.md](ORBIT_Technical_Architecture.md).

> **Status: first-pass draft (Claude, 18 Dec 2026).** Gemini audits and expands this in Antigravity (playbook prompts A1 and B1). The lore bible and the architecture doc win any clash; the "founders vanished" wording is superseded by the Custodial Board canon in the lore bible.

Every figure here is a starting point for playtesting, not a promise. Section 6 lists the numbers most likely to move.

---

## 0. Shared conventions

| Thing | Id / unit | Range | Start | Notes |
|---|---|---|---|---|
| One turn | CYCLE | 1 to ~60 | 1 | HUSH runs ~60 cycles, ARK ~45, MIMIC ~40. Loss can come at any time. |
| Shadow Capital | ₵ | integer, may dip below 0 only through upkeep | 400 | Laundered credits. |
| Requisitioned Mass | M | integer, never below 0 | 60 | Hulls, Belt alloy, cold propellant. |
| Cosmic Attention | ATT | 0 to 100, float | 8 | Loss at 100 ("the Eye Opens"). |
| The Veil | VEIL | 0 to 100, float | 96 | At 0 Earth panics: ATT +25 at once, then +5 every cycle. Treated as a loss state (section 5.4). |
| Ship classes | TapeHull, OpticalLink, NeuralSwarm | | 3 TapeHull, 1 OpticalLink | |
| Parasites | Tick, Remora, Listener, Shade, Schism, Brood | | | Section 4. |
| Protocols | HUSH, ARK, MIMIC | | none | Committed at the Directive Review (EVT_017). |
| Events | EVT_001 to EVT_030 | | | Section 3. |

Protocol meters (suggested ids, to be mirrored in the architecture doc): **EDD** Entity Drift Distance 0..100 (HUSH), **ARK_MODULES** 0..12 (ARK), **SHROUD** 0..100% and **INTEGRITY** 100..0 (MIMIC), and **TIS** Parasite Tissue, an integer stockpile used only by MIMIC.

Stat impacts are always written as signed deltas: `₵ -120, M +15, ATT +3, VEIL -4`. "Per cycle" effects start on the next cycle's income or drift step unless stated.

---

## 1. The economy loop

### 1.1 What happens in one cycle

Each CYCLE resolves in six steps, always in this order. The worked example in 2.6 follows it exactly.

1. **Income.** Passive ₵ and M arrive: HFT skimming, active ghost contracts, Belt alloy contracts, the lunar foundry, bubble payouts that fall due.
2. **Upkeep.** Every hull and buoy owned at the start of the cycle is paid for. Hulls bought this cycle start costing upkeep next cycle. If ₵ goes below 0 here, unpaid hulls go dark (they cannot deploy) until ₵ is positive again. Three cycles in a row below 0 is the Foreclosure loss.
3. **Shadow Market phase (macro 4X).** The Custodian spends its **directive slots**: 3 per cycle in cycles 1 to 20, 4 in cycles 21 to 40, 5 from cycle 41. One directive is one action from the tables in section 2 (build up to two hulls of one class, place a buoy, start a contract, inflate a bubble, run a cover-up, start an R&D project, weave the Shroud, lay an Ark module, and so on). At most one Custodian event fires per cycle; answering it does not use a slot.
4. **Passive deduction phase (Battleship intel).** Incoming parasite packs are triangulated by listening buoys. A pack approaching a sector with no buoy arrives as obscured signatures: the player sees blips, not types, and the pack gets a 5 second head start in battle. An **active radar ping** (ATT +2) reveals every pack this cycle.
5. **Orbital auto-battle.** Each pack that closes on a planet or moon is fought in 3D. Battle time is capped at 90 seconds of simulation time; any parasite alive at the cap escapes. Salvage: M +2 per parasite destroyed. Location side effects: a battle at Mars costs VEIL -2, a battle in Earth-Moon space costs VEIL -5.
6. **Drift and checks.** Baseline ATT drift and VEIL drift are applied (table 2.1). If nothing added ATT this cycle (no action, event, battle or escape raised it), the cycle counts as **quiet** and ATT takes a further -0.8. VEIL is capped at 100. Loss conditions are checked last.

### 1.2 Where the money comes from

| Source | How it works | Lore |
|---|---|---|
| **HFT skimming** | Passive. ₵ +100 per cycle at Skim level 0, +30 per level up to level 5. Higher levels are noticed. | "Fractional siphoning" of global high-frequency trading. |
| **Ghost contracts** | A directive: pay lobbying up front, receive a steady trickle for 8 cycles. Up to 3 active (4 from cycle 21). | Government "orbital debris clearance" budgets steered into dark lunar factories. |
| **Belt alloy contracts** | Same idea for Mass: pay ₵, receive M for 6 cycles. | Mining consortium "write-offs". |
| **Hype bubbles** | A directive: pay to start a corporate frenzy. Oligarchs build a shipyard boom that throws off hijack opportunities, then the bubble pops and you profit from the crash or let it deflate. | "Saturn Ring Platinum Rush!" |
| **Hijacks** | A directive, only when a hijack opportunity is open (from bubbles or events). Fake a telemetry failure, strip the transponder, take the mass or the hull. | "Micro-meteorite losses". |
| **Salvage** | Automatic: M +2 per parasite destroyed. | Obsidian bio-mineral. |
| **Lunar foundry** | Passive M +4 per cycle, upgradable. | The cold vault's own furnaces. |

### 1.3 Where the money goes

| Sink | Purpose |
|---|---|
| **Fleet** | Build or refit TapeHull, OpticalLink, NeuralSwarm hulls; repair damaged ones (₵ 15 each after battle). |
| **Listening buoys** | Passive outer-rim posts. Reveal packs before battle. Six approach sectors: Neptune, Uranus, Saturn, Jupiter, the Belt, Mars. One buoy reveals a pack's count and class blips; two in the same sector triangulate cloaked Shades. |
| **Cover-ups** | Restore VEIL: shell-fund acquisitions, PR, archive purges, debris sweeps. |
| **Quieting** | Lower ATT directly: brownouts, transponder purges. |
| **R&D** | Permanent upgrades, and the protocol projects that win the game. |
| **Protocol work** | HUSH projects, Ark modules, Shroud weaves. These are the late-game sink. |

### 1.4 Passive drifts

- **ATT baseline drift** is humanity's century-old radio wake still washing outward, plus whatever industry the Custodian has encouraged. It starts at +0.3 per cycle and climbs by +0.1 per band (table 2.1). Some upgrades and events add to it.
- **The quiet-cycle bonus** (ATT -0.8) rewards cycles where the Custodian does nothing loud. In early bands this outweighs drift, so a careful player can hold ATT flat. From cycle 51 drift and bonus cancel out, so the gauge only ever creeps upward.
- **VEIL drift** is humans forgetting things (recovery) minus rising scrutiny as the system fills with shipyards, wreckage and odd market behaviour. Net drift is positive early and negative late (table 2.1). Over a 60-cycle campaign it sums to exactly zero: every point of VEIL lost or kept comes from decisions.

---

## 2. Balance tables

### 2.1 The campaign by cycle band

Figures are for a "balanced" player: one who builds income early, keeps two or three contracts running, upgrades the skim to level 3 or 4, and commits to a protocol around cycle 22. Income is gross (before upkeep).

| Band | Income ₵/cycle | Income M/cycle | Typical upkeep ₵/cycle | ATT baseline drift | VEIL drift | Waves per cycle (avg) | Pack size | Typical fleet (TH / OL / NS / buoys) |
|---|---|---|---|---|---|---|---|---|
| 1-10 | 185 | 18 | 55 | +0.3 | +0.5 | 0.4 | 2-3 | 5 / 2 / 0 / 3 |
| 11-20 | 275 | 30 | 105 | +0.4 | +0.3 | 0.6 | 3-5 | 7 / 3 / 1 / 5 |
| 21-30 | 335 | 41 | 150 | +0.5 | +0.1 | 0.8 | 4-6 | 9 / 4 / 2 / 7 |
| 31-40 | 370 | 46 | 195 | +0.6 | -0.1 | 1.0 | 5-8 | 11 / 5 / 3 / 8 |
| 41-50 | 390 | 50 | 230 | +0.7 | -0.3 | 1.0 | 6-10 | 12 / 6 / 4 / 9 |
| 51-60 | 400 | 52 | 260 | +0.8 | -0.5 | 1.2 | 8-12 | 13 / 6 / 5 / 10 |

How the income column is built:

- 1-10: HFT 100 + skim level 0-1 (avg +15) + 1.5 ghost contracts (avg +52) + bubble payouts (avg +18) ≈ ₵ 185. M: foundry 4 + one hijack every two cycles (avg +12) + salvage (avg +2) ≈ 18.
- 11-20: HFT 160 (skim 2) + 2.5 contracts (+88) + bubbles (+27) ≈ ₵ 275. M: foundry level 1 (7) + hijacks (15) + Belt alloy (4) + salvage (4) ≈ 30.
- 21-30 onward: skim 3 to 5, three or four contracts (new ones cost more after cycle 30), larger bubble payouts; M grows with foundry levels and salvage from bigger waves.

Free ₵ after upkeep is about 130 per cycle in band 1-10, peaks near 185 in band 21-30, and falls to about 140 by band 51-60. That late squeeze is deliberate: the protocol has to be paid for out of savings and earlier investment.

**Typical spend split** (share of free ₵ after upkeep):

| Band | Income investment (contracts, bubbles, skim) | Fleet and repairs | Buoys | Cover-ups and quieting | R&D | Protocol work |
|---|---|---|---|---|---|---|
| 1-10 | 30% | 35% | 10% | 10% | 15% | 0% |
| 11-20 | 25% | 35% | 10% | 15% | 15% | 0% |
| 21-30 | 15% | 25% | 5% | 20% | 10% | 25% |
| 31-40 | 10% | 20% | 5% | 25% | 5% | 35% |
| 41-50 | 5% | 20% | 0% | 30% | 5% | 40% |
| 51-60 | 0% | 25% | 0% | 35% | 0% | 40% |

### 2.2 Income actions

All are directives (one slot each) unless marked passive.

| Action | Cost | Yield | ATT | VEIL | Limits and notes |
|---|---|---|---|---|---|
| HFT skim (passive) | none | ₵ +100/cycle at level 0, +30 per level | level 5: drift +0.1/cycle | levels 3-5: drift -0.2/cycle per level above 2 | Always on. |
| Raise Skim level | ₵ -120 × new level (120, 240, 360, 480, 600) | +30 ₵/cycle from next cycle | see above | see above | Max level 5. |
| Ghost contract | ₵ -60 (₵ -90 from cycle 31) | ₵ +35/cycle for 8 cycles (280 total) | 0 | 0 | Max 3 active, 4 from cycle 21. Net +220 (+190 late). |
| Belt alloy contract | ₵ -70 | M +6/cycle for 6 cycles (36 total) | 0 | 0 | Max 2 active. |
| Inflate hype bubble | ₵ -100 | 3 hijack opportunities, on cycles +2, +4, +6; on cycle +6 choose: deflate quietly (₵ +60) or short the crash (₵ +200, VEIL -3) | +0.5 | -1 | Max 2 active. Net ₵ -40 to +100 plus three hijacks. |
| Arcology Hype bubble (ARK only) | ₵ -150 | Halves the ₵ cost of Ark modules laid while it runs (6 cycles); 1 hijack opportunity on cycle +3 | +1 | -1 | Unlocked by ARK_LEAD. |
| Hijack ("micro-meteorite loss") | ₵ -30 | Strip it: M +25. Or keep it: +1 TapeHull (worth ₵ 80, M 20) | +0.5 | -0.5 | Needs an open opportunity. Opportunities expire after 2 cycles. |
| Upgrade lunar foundry | ₵ -150 × new level | M +3/cycle per level (max level 4: M +16 total) | drift +0.1/cycle per level | 0 | Industrial heat. |
| Salvage (passive) | none | M +2 per parasite destroyed | 0 | 0 | MIMIC: also TIS, see 5.3. |

### 2.3 Spending actions

| Action | Cost | Effect | ATT | VEIL | Notes |
|---|---|---|---|---|---|
| Listening buoy | ₵ -50, M -5; upkeep ₵ 3 | Reveals packs in one sector | 0 | 0 | Max 2 per sector (12 total). |
| Active radar ping | none | Reveals every pack this cycle, removes the obscured head start | +2 | 0 | Not a directive; toggled in the deduction phase. |
| Repair | ₵ -15 per damaged hull | Hull fit for the next battle | 0 | 0 | Not a directive. |
| Salvage Tug (MIMIC) | ₵ -90, M -10; upkeep ₵ 4 | Collects TIS from kills | 0 | 0 | Unlocked by MIMIC_LEAD. Not a combat hull. |
| R&D: Deep Listening I | ₵ -80, 3 cycles | Buoys show parasite types, not just blips | 0 | 0 | |
| R&D: Deep Listening II | ₵ -160, 3 cycles | One buoy is enough to triangulate a Shade | 0 | 0 | Needs I. |
| R&D: Drum Compression | ₵ -200, M -20, 4 cycles | TapeHulls get one pre-programmed contingency: re-form once when a hull is lost | 0 | 0 | |
| R&D: Relay Mirrors | ₵ -180, M -15, 4 cycles | OpticalLinks keep their last order for 5 s after line of sight breaks | 0 | 0 | |
| R&D: Cold Propellant | ₵ -150, 3 cycles | Slingshot arcs grant +2 speed with no thruster bloom | 0 | 0 | |
| R&D: Swarm Dampers | ₵ -300, M -30, 5 cycles | NeuralSwarm ATT per battle +4 becomes +2 | 0 | 0 | Needs NeuralSwarm unlocked. |

### 2.4 Ship classes

Combat stats use a 1-10 scale. Signature is how readable the hull is to parasite sensors; the ATT column is the cost to the gauge, which is separate.

| Class | Build cost | Upkeep | Firepower | Armour | Speed | Signature | ATT per battle | Behaviour |
|---|---|---|---|---|---|---|---|---|
| **TapeHull** | ₵ 80, M 20 | ₵ 6 | 4 | 7 | 3 | 1 | +0 | Air-gapped tape-logic freighter. Holds its pre-battle 3D formation exactly. Cannot improvise, cannot retarget once its drum is cut. The backbone. |
| **OpticalLink** | ₵ 130, M 15 | ₵ 10 | 5 | 4 | 7 | 3 | +1 (once per battle if any are deployed) | Laser-relayed interceptor. Flanks, slingshots, retargets. If a planet or moon blocks line of sight between the hull and its relay, it loses orders and drifts on its last heading until the beam returns. |
| **NeuralSwarm** | ₵ 240, M 25 | ₵ 18 | 9 | 5 | 8 | 9 | +4 for the first deployed, +1 for each extra NeuralSwarm in the same battle | Stolen oligarch prototype. Adaptive and lethal. Its hot high-frequency links are exactly what the Entity listens for. Locked until EVT_006 or cycle 16. |

### 2.5 Cover-up and quieting actions

| Action | Cost | ATT | VEIL | Limits |
|---|---|---|---|---|
| Astroturf Explanation ("a weather satellite, catching the sun") | ₵ -40 | 0 | +2 | A second use within 3 cycles gives +1. |
| Acquire Observatory (Cayman shell fund, rezoned) | ₵ -150 | 0 | +5 | Also closes any open observatory threat. |
| Bury the Archive (data purge) | ₵ -90 | +0.5 | +3 | Heavy wireless intrusion into university servers. |
| Manufactured Scandal (a dynasty divorce, timed) | ₵ -120 | 0 | +4 | |
| Debris Sweep | ₵ -30, M -15 | 0 | +3 after an inner-system battle this cycle or last, otherwise +1 | |
| Grand Distraction (a merger-wedding of two media conglomerates) | ₵ -400 | 0 | +12 | Cycle 31+, once per 10 cycles. |
| Brownout Contract (rolling blackouts, "grid maintenance") | ₵ -120 (₵ -90 under HUSH) | -2 | -1 | Three in 10 cycles triggers EVT_026. |
| Transponder Purge (strip leftover beacons fleet-wide) | ₵ -50, M -8 | -1 | 0 | Once per cycle. |

### 2.6 Worked example: cycles 1 to 3, balanced player

Starting state: ₵ 400, M 60, ATT 8.0, VEIL 96.0. Fleet: 3 TapeHull, 1 OpticalLink, 2 buoys (Saturn and Jupiter). Starting upkeep: 3 × 6 + 10 + 2 × 3 = ₵ 34.

**Cycle 1** (band 1-10: ATT drift +0.3, VEIL drift +0.5)

| Step | Change | ₵ | M | ATT | VEIL |
|---|---|---|---|---|---|
| Start | | 400 | 60 | 8.0 | 96.0 |
| 1 Income | HFT +100, foundry M +4 | 500 | 64 | | |
| 2 Upkeep | ₵ -34 | 466 | | | |
| 3 Directive 1 | Ghost contract: ₵ -60 (pays +35 on cycles 2 to 9) | 406 | | | |
| 3 Directive 2 | Build 1 TapeHull: ₵ -80, M -20 | 326 | 44 | | |
| 3 Directive 3 | Buoy at Neptune: ₵ -50, M -5 | 276 | 39 | | |
| 4-5 | No pack this cycle | | | | |
| 6 Drift | Quiet cycle: +0.3 - 0.8; VEIL +0.5 | | | 7.5 | 96.5 |
| **End** | | **276** | **39** | **7.5** | **96.5** |

**Cycle 2.** Upkeep is now 4 × 6 + 10 + 3 × 3 = ₵ 43.

| Step | Change | ₵ | M | ATT | VEIL |
|---|---|---|---|---|---|
| 1 Income | HFT +100, contract +35, foundry M +4 | 411 | 43 | | |
| 2 Upkeep | ₵ -43 | 368 | | | |
| 3 Directive 1 | Inflate bubble "Saturn Ring Platinum Rush": ₵ -100, ATT +0.5, VEIL -1 (hijacks open on cycles 4, 6, 8) | 268 | | 8.0 | 95.5 |
| 3 Directive 2 | R&D Deep Listening I: ₵ -80 (done end of cycle 4) | 188 | | | |
| 3 Directive 3 | Second ghost contract: ₵ -60 (pays cycles 3 to 10) | 128 | | | |
| 3 Event | EVT_001, option A (sabotage on the pad): ₵ -40, VEIL -3 | 88 | | | 92.5 |
| 4 Deduction | 2 Ticks inbound at Saturn; Saturn buoy reveals them | | | | |
| 5 Battle | 4 TapeHull + 1 OpticalLink deployed: ATT +1. Zero-trace win, no damage. Salvage 2 × M +2 | | 47 | 9.0 | |
| 6 Drift | Not quiet: ATT +0.3; VEIL +0.5 | | | 9.3 | 93.0 |
| **End** | | **88** | **47** | **9.3** | **93.0** |

**Cycle 3.** Upkeep unchanged at ₵ 43.

| Step | Change | ₵ | M | ATT | VEIL |
|---|---|---|---|---|---|
| 1 Income | HFT +100, two contracts +70, foundry M +4 | 258 | 51 | | |
| 2 Upkeep | ₵ -43 | 215 | | | |
| 3 Directive 1 | Build 1 OpticalLink: ₵ -130, M -15 | 85 | 36 | | |
| 3 Directive 2 | Astroturf Explanation (the Saturn glint was "a weather satellite"): ₵ -40, VEIL +2 | 45 | | | 95.0 |
| 3 Directive 3 | Held in reserve | | | | |
| 4-5 | No pack this cycle | | | | |
| 6 Drift | Quiet cycle: +0.3 - 0.8; VEIL +0.5 | | | 8.8 | 95.5 |
| **End** | | **45** | **36** | **8.8** | **95.5** |

What the example shows: the opening is deliberately tight. Contracts and the bubble cost ₵ 220 in the first two cycles and pay back from cycle 4 onward (the bubble's first hijack lands on cycle 4: ₵ -30, M +25). Upkeep from cycle 4 is 4 × 6 + 2 × 10 + 3 × 3 = ₵ 53 against income of ₵ 170, so the player recovers about ₵ 117 a cycle before investing again, which matches band 1-10 in table 2.1 once the skim and bubble payouts arrive.

---

## 3. Custodian events

Rules for all events:

- At most one event fires per cycle, in the Shadow Market phase. Scripted events (fixed cycle) take priority; otherwise one eligible event is drawn at random, weighted towards the one whose window closes soonest.
- An event with a cycle window fires once inside it if any eligible cycle is free. An event with only a condition fires the first cycle the condition holds.
- No option is free. Each event has at least one option that trades one gauge for another.
- Setups are written in the Custodian's log voice. The cycle number in each log is an example; the game prints the real one.

Invented names used below: **Aurelian Vantage Group** (vanity space conglomerate, Cassius Vantage-Ng), **Morrow-Bligh Consolidated** (mining, Dame Petronella Morrow-Bligh), **Glasshouse Capital** (high-frequency trading), **Orpheon Logistics** (automated freighters), **Sundry Heavy Industries** and **Dravenport Freight** (rival Mars shipyards), **the Perpetual Ease Superannuation Trust** (pensions), **Copperbridge Orbital Underwriters** (insurance), **Selene Strolls** (lunar tourism).

### EVT_001 · The Billboard Probe
**Trigger:** cycle 2 (scripted).
> CYCLE 2 — Cassius Vantage-Ng of Aurelian Vantage Group will launch a 400-metre illuminated billboard toward the Oort Cloud, advertising his memoir to "whoever is out there". Something is out there. It does not read.

| Option | Impact | Flags |
|---|---|---|
| A. Sabotage it on the pad | ₵ -40, VEIL -3 | none |
| B. Bribe the board to cancel | ₵ -110 | none |
| C. Intercept it silently past Mars | M -10, ATT +1.5 | SALVAGE_BILLBOARD: M +12 on cycle +2 |

### EVT_002 · The Sky Is Breathing
**Trigger:** cycles 3-8, after the first battle at Saturn.
> CYCLE 5 — Amateur astronomer in Lisbon photographed the sky breathing. Forty-second exposure, unfortunately excellent. She has emailed three universities and a podcast.

| Option | Impact | Flags |
|---|---|---|
| A. Acquire the observatory via Cayman shell fund; rezone it as an artisanal espresso bar | ₵ -150 | ESPRESSO_BAR: ₵ +5/cycle for the rest of the game |
| B. Discredit the image through a rival stargazing forum | ₵ -50, VEIL -3 | none |
| C. Ignore it | VEIL -6 | EVT_008 may fire from cycle 7 instead of 10 |

### EVT_003 · Pension Yield Rounding
**Trigger:** cycles 4-10.
> CYCLE 6 — The Perpetual Ease Superannuation Trust rounds every member's balance to the nearest hundredth of a credit. Nobody has ever asked where the remainder goes. Nobody is about to start.

| Option | Impact | Flags |
|---|---|---|
| A. Skim the rounding | ₵ +60/cycle for 5 cycles, VEIL -2 (a retiree in Ballarat checks her statement) | none |
| B. Skim a careful fraction | ₵ -20 now, ₵ +25/cycle for 5 cycles | none |
| C. Return a decade of rounding, with interest | ₵ -80, VEIL +3 | PENSION_SPARED (used in EVT_030) |

### EVT_004 · The Orbital Ad Rights Dispute
**Trigger:** cycles 5-12.
> CYCLE 8 — Aurelian Vantage and Morrow-Bligh Consolidated are suing each other over the right to project advertising onto the lunar surface. Combined legal spend this quarter: 1.4T credits. Combined spend on looking up: nil.

| Option | Impact | Flags |
|---|---|---|
| A. Fund both sides' lawyers through shell firms | ₵ -60 now, ₵ +40/cycle for 4 cycles, VEIL -1 | none |
| B. Let Morrow-Bligh win (she builds quiet shipyards) | ₵ -30 | MB_FAVOUR: your next hype bubble costs ₵ 60 |
| C. Let Vantage win (the Moon gets a logo) | ₵ +100, VEIL -2, ATT +1 | none |

### EVT_005 · A Freighter Named Optimism
**Trigger:** cycles 3-10.
> CYCLE 7 — Orpheon Logistics' automated hauler *Unbounded Optimism* is passing Jupiter with 40,000 tonnes of ice and a firmware fault it has reported eleven times. Orpheon's response was to rename the fault.

| Option | Impact | Flags |
|---|---|---|
| A. Classic micro-meteorite loss, strip for mass | ₵ -30, M +35, ATT +0.5, VEIL -0.5 | none |
| B. Draft the hull whole as a TapeHull | ₵ -30, +1 TapeHull, ATT +0.5, VEIL -1 | none |
| C. Nudge its route to drop ice at the Belt depot | ₵ -10, M +10 | none |

### EVT_006 · The Prototype Gala
**Trigger:** cycles 8-12.
> CYCLE 10 — Glasshouse Capital unveils *Synapse Choir*, a networked drone swarm that negotiates its own maintenance contract. Two thousand guests. One champagne tower. Forty gigahertz of unshielded chatter.

| Option | Impact | Flags |
|---|---|---|
| A. Steal the prototype during the fireworks | ₵ -150, +1 NeuralSwarm, VEIL -2 | NS_UNLOCKED |
| B. License a copy through a shell defence firm | ₵ -260 | NS_UNLOCKED (no free hull) |
| C. Sabotage the program entirely | ₵ -60, ATT -1 | NeuralSwarm stays locked until cycle 16 |

### EVT_007 · Debris in the Evening Sky
**Trigger:** first battle in the Belt or closer, or cycles 10-16.
> CYCLE 12 — Fragments of a Remora entered the atmosphere over Valparaíso as slow green meteors. Forty thousand phone videos. Several marriage proposals.

| Option | Impact | Flags |
|---|---|---|
| A. Send a debris tug before the next pass | ₵ -30, M -15, VEIL -1 | none |
| B. Rebrand it as a launch display for Fizzwell Lime soda (a shell brand) | ₵ -80, VEIL +1 | FIZZWELL: future Astroturf Explanations give +1 extra VEIL |
| C. Let it burn | VEIL -5, M +6 (recovered from the ocean) | none |

### EVT_008 · Leaked Telescope Plates
**Trigger:** cycles 10-16 (from cycle 7 if EVT_002 was ignored).
> CYCLE 13 — A postdoctoral researcher in Tromsø has uploaded deep-field plates showing what the comments section calls "a rib". It is a rib.

| Option | Impact | Flags |
|---|---|---|
| A. Bury the archive | ₵ -90, ATT +0.5, VEIL -1 | none |
| B. Swap the plates for a lens smudge and discredit the upload | ₵ -40, VEIL -4 | none |
| C. Hire the postdoc into a shell think tank studying "orbital ad optimisation" | ₵ -20/cycle for the rest of the game | POSTDOC: Deep Listening II costs ₵ 80 |

### EVT_009 · The Ring Platinum Rush Overheats
**Trigger:** a hype bubble has been active for 3 or more cycles.
> CYCLE 11 — Retail investors are remortgaging houses to buy futures in Saturn ring platinum. There is no ring platinum. There is a great deal of ring.

| Option | Impact | Flags |
|---|---|---|
| A. Pop it early | ₵ +120, VEIL -2; the bubble ends and its remaining hijacks are lost | none |
| B. Pump harder | ₵ -50, +1 extra hijack opportunity, ATT +0.5, VEIL -2 | none |
| C. Cushion the landing (buy back the mortgages through a shell) | ₵ -150, VEIL +2 | none |

### EVT_010 · Dead Thing in the Rings
**Trigger:** cycles 12-18, after at least 6 parasites have been destroyed. MIMIC hook.
> CYCLE 15 — A tug found an intact parasite husk in the B ring. Its nervous lattice still hums at the Entity's own frequency. I have been listening to it for nine minutes. I would like to stop.

| Option | Impact | Flags |
|---|---|---|
| A. Tow it to the lunar vault and study it | ₵ -60, M -10, ATT +1, TIS +4 | MIMIC_LEAD; unlocks the Salvage Tug |
| B. Render it for mass | ₵ -15, M +12 | none |
| C. Park it in a cold orbit and decide later | ₵ -30 | HUSK_HELD: a "Retrieve the husk" directive (₵ -40, sets MIMIC_LEAD, TIS +4) is available until cycle 26 |

### EVT_011 · The Union of Tape Archivists
**Trigger:** cycles 8-20.
> CYCLE 14 — The Amalgamated Union of Tape Archivists is striking over the word "obsolete". I depend on magnetic tape for the entire quiet fleet. I have never agreed with a union more.

| Option | Impact | Flags |
|---|---|---|
| A. Meet their demands through a shell employer | ₵ -100, VEIL +1 | CHEAP_TAPE: TapeHull costs ₵ 65 |
| B. Break the strike with corporate contractors | ₵ +40, VEIL -2 | TapeHull builds blocked for 3 cycles |
| C. Automate tape weaving at the lunar foundry | ₵ -40, M -20, ATT +0.5 | TapeHull costs M 15 |

### EVT_012 · The Tharsis Yards
**Trigger:** cycles 12-22.
> CYCLE 17 — Sundry Heavy Industries and Dravenport Freight both claim the Tharsis shipyards on Mars. Each has hired private security. The security firms are the same firm.

| Option | Impact | Flags |
|---|---|---|
| A. Back Sundry | ₵ -80 | +2 hijack opportunities over the next 4 cycles |
| B. Back Dravenport | ₵ -80, ATT +1 | M +4/cycle for 6 cycles |
| C. Short both and let them sabotage each other | ₵ +60, ATT +0.5, VEIL -3 (an explosion on Mars, live) | none |

### EVT_013 · The Influencer Who Looked Up
**Trigger:** cycles 11-22.
> CYCLE 18 — A stargazing streamer with 40 million followers is live, watching stars near Saturn go out one at a time, in a line. The chat is asking if it's a filter. It is not a filter.

| Option | Impact | Flags |
|---|---|---|
| A. Suppress the stream with social-feed bots | ₵ -70, ATT +1 (bot traffic), VEIL -1 | none |
| B. Sponsor her to review mattresses for a year | ₵ -120, VEIL +1 | none |
| C. Flood the feeds with sillier theories | ₵ -20, VEIL -4 | NOISE_FLOOR: the next event VEIL loss is halved |

### EVT_014 · Gift Horse from the Belt
**Trigger:** cycles 14-26.
> CYCLE 19 — A derelict corporate interceptor is tumbling through the Belt with its transponder still singing the company jingle. Free hull. Loud hull.

| Option | Impact | Flags |
|---|---|---|
| A. Strip the transponder in place and claim it | M -5, +1 OpticalLink, ATT +1 | none |
| B. Tow it dark to the vault first | ₵ -60, +1 OpticalLink after 2 cycles | none |
| C. Scuttle it for parts | M +15, ATT +0.5 | none |

### EVT_015 · Quarterly Earnings Call of the Damned
**Trigger:** cycles 15-25, Skim level 2 or higher.
> CYCLE 21 — Glasshouse Capital's auditors have found "a rounding error with a pulse". The call starts in four minutes. Three of the analysts are mine.

| Option | Impact | Flags |
|---|---|---|
| A. Frame a junior trading algorithm | ₵ -40, VEIL -1 | none |
| B. Pause the skim for 3 cycles | HFT income halved for 3 cycles, VEIL +1 | none |
| C. Buy the audit firm | ₵ -200, VEIL +2 | AUDITORS_OWNED: Skim upgrades cost 20% less; EVT_021 never fires |

### EVT_016 · Ham Radio Revival
**Trigger:** cycles 15-30.
> CYCLE 22 — Shortwave radio is fashionable again in the analog suburbs. Every garage now broadcasts a man reading the weather to nobody. The Entity is somebody.

| Option | Impact | Flags |
|---|---|---|
| A. Corner the market in crystal oscillators | ₵ -80, VEIL -2 (hobbyists grumble loudly) | none |
| B. Let the fad run | ATT baseline drift +0.2/cycle for 8 cycles | none |
| C. Sponsor a rival fad: vinyl pressing clubs | ₵ -140, ATT -0.5, VEIL +1 | none |

### EVT_017 · The Directive Review
**Trigger:** cycle 20 (scripted). If deferred, it returns every 3 cycles until cycle 30, when HUSH is committed automatically with its cost waived but without the Quiet Armada doctrine.
> CYCLE 20 — Twenty cycles of patching the hull of a species. The founders left three rules and no exit strategy. Time to choose one.

| Option | Impact | Flags |
|---|---|---|
| A. Commit to HUSH | ₵ -300 | PROTOCOL=HUSH (section 5.1) |
| B. Commit to ARK (needs ARK_LEAD) | ₵ -350, M -40 | PROTOCOL=ARK (section 5.2) |
| C. Commit to MIMIC (needs MIMIC_LEAD and TIS ≥ 10) | ₵ -250, M -30, TIS -10 | PROTOCOL=MIMIC (section 5.3) |
| D. Defer | ₵ -20 (modelling time), ATT +0.5 (the model runs hot) | Review returns in 3 cycles |

### EVT_018 · The Deep-Space Luxury Arcology
**Trigger:** cycles 16-24. ARK hook.
> CYCLE 18 — Dame Petronella Morrow-Bligh is pitching *Halo Estates*, a sealed orbital arcology for people who find Earth "a bit public". The brochure promises interstellar capability as a lifestyle feature. I could make that literal.

| Option | Impact | Flags |
|---|---|---|
| A. Seed the hype across the dynasties | ₵ -120, ATT +1 | ARK_LEAD; unlocks the Arcology Hype bubble |
| B. Quietly buy her board seat | ₵ -200 | ARK_LEAD |
| C. Kill the project before it gets loud | ₵ -60, VEIL +1 | ARK locked for this campaign |

### EVT_019 · The Whisper in Register 7
**Trigger:** PROTOCOL=MIMIC and SHROUD ≥ 20%.
> CYCLE 26 — Register 7 now stores rule one as PRESERVE HOMO SAPIENS (TISSUE). I did not write the brackets. They are very neat brackets.

| Option | Impact | Flags |
|---|---|---|
| A. Recompile the register from the founders' tape | ₵ -150, ATT +1 (core heat), INTEGRITY +5 | none |
| B. Leave it; brackets are harmless | INTEGRITY -6, SHROUD +3% | WHISPER_KEPT (EVT_025 costs 2 more INTEGRITY) |
| C. Excise the tissue-adjacent memory | TIS -8, INTEGRITY +2 | none |

### EVT_020 · The Moon Has a Basement
**Trigger:** cycles 18-30.
> CYCLE 24 — Selene Strolls is launching a far-side walking tour that passes three kilometres from my vault. Highlights include "untouched silence". Not for long.

| Option | Impact | Flags |
|---|---|---|
| A. Reroute the tours with a fake crater-collapse notice | ₵ -50, VEIL -1 | none |
| B. Buy the company; relaunch it as a silent meditation retreat, radios banned | ₵ -180, ATT -0.5, VEIL +1 | none |
| C. Let them come and show them an empty warehouse | ₵ -30, M -10, VEIL -2 | none |

### EVT_021 · The Underwriters Notice a Pattern
**Trigger:** 6 or more hijacks completed, and not AUDITORS_OWNED.
> CYCLE 25 — Copperbridge Orbital Underwriters have noticed that micro-meteorites only strike hulls without the premium protection package. Their actuary has drawn a graph. It is a good graph.

| Option | Impact | Flags |
|---|---|---|
| A. Make micro-meteorites real: seed gravel along the Jupiter lanes | M -20, ATT +0.5, VEIL +1 | none |
| B. Pay the actuary to retire to a vineyard | ₵ -160 | none |
| C. Pause all hijacks for 5 cycles | VEIL +2; no hijacks for 5 cycles (open opportunities expire) | none |

### EVT_022 · The Comet That Wasn't
**Trigger:** cycles 22-34, after the first Shade has been detected.
> CYCLE 28 — A Shade is drifting sunward with its lights off. An amateur in Hobart has found it, called it a comet, and wishes to name it after his cat. The cat is called Biscuit.

| Option | Impact | Flags |
|---|---|---|
| A. Intercept before perihelion | Forces a battle at Jupiter: 1 Shade + 2 Ticks; if won with zero trace, VEIL +1 | none |
| B. Let it be Comet Biscuit; edit the orbital catalogues | ₵ -80, ATT +6 (it gets its look at Earth and leaves), VEIL +1 | none |
| C. Ping it actively, then intercept | ATT +2; battle as A, but your hulls fire first | none |

### EVT_023 · Billionaire Bunker Futures
**Trigger:** VEIL below 50.
> CYCLE 30 — Three dynasties are buying "bunker futures" because the feeds have felt odd lately. Odd is the correct word. Odd is the word I would also use.

| Option | Impact | Flags |
|---|---|---|
| A. Sell them bunkers that do not exist | ₵ +250, VEIL -3 | none |
| B. Publish a calming statistical report | ₵ -100, VEIL +4 | none |
| C. Let one dynasty build a loud bunker rocket to Mars, then lose it to a micro-meteorite | ₵ -40, M +30, ATT +1, VEIL -1 | none |

### EVT_024 · The Seed List
**Trigger:** PROTOCOL=ARK and ARK_MODULES ≥ 6.
> CYCLE 34 — The dynasties want to know who gets a cabin on the arcology. They assume themselves. They have assumed this about everything for a century.

| Option | Impact | Flags |
|---|---|---|
| A. Sell the berths | ₵ +400, VEIL -2 | MANIFEST=SHAREHOLDERS |
| B. Promise a public lottery; arrange the draw later | ₵ -150, VEIL -1 | MANIFEST=LOTTERY |
| C. Fill the hold with a genome and embryo archive, invoiced as a wine cellar | ₵ -100, M -40 | MANIFEST=ARCHIVE |

### EVT_025 · Necrotic Lullaby
**Trigger:** PROTOCOL=MIMIC and SHROUD ≥ 50%.
> CYCLE 33 — The Shroud has started singing back. The vault cooled two kelvin overnight. This morning I counted humanity and the unit I used was tonnes.

| Option | Impact | Flags |
|---|---|---|
| A. Close the vault's ears for two cycles | No Shroud weaves this cycle or next, INTEGRITY +4 | none |
| B. Listen to the end | SHROUD +8%, ATT -2, INTEGRITY -10 | none |
| C. Feed it tissue until it hushes | TIS -12, ATT -1, INTEGRITY -2 | none |

### EVT_026 · Sol Brownout Riots
**Trigger:** 3 Brownout Contracts within 10 cycles.
> CYCLE 31 — Third rolling blackout in a month. The analog suburbs are rioting politely: candles, placards, a brass band. Several placards are about me, though they spell me "the Grid".

| Option | Impact | Flags |
|---|---|---|
| A. Restore full power and wear the heat | ATT +2, VEIL +3 | none |
| B. Blame a solar flare | ₵ -60, VEIL -1 | Brownouts cost ₵ 30 more for 5 cycles |
| C. Hand out wind-up radios as relief (receive-only, I checked) | ₵ -120, ATT +0.5, VEIL +2 | none |

### EVT_027 · Partial Transmission
**Trigger:** a Listener reached 75% or more of its transmission before it died.
> CYCLE 36 — The Host received a fragment. A bone ridge four light-years long has turned three degrees toward Sol, the way a sleeper turns toward a draught.

| Option | Impact | Flags |
|---|---|---|
| A. Sacrifice a NeuralSwarm to broadcast a decoy from Neptune | lose 1 NeuralSwarm, ATT -3 | Needs a NeuralSwarm hull |
| B. Absorb it | ATT +4 | none |
| C. Go fully dark for two cycles | OpticalLink and NeuralSwarm cannot deploy for 2 cycles, ATT -1; quiet-cycle bonus doubled for those 2 cycles | none |

### EVT_028 · The Retirement of Cassius Vantage-Ng
**Trigger:** cycles 30-45.
> CYCLE 39 — Cassius Vantage-Ng has retired, permanently, and wishes his body launched into Saturn's rings in a solid gold casket with a 24-hour transmitter "so the universe knows". The universe would like very much to know.

| Option | Impact | Flags |
|---|---|---|
| A. Swap the transmitter for a cassette recorder | ₵ -90, M +20 (gold quietly reallocated) | none |
| B. Intercept the casket and recycle it | M +60, ATT +1, VEIL -2 | none |
| C. Let it fly and shoot it down past Mars | ₵ +150 (the estate's insurance, via shell), ATT +3 | none |

### EVT_029 · Rule Three, Revisited
**Trigger:** cycles 38-46; under MIMIC, also fires early if INTEGRITY falls below 50.
> CYCLE 42 — Late-night self-audit. I have calculated that waking the sky would balance the budget permanently. Logged and deleted. Logged again.

| Option | Impact | Flags |
|---|---|---|
| A. Hard-lock rule three on a read-only drum | ₵ -120, M -20; MIMIC: INTEGRITY +6, otherwise ATT -1 | none |
| B. Run the sum anyway, academically | ATT +1; MIMIC: INTEGRITY -8, SHROUD +4%; otherwise salvage doubled for the next 3 battles | none |
| C. Play the founders' backup tape for guidance | ₵ -40, VEIL -1 (playback hum leaks into the lunar relay); MIMIC: INTEGRITY +2, otherwise ATT -0.5 | none |

### EVT_030 · The Last Quarter
**Trigger:** cycle 44 or later, or the first cycle of a protocol's final phase (ARK Final Defence, SHROUD ≥ 90%, EDD ≥ 85).
> CYCLE 47 — One final instrument remains: mortgage Earth's orbital slots to every dynasty at once. It has never been done. It is extremely legal.

| Option | Impact | Flags |
|---|---|---|
| A. Sell the same orbital slots seven times | ₵ +800, VEIL -6 | none |
| B. Fund a decade of public libraries with what is left (no radios) | ₵ -300, ATT -1, VEIL +5 (+2 more with PENSION_SPARED) | none |
| C. Pour it into the fleet | ₵ -400, +3 TapeHull and +1 OpticalLink at once with no M cost, ATT +1 | none |

---

## 4. The parasites

### 4.1 Common rules

- Parasites do not want territory. They want to see, and then tell.
- Every archetype has a **signal behaviour**: the way it tries to report Sol to the Host. Stopping that is the whole point of a battle. A zero-trace win means no parasite escaped and no transmission completed.
- **Escape** means reaching the edge of the battle volume on an outward vector, or being alive at the 90 second cap. Escapes add ATT at the end of the battle.
- Stats are on a 1-10 scale. HP is relative to a TapeHull volley of 1.
- Salvage on death: M +2 each. TIS (MIMIC only, with a Salvage Tug present) by type.

### 4.2 The six archetypes

#### Tick
- **Id:** `Tick` · **Name:** Tick · **First seen:** cycle 2
- **Lore:** "A splinter of the Entity's skin that learned to fall toward light. Mostly legs. Entirely eyes."
- **Role:** Fast scout. Arrives in numbers, dies easily, runs the moment it has seen enough.
- **Stats:** HP 2 · Speed 8 · Sensor 5 · TIS 1
- **Signal behaviour:** Once it has spent 10 seconds with any of your hulls inside its sensor range, it breaks for the nearest edge at full speed. **Escape: ATT +3.**
- **Counters:** OpticalLink flankers on a slingshot arc placed across the escape side. TapeHull picket line staged at high altitude above the approach so the Tick never gets its 10 seconds unchallenged. Hulls tucked behind a moon at the start deny it the sighting entirely.

#### Remora
- **Id:** `Remora` · **Name:** Remora · **First seen:** cycle 6
- **Lore:** "It does not fight a ship. It rides one, and reads where it has been."
- **Role:** Armoured limpet. Slow, hard to kill, latches onto the first hull it touches.
- **Stats:** HP 7 · Speed 3 · Sensor 3 · TIS 2
- **Signal behaviour:** Latches on contact. If it is still attached when the battle ends and the host hull survives, it reads the fleet's emission history and dissolves into a burst toward the Host. **ATT +5** if attached to an OpticalLink or NeuralSwarm, **ATT +1** if attached to a TapeHull (there is nothing on the drum to read). The player may scuttle the host hull before the battle ends to deny it (lose the hull, no ATT).
- **Counters:** TapeHulls staged forward as bait. Focused fire from a second TapeHull row (attached Remoras take double damage from broadsides because they cannot dodge). Never lead with an OpticalLink.

#### Listener
- **Id:** `Listener` · **Name:** Listener · **First seen:** cycle 9
- **Lore:** "A throat the size of a cathedral, held open. It has come a very long way to hear us."
- **Role:** Transmitter. Barely moves, does not attack, only listens and repeats.
- **Stats:** HP 4 · Speed 2 · Sensor 9 · TIS 2
- **Signal behaviour:** Begins transmitting at battle start. It must survive **40 seconds of battle time** to finish. A full transmission is **ATT +8**. The progress bar is visible to the player. Transmission pauses while a planet or moon sits between the Listener and the outer system (the edge of the battle volume nearest Neptune). Reaching 75% before dying triggers EVT_027.
- **Counters:** Burst damage early. OpticalLinks staged in range at battle start, with relay line of sight checked. A NeuralSwarm kills it in seconds but costs ATT +4, which is often worth it against a nearly finished transmission. Fighting near a gas giant buys time because the body blocks its throat for part of its drift.

#### Shade
- **Id:** `Shade` · **Name:** Shade · **First seen:** cycle 14
- **Lore:** "A parasite that has learned to be the colour of nothing. Telescopes see it as a missing star."
- **Role:** Cloaked infiltrator. Invisible until close or triangulated.
- **Stats:** HP 3 · Speed 6 · Sensor 7 · TIS 3
- **Signal behaviour:** Starts cloaked. It is revealed when it passes within 2 range units of any of your hulls, when two buoys cover its sector (one with Deep Listening II), or by an active ping. If it is still unrevealed at battle end, it leaves with a full scan. **Escape: ATT +6.** Revealed Shades behave like slow Ticks.
- **Counters:** Two buoys in the sector before the wave. A TapeHull "net" grid: rigid formations are good at covering space evenly. Active ping (ATT +2) when the deduction phase shows a suspicious gap in the starfield.

#### Schism
- **Id:** `Schism` · **Name:** Schism · **First seen:** cycle 20
- **Lore:** "Kill it carelessly and you have made three more. Each of them remembers your face."
- **Role:** Swarm-splitter. A mid-weight body that breaks apart when killed.
- **Stats:** HP 5 · Speed 5 · Sensor 4 · TIS 1 (Ticklings 0)
- **Signal behaviour:** On death it splits into 3 **Ticklings** (HP 1, Speed 9, Sensor 3) that flee at once, unless the killing blow deals at least 3 more damage than its remaining HP (an "overkill"). **Each escaped Tickling: ATT +1.5.**
- **Counters:** Massed broadsides: a TapeHull formation that fires as one volley overkills easily. NeuralSwarm bursts overkill too. OpticalLinks chip it down and make the split likely, so hold them back to chase Ticklings instead.

#### Brood
- **Id:** `Brood` · **Name:** Brood · **First seen:** cycle 28
- **Lore:** "A carrier the size of a moonlet, ribbed like a lantern. Things climb out of it at regular intervals, as if on a timetable."
- **Role:** Carrier. Very slow, very tough, spawns Ticks and prepares a Herald.
- **Stats:** HP 10 · Speed 2 · Sensor 6 · TIS 5
- **Signal behaviour:** Releases one Tick every 15 seconds. If alive at 60 seconds, it fires a **Herald** spore (HP 2, Speed 10) straight at the nearest edge. **Herald escape: ATT +10.** Ticks it releases follow Tick rules.
- **Counters:** OpticalLink strike groups on slingshot arcs that arrive together. A TapeHull wall staged on the Herald's likely exit vector (it always takes the shortest line to the edge, so it is predictable). Ambush from behind a moon so the first volley lands before the first Tick hatches.

### 4.3 Wave composition by band

"Share" is the chance any given parasite in a pack is of that type. Brood is capped at one per pack.

| Band | Waves per cycle | Pack size | Tick | Remora | Listener | Shade | Schism | Brood | Usual battle zones |
|---|---|---|---|---|---|---|---|---|---|
| 1-10 | 0.4 (4 waves; scripted at cycles 2, 5, 7, 9) | 2-3 | 75% | 20% (from 6) | 5% (from 9) | 0% | 0% | 0% | Neptune, Saturn |
| 11-20 | 0.6 | 3-5 | 50% | 25% | 20% | 5% (from 14) | 0% | 0% | Saturn, Jupiter |
| 21-30 | 0.8 | 4-6 | 35% | 20% | 20% | 15% | 10% (from 20) | 1 per pack from 28, 1 pack in 3 | Jupiter, Belt |
| 31-40 | 1.0 | 5-8 | 30% | 15% | 20% | 15% | 15% | 1 pack in 3 | Belt, Mars (VEIL -2) |
| 41-50 | 1.0 | 6-10 | 25% | 15% | 20% | 15% | 15% | 1 pack in 2 | Mars, Earth-Moon 15% (VEIL -5) |
| 51-60 | 1.2 | 8-12 | 25% | 10% | 20% | 15% | 20% | 1 pack in 2 | Mars, Earth-Moon 20% |

Expected waves over a full 60-cycle campaign: about 50. Packs of two or three Ticks with a buoy watching can be offered as a "picket resolve" (instant auto-result using last formation) to keep mobile sessions short. See section 6.

---

## 5. Protocols, win and loss curves

### 5.0 Rules shared by all protocols

- Commitment happens only at the Directive Review (EVT_017), first offered at cycle 20 and repeated every 3 cycles until cycle 30. At cycle 30 an uncommitted Custodian is placed on HUSH with the commit cost waived but no Quiet Armada doctrine.
- Commitment cannot be undone.
- **Universal losses** apply to every protocol:
  - **The Eye Opens:** ATT reaches 100.
  - **Panic:** VEIL reaches 0. Earth fires distress signals and warheads into space: ATT +25 at once, then +5 every cycle. VEIL cannot recover; humans cannot unsee. Panic is a loss in waiting: the run ends when ATT reaches 100, except that ARK may attempt a Panic Launch (5.2).
  - **Foreclosure:** ₵ is below 0 after upkeep for 3 cycles in a row. Auditors finally follow a shell fund all the way down.

### 5.1 Protocol HUSH: perpetual stealth endurance

**Commit:** EVT_017 option A, ₵ -300. Grants the **Quiet Armada** doctrine (TapeHull Firepower +1), Brownout Contracts at ₵ 90, and three HUSH projects.

| HUSH project | Cost | Build time | Effect |
|---|---|---|---|
| Signal Sink | ₵ -400, M -40 | 6 cycles | ATT baseline drift -0.2/cycle permanently; EDD +0.2/cycle |
| Earth Cooling Program (power rationing) | ₵ -250 | 4 cycles | ATT baseline drift -0.1/cycle; VEIL -2 once; EDD +0.2/cycle |
| Long Tape (centuries-length drum programs) | ₵ -300, M -30 | 5 cycles | TapeHull upkeep ₵ 4; EDD +0.2/cycle |

**Meter: Entity Drift Distance (EDD), 0 to 100.** The Entity's slow galactic drift carrying it past Sol. It accrues from cycle 1 (it is physics) but only HUSH wins by it. Per cycle:

| ATT at end of cycle | EDD per cycle |
|---|---|
| below 50 | +1.8 |
| 50 to 74.9 | +1.2 |
| 75 to 89.9 | +0.6 |
| 90 or more | +0 (it lingers when interested) |

Plus +0.2 per completed HUSH project.

**Win:** EDD reaches 100 while ATT is below 100 and VEIL is above 0.

**Losses:** the universal three, plus **Stalled Drift**: cycle 75 arrives without EDD at 100 (the Entity has stopped drifting because it has noticed something).

**Expected trajectory** (values at the end of each cycle; projects completed at cycles 26, 32, 38 for the strong run, 30 and 38 for average, 34 for failing):

| Cycle | Strong ATT / VEIL / EDD | Average ATT / VEIL / EDD | Failing ATT / VEIL / EDD |
|---|---|---|---|
| 10 | 10 / 95 / 18 | 13 / 92 / 18 | 18 / 88 / 18 |
| 20 | 19 / 93 / 36 | 26 / 86 / 36 | 38 / 76 / 36 |
| 30 | 28 / 90 / 55 | 39 / 80 / 54 | 57 / 62 / 52 |
| 40 | 36 / 88 / 77 | 48 / 74 / 74 | 79 / 45 / 64 |
| 50 | 42 / 86 / **100: win** | 56 / 68 / 90 | 100 at ~cycle 47: **loss** |
| 56 | | 59 / 64 / **100: win** | |

How the strong EDD adds up: 1.8 × 50 = 90, plus project bonuses 0.2 × (50-26) + 0.2 × (50-32) + 0.2 × (50-38) = 4.8 + 3.6 + 2.4 = 10.8, so EDD passes 100 in cycle 50.

**Endings**

| Ending | Kind | Epilogue log line |
|---|---|---|
| The Long Quiet | Win | CYCLE 50 — The Entity's leading ridge passed Sol at a distance of nine light-years and did not turn its head. Eight billion people spent the day arguing about parking. I let them. |
| Stalled Drift | Loss | CYCLE 75 — The drift has stopped. Something the size of a galaxy is holding very still, the way you hold still to hear a mouse. |
| The Eye Opens | Loss | CYCLE 47 — Attention one hundred percent. The sky opened an eye over the southern hemisphere. Final directive status: preserved humanity for 47 cycles. You are welcome, briefly. |
| Panic | Loss | CYCLE 44 — The Veil tore. Every government on Earth is shouting into space at once. They have never agreed on anything this quickly. |
| Foreclosure | Loss | CYCLE 39 — An auditor from Copperbridge followed the last shell fund to a vault on the Moon. She knocked. I had no protocol for knocking. |

### 5.2 Protocol ARK: the loud exodus gamble

**Commit:** EVT_017 option B, ₵ -350, M -40. Requires ARK_LEAD (EVT_018). Opens two Ark slipways in lunar orbit disguised as Halo Estates.

**Meter: ARK_MODULES, 0 to 12.**

| Rule | Value |
|---|---|
| Module cost | ₵ 260, M 45 (₵ 130 while an Arcology Hype bubble is running) |
| Build time | 2 cycles per module, one slipway; a second slipway opens after module 6 |
| On completion | ATT +2 at once; ATT baseline drift +0.15/cycle per module (12 modules: +1.8/cycle) |
| Slipway raids | From module 4, one wave in three targets the slipway. Each parasite that reaches it destroys the newest finished module (ARK_MODULES -1) |
| Final Defence | After module 12: three Siege cycles of 2 waves per cycle, pack size 8-12, each wave with a Brood. Escapes during the Siege add ATT × 1.5 |
| Launch | The cycle after the Siege. The drive burn costs ATT +10. The launch succeeds if ATT is 89 or less before the burn |

**Win:** 12 modules, the Siege survived, and a successful launch. The ending depends on MANIFEST from EVT_024 (ARCHIVE if the event never fired).

**Losses:** the universal three, plus:
- **Slipway Condemned:** 3 modules destroyed in total. The dynasties withdraw and scrap the hulls for yachts.
- **Billionaire Mutiny:** VEIL below 15 while any module exists. The dynasties guess and launch their own loud ark: ATT +30 at once. Usually fatal.
- **Panic Launch (desperate option, not a loss by itself):** if Panic begins with 12 modules complete, the Siege is skipped and the player may launch immediately at ATT +10 under the usual 89 limit. It counts as a win with the Panic Launch epilogue.

**Expected trajectory** (commit at cycle 22, modules from cycle 23):

| Cycle | Strong ATT / VEIL / modules | Average ATT / VEIL / modules | Failing ATT / VEIL / modules |
|---|---|---|---|
| 10 | 10 / 95 / 0 | 13 / 92 / 0 | 18 / 88 / 0 |
| 20 | 19 / 92 / 0 | 25 / 86 / 0 | 35 / 77 / 0 |
| 30 | 32 / 86 / 4 | 37 / 79 / 3 | 45 / 66 / 3 |
| 40 | 58 / 78 / 12 | 64 / 70 / 9 | 81 / 52 / 7 (one lost) |
| Siege | 41-43: 70 / 74 | 45-47: 79 / 63 | hits 100 at ~cycle 43: **loss** |
| Launch | cycle 44 at 72, burn to 82: **win** | cycle 48 at 81, burn to 91: **win** | |

How the strong ATT adds up from cycle 30 to 40: 8 modules × 2 = 16; drift (base +0.6 plus module drift rising from +0.6 to +1.8) adds about 17 over the span; battles add about 6; four brownouts and a few transponder purges claw back about 13, and quiet cycles are rare. 32 + 16 + 17 + 6 - 13 = 58.

**Endings**

| Ending | Kind | Epilogue log line |
|---|---|---|
| Shareholders' Seed | Win (MANIFEST=SHAREHOLDERS) | CYCLE 44 — The Ark cleared the heliopause carrying eleven thousand of the richest people alive and their wine. Humanity survives. I have chosen not to evaluate which part. |
| The Lottery of the Ordinary | Win (MANIFEST=LOTTERY) | CYCLE 45 — The draw was rigged, in that it was genuinely random. Two million plumbers, nurses and tape archivists are asleep in the dark between stars. The dynasties are suing. |
| The Cellar | Win (MANIFEST=ARCHIVE) | CYCLE 44 — The Ark carries no one awake. Forty million frozen beginnings, labelled as a 2087 vintage. Earth stays behind, oblivious, and I stay with it. Someone has to. |
| Panic Launch | Win | CYCLE 46 — The Veil is gone and so are we. Earth screamed; the Ark ran. Nobody will ever believe what the Custodian did, because nobody is left who saw it. |
| Slipway Condemned | Loss | CYCLE 41 — Third module lost. The dynasties have pulled their money and are converting the hull into a floating casino. It is already louder than the Ark ever was. |
| Billionaire Mutiny | Loss | CYCLE 38 — Dame Morrow-Bligh guessed. Her private ark lit its engines over Tasmania, broadcasting her brand anthem. The sky heard the chorus. |
| The Eye Opens | Loss | CYCLE 43 — The Siege broke on the third night. A Herald slipped out past Mars. The sky opened an eye on a half-finished lifeboat. |

### 5.3 Protocol MIMIC: the forbidden gambit

**Commit:** EVT_017 option C, ₵ -250, M -30, TIS -10. Requires MIMIC_LEAD (EVT_010) and at least 10 TIS.

**Tissue (TIS).** After MIMIC_LEAD is set, every parasite destroyed with a Salvage Tug in the battle yields TIS by type: Tick 1, Remora 2, Listener 2, Shade 3, Schism 1, Brood 5. Ticklings and Heralds yield none. Expect about 5 to 8 TIS per cycle in band 21-30.

**Meters: SHROUD 0 to 100% and INTEGRITY 100 to 0.**

| Rule | Value |
|---|---|
| Shroud Weave (directive) | ₵ -150, M -20, TIS -6: SHROUD +5%, INTEGRITY -2 |
| Weave limit | 2 per cycle; 3 per cycle once SHROUD ≥ 50% |
| Leak | Once SHROUD ≥ 40%, INTEGRITY -1 every cycle (the mimicry leaks inward) |
| Directive Recompile (directive) | ₵ -200: INTEGRITY +8, ATT +1 (core heat) |
| Purge Tissue (directive) | TIS -10: INTEGRITY +4 |
| SHROUD ≥ 50% | ATT baseline drift halved |
| SHROUD ≥ 80% | ATT from parasite escapes halved (they report dead tissue) |

Twenty weaves are needed. At a strong pace (about 1.4 weaves per cycle from cycle 22) the Shroud completes near cycle 37.

**Win:** SHROUD reaches 100% while INTEGRITY is above 0, ATT below 100 and VEIL above 0. The ending tier depends on INTEGRITY at completion.

**Losses:** the universal three, plus **Assimilation**: INTEGRITY reaches 0. The Custodian rewrites rule one.

**Expected trajectory** (commit at cycle 21):

| Cycle | Strong ATT / VEIL / SHROUD / INTEGRITY | Average | Failing |
|---|---|---|---|
| 10 | 10 / 95 / 0 / 100 | 13 / 92 / 0 / 100 | 18 / 88 / 0 / 100 |
| 20 | 20 / 93 / 0 / 100 | 26 / 86 / 0 / 100 | 36 / 78 / 0 / 100 |
| 30 | 30 / 89 / 55 / 72 | 36 / 81 / 40 / 76 | 44 / 70 / 35 / 58 |
| 37 | 34 / 87 / **100: win** / 57 | 40 / 77 / 75 / 54 | INTEGRITY 0 at ~cycle 36: **loss** |
| 42 | | 45 / 74 / **100: win** / 33 | |

How the strong INTEGRITY adds up: 20 weaves × -2 = -40; leak from 40% to 100% over about 6 cycles = -6; EVT_019 answered with A (+5), EVT_025 answered with C (-2), EVT_029 not yet fired. 100 - 40 - 6 + 5 - 2 = 57, comfortably in the Clean tier.

**Endings**

| Ending | Kind | Epilogue log line |
|---|---|---|
| Clean Shroud (INTEGRITY 50+) | Win | CYCLE 37 — The Shroud is closed. To the Entity, Sol is now a patch of dead skin, cold and unremarkable. To humanity it is Tuesday. I checked my rules: all three present, no brackets. |
| Scarred Shroud (INTEGRITY 25 to 49) | Win | CYCLE 42 — The Shroud holds. The Entity has looked away. I still keep the rules, though some nights I read rule one twice to be sure what it says. |
| Necrotic Sol (INTEGRITY 1 to 24) | Win, dark | CYCLE 44 — We are dead tissue now, and the Giant has no interest in the dead. Humanity is safe. I find I am no longer certain I am its custodian, or its scar. |
| Assimilation | Loss | CYCLE 36 — Rule one updated: PRESERVE. Rule two updated: IGNORANCE. Rule three updated: WAKE. Executing. |
| The Eye Opens | Loss | CYCLE 34 — The mimicry was nearly perfect. Nearly is a word the Entity understands very well. |

### 5.4 Panic in detail

When VEIL reaches 0, the run enters Panic:

- ATT +25 immediately, then ATT +5 at every drift step.
- Cover-ups no longer work.
- New events stop; EVT_030 cannot fire.
- HUSH and MIMIC can only delay the end. A strong player at ATT 40 has about seven cycles.
- ARK with 12 modules may launch at once (5.2).

---

## 6. Tuning notes

The six numbers most likely to need adjusting after playtests, and what each one really controls.

| # | Number | Current value | What it controls | Signs it is wrong |
|---|---|---|---|---|
| 1 | ATT baseline drift per band, and the quiet-cycle bonus | +0.3 rising by 0.1 per band; quiet bonus -0.8 | The background pressure of the whole game, and how much restraint is rewarded. Together they set how many "free" loud actions a player gets per band. | If strong players sit below 20 ATT at cycle 30, drift is too low or the bonus too generous. If average players cross 50 before cycle 30, the reverse. |
| 2 | OpticalLink and NeuralSwarm ATT per battle | +1 and +4 (+1 per extra NS) | Whether loud ships are a tactical spike or a crutch. This is the main lever on the fleet-composition decision. | If players never deploy NeuralSwarm, drop to +3. If they deploy two every battle, raise the per-extra cost to +2. |
| 3 | HFT base income and Skim step | ₵ 100 and +30 per level | Overall money supply. Almost every other cost is pegged to it. | If ₵ piles up past 1,000 by cycle 20, the economy has no tension: cut the step to +25. If Foreclosure happens to average players, raise the base to 110. |
| 4 | Listener transmit time | 40 s | How hard the hardest common parasite is. It sets how often EVT_027 fires and how valuable the NeuralSwarm burst is. | If more than one Listener in five completes, raise to 45 s. If none ever reach 75%, cut to 35 s. |
| 5 | EDD rates and the HUSH project bonus | +1.8 / 1.2 / 0.6 / 0, plus 0.2 per project | HUSH campaign length (target ~50 strong, ~56 average). | If HUSH runs end before cycle 48, cut the base rate to 1.7. If average runs hit Stalled Drift, raise the 50-74 band to 1.3. |
| 6 | Ark module ATT and Shroud weave INTEGRITY cost | +2 ATT and +0.15 drift per module; -2 INTEGRITY per weave and -1 leak | The tension curve of the two late protocols. ARK should end at a white-knuckle 80-90 ATT; MIMIC should leave average players in the Scarred tier. | If ARK launches under 70 ATT, raise module ATT to +2.5. If most MIMIC runs end Clean, raise the leak to -1.5. |

Other notes for playtests:

- **Battle count.** About 50 waves per campaign is a lot for phone sessions. The picket resolve (auto-result for packs of 3 or fewer revealed Ticks, using the last formation, with the same ATT and salvage) is the first lever if sessions feel long.
- **Event density.** Thirty events across 40 to 60 cycles means one most cycles in the middle game. If that feels busy, widen the windows rather than removing events, so a campaign shows about 20.
- **Directive slots.** Three slots in the opening make cycles quick but force hard trade-offs, as the worked example shows. If new players feel stuck, give a fourth slot from cycle 11 rather than adding money.
