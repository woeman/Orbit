# ORBIT 12 · Kestrel

[Recovery bay](Orbit-Kestrel-Bay.jpg) · [Titan](Orbit-Titan.jpg) · [Phone refit](Orbit-Kestrel-Mobile.jpg) · [Dione on a phone](Orbit-Dione-Mobile.jpg) · [Animated escort](models/Kestrel.glb)

![Kestrel in the recovery bay with folding radiators and a sealed sensor nose](Orbit-Kestrel-Bay.jpg)

## Play the first run

Choose **Convoy run** at the top left of the galaxy. The shortcut gives you three havens, 30 credits and a 20-second first signal window. **Quick duel** is still a separate practice fight. To play the whole campaign, select a star and launch an ark instead. The three havens you settle supply the encounter seeds in reverse order.

1. Try **Wide relay** and deploy. Select the Interceptor. On High orbit, tap the + just ahead of it towards the centre. Drag to rotate or use Far side if the moon hides a signal.
2. Scan the three-bar orange echo. This marks the Listener. Select the Freighter, cloak it and engage. Pause whenever you want to issue more orders.
3. Destroy the Listener before it transmits and keep the Freighter alive. Accept the win to recover Kestrel. In the bay you can turn the model, inspect the rival and reassign your escort.
4. Try Guard at Titan, then repair the Freighter and try Strike at Dione. The final log records your assignment, time and remaining hull at each moon.

| Leg | What changes |
| --- | --- |
| Enceladus | Choose one permanent refit or keep the credits. The full campaign carries over the shipyard, veil, credits and exposure from the opening. |
| Titan | The orange cloud deck hides ships on the far side. Kestrel joins the convoy. The signal arrives one second sooner. |
| Dione | The fractured blue surface marks the last fight. Reassign Kestrel before deployment. You have two fewer seconds than at Enceladus. |

The rival gets one more purchasing credit per completed leg, up to 13 credits including scan bonuses. It changes its mix of hunters between fights. If you deployed the Interceptor beyond 120° west last time, the next rival stations a Tick on the outer flank. Its warning appears in the bay. It cannot inspect your current deployment.

## What carries over

**Guard** attaches Kestrel to the Freighter and adds 40 points of shield, stacking with the 30 from Hull plate. **Strike** attaches Kestrel to the Interceptor and increases its damage against marked targets by 25% before rounding. It follows the same lock and firing line. Both assignments are free and can be changed at the next dock. Kestrel shares its leader's fate for the encounter.

The Freighter carries hull damage between fights. Each crossing starts with fresh shields and restored support ships. The Tanker can only repair damage taken during the current battle. A dock repair costs 10 credits and restores up to 25 hull. Salvage pays 5 for clearing each of the first two legs and another 5 per destroyed hunter. Replaying or retrying never pays twice. Refit choices are provisional until you accept a win.

**Map** at the dock leaves a checkpoint. **Resume** returns to the same opponent, credits and equipment. One automatic checkpoint is also stored locally when the browser allows it. It restores the start of a leg. It excludes unfinished tactical orders and the galaxy opening. Starting a new convoy replaces it. Finishing clears it. There is no account or cloud sync. Practice leaves the checkpoint untouched.

## Build

Use Node.js 22 or later. No npm dependencies are needed for the player. The repository HTML loads the adjacent models and images over HTTP. The build script also creates a self-contained file.

```sh
node src/build.cjs
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local game](http://127.0.0.1:8000/Orbit-Kestrel.html) or download the standalone edition and open it in a current browser with WebGL 2 and gzip DecompressionStream support. The standalone edition is `dist/Orbit-Kestrel.html`. The Drive preview cannot run the game.

## Reproduce the checks

```sh
node src/convoy-test.cjs
node src/rival-test.cjs
node src/strategy-test.cjs
node src/balance.cjs
node src/orders-test.cjs
node src/tactics-test.cjs 20
```

The convoy test runs each script against the same 120 opening seeds with Wide relay, then Strike and a repair whenever affordable and needed. Each script gets one attempt at each leg. Later columns count complete runs surviving that far.

| Orders | Enceladus | Titan | Dione |
| --- | ---: | ---: | ---: |
| Initial deployment without scans or cloak | 50 | 9 | 2 |
| Forward Interceptor, mark Listener, cloak cargo | 69 | 65 | 57 |
| Same orders, match the Listener's latitude and altitude on the far flank | 83 | 76 | 68 |

The sweep checked 712 encounters, 30,219 lines of fire and 712 checkpoint restorations. There were 159 counter-flank deployments. These are scripted comparisons. The large gap between an untouched formation and an active one makes first-time discovery of marking and cloaking a priority for human playtests.

In a separate first-seed comparison with the same forward orders, Guard at both docks finished in 45.9 seconds with 95% hull. Strike at both docks finished in 38.7 seconds with 68% hull. Each time includes the first encounter. The film demonstrates a mixed run and saves its repair for Dione.

```sh
npm install --no-save @napi-rs/canvas@0.1.100 sharp@0.35.6
UI_ONLY=1 node src/verify.cjs
UI_ONLY=1 QUIET=1 W=390 H=844 node src/verify.cjs
```

The bundled input tests use a simulated DOM, local storage, clock and pointer events with GPU drawing stubbed. Both armed runs (864 × 486 and 1366 × 768) finished at 77% hull. Both quiet runs (390 × 844 and 320 × 568) finished at 100%. We checked the new ship, bay and moon shaders separately in the native macOS OpenGL harness. Headless Chrome aborted at launch. Browser performance and physical phones remain unverified.

## Art and film

The new autonomous craft has 9,824 triangles. It uses an articulated six-second wing cycle, enclosed optics, folding copper radiator panels and twin thrusters. Rebuild it with `python3 art/kestrel.py` and NumPy. The animated GLB is prebuilt. The two new procedural surfaces are generated in `src/graphics.js` and shared with the software preview renderer. The moons are stylised for legibility.

The 43-second preview opens on the first win, follows both subsequent encounters through the game's command dispatcher and ends on the run log. The software render uses different lighting, camera cuts and a dedicated synthesised score. The stills use the native OpenGL harness. To recreate the preview, install the Node packages above, NumPy and Blender 5.3. Set BLENDER to the executable outside the default macOS location. Start with an empty frames folder and a new output path.

```sh
W=1152 H=648 FPS=24 node src/preview.cjs jpg
python3 movie/make.py frames 24 Orbit-Kestrel.mp4 10.52 38
```

For a native still on macOS, run `(cd native && bash make.sh)`, then `PROOF=1 W=1440 H=810 node src/film.cjs 3.8`. The native modules are optional for the browser edition.
