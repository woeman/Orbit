# ChatGPT brief: auto-chess refit parts and hunter hulls

Updated 25 Dec 2026. The ten class hulls (five armada, five hunter) are already modelled and in the game. What is still placeholder is every refit part, plus four hunter ships that borrow another ship's hull. Paste the block below into ChatGPT as it is.

---

## Paste this into ChatGPT

> **Orbit: 12 refit parts, 4 hunter hulls and one title painting for the auto-chess game.**
>
> Orbit is a mobile 3D cosmic-horror strategy game. Ships fight in orbit round Enceladus, with Saturn behind. On a phone a ship is only 40 to 120 pixels long, so **the silhouette is everything**. Refit parts bolt onto a ship's hull, and a player should be able to tell which part is fitted from its outline. Right now they are plain cylinders and hoops drawn in code. Please replace them.
>
> **First look at** `docs/art/STYLE_GUIDE.md`, `docs/art/concepts/auto-chess-hulls-sheet.png` and the existing hulls in `prototypes/auto-chess/art/hulls/` in the repo `woeman/Orbit`. Your parts must look like they were made in the same yard as those hulls.
>
> **Style.** A faded 1970s–80s science-fiction paperback cover. Used, welded, industrial hardware: rivets, panel seams, worn paint. The armada is run entirely by machines: **no windows, cockpits, bridges or anything that suggests people on board.** No cubes, voxels or blocky shapes. No real brands, logos, flags or text. No glossy white sci-fi, no neon, and nothing from an existing film, show or game.
>
> **Palette.** Armada: oxidised teal `#2f7274` (light `#63b4ae`), cream `#eadec6`, burnt ochre `#cf743a`, charcoal `#2a2430`. Hunter: near-black `#1f1a22`, bone, crimson `#d45252` glow in seams.
>
> ### Job 1: twelve refit parts
>
> One GLB each, used on every hull and on both sides. **+Z is the bow, +Y is the top, +X is starboard.** Put the origin where the part touches the hull, or at the ring's centre for parts that wrap round it. Build to the size given in the table and I will scale it to each hull. Paint the parts in cream and charcoal with small ochre marks, so they stand out against teal hulls and still suit the dark hunter ones.
>
> | File | Part and what it does | Shape that must read | Origin | Size |
> |---|---|---|---|---|
> | `coil.glb` | Coil battery, more damage | squat turret, two short thick barrels wrapped in coils | turret base, on top of the hull | 0.30 long |
> | `spine.glb` | Lance spine, longer range | one very long thin gun along the ship | the muzzle tip, with the gun running back along −Z | 1.0 long |
> | `flak.glb` | Flak lattice, kills small ships | ring of eight stubby barrels facing forward | ring centre | ring radius 1.0 |
> | `grapnel.glb` | Grapnel, holds its target in place | cable drum with a three-hooked claw reaching forward | top of the drum, slung under the hull | 0.35 long |
> | `veil.glb` | Cloak veil, hides the ship | one ragged bat-like fin with a faint violet sheen, starboard side; I mirror it | root of the strut | 0.45 long |
> | `baffle.glb` | Cold baffles, hides the engine | open finned sleeve round the engine, like a flower closing | sleeve centre | sleeve radius 1.0 |
> | `mast.glb` | Sensor mast, sees cloaked ships | tall thin mast with one tilted dish | mast foot | 0.35 tall |
> | `relay.glb` | Command relay, allies fire faster | mast with three stacked discs, smaller towards the top | mast foot | 0.40 tall |
> | `plate.glb` | Armour plating, more hull | overlapping bolted slabs round the waist, clearly thicker than the hull | ring centre | inner radius 1.0 |
> | `aegis.glb` | Aegis coil, absorbs the first damage | two thin hoops clear of the hull, four amber emitters between them | ring centre | hoop radius 1.0 |
> | `mend.glb` | Mender drone, repairs in flight | one small round tender with folded arms; the game shows three | drone centre | 0.09 across |
> | `drive.glb` | Drive bloom, faster | one flared engine pod on a pylon, starboard side; I mirror it | pod centre, nozzle towards −Z | 0.25 long |
>
> Pairs that must not be confused at thumbnail size: mast and relay; flak, plate and aegis; baffle and drive. **Budget:** under 500 triangles each, and one shared 512 × 512 texture atlas and material for all twelve, with the glow in an emissive map.
>
> ### Job 2: four hunter ships that need their own hull
>
> Each one now looks the same as an ordinary hunter ship, although it behaves very differently. Keep the class size and general mass, but make each unmistakable in outline.
>
> | File | Ship | Class and length | What it does | Idea to work from |
> |---|---|---|---|---|
> | `rasp-hunter.glb` | Rasp | Destroyer, 1.3 | dives on the colony and tears at it | a long downward-raked jaw or file, everything pointing at the ground |
> | `cantor-hunter.glb` | Cantor | Cruiser, 1.4 | ships beside it fire faster | a choir of open bone pipes or throats round the body |
> | `brood-hunter.glb` | Brood | Cruiser, 1.4 | splits into two small ships when killed | swollen, with two smaller hulls visibly folded inside |
> | `hollow-hunter.glb` | Hollow | Battleship, 1.75 | a cloaked heavy ship | a ribcage with nothing in it, so you see stars through the middle |
>
> **Budget:** Rasp, Cantor and Brood under 3,000 triangles, Hollow under 5,000. One material and one texture up to 1024 × 1024 each, under 600 KB per GLB. Origin at the centre of the hull. Each needs these empty objects, named exactly as shown, at the position in the table for its class. Mirror `_R` points to −X and name them `_L`. Add `hp_muzzle` where its weapon fires from.
>
> | Hull | Length | Radius | `hp_coil` (dorsal turret) | `hp_spine` (bow gun tip) | `hp_flak` (waist ring centre) | `hp_veil_R` (flank vane) | `hp_mast` (sensor mast base) | `hp_plate` (armour sleeve centre) | `hp_drive_R` (extra engine) | `hp_engine` (main engine glow) |
> |---|---|---|---|---|---|---|---|---|---|---|
> | Corvette | 0.9 | 0.12 | (0, 0.15, 0.11) | (0, 0.07, 0.79) | (0, 0, 0.05) | (0.11, 0, −0.23) | (0, 0.23, −0.14) | (0, 0, 0.11) | (0.16, −0.02, −0.38) | (0, 0, −0.52) |
> | Destroyer | 1.3 | 0.15 | (0, 0.18, 0.16) | (0, 0.08, 1.14) | (0, 0, 0.07) | (0.14, 0, −0.33) | (0, 0.26, −0.20) | (0, 0, 0.16) | (0.19, −0.02, −0.55) | (0, 0, −0.75) |
> | Cruiser | 1.4 | 0.15 | (0, 0.18, 0.17) | (0, 0.08, 1.23) | (0, 0, 0.07) | (0.14, 0, −0.35) | (0, 0.26, −0.21) | (0, 0, 0.17) | (0.19, −0.02, −0.59) | (0, 0, −0.81) |
> | Battleship | 1.75 | 0.30 | (0, 0.33, 0.21) | (0, 0.17, 1.54) | (0, 0, 0.09) | (0.27, 0, −0.44) | (0, 0.41, −0.26) | (0, 0, 0.21) | (0.34, −0.02, −0.73) | (0, 0, −1.01) |
> | Titan | 2.4 | 0.34 | (0, 0.37, 0.29) | (0, 0.19, 2.11) | (0, 0, 0.12) | (0.31, 0, −0.60) | (0, 0.45, −0.36) | (0, 0, 0.29) | (0.38, −0.02, −1.01) | (0, 0, −1.39) |
>
> ### Job 3: a clean title painting
>
> `prototypes/auto-chess/art/ui/title-bg.jpg` has a soft dark box painted behind the word ORBIT, and it shows as a smudge. Please repaint the same scene (the Entity across the galaxies, Saturn and two ships low in the frame) **without the box and without any text**. Portrait, 1080 × 2340, JPG under 350 KB. Leave the middle third naturally darker and quieter, through dust and shadow, so cream lettering reads over it. The game slowly zooms the picture, so keep important shapes 6% in from every edge.
>
> ### Proof and where to save
>
> Make one sheet, `docs/art/concepts/auto-chess-refits-sheet.png` (at least 1920 px wide): every part fitted to the armada Cruiser, the four new hunter hulls side on and from above, and solid black silhouettes of all of them at 60 px.
>
> Commit to a new branch `chatgpt/auto-chess-refits` made from `main` in `woeman/Orbit`:
>
> - refit parts in `prototypes/auto-chess/art/refits/`
> - hunter hulls in `prototypes/auto-chess/art/hulls/`
> - the title painting in `prototypes/auto-chess/art/ui/title-bg.jpg`
>
> Commit these as ordinary files, not Git LFS. Do not change any code. Do not merge anything. If you cannot push, give Will the files and the path each one belongs in.

---

## Notes for Claude when the models arrive

- The placeholder parts are drawn in `attachRefit` in `prototypes/auto-chess/src/render.js`. Hull length is `LEN` and waist radius is `WAIST_R`; scale rings by the waist radius and `spine` by the hull length. Armour plating currently uses 1.12 of the waist radius and flak the waist radius plus 0.045.
- `coil`, `spine`, `flak`, `veil`, `mast`, `relay`, `plate`, `drive` and `baffle` mount on `hp_` empties (`relay` shares `hp_mast`, `baffle` uses `hp_engine`). `grapnel`, `aegis` and `mend` are placed from the hull centre.
- Hunter ships pick a hull by class. The four new ones need a lookup by pattern in `buildShip`, and entries in `HULLS`/`SIDES` in `build.mjs`.
- `dressShip` adds the rim light, hit flash, damage and cloak to any `MeshStandardMaterial`, so the parts get those for free.
- Check: no windows, still distinct at 60 px, within budget, and every `hp_` name present. `.gitattributes` already keeps `prototypes/` out of LFS.
