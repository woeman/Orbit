# Stage 5: how it feels

The board keeps the existing moon textures, star shader, and hull models. The changes are light, roughness, scale, camera, and the interface.

## Look

- Ships draw at scale 6.2. A hull farther from the camera grows a little, and its span stops at 0.11 of the camera distance, so a far ship stays readable beside the moon.
- On the phone fight view the camera sits at 9.85, so the moon, the colony, and the ships in the fight share the frame. The far fight view sits at 11.15. On the phone watch view the camera sits at 12.0, turns to keep the wave on screen, and lifts the board so the fleet stays in the open band above the cards.
- Hull reflections are duller. Hunter paint is rougher and less metallic. Destroyer shots and rail shots use faded teal and brass, not cyan.
- Stars stay on the existing point shader, with fewer bright disks and a softer core. The moon uses the same colour, normal, bump, and roughness maps, with a stronger normal so the ice reads as worn.
- The shield rim is a dusty teal. The colony pulse is the same faded green.

Screenshots: `screenshots/stage5-prep.png`, `screenshots/stage5-fight.png`, `screenshots/stage5-fight-far.png`, `screenshots/stage5-result.png`, `screenshots/stage5-watch.png`.

## Interface

- Player-facing text is at least 13 px. Orbit buttons show Low orbit, High orbit, and Both in full.
- Buttons are at least 44 px tall, including the doctrine chips.
- I, J, K, and L still turn the camera.
- At 390 px the fleet cards wrap to two columns. Each card is half the row, and the ship name wraps instead of clipping.
- A colony chip under 15 hull is one sentence: the colony lost the hull and gained no Exposure, because the loss is under 15 hull.
- Watch mode captions are one or two words: Round N., Launch., Salvage., Noted., Run over.

## Five runs at 4× CPU

Headless Chrome, 390×844, CPU throttled 4×, `node tools/perf.mjs`. The machine draws with software WebGL: ANGLE on SwiftShader.

| Run | Result | Average fps | Lowest fps | Heap MB |
|---|---|---|---|---|
| 1 | finished | 4.9 | 2.3 | 50.1 → 41.6 |
| 2 | finished | 4.8 | 1.6 | 44.9 → 31.9 |
| 3 | finished | 4.5 | 1.7 | 87.3 → 45.5 |
| 4 | finished | 4.9 | 2.1 | 43.9 → 48.2 |
| 5 | finished | 4.5 | 1.6 | 47.5 → 46.0 |

Average fps across the five runs: 4.7. Heap rises and falls inside a run. It does not climb from run to run: the five end heaps are 41.6, 31.9, 45.5, 48.2, and 46.0.

The 30 fps aim was not met. The moon still uses its colour, normal, bump, and roughness maps. A 12-second sample with the moon hidden rose from about 4.0 fps to about 7.3 fps. Pixel ratio 0.75 rose to about 6.9 fps and softened the moon. Hiding the rim shells and plumes rose to about 5.6 fps. None of those reach 30 fps, and the texture maps stayed on.

A slow frame used to advance the fight by at most 0.1 s, so a 3.5 fps watch run could miss the 420 s limit. The frame step now follows the real gap, up to 0.34 s. All five runs then finished.

## Choices

- **Pixel ratio 1, antialias off.** A 2× buffer made the 4× run fall to 1.7 fps. The moon textures still read at phone size.
- **ACES tone mapping stays.** Turning it off did not get the throttled run near 30 fps, and the faded light depends on it.
- **Star count 1600, moon sphere 64 by 48.** Enough for a soft sky and a round moon, cheaper than the previous 2600 stars and 96 by 64 sphere.
- **Ship scale 6.2, with far hulls grown only a little.** The phone fight and watch views need a hull that reads as a large object beside the moon, without covering the moon.

## Still weak

Frame rate on this software renderer is 4.7 fps at 4× CPU, far below 30 fps. The title painting is the existing cover art and was left unchanged.
