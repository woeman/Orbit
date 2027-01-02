// Orbit auto-chess, first slice: every number a first guess for the tests to tune.

export const HULLS = {
  corvette:   { name: 'Corvette',   cost: 2, hp: 70,  moveS: 0.7, evasion: 0.30, slots: 1, dmgMul: 0.7,  points: 1, size: 0.13 },
  destroyer:  { name: 'Destroyer',  cost: 3, hp: 120, moveS: 1.0, evasion: 0.18, slots: 2, dmgMul: 1.0,  points: 2, size: 0.2 },
  cruiser:    { name: 'Cruiser',    cost: 4, hp: 190, moveS: 1.3, evasion: 0.10, slots: 2, dmgMul: 1.35, points: 3, size: 0.28 },
  battleship: { name: 'Battleship', cost: 6, hp: 320, moveS: 1.8, evasion: 0.04, slots: 3, dmgMul: 1.9,  points: 5, size: 0.4 },
  titan:      { name: 'Titan',      cost: 9, hp: 520, moveS: 2.6, evasion: 0.0,  slots: 4, dmgMul: 2.6,  points: 8, size: 0.58 },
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
// Bulkheads stop the domes losing more than perFight hull in one fight, so one
// bad round hurts without ending the run.
// The last wave breaks the bulkheads: there the limit is the level's lastFight.
export const COLONY = { hp: 600, repairPer: 150, repairCost: 2, repairRise: 1, exposurePerDamage: 16, perFight: 240 };
export const DEFENCES = {
  flak:   { name: 'Flak battery',  cost: 3, hp: 90,  gun: { range: 1.5, dmg: 4,  everyS: 0.6 }, flak: true,
            blurb: 'Fast guns. Shreds Corvettes and Destroyers overhead.' },
  rail:   { name: 'Rail tower',    cost: 5, hp: 120, gun: { range: 2.4, dmg: 22, everyS: 2.6 },
            blurb: 'Slow, heavy, long range. Cracks big hulls.' },
  shield: { name: 'Shield dome',   cost: 3, hp: 140, shield: 160,
            blurb: 'Takes the first damage aimed at the colony in each fight.' },
  spire:  { name: 'Sensor spire',  cost: 2, hp: 80,  reveal: 2.4, sight: 3.6,
            blurb: 'Sees cloaked ships near the colony and spots the wave early.' },
};
// A defence can be reinforced once: more hull, and a stronger gun, shield or sensor.
export const REINFORCE = { cost: 3, hp: 2, gun: 1.6, shield: 1.6, reach: 1.25 };
// Powers that slow the ship that has them, so the card and the fight agree.
export const POWER_PACE = { consol: { every: 3.5 }, sovereign: { every: 1.8, move: 2 } };
// Hull a power adds to its own ship at the start of every fight.
export const POWER_HULL = { bylaw: 40, receiver: 60 };
export const DEFENCE_ORDER = ['flak', 'rail', 'shield', 'spire'];

export const HULL_ORDER = ['corvette', 'destroyer', 'cruiser', 'battleship', 'titan'];

// A ship's first role sets its main gun; a second role adds a smaller trait.
export const ROLES = {
  picket:  { name: 'Picket',  colour: '#e5aa56', blurb: 'Holds low orbit and soaks fire.',
             gun: { range: 1.35, dmg: 8,  everyS: 1.0 }, hpMul: 1.2 },
  lance:   { name: 'Lance',   colour: '#63b4ae', blurb: 'Long guns from high orbit.',
             gun: { range: 2.3,  dmg: 18, everyS: 1.8 } },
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

// The Pack: Corvettes and Destroyers fight better the more of them there are.
// From the third one placed, each adds this much hull and damage to all of them.
export const PACK = { from: 3, step: 0.15, hulls: ['corvette', 'destroyer'] };
export const packBonus = n => Math.max(0, n - PACK.from + 1) * PACK.step;

// Refits: visible on the hull. One of each per ship.
export const REFITS = {
  coil:  { name: 'Coil battery',   kind: 'Gun',    cost: 2, blurb: '+25% damage.' },
  spine: { name: 'Lance spine',    kind: 'Gun',    cost: 3, blurb: '+0.5 range and +15% damage.' },
  flak:  { name: 'Flak lattice',   kind: 'Gun',    cost: 3, blurb: '+50% damage on Corvettes and Destroyers, and halves their dodge.' },
  veil:  { name: 'Cloak veil',     kind: 'Cloak',  cost: 2, blurb: 'Cloaked for 5 s more, and the first shot from cloak deals triple.' },
  mast:  { name: 'Sensor mast',    kind: 'Sensor', cost: 2, blurb: 'Sees cloaked ships within 2.0, +8% accuracy.' },
  plate: { name: 'Armour plating', kind: 'Hull',   cost: 2, blurb: '+30% hull.' },
  drive: { name: 'Drive bloom',    kind: 'Engine', cost: 2, blurb: '+35% speed and +12% dodge.' },
  baffle: { name: 'Cold baffles',  kind: 'Engine', cost: 2, blurb: 'Two more ambush shots from the far side, and +6% dodge.' },
  grapnel: { name: 'Grapnel',      kind: 'Gun',    cost: 2, blurb: '+10% damage. Hits hold the target for 1 s and delay its next shot.' },
  aegis: { name: 'Aegis coil',     kind: 'Hull',   cost: 3, blurb: 'Stops the first 80 damage each fight.' },
  mend:  { name: 'Mender drones',  kind: 'Hull',   cost: 3, blurb: 'Restores 4 hull a second.' },
  relay: { name: 'Command relay',  kind: 'Sensor', cost: 3, blurb: 'Allies beside it fire 25% faster, and it fires 10% faster.' },
};
export const REFIT_ORDER = ['coil', 'spine', 'flak', 'grapnel', 'veil', 'baffle', 'mast', 'relay', 'plate', 'aegis', 'mend', 'drive'];

// One signature power per vault ship and derelict. The sentence is the whole rule.
export const POWERS = {
  margin: 'In low orbit, enemies beside it cannot climb, and dodge rises 12 percent.',
  lien: 'The first enemy beside it cannot move or fire for 6 seconds.',
  escrow: 'In high orbit, shots reach one cell farther and dodge rises 10 percent. Any Picket in low orbit lets high-orbit Escrow shoot past the front line.',
  diligence: 'High orbit sees cloaks, shoots one cell farther, first hit roots 3 seconds.',
  ledger: 'On the far side it stays cloaked until it fires.',
  copy: 'First shot cannot be dodged, and the hunter counts it as two.',
  tally: 'Every ninth hit by your fleet, it fires a free triple-damage shot.',
  petty: 'If it survives the fight, it brings home 1 Flux.',
  under: 'Over the colony, damage falls 15 percent, and nearby allies gain 20 hull.',
  receiver: 'Allies beside it take 15 percent less damage, and it gains 60 hull.',
  clause: 'Enemies beside it cannot dodge, and they cannot move for 2 seconds.',
  lost: 'A hunter ship sees it only from a cell beside it.',
  amort: 'Start cell: undodgeable shots reach two cells farther, dodge rises 8 percent.',
  float: 'Moves one free cell toward the wave; first shot cannot be dodged.',
  hush: 'Firing never breaks its cloak. Ships beside it start cloaked for 4 seconds.',
  bearer: 'While no ally is beside it, it takes a third less damage.',
  opening: 'In high orbit it reveals cloaked ships and shoots one cell farther.',
  stamp: 'The first shot at an ally in its orbit misses. Its shots reach one cell farther, and dodge rises 10 percent.',
  silent: 'Every 3 seconds it can slip to a free cell, dodging one shot.',
  bid: 'The first four shots from beside it miss and root the shooter.',
  audit: 'After 10 seconds its cloak returns for 4 seconds.',
  bylaw: 'Low-orbit enemies shoot Bylaw before other ships, and Bylaw gains 40 hull.',
  hold: 'Counts as Picket and Lance for doctrine, and dodge rises 10 percent.',
  standing: 'Last round\'s cell: shots reach one cell farther, dodge rises 10 percent.',
  paper: 'Until it fires, hunter ships treat it as cargo and do not shoot.',
  blind: 'The first enemy to see it cannot fire for 3 seconds.',
  session: 'First shot cannot be dodged, and a hit also strikes a neighbour.',
  contingency: 'If a low-orbit ally falls, it takes that cell at full hull.',
  sale: 'Each survived fight makes it 15 percent faster and adds 5 percent dodge.',
  hands: 'A shot that misses it returns to the shooter at full damage.',
  minute: 'Every 10 seconds, every hunter ship in sight is jammed for 2 seconds.',
  bond: 'Its shots pass through the moon. After 10 seconds they deal 30 percent more.',
  sovereign: 'Allies gain 60 hull; moves every 5.2 seconds, fires every 1.8 seconds.',
  consol: 'Each shot hits every seen enemy, and it fires every 6.3 seconds.',
  sealed: 'Until it fires, hunters see a Shade. Its first shot always hits, for triple.',
  notice: 'Leaps beneath the nearest foe, roots everything near it, and fires very fast.',
  handshake: 'If destroyed, every ally gains 15 hull and fires at once.',
  letter: 'Each far-side ambush shot it lands brings home 1 Flux, up to 2.',
  leader: 'Hunter ships prefer to shoot it, and dodge rises 15 percent.',
  arrears: 'Each shot in a row at one target deals 12 percent more.',
  grace: 'The first killing blow leaves it 1 hull and 3 seconds untouchable.',
  moving: 'Moves for no Energy, and its first three shots deal 30 percent more.',
  writeoff: 'If destroyed, it deals 120 damage to every hunter ship nearby.',
  compound: 'Every shot makes it fire 5 percent faster, up to double.',
  sunk: 'From the far side, its ambush lasts six shots instead of three.',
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
  { id: 'handshake', power: 'handshake', name: 'Golden Handshake', hull: 'destroyer', roles: ['picket'],        level: 1,
    note: 'Retired with full honours by a board that met once, in a room with no chairs.' },
  { id: 'leader', power: 'leader',   name: 'Loss Leader',    hull: 'corvette',   roles: ['picket'],           level: 1,
    note: 'Priced so far under cost that the buyers assumed it was bait. They were right.' },
  { id: 'arrears', power: 'arrears',  name: 'Arrears',        hull: 'destroyer',  roles: ['lance'],            level: 1,
    note: 'A collections cutter still chasing an account that was closed before it was launched.' },
  { id: 'letter', power: 'letter',   name: 'Dead Letter',    hull: 'corvette',   roles: ['shade'],            level: 1,
    note: 'A mail drone carrying one envelope, addressed to a street that was never built.' },
  { id: 'grace', power: 'grace',    name: 'Grace Period',   hull: 'cruiser',    roles: ['picket'],           level: 2,
    note: 'Due to be broken up thirty days ago, and again thirty days before that.' },
  { id: 'moving', power: 'moving',   name: 'Moving Costs',   hull: 'cruiser',    roles: ['harrier'],          level: 2,
    note: 'Claimed as a removals van by an office that has not changed address since it opened.' },
  { id: 'writeoff', power: 'writeoff', name: 'Write-Off',      hull: 'destroyer',  roles: ['shade'],            level: 2,
    note: 'Its insurers paid out in full, then asked politely that nobody look for it.' },
  { id: 'compound', power: 'compound', name: 'Compound Interest', hull: 'battleship', roles: ['lance'],         level: 3,
    note: 'Began as a rounding error in a dockyard ledger and was never corrected.' },
  { id: 'sunk', power: 'sunk',     name: 'Sunk Cost',      hull: 'battleship', roles: ['shade'],            level: 3,
    note: 'Nine committees agreed to stop paying for it. Each assumed the others had.' },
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
  rasp:    { name: 'Rasp',       hull: 'destroyer',  roles: ['lance'], siege: true, points: 3, note: 'Goes for the colony and its defences, and hits them twice as hard.' },
  cantor:  { name: 'Cantor',     hull: 'cruiser',    roles: ['picket'], refits: ['relay'], note: 'Hunter ships beside it fire faster. Kill it first.' },
  brood:   { name: 'Brood',      hull: 'cruiser',    roles: ['harrier'], points: 4, hatch: 2, note: 'Splits into two Splinters when destroyed.' },
  hollow:  { name: 'Hollow',     hull: 'battleship', roles: ['shade', 'lance'], points: 6, note: 'A cloaked heavy hull. Sensor masts and spires find it early.' },
  listener: { name: 'Listener',  hull: 'destroyer',  roles: ['picket'], listens: true, note: 'Holds still behind the moon and transmits. Exposure climbs until it is destroyed.' },
  splinter: { name: 'Splinter',  hull: 'corvette',   roles: ['harrier'] },
};
// Patterns with a model of their own; the rest wear their class hull.
export const HUNTER_MODELS = { rasp: 'rasp', cantor: 'cantor', voice: 'cantor', brood: 'brood', hollow: 'hollow' };
// A rival's fleet is on the other side but flies armada hulls.
export const modelKey = (spec, side) => (side && !spec.rival ? `${HUNTER_MODELS[spec.pattern] || spec.hull}-hunter` : `${spec.hull}-armada`);
export const patternPoints = k => HUNTER_PATTERNS[k].points || HULLS[HUNTER_PATTERNS[k].hull].points;

// How the hunter brings a wave in. It scores each plan by how much it hurt,
// and leans on what has worked against this player.
export const PLANS = {
  mass:    { name: 'Massed',        from: 1, text: 'Everything arrives together, on one side.' },
  reserve: { name: 'Second wave',   from: 2, text: 'A third of it holds back and arrives later, on the same side.' },
  pincer:  { name: 'Pincer',        from: 3, text: 'A third of it comes round the far side of the moon.' },
  feint:   { name: 'Feint',         from: 3, text: 'A few fast ships show themselves on one side. The rest arrive later on another.' },
  siege:   { name: 'Siege',         from: 3, text: 'Rasps and heavy guns come straight for the colony.' },
  listen:  { name: 'Listening post', from: 3, text: 'A Listener sits on the side you leave empty and transmits. Exposure climbs until something destroys it.' },
};

// The same words, true of this wave: most sieges bring no Rasps.
// and a small siege has no heavy guns either.
const HEAVY = ['cruiser', 'battleship', 'titan'];
export const planText = w => {
  if (w.plan !== 'siege') return PLANS[w.plan].text;
  const rasp = w.ships.some(x => x.pattern === 'rasp'), heavy = w.ships.some(x => HEAVY.includes(x.hull));
  return (rasp && heavy ? 'Rasps and heavy guns come' : rasp ? 'Rasps come' : heavy ? 'Its heavy guns come' : 'Its guns come') + ' straight for the colony.';
};

// How hard the hunter pushes. Chosen on the title screen.
export const LEVELS = {
  calm:       { name: 'Calm',       wave: 0.9,   flux: 2, mend: 90, lastFight: 300, blurb: 'Smaller waves, 2 more Flux and faster colony repairs. A good first run.' },
  standard:   { name: 'Standard',   wave: 1,    flux: 0, mend: 60, lastFight: 420, blurb: 'The hunter as designed.' },
  relentless: { name: 'Relentless', wave: 1.09, flux: 0, mend: 30, lastFight: 480, blurb: 'Bigger waves, and the colony barely mends.' },
};

// What the hunter may do with what it learns, by level. Its waves are the same
// size whatever it knows; this is how sharply it answers.
// learn: how far habits bend its choices. ranged: cells it can have the range of
// at once. A Listener adds 1 Exposure every listenS seconds, up to listenMax.
export const HUNTER = {
  calm:       { learn: 0.6, rangeFrom: 4, ranged: 1, grudgeFrom: 5, focusFrom: 5, listenLate: 1, listenS: 4.5, listenMax: 4 },
  standard:   { learn: 1,   rangeFrom: 3, ranged: 2, grudgeFrom: 4, focusFrom: 4, listenLate: 0, listenS: 3.5, listenMax: 7 },
  relentless: { learn: 1.2, rangeFrom: 3, ranged: 3, grudgeFrom: 3, focusFrom: 3, listenLate: 0, listenS: 2.8, listenMax: 10 },
  // Heavy hunter shells burst: ships beside the one they hit take this share too.
  burst: 0.7, burstHulls: ['cruiser', 'battleship', 'titan'],
  rangedMul: 1.4,   // hunter fire on a ship still standing in a ranged cell; it cannot be dodged either
  grudgeShare: 0.35, // share of the fleet's damage that makes one ship its favourite
  listenAfterS: 5,   // a Listener is quiet this long
};

export const RULES = {
  rounds: 8,
  startFlux: 8,
  income: 6,
  winBonus: 1,
  interestPer: 10, interestMax: 2,
  energy: 6,        // refills every round; unspent Energy is lost
  scanEnergy: 3,
  burnFlux: 2, burnMax: 3, // Flux for one more Energy, and how many times a round
  fleetCap: { 1: 3, 3: 4, 5: 5, 7: 6 },
  reserveMax: 3,
  damagedHp: 0.6,
  // Hunter wave size in hull points (Corvette 1, Destroyer 2, Cruiser 3, Battleship 5, Titan 8).
  waveBudget: [3, 5, 8, 12, 16, 19, 23, 25],
  boss: 8,
  // Shots from the far side: how many, how hard, and how long they stagger the target.
  ambush: { shots: 3, mul: 1.6, shadeMul: 2.2, staggerS: 0.6 },
  lastPassS: 8,     // with the armada gone, the wave gets this long at the colony, then leaves
  exposure: { lossBase: 7, perSurvivorPoint: 1, bossLossBase: 40, escapePoint: 1, max: 100 },
  fightCapS: 45,
  tickHz: 10,
};

// Each stripe a ship earns in the campaign: more hull and damage.
export const STRIPE = 0.08, STRIPES_MAX = 3;
// The round a run ends on: eight, unless a campaign moon says otherwise.
export const lastRound = s => (s.camp ? s.camp.rounds : RULES.rounds);
// A short run skips the two quiet rounds: it opens on round 3 with the Flux they
// would have paid, so the first visit to the vault buys a whole fleet. Its first
// two waves are bigger (`early`), or that fleet would walk over them. Inside,
// rounds keep their usual numbers. The player counts from 1.
export const SHORT = { from: 3, flux: 18, early: [1.25, 1.1] };
export const roundNo = (s, r = s.round) => r - (s.from || 1) + 1;
export const roundCount = s => roundNo(s, lastRound(s));
export const repairCost = hull => Math.ceil(HULLS[hull].cost / 3);
export const sendBackRefund = hull => Math.floor(HULLS[hull].cost / 2);
export function fleetCapAt(round) {
  let cap = 0;
  for (const [r, c] of Object.entries(RULES.fleetCap)) if (round >= +r) cap = c;
  return cap;
}
