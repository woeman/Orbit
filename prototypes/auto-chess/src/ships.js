// What makes each ship itself: its job in one phrase, the desk it answers to,
// its own attack, and the one refit that suits it. Hull, roles and powers stay
// in data.js. The rules behind the attacks are in signatures.js.

// Desks: the offices that quietly paid for these ships. Two or three deployed
// ships from one desk give the whole fleet a bonus, on top of role doctrine.
// Each desk rewards one thing the attacks do, so ships from different desks mix.
export const DESKS = {
  collections: { name: 'Collections', blurb: 'Holds ships in place, then takes what is owed.',
    tiers: ['', 'Held ships take 15% more damage', 'Held ships take 30% more damage, and holds last 1 s longer'] },
  treasury: { name: 'Treasury', blurb: 'Starts slow and grows with every kill.',
    tiers: ['', 'Each kill makes your fleet hit 3% harder, up to 15%', 'Each kill makes your fleet hit 6% harder, up to 36%, and a won fight pays 1 Flux'] },
  records: { name: 'Records', blurb: 'Marks a target so the whole fleet hits it harder.',
    tiers: ['', 'Marks last twice as long, and marked ships cannot dodge', 'As for two, and the first hit from each of your ships marks'] },
  counsel: { name: 'Counsel', blurb: 'Jams guns, so the hunter shoots late and weakly.',
    tiers: ['', 'A jammed ship\'s next shot deals a third less damage', 'A jammed ship\'s next shot deals half damage, and the first shot at each of your ships misses'] },
  claims: { name: 'Claims', blurb: 'Patches hulls, and gets stronger from losses.',
    tiers: ['', 'When you lose a ship, the rest regain 15 hull', 'When you lose a ship, the rest regain 30 hull and fire 15% faster'] },
  dispatch: { name: 'Dispatch', blurb: 'Opens leaks that keep hurting after the shot.',
    tiers: ['', 'Leaks do twice the damage', 'As for two, and a leak jumps to a ship nearby when its target is destroyed'] },
};
export const DESK_ORDER = Object.keys(DESKS);

export const MARK_S = 3;          // how long a mark lasts
export const LEAK_S = 4;          // how long a leak lasts
export const MATCH_MUL = 1.5;     // the matched refit makes the attack's effect half as strong again

// kind: what the attack does. v: how much. mul: gun damage against the plain
// hull and role, which is where each ship is balanced.
const S = (desk, job, name, kind, v, match, mul = 1) => ({ desk, job, name, kind, v, match, mul });
export const SIGNATURES = {
  // Collections
  margin:    S('collections', 'Low-orbit warden', 'Plough blow', 'close', 0.3, 'grapnel', 0.83),
  lien:      S('collections', 'Clamp', 'Repossession chain', 'hold', 2, 'plate', 0.9),
  bid:       S('collections', 'Brawler', 'Opening offer', 'close', 0.25, 'aegis', 0.75),
  arrears:   S('collections', 'Debt collector', 'Final demand', 'finish', 0.5, 'coil', 0.65),
  sale:      S('collections', 'Veteran raider', 'Hammer price', 'heavy', 1.2, 'drive', 0.75),
  notice:    S('collections', 'Executioner', 'Eviction', 'splash', 0.35, 'coil', 0.9),
  receiver:  S('collections', 'Fortress', 'Seizure broadside', 'hold', 1.5, 'plate', 0.75),
  // Treasury
  petty:     S('treasury', 'Earner', 'Loose change', 'burst', 3, 'drive', 0.82),
  tally:     S('treasury', 'Closer', 'Ninth stroke', 'small', 0.3, 'coil', 0.82),
  opening:   S('treasury', 'Spotter', 'First entry', 'opener', 0.6, 'mast', 0.87),
  compound:  S('treasury', 'Slow burn', 'Accrual cannon', 'crack', 0.04, 'coil', 0.63),
  float:     S('treasury', 'Opening gunner', 'Bullion shot', 'big', 0.35, 'spine', 0.76),
  hush:      S('treasury', 'Cloak carrier', 'Quiet payment', 'drain', 0.3, 'veil', 0.87),
  amort:     S('treasury', 'Siege gun', 'Forty-year shell', 'far', 0.4, 'spine', 0.68),
  bond:      S('treasury', 'Moon piercer', 'Maturity lance', 'line', 0.5, 'spine', 0.84),
  sovereign: S('treasury', 'Flagship', 'Deficit beam', 'chain', 0.25, 'relay', 0.65),
  // Records
  stamp:     S('records', 'Decoy guard', 'Approval stamp', 'mark', 0.15, 'mast', 0.6),
  diligence: S('records', 'Inspector', 'Findings', 'mark', 0.2, 'mast', 0.84),
  ledger:    S('records', 'Sleeper', 'Unlisted entry', 'opener', 0.7, 'veil', 0.93),
  copy:      S('records', 'Double', 'Duplicate', 'burst', 2, 'mast', 0.8),
  audit:     S('records', 'Night raider', 'Spot check', 'mark', 0.15, 'veil', 0.9),
  minute:    S('records', 'Chair', 'Motion carried', 'mark', 0.2, 'relay', 0.62),
  consol:    S('records', 'Whole-sky gun', 'Grand total', 'mark', 0.15, 'relay', 0.63),
  standing:  S('records', 'Sentry', 'Same time tomorrow', 'far', 0.4, 'spine', 0.92),
  // Counsel
  escrow:    S('counsel', 'Long gun', 'Held in trust', 'jam', 0.25, 'spine', 0.82),
  silent:    S('counsel', 'Slippery one', 'No comment', 'jam', 0.25, 'drive', 0.9),
  bylaw:     S('counsel', 'Lightning rod', 'Section nine', 'jam', 0.2, 'aegis', 0.67),
  clause:    S('counsel', 'Tangler', 'Grit cloud', 'crack', 0.08, 'flak', 0.67),
  hold:      S('counsel', 'All-rounder', 'Injunction', 'jam', 0.2, 'relay', 0.68),
  session:   S('counsel', 'Assassin', 'Struck from the record', 'opener', 0.6, 'baffle', 0.8),
  hands:     S('counsel', 'Mirror', 'Plausible denial', 'guard', 12, 'aegis', 0.65),
  sealed:    S('counsel', 'Ambusher', 'Winning envelope', 'close', 0.3, 'veil', 0.68),
  // Claims
  handshake: S('claims', 'Martyr', 'Parting gift', 'mend', 3, 'plate', 0.55),
  grace:     S('claims', 'Survivor', 'Stay of execution', 'guard', 3, 'mend', 0.61),
  writeoff:  S('claims', 'Bomb', 'Total loss', 'splash', 0.3, 'baffle', 0.74),
  contingency: S('claims', 'Understudy', 'Plan B', 'mend', 3, 'mend', 0.63),
  under:     S('claims', 'Colony guard', 'Premium broadside', 'mend', 6, 'relay', 0.65),
  sunk:      S('claims', 'Patient ambusher', 'Good money after bad', 'heavy', 0.8, 'baffle', 0.67),
  widow:     S('claims', 'Avenger', 'Survivor benefit', 'finish', 0.5, 'coil', 0.83),
  ash:       S('claims', 'Ghost', 'Cinder draw', 'drain', 0.4, 'drive', 0.85),
  // Dispatch
  leader:    S('dispatch', 'Bait', 'Free sample', 'rally', 0.15, 'aegis', 0.78),
  letter:    S('dispatch', 'Smuggler', 'Return to sender', 'leak', 3, 'baffle', 0.66),
  moving:    S('dispatch', 'Rover', 'Handle with care', 'fan', 0.35, 'drive', 0.9),
  lost:      S('dispatch', 'Unseen shield', 'Unclaimed parcel', 'leak', 1.5, 'plate', 0.61),
  paper:     S('dispatch', 'False cargo', 'Long manifest', 'line', 0.5, 'coil', 0.98),
  bearer:    S('dispatch', 'Lone wolf', 'Payable on sight', 'leak', 4, 'aegis', 0.63),
  blind:     S('dispatch', 'Jammer', 'Rumour mill', 'chain', 0.5, 'flak', 0.81),
  freight:   S('dispatch', 'Hauler', 'Cargo dump', 'leak', 3, 'plate', 0.6),
  lantern:   S('dispatch', 'Beacon', 'Cold light', 'mark', 0.2, 'mast', 0.92),
};

const pc = x => Math.round(x * 100 + 1e-6) + '%';
const sec = x => +x.toFixed(2) + ' s';
// The attack in one sentence, with the numbers this ship really uses.
const TEXT = {
  burst: (v, g) => `Fires ${v} quick shots at ${pc(burstShare(g.v))} damage each, then takes twice as long to reload.`,
  chain: v => `Hits jump to the nearest other ship for ${pc(v)} damage.`,
  splash: v => `Hits burst, dealing ${pc(v)} damage to every ship close by.`,
  line: v => `Shots run on through the target for ${pc(v)} damage to ships behind it.`,
  fan: v => `Also fires at two more ships in range for ${pc(v)} damage.`,
  hold: v => `Hits hold the target in its cell for ${sec(v)}.`,
  mark: v => `Hits mark the target for ${sec(MARK_S)}: your fleet deals ${pc(v)} more damage to it.`,
  jam: v => `Hits jam the target's guns for ${sec(v)}.`,
  leak: v => `Hits open a leak: ${+v.toFixed(1)} damage a second for ${LEAK_S} s.`,
  drain: v => `Repairs itself for ${pc(v)} of the damage it deals.`,
  mend: v => `Each hit repairs your most damaged ship by ${Math.round(v)}.`,
  guard: v => `Each hit adds ${Math.round(v)} shielding to itself, up to ${Math.round(v) * 5}.`,
  rally: v => `Each hit makes ships beside it fire ${sec(v)} sooner.`,
  crack: v => `Each hit cuts the target's dodge by ${pc(v)} and adds ${pc(v)} to later hits.`,
  heavy: v => `Every third shot deals ${pc(v)} more damage.`,
  finish: v => `Deals ${pc(v)} more damage to ships below half hull.`,
  opener: v => `Deals ${pc(v)} more damage to ships at full hull.`,
  far: v => `Deals up to ${pc(v)} more damage the farther the shot flies.`,
  close: v => `Deals ${pc(v)} more damage to ships in the cells beside it.`,
  big: v => `Deals ${pc(v)} more damage to Cruisers and larger.`,
  small: v => `Deals ${pc(v)} more damage to Corvettes and Destroyers.`,
};
export const burstShare = n => +(2.3 / n).toFixed(2);

export const signatureOf = ship => SIGNATURES[ship && (ship.power || ship.id)] || null;
export const deskOf = ship => { const g = signatureOf(ship); return g ? g.desk : null; };
export const isMatched = ship => { const g = signatureOf(ship); return !!g && (ship.refits || []).includes(g.match); };
// The effect's strength on this ship, matched refit included. A burst gains a shot instead.
export function attackValue(ship) {
  const g = signatureOf(ship);
  if (!g) return 0;
  if (!isMatched(ship)) return g.v;
  return g.kind === 'burst' ? g.v + 1 : +(g.v * MATCH_MUL).toFixed(3);
}
export function attackText(ship) {
  const g = signatureOf(ship);
  return g ? TEXT[g.kind](attackValue(ship), g) : '';
}
export function deskCounts(ships) {
  const c = Object.fromEntries(DESK_ORDER.map(d => [d, 0]));
  for (const f of ships) { const d = deskOf(f); if (d) c[d]++; }
  return c;
}
export const deskTier = n => (n >= 3 ? 2 : n >= 2 ? 1 : 0);
