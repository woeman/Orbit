# The hunter, bred by tournament (25 Dec 2026)

Branch `claude/hunter-tournament`, built on `claude/swarm-test`. Nothing here is live.

## What a player notices

- **Ranged cells.** Leave a ship in one cell for two fights and the hunter may have its range. The cell turns red. Fire there cannot be dodged and hits 40% harder. Moving one cell spoils it.
- **Listeners.** A new plan. One ship sits on the side the fleet leaves empty, never moves, and adds Exposure until it is destroyed. This answers a fleet parked over the colony.
- **A grudge.** If one ship does 35% or more of the damage over two fights, the hunter's guns look for it first, and the Hunter tab says so.
- **Four ways of hunting.** Tide (many and fast), Hunger (after the colony), Patience (unseen), Weight (slow and heavy). It picks one each round from how the player fights and what has hurt them.
- **It remembers between runs.** Notes stay on the phone: habits, the ship that hurt it most, and lines already used. Settings can switch this off or wipe it. The daily challenge and shared runs ignore it.
- **It tells the truth.** Lines name only ships it met in the last fight, and never promise hulls that are not in the wave.

## What stays fair

The wave is fixed before the player acts. Knowing more never makes a wave bigger. Limits by level are in `HUNTER` in `src/data.js`: ranged cells 1, 2, 3 and Listener Exposure 4, 7, 10 for Calm, Standard, Relentless.

## The tournaments

1. 1,054 strategies, 31,104 runs, against eight kinds of player that were bred back against the hunter. It hurt players 68% more than the starting hunter (0.67 against 0.40) by sending almost nothing but Seekers and Rasps. Dull, so rejected. It led to limits on copies of one hull, Rasps costing 3 points instead of 2, and no plan twice running (except Massed).
2. 1,029 strategies, 30,976 runs, with four characters bred side by side. The strongest beat everybody, so `tools/even-minds.mjs` gives stronger ones smaller waves until all four are about equally dangerous.

## Does learning matter?

640 runs each on Standard against the bred players, same wave sizes (`tools/adapt.mjs`):

| Hunter | Players survive |
|---|---|
| Whole mind | 63% |
| Does not learn habits | 75% |
| No ranged cells or grudges | 66% |
| Only one of its four ways | 65% |

Learning habits is what makes it stronger. The last two differences are within the noise: switching between the four ways adds variety, not measurable strength.

## Balance (scripted players, 200 runs each)

| | Before (swarm-test) | Now |
|---|---|---|
| Standard, careful | 77% | 76% |
| Standard, casual | 8% | 6% |
| Calm, casual | 72% | 87% |
| Relentless, careful | 31% | 41% |

"Before" is `c81a3df`, the first combined version.

Waves are now 3, 5, 8, 12, 15, 19, 23, 26 points (were 3, 5, 8, 11, 14, 17, 22, 28), and Relentless is 1.07 times that (was 1.1). Standard careful wins by round: 99, 100, 100, 90, 95, 83, 78, 65%. Before: 100, 99, 100, 99, 98, 92, 85, 52%.

## Will's calls

Does remembering across runs suit the story? Are Listeners right as a wave plan? New hunter lines are in `src/hunter-voice.js`.

## Files

`src/hunter.js`, `src/hunter-voice.js`, `src/hunter-minds.json` (bred, do not edit by hand), `src/dossier.js`, `test-hunter.mjs`, and in `tools/`: `tournament`, `even-minds`, `adapt`, `styles`, `players`.
