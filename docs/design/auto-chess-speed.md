# Auto-chess speed pass (claude/phone-speed-next)

25 Dec 2026. Built on main 9630e0f, then joined with claude/next-test f3a7446 (the hunter's rebuilt ships and the fleet balance). Not merged, not live. No rules changed, and the picture is meant to look the same.

## Results

Measured in headless Chrome with software graphics on a 4-core server, 390 x 844. **Nothing here has run on a real phone.** Trust the ratios, not the milliseconds.

| | Before | After |
|---|---|---|
| Page on disk | 11.0 MB | 8.2 MB |
| Download, gzipped | 7.0 MB | 5.3 MB |
| Title on screen, 20 Mbps line | 4.2 s | 1.4 s |
| Board on screen if you tap Play at once | 4.2 s | 5.1 to 5.5 s |
| First frame of the board | 700 ms | 120 ms |
| Worst freeze in the first 4 s of a fight | 630 ms | 120 ms |
| Draw calls: prep, round 6 fight, last fight | 165, 209, 227 | 80, 118, 126 |
| Drawing one frame: prep, round 6, last fight | 199, 268, 295 ms | 174, 231, 260 ms |

The one figure that is worse is tapping Play at once. The game now prepares its graphics before the board opens. Before, the board opened sooner and then froze. A player who reads the title for a few seconds never sees the wait.

Same fight, same moment, before and after: average difference 0.1 out of 255 a pixel, and 0.02% of pixels differ by more than 8. The visible one is a cloaked ship, whose old see-through refit parts overlapped in a different order.

### With the hunter's new ships

The table above is the speed work alone, against main. Joined with next-test f3a7446, against next-test without it:

| | Before | After |
|---|---|---|
| Page on disk | 12.3 MB | 11.1 MB |
| Download, gzipped | 7.8 MB | 7.1 MB |
| Draw calls: prep, round 6 fight, last fight | 147, 172, 178 | 79, 104, 112 |
| Drawing one frame | 192, 271, 318 ms | 174, 244, 289 ms |

The new ships add about 1.8 MB to the download. The picture matches here too: no pixel is off by more than 12 out of 255.

## What changed

| Where | What |
|---|---|
| `build.mjs`, `src/assets.js` | The game and title come first in the page. Ships, textures and story paintings follow as separate tags. A run waits behind the opening screen until they are in |
| `tools/shrink-glb.mjs` | Hull textures become WebP and normals use smaller numbers, at build time. `art/hulls/` is untouched, so new hulls get this for free |
| `src/lean.js` | Colony and defence parts are joined into one mesh per material. Lights that cannot reach a pixel are skipped |
| `src/look.js` | The sky's soft light on the moon is worked out by formula, not looked up |
| `src/render.js` | The sky is painted last, only where it shows. Shaders are readied before they are needed (`warmUp`, `warmOne`) |
| `src/pace.js`, `src/store.js` | The phone remembers the sharpness it settled on, and starts one step above it next time |

## Watch for

- `npm install` again before building: `sharp` is new.
- The moon's light formula is fitted to `buildSpaceEnvMap`. If that changes, fit it again or remove the `lights_fragment_maps` line in `src/look.js`.
- A new effect with its own material should be in the scene (hidden is fine) before `view.ready`, or it will compile when first shown.
- Still the heaviest file: `moon-normal.jpg`, 1 MB. Recompressing it damaged the relief, so it was left alone.
- Needs a real phone: frame rate, heat, memory, and how long shaders take to prepare.
