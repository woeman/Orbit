# Orbit UI Batch 01

21 December 2026, Sydney. Four interface directions for Will's review. **No final visual identity approved.**

Isolated to `chatgpt/orbit-ui`, under this new directory. Base: `e2beb6b213d4200c44c7f9f3b0b8c2f39292d0ec`. No main, Unity, simulation or Claude prototype files changed. No merge or deployment.

## Run

Run `python build.py` and open the generated `Orbit-UI-Batch01.html`. Alternatively serve this directory over local HTTP and open `index.html`. Tap **ORBIT** for visual directions, action-based tutorial, scripted watch mode and reset. Tap **?** for controls. I/J/K/L rotates; 1-4 changes viewed deck; Space pauses.

## Directions

- **A / Quiet Horizon — recommended for testing.** Full-bleed field, selected-ship strip, lower thumb rail. Small secondary labels still need physical-phone testing.
- **B / Field Manual.** Warm instrument panels and compartmentalised vault. Tactile, but panels compete with the moon.
- **C / Night Glass.** Editorial serif type, floating circular controls and specimen-like vault. Strong atmosphere, less conventional navigation.
- **D / Aperture.** Angular bezel, condensed labelling, discrete controls. Explicit, but risks an engineering-simulator feel.

Each direction covers deployment, vault/Flux, visible refits and paused combat using the same fixture fleet and camera.

## Implemented in the UI study

Continuous spherical projection, drag/pinch camera, friendly selection, separate viewed/actual deck feedback, Underline far-side view, unique vault pulls, drag or tap-place, valid-placement Flux charging, undo, physical refit previews, scripted combat observation with pause, action-based tutorial, scripted watch demonstration with takeover, and one-item salvage selection.

The selected optical-link example checks segment/sphere occlusion and shows its interruption at the moon. It is a Polar Silence feedback example, not a confirmed new auto-chess networking rule.

## Not gameplay or Unity evidence

Combat outcomes and bot choices are scripted; costs, starting Flux, Exposure increments, refit effects and salvage offerings are fixtures. There is no adaptive AI or complete campaign. Salvage storage is shown, but applying stored salvage as a free refit is not implemented. No random shop, rerolls, star-ups, doctrine counter or Cosmic Attention gauge is added.

Four buttons remain **Sub / Low / High / Far**. Low is a proposed replacement label for Ecliptic. Sub/Far's auto-chess roles need Will's decision. **Underline is a far-side view, not a fifth altitude.** The working-log conflict between no synergies and role-stacking bonuses remains unresolved.

The 36-position lattice and compressed radii are UI fixtures, not a replacement for canonical staging topology. Production integration must consume actual public game state and legal canonical station IDs after Will approves a direction.

Moon/hull surfaces use eight prerendered facings with continuous projection, not live meshes. Refit pieces are 2D concept attachments, not production 3D assets. This branch reuses the original Polar Silence 192px/facing atlas (`2b412d058e2552b0c801df76ddf87e536b3fb36d`). The private review HTML and source ZIP use sharper 512px/facing rerenders of the same original assets. Interface code is identical. Use the private standalone for exact review imagery, or replace the atlas from that ZIP and rebuild. No font files are distributed.

## Validation and review evidence

The private review package contains 16 core phone renders, three additional flows, six boards, a 31.04-second 390x844 browser interaction MP4, a self-contained HTML, source, test script and machine-readable test results.

88 automated Chromium checks passed: 28 interaction/runtime checks and 60 layout combinations across 360x740, 390x844 and 430x932; four directions and five states. Checked visible buttons were at least 44x44 CSS pixels with no horizontal overflow. Emulated touch drag, placement charging, invalid drops, affordability, undo, refit duplication, frozen pause, camera while paused, loss Exposure, salvage exclusivity, tutorial and watch takeover were exercised. A narrow Undo target was widened to 48px.

These are browser-emulation checks, not physical-device, Safari, screen-reader, human comprehension, performance or Unity validation. The proposed two-second ship/deck/cause recognition target has not been measured with users.

The four directions are matched to each other, not a literal Polar Silence before/after. A proper next comparison must freeze the pinned source public snapshot, camera, selected ship, deck and tick for both original and new HUDs, without changing fleet, lighting, zoom or outcomes.

Read main's AI-GUIDE, LORE_BIBLE and art STYLE_GUIDE before authoring. PR #11 is grid guidance, not a new runtime approval. Pinned Polar reference: `ea46f05043564a3d06f876d936acb333dc7974d5`. Its three-scout browser encounter and two-scout Unity patch are not equivalent; neither was modified here.
