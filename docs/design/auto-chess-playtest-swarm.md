# The AI playtest swarm (25 Dec 2026)

Branch `claude/swarm-test`: the combined test version of the six jobs Will approved. Nothing here is live.

## Who played

| Round | Version | Players | Full runs |
|---|---|---|---|
| 1 | the live game (`af6b45a`) | 10 (2 on a phone-size page) | 27 |
| 2 | ships, story, look and sound, replay value | 8 (2 on the page) | 25 |
| 3 | the same with the new hunter | 5 (1 on the page) | 16 |

Round 1 also had 4,500 runs by scripted strategies. The best simple one survived 45%, so nothing wins by itself. The players are language models reading text or screenshots. They judge rules, wording and choices well. They cannot judge sound, frame rate or how a fight feels.

## What changed because of them

- **Dead end:** a player with no ships and no Flux can now hold out alone.
- **The last wave counts:** the colony can lose more in it, and a breach costs 40 Exposure. Before, one ship and no kills could survive.
- **Things to buy late:** Flux burns for Energy, and defences can be reinforced once.
- **Form up** never benches a ship you placed, moves ranged ships first, and says what it spent and what it could not do.
- **Clear words:** who hit the colony, how long the wave stays once the fleet is lost, why an answer is closed, where the final Exposure came from, defences in numbers.
- **Page:** two taps to scuttle, tips and toasts keep clear of each other, sheets keep their title in view.
- **The hunter tells the truth:** lines that were false for the player's fleet are gone or have a condition.
- **Fresh messages:** a new run opens on messages this phone has not shown lately.

## Several styles worth playing (second swarm, 25 Dec)

On the live game, survival on Standard ran from 0% (a swarm of small ships) to 93% (one big ship parked over the colony). Hull size per berth decided nearly everything. What changed:

- **The pack:** from the third Corvette or Destroyer placed, each one adds 15% hull and damage to all of them.
- **Bursting shells:** shots from hunter Cruisers, Battleships and Titans do 70% to ships beside the one they hit, in the same orbit.
- **Ranged fire** hits 40% harder (was 25%). Picket guns do 8 (was 9), Lance guns 18 (was 16).
- **Patching the colony** costs 1 Flux more each time in a run, so damage adds up.
- **Waves:** round 5 is 16 points (was 15), the last is 25 (was 26), and Calm waves are 0.9 of Standard (was 0.8).

Five AI players then tried a pack, a parked giant, Lances, Shades, Calm and the phone page. Seven of eight full runs survived, and the parked giant had the only loss. Their notes led to the dearer patches, the stronger round 5, and clearer words for a new ship left out of a full fleet.

| Style, 60 runs each | Live before | Now, Standard |
|---|---|---|
| Parked over the colony | 93% | 75% |
| Fortress (defences first) | 90% | 78% |
| Swarm of small ships | 0% | 73% |
| All-round | 73% | 70% |
| Ghost (cloak) | 60% | 63% |
| Diver (Harriers) | 77% | 60% |
| Sniper (Lances) | 40% | 48% |
| Dancer (always moving) | 58% | 45% |

## The war version (branch `claude/tonight-test`)

Holds the living battlefields, the rival commanders, the voices and score with the acted hunter, and the Saturn campaign with one playable moon. Seven AI players tried it on the phone page. Fixed from their notes: numbers and shots from one game hanging over the next, the hunter naming ships that were gone, repair hidden at the bottom of a damaged ship's sheet, Exposure missing from fights, a full battlefield card every time (now once, then a short message), a tab row that jumped, and repeated debrief lines.

Runs survived, scripted players, 40 runs each. Hazards alone make runs slightly easier. Rare bosses and strange sectors are what make them harder.

| | Plain | With hazards | With hazards, rare bosses and sectors |
|---|---|---|---|
| Calm, careful / casual | 98% / 85% | 100% / 85% | 98% / 75% |
| Standard, careful / casual | 73% / 30% | 73% / 40% | 63% / 15% |
| Relentless, careful / casual | 25% / 5% | 35% / 8% | 30% / 0% |

Still open: Flux piles up from the middle of a moon (26 to 41 unspent), the dying station can catch ships that drift into it, the lower rivals can be beaten with a suggested fleet, and three stacked shield domes make the colony very safe.

## The combined test version (branch `claude/next-test`)

Holds this balance work, the rebuilt hunter ships and refits, the boss fights and music, the phone speed work, the paintings from main and the hunter's own losing ending. Three more AI players checked it. Their main find is also in the live game: a ship destroyed in a fight came back without its hull, showing only its marker. That is fixed. The last-wave boss now has a red ring, and its bar says when it is out of sight.

## Balance now (scripted players, 200 runs each)

| | Survive |
|---|---|
| Calm, careful / casual | 97% / 85% |
| Standard, careful / casual | 71% / 21% |
| Relentless, careful / casual | 30% / 7% |

Standard, careful, wins by round: 100, 100, 100, 90, 90, 74, 75, 66%.

## Still open

- **Snipers and dancers** are still the hardest styles to win with.
- **Losing a whole fleet** costs little if the colony is not touched, because ships come back damaged.
- **A bad middle is hard to recover from** on Standard: three wipes in a row usually end the run.
- **Some messages** have an answer that pays Flux and costs only a line in the ending. That is deliberate, but players who skip the story always take it.
- Sound by ear, and frame rate on a real phone, are not checked.

## Tools

`tools/table.mjs` plays a run in text, `tools/rounds.mjs` and `tools/styles.mjs` compare fleet styles, `tools/finale.mjs` asks whether the last wave matters, and `test-rules.mjs` holds the rules above in place.
