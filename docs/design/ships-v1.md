# ORBIT Ship Classes v1

Nine fully robotic ship classes defined in [ships.json](../../data/ships/ships.json) across three engineering families (`TapeHull`, `OpticalLink`, `NeuralSwarm`), matching `ShipClassDef` in [ORBIT_Technical_Architecture.md](../ORBIT_Technical_Architecture.md) section 3. Every vessel is unmanned and visually painted in sun-faded 1970s industrial sci-fi tones—oxidised teal over scuffed rust, burnt-ochre hazard stripes, rounded pressure tanks, smooth welded fairings, and riveted plates, never blocky or cuboidal.

---

## Air-Gapped Tape-Logic Hulls (`TapeHull` · `ATT +0` · Rigid Formation)

### 1. Ark Flagship (`HULL_TAPE_ARK_FLAGSHIP` · `King`)
Originally a deep-orbit cryogenics command barge built by Orpheon Logistics and written off in a fabricated solar-storm claim above Jupiter, the Ark Flagship is the sole `King` class in the Armada. It advances one step in any 3D direction during staging, carries the stabilised optical mirror mast that relays line-of-sight orders to `OpticalLink` escorts, and anchors quiet battles with twin cold-rail broadsides while emitting zero wireless traffic. Visually it is a long, curved cylinder of oxidised teal armour plates banded with weathered ochre hazard rings, twin cylindrical coolant drums tucked beneath its keel, and a brass-rimmed optical cupola gleaming softly at the bow.

### 2. Rail-Freighter (`HULL_TAPE_FREIGHTER` · `Rook`)
Converted from a Sundry Heavy Industries belt ore hauler stripped of transponders and refitted with ferric-tape instruction drums, the Rail-Freighter is the quiet fleet's workhorse `Rook`. It stages along straight 3D axes—including vertical altitude drops—gains slingshot momentum leaving gravity wells, and fires heavy, synchronised spinal slugs that punch straight through Remora shells and overkill Schisms before they can split; once Engage is pressed, it obeys its pre-cut tape drum blindly without improvising. Visually it wears a broad, lozenge-shaped hull of flaking teal paint and patched steel blisters, with a smooth twin-barrel rail spine running from nose to stern and pale cream stencil numerals down its flanks.

### 3. Ring Picket (`HULL_TAPE_PICKET` · `Knight`)
Cobbled together from a Morrow-Bligh Consolidated ice-harvesting tug lost in Saturn's B ring, the Ring Picket is a cold-gas `Knight` capable of sudden L-shaped staging hops and altitude deck shifts. It leaps into parasite escape vectors before battle begins, sweeping fast Ticks and Ticklings with rapid rotary shrapnel while its wide passive acoustic vanes help flush cloaked Shades without touching the Attention dial. Visually it resembles a stout, rounded diving bell grafted to curved thruster bells and copper-tinted hydrophone fins, its patched teal carapace scorched ochre around the cold-gas vents.

---

## Optical-Link Interceptors (`OpticalLink` · `ATT +1` · Line-of-Sight Adaptive)

### 4. Laser Interceptor (`HULL_OPTICAL_INTERCEPTOR` · `Knight`)
Repurposed from a Dravenport Freight priority courier skiff, the Laser Interceptor is an agile `Knight` hunter that flanks around moons and swings through gravity slingshots to catch fleeing scouts. While an unobstructed laser beam connects its dorsal prism to the Ark Flagship, it dynamically retargets and tracks evading parasites with crisp hitscan mirror pulses; if Saturn or a moon slips across its beam, it goes mute and coasts along its last heading until line of sight clears. Visually it has a sleek, dart-like painted fuselage tapering to rounded aerodynamic nacelles, oxidised teal skin faded to warm cream along the leading edges, and an amber-tinted optical dome nested between twin radiator vanes.

### 5. Prism Relay Carrier (`HULL_OPTICAL_PRISM_CARRIER` · `Bishop`)
Requisitioned from an Aurelian Vantage deep-space mineral survey sloop, the Prism Relay Carrier moves along 3D diagonals (`Bishop`) to sweep wide passive sensor cones across Saturn's rings and snipe stationary Listeners before their 40-second transmission finishes. It pairs a long-aperture coherent beam with short-range mirror skiff pods, demanding careful altitude staging so its laser uplink never dips behind a moon during critical bursts. Visually it is a graceful, spindle-shaped vessel ringed by three smooth concentric optical dishes, painted in dusty teal and faded bone cream with brushed burnt-ochre trim around its skiff bays.

### 6. Grav-Sling Frigate (`HULL_OPTICAL_SLINGSHOTTER` · `Rook`)
Built on the reinforced spine of an Orpheon fast propellant tanker, the Grav-Sling Frigate is an optical-relayed `Rook` tuned to ride planetary gravity wells at high velocity without flaring hot main thrusters. It accelerates along straight corridors past Saturn's rim and delivers heavy twin sabot salvos into armoured Broods or Remoras, trading raw TapeHull durability for surgical mobility so long as its relay beam stays unbroken. Visually it looks like an elongated, tapered fuel lance wrapped in curved thermal blankets, faded teal forward fairings, ochre warning chevrons, and twin smooth magnetic rails slung cleanly beneath its belly.

---

## Corporate Neural-Swarm Drones (`NeuralSwarm` · `ATT +4` · Lethal & Loud)

### 7. Synapse Choir (`HULL_SWARM_CHOIR` · `Knight`)
Stolen directly from Glasshouse Capital's champagne unveiling, the Synapse Choir is a self-coordinating `Knight` murder-flock that weaves through gravity shear without needing line of sight to the flagship. It shreds Ticks, Shades, and Listeners in seconds using synchronised micro-beams and hunter-seeker sub-drones, yet its 40-gigahertz mesh telemetry flares like a lighthouse to the Entity's outer membrane every time it deploys. Visually it contrasts starkly with the patched analog fleet: a smooth, teardrop-curved corporate shell in bruised charcoal-sepia and cream enamel, streaked with tarnished ochre vents and a faint violet-amber telemetry halo around its sensor ring.

### 8. Overkill Spear (`HULL_SWARM_LANCE` · `Rook`)
Hijacked from an Aurelian Vantage private-security demonstration convoy near Mars, the Overkill Spear is a loud `Rook` sniper engineered for catastrophic single-shot lethality. Its neural-guided heavy rail lance routinely overkills Schisms in one clean blow—preventing Tickling swarms—and cracks Brood hulls from across the arena, at the steep price of high upkeep and screaming wireless signature. Visually it forms a razor-smooth, needle-nosed corporate dart with curved ceramic cowlings, sun-faded teal-grey livery scratched over gold-ochre oligarch pin-striping, and long fluted capacitor pods swept gently aft.

### 9. Aegis Weaver (`HULL_SWARM_HARVESTER` · `Bishop`)
Converted from an experimental Morrow-Bligh autonomous refinery core, the Aegis Weaver is a heavily shielded `Bishop` cruiser built to anchor loud late-game defences during ARK's Siege or harvest high-tier carcasses for MIMIC. Sweeping 3D diagonals with twin adaptive arc-cutters, it shrugs off Remora latches and Tick swarms while broadcasting continuous tactical mesh traffic that pushes Cosmic Attention sharply upward. Visually it carries a broad, organic crescent carapace of smooth riveted ceramic plates, weathered cream-and-charcoal panelling, curved ochre radiator shrouds, and pulsing amber lens slits along its sweeping leading arc.
