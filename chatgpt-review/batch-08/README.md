# ORBIT 08 · Saturn Veil

**Send three arks from Saturn to hidden outposts. Keep exposure below 100%.**

[Watch the 36-second crossing](Orbit-Saturn-Veil.mp4) · [Inspect Saturn](Orbit-Shipyard.jpg) · [Check the phone layout](Orbit-Transit-Mobile.jpg)

![The five sites on the spiral map](Orbit-Galaxy.jpg)

Download [the standalone map](Orbit-Saturn-Veil.html) and open the HTML in a recent desktop browser. It builds the galaxy and Saturn locally. The first draw can take several seconds. Sound starts muted. The map opens paused. You can give orders before resuming and pause again at any time.

## First crossing

Choose a star, then **Send ark** and **Resume**. A second ark must wait for the first to arrive. A direct route costs less and arrives sooner. Earth scans every 15 seconds. If a scan catches a direct crossing, add 22 percentage points of exposure. The chart flags this in advance. An ark that arrives exactly as the scan starts is safe.

- **Quiet route** adds six credits and three seconds to the posted base cost and duration. Exposure on departure drops to two percentage points and scans miss the ark. The switch stays on for later launches until you change it.
- **Expand yard** spends 22 credits and adds 13 points of exposure now. Income rises from 1.0 to 2.4 credits per second. Exposure rises from 0.66 to 1.18 points per second. Check the yard at Enceladus by selecting Saturn.
- **Decoy** costs 15 credits and removes up to 18 points of exposure. You have two.
- **Speed** cycles through 1×, 2× and 4×. Drag the galaxy to rotate it and pinch or scroll to zoom. **Recenter** restores the view.

| Destination | Direct flight | Cost | Exposure on departure | On arrival |
| --- | ---: | ---: | ---: | --- |
| Nacre 08 | 6 s | 24 | +16 | Recover 12 credits |
| Velum 53 | 9 s | 32 | +13 | Shed 15 exposure |
| Oris 17 | 7 s | 28 | +9 | Earn an extra 0.6 credits per second |
| Calx 46 | 10 s | 36 | +6 | Shield all future crossings from scans |

Tab and Enter operate controls. Space changes the clock when no control has focus. Use 1–4 to select the four destinations in table order. S zooms in to Saturn. G or Escape returns to the galaxy. Arrow keys rotate and zoom. M toggles sound. H opens and closes help.

## Play both in one file

The **Orbit-Saturn-to-Umbra.html** edition includes the map and the entire tactical encounter. After the third arrival, select **Defend convoy**. A win unlocks **Galaxy** on the result card, returning the surviving Freighter's hull percentage to the map. The small Galaxy button above the encounter exits early without recording a victory. No browser storage or server is required. Reloading resets the run.

The standalone map ends at three havens. The linked game always uses sector 009 for its first interception. The route you took and your remaining credits do not alter the opening formation. The link is an experiment in moving between scales.

To regenerate both editions, place the two source directories side by side as `batch-08` and `batch-09`. From this directory, run the following with Node 24.

```sh
node ../batch-09/src/build.cjs
node src/build.cjs ../batch-09/dist/Orbit-Umbra-Circuit.html
```

The smaller linked page at the top of this directory loads its encounter from the sibling folder over HTTP. To use it from a checkout, start `python3 -m http.server 8000 --bind 127.0.0.1 --directory ..` and visit [the linked game](http://127.0.0.1:8000/batch-08/Orbit-Saturn-to-Umbra.html).

Open `dist/Orbit-Saturn-to-Umbra.html` locally with WebGL 2 and gzip DecompressionStream support. For only the map, run `node src/build.cjs` with no argument.

## What the film tests

The camera follows a live route from the spiral arms to Saturn and back. The second yard comes online, two quiet arks reach Nacre and Velum, and a decoy gives the direct flight to Oris room to survive a scan. The last arrival comes at 49.3 seconds of simulation time with 82% displayed exposure. The film uses a directed camera, the actual game clock at 1× and 2×, and a stereo score generated in Python.

The early map is deliberately forgiving. A scripted check tried all 24 orders of three destinations, eight quiet or direct combinations and both yard choices. The script waited for enough credits before each flight. It reached three havens in 321 of 384 runs without spending a decoy. These are scripted routes, not player win rates. A useful next test is whether a first-time player understands why a fast route was detected.

## Verification and rendering

The simulation advances at 20 fixed steps per second. The control harness runs the bundled player with native Canvas and simulated browser events. It checks desktop and portrait dimensions, movement, purchases, an interrupted launch with insufficient funds, completion, restart and, when linked, the embedded game and return message. Physical-device and browser performance remain unverified.

```sh
node src/strategy-test.cjs
npm install --no-save @napi-rs/canvas@0.1.100
node src/verify.cjs
W=390 H=844 node src/verify.cjs
LINKED=../batch-09/dist/Orbit-Umbra-Circuit.html node src/verify.cjs
bash src/render.sh
```

Rendering also uses Python with NumPy and SciPy and FFmpeg with libx264. The film runs for 864 frames at 24 fps. The Drive master retains more star detail than the smaller GitHub encode. Font licenses are included in `src/`.


