# The war for Saturn: campaign notes

One moon, Iapetus, is playable from its first wave to its ending. The other moons are on the war map with their rules written, and are marked as still being built. The single run is unchanged: 75 seeded runs gave the same fights before and after.

**Switch:** `SHIPPED` in `src/campaign/ui.js`. False takes the war off the title screen.

## How it plays

- A moon is six rounds across a map of sites. You choose the next site after each fight. A site shows its prize, its wave size and the side the wave comes from.
- Soot and snow: over the black half every ship dodges 15% more; over the white half every ship fires 15% faster. Same for both sides. The colony gets neither.
- The Lamplighter leads the last wave. Every 7 seconds its lamp is lit for 3, and your ships over the black half lose all dodge. At half hull the lamp goes out and the whole moon counts as black.
- A rest site repairs every ship and gives the colony 150 hull, but adds 3 points to the last wave.
- A damaged ship that is destroyed again is gone for the war.
- Stop the last wave and keep half the colony's hull: held. One of the two: scarred. Neither, or no hull left: fallen, and 30 Exposure. Exposure 100 ends the war.
- Three ships sail on with their refits and stripes. The rest stand guard. Half the Exposure fades.
- At a fork, the moon you do not choose is given up, and what that costs lasts too.

## Where it lives

| File in `src/campaign/` | What it holds |
| --- | --- |
| `moons.js`, `iapetus.js` | The nine moons, and Iapetus's sites and wave sizes |
| `rules.js`, `bosses.js` | What a moon does in a fight. `sim.js` calls in |
| `run.js`, `war.js` | The route, prizes, endings, and what carries on |
| `text.js` | Every line of story |
| `ui.js`, `view.js`, `campaign.css` | The maps, the panels and the moon's look |

Saves use two keys of their own, `orbit-ac-camp` and `orbit-ac-war`. The paintings are made by `tools/gen_war_map.py` and `tools/gen_iapetus.py`, with no paid tools.

## AI players

`node tools/campaign.mjs 80`, routes picked at random, 80 wars a row:

| Level | Player | Held | Scarred | Fell | Earth found |
| --- | --- | --- | --- | --- | --- |
| Calm | careful | 99% | 1% | 0% | 0% |
| Calm | casual | 78% | 18% | 4% | 0% |
| Standard | careful | 88% | 8% | 4% | 1% |
| Standard | casual | 48% | 28% | 16% | 9% |
| Relentless | careful | 63% | 18% | 15% | 5% |
| Relentless | casual | 21% | 22% | 21% | 36% |

The Ridge Gap is the hardest site before the last wave (48% stopped on Standard, over all four player styles). The careful and casual players always repair, so they never lose a ship for good; the random player loses 1.7 a moon.

## Not checked

A real phone, the boss theme by ear, and a person playing it. The AI players choose routes at random, so they do not show which route is best.

## Adding a moon

Give it a `play` entry in `moons.js` (copy the shape of `iapetus.js`), its rule in `rules.js`, a boss in `bosses.js`, its words in `text.js`, a stage painting, and textures in `view.js`. `test-campaign.mjs` checks the roads, prizes and words.
