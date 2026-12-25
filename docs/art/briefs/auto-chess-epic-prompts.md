# Three prompts for ChatGPT, in order

Updated 25 Dec 2026. The title, the Entity and the story scenes are now painted (branch `claude/epic-paintings`), so only the 3D models are left. Paste these one at a time. They need ChatGPT with access to the `woeman/Orbit` repo. If it cannot push to GitHub, drop the files in the project chat.

**The hunter is not part of the hive (Will, 25 Dec 2026).** Its ships are cold, built machines. No bone, horns, ribs, sinew, eyes, tentacles or skin. Those belong to the Entity and its parasites.

| Prompt | You get | In the game now |
|---|---|---|
| 1 | 9 hunter ships | Five hulls with bone and horns from before the ruling, shared between all hunters |
| 2 | 12 refit parts | Plain cylinders and hoops drawn in code |
| 3 | 7 star ships | They share the standard class hulls |

---

## Prompt 1: the hunter's fleet, as built machines

> Remodel the hunter's fleet for Orbit, in the repo `woeman/Orbit`. **This replaces the look in Job 2 of `docs/art/briefs/auto-chess-hulls.md`; use that file only for the mounting-point table, class lengths and technical rules.**
>
> The hunter is a cold war machine. It is **not** the cosmic hive, so nothing on it may look alive: **no bone, horns, ribs, sinew, eyes, tentacles or skin.** Think riveted black iron built by something patient: cathedral, bell, foundry and battleship. Straight edges, heavy plate, bolts and spires. Near-black steel `#1f1a22`, dull gunmetal edges, and thin crimson light `#d45252` in the seams only. No windows, cockpits, crew, text or cubes. The picture to match is `prototypes/auto-chess/art/ui/scenes/gate.jpg` on the branch `claude/epic-paintings`.
>
> **Five standard hulls**, replacing the ones there now, with the same file names, sizes and mounting points: `corvette-hunter.glb`, `destroyer-hunter.glb`, `cruiser-hunter.glb`, `battleship-hunter.glb`, `titan-hunter.glb`. The titan is the Grave Bell, a cathedral built round one enormous iron bell.
>
> **Four special hulls:**
> - `rasp-hunter.glb` (Destroyer, 1.3): dives on the colony. A long file or saw blade, everything raked down and forward.
> - `cantor-hunter.glb` (Cruiser, 1.4): makes its neighbours fire faster. Steel organ pipes round the hull.
> - `brood-hunter.glb` (Cruiser, 1.4): splits in two when killed. Two small ships clearly clamped inside an open frame.
> - `hollow-hunter.glb` (Battleship, 1.75): a cloaked heavy. An empty iron framework, so you see stars through the middle.
>
> First show me one sheet of all nine, side on and from above, plus solid black silhouettes 60 pixels long. **Wait for my yes before you build the models.**
>
> **Files:** bow to +Z, top to +Y. One material and one 1024 × 1024 texture each, with the glow in an emissive map. Under 3,000 triangles each, battleship and Hollow under 5,000, titan under 6,000. Under 600 KB each. Commit them as ordinary files, not Git LFS, to `prototypes/auto-chess/art/hulls/` on a new branch `chatgpt/auto-chess-refits` made from `main`. Do not change code or merge.

---

## Prompt 2: twelve refit parts

> Do **Job 1 only** from `docs/art/briefs/auto-chess-hulls.md` in the repo `woeman/Orbit`: the twelve refit parts that bolt onto ships. Follow the table in that file for each part's name, shape, origin and size, and its rules for style and palette.
>
> First show me one sheet with all twelve parts fitted to the armada Cruiser, plus black silhouettes 60 pixels long. **Wait for my yes before you build the models.** These must not look alike when tiny: mast and relay; flak, plate and aegis; baffle and drive.
>
> **Files:** twelve GLBs, under 500 triangles each, all sharing one material and one 512 × 512 texture with an emissive map. Commit them as ordinary files, not Git LFS, to `prototypes/auto-chess/art/refits/` on the branch `chatgpt/auto-chess-refits`. Do not change code or merge.

---

## Prompt 3: seven star ships

> Design seven one-of-a-kind armada ships for Orbit. They are the ships players hope to pull, and today they share the standard hulls. Match the hulls in `prototypes/auto-chess/art/hulls/` and your own batch 04 fleet sheets in `woeman/Orbit`: oxidised teal, cream and ochre, welded, worn and industrial.
>
> The fleet is run entirely by machines and named by accountants. **No windows, cockpits or crew**, no text, no real brands, no cubes.
>
> | File | Ship | Class, length | What it does | Idea |
> |---|---|---|---|---|
> | `sovereign-armada.glb` | Sovereign Debt | Titan, 2.4 | shields the whole fleet | a crowned flagship with a wide armoured collar |
> | `consol-armada.glb` | Consolidated Statement | Titan, 2.4 | each shot hits every enemy it can see | a pipe organ of long barrels in a fan |
> | `notice-armada.glb` | Final Notice | Titan, 2.4 | leaps onto its target and pins it | a hammerhead with huge folded thrusters |
> | `bond-armada.glb` | Long Bond | Battleship, 1.75 | shoots through the moon | almost all gun, with a small hull clamped on behind |
> | `hush-armada.glb` | Hush Fund | Cruiser, 1.4 | never loses its cloak | matt black and dark violet, ragged fins, no visible engine |
> | `lien-armada.glb` | Lien Holder | Destroyer, 1.3 | grabs a ship and holds it | a tug with one enormous three-hooked claw |
> | `tally-armada.glb` | Tally Nine | Corvette, 0.9 | every ninth hit fires a free shot | nine small lamps on a wheel round a slim hull |
>
> First show me one sheet with all seven, side on and from above, plus black silhouettes 60 pixels long. **Wait for my yes before you build the models.**
>
> **Files:** GLB, bow to +Z, top to +Y, origin at the centre of the hull. One material and one 1024 × 1024 texture each, with an emissive map. Titans under 6,000 triangles, Long Bond under 5,000, the rest under 3,000. Under 600 KB each. Add the empty mounting objects from the table in `docs/art/briefs/auto-chess-hulls.md` for each ship's class. Commit them as ordinary files, not Git LFS, to `prototypes/auto-chess/art/hulls/` on the branch `chatgpt/auto-chess-refits`. Do not change code or merge.
