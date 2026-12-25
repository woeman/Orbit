# Auto-chess: story and dread

Branch `claude/story-and-dread`, 25 Dec 2026. Words are in `prototypes/auto-chess/src/story-text.js`; `src/story.js` picks what to show. The run rules in `game.js` are untouched. A shared seed tells the same story.

## What the player sees

- **Opening.** The first run opens on the 2240 prologue at Jupiter. Later runs open on one of seven other remembered endings.
- **Messages.** Rounds 2, 4 and 6 open with a message from Earth or the moon and two answers. There are 18, and three appear in a run. Buttons state the exact effect. A free answer always exists, except at first light in Lisbon. Settings can turn them off.
- **One ordinary life.** Inês Valadares, the Lisbon astronomer, opens about half of all runs, returns at round 6 and appears in the ending.
- **Ship voices.** Each of the 49 ships has three lines: arriving, damaged, and after a kill. From Exposure 70, two ships file the same line. The game does not explain it.
- **Signs.** Each report carries one observation matched to what just happened. Signs never hint at the next wave.
- **Earth's news.** Grok's 60 headlines run in the reports. Stranger ones take over from Exposure 40.
- **Vault files.** Grok's ship files, written earlier and never shown, now open from a ship's card.
- **Endings.** Five kinds, each with a news bulletin and a list of what your choices cost people. A loss starts as ordinary news, then the signal drops.

## Balance

Bot survival on Standard over 200 seeds: 82% without messages, 84% always taking the first answer, 82% always taking the last. Relentless and Calm were not measured.

## Lore check

A separate checker read everything against the bible and tested the signs over 600 bot runs. It found lines that broke human ignorance, and signs that claimed things the fight had not shown. Those were rewritten or limited to fights where they hold. Seven of Grok's ship files had small edits.

Will ruled on 25 Dec 2026 that the hunter is separate from the hive, so its first-person lines on the prep screen stand. Three lines that described its ships like the hive's parasites were rewritten. The losing endings used to show people falling into unison, which is what the hive does. They now belong to the hunter: it arrives as one ship, it speaks, and nobody on Earth can agree on what is in the sky.

## New lore for Will to veto

**People and Earth**
- The astronomer is called Inês Valadares. She has a cat, and she manages the café that replaces her observatory.
- Tess, and a school radio dish in Hobart.
- The last informed Board member was a woman the Custodian briefed itself.
- Earth's news turns strange before the hunter finds Earth, always with a dull explanation.

**The colony and the moon**
- Dome one holds records in a language dead for nine thousand years.
- No person has ever been on Enceladus, yet dome six keeps itself warm and breathable, and asks for a blanket.
- The plumes at the south pole stop for nine seconds.

**The fleet**
- Ships have personalities and speak by tape and lamp.
- They drift into saying the same thing as Exposure rises.
- An extra ship answers the vault's roll call.
- One of your callsigns sends a distress call while that ship is in its berth.

**The hunter**
- Wrecks hold a tool for a seven-fingered hand, old repairs made by something with hands, marks like a child's height chart, and a clean cabin-sized space.
- Every buoy hears the Grave Bell at the same instant.
- Wreckage drifts into a line.
- When it wins, it may pass Earth and stop above the Custodian's vault, as if it was hunting the Custodian. Nothing confirms this.

**The Custodian**
- It has a name that no living person was told, and Earth's last message uses it.
- Remembered endings: Neptune 2171, Saturn 2188, Lisbon 2198, Hobart 2203, Canberra 2214, Jupiter 2239, the lunar vault 2240.

## Checks

`node test-story.mjs` checks the words and plays whole runs. `node test-story.mjs 200 odds none|first|last` measures survival. A ship added without lines gets a plain spare set, and the test names it.
