// Orbit auto-chess, first slice: every number a first guess for the tests to tune.

export const HULLS = {
  corvette:   { name: 'Corvette',   cost: 2, hp: 70,  moveS: 0.7, evasion: 0.30, slots: 1, dmgMul: 0.7,  points: 1, size: 0.16 },
  destroyer:  { name: 'Destroyer',  cost: 3, hp: 120, moveS: 1.0, evasion: 0.18, slots: 2, dmgMul: 1.0,  points: 2, size: 0.22 },
  cruiser:    { name: 'Cruiser',    cost: 4, hp: 190, moveS: 1.3, evasion: 0.10, slots: 2, dmgMul: 1.35, points: 3, size: 0.29 },
  battleship: { name: 'Battleship', cost: 6, hp: 320, moveS: 1.8, evasion: 0.04, slots: 3, dmgMul: 1.9,  points: 5, size: 0.38 },
  titan:      { name: 'Titan',      cost: 9, hp: 520, moveS: 2.6, evasion: 0.0,  slots: 4, dmgMul: 2.6,  points: 8, size: 0.5 },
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
export const COLONY = { hp: 600, repairPer: 150, repairCost: 2, exposurePerDamage: 15 };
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

// The vault: one-off ships, each unique. Level 2 opens at round 3, level 3 at round 5.
export const VAULT = [
  { id: 'ledger',   name: 'Quiet Ledger',   hull: 'corvette',   roles: ['shade'],            level: 1,
    note: 'A customs cutter that was filed as scrap twice.' },
  { id: 'tally',    name: 'Tally Nine',     hull: 'corvette',   roles: ['harrier'],          level: 1,
    note: 'Ninth of nine courier skiffs. The other eight are still on the books.' },
  { id: 'margin',   name: 'Margin Call',    hull: 'destroyer',  roles: ['picket'],           level: 1,
    note: 'An ice tug with its plough welded shut and a tape drum where the autopilot used to be.' },
  { id: 'escrow',   name: 'Escrow',         hull: 'destroyer',  roles: ['lance'],            level: 1,
    note: 'A survey sloop whose long lens now points a gun.' },
  { id: 'audit',    name: 'Night Audit',    hull: 'destroyer',  roles: ['shade', 'harrier'], level: 1,
    note: 'Repossessed from a security firm that never noticed it was gone.' },
  { id: 'bylaw',    name: 'Bylaw',          hull: 'cruiser',    roles: ['picket', 'lance'],  level: 1,
    note: 'A belt ore hauler with a rail gun along its keel.' },
  { id: 'amort',    name: 'Amortiser',      hull: 'cruiser',    roles: ['lance'],            level: 2,
    note: 'Paid for over forty years by a pension fund that thinks it owns a toll road.' },
  { id: 'hush',     name: 'Hush Fund',      hull: 'cruiser',    roles: ['shade'],            level: 2,
    note: 'Its radiators fold flat. Its paint drinks light.' },
  { id: 'clause',   name: 'Dust Clause',    hull: 'corvette',   roles: ['picket', 'harrier'], level: 2,
    note: 'Debris-clearance drone, budgeted by four governments, cleared by none.' },
  { id: 'under',    name: 'Underwriter',    hull: 'battleship', roles: ['picket'],           level: 2,
    note: 'A cryogenics barge written off in a solar storm that never happened.' },
  { id: 'hands',    name: 'Clean Hands',    hull: 'battleship', roles: ['lance', 'shade'],   level: 3,
    note: 'Nobody remembers approving it, which was the point.' },
  { id: 'sovereign', name: 'Sovereign Debt', hull: 'titan',     roles: ['picket', 'lance'],  level: 3,
    note: 'The largest thing ever built by accident. It is not on any register.' },
];
export const VAULT_LEVEL_ROUND = { 1: 1, 2: 3, 3: 5 };

// Salvage-only derelicts. They come damaged.
export const DERELICTS = [
  { id: 'freight', name: 'Unclaimed Freight', hull: 'destroyer', roles: ['picket'] },
  { id: 'lantern', name: 'Cold Lantern',      hull: 'corvette',  roles: ['lance'] },
  { id: 'widow',   name: 'Widow Clause',      hull: 'cruiser',   roles: ['harrier'] },
  { id: 'ash',     name: 'Ash Tender',        hull: 'destroyer', roles: ['shade'] },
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
  waveBudget: [3, 5, 8, 12, 14, 17, 20, 22],
  boss: 8,
  exposure: { lossBase: 8, perSurvivorPoint: 2, bossLossBase: 35, escapePoint: 1, max: 100 },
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
