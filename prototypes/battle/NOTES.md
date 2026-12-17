# ORBIT Battle Screen Prototypes — Evaluation Notes

## Variant A — Orbital Rings (`variant-a-orbital-rings.html`)
- **What works:** Differential Keplerian ring rotation makes orbital mechanics and gravity shear immediately legible in portrait 9:16 without camera fiddling, and ring-based TFT synergies read cleanly on small screens.
- **What doesn't:** Inner Ring 1 wedges get narrow for fat-finger taps on smaller phones, and polar geometry feels more diagrammatic than cinematic space combat.
- **What Unity would need:** Procedural polar mesh/spline ring renderer in URP, smooth coroutine angular tweening on End Turn, and radial polar hit-testing decoupled from rectangular UI hitboxes.

## Variant B — Radar Scope (`variant-b-radar-scope.html`)
- **What works:** Delivers peak 1970s lunar-bunker submarine dread—the live phosphor sweep, fading ghost echoes, and moon radar shadow cone make QUIET Battleship stealth feel razor-sharp and authentic.
- **What doesn't:** Free continuous positioning inside the circle makes LOUD TFT auto-battle spectacle feel abstract (blips instead of starships), and dense clusters near center can crowd touch selection.
- **What Unity would need:** Custom URP RenderTexture phosphor persistence buffer (decaying trail shader), raycast/cone stencil mask for moon occlusion shadows, and subtle CRT vignette/scanline post-pass.

## Variant C — Tilted 3D Diorama (`variant-c-diorama.html`)
- **What works:** Maximum sci-fi spectacle and spatial immersion—smooth low-poly fleets suspended over a curved ochre horizon with rotatable 3D perspective make LOUD TFT clashes and altitude flanking genuinely thrilling.
- **What doesn't:** Drag-to-rotate competes slightly with tap-to-move on phones, and 3D foreshortening can make exact distance/range estimation harder than flat top-down views during tight QUIET turns.
- **What Unity would need:** Blender low-poly faceted ship/parasite FBX kits with URP unlit/toon rim shaders, Cinemachine orbital touch camera with drag/tap threshold, curved horizon atmospheric shader, and GPU-instanced VFX trails.

## Variant D — Star Chart (`variant-d-star-chart.html`)
- **What works:** Best portrait readability and tactile precision—flat brass tokens on smooth hex sectors with hand-drawn gravity arrows eliminate mis-taps while keeping both QUIET stealth and LOUD adjacency seals effortless.
- **What doesn't:** Flat paper-atlas presentation softens the visceral scale of being in deep 3D space, so LOUD auto-battles rely heavily on stylized ink/stamp VFX to feel dramatic.
- **What Unity would need:** Tileable high-res archival vellum + ink-wash Shader Graph material, axial hex board controller with smooth token slide animations, and animated spline/stamp overlays in UI Toolkit or URP 2D/3D hybrid.
