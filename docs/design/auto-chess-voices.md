# Auto-chess: voices and a score for every moon

Branch `claude/voices-and-score`, 25 Dec 2026, off main d97bcbe. The hunter speaks, ships answer over the radio, and each moon has its own music. Nothing here cost any credits.

## What you hear

- **The hunter** says its line at the start of a round, a few words in a fight (when it kills the ship it was after, finds the domes, loses its whole wave or gets past), and its last words if it wins.
- **Ships** call over a radio during a fight. They also speak when they come out of the vault, and in the report. Nobody is aboard, so they talk like machines with a job.
- A fight gets six calls at most, with at least 4.5 seconds between them. The more important line wins. Nobody speaks at 4x speed.
- Everything else in the mix drops while someone talks. Fight calls have subtitles.
- **Moons**: Enceladus keeps its old score. Mimas, Tethys, Dione, Rhea, Titan, Hyperion, Iapetus and Phoebe each have their own chords, tune and fight rhythm. On the war map every moon chimes at its real orbital period.

Settings has a Voices slider and a Subtitles switch.

## The voices

| Who | Voice | Pace |
| --- | --- | --- |
| Hunter | Two women's voices mixed, one nearly a whisper, slowed, with the same metallic ring as its guns | slow |
| Corvette | Light and quick | fast |
| Destroyer | Dry and clerical | even |
| Cruiser | Calm | even |
| Battleship | Older, unhurried | slow |
| Titan | The deepest | slowest |

They come from Kokoro, a free speech model (Apache 2.0). The cast is in `tools/voice-cast.json`.

## Where things are

- `src/voice/lines.js`: radio calls and the hunter's fight lines. Edit words here.
- `src/voice/radio.js`: who speaks and when. **Set `ON` to false to leave out every voice and subtitle.**
- `src/voice/fx.js`: the radio and hunter sound. `src/voice/speech.js`: finds and plays recordings.
- `src/voice/score.js`: the moons' music. `sound.moon(id)` picks a moon, and `sound.setMood('map')` plays the war map. A run with no moon set plays Enceladus.
- `art/voice/voices.bin` and `src/voice/index.json`: 438 recordings, 17 minutes.
- `tools/voices.py`: records, packs and checks. `--from FOLDER` packs recordings made elsewhere, so bought voices need no code.

A recording is found by its words. If a line is edited, or a new ship is added, it is shown and not heard until `tools/voices.py` is run again.

## Checked

- Speech recognition read back 433 of 438 clips. The other five are the hunter saying Write-Off, Sunk Cost, Lien Holder and Amortiser, and the Titan's "One.". The free voice slurs those endings, and re-recording didn't fix it. The words are on screen.
- 60 lines played through the radio effect over a fight: all understood.
- All nine moons and the map: no clipping (peak 0.77 at most), and 87 to 96% of the energy is where a phone speaker can play it.
- All nine test suites pass, with 10 new checks in `test-voice.mjs`.
- In a browser at phone size, with no page errors: a saved run and settings from before this branch, continued into the Grave Bell fight; a lost ending on Iapetus; and a won ending with the recordings taken out of the page, where only the subtitles showed.

## Not checked

Nobody has listened to it by ear, and it hasn't been on a real phone.

## To watch

- The recordings add 3.4 MB to the page (14.9 MB in all). They arrive last, after all the art. `RATE` in `tools/voices.py` trades size for quality.
- Awaiting Will: the cast, the new radio calls and the hunter's new fight lines.
