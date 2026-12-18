# ORBIT · The first crossing

[View the twelve screens together](interface-atlas.jpg) · [Inspect the interactive study](enceladus.html) · [Browse the paintings](../concepts/)

The Custodian has one cycle to choose where to build, then one encounter to find out what the decision cost. Start with the Saturn yard. Try the survey kit on a second run and watch what changes at the gate and in the fleet.

## Open the study

Check out this branch or download it with both `docs/art/mockups` and `docs/art/concepts` intact. Open `docs/art/mockups/enceladus.html` in a browser. No build, server or network access is needed. GitHub's file view displays the source. Use the top-right index to load an example, or append a fragment like `#stage` to the local URL. Choosing an example replaces the current run. The strategic tabs preserve it.

The screens are alternative states. For example, the overloaded gate uses the survey opening, while the northern flank uses a hot Saturn yard and no ping.

![Twelve screens showing the two-cycle interface](interface-atlas.jpg)

## Screen index

| Screen and URL fragment | Decision or behaviour |
|---|---|
| [01 · Saturn yard](01-sol.png) `#sol` | Spend ₵150 and 20 M locally or commit ₵120 and 30 M to a survey kit. A hot start brings TH-4 into battle. The Lisbon array can photograph the burn. |
| [02 · Earth](02-earth.png) `#earth` | Compare income, upkeep and remaining spending power. Bold funding costs two points of Veil. |
| [03 · Gate](03-gate.png) `#gate` | The kit and escort together weigh 45 M. Show the 5 M excess in words and a marked segment. Leave OL-1 at Saturn to clear it. |
| [04 · Frontier](04-frontier.png) `#frontier` | The first 14 M of ore stays on the far side. Ballast Survey adds 10 M to subsequent gate capacity. |
| [05 · Listen](05-listen.png) `#listen` | One uncertain region contains two scouts. A cloud shows possible positions. |
| [06 · Ping](06-ping.png) `#ping` | A single active ping resolves one Tick. Carry that fix into deployment. |
| [07 · Deployment](07-stage.png) `#stage` | Select a hull, drag the projection to rotate, assign a route and check the optical link. The solid amber line is clear. |
| [08 · Slice](08-slice.png) `#slice` | Choose a deck, then a station. A striped cell indicates another altitude. OUT faces away from Saturn and SAT faces Saturn. Undo restores the previous order, station or relay. |
| [09 · Obstruction](09-obstructed.png) `#obstructed` | Coral dashes and an explicit warning show that the moon blocks the relay. A disconnected interceptor drifts on its last heading. |
| [10 · Replay](10-replay.png) `#replay` | Engage locks orders. Pause, scrub, change speed or skip to results. A precise enemy marker requires sensor contact. |
| [11 · Debrief](11-report.png) `#report` | Keep escapes, ship losses, damage, salvage and research separate. Restage reuses the same encounter. Accept applies the outcome once. |
| [12 · Next directive](12-next.png) `#next` | Distinguish a dated memory from a current report. Compare the requirements for the next expedition with available capacity. The study stops before cycle three. |

## Three comparisons to reproduce

1. **Build or cross.** With quiet funding, open Sol and finish the cycle with a hot yard. That leaves ₵388, 40 M at Saturn, a human sighting and five available ships. Restart with a survey kit and no escort. That leaves ₵424, 30 M at Saturn, 14 M on the Frontier, no sightings and four available ships.
2. **Clear or blocked.** Load North flank. In Slice, keep OL-1 at High and the equator. Move it from 90° to SAT (180°). Return to Orbit to see the broken link. Undo restores it.
3. **North or south.** Load North flank, engage and open Debrief. On seed 19 both Ticks are intercepted in 19.6 s and salvage is 4 M. Restage and change only OL-1 to Flank S. One escapes at 25.05 s and salvage falls to 2 M. The example demonstrates a consequence on one seed.

## Paintings and separate interface layers

| Artwork | Suggested use |
|---|---|
| [The Blind Arc](../concepts/the-blind-arc.png) | Composition and depth reference. It already contains painted orbital marks. Use Ice Shadow beneath live instruments. |
| [The Passenger](../concepts/the-passenger.png) | Encounter illustration for the debrief. The scout's contact with the antenna is narrative art, never evidence of a transmission. |
| [The Return Signal](../concepts/the-return-signal.png) | Vault and reconstruction art for memories and next orders. The projection represents the Custodian's interpretation. |
| [Ring Foundry](../concepts/ring-foundry.png) · [Transit Collar](../concepts/transit-collar.png) | Local construction and shared gate capacity. |
| [Silent Harbour](../concepts/silent-harbour.png) · [Lisbon Window](../concepts/lisbon-window.png) | Frontier survey and civilian observation. |
| [Ice Shadow](../concepts/ice-shadow.png) | Clean tactical background. Keep ship symbols, echoes, routes, labels and selection rings on independent layers. |

The three originals are preserved byte for byte. All eight paintings are supplied at their native reference sizes, below the style guide's 1920 px long-edge production target. The screen exports are 1170 × 2532 PNGs rendered at 3× from a 390 × 844 layout. Use the HTML and source art for implementation. The PNGs are visual checks.

## Implementation notes

- Keep capital and Veil global. Show both local stocks in the header. Opening another theatre costs no time. Move the budget strip out of the way once formation begins.
- Use the amber action at the bottom for the next commitment. Pair colour with text, shapes or line style. The marks and headings are live SVG and HTML. Primary buttons are 51 layout pixels tall at the reference size. The dense slice is a precision control and still needs physical thumb testing.
- Use the tokens at the top of the study. Barlow Condensed Bold sets titles, DM Mono sets telemetry and system sans sets longer copy. Both embedded typefaces carry their OFL notices. Paper #F1E5CA, amber #EEB366, teal #95D0C3, coral #FA9579 and violet #C9AFD9 sit over #111514.
- The tactical view is a schematic projection. Range compresses near the rim, ship marks separate to avoid overlap and the moon is a fixed painting. Use world geometry for movement, occlusion and picking in the production renderer. The position grid remains authoritative here.
- Read economic, deduction, staging and replay data through the public views. Human Veil is visible. Keep the hive's awareness hidden, including in result copy and tooltips.
- Test a short screen, long labels and a sustained tap during playback. Keep the transport buttons mounted while updating the playhead so taps survive animation frames.

## Sources and scope

The study follows [the revised lore in PR #3](https://github.com/woeman/Orbit/pull/3), [Gemini's original paintings](https://github.com/woeman/Orbit/tree/8db24b09c4f90450a36971e7703762eb38fb209d/docs/assets) and [Claude's two-cycle build](https://github.com/woeman/Orbit/blob/5ac7c00ee1741689894f47e440aa77aabe187550/docs/design/two-cycle-prototype.md). Its HTML embeds a frozen copy of [the simulation](https://github.com/woeman/Orbit/blob/5ac7c00ee1741689894f47e440aa77aabe187550/prototypes/claude-two-cycle/sim.js) for offline review. Treat changes to the mechanics branch as the source of new rules. The examples, camera and interface styling are design proposals. This folder has no runtime dependency from the game.
