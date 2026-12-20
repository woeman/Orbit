# Battle grid: square or hex

Status: **decided 20 Dec 2026. Will picked the square cage with pole cells.** Pole cells and the Far deck are on branch `claude/pole-cells` (JS campaign and Unity sim).
Mockup: `prototypes/grid-compare/index.html` (open the file directly; no build). Hosted copy: https://claude.ai/artifact/HE1jApnTC2g9iUxWDCSYG8

## Recommendation

**Keep the square grid, in its orbital form: the latitude/longitude cage around the moon that the sim already uses, plus one cell over each pole.** Drop ChatGPT's flat boards (batch 07 "Grid" and "Hex") as the battle layout. Hex stays a fine look for UI chrome, not for the battle space.

## Why the question changed

ChatGPT's batch 07 offered a flat square board (24 positions a level) and a flat hex board (29) with four altitude levels. Orbit's fights don't happen on a flat board. They happen around Enceladus:

- The four lanes are the east swing, west swing, north-pole pass and south-pole pass (game-mechanics.md section 4). A flat board has no poles and no far side.
- The blind spot is "outward from the parasite, away from the moon" and the moon blocks line of sight (section 5). Both need a shell around a body.
- Flanks go "over the north pole" or "under the south pole" to the Far deck.

ChatGPT's own batch 09 (Umbra Circuit) already moved to an orbital cage around the moon. So the real choice is how to tile that shell: lat/long squares or geodesic hexes. The mockup draws both on the real deck radii (Sub 16, Ecliptic 24, High 34, Far 48).

## What the mockup measured (390 × 844 phone, portrait, view framed on the chosen deck)

| | Square (as built) | Square + pole cells | Hex (geodesic GP(2,0)) |
|---|---|---|---|
| Cells per deck | 40 | 42 | 42 (30 hex + 12 pentagons) |
| Tap size of cells facing you | smallest 39 px, median 76 px, 1 of 12 under 44 | same | smallest 34 px, median 65 px, 2 of 13 under 44 |
| Neighbour spacing spread | ×2.04 (polar row is narrow) | ×2.04 | ×1.14 (even) |
| East and west swing | 5 cells each, a straight row along the equator | same | 6 and 8 cells: not mirror images |
| North and south pole pass | 6 cells, straight column, but **crosses an open pole cap with no cell** | 7 cells, straight, crown cell at the pole | 7 to 8 cells, zigzag, off the lane line by up to a third of a cell |

## Mechanic by mechanic

- **Lanes.** Every Orbit lane runs along a line of latitude or longitude. Squares put each lane on one row or one column, so "guard the east swing" is a row of violet cells. Hexes zigzag, and the east and west swings cover different numbers of cells, which makes mirrored plays feel unfair.
- **Ambush and flanks.** The blind spot depends on direction outward from the moon, so it's about decks (radius), not tile shape. Both grids are fine here. The pole cell matters: today a pole flank passes through empty sky you can't stage in. A crown cell lets you park an ambush on the pole, the most natural vantage for a pole pass.
- **Deduction.** Echoes, pings (30 units) and error clouds are continuous, not per cell. The grid only shows where lanes and vantages are, and a row or column reads faster than a hex chain. MEM-2240 ("two Ticks came over the north pole") is literally a longitude column.
- **Movement and range.** Hex's big advantage on a board game is equal step distances. Orbit is real time with continuous Newtonian movement, and weapon range (20 to 24) is a sphere in space, not a count of cells. Cells are only staging points. So the hex advantage mostly disappears. The square weakness is the narrow polar row (×2 spacing), which the crown cell and snap-to-nearest tapping cover.
- **Touch targets.** Framed on one deck (the "Isolate" view), both pass at 44 px apart from the polar row. Neither works at whole-system zoom. Design rule either way: tap snaps to the nearest station with a hit area larger than the drawn cell, and choosing a deck zooms to it.
- **Unity cost.** Squares are already built: `Station(lon, lat, deck)` in `Assets/_Orbit/Scripts/Sim/Battle/BattleTypes.cs`, the JS campaign, the hive's lane routing, SimCheck tests and bot sweeps all use it. Work needed: add the Far deck to the C# `Deck` enum (JS has it, C# stops at High) and add the two pole cells. About a day. Hex means a new cell-id system, a neighbour table with 12 pentagon exceptions, redone hive routing and staging checks in both JS and C#, and every balance sweep re-run. Several days, plus risk to determinism.

## The choice for Will

1. **Square orbital grid with pole cells** (recommended): matches the lanes, cheapest, keeps all balance work.
2. **Hex orbital grid**: more even spacing and a distinctive look, but lanes zigzag and it costs days of rework.
3. **Flat board from batch 07** (either shape): breaks the pole flanks, blind spot and far side. Not recommended for battles.

If Will picks 1, next steps: pole cells and the Far deck in the C# sim, snap-to-nearest tapping, deck zoom, and a line for ChatGPT's next prompt: "Battle space is a lat/long cage around the moon with a cell at each pole; no flat boards."
