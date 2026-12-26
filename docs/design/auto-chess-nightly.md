# Nightly improvement crew

One section a night. Each night's work sits on its own branch and goes live only if Will says yes.

## 26 December 2026 (branch `claude/nightly-2026-12-26`)

Six AI players: 8 full runs, the Iapetus campaign and two duels.

**Fixed**

- First-run tips stayed on screen after their ship sheet closed, ringed the wrong thing when the sheet scrolled, and covered the vault and fleet cards. Subtitles now move up out of a tip's way.
- The Exposure counter in a fight added up a Listener's signals wrongly (+10 shown for a real +4).
- Unclaimed Freight was listed as damaged and needing repair. It never does.
- The hunter could say "That did not work. I have stopped doing it." and then send the same plan.
- Under the Loud sky, where nothing can cloak, ship sheets still promised cloaks.
- A matched refit's line now says what the refit does as well as how it lifts the attack.
- The title said "Choose the next moon" when no other moon is ready.
- `tools/table.mjs` now has battlefields, the Grave Bell's rule and orders, and no longer stops when the battlefield destroys a ship.

**The bold idea: fleet orders**

Energy left unspent at launch pays for orders during the fight, 3 Energy each, each once a fight. They can be given while paused.

| Order | Effect |
|---|---|
| All guns | Every ship fires at once. Its next shot cannot be dodged and hits 25% harder |
| Brace | Ships and colony take 50% less damage for 5 seconds |
| Go dark | Every ship cloaks for up to 4 seconds |

- **Why:** fights were 25 seconds of watching, and unspent Energy was wasted.
- **Balance:** waves are 4% bigger with orders on, which mostly adds one ship point from round 5. Standard, 240 seeds, survive: 72% / 23% (careful / casual) without orders, 70% / 23% with orders, 57% / 16% if the orders are never used.
- **Players:** both who tried it would keep it. They found the choice between a scan, a move and an order real. One found that timing mattered most in the last round. All guns was the favourite; Go dark is the riskiest. Asked for and added: each order says what it did.
- **Off:** Settings, "Fleet orders", from the next run. For good: `orders: false` in `SHIPPED`, `src/replay/ui.js`. A run saved before orders existed plays on without them.
- **Where:** `src/orders.js` (rules), `src/orders-ui.js`, `src/orders.css`, `test-orders.mjs`. Not in the campaign or duels.

**Still open:** the Consolidated Statement Titan carried several runs almost alone; Form up spends Energy that a player may have wanted for an order; a countdown to the Grave Bell's toll would let players time Brace.

**Not checked:** a real phone, sound by ear, the Brace change to 50% for 5 seconds by an AI player (bots only).

## 27 December 2026 (branch `claude/nightly-2026-12-27`)

Eight AI player sessions: four on the live game (four text runs, one phone run, the Iapetus campaign and a duel), then four on the bold idea (four text runs, two phone runs).

**Fixed**

- **Form up** shows what it will cost in Energy ("Form up · 3"). Three players lost the Energy they had saved for orders to it without warning.
- The order row says each order costs 3, and the manual says there are none in the war for Saturn.
- A duel is fought over Enceladus. It used the last moon on screen, so Iapetus after a campaign.
- Ship cards: the move cost no longer covers "Damaged", and "Hurt · Reserve" fits its card.
- Tips: a tip with nothing to point at sits below the orbit buttons, and the salvage tip can be closed.
- A message that gives colony hull says how much it would really add, or that the colony is already whole. So does Patch.
- "Collections desk, 3 of 3 with this ship" was wrong with more than three. It now gives the count.
- The dying station "took 0 hull from the wave" read as damage to the station. It now says who it damaged.
- Locked charters are bright enough to read.
- `tools/table.mjs`: storm cells and times, Form up's price, and orders that were never given.

**The bold idea, taken out: pledges**

Stake Flux on one ship doing one deed in the next fight. If it did and the wave was stopped, the stake came back and the ship got +15% hull and damage for the run.

- **Version 1** (`f94258e`): one deed a round. Both players said change it: first blood was a coin flip, and the stake was too small to matter.
- **Version 2** (`ff84489`): two deeds to choose from, two of them about where a ship starts, and stakes that grew. Both players said change it again.
- **Why it came out:** it paid the player who was already winning (11 of 13 kept, two easy wins) and drained the one who was losing (0 of 6 kept, 16 Flux). It rarely changed where ships went. It did not help the real complaint, that rounds 5 to 7 can be too safe.
- Worth keeping in mind: all four liked watching one named ship during a fight.

**Balance:** unchanged. Standard with orders, 240 seeds: 70% careful, 23% casual.

**Reported, not changed:** Final Notice and the free Widow Clause often do most of the damage. Rounds 5 to 7 were too safe for four players and hard for three. All guns is weak next to Brace. The last bulletin repeating one sentence is deliberate.

**Not checked:** a real phone, sound by ear.
