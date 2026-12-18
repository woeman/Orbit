# ORBIT / 05 · First exchange at Enceladus

[Watch the 40-second film](Orbit-First-Contact.mp4) · [Download the interactive viewer](Orbit-First-Contact.html) · [Inspect the models](models/)

![The four models rendered from their animation clips](Orbit-First-Contact.jpg)

## Follow the signal

AI controls the entire armada. The Interceptor has a continuous ceramic shell and an offset optical sensor. It banks and fires its engines. At 6 seconds the Relay lifts its dish to acquire a target. At 12 seconds the Tick uncovers a row of eyes, scans, then draws its legs under the shell. At 18 seconds the Listener opens a folded membrane around a dark throat. The cold lights spread along the ribs as it transmits.

[The board sequence](Orbit-Board-05.jpg) starts at 24 seconds. The Relay links to the Interceptor, the Interceptor climbs from Ecliptic to High, and the Tick escapes to Far. A pulse from the Listener gives away the encounter. This is a staged visibility and motion test on four square grids. It leaves the campaign and combat rules untouched.

## Inspect a pose

Save the HTML file, then open it in a recent browser with WebGL 2 and gzip DecompressionStream support. Everything it needs is embedded. The interactive viewer is silent. The film carries the original stereo score, [A Second Signal](A-Second-Signal.wav).

- Select a model or **Board**. Keys 1 to 5 and the arrow keys also switch views.
- Drag to turn the camera. Pinch or scroll to zoom. Use **Side** to separate the four heights, **Top** to compare horizontal positions, and **Reset** to restore the orbit.
- Pause with **Space** or **Pause**. Scrub the timeline to inspect a pose. Select **Play** to resume.

## The four models

Each GLB contains its textures and one six-second loop. The glTF files use Y up. The two ships and Tick face +Z, and the Listener opens towards +Z. The local dimensions are presentation units. The viewer scales the pieces independently for the board.

| Model | Triangles | Motion | Best inspection time |
| --- | ---: | --- | ---: |
| [Interceptor](models/Interceptor.glb) | 29,060 | Optical sensor, tracking mirror and twin engine plumes | 3.85 s |
| [Relay](models/Relay.glb) | 47,350 | Independent elevation and azimuth drives | 4.2 s |
| [Tick](models/Tick.glb) | 76,592 | Shell, legs, bristles and pulsing eyes | 3.3 s |
| [Listener](models/Listener.glb) | 66,900 | Morphing membrane, trailing filaments and transmission lights | 3.89 s |

The Interceptor uses alpha blending for its exhaust. The Listener uses cutouts and shading to suggest a thin membrane. Keep morph targets and emissive materials enabled when importing it. These are close-up assets. The Tick in particular needs a lighter mesh and fewer draw calls before a swarm test.

## Rebuild

The source ZIP includes the inputs, models and generators. Build it to create the previews under `dist/`. The film command creates the original audio at `proof/score.wav`.

Start in the directory containing this file. The four Blender generators are independent and overwrite their own GLBs. Skip them to use the supplied models.

```sh
for model in interceptor relay tick listener; do
  blender --background --threads 2 --python "src/$model.py"
done
node src/build.cjs
```

The build uses Node 24 standard modules. It writes the self-contained viewer to `dist/`. The following optional commands use a Linux host with Mesa EGL and GLES 3, a C++17 compiler, FFmpeg with libx264, Python with NumPy and SciPy, and the two Node packages below. The film script builds a local graphics module and regenerates audio if `proof/score.wav` is absent.

```sh
npm install --no-save @napi-rs/canvas@0.1.100 sharp@0.35.6
bash src/render.sh
node src/verify.cjs
W=1440 H=810 node src/film.cjs 1.03 10.62 15.06 21.70 28.81
node src/stills.cjs
cp proof/frame-28.81.jpg dist/Orbit-Board-05.jpg
```

The code-level check uses the embedded payload, a local EGL renderer and stand-ins for the controls. It covers five scenes, sixteen timeline positions, camera changes, dragging, zoom, playback and scrubbing. Browser and physical device performance still need checking. The film was rendered from the same scenes at 1440 × 810, 24 fps. The repository holds a smaller encode of that film. The full-resolution master is in the Drive preview folder.

