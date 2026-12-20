# ORBIT — Batch 01 / Orbital environments

## Review 01 — not approved for integration

**Recommendation: refine 01 — Enceladus / Ringlight first, using 03 — Impact Silence as the readability control.** Will has authorised exploration and supplied canonical constraints; no individual concept or final style has been approved.

This branch starts at main `e2beb6b213d4200c44c7f9f3b0b8c2f39292d0ec`. It adds review documentation only. No game code, existing approved art, main guidance, live deployment or sharing permissions were changed. The rendered assets and reproducible source are in the existing private Drive project, not published into the game.

## Review assets

- [Private review folder](https://drive.google.com/drive/folders/1NV9VgdoljvSZZtPLxkl6UOdCuzCXY-Jo)
- [Eight-direction comparison](https://drive.google.com/file/d/1-0d0TTMaeMbFK64iUTxebZvqAmlQkkDl/view)
- [Fixed-foreground phone comparison](https://drive.google.com/file/d/1iFMJcjIqKQ3chzrVFsJkoLQ8NWyvoNQE/view)
- [Complete review pack and source](https://drive.google.com/file/d/1DaLB4e2zdBJoQZ3rP1xQN91PcYRWCIek/view)
- [Extended art brief](https://docs.google.com/document/d/1VS4nVkfDBTJWG3tpJlWNuHkOMqQa2pZ1/edit)
- [Cross-chat handoff](https://docs.google.com/document/d/17xw6gZGTvNRFdyvMFihaw1b6dyGkvMVS/edit)

Eight unlabelled 2880 × 1800 rendered studies, eight 1170 × 2532 phone composites, environmental and phone comparison sheets, a greyscale phone sheet, eight viewport-only paintover plates, a local HTML review gallery, reproducible Python renderer, capture metadata and a SHA-256 asset manifest are included in the archive. The source archive does not redistribute fonts or the original Polar Silence package.

## Quality and implementation boundary

These are original **procedural lighting/composition studies**, not finished high-end concept paintings, surveyed planetary maps, production skyboxes or Unity screenshots. No image-generation service was available for this session. NASA imagery informed visual research; no downloaded NASA texture pixels are used. Surface materials need a photographic finishing pass before a style lock. Saturn/ring composition is not ephemeris-validated.

The phone set holds one foreground identical across all eight studies: source Polar Silence state at 00:04, seed 2240, yaw .75, pitch .37, zoom 1, Far deck isolated, original ships/contacts/grid/HUD. Hulls are the source's raster snapshots of its original GLBs. Fleet lighting is intentionally unchanged for comparison, not physically relit to the new environments. The composites do not implement the new auto-battler design or demonstrate Unity behaviour.

The supplied source package identifies review commit `230ee630742ba5d319fc8fc6cc52b251fc874c7a`; the user-provided play URL pins the earlier `ea46f050` revision. This delivery does not claim to capture that exact earlier revision. The film is a prototype render, not a Unity player test. Browser three-scout behaviour must not be conflated with the separate two-scout Unity patch.

## Direction changes and things to preserve

The supplied Polar Silence film was visually inspected. Its busy stars, blue fill and bright ice edge make the environment feel illustrated and reduce the distinction between terrain, vacuum and tactical overlays. Preserve the solid moon/occlusion, spherical staging, recognisable unmanned industrial hulls, cream/amber controls, restrained teal hardware and discrete violet contacts. Begin with exposure, rough material response and texture scale rather than more glow or a new interface.

Will's current photographic NASA-industrial direction and prohibition on revealing Cosmic Attention supersede the conflicting paperback/Entity imagery in the older style guide for this review. The old guide itself remains unchanged. No cockpits, crew spaces, windows, seats, real brands, franchise imagery or depicted Cosmic Attention are introduced.

## Eight directions

| Study | Intent | Phone safeguard / unresolved risk |
|---|---|---|
| [01 — Enceladus / Ringlight](https://drive.google.com/file/d/1kR486iZ-h6eijocM96f2jGQR8A3SSXws/view) | Neutral fractured ice below compressed, oblique rings; cropped remote Saturn; quiet black space. | Keep ring brightness in peripheral sky below the tactical foreground. Best starting direction. Replace invented ice geography and validate viewing geometry in the next art pass. |
| [02 — Fracture & Plume](https://drive.google.com/file/d/1nQxtUEiFJWwDex69rhRgZwSFRMZSS6ON/view) | More broken ice and faint backlit particles over the limb. | Keep plume local and soft, away from contacts. It must not read as smoke, weapons fire or an approved hazard mechanic. |
| [03 — Impact Silence](https://drive.google.com/file/d/1XkDAanqQMa7yyOtLoLoUH6g9VXnrpxTX/view) | Overlapping impacts, broken rims, hard terminator and warm-grey regolith. | Detail stays on the body, not in orbital lanes. Neutral readability control. Further geological specificity is required. |
| [04 — Distant Primary](https://drive.google.com/file/d/1aQrBWzhCctp68JpzwQ40NZ_9X6xNFypC/view) | A local moon beneath a subdued remote gas giant. | Reframe the background body into unused peripheral space without moving the battle camera. Avoid a second apparent playable sphere. |
| [05 — Ember Terminator](https://drive.google.com/file/d/13kQpJBDme4QR5ziV8oT_wavcR9XGaQWK/view) | Mostly dark volcanic ground, sparse incandescent vents and a weak atmospheric limb. | Thermal details stay inside the moon and quieter than amber warnings. Needs a separate contrast pass. |
| [06 — Orphan World](https://drive.google.com/file/d/1NIHfWFfoS7L971fCWzWFkx61TxmTwM-f/view) | No solar key; near-silhouette with weak diffuse surface visibility. | Visible terrain is a proposed sensor/display exposure adaptation, not canon. Weakest moon boundary: do not select as the default yet. |
| [07 — Abandoned Orbital](https://drive.google.com/file/d/1Iyv7tEZ1GrXkJ3Jkz0p1oSA2pua1P3EI/view) | Broken industrial supports, tanks, radiators, absent modules and a separate local moon. | Machinery remains outside the battle shell; no new gameplay occluder or claim about its makers. Current structure is a geometry study needing a detailed authored/material pass. |
| [08 — Registration Error](https://drive.google.com/file/d/11rrCuErYkHyH_iz0f37goudJkArqU_w0/view) | Interrupted stellar registration and displaced star pairs, without an identifiable cause. | No distortion of ships, contacts, links, moon or HUD. No figure, eye or attention reveal. Needs a subtlety-versus-salience test at phone size. |

Working names are art labels, not approved locations, lore or mechanics. Grok may supply approved details later.

## Inspection findings and open gates

Phone composites were reduced to 390 × 844 for desktop visual inspection and a greyscale comparison was produced. There has been **no physical-device, accessibility, performance or Unity validation**. North-crown contact and label crowding survives all eight backdrops in the unchanged reference frame; changing the background does not solve that gameplay presentation issue. Record it separately for Will/Claude rather than silently moving the fleet or redesigning the HUD here.

The 2D viewport plates are paintover aids, not deployable 3D backgrounds. Do not bake the moon, station or distant body into a flat plate for a freely rotating battlefield. An approved production environment needs separated geometry/materials and camera-orbit checks.

Main guidance, the current design document and the supplied film/source were read. PR #11 is a merged grid-comparison document/prototype, not a final grid choice or game-code change. Claude's `claude/pole-cells` branch was checked separately: one commit ahead of this main baseline; it was not merged or used as proof of Unity behaviour.

**Decision for Will:** select a direction for a photographic finishing pass. Batch 02, Batch 03 and animation have not begun. Nothing is style-locked or approved for integration.
