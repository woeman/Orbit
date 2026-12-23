# Stage 5: how it feels

The board keeps the existing moon textures, star shader, and hull models. The changes are light, roughness, scale, and the interface.

## Look

- Ships draw at scale 2.75, so a hull reads as a large object against the moon.
- Hull reflections are duller. Hunter paint is rougher and less metallic. Destroyer shots and rail shots use faded teal and brass, not cyan.
- Stars stay on the existing point shader, with fewer bright disks and a softer core. The moon uses the same colour, normal, bump, and roughness maps, with a stronger normal so the ice reads as worn.
- The shield rim is a dusty teal. The colony pulse is the same faded green.

Screenshots: `screenshots/stage5-prep.png`, `screenshots/stage5-fight.png`, `screenshots/stage5-result.png`, `screenshots/stage5-watch.png`.

## Interface

- Player-facing text is at least 13 px. Orbit buttons show Low orbit, High orbit, and Both in full.
- Buttons are at least 44 px tall, including the doctrine chips.
- I, J, K, and L still turn the camera.
- Watch mode captions are one or two words: Round N., Launch., Salvage., Noted., Run over.

## Five runs at 4× CPU

Headless Chrome, 390×844, CPU throttled 4×, `node tools/perf.mjs`. The machine draws with software WebGL.

| Run | Result | Average fps | Lowest fps | Heap MB |
|---|---|---|---|---|
| 1 | finished | 5.7 | 3.5 | 51.4 → 37.7 |
| 2 | finished | 5.7 | 3.5 | 48.6 → 34.4 |
| 3 | finished | 5.6 | 2.6 | 49.7 → 48.2 |
| 4 | still running at 300 s | 5.7 | 3.0 | 47.6 → 42.0 |
| 5 | finished | 5.4 | 3.0 | 49.4 → 38.5 |

Average fps across the five runs: 5.6. Heap falls during each run and does not climb from run to run. A later trace of seed 4 finished at about 342 s, so that timeout was a slow finish, not a stuck run.

The 30 fps aim was not met. Without the 4× throttle the same software path stayed near 12 fps. Pixel ratio is capped at 1 and antialias is off so the throttled rate rose from 1.7 fps to about 5.7 fps.

## Choices

- **Pixel ratio 1, antialias off.** A 2× buffer made the 4× run fall to 1.7 fps. The moon textures still read at phone size.
- **ACES tone mapping stays.** Turning it off did not get the throttled run near 30 fps, and the faded light depends on it.
- **Star count 1600, moon sphere 64 by 48.** Enough for a soft sky and a round moon, cheaper than the previous 2600 stars and 96 by 64 sphere.

## Still weak

Frame rate on this software renderer is far below 30 fps at 4× CPU. Far ships still look small when the camera sits back from the moon. The title painting is the existing cover art and was left unchanged.
