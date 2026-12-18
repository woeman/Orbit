# Bringing ChatGPT's mockups into real time with pause

Will's direction (18 Dec 2026): Orbit runs in real time with pause, like Stellaris, on a 3D space view, and it must play smoothly on phones. Many of ChatGPT's mockups and studies were drawn for an earlier turn-based design. Use this table when you bring a screen, layout or control from those studies into the game. Keep the art and the layout. Change the control flow.

Sources: `chatgpt-review/` (batches 01–06, Four Levels, Flight, Cast Off, First Contact) and `docs/art/mockups/` (the twelve Enceladus interface studies).

| In the mockup | In real time with pause |
| --- | --- |
| "End cycle", "Cycle 01", "Month 02 / 30" as a turn counter | A running campaign clock (date plus time to the next telescope pass) beside the pause and 1×, 2×, 4× controls. Months pass on their own. |
| Scan → Deploy → Watch tabs, "Start battle", "Engage · lock orders" | No phases. The player can give orders at any time, paused or not. A fight starts when contact happens, and the game pauses itself on each new contact. When a Tick arrives, the drums cut: only the ships already in contact lock their orders. |
| A decision card that stops the scene ("Go straight / Flank south", "Jettison pod / Keep cargo") | An order button on the selected ship. The game can auto-pause to offer it, but the player can also issue it while time runs. Nothing waits for a choice: if the player does nothing, the ship keeps its last order. |
| Grid squares and the four decks (Sub, Ecliptic, High, Far) | Altitude bands in continuous space. Show the grid, side view and vertical guide only while a ship is selected or the game is paused, and fade them during play. A move order snaps to a band, but ships fly there over time and can be caught on the way. |
| "Hold to scan" and the 30-day buoy cost | Unchanged. This is already the targeted hold-to-ping from the Deduction spec. The buoy goes deaf for one month of campaign time. |
| Shipyard "In shadow 75 s / Fast 25 s" against a telescope countdown | Unchanged. It is already real time. Put both clocks on one bar. |
| Replay with 1×, 2×, 4× | Keep it as an after-action replay. It never changes the campaign. |
| Rewind or "Restage" | Tutorial only. The campaign has no rewind. |
| Battle-report counts ("1 link break") | Seconds offline during the fight, including outages that were already running. |

## Rules that apply to every screen

- Cosmic Attention never appears in any form: no value, bar, change or odds. The Veil and credits are shown as before.
- The armada is AI-run. Show no crew, cockpits, canopies, lit cabin windows or seats. Sensor lenses and camera bands are fine.
- Portrait layout on phones, landscape on desktop. The Deduction view is a 3D map mode over the live map.
- Use Australian spelling in all player-facing text.

## Changes made on this branch

- **Interceptor (OL-1):** I replaced the black-glass canopy and its side windows with solid hull plate in `batch-05/src/interceptor.py`. The model was rebuilt with Blender 5.3. It has the same 13 nodes, 27,792 triangles, 18 materials and animation. I updated both copies of `Interceptor.glb` and rebuilt the standalone `Orbit-First-Contact.html`. The Cast Off viewer loads the new model automatically.
- **Freighter (TH-3):** The 3D model has no windows. Its nose carries a band of camera lenses, so I only relabelled the comment in `freighter.py`. The Tanker has no windows either.
- **"Event Horizon" design direction:** renamed **Signal Lost**, after the label on its own strategic map. I renamed the three PNGs and updated the gallery, the formation study and the read-me.

## Not fixed here (raster and video)

The paintings and films can't be edited this way, so ChatGPT needs to redo them.

- Cockpits or lit windows on ships in: `batch-04` Interceptor and Freighter sheets, `art/02-First-Order.png`, `art/03-Shipyard.png`, `art/05-The-Chase.png`, `art/concepts/02-Two-Echoes-Mobile.png`, `art/concepts/03-Set-the-Ambush.png`, `art/concepts/04-Remora.png` (bridge windows on the hauler), and the Voyager, Signal Lost, Pale Blue Dot and Custodian boards in `batches-01-03`.
- "Event Horizon" is still burnt into `Orbit-Twelve.jpg`, `Orbit-Twelve.mp4` and the gallery images.
- The First Contact and Cast Off films still show the old canopy.

## Line for ChatGPT's next prompt

> The armada is entirely AI-run, so show no crew, cockpits, canopies, cabin or bridge windows, seats or lit portholes on any ship. Use sensor lenses, camera bands or plain hull plate instead. Don't use borrowed film, game or book titles (for example "Event Horizon") as names for screens, styles or units. Redraw the listed paintings and the batch 04 Interceptor and Freighter sheets to match, and rename "Event Horizon" to "Signal Lost" in Orbit-Twelve.jpg and the film. Draw for real time with pause, not turns: no "End cycle", "Start battle" or phase tabs.
