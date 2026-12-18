# ORBIT Balance Tables v1

Human-readable companion to [balance.json](../../data/balance/balance.json), matching `BalanceDef` in [ORBIT_Technical_Architecture.md](../ORBIT_Technical_Architecture.md) sections 1 and 3 and seeded with first-pass figures from [ORBIT_Systems_And_Narrative.md](../ORBIT_Systems_And_Narrative.md).

> **Harmonisation note:** `activeRadarPing.attentionDelta` is set to `1.0` per `ORBIT_Technical_Architecture.md` section 2.1 (reconciling the `+2` value flagged in [systems-audit.md](systems-audit.md)). Protocol tunables retain first-pass systems-draft figures so Claude's M2 console runner can benchmark them directly before retuning.

---

## 1. Tunable Reference (One Line Each)

### Start State (`startState`)
- `cycle` (`1`): Initial campaign cycle index.
- `CAPITAL` (`400`): Starting laundered Shadow Capital (`₵`).
- `MASS` (`60`): Starting Requisitioned Mass (`M`) in lunar vault storage.
- `ATT` (`8.0`): Starting Cosmic Attention from humanity's century-old radio wake.
- `VEIL` (`96.0`): Starting human obliviousness percentage.
- `fleet` (`3 TapeHull, 1 OpticalLink, 0 NeuralSwarm`): Opening robotic garrison (`₵ 28` hull upkeep).
- `listeningPosts` (`Saturn: 1, Jupiter: 1`): Opening passive outer-rim dishes (`₵ 6` post upkeep; total starting upkeep `₵ 34`).

### Campaign & Tick Rules (`campaign`, `directiveSlotsByCycle`, `gauges`)
- `targetCyclesMin` / `targetCyclesMax` (`30` / `60`): Expected campaign duration across MIMIC, ARK, and HUSH.
- `battleCapSeconds` (`90`): Hard auto-battle duration ceiling; surviving parasites escape at timeout.
- `battleSimHz` / `battleMaxSteps` (`20` / `1800`): Fixed-step simulation frequency and step ceiling for `BattleSim.Run`.
- `snapshotIntervalCycles` (`10`): Full `SimState` snapshot cadence for fast deterministic save replay.
- `foreclosureConsecutiveCycles` (`3`): Consecutive cycles ending below `₵ 0` after upkeep before Foreclosure loss.
- `maxEventsPerCycle` (`1`): Upper bound on Custodian Events firing in any single Shadow Market phase.
- `directiveSlotsByCycle` (`3` in C1–20, `4` in C21–40, `5` in C41+): Macro directives available per cycle (events are free).
- `attentionLossThreshold` (`100.0`): Cosmic Attention level at which the Entity opens its eye on Sol (instant loss).
- `veilMax` (`100.0`): Upper cap on Veil restoration.
- `quietCycleAttentionDrop` (`-0.8`): Extra Attention cooling applied at Step 6 if nothing raised Attention all cycle.
- `veilPanicRule` (`trigger 0.0`, `+25.0` immediate ATT, `+5.0/cycle` ATT, cover-ups disabled, events stopped): Earth panic cascade once Veil hits zero.

### Cycle-Band Drift & Wave Scaling (`driftByCycleBand`)
- `attentionDrift` (`+0.3` rising `+0.1` per 10-cycle band to `+0.8`): Passive baseline radio wake pulling Attention upward.
- `veilDrift` (`+0.5` falling `-0.2` per band to `-0.5`): Early forgetfulness yielding to late-game orbital scrutiny (sums to `0.0` over 60 cycles).
- `avgWavesPerCycle` (`0.4` to `1.2`) and `packSizeMin` / `packSizeMax` (`2–3` to `8–12`): Baseline wave pacing across campaign bands before `minAttention` filtering.

### Sectors (`sectors`)
- `Earth-Moon`: Home capital/foundry hub (`+100 ₵`, `+4 M` base passive), up to 2 listening posts, `VEIL -5.0` per local battle.
- `Mars`: Inner shipyard hub for ghost contracts, hype bubbles, and hijacks (`0.2` hijack weight), `VEIL -2.0` per local battle.
- `Belt`: Primary mineral corridor for Belt alloy contracts and freighter hijacks (`0.3` hijack weight), `VEIL 0`.
- `Jupiter`: Major deep-space freighter lane for hype bubbles and hijacks (`0.35` hijack weight), `VEIL 0`.
- `Saturn`: Frontline ring battleground for hype bubbles, hijacks (`0.15` weight), and salvage, `VEIL 0`.
- `Uranus` & `Neptune`: Outer passive listening rim (up to 2 posts each, salvage only, `VEIL 0`).

### Income Actions (`incomeActions`)
- `hftSkim`: Base `₵ +100/cycle`, `+30/cycle` per level up to Level 5 (upgrade costs `₵ 120 × new level`); Levels 3–5 add `-0.2` Veil drift per level above 2; Level 5 adds `+0.1` Attention drift.
- `ghostContract`: Costs `₵ 60` (`₵ 90` from cycle 31), pays `₵ +35/cycle` for 8 cycles (max 3 active, 4 from cycle 21).
- `beltAlloyContract`: Costs `₵ 70`, delivers `M +6/cycle` for 6 cycles (max 2 active).
- `hypeBubble`: Costs `₵ 100`, `ATT +0.5`, `VEIL -1.0`; opens hijack windows at `+2, +4, +6` cycles; settles on `+6` for `₵ +60` quiet deflate or `₵ +200, VEIL -3.0` short crash (max 2 active).
- `arcologyHypeBubble`: ARK-only (`₵ 150, ATT +1.0, VEIL -1.0`, 6 cycles); halves Ark module Capital cost and opens 1 hijack at `+3`.
- `hijack`: Costs `₵ 30, ATT +0.5, VEIL -0.5` on an open opportunity (expires after 2 cycles); yields `M +25` stripped or `+1 TapeHull` intact.
- `lunarFoundry`: Base `M +4/cycle`, `+3/cycle` per upgrade up to Level 4 (cost `₵ 150 × new level`), adding `+0.1` Attention drift per level.
- `salvage`: Automatic `M +2` per destroyed parasite.

### Upkeep, Fleet & Recon (`upkeepAndFleet`)
- `TapeHull`: Build `₵ 80, M 20`, upkeep `₵ 6/cycle`, `ATT +0` per battle.
- `OpticalLink`: Build `₵ 130, M 15`, upkeep `₵ 10/cycle`, `ATT +1` once per battle if deployed.
- `NeuralSwarm`: Build `₵ 240, M 25`, upkeep `₵ 18/cycle`, `ATT +4` for first deployed and `+1` per additional hull (default unlock Cycle 16 unless stolen via `EVT_006`).
- `repairCapitalPerDamagedHull` (`15`): Non-directive Capital cost to restore a damaged hull between cycles.
- `listeningPost`: Build `₵ 50, M 5`, upkeep `₵ 3/cycle`, cap 2 per sector (12 total); uncovered sectors give incoming packs a `5.0 s` obscured head start.
- `activeRadarPing`: Non-directive deduction toggle revealing all packs for `ATT +1.0`.
- `salvageTug`: MIMIC utility hull (`₵ 90, M 10`, upkeep `₵ 4/cycle`) harvesting Parasite Tissue (`TIS`).

### Cover-Ups, Quieting & R&D (`coverUpAndQuieting`, `researchProjects`)
- `astroturfExplanation`: `₵ -40` for `VEIL +2` (drops to `+1` if repeated within 3 cycles).
- `acquireObservatory`: `₵ -150` for `VEIL +5` and closes active observatory leaks.
- `buryArchive`: `₵ -90, ATT +0.5` for `VEIL +3`.
- `manufacturedScandal`: `₵ -120` for `VEIL +4`.
- `debrisSweep`: `₵ -30, M -15` for `VEIL +3` after a recent Mars/Earth-Moon battle (`+1` otherwise).
- `grandDistraction`: `₵ -400` for `VEIL +12` (Cycle 31+, 10-cycle cooldown).
- `brownoutContract`: `₵ -120` (`₵ -90` under HUSH) for `ATT -2, VEIL -1` (3 in 10 cycles triggers `EVT_026`).
- `transponderPurge`: `₵ -50, M -8` for `ATT -1` (once per cycle).
- `researchProjects`: Six permanent upgrades (`RD_DEEP_LISTENING_1` `₵ 80/3c`, `RD_DEEP_LISTENING_2` `₵ 160/3c`, `RD_DRUM_COMPRESSION` `₵ 200, M 20/4c`, `RD_RELAY_MIRRORS` `₵ 180, M 15/4c`, `RD_COLD_PROPELLANT` `₵ 150/3c`, `RD_SWARM_DAMPERS` `₵ 300, M 30/5c`).

### Protocols (`protocols`)
- `directiveReviewCycle` (`20`), `deferRepeatCycles` (`3`), `autoHushCycle` (`30`), `deferCostCapital` (`20`), `deferAttentionDelta` (`0.5`): Protocol lock-in cadence.
- `HUSH`: Commit `₵ 300` (Quiet Armada `+1` TapeHull firepower), EDD target `100` (`+1.8 / +1.2 / +0.6 / 0` by ATT band + `+0.2` per completed project), three projects (`Signal Sink`, `Earth Cooling`, `Long Tape`), Stalled Drift loss at Cycle 75.
- `ARK`: Commit `₵ 350, M 40`; 12 modules (`₵ 260, M 45`, 2 cycles, 2nd slipway after 6, `+2` ATT on completion, `+0.15` ATT drift each); slipway raids from module 4; 3-cycle Siege (`2` waves/cycle, `1.5×` escape ATT); Launch burn `+10` ATT (must start `≤ 89`); losses at 3 destroyed modules or Billionaire Mutiny (`VEIL < 15` → `+30` ATT).
- `MIMIC`: Commit `₵ 250, M 30, TIS 10`; Shroud weaves (`₵ 150, M 20, TIS 6` → `+5%` Shroud, `-2` Integrity, cap `2/cyc` then `3/cyc` at 50%); Integrity leak `-1/cyc` from 40% Shroud; Directive Recompile (`₵ 200` → `+8` Integrity, `+1` ATT) and Purge Tissue (`TIS 10` → `+4` Integrity); halves ATT drift at 50% Shroud and escape ATT at 80%; tiers Clean (`50+`), Scarred (`25–49`), Necrotic (`1–24`), Assimilation loss (`0`).

---

## 2. Worked Example A: Quiet Player (Cycles 1–5)

Follows the exact 6-step `CycleRunner` tick order (`1 Income → 2 Upkeep → 3 Directives & Event → 4 Deduction → 5 Battle & Salvage → 6 Drift`). Starting state: `₵ 400, M 60, ATT 8.0, VEIL 96.0`; Fleet `3 TapeHull, 1 OpticalLink`, `2 Buoys` (Saturn, Jupiter); starting upkeep `3×6 + 10 + 2×3 = ₵ 34`. Band 1–10 drift: `ATT +0.3`, `VEIL +0.5`, quiet bonus `ATT -0.8`.

### Cycle 1 (Quiet)
| Step | Action / Resolution | `₵` | `M` | `ATT` | `VEIL` |
|---|---|---:|---:|---:|---:|
| Start | Initial vault state | 400 | 60 | 8.0 | 96.0 |
| 1 Income | HFT Skim Lvl 0 (`+100`), Lunar Foundry Lvl 0 (`M +4`) | 500 | 64 | 8.0 | 96.0 |
| 2 Upkeep | 3 TH (`-18`), 1 OL (`-10`), 2 Buoys (`-6`) = `-34` | 466 | 64 | 8.0 | 96.0 |
| 3 Dir 1 | Ghost Contract #1 (`-60`; pays `+35/cyc` C2–9) | 406 | 64 | 8.0 | 96.0 |
| 3 Dir 2 | Listening Buoy at Neptune (`-50, M -5`; upkeep starts C2) | 356 | 59 | 8.0 | 96.0 |
| 3 Dir 3 | Belt Alloy Contract #1 (`-70`; pays `M +6/cyc` C2–7) | 286 | 59 | 8.0 | 96.0 |
| 4–5 | No inbound parasite pack | 286 | 59 | 8.0 | 96.0 |
| 6 Drift | Quiet cycle (`+0.3 - 0.8 = -0.5` ATT); `VEIL +0.5` | **286** | **59** | **7.5** | **96.5** |

### Cycle 2 (Quiet) — Upkeep `₵ 37` (`3 TH, 1 OL, 3 Buoys`)
| Step | Action / Resolution | `₵` | `M` | `ATT` | `VEIL` |
|---|---|---:|---:|---:|---:|
| 1 Income | HFT (`+100`), Ghost #1 (`+35`), Foundry (`M +4`), Alloy #1 (`M +6`) | 421 | 69 | 7.5 | 96.5 |
| 2 Upkeep | `₵ -37` | 384 | 69 | 7.5 | 96.5 |
| 3 Dir 1 | Build 1 TapeHull (`-80, M -20`; upkeep starts C3) | 304 | 49 | 7.5 | 96.5 |
| 3 Dir 2 | R&D Deep Listening I (`-80`; completes end of C4) | 224 | 49 | 7.5 | 96.5 |
| 3 Dir 3 | Held in reserve (conserving cash for event) | 224 | 49 | 7.5 | 96.5 |
| 3 Event | **EVT_001** Option B (bribe board to cancel billboard): `₵ -110` | 114 | 49 | 7.5 | 96.5 |
| 4 Deduction | 2 Ticks inbound at Saturn; Saturn buoy spots them passively (`ATT 0`) | 114 | 49 | 7.5 | 96.5 |
| 5 Battle | Deploy 3 TapeHulls only (`ATT 0`); zero-trace kill; salvage `2 × M +2 = +4` | 114 | 53 | 7.5 | 96.5 |
| 6 Drift | Quiet cycle (`-0.5` ATT); `VEIL +0.5` | **114** | **53** | **7.0** | **97.0** |

### Cycle 3 (Quiet) — Upkeep `₵ 43` (`4 TH, 1 OL, 3 Buoys`)
| Step | Action / Resolution | `₵` | `M` | `ATT` | `VEIL` |
|---|---|---:|---:|---:|---:|
| 1 Income | HFT (`+100`), Ghost #1 (`+35`), Foundry (`M +4`), Alloy #1 (`M +6`) | 249 | 63 | 7.0 | 97.0 |
| 2 Upkeep | `₵ -43` | 206 | 63 | 7.0 | 97.0 |
| 3 Dir 1 | Ghost Contract #2 (`-60`; pays `+35/cyc` C4–11) | 146 | 63 | 7.0 | 97.0 |
| 3 Dir 2 | Raise HFT Skim to Lvl 1 (`-120`; `+30 ₵/cyc` from C4) | 26 | 63 | 7.0 | 97.0 |
| 3 Dir 3 | Held in reserve | 26 | 63 | 7.0 | 97.0 |
| 4–5 | No inbound pack | 26 | 63 | 7.0 | 97.0 |
| 6 Drift | Quiet cycle (`-0.5` ATT); `VEIL +0.5` | **26** | **63** | **6.5** | **97.5** |

### Cycle 4 (Quiet) — Upkeep `₵ 43` (`4 TH, 1 OL, 3 Buoys`)
| Step | Action / Resolution | `₵` | `M` | `ATT` | `VEIL` |
|---|---|---:|---:|---:|---:|
| 1 Income | HFT Lvl 1 (`+130`), Ghosts #1–2 (`+70`), Foundry (`M +4`), Alloy #1 (`M +6`) | 226 | 73 | 6.5 | 97.5 |
| 2 Upkeep | `₵ -43` | 183 | 73 | 6.5 | 97.5 |
| 3 Dir 1 | Build 1 TapeHull (`-80, M -20`) | 103 | 53 | 6.5 | 97.5 |
| 3 Dir 2 | Listening Buoy at Uranus (`-50, M -5`) | 53 | 48 | 6.5 | 97.5 |
| 3 Dir 3 | Held in reserve (Deep Listening I finishes end of cycle) | 53 | 48 | 6.5 | 97.5 |
| 4–5 | No inbound pack | 53 | 48 | 6.5 | 97.5 |
| 6 Drift | Quiet cycle (`-0.5` ATT); `VEIL +0.5` | **53** | **48** | **6.0** | **98.0** |

### Cycle 5 (Quiet) — Upkeep `₵ 52` (`5 TH, 1 OL, 4 Buoys`)
| Step | Action / Resolution | `₵` | `M` | `ATT` | `VEIL` |
|---|---|---:|---:|---:|---:|
| 1 Income | HFT Lvl 1 (`+130`), Ghosts #1–2 (`+70`), Foundry (`M +4`), Alloy #1 (`M +6`) | 253 | 58 | 6.0 | 98.0 |
| 2 Upkeep | `₵ -52` | 201 | 58 | 6.0 | 98.0 |
| 3 Dir 1 | Second Listening Buoy at Saturn (`-50, M -5`; Shade triangulation) | 151 | 53 | 6.0 | 98.0 |
| 3 Dir 2–3 | Held in reserve (preserving liquidity for event) | 151 | 53 | 6.0 | 98.0 |
| 3 Event | **EVT_002** Option A (acquire Lisbon observatory): `₵ -150` (`+5 ₵/cyc` from C6) | 1 | 53 | 6.0 | 98.0 |
| 4 Deduction | 3 Ticks inbound at Saturn; Deep Listening I identifies class passively | 1 | 53 | 6.0 | 98.0 |
| 5 Battle | Deploy 5 TapeHulls (`ATT 0`); zero-trace win; salvage `3 × M +2 = +6` | 1 | 59 | 6.0 | 98.0 |
| 6 Drift | Quiet cycle (`-0.5` ATT); `VEIL +0.5` | **1** | **59** | **5.5** | **98.5** |

---

## 3. Worked Example B: Loud Player (Cycles 1–5)

Identical starting state (`₵ 400, M 60, ATT 8.0, VEIL 96.0`, upkeep `₵ 34`). Uses hype bubbles, hijacks, Foundry expansion, and OpticalLink strike deployment immediately.

### Cycle 1 (Loud)
| Step | Action / Resolution | `₵` | `M` | `ATT` | `VEIL` |
|---|---|---:|---:|---:|---:|
| Start | Initial vault state | 400 | 60 | 8.0 | 96.0 |
| 1 Income | HFT Skim Lvl 0 (`+100`), Foundry Lvl 0 (`M +4`) | 500 | 64 | 8.0 | 96.0 |
| 2 Upkeep | `₵ -34` | 466 | 64 | 8.0 | 96.0 |
| 3 Dir 1 | Inflate Hype Bubble #1 (`-100, ATT +0.5, VEIL -1.0`; hijacks C3/5/7) | 366 | 64 | 8.5 | 95.0 |
| 3 Dir 2 | Ghost Contract #1 (`-60`; pays `+35/cyc` C2–9) | 306 | 64 | 8.5 | 95.0 |
| 3 Dir 3 | Raise HFT Skim to Lvl 1 (`-120`; `+30 ₵/cyc` from C2) | 186 | 64 | 8.5 | 95.0 |
| 4–5 | No inbound pack | 186 | 64 | 8.5 | 95.0 |
| 6 Drift | Loud cycle (`+0.3` ATT); `VEIL +0.5` | **186** | **64** | **8.8** | **95.5** |

### Cycle 2 (Loud) — Upkeep `₵ 34` (`3 TH, 1 OL, 2 Buoys`)
| Step | Action / Resolution | `₵` | `M` | `ATT` | `VEIL` |
|---|---|---:|---:|---:|---:|
| 1 Income | HFT Lvl 1 (`+130`), Ghost #1 (`+35`), Foundry (`M +4`) | 351 | 68 | 8.8 | 95.5 |
| 2 Upkeep | `₵ -34` | 317 | 68 | 8.8 | 95.5 |
| 3 Dir 1 | Build 1 OpticalLink (`-130, M -15`; upkeep starts C3) | 187 | 53 | 8.8 | 95.5 |
| 3 Dir 2 | Ghost Contract #2 (`-60`; pays `+35/cyc` C3–10) | 127 | 53 | 8.8 | 95.5 |
| 3 Dir 3 | Held in reserve | 127 | 53 | 8.8 | 95.5 |
| 3 Event | **EVT_001** Option A (sabotage billboard on pad): `₵ -40, VEIL -3.0` | 87 | 53 | 8.8 | 92.5 |
| 4 Deduction | 2 Ticks inbound at Saturn; Saturn buoy reveals blips | 87 | 53 | 8.8 | 92.5 |
| 5 Battle | Deploy 3 TH + 1 OL (`ATT +1.0`); fast clean sweep; salvage `M +4` | 87 | 57 | 9.8 | 92.5 |
| 6 Drift | Loud cycle (`+0.3` ATT); `VEIL +0.5` | **87** | **57** | **10.1** | **93.0** |

### Cycle 3 (Loud) — Upkeep `₵ 44` (`3 TH, 2 OL, 2 Buoys`)
| Step | Action / Resolution | `₵` | `M` | `ATT` | `VEIL` |
|---|---|---:|---:|---:|---:|
| 1 Income | HFT Lvl 1 (`+130`), Ghosts #1–2 (`+70`), Foundry (`M +4`) | 287 | 61 | 10.1 | 93.0 |
| 2 Upkeep | `₵ -44` | 243 | 61 | 10.1 | 93.0 |
| 3 Dir 1 | Hijack Bubble #1 freighter — keep intact (`-30, +1 TH, ATT +0.5, VEIL -0.5`) | 213 | 61 | 10.6 | 92.5 |
| 3 Dir 2 | Inflate Hype Bubble #2 (`-100, ATT +0.5, VEIL -1.0`; hijacks C5/7/9) | 113 | 61 | 11.1 | 91.5 |
| 3 Dir 3 | Ghost Contract #3 (`-60`; pays `+35/cyc` C4–11) | 53 | 61 | 11.1 | 91.5 |
| 4–5 | No inbound pack | 53 | 61 | 11.1 | 91.5 |
| 6 Drift | Loud cycle (`+0.3` ATT); `VEIL +0.5` | **53** | **61** | **11.4** | **92.0** |

### Cycle 4 (Loud) — Upkeep `₵ 50` (`4 TH, 2 OL, 2 Buoys`)
| Step | Action / Resolution | `₵` | `M` | `ATT` | `VEIL` |
|---|---|---:|---:|---:|---:|
| 1 Income | HFT Lvl 1 (`+130`), Ghosts #1–3 (`+105`), Foundry (`M +4`) | 288 | 65 | 11.4 | 92.0 |
| 2 Upkeep | `₵ -50` | 238 | 65 | 11.4 | 92.0 |
| 3 Dir 1 | Upgrade Lunar Foundry to Lvl 1 (`-150`; `M +3/cyc` & `+0.1 ATT` drift from C5) | 88 | 65 | 11.4 | 92.0 |
| 3 Dir 2 | Build 1 TapeHull (`-80, M -20`) | 8 | 45 | 11.4 | 92.0 |
| 3 Dir 3 | Held in reserve | 8 | 45 | 11.4 | 92.0 |
| 4–5 | No inbound pack | 8 | 45 | 11.4 | 92.0 |
| 6 Drift | Quiet breather (`+0.3 - 0.8 = -0.5` ATT); `VEIL +0.5` | **8** | **45** | **10.9** | **92.5** |

### Cycle 5 (Loud) — Upkeep `₵ 56` (`5 TH, 2 OL, 2 Buoys`)
| Step | Action / Resolution | `₵` | `M` | `ATT` | `VEIL` |
|---|---|---:|---:|---:|---:|
| 1 Income | HFT Lvl 1 (`+130`), Ghosts #1–3 (`+105`), Foundry Lvl 1 (`M +7`) | 243 | 52 | 10.9 | 92.5 |
| 2 Upkeep | `₵ -56` | 187 | 52 | 10.9 | 92.5 |
| 3 Dir 1 | Hijack Bubble #1 freighter — strip for alloy (`-30, M +25, ATT +0.5, VEIL -0.5`) | 157 | 77 | 11.4 | 92.0 |
| 3 Dir 2 | Hijack Bubble #2 freighter — keep intact (`-30, +1 TH, ATT +0.5, VEIL -0.5`) | 127 | 77 | 11.9 | 91.5 |
| 3 Dir 3 | Listening Buoy at Belt (`-50, M -5`) | 77 | 72 | 11.9 | 91.5 |
| 3 Event | **EVT_002** Option B (discredit Lisbon astronomer): `₵ -50, VEIL -3.0` | 27 | 72 | 11.9 | 88.5 |
| 4 Deduction | 2 Ticks + 1 Remora at Saturn (`ATT ≥ 10` pull); Saturn buoy detects pack | 27 | 72 | 11.9 | 88.5 |
| 5 Battle | Deploy 5 TH + 2 OL (`ATT +1.0`); clean kill; salvage `3 × M +2 = +6` | 27 | 78 | 12.9 | 88.5 |
| 6 Drift | Loud cycle (`+0.3` base `+0.1` Foundry = `+0.4` ATT); `VEIL +0.5` | **27** | **78** | **13.3** | **89.0** |

### Cycle 5 Comparison
- **Quiet Player:** `₵ 1 · M 59 · ATT 5.5 · VEIL 98.5` | `5 TH / 1 OL / 0 NS · 5 Buoys` | Deep Listening I complete; gross income `₵ 205` (C6); upkeep `₵ 55`. Zero Attention leaks, tiny waves, tight cash.
- **Loud Player:** `₵ 27 · M 78 · ATT 13.3 · VEIL 89.0` | `6 TH / 2 OL / 0 NS · 3 Buoys` | Foundry Lvl 1 + 2 active hype bubbles; gross income `₵ 235`; upkeep `₵ 65`. Stronger fleet and Mass engine, but Attention is already `2.4×` higher and Remoras have entered Saturn.
