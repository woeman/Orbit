# Six prompts for ChatGPT, in order

Updated 25 Dec 2026. Paste them one at a time and wait for each result. The order is by how much each one changes the game. Prompts 1, 3 and 4 are paintings; 2, 5 and 6 are 3D models and need ChatGPT with access to the `woeman/Orbit` repo.

If it cannot push to GitHub, download the files and drop them in the project chat. I will put them in the right place, shrink them if needed and wire them in.

**What each file replaces**

| Prompt | You get | In the game now |
|---|---|---|
| 1 | Title painting | The old one, with the smudge retouched by me |
| 2 | 4 hunter ships | They borrow other hunters' hulls |
| 3 | The Entity | Cut from an older painting |
| 4 | 4 story paintings | Older paintings, cropped to fit |
| 5 | 12 refit parts | Plain cylinders and hoops drawn in code |
| 6 | 7 star ships | They share the standard class hulls |

---

## Prompt 1: the title painting

> Repaint the title picture for Orbit, a mobile cosmic-horror strategy game.
>
> **Reference:** `prototypes/auto-chess/art/ui/title-bg.jpg` in the repo `woeman/Orbit`, and `docs/art/STYLE_GUIDE.md`. Keep that scene: a vast bone and sinew being spread across whole galaxies, with a galaxy held in its eye.
>
> **Make it grander.** Low in the frame, Enceladus is a small, bright, cracked white moon with plumes of ice rising from its south pole, and Saturn's rings cut behind it. Two or three tiny teal and cream ships hang near the moon, lit by one hard, warm sun from the upper right. The being is so large that you notice the ships first, then realise the "clouds" are ribs.
>
> **Style:** a faded 1970s–80s science-fiction paperback cover in gouache and airbrush, with visible brushwork and slightly worn colour. Palette: oxidised teal `#2f7274`, burnt ochre `#cf743a`, dusty magenta `#94436e`, amber `#e5aa56`, cream `#eadec6`, near-black background.
>
> **Leave the band from 30% to 48% down the picture darker and quieter**, using dust and shadow. The game's name goes there. Do not paint a box or a panel. The bottom 40% sits behind buttons, so keep the moon and the ships between 48% and 62% down. Keep important shapes 6% in from every edge.
>
> **Do not include** text, logos, people, windows or cockpits on ships, neon, pure white, or anything from an existing film or game.
>
> **File:** portrait, 1080 × 2340 pixels, JPG, under 350 KB, named `title-bg.jpg`. If you cannot make that exact shape, paint the tallest portrait you can and extend the top and bottom. Do not stretch it.

---

## Prompt 2: four hunter ships

> Do **Job 2 only** from `docs/art/briefs/auto-chess-hulls.md` in the repo `woeman/Orbit`: the four hunter hulls Rasp, Cantor, Brood and Hollow. Read the style, palette, budget and mounting-point table in that file and follow them exactly.
>
> First show me one sheet with all four, side on and from above, plus solid black silhouettes 60 pixels long. **Wait for my yes before you build the models.** Your fleet sheets in batch 04 are the standard to match.
>
> The hunter's ships are grown as much as built: near-black shell `#1f1a22`, bone, and crimson light `#d45252` in the seams only. No windows, no cockpits, no text, no cubes.
>
> **Files:** `rasp-hunter.glb`, `cantor-hunter.glb`, `brood-hunter.glb`, `hollow-hunter.glb`. The bow points to +Z and the top to +Y. One material and one 1024 × 1024 texture each, with the glow in an emissive map. Under 3,000 triangles each, Hollow under 5,000. Under 600 KB each. Commit them as ordinary files, not Git LFS, to `prototypes/auto-chess/art/hulls/` on a new branch `chatgpt/auto-chess-refits` made from `main`. Do not change code or merge.

---

## Prompt 3: the Entity, for the sky

> Paint the Entity from Orbit so that the game can place it in the night sky behind a moon.
>
> **Reference:** `prototypes/auto-chess/art/ui/title-bg.jpg` and `prototypes/art/entity.jpg` in `woeman/Orbit`. It must be recognisably the same being.
>
> **The picture:** the head and shoulders of something the size of a galaxy cluster, facing us, seen through dust. Bone arches, sinew, and one great eye socket with a small spiral galaxy inside it. It is calm. It has not noticed us yet, or it has and is in no hurry. Only its edges catch light, in dusty violet and cold teal. Most of it is a darker shape against dark. The outline must read as a face when the picture is 200 pixels wide.
>
> **The background must be pure black `#000000`**, with no stars, no frame and no vignette. Fade the body to pure black before it reaches any edge, because the game adds the picture's light on top of its own stars and any grey would show as a square.
>
> Faded 1970s–80s paperback style, with brushwork. No text, no neon.
>
> **Files:** square, 1536 × 1536 pixels.
> 1. `entity-sky.png`, with the eye closed or empty and dark.
> 2. `entity-sky-open.png`, the identical painting with the eye open and a dim amber light in it. Nothing else may move, because the game fades from one to the other.

---

## Prompt 4: four story paintings

> Paint four scenes for Orbit in the same faded 1970s–80s paperback style as its title picture (`prototypes/auto-chess/art/ui/title-bg.jpg` in `woeman/Orbit`, and `docs/art/STYLE_GUIDE.md`). Make them one at a time, as a set by one artist.
>
> 1. `story-control-room.jpg`: an empty underground control room on Earth. Tape drums, a wall of small lamps, one chair pushed back, and dust on everything. Machines have run it alone for years. No person, no body, no readable text on any screen.
> 2. `story-gate.jpg`: the hunter arrives. A ring of torn violet light opens above the cracked ice of Enceladus. Black, bone-hulled ships come through it, with crimson light in their seams. Three small teal and cream ships wait below.
> 3. `story-hush.jpg`: the ending where Earth stays hidden. The hunter's wrecks drift past Saturn's rings, one small amber lamp still burns on the ice, and there is a great, plain, quiet dark.
> 4. `story-eye.jpg`: the ending where Earth is found. A tiny blue Earth in the lower third, and above it, filling the sky, the Entity's eye has just opened.
>
> **Each one:** landscape, 1536 × 1024 pixels, JPG, under 300 KB. Phones show the middle 80% of the width, so keep the subject there. Keep the bottom quarter dark and simple, because words sit below it. No text, people, windows on ships, neon, pure white or cubes.

---

## Prompt 5: twelve refit parts

> Do **Job 1 only** from `docs/art/briefs/auto-chess-hulls.md` in the repo `woeman/Orbit`: the twelve refit parts that bolt onto ships. Follow the table in that file for each part's name, shape, origin and size, and its rules for style and palette.
>
> First show me one sheet with all twelve parts fitted to the armada Cruiser, plus black silhouettes 60 pixels long. **Wait for my yes before you build the models.** These must not look alike when tiny: mast and relay; flak, plate and aegis; baffle and drive.
>
> **Files:** twelve GLBs, under 500 triangles each, all sharing one material and one 512 × 512 texture with an emissive map. Commit them as ordinary files, not Git LFS, to `prototypes/auto-chess/art/refits/` on the branch `chatgpt/auto-chess-refits`. Do not change code or merge.

---

## Prompt 6: seven star ships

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
