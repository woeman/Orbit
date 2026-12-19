# ORBIT 11 · Black Wake

[Crossfire](Orbit-Crossfire.jpg) · [Pincer on a phone layout](Orbit-Pincer-Mobile.jpg) · [Deployment](Orbit-Deployment.jpg)

![Crossfire before deployment](Orbit-Crossfire.jpg)

## Try a duel

On a fresh galaxy map, choose **Quick duel**. Look at what the rival bought and what it hunts. **New rival** cycles through new opponents. The first three demonstrate each threat.

| Rival | Hunts | A first move to try |
| --- | --- | --- |
| Crossfire | Two Ticks focus on your Interceptor | Check the far side before sending the Interceptor straight through their screen. |
| Riptide | Two Remoras drain your Freighter | Fit Hull plate and cloak the Freighter. |
| Pincer | A Tick and a Remora split the attack | Try Wide relay to keep the Interceptor linked as it moves out. |

Choose a refit and **Deploy fleet**. The clock starts paused. Pick a ship, an orbital height and an open +. Drag to look behind the moon. Spend one of your two sonar marks on the orange three-bar echo. That is the Listener. Choose a ship to cloak, then **Engage**. Silence the Listener before it transmits and keep the Freighter alive. Pause to give fresh orders.

**Retry** repeats the same opposing purchases and positions, even if you change your refit. A new duel gets its own 20 credits and 20-second signal window. **Galaxy** restores the campaign opening.

## Fly the campaign

Settle three systems. Every first launch is now affordable, even with the second yard. Read the wait and scan forecast before launching. Quiet routes take longer, but two quiet arrivals earn the veil. A second shipyard brings two Outriders. Saving 20 credits gives you a choice of hull protection or a longer relay link at refit.

Your last destination sets the sector. Heat sets the signal window at 23, 20 or 17 seconds. The rival starts with 11 credits and gets one extra credit for each detected flight, capped at 13. A direct flight that slips through unseen gives it nothing.

## How the opponent plays

The rival knows the sector, round and number of public alerts. Its decisions are deterministic for those inputs. It cannot read your purchases, deployment or sonar marks. The two sides have different objectives and shops. The convoy protects cargo and the rival protects a transmitter. This is a single-player encounter.

- The Listener is fixed. The rival scores all affordable pairs of Ticks (4 credits) and Remoras (5 credits), together with one compatible module or stock equipment.
- Deep pulse and Afterburn each cost 2. Barbs and Long shot each cost 3. Both the roster and the selected effect carry into combat.
- The rival places the Listener first, then bids for separate escort positions across four heights. A Tick can screen the Listener. Three false echoes mask the formation. Only the Listener emits the three-bar signal.
- A nearby Interceptor exposed to the Listener can draw return fire. The moon blocks shots for both sides.

## Reproduce the build

The standalone edition embeds nine GLBs, the images and fonts. Download it before opening in a current browser with WebGL 2 and gzip DecompressionStream support. Drive's preview cannot launch the game.

The HTML in this folder uses relative assets. From this directory, use Node.js 22 or later and Python 3.

```sh
node src/build.cjs
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local game](http://127.0.0.1:8000/Orbit-Black-Wake.html) or take `dist/Orbit-Black-Wake.html` anywhere. No package install is needed to build the player.

## Balance checks

The route comparison uses the same simulation for both economies. It sends each flight as soon as it is affordable across 24 destination orders, eight direct or quiet patterns and both yard choices. Decoys and voluntary waits are excluded. Starting credits rose from 54 to 64. One yard earns 1.2 per second, up from 1.0. Two yards still earn 2.4.

| Metric across 384 routes | Umbra Passage | Black Wake |
| --- | ---: | ---: |
| Mean time waiting to afford launches | 10.47 s | 3.10 s |
| Longest total wait | 35.00 s | 16.70 s |
| Safe arrivals | 350 | 362 |
| Safe arrivals with no funding gap | 0 | 103 |
| Safe arrivals able to buy a refit | 202 | 248 |

All 48 fully quiet routes arrived safely. Only 15 of 24 all-direct routes with a second yard did. Arrival is measured before the ensuing battle.

The rival sweep covers 40 rounds, four sectors and three alert levels. It produced 480 fleets with 443 distinct placements of the three ships. The mix was 205 Pincers, 148 Riptides and 127 Crossfires. All five module options appeared. Across 1,440 fights, the test checked 60,500 lines of fire.

| Scripted orders | Wins in 480 fights |
| --- | ---: |
| Deploy unchanged and engage | 184 |
| Advance the Interceptor, mark the Listener and cloak the Freighter | 358 |
| Match the Listener's latitude and height on the far flank, mark it and cloak the Freighter | 419 |

These are repeatable script comparisons. Human win rates remain unknown. The flank is still strong. In a playtest, watch whether players discover it and whether they change course against Crossfire.

```sh
node src/strategy-test.cjs
node src/balance.cjs
node src/rival-test.cjs
node src/orders-test.cjs
node src/tactics-test.cjs 20
```

The input replay drives the bundled player through its event handlers. The armed route finished in 12.8 of 17 seconds at 864 × 486. The quiet route finished in 18.5 of 23 seconds at 390 × 844. Both kept full cargo hull. These checks use a simulated DOM, canvas and a stub for GPU drawing. They do not measure device performance or certify mobile browser compatibility.

```sh
npm install --no-save @napi-rs/canvas@0.1.100 sharp@0.35.6
UI_ONLY=1 node src/verify.cjs
UI_ONLY=1 QUIET=1 W=390 H=844 node src/verify.cjs
```

## Reproduce the preview

The preview follows the same command dispatcher, combat simulation and animated model data. It adds camera cuts, a cursor and an original score. The software renderer simplifies the lighting and the surface of the moon. The browser player uses WebGL. The stills are software renders too.

With the two Node packages above, NumPy and Blender 5.3 installed, use a fresh output directory. Set the BLENDER environment variable to the Blender executable outside the default macOS location.

```sh
W=960 H=540 FPS=12 node src/preview.cjs jpg
python3 movie/make.py frames 12 Orbit-Black-Wake.mp4 17 33.4
```

For a static comparison, run `PROOF=1 W=540 H=1170 node src/preview.cjs 8`. The optional native graphics harness lives in `native/`. The browser build has no dependency on it.
