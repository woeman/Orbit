# ORBIT 07 · Enceladus Feint

**Keep the Freighter alive. Silence the Listener before it transmits.** The armada runs entirely on machine intelligence.

[Watch the 40-second demonstration](Orbit-Enceladus-Feint.mp4) · [Compare the hex field](Orbit-Hex.jpg) · [See the phone layout](Orbit-Mobile.jpg)

![The four-level field with one ship selected and distant sonar contacts](Orbit-Grid.jpg)

## Give your first order

Download the self-contained Drive version of `Orbit-Enceladus-Feint.html` and open it in a current desktop browser with WebGL 2 and gzip DecompressionStream support. Sound is optional. The repository edition has the same name and loads models from adjacent folders over HTTP.

The simulation opens paused. You have 18 seconds of flight time before the Listener transmits. The time control works throughout the encounter. Issue orders while time runs or pause to think. Your escorts aim and fire on their own.

- Select a ship in the manifest. Choose an altitude, then a **+** on the friendly half. **Isolate** hides the other levels. Your first placement is immediate. Orders issued in flight become waypoints.
- Tap an orange echo to spend a scan. You have two. Three bars identify the Listener. Two bars might be a Remora or a false return. A marked target takes extra damage. Marking the Listener also helps your Interceptor ignore the Tick decoy.
- Cloak one ship. It stays hidden for six seconds or until it fires. You can move the cloak to another ship before the clock runs. Once active it is a single-use resource.
- **Resume** runs the clock. **Pause** freezes flight. The speed button cycles through 1×, 2× and ½×. Drag to orbit, pinch or scroll to zoom, and use **Follow** to track your selection.
- **Replay** watches the same flight. **Retry** restores the same sector. **New sector** changes the contacts and flight paths.

Use **Grid** or **Hex** while planning the opening. Both fields have four altitudes. The grid has 24 positions per level. The hex field has 29 with a neutral centre line and tapered flanks. Switching maps returns the scans and maps your formation to the nearest free positions.

## One route through sector 007

Select the Interceptor, switch to Far and move to the forward column on your side, second row from the back. Cloak the Freighter. Scan the three-bar signal at Far and the two-bar contact near the Freighter's altitude. Resume. In the square layout the Listener falls at 16.0 seconds and the Freighter keeps its full hull. Leaving the initial formation idle and spending neither scan lets the Listener transmit.

A Relay near the Interceptor or Swarm improves weapon output. The Tanker repairs damaged neighbours. The Remora seeks the Freighter, the Tick draws off the escort and the Listener emits a damaging pulse. Sonar and placement both change the simulated result. Sector 007 is intentionally forgiving once the signals are understood.

## Keyboard

Use Tab and Enter to select a control, ship, echo or destination. Keys 1–5 select a ship. Up and down change altitude. Left and right rotate. C toggles the cloak before it is spent. Space toggles time when no control has keyboard focus. M toggles sound, H opens help and Escape closes help or resets the camera.

## Build and check

Run from the directory containing this file. With the supplied assets, `node src/build.cjs` on Node 24 rebuilds the served HTML and the standalone copy under `dist/`. Alternatively, run `python3 -m http.server 8000 --bind 127.0.0.1` and open [the local board](http://127.0.0.1:8000/Orbit-Enceladus-Feint.html).

The source archive includes eight animated GLBs, the sky, the portrait atlas and fonts. The production models are shared with batches 05 and 06. The revised Interceptor and Freighter generators are included here. The following optional checks use the native Linux renderer with Mesa EGL and GLES 3, a C++17 compiler, Python with NumPy and SciPy, FFmpeg with libx264 and the two listed Node packages.

```sh
node src/build.cjs
node src/combat-test.cjs 100 50
node src/orders-test.cjs
npm install --no-save @napi-rs/canvas@0.1.100 sharp@0.35.6
g++ -std=c++17 -O3 -fPIC -shared src/egl.cpp -o src/egl.node -l:libEGL.so.1 -l:libGLESv2.so.2
node src/verify.cjs
W=390 H=844 node src/verify.cjs
bash src/render.sh
```

The fixed-step simulation records positions ten times per second. A new order takes effect at the first unplayed step. The tests compare earlier states, check that positions freeze during pause, and reproduce the same order history on both boards. The control checks use a native graphics context with simulated pointer and keyboard input. Browser and physical-device performance remain unverified.

The film uses the same simulation, a directed camera, a pointer guide and an original stereo score. It shows a grid encounter followed by a hex formation. The player generates its own sound cues. Drive carries the higher-bitrate video. This is an isolated encounter study on the review branch. The campaign is unchanged.
