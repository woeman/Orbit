# Auto-chess: ship and refit overhaul

Built 25 Dec 2026 on branch `claude/ship-overhaul`, off main at af6b45a. Will approved the overhaul as item 3 of six. The numbers and names below are Claude's calls, for Will to veto.

## What changed

- **Every ship has its own attack.** All 49 have a job, a named attack and one sentence that says what it does, on top of the power they had. No two ships of the same hull and first role share a kind of attack.
- **Desks.** Each ship answers to one of six desks. Two or three deployed ships from one desk give the whole fleet a bonus, alongside role doctrine. Each desk rewards a status (held, marked, jammed, leaking) that ships and refits from other desks can cause too, so sets mix. Once you own a ship, the vault offers another from one of your desks when you can afford one that is left.
- **Matched refits.** One refit suits each ship and makes its attack effect half as strong again. The refit list shows it first. A burst gains a shot instead.
- **Reworked powers:** Tally Nine, Petty Cash, Hush Fund, Bearer Bond, Board Minute, Long Bond. Trimmed: Golden Handshake (15 hull, was 40) and Sovereign Debt (60, was 80), because their new attacks add to them.
- **Refits:** Lance spine costs 3 (was 4). Drive bloom gives 12% dodge (was 8). Cold baffles add 6% dodge. Cloak veil's first shot deals triple (was double). Command relay gives 25% to ships beside it (was 20) and 10% to its own ship. Grapnel adds 10% damage.
- **In a fight** bolts take the colour of the ship's desk, and holds, marks, jams, leaks and repairs each have their own effect.

## Balance

Share of runs survived by bots. Standard is 300 seeds before and 400 after; Calm and Relentless are 200 after, against the figures in [auto-chess-test-3.md](auto-chess-test-3.md).

| Player | Calm | Standard | Relentless |
|---|---|---|---|
| Careful planner | 100% (was 100%) | 81% (was 79%) | 41% (was 48%) |
| Casual | 78% (was 59%) | 18% (was 13%) | 3% (was 6%) |

The careful planner now looks for desks and matched refits, so this includes playing to them.

Each ship's gun is set so its power and attack together are worth about the same as any other ship's, against a plain ship of its hull and role. That edge now runs from -4 to 8 points of fleet hull, with desk bonuses left out. Before, it ran from -2 (Final Notice) to 30 (Consolidated Statement).

Weak spots: a matched refit adds little on Margin Call, Dust Clause and Board Minute.

- `node tools/tune.mjs [seeds] [passes] [ids]` suggests each ship's damage multiplier.
- `node tools/desks.mjs [seeds]` measures the desk bonuses. Three Claims ships are the strongest set.
- `node test-ships.mjs` runs the ship checks.

Where the rules live: `src/ships.js` (data), `src/signatures.js` (battle rules), `src/sigfx.js` (effects). `sim.js` only calls into them.

## Models ChatGPT could make

All 49 ships still share five hulls. These would gain most from a model of their own; everything else reads well from its desk colour and effects.

| Ship | Why |
|---|---|
| Consolidated Statement, Sovereign Debt, Final Notice | Three Titans that look identical but fight nothing alike: a whole-sky gun, a flagship that shields others, and one that leaps on its prey. |
| Lien Holder | Needs visible clamps or a chain drum at the bow. |
| Tally Nine | Its free shot is the moment to sell: nine tally marks, the last one glowing. |
| Hush Fund | Folding radiators that open over the ships it cloaks. |
| Long Bond | A barrel longer than its hull, since it fires through the moon. |

No windows or cockpits on any of them: the armada has no crew.

## The ships

### Collections

Holds ships in place, then takes what is owed. Two: Held ships take 15% more damage. Three: Held ships take 30% more damage, and holds last 1 s longer.

| Ship | Job | Hull and roles | Attack | Power | Matched refit |
|---|---|---|---|---|---|
| Margin Call | Low-orbit warden | Destroyer, Picket | **Plough blow.** Deals 30% more damage to ships in the cells beside it. | In low orbit, enemies beside it cannot climb, and dodge rises 12 percent. | Grapnel |
| Lien Holder | Clamp | Destroyer, Picket | **Repossession chain.** Hits hold the target in its cell for 2 s. | The first enemy beside it cannot move or fire for 6 seconds. | Armour plating |
| Hostile Bid | Brawler | Destroyer, Harrier | **Opening offer.** Deals 25% more damage to ships in the cells beside it. | The first four shots from beside it miss and root the shooter. | Aegis coil |
| Arrears | Debt collector | Destroyer, Lance | **Final demand.** Deals 50% more damage to ships below half hull. | Each shot in a row at one target deals 12 percent more. | Coil battery |
| Receivership | Fortress | Battleship, Picket | **Seizure broadside.** Hits hold the target in its cell for 1.5 s. | Allies beside it take 15 percent less damage, and it gains 60 hull. | Armour plating |
| Forced Sale | Veteran raider | Cruiser, Harrier | **Hammer price.** Every third shot deals 120% more damage. | Each survived fight makes it 15 percent faster and adds 5 percent dodge. | Drive bloom |
| Final Notice | Executioner | Titan, Harrier | **Eviction.** Hits burst, dealing 35% damage to every ship close by. | Leaps beneath the nearest foe, roots everything near it, and fires very fast. | Coil battery |

### Treasury

Starts slow and grows with every kill. Two: Each kill makes your fleet hit 3% harder, up to 15%. Three: Each kill makes your fleet hit 6% harder, up to 36%, and a won fight pays 1 Flux.

| Ship | Job | Hull and roles | Attack | Power | Matched refit |
|---|---|---|---|---|---|
| Opening Balance | Spotter | Corvette, Lance | **First entry.** Deals 60% more damage to ships at full hull. | In high orbit it reveals cloaked ships and shoots one cell farther. | Sensor mast |
| Tally Nine | Closer | Corvette, Harrier | **Ninth stroke.** Deals 30% more damage to Corvettes and Destroyers. | Every ninth hit by your fleet, it fires a free triple-damage shot. | Coil battery |
| Petty Cash | Earner | Corvette, Harrier | **Loose change.** Fires 3 quick shots at 77% damage each, then takes twice as long to reload. | If it survives the fight, it brings home 1 Flux. | Drive bloom |
| Compound Interest | Slow burn | Battleship, Lance | **Accrual cannon.** Each hit cuts the target's dodge by 4% and adds 4% to later hits. | Every shot makes it fire 5 percent faster, up to double. | Coil battery |
| Amortiser | Siege gun | Cruiser, Lance | **Forty-year shell.** Deals up to 40% more damage the farther the shot flies. | Start cell: undodgeable shots reach two cells farther, dodge rises 8 percent. | Lance spine |
| Cash Float | Opening gunner | Cruiser, Lance | **Bullion shot.** Deals 35% more damage to Cruisers and larger. | Moves one free cell toward the wave; first shot cannot be dodged. | Lance spine |
| Hush Fund | Cloak carrier | Cruiser, Shade | **Quiet payment.** Repairs itself for 30% of the damage it deals. | Firing never breaks its cloak. Ships beside it start cloaked for 4 seconds. | Cloak veil |
| Long Bond | Moon piercer | Battleship, Lance | **Maturity lance.** Shots run on through the target for 50% damage to ships behind it. | Its shots pass through the moon. After 10 seconds they deal 30 percent more. | Lance spine |
| Sovereign Debt | Flagship | Titan, Picket and Lance | **Deficit beam.** Hits jump to the nearest other ship for 25% damage. | Allies gain 60 hull; moves every 5.2 seconds, fires every 1.8 seconds. | Command relay |

### Records

Marks a target so the whole fleet hits it harder. Two: Marks last twice as long, and marked ships cannot dodge. Three: As for two, and the first hit from each of your ships marks.

| Ship | Job | Hull and roles | Attack | Power | Matched refit |
|---|---|---|---|---|---|
| Rubber Stamp | Decoy guard | Corvette, Picket | **Approval stamp.** Hits mark the target for 3 s: your fleet deals 15% more damage to it. | The first shot at an ally in its orbit misses. Its shots reach one cell farther, and dodge rises 10 percent. | Sensor mast |
| Due Diligence | Inspector | Destroyer, Lance | **Findings.** Hits mark the target for 3 s: your fleet deals 20% more damage to it. | High orbit sees cloaks, shoots one cell farther, first hit roots 3 seconds. | Sensor mast |
| Quiet Ledger | Sleeper | Corvette, Shade | **Unlisted entry.** Deals 70% more damage to ships at full hull. | On the far side it stays cloaked until it fires. | Cloak veil |
| Carbon Copy | Double | Corvette, Shade | **Duplicate.** Fires 2 quick shots at 115% damage each, then takes twice as long to reload. | First shot cannot be dodged, and the hunter counts it as two. | Sensor mast |
| Night Audit | Night raider | Destroyer, Shade and Harrier | **Spot check.** Hits mark the target for 3 s: your fleet deals 15% more damage to it. | After 10 seconds its cloak returns for 4 seconds. | Cloak veil |
| Standing Order | Sentry | Corvette, Lance and Picket | **Same time tomorrow.** Deals up to 40% more damage the farther the shot flies. | Last round's cell: shots reach one cell farther, dodge rises 10 percent. | Lance spine |
| Board Minute | Chair | Cruiser, Picket and Shade | **Motion carried.** Hits mark the target for 3 s: your fleet deals 20% more damage to it. | Every 10 seconds, every hunter ship in sight is jammed for 2 seconds. | Command relay |
| Consolidated Statement | Whole-sky gun | Titan, Lance | **Grand total.** Hits mark the target for 3 s: your fleet deals 15% more damage to it. | Each shot hits every seen enemy, and it fires every 6.3 seconds. | Command relay |

### Counsel

Jams guns, so the hunter shoots late and weakly. Two: A jammed ship's next shot deals a third less damage. Three: A jammed ship's next shot deals half damage, and the first shot at each of your ships misses.

| Ship | Job | Hull and roles | Attack | Power | Matched refit |
|---|---|---|---|---|---|
| Escrow | Long gun | Destroyer, Lance | **Held in trust.** Hits jam the target's guns for 0.25 s. | In high orbit, shots reach one cell farther and dodge rises 10 percent. Any Picket in low orbit lets high-orbit Escrow shoot past the front line. | Lance spine |
| Silent Partner | Slippery one | Destroyer, Shade | **No comment.** Hits jam the target's guns for 0.25 s. | Every 3 seconds it can slip to a free cell, dodging one shot. | Drive bloom |
| Bylaw | Lightning rod | Cruiser, Picket and Lance | **Section nine.** Hits jam the target's guns for 0.2 s. | Low-orbit enemies shoot Bylaw before other ships, and Bylaw gains 40 hull. | Aegis coil |
| Dust Clause | Tangler | Corvette, Picket and Harrier | **Grit cloud.** Each hit cuts the target's dodge by 8% and adds 8% to later hits. | Enemies beside it cannot dodge, and they cannot move for 2 seconds. | Flak lattice |
| Holding Action | All-rounder | Destroyer, Picket and Lance | **Injunction.** Hits jam the target's guns for 0.2 s. | Counts as Picket and Lance for doctrine, and dodge rises 10 percent. | Command relay |
| Closed Session | Assassin | Destroyer, Shade and Harrier | **Struck from the record.** Deals 60% more damage to ships at full hull. | First shot cannot be dodged, and a hit also strikes a neighbour. | Cold baffles |
| Clean Hands | Mirror | Battleship, Lance and Shade | **Plausible denial.** Each hit adds 12 shielding to itself, up to 60. | A shot that misses it returns to the shooter at full damage. | Aegis coil |
| Sealed Bid | Ambusher | Battleship, Harrier and Shade | **Winning envelope.** Deals 30% more damage to ships in the cells beside it. | Until it fires, hunters see a Shade. Its first shot always hits, for triple. | Cloak veil |

### Claims

Patches hulls, and gets stronger from losses. Two: When you lose a ship, the rest regain 15 hull. Three: When you lose a ship, the rest regain 30 hull and fire 15% faster.

| Ship | Job | Hull and roles | Attack | Power | Matched refit |
|---|---|---|---|---|---|
| Golden Handshake | Martyr | Destroyer, Picket | **Parting gift.** Each hit repairs your most damaged ship by 3. | If destroyed, every ally gains 15 hull and fires at once. | Armour plating |
| Grace Period | Survivor | Cruiser, Picket | **Stay of execution.** Each hit adds 3 shielding to itself, up to 15. | The first killing blow leaves it 1 hull and 3 seconds untouchable. | Mender drones |
| Write-Off | Bomb | Destroyer, Shade | **Total loss.** Hits burst, dealing 30% damage to every ship close by. | If destroyed, it deals 120 damage to every hunter ship nearby. | Cold baffles |
| Sunk Cost | Patient ambusher | Battleship, Shade | **Good money after bad.** Every third shot deals 80% more damage. | From the far side, its ambush lasts six shots instead of three. | Cold baffles |
| Underwriter | Colony guard | Battleship, Picket | **Premium broadside.** Each hit repairs your most damaged ship by 6. | Over the colony, damage falls 15 percent, and nearby allies gain 20 hull. | Command relay |
| Contingency | Understudy | Cruiser, Picket | **Plan B.** Each hit repairs your most damaged ship by 3. | If a low-orbit ally falls, it takes that cell at full hull. | Mender drones |
| Widow Clause | Avenger | Cruiser, Harrier | **Survivor benefit.** Deals 50% more damage to ships below half hull. | If an allied Harrier is destroyed, Widow Clause fires twice at once. | Coil battery |
| Ash Tender | Ghost | Destroyer, Shade | **Cinder draw.** Repairs itself for 40% of the damage it deals. | Dodge chance doubles, up to 90 percent, and cloak lasts 3 seconds longer. | Drive bloom |

### Dispatch

Opens leaks that keep hurting after the shot. Two: Leaks do twice the damage. Three: As for two, and a leak jumps to a ship nearby when its target is destroyed.

| Ship | Job | Hull and roles | Attack | Power | Matched refit |
|---|---|---|---|---|---|
| Loss Leader | Bait | Corvette, Picket | **Free sample.** Each hit makes ships beside it fire 0.15 s sooner. | Hunter ships prefer to shoot it, and dodge rises 15 percent. | Aegis coil |
| Dead Letter | Smuggler | Corvette, Shade | **Return to sender.** Hits open a leak: 3 damage a second for 4 s. | Each far-side ambush shot it lands brings home 1 Flux, up to 2. | Cold baffles |
| Moving Costs | Rover | Cruiser, Harrier | **Handle with care.** Also fires at two more ships in range for 35% damage. | Moves for no Energy, and its first three shots deal 30 percent more. | Drive bloom |
| Lost Property | Unseen shield | Corvette, Picket and Harrier | **Unclaimed parcel.** Hits open a leak: 1.5 damage a second for 4 s. | A hunter ship sees it only from a cell beside it. | Armour plating |
| Paper Trail | False cargo | Destroyer, Lance and Shade | **Long manifest.** Shots run on through the target for 50% damage to ships behind it. | Until it fires, hunter ships treat it as cargo and do not shoot. | Coil battery |
| Bearer Bond | Lone wolf | Cruiser, Shade | **Payable on sight.** Hits open a leak: 4 damage a second for 4 s. | While no ally is beside it, it takes a third less damage. | Aegis coil |
| Blind Item | Jammer | Corvette, Shade and Harrier | **Rumour mill.** Hits jump to the nearest other ship for 50% damage. | The first enemy to see it cannot fire for 3 seconds. | Flak lattice |
| Unclaimed Freight | Hauler | Destroyer, Picket | **Cargo dump.** Hits open a leak: 3 damage a second for 4 s. | Starts every fight at full hull, and cannot be repaired between rounds. | Armour plating |
| Cold Lantern | Beacon | Corvette, Lance | **Cold light.** Hits mark the target for 3 s: your fleet deals 20% more damage to it. | Hunter ships within three cells are revealed, even behind the moon. | Sensor mast |

## Not checked

Bots are not people: nobody has played this by hand on a phone yet. It ran in headless Chrome at 390 by 844 with software rendering.
