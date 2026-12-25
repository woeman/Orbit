# Auto-chess art pass (claude/epic-art)

25 Dec 2026. Built on the version that went live as c25ab6f. Not merged, not live. Nothing here changes the rules: only what the game looks like.

## The look in one line

A faded 1970s paperback cover, lit by one hard, warm sun, with something very large standing behind the stars.

## What changed

| Area | Now |
|---|---|
| Sky | A painted Milky Way with dust lanes, 4,200 stars gathered along it, and far galaxies cropped from ChatGPT's own Missing Stars painting |
| Moon | New ice: craters, cracked plates and tiger stripes with real relief. The sunlit edge is warm, the night side is cold, and Saturn's light fills the shadow |
| South pole | Thirteen geyser fans, matching the real tiger-stripe plumes |
| Saturn | Finer rings, the shadow of the rings on the planet, a haze at the edge |
| Ships | Brighter sun and rim light, engine fire, shadows cast on the ice |
| Hunter | Arrives through a gate that tears open in the sky: violet for a wave, red and much larger for a boss |
| Deaths | A battleship or titan goes up as a nova, sends a ring across the ice and leaves a burn |
| The Entity | Faint in the sky once Exposure passes 60. In the final fight it stands behind the moon and blots out the stars |
| Title, story, endings | Title painting without the dark box, drifting motes, and paintings on the opening and ending screens |

## Calls that need Will

- **The Entity in the sky.** It is a canon question whether the player should ever see it from Enceladus. To switch it off, keep `lookAt` at 0 and the Exposure term at 0 in `Epic.update` (`src/epic.js`).
- The hunter arriving through a gate, instead of flying in.
- Existing ChatGPT paintings are used as banners on the opening and ending screens.

## Speed

Same round 6 fight, software rendering, 390 x 844 at 2x. Frame times here are far slower than on a phone, so read only the ratio.

| | Before | Now | Now, glow off |
|---|---|---|---|
| Frame | 191 ms | 222 ms | 201 ms |
| Draw calls | 173 | 169 | 156 |

About 16% more work per frame with glow on. The game lowers sharpness first and then turns glow off if a phone falls behind. The Low setting never uses glow. **It has not been run on a real phone.** The page grew from 9.2 MB to 11.0 MB.

## Rebuilding

- `python3 prototypes/auto-chess/tools/gen_epic_textures.py [sky|moon|saturn|plates|title]` makes the pictures in `art/env/` and `art/ui/title-epic.jpg`.
- `node build.mjs` in `prototypes/auto-chess/` makes the page.
- Next art from ChatGPT: `docs/art/briefs/auto-chess-epic-prompts.md`.
