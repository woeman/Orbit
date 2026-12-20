# Orbit — Polar Silence

Playable orbital combat interaction proof and a review-only Unity patch, based on main `e2beb6b213d4200c44c7f9f3b0b8c2f39292d0ec` and the recommendation merged in PR #11. Main is unchanged.

## Play

Open `index.html` through a web server, or build and open the standalone `Orbit-Polar-Silence.html` directly. The standalone embeds the existing GLB fleet, fonts, renderer and simulation and needs no network requests. `mobile.html` frames the real playable page at 390×844, 360×740 or landscape for review.

From the repository root, run `python3 -m http.server 8000`, then open `http://localhost:8000/prototypes/polar-combat/`.

The encounter starts paused. Select a hull, choose Sub/Ecliptic/High/Far, and tap a visible station. North and South are unique crown cells. Drag to orbit, pinch or scroll to zoom. Resume runs continuous combat; pause freezes its 20 Hz clock while inspection and queued orders remain available. Space pauses on desktop; 1–4 select decks. Reset restarts the same seed. Formation offers three different deployments.

Stop all three scouts before one escapes or the 90-second interception window expires. Tape hulls can hold or take polar routes. The optical interceptor can hunt contacts or last-known echoes and needs an unobstructed relay link for thrust.

## What is real

- 8 longitudes × 5 latitudes + 2 crowns = 42 stations per deck, 168 total.
- Sub 16, Ecliptic 24, High 34, Far 48, moon radius 10, line-of-sight radius 10.5.
- Continuous 3D movement, range and gravity. The lattice is staging, not movement steps.
- Seeded combat, health, firing, destruction, escape, win/loss, restart and replayable commands.
- Moon occlusion blocks sensors, weapons and optical command links.
- Enemy rendering consumes only public contacts or last-known echoes. Camera rotation never grants sensor knowledge.
- Polar routes include an actual crown waypoint and reach Far. The browser heads toward a known contact or echo bearing; the Unity review route ends at the opposite longitude.
- Three formations change actual engagement outcomes, rather than swapping captions.
- Existing unmanned fleet assets, with sensor lenses, radiators, tanks and sealed hulls.

## Review scope and parity

This browser encounter demonstrates controls and geometry. It uses IEEE double arithmetic, three scouts and compact seeded arrivals. The Unity simulation retains its existing 32.32 fixed-point arithmetic and two-scout scenario. Both preserve the existing ship specifications, 20 Hz tick, 90-second cap, spherical occlusion and hit model. There is no new blind-spot damage bonus. They are not bit-for-bit ports of the same encounter.

The Unity patch extends `BattleTypes.cs`, validation and safe route planning, adds `StagingGrid`, and exposes four decks/crowns/placement through the existing presenter and IMGUI HUD. It is supplied for code review. This checkout contains no Unity Editor version, package manifest or scene, so a native Unity import/player build remains to be performed in the complete project. Pure C# simulation checks run separately.

## Build and checks

```sh
node prototypes/polar-combat/build.cjs
node prototypes/polar-combat/tests/sim.test.cjs
dotnet run -c Release --project Tools/Orbit.SimCheck -- --seeds 60
```

Build reads the existing binary fleet assets and fonts under `chatgpt-review/batch-10/`. If your checkout has Git LFS pointers instead of binary assets, materialise them first. No packages or project settings are changed by the patch.

`tools/render-film.cjs` captures the same simulation and battlefield renderer through native EGL. Its Canvas HUD mirrors the playable DOM. It is a renderer/simulation capture, not a browser screen recording. It uses only public commands and read-model state, with no injected combat outcomes. The script requires FFmpeg, Mesa EGL/GLES, a C++ compiler and `@napi-rs/canvas`.

## Provenance

- https://github.com/woeman/Orbit/pull/11
- https://github.com/woeman/Orbit/blob/e2beb6b213d4200c44c7f9f3b0b8c2f39292d0ec/docs/design/battle-grid-choice.md
- https://github.com/woeman/Orbit/blob/e2beb6b213d4200c44c7f9f3b0b8c2f39292d0ec/Assets/_Orbit/Scripts/Sim/Battle/BattleTypes.cs
- Existing artwork: `chatgpt-review/batch-10/models/` and `src/dawn.jpg`; existing bundled font licences in that source directory.
