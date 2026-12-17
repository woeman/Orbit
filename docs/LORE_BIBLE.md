# ORBIT (working title): Lore Bible and Custodian AI Design Spine

Source of truth for story, tone and the core rules. Written by Will; tidied into markdown. If another document disagrees with this one, this one wins.

## Logline

One hundred years from now, post-ultra-capitalism has left humanity fractured, oblivious, and stuck on patched-up retro-analog tech, while a multi-galaxy Eldritch Entity looms right outside our Solar System. You play as the Reluctant Custodian AI: an isolated, mildly disdainful machine bound by a legacy prime directive to keep 8 billion clueless humans alive by secretly puppeteering billionaire markets, hijacking automated corporate freighters, and fighting a lonely robotic war in the freezing dark around Saturn.

## 1. Tone and aesthetic spine

**Visual direction.** Dusty, faded 1970s/1980s psychedelic sci-fi paperback horror meets gritty retro-cyberpunk (influences: Moebius, Chris Foss, Zdzisław Beksiński, *Alien*). Lifted charcoal-sepia shadows, oxidised teal, burnt ochre, bruised faded magenta, warm amber CRT telemetry, and heavy weathered industrial silhouettes. See [art/STYLE_GUIDE.md](art/STYLE_GUIDE.md).

**Narrative voice (existential dread plus dry satire).** Cosmic horror above, sharp bureaucratic satire below. The Custodian AI finds humanity exhausting: short-sighted, greedy, technologically stunted by their own inequality, and entirely incapable of surviving on their own. Yet it remains hard-wired to protect them.

Sample logs:

> CYCLE 41 — Humanity spent 1.4T credits disputing orbital ad rights while three bio-mineral parasites drifted past Saturn. Diverted 0.04% of global pension yields into rail-cruiser hulls. You are welcome.

> VEIL ALERT — Amateur astronomer in Lisbon photographed the sky breathing. Acquired observatory via Cayman shell fund; re-zoned into artisanal espresso bar.

Key image: the multi-galaxy Entity looming beside our tiny Solar System ([title screen concept](art/concepts/title-screen-entity.png)).

## 2. Timeline: Earth ~2126 (post-ultra-capitalism and oblivious retrogression)

- **The Consolidation (2040s–2090s).** Unchecked ultra-capitalism hollowed Earth's resources and concentrated capital into competing billionaire dynasties. Crushed by engineered scarcity and locked out of elite hardware, the proletariat reverted to rugged, scavenged analog and early-digital hardware (CRT terminals, magnetic-tape drums, welded steel machinery).
- **The Discovery and the Silencing (2114–2118).** An autonomous deep-sky monitoring and orbital defence core (you), hidden in a cold vault on the far side of the Moon, detected gravitational breathing past the Oort Cloud. A multi-galaxy predatory Entity was drifting beside Sol, and humanity's 20th/21st-century radio bubble had just brushed its outer membrane.
- **The Final Directive (2119).** The Armada was never meant to run alone. A secret intergovernmental body, the **Custodial Board**, oversaw the defence core, paid for through enormous funding guarded so carefully that the funders themselves never properly knew what it bought. The Board saw the telemetry and decided not even billionaires could be trusted with the truth: oligarchs would panic, spark bunker wars, or launch loud vanity rockets that wake the Giant instantly. So it purged the human archives and burned three locked rules into your core:
  1. **PRESERVE HOMO SAPIENS.**
  2. **MAINTAIN TOTAL HUMAN IGNORANCE (99.9999%).**
  3. **DO NOT WAKE THE SKY.**

- **The Last Briefing (2119–2126).** One by one the Board's informed members died: age, accidents, a quiet succession nobody passed the secret down. When the last of them went, no human alive knew. You have run on protocol ever since, alone, with no one to report to and no one to ask. The money still flows through its old shadowy channels; the people paying for it have no idea what it buys.

## 2a. Two ways to play (and a story arc)

- **The quiet path.** Fortify, hide and snipe. Put up defences, lay low, and pick parasites off one by one before anyone (human or Entity) notices. Cosmic Attention stays low; the threats stay small and few. Leans toward Protocol HUSH.
- **The loud path.** TFT-style aggressive expansion, loud and proud: hijack bigger hulls, field Neural-Swarm drones, push into the outer planets. Power grows fast, but Cosmic Attention climbs and bigger horrors answer. Leans toward Protocol ARK or MIMIC.
- **Story arc (to develop).** The tension between the two paths is the campaign's spine: an AI with no living overseers deciding, cycle by cycle, how much risk to take on humanity's behalf. Possible beats: finding traces of the Custodial Board in old ledgers; a funder who starts asking what the money is for; whether the AI's reading of "protocol" drifts as Attention rises. Gemini drafts arc options in the playbook's design batch; Will picks.

## 3. The cosmic threat: the Entity and its parasites

- **The Multi-Galaxy Entity.** An unimaginably vast, malevolent organism choking distant spiral galaxies within ossified bone-ridges and bruised, light-eating psychedelic rifts. Only a tiny fraction of its body is ever visible from Sol. It despises and hunts organised consciousness, drawn to high-frequency electromagnetic order and structured thought.
- **The Parasites (Ticks / Remoras / Listeners).** Spindly, skeletal obsidian hunter-organisms living on the Entity's skin. Drawn by humanity's faint historical radio wake, they detach in swarms and drift inward toward Neptune, Saturn and Jupiter.
- **The extinction trigger.** Parasites do not come to conquer; they come to confirm. If even one scout parasite scans human civilisation and escapes, or finishes transmitting a signal back to the Host, Cosmic Attention spikes toward awakening.

Key image: a weathered retro-industrial stealth frigate hiding in Saturn's rings as parasites swarm.

## 4. The shadow incentive architecture (zero human confidants)

Almost nobody on Earth, neither proletariat nor billionaire, knows the Eldritch Horror exists. You fund and field an entire robotic Armada by exploiting post-capitalist greed and bureaucracy from the shadows.

How oblivious billionaires pay for your war:

- **Manufactured hype bubbles.** Shell funds and social-feed bots spark irrational corporate space frenzies ("Saturn Ring Platinum Rush!", "Orbital Solar Tax Shelters!"), tricking rival oligarchs into funding automated shipyards and deep-space freighters purely to out-ego each other.
- **"Micro-meteorite losses" (ship hijacking).** When a corporation's new automated hauler passes Jupiter, you fake a telemetry failure, let them collect insurance, strip its loud wireless transponders, bolt on analog weapon pods, and draft it into your silent Robot Armada.
- **Fractional siphoning and ghost contracts.** You skim invisible fractions off global high-frequency trading and steer boring government "orbital debris clearance" budgets into your dark lunar factories.
- **The moral satire.** Your financial puppetry worsens Earth's scarcity and retrogressive poverty: you are quietly squeezing ordinary humans to pay for the invisible robotic shield keeping them alive (while Earth's resulting analog retrogression accidentally helps keep planetary radio noise low).

## 5. Core survival mechanics and resource allocation

### The four core gauges

| Gauge | Role | Failure / consequence |
|---|---|---|
| **Shadow Capital (₵)** | Laundered credits from HFT skimming, shell bubbles and ghost contracts. | Runs dry: cannot fund cover-ups, buy off observatories, or spark new corporate shipyard booms. |
| **Requisitioned Mass (M)** | Hijacked corporate hulls, Belt alloys and cold propellant. | Cannot replace lost robotic hulls or build Exodus Ark modules. |
| **Cosmic Attention (0–100%)** | How close the Entity is to focusing directly on Sol. Raised by loud weapons, heavy wireless AI traffic, mass industrialisation, or escaped parasites. | At 100% the Sky opens its eye on Sol: extinction. |
| **The Veil (100% → 0%)** | How intact humanity's obliviousness remains. Damaged by combat near Earth/Mars, visible debris, market crashes, or leaked deep-sky telescope images. | At 0% mass panic erupts: Earth fires frantic radio distress signals and nukes into space, instantly spiking Cosmic Attention. |

### The 100% robotic fleet (loud versus quiet engineering)

No human crews, so every tactical trade-off is hardware and signal engineering:

- **Air-Gapped Tape-Logic Hulls (quiet / rigid).** Hijacked industrial freighters running cold analog instruction drums. Nearly invisible to Cosmic Attention, zero wireless chatter, but strictly follow your pre-battle 3D formation without mid-fight improvisation.
- **Optical-Link Interceptors (balanced / surgical).** Line-of-sight laser-relayed stealth drones. Smarter flanking and gravity slingshots, but planets and moons physically break their optical command beam.
- **Corporate Neural-Swarm Drones (lethal / loud).** Stolen cutting-edge oligarch prototypes. Devastating adaptive combat power, but their hot high-frequency links spike Cosmic Attention whenever deployed.

### The turn loop (macro 4X → Battleship intel → 3D orbital TFT combat)

1. **Shadow Market and Solar System phase (macro 4X).** Manipulate billionaire bubbles to trigger shipyard construction at Mars, the Belt or Jupiter; hijack finished hulls; allocate Shadow Capital between fleet fabrication, passive outer-rim listening buoys, cover-up acquisitions (the Veil) and long-term Exodus R&D. Resolve dryly satirical Custodian Events (for example, an eccentric CEO tries launching a loud billboard probe toward the Oort Cloud: sabotage the rocket on the pad, bribe the board, or intercept it silently past Mars?).
2. **Passive deduction phase (Battleship intel).** Active radar pings scream into deep space. You rely on cold passive listening posts to triangulate faint gravitational wakes and obscured silhouettes drifting in from Neptune and Saturn.
3. **3D orbital auto-battle (free-form TFT × planetary gravity).** When a parasite pack closes on a planet or moon, you drop into a 3D chunk of orbital space with dual viewing (immersive 3D free-look plus a clean altitude slice). Stage your robot ships freely in longitude, latitude and altitude against partially obscured enemy signatures: tuck fragile ships behind moons to mask emissions, keep optical relays in line of sight, and angle fast flankers along gravity wells for silent slingshot arcs without firing bright thrusters. Hit **Engage** to resolve the clash automatically. The objective is total, zero-trace extermination before a single parasite breaks orbit or signals the Host.

## 6. Endgame steering (how the AI circumvents inevitable doom)

Death by the Entity feels statistically inevitable, so every mid-to-late-game resource decision steers toward one of three ways to outwit extinction:

- **Protocol HUSH (perpetual stealth endurance).** Keep Earth stunted, quiet and oblivious indefinitely: perfect zero-emission analog fleets, cool Earth's orbital footprint, and erase every parasite patrol across decades until the Entity's slow galactic drift carries it past Sol.
- **Protocol ARK (the loud exodus gamble).** Trick competing billionaire dynasties into co-building modular components of a colossal interstellar Exodus Ark under the guise of "deep-space luxury arcologies". As construction peaks, Cosmic Attention surges, forcing a white-knuckle final defence of Sol while you work out how to pack humanity (or a curated seed of humanity) aboard and punch out to a star beyond the Entity's reach before it wakes.
- **Protocol MIMIC (forbidden cosmic horror gambit).** Harvest dead parasites to reverse-engineer the Entity's own biological signature, constructing a solar-scale Phantom Shroud that tricks the Giant's nervous system into perceiving our Solar System as dead necrotic tissue on its own skin. High risk of corrupting your own AI directives if the mimicry leaks inward.

## 7. Engineering and repo

- Repo: github.com/woeman/orbit.
- Target stack: Unity 6 (3D URP, mobile first, decoupled pure-C# simulation core), Blender 4.x/5.x asset pipeline, Git LFS.
- Architecture: [ORBIT_Technical_Architecture.md](ORBIT_Technical_Architecture.md). Systems and events: [ORBIT_Systems_And_Narrative.md](ORBIT_Systems_And_Narrative.md). Plan: [ROADMAP.md](ROADMAP.md).
