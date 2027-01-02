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

## 28 December 2026 (branch `claude/nightly-2026-12-28`)

Eleven AI player sessions: three on the live game (four text runs, one phone run on Calm), then eight on the bold idea across four versions.

**Fixed**

- First-run fight tips no longer sit over the menu, the settings or a ship's sheet.
- A ship's sheet no longer hides the order buttons during a fight, and its hull number now moves with the fight.
- A siege said its Rasps come for the colony even when it had none (123 of 185 sieges checked). It now describes the wave that is coming.
- "It will come in blind" was shown when the hunter already knew where the colony was.
- The last round's hunter line and the rare boss card now say how much Exposure a breach alone adds.
- The final list of rounds shows the Exposure really added, and says that it stops at 100.
- The Battlefields setting says that Calm has them only in rounds 4 and 6. The Returned's card says that it may carry more than its ship does.
- `tools/table.mjs`: ship numbers match the page, plus the price of a patch and what the shield domes soaked. `tools/play.mjs` and `sweep.mjs` take `X=<letters>` to choose the extras, such as `X=o` for orders.
- `test-nightly.mjs` covers the siege words, the known colony and the Exposure list.

**The bold idea, taken out: Recurring Charge**

The first big hunter ship destroyed from round 3 on came back every round, hardened against the ship that had hurt it most, and hunted that ship.

- **Version 1** (`ac7d198`): three players said change it. Nobody noticed it in a fight.
- **Versions 2 and 3** (not kept as commits): a name tag, a red line to its target, a late drop straight above it. Two phone players said keep, three others said change.
- **Version 4** (`f09058c`): its first shot could not be dodged and hit twice as hard. Both deciding players said change it: it died every round and hardly ever cost them a ship.
- **Tally:** 2 keep, 8 change, 0 remove. The rule set before version 4 was that both deciding players had to say keep.
- **Balance with version 4 on:** 72% careful, 18% casual, against 70% and 23% without it. It hurt casual play more than careful play.
- **Worth keeping in mind:** several players changed how they guarded a ship or timed Brace because of it, and the entrance was the best moment for two of them. A single returning ship can't threaten a full fleet unless it can really destroy its target.

**Balance:** unchanged. Standard with orders, 240 seeds: 70% careful, 23% casual.

**Reported, not changed:** rounds 1 and 2 are dull, and 5 and 6 too safe on Calm. Flux piles up in the middle of a run (39 unspent once). A ship that moves by itself can drift onto a vent and be lost. A ship's badge can sit on the hunter's message box on a phone. Tapping a storm cell shows its times, which reads like a move that worked.

**Not checked:** a real phone, sound by ear.

## 29 December 2026 (branch `claude/nightly-2026-12-29`)

Nine AI player sessions: three on the live game (four text runs, one phone run and part of another), then six on the bold idea across two versions.

**Fixed**

- "Its Listener has hurt you" was said when the Listener had been destroyed before it was heard.
- A ship's sheet showed too little hull for Bylaw (40 short) and Receivership (60 short), and disagreed with its own title during a fight.
- Buying a defence left its sheet open, with Reinforce under the same thumb. A player spent 3 Flux by accident. The sheet now closes.
- A sideways swipe past the end of the card row could leave the game, as the browser took it for "back". One player lost a run to a blank page.
- With the fleet full, "Tap a ship to swap it in" now works on the ship's card as well as on the moon.
- Form up said "Already in formation" with a berth empty. It now says how much Energy the ship in reserve needs.
- The dying station's cells were nearly the same red as cells the hunter has the range of. They are orchid now.
- Small ones: a storm "overhead 37 to 37 s", "Tap to patch" on a whole colony, "Colony + shield" above the green number in a fight, order buttons cut off on narrow phones.
- `tools/table.mjs`: the price of a scan, and Unclaimed Freight comes back whole.

**The bold idea, taken out: the mark**

Tap a hunter ship during a fight, for free, and the fleet goes for it.

- **Version 1** (`c20fda0`): every hunter ship in sight listed under the clock. Three players said change it: too many names, no reason to pick one, and names that moved under the thumb.
- **Version 2** (`461b769`): at most four names, each with its reason ("Adds Exposure", "Colony raider"), and one named ship breaks off when none can reach the mark. Three more players said change it.
- **Why it came out:** 0 keep, 6 change. Most called it a chore outside the Listener and the boss, and none of the phone players could show that it changed a fight. Compared fight by fight, a sensible mark was brilliant once or twice and often worse than no mark, because the ships already choose well.
- **Balance with it on:** 73% careful, 29% casual (180 seeds), so it was not too strong.
- **Worth keeping in mind:** the Listener was a real choice for nearly everyone. A button for that one threat ("send a ship") may be worth more than marking anything.

**Balance:** unchanged. Standard with orders, 240 seeds: 70% careful, 23% casual.

**Reported, not changed:** rounds 5 to 7 were tense for most players on Standard this time, but still safe for a fleet of giants and for two phone runs. The colony often loses exactly 240 in rounds 5 to 7, because the bulkheads seal: after that nothing is at stake for it. All guns is still weak. The fight camera can sit on bare moon while the fight is at the edge.

**Not checked:** a real phone (the swipe fix above all), sound by ear.

## 3 January 2027 (branch `claude/nightly-2027-01-03`)

Built on the live game, because the nights of 30 December (Press on), 31 December, 1 January and 2 January were still waiting for Will.

Eleven AI player sessions: three on the live game (five runs, one on the phone page), then eight on the bold idea across three versions.

**Fixed**

- Form up put ships side by side, where one bursting shell hits them all. From round 3 it leaves gaps, except beside ships that help their neighbours. 25 fleets had 25 touching pairs before, and 3 now. Burst damage fell from 82 to 62 a fight (70 scripted casual runs).
- Filling a berth with Form up could drop a ship in a cell the hunter has the range of. It no longer does. It also says when another ship still stands in one, and what a move would cost.
- Form up set small and damaged ships beside the dying station, whose blast destroys them. Ships lost to it fell from 86 to 35 in 308 scripted fights.
- A siege promised "heavy guns" when the wave had none.
- `test.mjs`: the careful bot plays 180 runs instead of 60 against the same 60 to 85% band (80% now, 87% on the first 60 alone). `test-fields.mjs` looks at six debris fights instead of one.

`test-form.mjs` covers Form up and the siege.

**The bold idea, kept: the short run**

From the second run on, the title offers "Full · 8 waves" or "Short · 6 waves". A short run skips the two quiet waves and pays 18 Flux up front, so the first vault visit buys a fleet of four. Its first two waves are bigger. Everything from the old round 3 to the boss is there. Not for the daily, duels or Saturn. Its own switch is in Settings ("Short runs"). Numbers: `SHORT` in `src/data.js`. Tests: `test-short.mjs`. A shared link carries a `q`.

- **Version 1** (16 Flux, normal waves): 2 keep, 1 change. Too rich, and the first wave was no fight.
- **Version 2** (bigger first wave, no sky to choose before the vault): 2 change. Still soft early.
- **Version 3** (18 Flux, the first two waves 25% and 10% bigger): 2 keep, 1 change. The rule set beforehand was that most of the three had to say keep.
- **Tally:** 4 keep, 4 change, 0 remove. All eight would pick it for a quick session, two of them with conditions.
- **Watch for:** the players disagree about the first wave (two too easy or easy, one too hard), and Flux seldom forces a choice on the first visit.

| Scripted players, careful / casual | Full run | Short run |
|---|---|---|
| Calm | not run tonight | 100% / 88% |
| Standard | 79% / 35% | 53 to 58% / 37 to 40% |
| Relentless | not run tonight | 17% / 9% |

**Balance:** waves in a full run are unchanged, but anyone who uses Form up is safer. Standard with every extra on: 79% careful and 35% casual (200 seeds), against about 70% and 29% before.

**Reported, not changed:** Form up needs a second press after a purchase. It spends Energy a player may want for an order (the button shows the price). Flux piles up. Two ships say the same line at high Exposure, which is deliberate.

**Not checked:** a real phone, sound by ear.
