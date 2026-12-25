# The hunter's fleet, rebuilt as iron machines

25 Dec 2026, branch `claude/hunter-ships`. Follows Will's ruling that the hunter is separate from the hive: nothing on its ships looks alive.

| File in `prototypes/auto-chess/art/hulls/` | Worn by | Shape |
|---|---|---|
| `corvette-hunter.glb` | Seeker, Splinter | crossbow bolt with square fletching |
| `destroyer-hunter.glb` | Needle, Lamp, Veiled, Listener | headsman's axe with two outrigger engines |
| `cruiser-hunter.glb` | Spear, Warden | cathedral laid along its keel, crossing arms, one tall spire |
| `battleship-hunter.glb` | Bulwark | fortress with a forked ram and twin keeps |
| `titan-hunter.glb` | Grave Bell and the Titan bosses | cathedral split round one huge iron bell, open mouth lit |
| `rasp-hunter.glb` | Rasp | saw blade raked down at the colony |
| `cantor-hunter.glb` | Cantor, Voice | fanned ranks of organ pipes |
| `brood-hunter.glb` | Brood | cradle with two Splinters clamped in it |
| `hollow-hunter.glb` | Hollow | empty girder frame, stars show through |

`HUNTER_MODELS` in `src/data.js` says which pattern wears which model. A pattern that is not listed wears its class hull, so a new ship needs only a GLB, a thumbnail and one line there (plus `SPECIALS` in `build.mjs` and `WAIST` in `src/render.js`).

The twelve refit parts are now models too, in `art/refits/refits.glb`. Both fleets share them; hunter ships tint them to cold steel with crimson lamps.

## Rebuilding

```
pip install bpy
cd prototypes/auto-chess
python3 art/hulls/src/build_hunter.py [name ...]   # about 2 minutes for all nine
python3 art/hulls/src/build_refits.py
node tools/ship-sheet.mjs thumbs                   # card pictures
node tools/ship-sheet.mjs sheet out.jpg            # contact sheet with 60 px silhouettes
node build.mjs
```

Each ship is one mesh, one material and one draw call (it was two), with 318 to 2,314 triangles. Points named `jet_<n>_<radius in thousandths>` mark every engine that burns.

`art/hulls/src/build_hulls.py` still holds the older hunter shapes. Do not run it for the hunter side; it would overwrite these.
