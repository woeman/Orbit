# Orbit review archive

Start with [the review](REVIEW.md), [the session log](PLAYTHROUGH.md) or [the campaign contact sheet](screenshots/Campaign.jpg).

## What to open

| File | Contents |
| --- | --- |
| [Orbit-Replay.mp4](Orbit-Replay.mp4) | The 2 minute 11.5 second tactical reconstruction. The rewind is at 00:20. The gold trail follows OL-1. |
| [Orbit-Fieldbook.pdf](Orbit-Fieldbook.pdf) | Nine pages of art, tactics, balance results and a proposed five-minute opening. |
| [prototype.html](prototype.html) and [demo.mp4](demo.mp4) | Four Levels, an early interactive placement study and its 24-second preview. The four decks are Sub, Ecliptic, High and Far. |
| [Orbit-Flight.html](Orbit-Flight.html) and [Orbit-Flight.mp4](Orbit-Flight.mp4) | The earlier galaxy-to-fleet flight and its 42-second tour. This version has one placement plane. |

Download either HTML file and open it in a browser. Each contains its own assets. In Four Levels, use Side to select height and Top to choose a square. For a first-wave solution, move OL-1 from C2 High to C2 Far and TH-3 from B3 Sub to B3 Ecliptic. Press **Resume**. Press Space to pause and resume at any time. In Flight, use the pause icon or Space. Press T for a guided tour.

## Scope of the evidence

- The tested engine was [campaign.js at 2735351](https://github.com/woeman/Orbit/blob/2735351c0e9f5e5b52a78ef33584f145f84c95c0/prototypes/claude-two-cycle/campaign.js). The review branch starts from [main at afcddfb](https://github.com/woeman/Orbit/commit/afcddfb348824b51b47e311255d7fc08e37df9f8). The campaign code and the two experiments are separate.
- I issued campaign commands directly to the simulation. [Campaign images](screenshots/campaign/) and the replay reconstruct the run from its recorded positions and events. They do not show the original campaign interface. [Flight](screenshots/flight/) and [board](screenshots/board/) images show the two prototype interfaces.
- Four Levels is a five-wave exercise on a 4 × 3 × 4 grid. It exposes incoming routes and restricts firing to the same level. The full campaign uses orbital stations, hidden approaches and its own combat rules.
- The original Flight ran in a browser with software fallback. I tested the revised controls in the native renderer with simulated input. I also checked rendered views and tested board picking across 1,536 combinations of cell, angle and viewport. Portrait images are simulated viewports. Touch, performance and camera feel on a physical phone remain untested.
- The first five [art studies](art/) correspond to the fieldbook. The [second set](art/concepts/) contains all six PNGs from Orbit-Concepts.zip. Use [04-Remora.png](art/concepts/04-Remora.png) for the corrected firing direction. The earlier [draft](art/drafts/Remora-v1.png) is retained for comparison.

## Reproduce the results

Use Node.js with the tested campaign module. From the repository root, with the tested commit available locally, run the following commands. They read the module from Git without switching branches.

```sh
workdir=$(mktemp -d)
git show 2735351c0e9f5e5b52a78ef33584f145f84c95c0:prototypes/claude-two-cycle/campaign.js > "$workdir/campaign.cjs"
node chatgpt-review/data/verify.cjs "$workdir/campaign.cjs" --sweep
```

If the commit is absent locally, download the linked campaign module at that revision and pass its path to the script. Omit `--sweep` for the quick checks.

- [Direct opening](data/seed-5-direct.json) and [winning log](data/seed-5.json) store tick-stamped orders at 20 ticks per second. The winning log starts from scratch with the changed order. The failed attempt is separate.
- [Final state](data/seed-5-result.json) includes the alerts and combat reports. Use `runCampaign` to resolve the ending. Stopping at tick 9,000 with `runLog` leaves the end check pending. Month 31, day 1 is the boundary after 30 completed months.
- [Balance results](data/balance.json) cover three sets of 100 trials. [The engine’s own checks](data/engine-checks.txt) include a different 30-seed sweep.
- [Replay chapters](data/replay-chapters.json) map film start and duration (`t`, `d`) to simulation times (`at`, `end`) in seconds. The [track archive](data/replay-tracks.zip) contains the first attempt in `tracks0.json`, the winning attempt in `tracks1.json` and the audio event times in `cues.json`.

## Media preparation

The updated concept art and interactive studies show an autonomous armada. The Interceptor uses a tracking mirror and a sealed hull. The Freighter has a plated nose and an offset sensor. Both interactive studies support real time with pause. The fieldbook retains all nine pages and the original playthrough text. The archive keeps the campaign evidence and balance data intact.

GitHub uses compressed video and PDF editions. The review folder’s local `.gitattributes` stores these files directly in Git.
