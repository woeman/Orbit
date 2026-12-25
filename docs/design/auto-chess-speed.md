# Auto-chess speed pass (claude/phone-speed-final)

25 Dec 2026. Sits on top of claude/next-test 8b50b11 (new hunter ships, bosses, paintings, balance). Not merged, not live. No rules changed, and the picture is meant to look the same.

## Results

Measured in headless Chrome with software graphics on a 4-core server, 390 x 844. **Nothing here has run on a real phone.** Trust the ratios, not the milliseconds. "Before" is main at 9630e0f, without the new ships, bosses and paintings. "After" has all of them, plus this pass.

| | Before | After |
|---|---|---|
| Page on disk | 11.3 MB | 11.6 MB |
| Download, gzipped | 7.0 MB | 7.5 MB |
| Title on screen, 20 Mbps line | 4.3 s | 1.5 s |
| Board on screen if you tap Play at once | 4.3 s | 4.8 s |
| First frame of the board | 740 ms | 130 ms |
| Worst freeze in the first 4 s of a round 6 fight | 620 ms | 140 ms |
| Draw calls: prep, round 6 fight, last fight | 165, 209, 227 | 78, 103, 108 |
| Drawing one frame: prep, round 6, last fight | 189, 259, 289 ms | 169, 248, 284 ms |

- **The download did not shrink overall.** This pass took 1.7 MB off the old art, and the new ships and paintings used it up. Most of the gain is in the order things arrive.
- **Frames are only a little cheaper**, 2 to 11%, because the new content costs some of it back. On the old content alone the saving was 12 to 14%.
- **Tapping Play at once is half a second slower.** The game now gets its graphics ready before the board opens, where it used to open and then freeze.

Same fight, same moment, with and without the final changes: no pixel is off by more than 3 out of 255. That compares this branch with next-test 8b50b11, which already had the first half of the pass. The first half was compared with main before the new art went in: 0.02% of pixels were off by more than 8, on a cloaked ship's refit parts.

## What changed

| Where | What |
|---|---|
| `build.mjs`, `src/assets.js` | The game and title come first in the page. Ships, textures and story paintings follow as separate tags. A run waits behind the opening screen until they are in |
| `tools/shrink-glb.mjs` | Hull textures become WebP and normals use smaller numbers, at build time. `art/hulls/` is untouched, so new hulls get this for free |
| `src/lean.js` | Refit, colony and defence parts are joined into one mesh per material. Lights that cannot reach a pixel are skipped |
| `src/look.js` | The sky's soft light on the moon is worked out by formula, not looked up |
| `src/render.js` | The sky is painted last, only where it shows. Shaders are readied before they are needed (`warmUp`, `warmOne`) |
| `src/main.js` | Nothing is drawn while the art is still loading |
| `src/pace.js`, `src/store.js` | The phone remembers the sharpness it settled on, and starts one step above it next time |

## Watch for

- `npm install` again before building: `sharp` is new.
- The moon's light formula is fitted to `buildSpaceEnvMap`. If that changes, fit it again or remove the `lights_fragment_maps` line in `src/look.js`.
- A new effect with its own material should be in the scene (hidden is fine) before `view.ready`, or it will compile when first shown.
- Still the heaviest file: `moon-normal.jpg`, 1 MB. Recompressing it damaged the relief, so it was left alone.
- Needs a real phone: frame rate, heat, memory, and how long shaders take to prepare.
