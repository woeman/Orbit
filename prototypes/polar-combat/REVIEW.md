# Polar Silence — review handoff

## Outcome

A playable orbital combat prototype, a 44-second portrait demonstration and a separate Unity source patch. Work is isolated to `chatgpt/polar-combat-review`. Base: `e2beb6b213d4200c44c7f9f3b0b8c2f39292d0ec`. No merge, PR, issue comment or main-branch update was performed.

## The adopted recommendation

PR #11's square latitude/longitude shell is retained around a solid moon. Each deck has 8 longitudes and 5 ordinary latitudes, plus one canonical north crown and one canonical south crown. There are 42 unique staging stations per deck and 168 overall. Deck radii are Sub 16, Ecliptic 24, High 34 and Far 48. The moon is radius 10; sensors, weapons and optical links use occlusion radius 10.5.

Cells are staging positions. Ships move continuously in three dimensions under thrust and gravity; range is Euclidean, not a number of grid steps. Both polar routes include actual crown waypoints and reach Far. The overview is for orientation; individual deck views support nearest-visible-station selection.

## Playable browser encounter

The battle starts paused with the polar ambush staged. Select a hull, choose an altitude and tap a visible station. The formation menu also exposes direct north/south crown placement and undo. Resume advances real-time combat. Pause freezes the simulation while the camera and orders remain usable. New orders apply on the next simulation tick. After first resume, formation placement remains locked until reset.

A player can change a formation, hold a station, route over either pole, or send the optical interceptor after contacts or last-known echoes. Weapon hits, health, destruction and escape drive a real outcome. The three-scout encounter ends in a win only when all scouts are intercepted; one escape ends it in defeat. Reset preserves the seed for a fair comparison.

The same seed, 2240, gives these verified outcomes without injected results:

| Formation | Outcome | Sim time | Interceptions | Completed flanks |
|---|---|---:|---:|---:|
| Polar ambush / `pincer` | Win | 26.15 s | 3 / 3 | 1 |
| Equator picket | Loss | 21.00 s | 2 / 3 | 0 |
| Moon shadow / `shelter` | Loss | 40.45 s | 0 / 3 | 0 |

In the winning formation, OL-1 starts at High, latitude 60°, crosses the Far north crown and completes its flank at 14.55 s. TH-4 guards the Far south crown and catches the final scout at 26.10 s. The hulls use the original specification and hit formula; no blind-spot damage bonus was introduced.

## Information boundary

The renderer receives only friendly hull state, public contacts and last-known uncertain echoes. It cannot see true hidden enemy positions. Rotating the camera never grants sensor knowledge. Placement and undo while paused cannot generate free sensor probes. Line-of-sight checks also control weapons and optical thrust, so the moon is an actual combat obstruction.

## Unity patch

The patch extends the existing foundation rather than creating an unrelated Unity project:

- Appends `Deck.Far = 3`, preserving stored values 0, 1 and 2.
- Adds `StagingGrid`, canonical station identity, exact pole coordinates, station validation and safe polar route generation.
- Reuses existing 20 Hz fixed-point motion, hit logic, visibility and replay commands.
- Draws four full cages and crown caps in `BattlePresenter`.
- Adds deck isolation/reframing, nearest-visible snapping and editable preplay formation.
- Exposes current optical-link geometry before tick zero, so paused staging shows truthful link colours/status.
- Locks formation on the first resume, even if the player pauses before the first 50 ms tick.
- Disables placement in All-deck overview.
- Keeps pause, speed and orders in the existing IMGUI HUD; landscape has a scrolling side panel and a separate camera viewport.
- Uses sealed instrument hulls, tanks, radiators, engine bells and sensor lenses in the native placeholder view, with no cockpit or windows.

### Apply for review

Apply the supplied patch to the base revision or a compatible descendant, on a fresh review branch:

```sh
git switch -c review/polar-combat e2beb6b213d4200c44c7f9f3b0b8c2f39292d0ec
git apply --check Orbit-Polar-Unity.patch
git apply Orbit-Polar-Unity.patch
dotnet run -c Release --project Tools/Orbit.SimCheck -- --seeds 60
```

The branch includes the browser source and review material as well as the C# patch. The `.patch` deliverable includes only C# simulation/view/UI and focused checks. Applying it does not publish or merge anything.

## Validation

**Pure C#: 17 checks passed, 0 failed.** This includes all 336 station × polar-direction routes, 168 unique stations, exact crowns, invalid/duplicate station rejection, moon occlusion, arbitrary midflight starts, immediate resume/pause lock, pre-tick link feedback, deterministic command replay, pause and speed equivalence, hidden-state boundaries and the existing 60-seed sweep.

**Browser simulation: 15 checks passed.** Coverage includes all 336 polar paths, placement/undo, duplicate/invalid input, frozen pause state, queued orders, real formation outcomes, relay occlusion, stable echoes, no staging probes, immutable public snapshots, command replay, 1×/4× equivalence, collision keep-out, termination across 36 seed/preset runs and reset.

**Review:** a second agent independently checked canonical topology, route safety, staging lifecycle, occlusion feedback and landscape layout. Four initial issues were fixed and re-reviewed. No remaining blocker was identified in those areas. `git diff --check` passes.

**Patch:** `git apply --check` passes against an isolated archive of base `e2beb6b213d4200c44c7f9f3b0b8c2f39292d0ec`. It includes 11 C# files: eight modified and three added. See `proof/unity-patch-apply-check.txt`.

**Mobile UI:** the live HTML has been inspected in 390 × 844, 360 × 740 and 844 × 390 framed viewports. At the narrower size, visible controls have at least 44 px height/width and the page has no horizontal overflow. Resume/pause, four-deck selection, direct crown placement and undo were exercised through the live UI. A landscape clipping issue was found and fixed with a scrolling command panel; the final check reached and activated Reset at the bottom of that panel. Detailed observations are in `proof/mobile-ui-checks.md`.

### Limits of the evidence

The browser is an interaction proof, not a bit-for-bit Unity port. It uses double precision, three scouts instead of two, compact seeded arrivals at 68/75/82 with a northern bias, initial noisy fixes rather than periodic buoy sweeps, echo growth of 2 units/s capped at 35, and immediate defeat on the first escape. Browser polar routes rise to Far, cross the crown and approach a known contact or echo bearing. C# polar routes cross the crown at their starting radius, rise to Far and end at the opposite longitude. The C# foundation retains its existing two-scout scenario and fixed-point arithmetic. Route geometry changes its balance; the sample sweep is evidence for review, not a production tuning recommendation.

No native Unity Editor/player build or Android/iOS hardware performance run was possible here. This repository is a source skeleton without `ProjectSettings/ProjectVersion.txt`, `Packages/manifest.json` or a scene, and the available Unity CLI found no Editor instance. The simulation compiled with .NET 8.0.428. Unity View/UI was statically reviewed; supplied NUnit tests still need execution in the complete project.

The cloud browser does not expose WebGL 2. Its control/layout checks therefore exercise the fallback presentation. The full WebGL material renderer was exercised with native EGL against the same GLB assets; both paths use the same simulation and projection geometry. Real-device frame rate, shader compatibility and touch feel still need a Unity/mobile-device pass.

## Demonstration provenance

The 44-second, 540 × 1168 portrait MP4 uses the same public simulation and battlefield renderer as the playable HTML. A matching Canvas HUD is used for native capture; it is not a recording of browser clicks or a Unity player. The capture drives only documented commands and public state. It shows a staged blocked optical link, undo, the north transit, a five-second pause with camera rotation, the real polar win, and the same seed losing in the equator picket. The clip is silent. Optional short sound cues are available in the playable HTML after a user tap.

## Art direction and craft review

Style: unmanned, weathered NASA-era industrial hardware against an icy moon and a deep stellar field. Palette follows the repo's charcoal-sepia, oxidised teal, burnt ochre, amber and cream, with violet parasite contacts. The hard key light catches foil and hull edges while the moon has a cold shadow side.

Scored the standard orbital view, the staged occlusion view and the busy combat/result frames. Initial → final scores:

- Palette discipline: 4/5 → 4/5 — consistent inherited hull materials and amber/teal interface.
- Style uniformity: 3/5 → 4/5 — existing fleet assets carried through both renderer paths.
- Lighting depth: 4/5 → 4/5 — warm fleet edge light, cool ice and legible shadow side.
- Silhouette: 3/5 → 3/5 — industrial hulls read clearly up close; wide Far view deliberately makes them small, with selection rings and labels.
- UI intentionality: 3/5 → 4/5 — concise controls, deck isolation, 44 px targets, corrected narrow/landscape layout.
- Feedback visibility: 3/5 → 4/5 — selected routes, broken links, contacts, shot traces, pause and actual win/loss evidence.

Fix pass addressed the mobile command panel, overview placement ambiguity, truthful paused link feedback, startup framing and fallback fleet identity. These are review judgments, not user playtest scores.

Unity skill references consulted: `using-unity`, `craft-game-floors`, art direction, playable loop, visual scorecard, `unity-cli`, CLI diagnostics, existing IMGUI maintenance and Unity 6000.0 projection/IMGUI documentation (the skeleton does not pin a version). Native scene-lighting/audio/player-build checks could not run without an Editor. Browser rendering, interaction and source checks supplied the prototype proof instead.

## Tooling side effects

Unity CLI 1.4.0 was installed in the workspace environment; the .NET SDK was installed under task scratch. Automatic approval review rejected installer telemetry to Amplitude. Subsequent Unity checks used documented telemetry/crash-report opt-outs; the rejected analytics request was not retried. No Unity licence, Editor, scene, package manifest or project setting was changed.
