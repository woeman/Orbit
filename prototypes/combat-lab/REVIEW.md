# Batch 01 — Positioning, counterplay and formation
21 December 2026 / Will review / experimental, not an integration instruction

## What is playable

A spherical four-shell battlefield; six contrasting formations; the same six stock hulls and 24 Flux per side; a deterministic eight-hull vault; four physical refits; geometric point-defence screening; acceleration and hull-size differences; sensor-limited contacts and eight-second stale fixes; multi-hop relay connectivity; polar routes; an eight-second ambush programme; automatic combat and a two-order-per-side alternative. The hunter remembers first sightings from completed encounters and chooses from a disclosed counter table after repeated observations. It does not inspect the next deployment or receive statistical buffs.

Before combat, choose formation, hulls/refits, placement, shell and standing programme. During combat ships move, sense, choose targets, screen and fire autonomously. Pause is inspection-only in automatic mode. In limited mode it can queue two route/shell changes; an unlinked hull continues its previous programme until the command can arrive.

## First matched comparison

New lab, seed 42, clear sensors, stock fleet, opponent Layered Screen, no intervention. This does not complete the earlier requested benchmark inside the original Polar Silence demo.

| Measurement | Polar Pincer | Equator Picket |
|---|---:|---:|
| Survivors at 10 seconds, friendly / hostile | 5 / 5 | 5 / 5 |
| Friendly integrity at 10 seconds | 290.86 | 315.67 |
| First hull loss, either side | 6.60 s | 5.75 s |
| Full encounter | Loss at 46.60 s | Loss at 49.00 s |
| Hostile survivors at finish | 2 | 2 |
| Final state hash | ebdfa433 | 33d2670e |

Neither wins this fixture. Pincer arrives from separated directions; the equatorial concentration retains more opening integrity but becomes more constrained by the limb. “More dramatic movement” is not the same as a better formation. The Watch tour and 22-second portrait MP4 show these openings without substituting different seeds or hulls.

## What worked

**Geometry creates counterplay.** At seed 42/clear, Layered Screen beats Limb Rush; Limb Rush beats High Battery; High Battery beats Layered Screen. Across the wider fixtures, no formation beats every opponent/condition. This is evidence of non-transitive matchups, not proof of balanced competitive play.

**Low orbit needs a protection mechanism, not a damage bonus.** Pickets intercept eligible shot paths near their hull, with a cooldown and a real integrity cost. They do not globally taunt enemies. Removing screening changes some winners. Position is meaningful because protection depends on the actual attacker–target line, not merely the deck label.

**Cover works both ways.** In seed 42, Far-side Ambush beats Layered Screen with two survivors. Disabling moon occlusion for both sides changes that to a loss, with five opposing survivors. Removing inertia also reverses this result. These are causal diagnostic probes of this engine only. Far-side deployment is not universally invisible: two fleets choosing the same far side can see each other.

**A broken link need not make a ship stupid.** Ships retain local sensing and their committed programme. The custom watch probe queues an order at tick 40, waits through tick 41 without a link, and applies it at tick 42 after reconnection. Echoes remain frozen last fixes rather than tracking hidden enemies.

## What failed or remains weak

The first internal iteration made support hulls wait too long and exaggerated rush strength. Auto role behaviour was separated from explicit Hold before the reported sweep. Do not carry an accidental passive-autopilot result into balance decisions.

**High orbit can stall.** High Battery produced 38 stalemates in its 90 non-mirror tested cases. These cases are not evenly sampled across sensor categories. A long range and survival are not enough to create a satisfying engagement. Test objective pressure, search timing and commitment before increasing damage.

**Formation readability degrades.** Several support hulls converge, overlap and stack labels. There is no hull collision/separation solver. The opening arrangement is clearer than the late engagement. The MP4 exposes this weakness rather than hiding it. Formation retention or separate arrival slots deserves a controlled test.

**Ambush is brittle.** Its fixed eight-second delay is a probe, not a validated tactic. It won 20, lost 61 and stalled 9 of 90 non-mirror cases. Replace the universal timer experimentally with a precommitted trigger such as “first local contact” before treating it as a finished mechanic.

The hunter's counter table is predictable, and not all responses actually win: High Battery can merely stalemate Polar Pincer. Refits have working trade-offs, but their balance has not been comprehensively swept. Procedural art and overlapping labels are not the final Orbit presentation.

## Automatic versus two orders

Both modes are implemented. In **36 matched pairs**, the same simple local-information policy was allowed two orders for each side, at 10 and 22 seconds. **12 outcomes changed.** That demonstrates consequential intervention, not greater enjoyment. The policy is neither optimal play nor a human usability test. Automatic should remain the experimental baseline; the two-order alternative should earn its place through Will's play response, not through an assumed preference for more control.

## A deterministic vault can still be replayable

Implemented now: the same named hulls, a binding 24-Flux cap, physical refit costs, opponent memory and changing sensor circumstances. A seed/round salvage-offer function is tested but is NOT connected to a playable persistent economy.

Proposal, not implemented or approved: retain the known vault, then make each deployment a scarcity decision. Salvage should supply hardware or repair mass, not a random shop refresh. Refit materials and damaged-hull availability can change the affordable answer without adding star levels. Let an opponent react to observed habits, and show the evidence behind that reaction. Couple the next encounter to a different sightline, sensor envelope or protected objective. Test these independently before combining them into a campaign; otherwise there is no clean explanation of why a strategy stopped working. Persistent damage, repair scarcity, salvage inventory, campaign progression and titans remain future experiments.

## What Claude should consider — only after Will's decision

Evaluate geometric screening, local autonomy during link loss, honest stale contacts, and matched-fixture replay instrumentation. These preserve formation-led play without relying on role-stack bonuses. Test a committed ambush trigger and formation retention before porting numerical balance. Keep the four-shell spherical topology; do not infer that this lab's five-degree placement, new hull stats, two-order limit or movement abstraction is approved.

## Verification and limits

648 automatic cases: 288 clear, 288 haze, 72 long-watch; all 108 mirrored fixtures resolve symmetrically. Sixteen engine assertion groups pass, including pause, replay, links, visibility, budget, polarity and feature ablation. Six full seed-42 fixture hashes agree between Node and Chromium. Browser controls/layout were checked at 320, 360, 390 and 1440 pixels wide, plus landscape; no browser exceptions in the scripted checks. The four shell controls and Pause retain 44-pixel height, including the narrow-header fix.

These are deterministic cases, not 648 independent samples of player behaviour. No original Polar Silence runtime benchmark, Unity player test, physical-device/Safari test or human preference study was performed. The lab uses doubles and shell steering, not Unity fixed point or real orbital dynamics. See PROVENANCE.md and the machine-readable results in the review archive.

**Approval:** Will authorised a separate laboratory. None of these rules is approved for integration. No handoff directing Claude to change the canonical game has been issued.
