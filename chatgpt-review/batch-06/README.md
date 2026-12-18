# ORBIT / 06 · Cast Off

The entire armada runs on AI. The Interceptor chases a Tick above Enceladus. Below it, a Remora attaches to the orange cargo pod. Can you get the convoy out before the Listener finds you?

[Main film](Orbit-Cast-Off.mp4) · [Keep cargo](Orbit-Keep-Cargo.mp4) · [Both endings in one image](Orbit-Outcomes.jpg)

![Four frames from the convoy encounter](Orbit-Convoy.jpg)

## Try the decision

The 62-second film introduces the Freighter at 0:00, the Tanker at 0:06, a single drone at 0:12, its formation at 0:16 and the Remora at 0:22. Skip to **0:28** for the eight-unit encounter. The second film picks up at 0:41 and follows the other decision.

The **Drive** edition of `Orbit-Cast-Off.html` contains every model. Download it and open it in a recent browser with WebGL 2 and gzip DecompressionStream support. The viewer is silent. Both films have original stereo audio.

1. Select **Encounter**. The convoy moves in real time. Use **Pause** or the space bar to stop and inspect it. Press **Play** if reduced motion is enabled. Time pauses automatically just before 17 seconds for the cargo decision.
2. Choose **Jettison pod** or **Keep cargo**. The camera follows the order. Use **Revisit decision** to try the other one.
3. Drag to rotate, pinch or scroll to zoom. **Side** separates the four levels. **Top** reveals how the swarm closes around the target. **Reset** restores the tracking camera.
4. Use the model menu to inspect the nine loops. Select a pose or scrub the timeline to examine a joint, then press **Play**.

<details>
<summary>What changes after the order</summary>

Jettisoning the centre pod gives the 48 drones room to surround it. Two pods escape with the convoy. Keeping all three leaves the Freighter in the line of fire. Watch the red transmission travel up to the Listener.

These are two authored sequences on the same four square levels. They test whether a player can see why a choice mattered. The campaign, economy and automatic targeting rules are unchanged.

</details>

## New hardware and contact

![Freighter, Tanker, Neural Swarm and Remora](Orbit-Cast-Off.jpg)

| Asset | Triangles | Best detail |
| --- | ---: | --- |
| [TH-3 Freighter](models/Freighter.glb) | 32,614 | The centre pod lifts with its orange stripe and latches. |
| [TH-2 Tanker](models/Tanker.glb) | 57,636 | A two-stage transfer boom swings out between the tanks. |
| [NS-1 close-up](models/Drone.glb) | 18,352 | Inspect one drone as it signals. |
| [NS-1 Neural Swarm](models/Neural-Swarm.glb) | 29,232 | Forty-eight lighter bodies split and close into a ring. |
| [Remora](models/Remora.glb) | 77,352 | Plates flex over the feeding surface as the parasite grips. |

The Interceptor has a continuous ceramic spine and an offset optical sensor. The Freighter carries an externally mounted camera on a plated hull. Keep both silhouettes free of glazing, cabin lights and crew spaces.

The [models directory](models/) also includes the Interceptor, Relay, Tick and Listener from batch 05. All nine GLBs embed their textures and a six-second loop. The separate drone close-up and the swarm represent one unit type. The close-ups prioritise detail. Check draw costs on target hardware before using multiple formations.

## Run from source

From this folder, serve the repository edition with `python3 -m http.server 8000 --bind 127.0.0.1` and open [the encounter](http://127.0.0.1:8000/Orbit-Cast-Off.html). This copy loads the neighbouring models and sky over HTTP. Alternatively, run `node src/build.cjs` with Node 24 to rebuild both editions and open the offline file in `dist/`. The source archive includes all runtime assets. Videos and audio are supplied separately.

To regenerate the five new models with Blender 4.3, run the following before rebuilding. This overwrites their GLBs. The four returning ships and creatures have their generators in batch 05.

```sh
for model in freighter tanker swarm remora; do
  blender --background --threads 2 --python "src/$model.py"
done
node src/build.cjs
```

Film export and verification use Linux, Mesa EGL and GLES 3, a C++17 compiler, FFmpeg with libx264, Python 3 with NumPy and SciPy and the two Node packages below. The render script creates the local graphics module and generates the score when `proof/score.wav` is absent. Run from this folder after the HTML build.

```sh
npm install --no-save @napi-rs/canvas@0.1.100 sharp@0.35.6
node src/check-models.cjs
bash src/render.sh
bash src/hold.sh
node src/stills.cjs
node src/verify.cjs
```

The model audit checks decoded textures, geometry, motion and loop continuity. The offline check runs the embedded payload against a native graphics context with simulated controls. It covers ten scenes, 27 poses, both orders, all four camera buttons, orbit, zoom, scrub and playback. Browser and physical-device performance remain untested.

The smaller GitHub film and the Drive master share the same cut. Drive carries the WAV and GitHub carries the lossless FLAC. Font licences are included in the source.
