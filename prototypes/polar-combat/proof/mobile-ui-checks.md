# Live mobile UI observations

Review date: 20 December 2026 (Australia/Sydney).

Tested live source revision: `ea46f05043564a3d06f876d936acb333dc7974d5`.
URL: https://raw.githack.com/woeman/Orbit/ea46f05043564a3d06f876d936acb333dc7974d5/prototypes/polar-combat/mobile.html

The framed page runs the real playable `index.html`; it is not a screenshot. Checks used the live DOM, normal controls and visual inspection in the cloud browser.

| Viewport | Observation |
|---|---|
| 390 × 844 portrait | Four deck controls, hull selection, formation menu, orders and pause fit. Resume advanced the displayed clock; pause stopped it. |
| 360 × 740 portrait | Body width and scroll width both 358 CSS px (inside the 1 px frame border). No visible button was under 44 px in either dimension. Crown label and mission text remained separate. |
| 844 × 390 landscape | Command panel height 333 px, content height 449 px. Reset remained reachable after scrolling to 116 px and successfully reset the encounter. Its button height was 44 px. |

High-deck North crown placement displayed “North crown occupied.” Undo displayed “Placement restored.” Reset returned the encounter to time 00:00, Far/all-decks overview, paused and editable.

The browser reported WebGL 2 unavailable. The checked canvas used the raster fallback made from the same fleet GLBs, with the same simulation, camera projection, occlusion and station picking. Native EGL separately exercised the WebGL renderer and produced the demonstration clip.

These are responsive browser checks, not Android/iOS hardware tests or native Unity UI tests. Device frame rate, pinch feel on physical touch hardware and Unity shader/player compatibility remain for the complete-project integration pass.
