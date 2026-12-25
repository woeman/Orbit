// The daily challenge: one run a day, the same for everyone. The date picks
// the seed and one twist. Pure: the page keeps the results in store.js.
import { hashStr } from '../sim.js';
import { RULES, COLONY } from '../data.js';

export const TWISTS = [
  { id: 'lean', name: 'Lean year', note: 'An auditor has asked where the money goes.', mods: { flux: 6, income: -1 } },
  { id: 'cold', name: 'Cold reactors', note: 'Two reactors are down for an inspection nobody ordered.', mods: { energy: -3, flux: 2 } },
  { id: 'thin', name: 'Thin ice', note: 'The domes were cracked before the hunter came.', mods: { colony: -250, flux: 4 } },
  { id: 'rush', name: 'Early delivery', note: 'The big hulls came through the gate ahead of their paperwork.', mods: { early: 1, flux: -2 } },
  { id: 'small', name: 'Short roster', note: 'One berth is sealed. The log does not say by whom.', mods: { cap: -1, income: 3 } },
  { id: 'marked', name: 'Marked', note: 'Something already has the address.', mods: { known: true, flux: -2 } },
  { id: 'salvage', name: 'Finders, keepers', note: 'A derelict was waiting at the gate with its lamps on.', mods: { gift: 'derelict', flux: -2 } },
  { id: 'loud', name: 'Loud start', note: 'A school in Hobart bounced a radio pulse off Saturn last night.', mods: { exposure: 25, income: 1 } },
  { id: 'fort', name: 'Dug in', note: 'The guns are up. The fleet paid for them.', mods: { build: ['flak', 'rail'], flux: -4 } },
  { id: 'spare', name: 'Spare current', note: 'The reactors are giving more than they were built to give.', mods: { energy: 3, flux: -1 } },
];
export const DAILY_LEVEL = 'standard';

const pad = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const isDay = k => /^\d{4}-\d{2}-\d{2}$/.test(k || '') && !isNaN(Date.parse(k)) && new Date(k + 'T00:00:00Z').toISOString().slice(0, 10) === k;
const dayNo = k => Math.round(Date.parse(k + 'T00:00:00Z') / 864e5);
export const dayName = k => new Date(k + 'T12:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', timeZone: 'UTC' });

// Every twist comes up once before any repeats.
export function dailyFor(key) {
  const n = dayNo(key), len = TWISTS.length, cycle = Math.floor(n / len);
  const order = TWISTS.map((t, i) => [hashStr('twist:' + cycle + ':' + t.id), i]).sort((a, b) => a[0] - b[0]);
  return { key, seed: hashStr('orbit-daily:' + key) % 1000000, level: DAILY_LEVEL, twist: TWISTS[order[((n % len) + len) % len][1]] };
}

// The score, line by line, so the report can show where it came from.
export function score(s) {
  const wins = s.history.filter(h => h.result === 'win').length, last = s.history[s.history.length - 1], won = !!(s.over && s.over.won);
  const lines = [
    ['Waves stopped (' + wins + ' of ' + RULES.rounds + ')', wins * 100],
    ['Earth still hidden', won ? 300 : 0],
    ['Last wave stopped', won && last && last.result === 'win' ? 200 : 0],
    ['Colony hull', won ? Math.round(s.colony.hp / COLONY.hp * 200) : 0],
    ['Kept quiet', won ? (RULES.exposure.max - s.exposure) * 2 : 0],
  ].filter(l => l[1] > 0);
  return { total: lines.reduce((t, l) => t + l[1], 0), lines };
}
export const MAX_SCORE = RULES.rounds * 100 + 300 + 200 + 200 + 200;

// log: { 'YYYY-MM-DD': { score, won } }. A streak may end today or yesterday.
export function streak(log, today) {
  const days = new Set(Object.keys(log).map(dayNo));
  let n = dayNo(today), c = 0;
  if (!days.has(n)) n--;
  while (days.has(n)) { c++; n--; }
  return c;
}
export function shareText(s, key, total) {
  const marks = Array.from({ length: RULES.rounds }, (_, i) => { const h = s.history[i]; return !h ? '·' : h.result === 'win' ? '■' : '□'; }).join('');
  return `ORBIT daily, ${dayName(key)}: ${dailyFor(key).twist.name}\n${marks}  ${total} points\n${s.over && s.over.won ? 'Earth is still hidden.' : 'Earth was found.'}`;
}
