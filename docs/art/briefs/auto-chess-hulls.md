# ChatGPT brief: auto-chess hull models

For the second auto-chess test (branch `claude/auto-chess-v2`). Will asked for ships that are easy to tell apart at a glance, with some that look really cool and intimidating. The prototype uses placeholder shapes built in code; this brief asks for the real models to replace them. Paste the block below into ChatGPT as it is.

---

## Paste this into ChatGPT

> **Orbit: five hull classes for the auto-chess prototype, two versions each (ten low-poly 3D models).**
>
> Orbit is a mobile 3D cosmic-horror strategy game. Ships fight in orbit round Enceladus, with Saturn behind. On a phone each ship is only 40 to 120 pixels long on screen, so **the silhouette is everything**: a player must be able to tell all five classes apart from the outline alone, even when the ship is a dark shape against the moon.
>
> **Style.** A faded 1970s–80s science-fiction paperback cover. Used, welded, industrial hardware: rivets, panel seams, stencil numbers, worn paint. The armada is entirely run by machines: **no windows, cockpits, bridges, crew quarters or anything that suggests people on board.** No cubes, voxels or blocky shapes. No real brands, logos, flags or text. No glossy white sci-fi, and nothing that looks like a ship from an existing film, show or game.
>
> **Palette.** Armada: oxidised teal `#2f7274` (light `#63b4ae`), cream `#eadec6` trim and armour, burnt ochre `#cf743a` hazard bands and engine glow, charcoal `#2a2430` metal. Hunter: near-black charcoal `#1f1a22` and bone, crimson `#d45252` glow in seams and "eyes", sharp thorns and spines growing out of the hull (more and longer thorns the bigger the ship), as if something grew over a ship.
>
> **The five classes** (cheapest to most expensive; each must read as a different shape, not the same ship scaled up):
>
> 1. **Corvette.** A small dart. Slim needle body, three swept fins at the back like an arrow's fletching, one engine. Fast and fragile. Attack: twin cannons firing quick tracer rounds.
> 2. **Destroyer.** A tuning fork. Two long parallel prongs forward of a compact body, a tall dorsal fin. Attack: a pulse laser that fires bursts of short bolts from between the prongs.
> 3. **Cruiser.** A capsule wearing a ring. Rounded central hull with a large torus ring round its middle joined by four spokes, and two flat radiator wings at the back. Attack: missile salvos launched from the ring.
> 4. **Battleship.** A hammerhead. A wide crosswise head at the front, a heavy spine, three dorsal gun turrets in a row, side sponsons, three big engines. Attack: a broadside of four heavy shells at once.
> 5. **Titan.** A cathedral spire. Very long, tapering, layered like a lathe-turned spire, three rings along its length, a glowing core in the middle, a crown of spikes at the bow, four engines. It should feel huge, ancient and frightening. Attack: a spinal beam that charges in the core and fires from the bow.
>
> **Two versions of each:** an **armada** version (teal, cream, ochre) and a **hunter** version (charcoal, bone, crimson, with thorns). Same base silhouette so the class still reads, but the hunter version should feel hostile and alive.
>
> **Hardpoints.** The game bolts refit parts onto the hull at fixed points, so each model needs these empty objects (named exactly as below, no geometry), at the positions in the table. Units are model units, **+Z is the bow (forward), +Y is the top (dorsal), +X is the starboard side**, origin at the centre of the hull. Mirror any `_L` point to −X for its partner.
>
> | Hull | Length | Radius | `hp_coil` (dorsal turret) | `hp_spine` (bow gun tip) | `hp_flak` (waist ring centre) | `hp_veil_R` (flank vane) | `hp_mast` (sensor mast base) | `hp_plate` (armour sleeve centre) | `hp_drive_R` (extra engine) | `hp_engine` (main engine glow) |
> |---|---|---|---|---|---|---|---|---|---|---|
> | Corvette | 0.9 | 0.12 | (0, 0.15, 0.11) | (0, 0.07, 0.79) | (0, 0, 0.05) | (0.11, 0, −0.23) | (0, 0.23, −0.14) | (0, 0, 0.11) | (0.16, −0.02, −0.38) | (0, 0, −0.52) |
> | Destroyer | 1.3 | 0.15 | (0, 0.18, 0.16) | (0, 0.08, 1.14) | (0, 0, 0.07) | (0.14, 0, −0.33) | (0, 0.26, −0.20) | (0, 0, 0.16) | (0.19, −0.02, −0.55) | (0, 0, −0.75) |
> | Cruiser | 1.4 | 0.15 | (0, 0.18, 0.17) | (0, 0.08, 1.23) | (0, 0, 0.07) | (0.14, 0, −0.35) | (0, 0.26, −0.21) | (0, 0, 0.17) | (0.19, −0.02, −0.59) | (0, 0, −0.81) |
> | Battleship | 1.75 | 0.30 | (0, 0.33, 0.21) | (0, 0.17, 1.54) | (0, 0, 0.09) | (0.27, 0, −0.44) | (0, 0.41, −0.26) | (0, 0, 0.21) | (0.34, −0.02, −0.73) | (0, 0, −1.01) |
> | Titan | 2.4 | 0.34 | (0, 0.37, 0.29) | (0, 0.19, 2.11) | (0, 0, 0.12) | (0.31, 0, −0.60) | (0, 0.45, −0.36) | (0, 0, 0.29) | (0.38, −0.02, −1.01) | (0, 0, −1.39) |
>
> Also add `hp_muzzle` where the class's own attack comes out (corvette cannon tips, between the destroyer prongs, the cruiser ring, the battleship's front turret, the titan's bow), and `hp_drive_L`, `hp_veil_L` mirrored on −X. Keep the hull's length along Z close to the "Length" column so the parts land on the hull.
>
> **Budgets for phones.** One GLB per ship, no animation needed. Corvette under 1,500 triangles, Destroyer and Cruiser under 3,000, Battleship under 5,000, Titan under 8,000. One material per ship if you can (two at most), one texture up to 1024 × 1024 (512 for the Corvette), with emissive in the same texture for engine and crimson glow. Each GLB under 1.5 MB.
>
> **Also make** one reference sheet PNG (at least 1920 px wide) showing all ten ships side on and from above, in a row from Corvette to Titan, armada on top and hunter below, with their outlines filled solid black underneath to prove they read apart as silhouettes.
>
> **Where to save.** Commit to a new branch `chatgpt/auto-chess-hulls` made from `claude/auto-chess-v2` in the repo `woeman/Orbit`:
>
> - `prototypes/auto-chess/art/hulls/corvette-armada.glb`, `corvette-hunter.glb`, `destroyer-armada.glb`, `destroyer-hunter.glb`, `cruiser-armada.glb`, `cruiser-hunter.glb`, `battleship-armada.glb`, `battleship-hunter.glb`, `titan-armada.glb`, `titan-hunter.glb`
> - `docs/art/concepts/auto-chess-hulls-sheet.png`
> - Any Blender sources in `prototypes/auto-chess/art/hulls/src/` (optional).
>
> These folders are already excluded from Git LFS, so commit them as ordinary files. Do not change any code. Do not merge anything.

---

## Notes for Claude when the models arrive

- The placeholder geometry is `buildHull` in `prototypes/auto-chess/src/render.js`; the refit parts are `buildRefit`, which uses the same positions as the table above (from `LEN` and `RAD`). Swap in a GLB per hull and side, then parent each refit to its `hp_` empty instead of the hard-coded offsets.
- The game scales each model to `HULLS[hull].size × SHIP_SCALE` along its length, so exact size does not matter, only proportions.
- The single-file build inlines everything; GLBs would need to be base64-inlined by `build.mjs` or published alongside the page.
- Check: no windows or cockpits (the armada has no crew), silhouettes still distinct at 60 px, under budget.
