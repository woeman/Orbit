# Stage 2: fixes from the phone runs

Each bug from `bugs.md` was fixed at its cause. `node test.mjs` covers the new checks. Screenshots: `screenshots/stage2-*.png`.

## What changed

- Colony guns no longer erase the ice in one early fight. Damage that reaches the colony is scaled, and a low ship standing over the colony takes less of the fire meant for it. A fleet over the colony takes 15 colony damage on average in the round-3 check; the same fleet on the far side takes 42.
- A finished fight now ends with one sentence that names a ship, and the camera turns to that ship. Example from the phone check: “Bylaw broke the wave and the colony held.”
- Round 1 coaching is two sentences: pull, scan, place on a low cell over the colony; then launch and keep the colony standing.
- The scan button says “Scan the wave”. A pincer scan says a second group is coming from the other side.
- An empty launch button says “Place a ship first”.
- A near miss still picks the nearest cell, within 44 px. A successful placement clears the placing hint.
- Ships are drawn larger. The fight camera looks at the colony when the hunter already knows it, otherwise at the approach.
- HUD labels are the full words Round, Flux, Energy, Exposure, Colony and Fleet, at 13 px. Cards show role and attack; the sheet keeps the full power sentence.
- A locked vault ship says the round it opens.

## Choices

- **Colony damage scale 0.24, plus 12% less damage on a low ship over the colony.** A bare colony with a fleet over it mostly falls in round 5 in a 40-seed probe. Ignoring the ice still costs the run. The exact fairness pass is Stage 3.
- **Wave size 3, 5, 9, 12, 17, 20, 23, 26.** Raised so a careful planner is not winning almost every run after the colony stopped dying in round 2. The 60-seed careful check is 65%, inside the existing 50–70% test. Stage 3 asks for 50–60%.
- **Titan hull 470 and damage 2.15, down from 520 and 2.6.** The playthrough could not field a Titan fleet, but the old numbers made one Titan the whole fight. Stage 3 will measure Titan fleets against mixed fleets.
- **The hunter weights the latest fight six times when it picks a thin side.** After fleets started surviving, an older memory was sending the wave at a side the player had already filled.
- **Flux income stays 6.** Cutting income to 5 dropped the careful planner under 50%.
- **Cards do not print the full power sentence.** At 13 px the sentence was cut mid-word. The sheet still shows the whole sentence.

## Still open for later stages

Fairness targets, round character, Custodian events, the faded look, Watch-mode brevity, and the 4× CPU frame check.
