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

## Balance now (scripted players)

| | Survive | Runs |
|---|---|---|
| Calm, careful / casual | 100% / 87% | 200 |
| Standard, careful / casual | 75% / 6% | 300 |
| Relentless, careful / casual | 33% / 1% | 300 |

Relentless waves went from 1.07 to 1.09 times Standard, which took the careful player from 41% to 33%. Standard, careful, wins by round: 99, 100, 100, 90, 96, 81, 79, 66%. Before the new hunter, rounds 4 to 7 were 99, 98, 92, 85%.

## Still open

- **Calm is very safe.** Two of four Calm runs in round 3 never had the colony touched. It is the level new players start on.
- **Reinforced defences plus one big ship over the colony** is still the safest style (95% on Standard in `tools/styles.mjs`).
- **A bad middle is hard to recover from** on Standard: three wipes in a row usually end the run.
- **Some messages** have an answer that pays Flux and costs only a line in the ending. That is deliberate, but players who skip the story always take it.
- Sound by ear, and frame rate on a real phone, are not checked.

## Tools

`tools/table.mjs` plays a run in text, `tools/finale.mjs` asks whether the last wave matters, and `test-rules.mjs` holds the rules above in place.
