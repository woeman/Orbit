# ORBIT 09 · Umbra Circuit

**Keep the Freighter alive. Silence the Listener before it transmits in 20 seconds.** Ice blocks a beam, so the shortest firing line sometimes runs around the moon.

[Watch the 36-second encounter](Orbit-Umbra-Circuit.mp4) · [Follow the Interceptor](Orbit-Pursuit.jpg) · [See the phone layout](Orbit-Orbital-Mobile.jpg)

![Four nested orbital shells with Enceladus between the two fleets](Orbit-Orbital-Grid.jpg)

## Fly the formation

Download the self-contained Drive copy of **Orbit-Umbra-Circuit.html** and open it locally in a current desktop browser with WebGL 2 and gzip DecompressionStream. To launch a ship from the galaxy and return there after winning, use the [linked build](../batch-08/README.md#play-both-in-one-file).

1. Select a ship. Pick **Skim**, **Low**, **High** or **Far**, then a **+** on the friendly hemisphere. **Isolate** shows one shell. **Near side** and **Far side** rotate the camera. They do not change orbit height.
2. Spend two scans on orange signals. Three bars indicate the Listener. The two-bar echo could be the Remora or a false return. Scanning a real contact marks it for the escorts.
3. Cloak one ship for six seconds or until it fires. Before the clock runs you can move the cloak. Once active it is spent.
4. **Resume** runs the simulation. Weapons track automatically. Pause at any time. Rerouting a ship in flight gives it a waypoint. Its earlier moves stay intact. Use **Follow** to track a selected ship. Speed cycles through 1×, 2× and ½×.
5. **Replay** watches the recorded encounter. **Retry** restores the opening formation. **New sector** changes enemy positions. In the linked game a win offers a return to the galaxy.

Drag to orbit. Pinch or scroll to zoom. Tab and Enter select actions. Space pauses or resumes when no control has keyboard focus. Keys 1–5 select ships. Up and down change orbit height. Left and right rotate. C cloaks, M toggles audio and H opens help. Escape closes help or resets the view.

## Try sector 009

Keep the Interceptor on **High** and move it one longitude east to 15° W, 15° N. The destination is the plus to its right, in front of the moon. Scan the three-bar echo and the lower of the two two-bar contacts. Cloak the Freighter. Resume.

The Remora falls at 7.5 seconds. At 8.9 seconds the ice shields the uncloaked Freighter from a pulse. The Swarm finishes the Listener at 17.3 seconds with 93% cargo hull left. Skipping the opening move still works but costs the Interceptor. Leaving the fleet unattended lets the Listener transmit.

## Why the far side matters

Each concentric field has 12 longitude sectors and four latitude bands. Half of the 192 positions accept friendly orders. Ships steer continuously between the positions. The renderer uses depth testing for Enceladus and the hulls. The simulation checks each beam against the solid moon with a small margin for rough ice. No crewed sections have been added to the eight autonomous models from the preceding study.

| Orders over sectors 009–108 | Wins out of 100 |
| --- | ---: |
| No orders | 14 |
| Mark the Listener | 47 |
| Mark the Remora and Listener | 78 |
| Mark both and cloak the Freighter | 82 |
| Add the forward Interceptor move | 84 |

In the 16 sectors where that last line failed, moving the Interceptor instead to 165° W at the Listener’s latitude and orbit height won all 16. The test knows which signals are real. These runs measure how much the orders change the outcome. They cannot predict how often a player reads the signals correctly.

## Build and verify

From this directory, use Node 24 to generate the smaller repository page and the completely embedded copy in `dist/`. To run the smaller page locally, serve the directory over HTTP and open [the field](http://127.0.0.1:8000/Orbit-Umbra-Circuit.html).

```sh
node src/build.cjs
node src/combat-test.cjs 120 100
node src/orders-test.cjs
python3 -m http.server 8000 --bind 127.0.0.1
```

The main suite checks 1,020 fights including 120 randomized formations, 41,344 beam paths and a further 16 flanking runs. The orders suite verifies the first unplayed step, two scans, cloak, course changes, time freeze and replay across 56 encounters.

Optional native verification and film rendering require Linux with Mesa EGL and GLES 3, a C++17 compiler, Python with NumPy and SciPy, FFmpeg with libx264 and the two Node packages below.

```sh
npm install --no-save @napi-rs/canvas@0.1.100 sharp@0.35.6
g++ -std=c++17 -O3 -fPIC -shared src/egl.cpp -o src/egl.node -l:libEGL.so.1 -l:libGLESv2.so.2
node src/verify.cjs
LINKED=1 node src/verify.cjs
W=390 H=844 node src/verify.cjs
bash src/render.sh
```

The harness uses the bundled player with native graphics and simulated browser events. It does not measure browser performance on a physical device. The film follows the winning sector 009 run with camera close-ups, a half-speed final approach, an original score and a glimpse of sector 010. The player has optional synthesized sound. The Drive video is the higher-bitrate copy.

