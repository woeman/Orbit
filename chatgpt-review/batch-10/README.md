# ORBIT 10 · Umbra Passage

**Establish three hidden havens, then get the supply convoy past the Listener.** Your yard, flight paths, detection risk and remaining credits determine the fleet you take to Enceladus.

[Watch the 48-second run](Orbit-Umbra-Passage.mp4) · [Compare two routes](Orbit-Route-Comparison.jpg) · [See the orbital field](Orbit-Convoy-Field.jpg) · [Inspect the phone layout](Orbit-Refit-Mobile.jpg)

![Two autonomous Outriders fly alongside a single Interceptor](Orbit-Escort.jpg)

## Play

Download **Orbit-Umbra-Passage.html** from the Drive preview folder. Open the download in a desktop browser with WebGL 2 and gzip DecompressionStream support. The entire campaign runs locally, including nine animated models. The smaller [repository page](Orbit-Umbra-Passage.html) loads adjacent assets over HTTP. Build instructions are below.

**On the galaxy map**, pick a star, send an ark and resume the clock. Establish three havens before Earth detects the armada at 100% exposure. When another ark is in transit, you can inspect the next destination. Time runs continuously until you pause it. The clock also stops during refit and opens paused at the interception.

- Earth scans every 15 seconds. A direct crossing caught in a scan costs 22 extra points of exposure. A quiet flight costs 6 extra credits and 3 extra seconds. It adds only 2 exposure and passes undetected. The quiet switch stays on for subsequent flights.
- Building another yard costs 22 credits and adds 13 exposure. Income rises from 1.0 to 2.4 credits per second. Exposure rises from 0.66 to 1.18 points per second. Each of two decoys costs 15 credits and removes up to 18 exposure.
- Nacre returns 12 credits. Velum removes 15 exposure. Oris increases income. Calx shields subsequent flights from scans.

**At refit**, rotate the ships, inspect the escort and choose one upgrade. Hull plate absorbs 30 points of damage on the Freighter before its hull takes damage. Wide relay extends the boost radius from 4.1 to 7 units. Either costs 20 credits. Standard preserves the balance. A refit replaces the earlier selection. Returning to refit discards the ongoing interception and keeps the same strategic result.

| What happened on the map | What changes at Enceladus |
| --- | --- |
| Expanded the yard | Two Outrider drones follow the Interceptor and add 35% to its shots before rounding. They share its orders, damage state and target. |
| Completed at least two quiet flights | The Freighter is automatically concealed for 6s. Spending the regular cloak on it during that window extends cover to 12s from departure. |
| Finished below 50% exposure | 23s before transmission |
| Finished at 50% to below 75% | 20s before transmission |
| Finished at 75% to below 100% | 17s before transmission |
| Final haven was Nacre, Velum, Oris or Calx | Enemy formation 014, 017, 009 or 024 respectively |

**In orbit**, select a ship, choose a height, then a plus on the near-facing part of the friendly hemisphere. Drag around the moon to see the far side. Ice blocks weapons and support beams. Scan orange echoes to identify two targets. Three bars mark the Listener. A two-bar signal might be the Remora. Protect the Freighter and silence the Listener before it transmits. Escorts fire autonomously. You can pause and reroute ships in flight.

Replay watches the same battle. Retry restores the same fleet. Refit is available before departure, when paused and after a loss. Galaxy returns a successful convoy to its havens with the surviving hull and credit reserve recorded. Reloading clears the run.

Use Tab and Enter to select controls. Space pauses or resumes when no control has focus. H opens help and M toggles audio. On the map use 1–4 for destinations, S for Saturn and G for the galaxy. In orbit use 1–5 for ships, C for cloak and up or down for orbit height. Drag to rotate and pinch or scroll to zoom.

## Two routes through sector 009

The [flight log](Orbit-Route-Comparison.jpg) uses the same star order, contacts, formation and cloak command. Move the Interceptor to High at 15° W, 15° N. Mark the Listener and Remora, then cloak the Freighter. Both examples save all of its hull.

| Recorded run | Quiet | Armed |
| --- | ---: | ---: |
| Quiet crossings | 3 | 0 |
| Exposure on arrival | 34% | 85% |
| Seconds available | 23 | 17 |
| Time to stop the Listener | 16.7s | 14.3s |
| Time remaining | 6.3s | 2.7s |
| Credits left | 11 | 33 |

The quiet fleet keeps one yard and takes no refit. The film shows the armed run with a second yard, a decoy, three direct flights and hull plate. The plate has 10 points left after the interception. The camera and original stereo score follow the actual simulation. The player has separate optional sound effects.

## Build

From this directory, use Node 24 to regenerate the served page and the embedded edition under `dist/`. To run the smaller page from a checkout, start the local server and open [the campaign](http://127.0.0.1:8000/Orbit-Umbra-Passage.html).

```sh
node src/build.cjs
node src/routes.cjs test
node src/strategy-test.cjs
node src/orders-test.cjs
node src/tactics-test.cjs
python3 -m http.server 8000 --bind 127.0.0.1
```

The Outrider is a sealed, 5,374-triangle drone with animated radiators and a tracking lens. [Its generator](src/outrider.py) uses Python, NumPy and Pillow. Its model is already included alongside the eight returning models. The score script uses NumPy and SciPy.

## Verification and media

The control harness runs the bundled player with native GLES and Canvas, a simulated DOM and pointer and keyboard events. The desktop test flies one quiet crossing and two direct crossings, tries both refits, then changes back to plate. The portrait test flies three quiet crossings and checks that the player cannot buy an unaffordable upgrade. Both include replay, return and restart. Browser and physical-device performance still need testing.

The tactical suite found a winning placement for each of 3,600 combinations across 100 seeded sectors, 36 equipment and timing configurations, and up to three placements per case. It checked 139,867 beam paths over 3,904 simulations. Those tests know the real contacts. Their results measure solvability, not expected player win rates. The campaign itself selects from four sectors.

These optional commands require Linux with Mesa EGL and GLES 3, a C++17 compiler, FFmpeg with libx264 and the Node packages below.

```sh
npm install --no-save @napi-rs/canvas@0.1.100 sharp@0.35.6
g++ -std=c++17 -O3 -fPIC -shared src/egl.cpp -o src/egl.node -l:libEGL.so.1 -l:libGLESv2.so.2
node src/verify.cjs
QUIET=1 W=390 H=844 node src/verify.cjs
node src/routes.cjs
bash src/render.sh
```

The master runs at 1440 × 810 and 24 fps. The smaller repository film runs at 1280 × 720. Fonts and licenses are in `src/`. All changes live in the review archive.


## Claude's reachability pass (19 Dec 2026)

From Claude's playtest, where hand-played map runs kept losing to exposure before the convoy fight:

- Exposure now rises 0.5 points a second (0.95 with the second yard), down from 0.66 (1.18). The map starts with 60 credits, up from 54.
- Losing the map no longer ends the run. **Fly the convoy** takes the fleet to refit and the interception with the shortest timer (17 s), so every run reaches the fight.
- The live summary now says "1 haven", not "1 havens".

`strategy-test.cjs` is updated for the new numbers. Route sweep: 368 of 384 permutations now finish the map without decoys (was 321). Note: in `tactics-test.cjs` the Hull plate refit changes no outcome, because a loss comes from the Listener's timer, not the Freighter's hull.
