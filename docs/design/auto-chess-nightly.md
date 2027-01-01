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

## 2 January 2027 (branch `claude/nightly-2027-01-02`)

Built on the live game, because the nights of 30 December (Press on), 31 December and 1 January were still waiting for Will.

Ten AI player sessions: four on the live game (five full runs, the Iapetus campaign and two duels), then six on the bold idea across two versions (four text, two phone).

**Fixed**

- The Grave Bell says that at half hull it tolls every 5 seconds, but the first toll after that still came up to 8 seconds later. It now comes within 5.
- A shared link to a Standard run opened on whatever level the other phone was set to, so usually Calm. It opens on Standard.
- Form up put ships beside Bearer Bond, whose power only works alone. It now keeps the cells around it clear when it can.
- The manual said the colony's bulkheads do not seal against the last wave. They do, later: after 300, 420 or 480 damage by level. It now gives the number.
- "The domes are whole" closed an answer just after a player lost a shield dome. It says the colony is already whole, and says it once.
- "Move to spoil it" stayed in the hunter's record after the ships had moved.
- "Everything you have is in one place" was said of a fleet that was not all over the colony.
- Form up's message about swapping a ship in now gives both taps. Duels no longer show "+1 FLUX", because they have none.
- `tools/table.mjs`: where each fight's Exposure came from, and the Flux in hand when a message arrives.

`test-faults.mjs` covers the Bell, Bearer Bond and the closed answer.

**The bold idea, taken out: Already under way**

From the second run on, a new run could open at round 3. The planner really fought rounds 1 and 2 with three kinds of fleet (from six), and the player took one over, or started from the first wave as usual.

- **Version 1** (`03b7fcf`): three players said change it. Some fleets were plainly better, the names did not fit the ships, and ships were handed over in cells the hunter had the range of.
- **Version 2** (`87284a5`): fleets that fit their cards, all in good order, no ranged cells, a strength and a weakness on each card. Three fresh players said change it too.
- **Why it came out:** 0 keep, 6 change. In most offers one fleet still looked best, and the fleet felt borrowed until about round 5, when a new Titan took over anyway.
- **Balance with version 2:** 61 to 69% careful by fleet (73% from the first wave), 29 to 61% casual (23%), 100 seeds.
- **Worth keeping in mind:** this is the nearest miss so far. All six would use it sometimes, and only one missed rounds 1 and 2, slightly. One wrote that it broke a habit of favourite ships. Asked for: two lines on what happened in rounds 1 and 2, and each ship's power on the card. A shorter run (six rounds, chosen on the title) may be the better form of it.

**Balance:** unchanged. Standard with orders, 240 seeds: 70% careful, 23% casual.

**Reported, not changed:** rounds 5 to 7 hurt most players on Standard this time, but not the strongest fleets. Ship powers other than a few leave no trace in the text log. The fleet often turns on whichever Titan is bought in round 5.

**Not checked:** a real phone, sound by ear.
