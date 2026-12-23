# Bugs, dull rounds, and confusing words

From the ten Chrome runs in `play-log.md`. Screenshots are in `screenshots/`.

## Bugs

1. **Colony damage is far too high for a first fight.** A beginner fleet lost 503 colony hull in round 1 (`beginner-r1-fight.png`, colony still showed 600 because the fight was skipped at the start of the watch; the result was 97). A careful win still cost 145. Stage 3 asks a bare colony to last until about round 5. It currently falls in round 2 or 3 on most plans, and on round 5 even for a careful patched fleet.
2. **The debrief never says why the fight went that way.** Every result was “The wave is destroyed”, “The wave holds the sky”, or “The colony has fallen.” No ship is named. No cell is pointed at.
3. **Cell taps miss on the phone layout.** Across the ten runs, at least one placement tap per early round failed to land on the intended cell. The ships are small, the hexes are thin, and the hint “Tap a cell on the sphere” sits on top of the scan line (`careful-r1-prep.png`, `beginner-r1-prep.png`).
4. **Placing mode stays on after a ship is down.** Prep screenshots still show the tap hint and a leftover placing state after the fleet cards already say Low or High.
5. **The fight camera does not frame the fight.** `careful-r1-fight.png` and `beginner-r1-fight.png` show the moon in the middle and the ships as marks on the edge. A player cannot see who is losing.
6. **Ships read as small tokens, not large hulls.** On the prep sphere they sit inside the colony glow or as tiny silhouettes on the far limb.
7. **Won rounds still bleed the colony.** Careful rounds 1 and 2 were wins and still took 145 and 135 colony damage. The result tally shows the remaining hull, while the ledger shows Exposure points, so the two numbers do not match in the player’s head (`careful-r1-result.png` from the first pass showed colony 15 beside “Colony damage +39”).
8. **Launch fight disables with no reason on the button.** An empty fleet, or a fleet still in reserve, leaves a dead primary button. Nothing on that button says “Place a ship”.
9. **A Titan plan cannot start.** Saving for a Titan leaves a one-ship fleet, and the colony dies in round 2. The offer card does not say the vault level opens later.

## Dull rounds

- Careful round 4: same scan, same patch, same four ships, another win. No new decision.
- All-defences rounds 1, 3 and 4, one-type round 2, low-orbit round 2, all-titans round 1, all-corvettes round 1, beginner round 1: the 45 s clock ran out. The fight stopped being a fight and became a wait.
- Far-side rounds 1 and 2: the hunter never found the fleet or the colony. The win was empty.

## Confusing words

| On screen | Why it failed |
|---|---|
| RND, ENR, EXP, COL, FLT | Abbreviations at 8.5 px. A beginner cannot expand them. |
| Scan · 3 Enr | Does not say the wave is hidden, or what the scan reveals. |
| Low · front / High · back | Does not say Pickets hold low orbit, or that the colony sits under low orbit. |
| Exposure | The bar has no prep-screen sentence. The debrief adds points without saying Earth is the stake, except in the opening modal. |
| Underline | Named in How it works, never on the prep screen. |
| the Saturn-leading side + the trailing side | A pincer. The plus does not say a second group is coming round the moon. |
| Flux / Energy | Two purses, no one-line reminder of what each buys, except the button prices. |
| Doctrine chips | “LANCE 2 · +15% RANGE” is cut off at the right edge (`one-type-r1-prep.png`). |
| Power text on cards | Truncated mid-sentence: “After 10 seconds its cloak returns”. |
| Damaged · Low | Mixes a wound with a place. |
| New offer · 1 FLX | Clear enough. Hold for next round is clear on the sheet. |

## Kept on purpose

The hex sphere, the two orbit layers, Flux for pulls, Energy for moves and scans, the colony and its defences, vessel types, and no star-ups all stayed. The colony is the right lose condition. The fault is the damage rate and the missing explanation, not the rule. Two orbit layers read on the phone once a ship is selected; the labels are the weak part, not the layers. Energy at 6 with a scan at 3 is tight, and that tightness is useful once the scan button says what it buys.

## Choices made while playing

- Seeds 11, 22, 33, 44, 55, 66, 77, 88, 99 and 7, so each plan has a fixed wave.
- The beginner did not open How it works. The brief asked for a player who reads only the screen.
- All Titans saved Flux and bought one cheap ship so the run could launch. Buying nothing cannot start a fight.
- All defences bought ships before sites. Spending every Flux on batteries left Launch fight disabled, which is a separate bug, and it would have ended the run before a fight.
