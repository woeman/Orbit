# Launch kit

Everything for the trailer, the store pages and the phone apps. Nothing here changes the game, signs an app or sends anything to a store.

## Film it again after the game changes

Needs Node 22, ffmpeg, Google Chrome and Playwright (set `CHROME` and `PLAYWRIGHT` if they live elsewhere). Build the game first, then:

```
cd launch/capture
node make.mjs trailer            # out/orbit-trailer-1080p.mp4, 1920x1080
node make.mjs preview            # out/orbit-app-preview-886x1920.mp4, Apple's size
node stills.mjs                  # store/screenshots, all four sizes
node ../store/feature.mjs        # Google Play's banner
```

- `PAGE=/path/to/another-build.html` films a different build, such as a test version.
- `--draft` makes a quick rough cut. `--only w-title,w-bell` remakes chosen clips.
- Clips are kept until the game, the scripts or that cut change, so a second run is quick.
- `cuts.mjs` is the edit: every shot, its words and its fight. Shots are tied to moments (the launch, a boss's second act, the last kill), not to seconds, and each has spare fights to try. If a balance change moves things, the film looks for the moment again.
- A shot can start in the campaign (`camp`, `path`, `route`), and `say` plays one of the hunter's recorded lines with its words on screen. `voice.mjs` finds the recording, so the line must exist in the game.
- `score.mjs` makes the sound from the game's own synth, using what the game really played in each shot.
- Look at the results afterwards. A script can't tell whether a shot is still a good one.

## The phone apps

`app/` wraps the built game with Capacitor 8. It loads nothing from the internet.

```
cd launch/app
npm ci && npm run sync           # puts the built game into both projects
node test-shell.mjs              # checks saves, privacy page, back button and vibration
```

GitHub builds both apps on every push to `claude/launch-kit*` that touches `app/` (`.github/workflows/orbit-app.yml`). The Android test app is attached to each run as `orbit-android`.

- The app ID `io.github.woeman.orbit` is provisional. It can't change after the first upload to a store.
- A signed Android release reads `ORBIT_KEYSTORE`, `ORBIT_KEYSTORE_PASSWORD`, `ORBIT_KEY_ALIAS` and `ORBIT_KEY_PASSWORD`. Never commit a keystore.
- An iPhone release needs an Apple Developer account and Xcode 26.

## The store pages

`store/listing.mjs` holds the words, and `node listing.mjs` checks their lengths. `store/privacy-policy.html` still needs a support address where it says SUPPORT-EMAIL-GOES-HERE. The same policy appears inside the app.
