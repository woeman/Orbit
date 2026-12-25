// Unlocks: charters, each a different way to start a run. They change how a
// run plays, never simply make it easier, and no ship or refit is ever locked.
import { COLONY } from '../data.js';

// r: the run that just ended. t: totals over every run so far.
export const CHARTERS = [
  { id: 'standard', name: 'Plain charter', note: 'The fleet as it was budgeted.', mods: {}, how: '', done: () => true },
  { id: 'scrap', name: 'Salvage rights', note: 'You have title to one wreck. You did not ask whose it was.', mods: { gift: 'derelict', flux: -2 },
    how: 'Finish a run, won or lost.', done: (r, t) => t.runs >= 1 },
  { id: 'fortress', name: 'Dug in', note: 'The money went into the ice instead of the yard.', mods: { build: ['rail', 'shield'], cap: -1, income: 1 },
    how: 'Survive with at least 450 colony hull.', done: r => r.won && r.colony >= COLONY.hp * 0.75 },
  { id: 'advance', name: 'Cash advance', note: 'Next year’s budget, spent this year.', mods: { flux: 9, income: -1 },
    how: 'Survive a run on Standard or Relentless.', done: r => r.won && r.level !== 'calm' },
  { id: 'night', name: 'Night shift', note: 'Every reactor runs hot. Nothing is left for the yard.', mods: { energy: 4, flux: -1 },
    how: 'Survive with Exposure under 30.', done: r => r.won && r.exposure < 30 },
  { id: 'inherit', name: 'Inheritance', note: 'A Cruiser arrives with your callsign already painted on it. So does the noise it made getting here.', mods: { gift: 'cruiser', exposure: 25, flux: -2 },
    how: 'Destroy a rare boss.', done: r => !!r.boss },
  { id: 'wound', name: 'Open wound', note: 'It has been here before. It remembers the way.', mods: { known: true, wave: 1.1, winFlux: 2 },
    how: 'Survive a run on Relentless.', done: r => r.won && r.level === 'relentless' },
];
export const charterOf = id => CHARTERS.find(c => c.id === id) || CHARTERS[0];
// Charters newly earned: ids not in `have`.
export const earned = (r, t, have) => CHARTERS.filter(c => c.id !== 'standard' && !have.includes(c.id) && c.done(r, t)).map(c => c.id);
