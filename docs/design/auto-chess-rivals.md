# Rival commanders

Branch `claude/rival-commanders`, 25 December 2026. Not merged, waiting for Will.

A new button on the title screen, **Rivals**, opens a ranked list of thirteen AI commanders. You build a fleet, fight theirs, and climb. A rival you beat studies the fleet that beat it, holds a grudge and may call you out. Fleet codes let two people fight each other's saved fleets without a server.

It never touches a run: it has its own storage key (`orbit-ac-rivals`) and its own mode.

**To switch it off:** `SHIPPED = false` at the top of `prototypes/auto-chess/src/rivals/ui.js`.

## How a duel works

- Both fleets are armada ships from the vault: 36 Flux, six ships at most, refits at normal prices. Everything is refunded in full while you build.
- Each side holds half the moon, 19 cells in each orbit. A half turn swaps the halves exactly, so the ground is equal. No colony, no scans, no Energy.
- The last fleet standing wins. On time, the side with more hull left wins.
- **Suggest** builds a legal fleet when you have none. **Fit out** spends what is left on refits.

## How the ladder works

- You start 14th. Beat a rival up to three places above you and you take its place. Losing a challenge costs nothing.
- Beating a rival gives it a grudge (one to three marks). It then really does work out an answer: it plays practice duels against your exact fleet, on the phone, a few milliseconds at a time. More marks, more practice. It keeps its own way of fighting and the same 36 Flux.
- You are told how much it changed (new ships, moves, refits), never which.
- After every fourth duel, a rival with a grudge that stands just below you may call you out. Win and the grudge ends. Lose, or stand down, and it takes your place.
- Rivals fight each other too, and the results show under "Elsewhere on the list".

## Where the fleets came from

`tools/breed-rivals.mjs` ran thirteen styles side by side for 60 generations: 8,788 fleets and 214,448 duels, about seven minutes. Each style must keep to a rule (only small ships, mostly Pickets, one desk and so on), so the winners stay different. `tools/seat-rivals.mjs` then fought them all against one mixed panel and gave each rung a fleet of the right strength. The result is `src/rivals/roster.json`. Don't edit it by hand.

| Place | Rival | Wins against the panel | Wins against random fleets |
|---|---|---|---|
| 13 | Night Post | 5% | 13% |
| 10 | Arm's Length | 27% | 63% |
| 7 | The Actuary | 44% | 94% |
| 4 | Iron Rota | 59% | 100% |
| 1 | First Draft | 78% | 100% |

Bots standing in for players climbed for up to 60 duels, four of each kind:

| Player | Best place reached |
|---|---|
| Never adapts | 6th to 11th |
| Tries 4 changes after each meeting | 3rd to 4th |
| Tries 12 changes | 1st, 1st, 2nd, 4th |
| Tries 12, but rivals never study | 1st every time |

So studying is what makes the top hard. The keen bot won 14 of 48 (29%) of the duels it was called out for when rivals studied, and 26 of 32 (81%) when they did not. These are bots, not people: treat the curve as a first guess.

## New lore for Will to veto

- In 2118 the Board approved the Custodian **and thirteen other command minds**, in case it failed, and never told it. They sit in a sealed annex of the lunar vault and have simulated the same war ever since.
- **First Draft was the Custodian before you.** Why it was replaced has been removed from the file.
- Reaching first place shows the line "position held subject to review".
- The thirteen: Small Print, Weights and Measures, Iron Rota, Arm's Length, Any Other Business, Short Notice, The Bailiff, The Actuary, The Registrar, Standing Counsel, Next of Kin, Night Post, First Draft.
- All machines, nobody aboard. All words are in `src/rivals/people.js`.

## Open calls

- 36 Flux, six ships, three places of reach, a call-out every fourth duel.
- Some powers do little in a duel because they earn Flux or guard the colony (Dead Letter, Petty Cash, Forced Sale and the Underwriter's colony part). They still work as ships.
- Rivals wear their own colour over the normal armada hulls. ChatGPT could give each a portrait or livery later.

## For whoever merges or builds on this

- `src/sim.js` and `src/signatures.js` now keep desk bonuses, kill counts and similar per side (`b.desks[0]`, `b.desks[1]`; `b.desk` is still ours). New powers should use `o.side !== u.side`, never `o.side === 1`.
- `rivalFleet(id)` in `src/rivals/ladder.js` gives another mode, such as the campaign, a rival's fleet by id. `specs(fleet, 1)` in `duel.js` turns it into ships on the enemy side.
- `SHIP_LIST` in `src/rivals/code.js` is frozen so old codes keep working. New ships go on the end. `test-rivals.mjs` fails if one is missing.
- New ships change the balance. Run the breeder and the seating tool again after big balance changes.

## Checked

- 1,244 normal fights come out identical to main.
- `node test-rivals.mjs`, 20 checks, plus every existing test file.
- Every screen in a headless browser at 390 x 844, and the main ones at 360 x 640 and 844 x 390.

Not checked: a real phone, sound by ear, a person's climb, copy buttons on iOS, and how long studying takes on a slow phone.
