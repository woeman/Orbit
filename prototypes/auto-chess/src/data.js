// Orbit auto-chess, first slice: every number a first guess for the tests to tune.

export const HULLS = {
  corvette:   { name: 'Corvette',   cost: 2, hp: 70,  moveS: 0.7, evasion: 0.30, slots: 1, dmgMul: 0.7,  points: 1, size: 0.13 },
  destroyer:  { name: 'Destroyer',  cost: 3, hp: 120, moveS: 1.0, evasion: 0.18, slots: 2, dmgMul: 1.0,  points: 2, size: 0.2 },
  cruiser:    { name: 'Cruiser',    cost: 4, hp: 230, moveS: 1.2, evasion: 0.12, slots: 2, dmgMul: 1.7,  points: 3, size: 0.28 },
  battleship: { name: 'Battleship', cost: 6, hp: 380, moveS: 1.7, evasion: 0.05, slots: 3, dmgMul: 2.2,  points: 5, size: 0.4 },
  titan:      { name: 'Titan',      cost: 9, hp: 470, moveS: 2.6, evasion: 0.0,  slots: 4, dmgMul: 2.15, points: 8, size: 0.58 },
};
// How each hull class fights on screen: the bigger the hull, the bigger the show.
export const ATTACKS = {
  corvette:   { name: 'Twin cannons',   blurb: 'Quick tracer rounds.' },
  destroyer:  { name: 'Pulse laser',    blurb: 'Bursts of laser bolts.' },
  cruiser:    { name: 'Missile salvo',  blurb: 'Missiles that arc in and burst.' },
  battleship: { name: 'Broadside',      blurb: 'A row of heavy shells at once.' },
  titan:      { name: 'Spinal beam',    blurb: 'Charges, then a beam that shakes the sky.' },
};
// Moving a ship that has already fought costs Energy; bigger hulls cost more.
export const MOVE_ENERGY = { corvette: 1, destroyer: 1, cruiser: 2, battleship: 2, titan: 3 };

// The colony: one glowing settlement on the surface. Defences go on the six
// sites round it, paid for with Flux.
// damageTaken: hunter guns chip the ice; they do not erase a bare colony in one early fight.
export const COLONY = { hp: 600, repairPer: 150, repairCost: 2, exposurePerDamage: 15, damageTaken: 0.16, earlyDamageTaken: 0.08, earlyUntil: 4 };
export const DEFENCES = {
  flak:   { name: 'Flak battery',  cost: 3, hp: 90,  gun: { range: 1.5, dmg: 4,  everyS: 0.6 }, flak: true,
            blurb: 'Fast guns. Shreds Corvettes and Destroyers overhead.' },
  rail:   { name: 'Rail tower',    cost: 5, hp: 120, gun: { range: 2.4, dmg: 22, everyS: 2.6 },
            blurb: 'Slow, heavy, long range. Cracks big hulls.' },
  shield: { name: 'Shield dome',   cost: 3, hp: 140, shield: 160,
            blurb: 'Soaks the first 160 damage aimed at the colony each fight.' },
  spire:  { name: 'Sensor spire',  cost: 2, hp: 80,  reveal: 2.4, sight: 3.6,
            blurb: 'Sees cloaked ships near the colony and spots the wave early.' },
};
export const DEFENCE_ORDER = ['flak', 'rail', 'shield', 'spire'];

export const HULL_ORDER = ['corvette', 'destroyer', 'cruiser', 'battleship', 'titan'];

// A ship's first role sets its main gun; a second role adds a smaller trait.
export const ROLES = {
  picket:  { name: 'Picket',  colour: '#e5aa56', blurb: 'Holds low orbit and soaks fire.',
             gun: { range: 1.35, dmg: 9,  everyS: 1.0 }, hpMul: 1.2 },
  lance:   { name: 'Lance',   colour: '#63b4ae', blurb: 'Long guns from high orbit.',
             gun: { range: 2.3,  dmg: 16, everyS: 1.8 } },
  shade:   { name: 'Shade',   colour: '#b08acb', blurb: 'Starts cloaked; ambushes from the far side.',
             gun: { range: 1.6,  dmg: 14, everyS: 1.4 }, cloakS: 6 },
  harrier: { name: 'Harrier', colour: '#cf743a', blurb: 'Fast flanker that dives on the backline.',
             gun: { range: 1.2,  dmg: 7,  everyS: 0.6 }, speedMul: 1.35 },
};
export const ROLE_ORDER = ['picket', 'lance', 'shade', 'harrier'];

// Doctrine: bonuses for two or three deployed ships sharing a role.
export const DOCTRINE = {
  picket:  ['', '+15% hull', '+30% hull, and the enemy must shoot Pickets first'],
  lance:   ['', '+15% range', '+15% range, and shots pierce into a second ship'],
  shade:   ['', 'cloak lasts 3 s longer', 'cloak lasts 6 s longer, and the first shot from cloak deals +50%'],
  harrier: ['', '+20% speed', '+20% speed, and +25% damage on ships in high orbit'],
};

// Refits: visible on the hull. One of each per ship.
export const REFITS = {
  coil:  { name: 'Coil battery',   kind: 'Gun',    cost: 2, blurb: '+25% damage.' },
  spine: { name: 'Lance spine',    kind: 'Gun',    cost: 4, blurb: '+0.5 range and +15% damage.' },
  flak:  { name: 'Flak lattice',   kind: 'Gun',    cost: 3, blurb: '+50% damage on Corvettes and Destroyers, and halves their dodge.' },
  veil:  { name: 'Cloak veil',     kind: 'Cloak',  cost: 4, blurb: 'Starts cloaked for 5 s more (or gains a cloak).' },
  mast:  { name: 'Sensor mast',    kind: 'Sensor', cost: 2, blurb: 'Sees cloaked ships within 2.0, +8% accuracy.' },
  plate: { name: 'Armour plating', kind: 'Hull',   cost: 2, blurb: '+30% hull.' },
  drive: { name: 'Drive bloom',    kind: 'Engine', cost: 2, blurb: '+35% speed and +8% dodge.' },
};
export const REFIT_ORDER = ['coil', 'spine', 'flak', 'veil', 'mast', 'plate', 'drive'];

// One signature power per vault ship and derelict. The sentence is the whole rule.
export const POWERS = {
  margin: 'In low orbit, enemies beside it cannot climb, and dodge rises 12 percent.',
  lien: 'Roots the first same-hull enemy beside it for 6 seconds.',
  escrow: 'In high orbit, shots reach one cell farther and dodge rises 10 percent. Any Picket in low orbit lets high-orbit Escrow shoot past the front line.',
  diligence: 'High orbit sees cloaks, shoots one cell farther, first hit roots 3 seconds.',
  ledger: 'On the far side it stays cloaked until it fires.',
  copy: 'First shot cannot be dodged, and the hunter counts it as two.',
  tally: 'With another Harrier out, it shoots the same target as that Harrier.',
  petty: 'After moving, the next shot cannot be dodged and roots 2 seconds.',
  under: 'Over the colony, damage falls 15 percent, and nearby allies gain 20 hull.',
  receiver: 'Allies beside it take 15 percent less damage, and it gains 60 hull.',
  clause: 'Enemies beside it cannot dodge, and they cannot move for 2 seconds.',
  lost: 'A hunter ship sees it only from a cell beside it.',
  amort: 'Start cell: undodgeable shots reach two cells farther, dodge rises 8 percent.',
  float: 'Moves one free cell toward the wave; first shot cannot be dodged.',
  hush: 'On the far side, firing does not break its cloak.',
  bearer: 'With no ally beside it, enemies cannot shoot it until it fires.',
  opening: 'In high orbit it reveals cloaked ships and shoots one cell farther.',
  stamp: 'First ally shot misses; shots reach one cell farther, dodge rises 10 percent.',
  silent: 'If it slips to a free neighbouring cell, the incoming shot misses.',
  bid: 'Shot from beside it misses; shooter cannot move for 3 seconds.',
  audit: 'After 10 seconds its cloak returns for 4 seconds.',
  bylaw: 'Low-orbit enemies shoot Bylaw before other ships, and Bylaw gains 40 hull.',
  hold: 'Counts as Picket and Lance for doctrine, and dodge rises 10 percent.',
  standing: 'Last round\'s cell: shots reach one cell farther, dodge rises 10 percent.',
  paper: 'Until it fires, hunter ships treat it as cargo and do not shoot.',
  blind: 'The first enemy to see it cannot fire for 3 seconds.',
  session: 'First shot cannot be dodged, and a hit also strikes a neighbour.',
  contingency: 'If a low-orbit ally falls, it takes that cell at full hull.',
  sale: 'Each survived fight makes it 15 percent faster and adds 5 percent dodge.',
  hands: 'While cloaked, a missed shot returns full damage to the shooter.',
  minute: 'Beside another Shade it cloaks 2 seconds longer and dodges 8 percent more.',
  bond: 'After 30 seconds its shots pass through the moon at full damage.',
  sovereign: 'Allies gain 80 hull; moves every 5.2 seconds, fires every 1.8 seconds.',
  consol: 'Each shot hits every seen enemy, and it fires every 5.4 seconds.',
  sealed: 'Before firing, hunters see a Shade, and the first shot cannot be dodged.',
  notice: 'Leaps beside nearest foe, roots neighbours 3 seconds, and fires every 1.2 seconds.',
  freight: 'Starts every fight at full hull, and cannot be repaired between rounds.',
  lantern: 'Hunter ships within three cells are revealed, even behind the moon.',
  widow: 'If an allied Harrier is destroyed, Widow Clause fires twice at once.',
  ash: 'Dodge chance doubles, up to 90 percent, and cloak lasts 3 seconds longer.',
};

// The vault: one-off ships, each unique. Level 2 opens at round 3, level 3 at round 5.
export const VAULT = [
  { id: 'margin', power: 'margin',   name: 'Margin Call',    hull: 'destroyer',  roles: ['picket'],           level: 1,
    note: 'An ice tug with its plough welded shut and a tape drum where the autopilot used to be.' },
  { id: 'stamp', power: 'stamp',    name: 'Rubber Stamp',   hull: 'corvette',   roles: ['picket'],           level: 1,
    note: 'A permit drone still waiting on a signature the office no longer employs anyone to give.' },
  { id: 'lien', power: 'lien',     name: 'Lien Holder',    hull: 'destroyer',  roles: ['picket'],           level: 1,
    note: 'A salvage tug whose last claim named a company that dissolved the day before the hearing.' },
  { id: 'escrow', power: 'escrow',   name: 'Escrow',         hull: 'destroyer',  roles: ['lance'],            level: 1,
    note: 'A survey sloop whose long lens now points a gun.' },
  { id: 'opening', power: 'opening',  name: 'Opening Balance', hull: 'corvette',  roles: ['lance'],            level: 1,
    note: 'A ranging buoy rebuilt as a hull after a survey budget closed with an unclaimed surplus.' },
  { id: 'diligence', power: 'diligence', name: 'Due Diligence', hull: 'destroyer',  roles: ['lance'],            level: 1,
    note: 'A compliance inspector that photographed a whole yard and filed nothing of use, on purpose.' },
  { id: 'ledger', power: 'ledger',   name: 'Quiet Ledger',   hull: 'corvette',   roles: ['shade'],            level: 1,
    note: 'A customs cutter that was filed as scrap twice.' },
  { id: 'copy', power: 'copy',     name: 'Carbon Copy',    hull: 'corvette',   roles: ['shade'],            level: 1,
    note: 'A twin of a customs drone whose original remains listed as the only unit built.' },
  { id: 'silent', power: 'silent',   name: 'Silent Partner', hull: 'destroyer',  roles: ['shade'],            level: 1,
    note: 'Listed as a sleeping investor in three firms and as a hull in none of them.' },
  { id: 'tally', power: 'tally',    name: 'Tally Nine',     hull: 'corvette',   roles: ['harrier'],          level: 1,
    note: 'Ninth of nine courier skiffs. The other eight are still on the books.' },
  { id: 'petty', power: 'petty',    name: 'Petty Cash',     hull: 'corvette',   roles: ['harrier'],          level: 1,
    note: 'A harbour launch paid from a mayor\'s float and never returned to the wharf.' },
  { id: 'bid', power: 'bid',      name: 'Hostile Bid',    hull: 'destroyer',  roles: ['harrier'],          level: 1,
    note: 'Taken overnight from a rival yard that woke to an empty berth and a polite invoice.' },
  { id: 'audit', power: 'audit',    name: 'Night Audit',    hull: 'destroyer',  roles: ['shade', 'harrier'], level: 1,
    note: 'Repossessed from a security firm that never noticed it was gone.' },
  { id: 'bylaw', power: 'bylaw',    name: 'Bylaw',          hull: 'cruiser',    roles: ['picket', 'lance'],  level: 1,
    note: 'A belt ore hauler with a rail gun along its keel.' },
  { id: 'under', power: 'under',    name: 'Underwriter',    hull: 'battleship', roles: ['picket'],           level: 2,
    note: 'A cryogenics barge written off in a solar storm that never happened.' },
  { id: 'contingency', power: 'contingency', name: 'Contingency', hull: 'cruiser',    roles: ['picket'],           level: 2,
    note: 'Commissioned as a spare for a disaster plan archived before the keel was laid.' },
  { id: 'receiver', power: 'receiver', name: 'Receivership',   hull: 'battleship', roles: ['picket'],           level: 2,
    note: 'Taken in charge when a shipping line failed, and never released when the line was wound up.' },
  { id: 'clause', power: 'clause',   name: 'Dust Clause',    hull: 'corvette',   roles: ['picket', 'harrier'], level: 2,
    note: 'Debris-clearance drone, budgeted by four governments, cleared by none.' },
  { id: 'lost', power: 'lost',     name: 'Lost Property',  hull: 'corvette',   roles: ['picket', 'harrier'], level: 2,
    note: 'Signed out of a transfer-dock cage to a department that does not exist.' },
  { id: 'hold', power: 'hold',     name: 'Holding Action', hull: 'destroyer',  roles: ['picket', 'lance'],  level: 2,
    note: 'Kept in dry dock for eleven years while two ministries argued about the colour of the paint.' },
  { id: 'amort', power: 'amort',    name: 'Amortiser',      hull: 'cruiser',    roles: ['lance'],            level: 2,
    note: 'Paid for over forty years by a pension fund that thinks it owns a toll road.' },
  { id: 'float', power: 'float',    name: 'Cash Float',     hull: 'cruiser',    roles: ['lance'],            level: 2,
    note: 'A treasury barge that parked a surplus off-world and mislaid the parking orbit.' },
  { id: 'standing', power: 'standing', name: 'Standing Order', hull: 'corvette',   roles: ['lance', 'picket'],  level: 2,
    note: 'A quarterly purchase that kept arriving after the purchaser died and the order did not.' },
  { id: 'paper', power: 'paper',    name: 'Paper Trail',    hull: 'destroyer',  roles: ['lance', 'shade'],   level: 2,
    note: 'Built to move sealed folders between stations, then classified itself as cargo.' },
  { id: 'hush', power: 'hush',     name: 'Hush Fund',      hull: 'cruiser',    roles: ['shade'],            level: 2,
    note: 'Its radiators fold flat. Its paint drinks light.' },
  { id: 'bearer', power: 'bearer',   name: 'Bearer Bond',    hull: 'cruiser',    roles: ['shade'],            level: 2,
    note: 'Whoever holds the paper is said to own it, and the paper is missing.' },
  { id: 'blind', power: 'blind',    name: 'Blind Item',     hull: 'corvette',   roles: ['shade', 'harrier'], level: 2,
    note: 'A gossip courier whose manifests list only parcels with no sender and no addressee.' },
  { id: 'session', power: 'session',  name: 'Closed Session', hull: 'destroyer',  roles: ['shade', 'harrier'], level: 2,
    note: 'Its last recorded job was carrying minutes from a meeting that was never minuted.' },
  { id: 'sale', power: 'sale',     name: 'Forced Sale',    hull: 'cruiser',    roles: ['harrier'],          level: 2,
    note: 'Auctioned to a bidder whose name the clerk left blank.' },
  { id: 'hands', power: 'hands',    name: 'Clean Hands',    hull: 'battleship', roles: ['lance', 'shade'],   level: 3,
    note: 'Nobody remembers approving it, which was the point.' },
  { id: 'minute', power: 'minute',   name: 'Board Minute',   hull: 'cruiser',    roles: ['picket', 'shade'],  level: 3,
    note: 'Approved in a footnote so small that later readers assumed a typesetting error.' },
  { id: 'bond', power: 'bond',     name: 'Long Bond',      hull: 'battleship', roles: ['lance'],            level: 3,
    note: 'Financed by a thirty-year instrument that matured with nobody left to collect.' },
  { id: 'sovereign', power: 'sovereign', name: 'Sovereign Debt', hull: 'titan',     roles: ['picket', 'lance'],  level: 3,
    note: 'The largest thing ever built by accident. It is not on any register.' },
  { id: 'consol', power: 'consol',   name: 'Consolidated Statement', hull: 'titan', roles: ['lance'],         level: 3,
    note: 'Assembled from parts charged to forty cost centres, none of which lists a ship.' },
  { id: 'sealed', power: 'sealed',   name: 'Sealed Bid',     hull: 'battleship', roles: ['harrier', 'shade'], level: 3,
    note: 'The winning offer is still in an envelope the vault has not opened.' },
  { id: 'notice', power: 'notice',   name: 'Final Notice',   hull: 'titan',      roles: ['harrier'],          level: 3,
    note: 'The last reminder sent to a debtor already struck off the public roll.' },
];
export const VAULT_LEVEL_ROUND = { 1: 1, 2: 3, 3: 5 };

// Salvage-only derelicts. They come damaged.
export const DERELICTS = [
  { id: 'freight', power: 'freight', name: 'Unclaimed Freight', hull: 'destroyer', roles: ['picket'] },
  { id: 'lantern', power: 'lantern', name: 'Cold Lantern',      hull: 'corvette',  roles: ['lance'] },
  { id: 'widow', power: 'widow',   name: 'Widow Clause',      hull: 'cruiser',   roles: ['harrier'] },
  { id: 'ash', power: 'ash',     name: 'Ash Tender',        hull: 'destroyer', roles: ['shade'] },
];

// Hunter hull patterns. Its ships are not unique; it builds what it needs.
export const HUNTER_PATTERNS = {
  seeker:  { name: 'Seeker',     hull: 'corvette',   roles: ['harrier'] },
  needle:  { name: 'Needle',     hull: 'destroyer',  roles: ['lance'] },
  lamp:    { name: 'Lamp',       hull: 'destroyer',  roles: ['picket'], refits: ['mast'] },
  spear:   { name: 'Spear',      hull: 'cruiser',    roles: ['lance'] },
  warden:  { name: 'Warden',     hull: 'cruiser',    roles: ['picket'] },
  veiled:  { name: 'Veiled',     hull: 'destroyer',  roles: ['shade'] },
  bulwark: { name: 'Bulwark',    hull: 'battleship', roles: ['picket', 'lance'] },
  bell:    { name: 'Grave Bell', hull: 'titan',      roles: ['lance', 'picket'] },
};

// What each round is for. The hunter's arrival, aim and concealment change; the currencies do not.
export const ROUND_FACE = [
  null,
  { arrive: 'It comes in from any side. This is a first look.', want: 'It wants to know whether the ice is empty.', hide: 'It hides nothing.' },
  { arrive: 'It returns toward the side you left thin.', want: 'It wants a gap in the screen.', hide: 'It hides nothing.' },
  { arrive: 'More of the wave comes in dark.', want: 'It wants the ships you parked out of sight.', hide: 'If you hid last time, a third comes round the far side.' },
  { arrive: 'Once it has seen the colony, it comes in on that side.', want: 'It wants the colony, not your formation.', hide: 'It hides nothing.' },
  { arrive: 'The wave arrives as before.', want: 'It wants a long look at whatever you show it.', hide: 'One ship is missing from the scan.' },
  { arrive: 'Fast ships lead. The heavy hulls follow.', want: 'It wants your high orbit.', hide: 'It hides nothing.' },
  { arrive: 'Without a scan, the bearing it shows is the wrong one.', want: 'It wants you to face the empty side.', hide: 'The true approach stays dark until you scan.' },
  { arrive: 'The Grave Bell comes in with the main fleet.', want: 'It wants the colony finished.', hide: 'It hides nothing. There is nothing left to hide.' },
];

// Between rounds. Each choice spends something the run already uses.
export const EVENTS = [
  { id: 'relay', text: 'A relay on the ice is still transmitting. I have not answered it.',
    a: 'Cut the relay. It costs 2 Flux.', b: 'Leave it talking. Exposure rises by 2.',
    costA: { flux: 2 }, costB: { exposure: 2 } },
  { id: 'lights', text: 'The colony lights can be seen from high orbit. I left them on too long.',
    a: 'Dim them. The next scan costs 1 more Energy.', b: 'Leave the lights. Exposure rises by 2.',
    costA: { scanTax: 1 }, costB: { exposure: 2 } },
  { id: 'wreck', text: 'A wreck is still broadcasting a distress mark. No one living is coming for it.',
    a: 'Strip the wreck. Gain 3 Flux. Exposure rises by 2.', b: 'Silence the mark. It costs 1 Flux.',
    costA: { flux: -3, exposure: 2 }, costB: { flux: 1 } },
  { id: 'ice', text: 'A seam in the ice is venting heat. Heat is a kind of signal.',
    a: 'Seal the seam. It costs 2 Flux.', b: 'Let it vent. The colony loses 20 hull.',
    costA: { flux: 2 }, costB: { colony: 20 } },
  { id: 'log', text: 'A ship log names a cell used last round. I kept the log.',
    a: 'Burn the log. It costs 1 Flux.', b: 'Keep the log. Exposure rises by 2.',
    costA: { flux: 1 }, costB: { exposure: 2 } },
  { id: 'drone', text: 'A dead drone still holds a spare coil. Taking it leaves a hole in the line.',
    a: 'Take the coil. One ship starts the next fight damaged.', b: 'Leave the drone. Exposure rises by 1.',
    costA: { part: 'coil', damage: true }, costB: { exposure: 1 } },
  { id: 'quiet', text: 'The vault can stay dark until the wave has passed. Darkness has a price.',
    a: 'Keep it dark. It costs 2 Flux.', b: 'Open it as usual. Exposure rises by 1.',
    costA: { flux: 2 }, costB: { exposure: 1 } },
  { id: 'bearing', text: 'A false bearing is sitting in the plot. I did not put it there.',
    a: 'Clear it. The next round starts with 3 Energy already spent.', b: 'Leave the false bearing. Exposure rises by 1.',
    costA: { energyDebt: 3 }, costB: { exposure: 1 } },
  { id: 'names', text: 'The colony roll still lists a watch that no longer exists. Names are a kind of signal.',
    a: 'Strike the names. It costs 2 Flux.', b: 'Leave the roll. Exposure rises by 2.',
    costA: { flux: 2 }, costB: { exposure: 2 } },
  { id: 'fuel', text: 'A tank on the surface can refill the colony tug. Drawing it leaves the ice thinner.',
    a: 'Take the fuel. Gain 2 Flux. The colony loses 15 hull.', b: 'Leave the tank. The next round starts with 1 less Energy.',
    costA: { flux: -2, colony: 15 }, costB: { energyDebt: 1 } },
  { id: 'watch', text: 'The scan can run through the dark. Nothing living is left to sit with it.',
    a: 'Keep the scan running. The next scan is free. Exposure rises by 1.', b: 'Stand down. The next scan costs 1 more Energy.',
    costA: { freeScan: true, exposure: 1 }, costB: { scanTax: 1 } },
  { id: 'trail', text: 'The last fight left a bright trail. I can wait, or the fleet can move while it is still visible.',
    a: 'Wait it out. The next round starts with 1 less Energy.', b: 'Move now. Exposure rises by 1.',
    costA: { energyDebt: 1 }, costB: { exposure: 1 } },
];

export const RULES = {
  rounds: 8,
  startFlux: 8,
  income: 6,
  winBonus: 1,
  interestPer: 10, interestMax: 2,
  energy: 6,        // refills every round; unspent Energy is lost
  scanEnergy: 3,
  fleetCap: { 1: 3, 3: 4, 5: 5, 7: 6 },
  reserveMax: 3,
  damagedHp: 0.6,
  // Hunter wave size in hull points (Corvette 1, Destroyer 2, Cruiser 3, Battleship 5, Titan 8).
  waveBudget: [3, 5, 9, 8, 15, 19, 22, 23],
  boss: 8,
  exposure: { lossBase: 6, perSurvivorPoint: 2, bossLossBase: 30, escapePoint: 1, max: 100 },
  fightCapS: 45,
  tickHz: 10,
};

export const repairCost = hull => Math.ceil(HULLS[hull].cost / 3);
export const sendBackRefund = hull => Math.floor(HULLS[hull].cost / 2);
export function fleetCapAt(round) {
  let cap = 0;
  for (const [r, c] of Object.entries(RULES.fleetCap)) if (round >= +r) cap = c;
  return cap;
}
