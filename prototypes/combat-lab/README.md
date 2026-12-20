# ORBIT / Combat Laboratory / Batch 01

**Experimental browser rules. Not a Unity port, canonical ruleset or integration approval.**

Open `index.html` from this directory or serve the directory over HTTP. No installation, CDN, art download or network request is required by the application. To create one portable file:

```sh
node build.cjs
# Open standalone.html in a browser.
```

Select **Watch** for a 54-second guided demonstration. Its first two scenes compare **Polar Pincer** and **Equator Picket**, both against **Layered Screen**, with the same stock six hulls, seed **42**, clear sensors and automatic combat. This is a new lab fixture, NOT a test of the original Polar Silence simulation. The review MP4 records these two openings, not the entire tour.

## Play

Setup selects your formation, opposing formation, seed, sensor conditions and automatic/two-order mode. Select a hull and one of four shells, then tap the shell to place it before Engage. Drag or use I/J/K/L to rotate; pinch/scroll to zoom. Space pauses; 1–4 select shells. Low is the lab label for radius 16; Ecliptic 24, High 34, Far 48. Deployment snaps to five degrees for experimentation; it is not an approved replacement for the canonical staging lattice.

Auto uses role behaviour. Hold explicitly remains at its station. North/South follow a polar route at the chosen shell; Ambush delays action eight seconds. Weapons select known targets automatically. The moon blocks sensors, weapons and links on both sides. Losing command contact leaves existing orders and local sensors running.

Pure automatic locks orders after Engage; pausing still permits inspection. Two tactical orders gives **each side two changes**, including deck changes. Pause, select a hull, target shell and order. A queued order waits until a subsequent linked tick; movement then accelerates, rather than teleporting. The opposing policy is intentionally simple, not an expert bot. Export writes a replay JSON. `Next / hunter remembers` records observed habits; Reset does not advance memory. Memory persists only where browser storage is allowed.

The vault has eight individually identified hulls, six deployment slots and a 24-Flux cap. There are no shops, merges, stars or role-count bonuses. Refits consume Flux and change hardware, capability and drawbacks. Persistent salvage, repair costs and a campaign economy are not implemented.

## Reproduce

Node 22 was used. No npm packages are required for the engine tests.

```sh
node build.cjs
node tests/test-simulation.cjs
node tests/sweep.cjs clear
node tests/sweep.cjs haze
node tests/sweep.cjs long
node tests/sweep.cjs diagnostics
node tests/replay.cjs exported-battle.json
```

Clear/haze each use eight listed seeds; long-watch uses two: **648 automatic cases**. Diagnostics add **36 automatic/limited pairs** and **60 symmetric feature-ablation cases**. This is a deterministic coverage sweep, not a statistical estimate of human win rates. Seed varies a declared symmetric sensor multiplier, not hit rolls. `tests/browser-check.py` uses Python Playwright and Chromium; the runtime path can be adjusted locally. It renders supplied HTML bytes, not an external website. Source and result files are included in the private review archive. `review/test-results.json` identifies the tested standalone SHA-256.

## Boundaries

Twenty-hertz JS simulation, simultaneous damage, quantised positions, accelerated spherical-shell steering. No Keplerian orbital physics, no physical hull collision solver and no Unity fixed-point parity. Hidden enemy coordinates are not supplied to the normal contact renderer; the engine remains an inspectable laboratory, not a tamper-proof client. Safari, physical devices and Unity remain untested. The procedural visual treatment is a functional industrial scaffold, not finished mission-photography art.

Only this new `prototypes/combat-lab/` directory belongs to the experiment. Main, existing Polar Silence files, Claude's active work, canonical design and sharing settings are not modified.
