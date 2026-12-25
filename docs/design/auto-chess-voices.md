# Auto-chess: voices and a score for every moon

Branch `claude/voices-and-score`, 25 Dec 2026, off main d97bcbe. The hunter speaks, ships answer over the radio, and each moon has its own music. Will chose the hunter's voice from ten auditions; recording it used 178 Creative Claw credits, and the auditions 19. Everything else was free.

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
| Hunter | Acted, in a voice designed for Orbit: low, patient, ageless, with the same metallic ring as its guns | slow |
| Corvette | Light and quick | fast |
| Destroyer | Dry and clerical | even |
| Cruiser | Calm | even |
| Battleship | Older, unhurried | slow |
| Titan | The deepest | slowest |

The ships come from Kokoro, a free speech model (Apache 2.0). The cast is in `tools/voice-cast.json`.

The hunter is ElevenLabs v4 through Creative Claw, where the voice is saved as the Character "The Hunter". Settings: stability 1, similarity 1, the direction `[low, flat voice, very slow and patient]`, an ellipsis between sentences and a blank line between lines. Record about 20 lines at a time (24 credits), because each request rounds up to a whole credit. Cut them apart, play them back at 0.93 speed to match the audition, name each file by its key from `tools/voice-script.mjs`, and pack them with `--from`. `voices.py` never fills in a hunter line with a free voice; it lists it as missing.

## Where things are

- `src/voice/lines.js`: radio calls and the hunter's fight lines. Edit words here.
- `src/voice/radio.js`: who speaks and when. **Set `ON` to false to leave out every voice and subtitle.**
- `src/voice/fx.js`: the radio and hunter sound. `src/voice/speech.js`: finds and plays recordings.
- `src/voice/score.js`: the moons' music. `sound.moon(id)` picks a moon, and `sound.setMood('map')` plays the war map. A run with no moon set plays Enceladus.
- `art/voice/voices.bin` and `src/voice/index.json`: 438 recordings, 17 minutes.
- `tools/voices.py`: records, packs and checks. `--from FOLDER` packs recordings made elsewhere, so bought voices need no code.

A recording is found by its words. If a line is edited, or a new ship is added, it is shown and not heard until `tools/voices.py` is run again.

## Checked

- Speech recognition read back 171 of the hunter's 174 clips. The other three are "Write-Off" (heard as "right off"), "Bearer Bond" and an extra word after "I remember", which reads correctly in the whole line. For the ships it was 263 of 264; the Titan's "One." was misheard.
- All 13 hunter lines that name a ship, spliced and played over a fight: understood.
- 60 lines, before the hunter was recast, played through the radio effect over a fight: all understood.
- All nine moons and the map: no clipping (peak 0.77 at most), and 87 to 96% of the energy is where a phone speaker can play it.
- All nine test suites pass, with 10 new checks in `test-voice.mjs`.
- In a browser at phone size, with no page errors: a saved run and settings from before this branch, continued into the Grave Bell fight; a lost ending on Iapetus; and a won ending with the recordings taken out of the page, where only the subtitles showed.

## Not checked

Nobody has listened to it by ear, and it hasn't been on a real phone.

## To watch

- The recordings add 3.4 MB to the page (14.9 MB in all). They arrive last, after all the art. `RATE` in `tools/voices.py` trades size for quality.
- Awaiting Will: the ships' voices, the new radio calls and the hunter's new fight lines.
