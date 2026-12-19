# ORBIT — Real-Time With Pause Prototypes (`prototypes/realtime/`)

Rebuilt from `prototypes/battle-arena-gemini-v2.html` and the three supporting phone screens (`battle-hud.html`, `deduction-map.html`, `shadow-market.html`) onto ORBIT's **Real-Time With Pause (RTWP)** model.

Open [index.html](index.html) or any individual HTML file directly in a browser — no build step, server, or external CDN required.

## Screens Included

- **[index.html](index.html)** — Launcher hub connecting all four rebuilt screens.
- **[battle-arena.html](battle-arena.html)** — Full interactive 3D Open-Space + Polar Altitude Deck Slice RTWP battle prototype (fixed 20 Hz simulation, 60 fps WebGL nebula skybox, desktop + 9:16 phone layout toggle, 3 playable 4v4 Saturn scenarios).
- **[battle-hud.html](battle-hud.html)** — 390×844 mobile portrait RTWP Battle HUD with live monthly clock, pause/speed controls, clickable AI hull cards, optical link occlusion toggle, and paused tactical orders.
- **[deduction-map.html](deduction-map.html)** — 390×844 live Mars–Neptune passive listening scope with continuous monthly contact drift, auto-pause on Saturn entry, pinned approach lanes, dated 2240 memory overlay, and targeted active ping.
- **[shadow-market.html](shadow-market.html)** — 390×844 continuous monthly ledger (Capital, Mass, Veil), live lunar-vault directive queue (pause-friendly), and Custodian dispatches (`EVT_001–009`).

## Key Changes from Turn-Based Cycles to RTWP

1. **Live Calendar Clock in Months (`JAN 2126` onward)**
   - Every screen runs on a continuous monthly calendar (`JAN 2126 · M01`, day progress bar, monthly pulses) rather than discrete turn-based cycles.
   - In battle (`1×` speed), 1 real second = 1 orbital day (30 s = 1 month), so a 2.5-minute Saturn engagement spans ~5 months while Enceladus orbits visibly across laser sightlines.
   - Speed presets: **Pause (`Space`)**, **`1×`**, **`2×`**, **`4×`**, plus optional **Auto-Pause** triggers (Hull < 35%, Enceladus/Saturn Laser LOS break, Remora latch, Listener ≥ 75%).

2. **Orders Issued While Paused (Respecting Hull-Family Lore)**
   - Click any hull (in 3D, Polar Deck Slice, or the Fleet Roster) while **paused** or **live** to plot 3D waypoints on the selected altitude deck (`+1 HIGH`, `0 ECLIPTIC`, `-1 SUB`), assign **Focus Fire** targets, switch tactical stances (`INTERCEPT`, `ORBIT / FLANK`, `HOLD RELAY`, `EVADE / KITE`), queue **Active Pings**, or **Scuttle** a Remora-latched hull.
   - **OpticalLink** (`OL-1`) obeys paused orders instantly while laser-linked to the relay TapeHull (`TH-1`); if Enceladus or Saturn severs the beam, orders queue cleanly until line of sight returns. Move TH-1 to restore the link.
   - **TapeHulls** (`TH-1` relay, `TH-2`, `TH-3`) take silent initial courses before unpausing. Once the fight starts, `TH-2` and `TH-3` each get **one** 6-second **Optical Drum Re-Cut** per fight, sent from TH-1 and logged in our own emissions (the campaign's Drum Compression rule).
   - **NeuralSwarm** (`+ NeuralSwarm` toggle, `NS-1`) responds instantly anywhere with no LOS constraint, logging continuous `40 GHz Neural Mesh` traffic.

3. **Harder 2–3 Minute Battles with Real Hull-Loss Risk**
   - In v2, 4 ships (~40 DPS) wiped 4 parasites (318 total HP) in ~10 seconds with zero losses.
   - Rebalanced into a 20 Hz RTWP combat model with obsidian carapace mitigation, agile-scout evasion, coordinated Tick focus fire on fragile OpticalLinks, armour-drilling Remoras (exposed 1.65× to allied fire while latched), and defensive Listener gravitational shear pulses.
   - Headless 20 Hz benchmarks (4 AI hulls vs 4 parasites at `1×` speed):
     - **B-Ring Incursion (4v4):** `135–167 s` (`2m 15s – 2m 47s`, `4.5–5.6 months`). Hands-off play loses 1 hull (with another battered to 16% HP) and leaks an escape; pausing to clear Enceladus shadow and focus fire secures 4/4 kills with the most pressured hull surviving at just 5% HP.
     - **Missing Star (4v4 w/ Cloaked Shade):** `133–157 s` (`2m 13s – 2m 37s`, `4.4–5.2 months`), 1 hull lost across both passive and active-ping runs.
     - **Fracture Choir (4v4 w/ Schism):** `156–171 s` (`2m 36s – 2m 51s`, `5.2–5.7 months`), 1 hull lost; failing to overkill the Schism splits it into 3 fleeing Ticklings.

## Rules Compliance

- **100% AI-Run Armada:** Sealed robotic hulls only — zero cockpits, windows, or human crew references anywhere.
- **No Attention Numbers:** Cosmic Attention never appears as a number, delta, gauge, bar, or probability anywhere in the UI, tooltips, or debriefs. Players see only their own emissions (active pings, laser links, drum re-cuts, neural mesh, loud burns) and factual battle records.
- **Art & Spelling:** Sun-faded 1970s paperback palette from `docs/art/STYLE_GUIDE.md`, zero cubes/voxels/blocky grids, Australian English throughout player-facing copy.


## Fleet aligned with the campaign (Claude, 19 Dec 2026)

The arena and phone HUD now use the browser campaign's fleet: TapeHulls TH-1 (relay), TH-2 and TH-3, OpticalLink OL-1, and NeuralSwarm NS-1, replacing Ark Flagship, Rail-Freighter, Prism Relay Carrier, Laser Interceptor and Synapse Choir. TH-3 takes the Prism Carrier's slot with TapeHull stats, so the relay bounce is gone and TH-1 is the only relay, as in the campaign. TapeHulls get one drum re-cut per fight. Played headless with no orders after the change: B-Ring 4/4 destroyed with OL-1 lost; Missing Star 3/4 with OL-1 lost and 1 escape; Fracture Choir 4/7 with OL-1 lost and 3 escapes. Shade and Schism parasites are still Gemini's and are not in the campaign.
