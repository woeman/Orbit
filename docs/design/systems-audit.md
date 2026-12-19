# ORBIT Systems Draft Audit

Audit of [ORBIT_Systems_And_Narrative.md](../ORBIT_Systems_And_Narrative.md) against [LORE_BIBLE.md](../LORE_BIBLE.md) and [ORBIT_Technical_Architecture.md](../ORBIT_Technical_Architecture.md). Per plan scope, every finding and exact patch is recorded here without modifying the systems draft directly.

---

## 1. Contradictions with the Lore Bible

1. **Legacy "founders" phrasing instead of Custodial Board canon.** Although the draft's header notes that *"the 'founders vanished' wording is superseded by the Custodial Board canon"*, three events still invoke "the founders":
   - **EVT_017 (line 386):** *"The founders left three rules and no exit strategy."*
   - **EVT_019 Option A (line 411):** *"Recompile the register from the founders' tape."*
   - **EVT_029 Option C (line 513):** *"Play the founders' backup tape for guidance."*
   - **Canon:** The **Custodial Board** locked the three rules in 2119, purged human archives, and died out one by one until its last informed member died, leaving the AI running alone.
2. **Missing Custodial Board spine in events.** [LORE_BIBLE.md](../LORE_BIBLE.md) section 2a anchors the campaign spine in an AI with no living overseers—highlighting old Board ledgers and funders questioning where the money goes. None of `EVT_001`–`EVT_030` surface a dead Board ledger or blind treasury audit (EVT_015 and EVT_021 cover only HFT skimming and insurers).
3. **Quiet vs Loud escalation is cycle-locked, not Attention-driven.** Lore Bible 2a promises *"Cosmic Attention stays low; the threats stay small and few"* on the quiet path, while loud play draws bigger horrors. Section 4.3 instead gates every parasite strictly by **cycle band** (Remora at 6, Listener at 9, Shade at 14, Schism at 20, Brood at 28), ignoring Attention entirely.

---

## 2. Contradictions with the Technical Architecture

1. **Active radar ping cost.** Architecture section 2.1 sets sonar ping to **ATT +1**; systems draft sections 1.1 and 2.3 set Active Radar Ping to **ATT +2**.
2. **Hull Attention scaling (`attentionPerBattle`).** Architecture sections 1.3 and 3 define per-hull values (`TapeHull 0`, `OpticalLink 1`, `NeuralSwarm 4`), while systems draft section 2.4 charges flat `+1` once per battle for any OpticalLinks and `+4` plus `+1` per extra NeuralSwarm. `BattleSim` requires one canonical formula.
3. **Parasite IDs and `minAttention`.** Architecture section 3 specifies `PAR_TICK`, `PAR_REMORA`, `PAR_LISTENER`, `PAR_SHADE`, `PAR_SCHISM`, `PAR_BROOD` gated by `minAttention` (section 1.4: *"the wave table reads ATT"*). The systems draft uses plain names and fixed cycle unlocks.
4. **Ship schema and count.** The systems draft models three generic classes on a 1–10 scale. Architecture section 3 (`ShipClassDef`) uses concrete classes (`HULL_TAPE_FREIGHTER`, etc.) with `hp`, `armour`, `shield`, `speed`, `turnRate`, `thrust`, `weapons[]`, `sensorRange`, `signature`, `moveArchetype` (`King`, `Rook`, `Knight`, `Bishop`), `needsLineOfSight`, and `improvises`, including a single Ark flagship (`King`) as optical relay hub.
5. **Sector count.** Architecture section 1.1 lists seven sectors (`Earth-Moon`, `Mars`, `Belt`, `Jupiter`, `Saturn`, `Uranus`, `Neptune`). Systems draft section 1.3 allows buoys in only six sectors, omitting `Earth-Moon` despite placing late battles there.
6. **Balance file path.** Architecture section 3 cites `data/balance.json`; [AI-GUIDE.md](../../AI-GUIDE.md) and the repo skeleton use `data/balance/balance.json`.
7. **Event schema and extra gauges.** Architecture section 3 and `AI-GUIDE.md` limit event effects to `{ "gauge", "delta" }` over `CAPITAL`, `MASS`, `ATT`, `VEIL`, `HUSH`, `ARK`, `MIMIC`. The systems draft assumes persistent flags (`ESPRESSO_BAR`, `FIZZWELL`, `AUDITORS_OWNED`, `MANIFEST`), multi-cycle payouts, forced battles, temporary locks, and unmodelled gauges (`EDD`, `ARK_MODULES`, `SHROUD`, `INTEGRITY`, `TIS`).
8. **Starting buoys omitted from `SimState` summary.** Section 2.6 starts with two listening buoys (Saturn, Jupiter; upkeep ₵ 6), which must be explicit in `balance.json` and initial state.

---

## 3. Unbalanced Numbers

1. **HUSH wins without committing or building projects.** Base EDD rises `+1.8/cycle` whenever `ATT < 50` from cycle 1. An uncommitted player (auto-assigned HUSH at cycle 30 for ₵ 0) building zero HUSH projects reaches `100.8 EDD` on cycle 56. Paying ₵ 300 to commit plus ₵ 950 and M 70 on all three projects only saves six cycles (cycle 50 vs 56), rendering HUSH's endgame sink optional.
   - *Fix:* Cut base EDD below ATT 50 to `+1.4/cycle` (84 by cycle 60), making at least two HUSH projects (`+0.25–0.3/cycle` each) mandatory to beat cycle-75 Stalled Drift.
2. **`EVT_017` (Cycle 20 Directive Review) collides with protocol hooks.**
   - `EVT_018` (ARK hook) rolls in cycles **16–24** alongside six other events, often missing cycle 20 and forcing deferral (`₵ -20, ATT +0.5`).
   - `EVT_010` (MIMIC hook) rolls in cycles **12–18** (`TIS +4`), yet cycle-20 commitment demands `TIS ≥ 10` plus building a Salvage Tug (`₵ 90, M 10`). If `EVT_010` lands on cycle 17–18, reaching 10 TIS by cycle 20 is mathematically impossible.
   - *Fix:* Shift `EVT_010` to cycles 10–15 and `EVT_018` to cycles 12–17 (guaranteed before cycle 19), and lower MIMIC commit tissue to `TIS 6`.
3. **ARK dual-slipway Mass starvation.** Twelve modules at `M 45` plus `M 40` on commit cost **M 580**. Dual slipways (modules 7–12) burn `M 45/cycle` against band 31–40 average Mass income of `M 46/cycle`, leaving zero margin for ship replacements or debris sweeps. Minimum build time is 18 cycles (12 on one slipway + 6 on two), matching the "strong" cycle 23–40 curve with zero buffer for a single raid loss.
   - *Fix:* Lower module Mass to `M 35` and unlock the second slipway after module 4.
4. **`EVT_030` Option A (`₵ +800, VEIL -6`) breaks the endgame squeeze.** Free cash intentionally tightens to ~₵ 140/cycle after cycle 40; a `₵ +800` windfall lets the player buy Grand Distraction (`₵ -400, VEIL +12`) and pocket `₵ +400` and `VEIL +6` net.
   - *Fix:* Reduce Option A to `₵ +450, VEIL -8, ATT +2`.
5. **`EVT_002` Option A (`ESPRESSO_BAR: ₵ +5/cycle` forever) strictly dominates.** At `₵ 150`—identical to Acquire Observatory—it avoids Veil loss and returns `₵ 200–275` over a campaign, erasing the early dilemma.
   - *Fix:* Cap yield at `₵ +5/cycle` for 10 cycles (`₵ +50`) or raise cost to `₵ 180`.
6. **MIMIC Tissue starvation on quiet runs.** Twenty weaves (`TIS 120`) plus commit (`TIS 10`) demand `TIS 130` over ~18–22 cycles. Quiet runs fighting small Tick packs average 2–4 TIS per wave, forcing MIMIC players loud just to farm carcasses. Either mark MIMIC as a medium-loud path or add `+1 TIS` per Tug kill.

---

## 4. Missing Pieces for a 30–60 Cycle Campaign

1. **Inter-sector fleet movement.** `SimState.Fleet` stores per-ship `location`, yet the draft never defines whether ships respond across Sol instantly or require transit cycles/Attention to redeploy.
2. **Damage thresholds and scrap.** Repair costs `₵ 15` (no Mass, no slot), without defining what HP counts as damaged, whether unrepaired hulls fight weakened, or whether destroyed ships leave Mass scrap.
3. **Picket resolve specification.** ~50 battles per campaign is heavy for mobile; section 6 suggests auto-resolving small Tick packs, but specifies no eligibility rules, damage risk, or Remora/Shade exclusions.
4. **Idle directive fallback.** Tight early cash leaves slots unused whenever `₵ < 50`. A zero-cost fallback (*Cold Calibration*, `ATT -0.2`) keeps every slot meaningful.
5. **Custodial Board audit beats.** At least two mid-game events should expose the dead Board (frozen stipends, unanswered succession pings) to anchor the lore spine.

---

## 5. Recommended Patch List for `ORBIT_Systems_And_Narrative.md`

1. **Lines 386, 411, 513 (`EVT_017`, `EVT_019`, `EVT_029`):** Replace *"founders"* / *"founders' tape"* with *"Custodial Board"* / *"Board's archival tape"*.
2. **Lines 40, 130:** Align Active Radar Ping to **ATT +1** (matching Architecture 2.1).
3. **Lines 144–148:** Reconcile `attentionPerBattle` scaling and reference the 9 ship classes in `data/ships/ships.json`.
4. **Lines 537–598:** Switch parasite unlocks from cycle bands to `minAttention` wave tables (`PAR_TICK`..`PAR_BROOD`).
5. **Lines 240, 315, 385, 396, 521:** Cap `EVT_002` espresso payout, pull `EVT_010` (10–15) and `EVT_018` (12–17) ahead of `EVT_017`, and trim `EVT_030` Option A.
6. **Lines 625–634, 671–672:** Drop HUSH base EDD to `+1.4/cycle` below ATT 50; cut ARK module Mass to `M 35` with second slipway at module 4.
7. **Sections 1.1 & 1.3:** Add Earth-Moon buoy rules, inter-sector fleet transit, damage thresholds, and picket resolve.
