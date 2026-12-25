// A fleet as a short piece of text, so two people can fight each other's fleets
// without a server. A code carries a call sign, the ships, their refits and
// where they stand. Reading one checks everything: codes come from strangers.
import { REFITS } from '../data.js';
import { fault } from './duel.js';

// Fixed for good: a code stores places in these lists. New ships and refits go
// on the end, and nothing is ever moved or taken out.
export const SHIP_LIST = ['margin', 'stamp', 'lien', 'escrow', 'opening', 'diligence', 'ledger', 'copy', 'silent', 'tally', 'petty', 'bid', 'audit', 'bylaw', 'handshake',
  'leader', 'arrears', 'letter', 'grace', 'moving', 'writeoff', 'compound', 'sunk', 'under', 'contingency', 'receiver', 'clause', 'lost', 'hold', 'amort', 'float',
  'standing', 'paper', 'hush', 'bearer', 'blind', 'session', 'sale', 'hands', 'minute', 'bond', 'sovereign', 'consol', 'sealed', 'notice'];
export const REFIT_LIST = ['coil', 'spine', 'flak', 'grapnel', 'veil', 'baffle', 'mast', 'relay', 'plate', 'aegis', 'mend', 'drive'];

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const sum = b => { let a = 7; for (const x of b) a = (a * 31 + x) & 0xffff; return a; };
export const cleanName = t => String(t || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/ +/g, ' ').trim().slice(0, 14);

export function encode(fleet, name = '') {
  const b = [1];
  for (const x of fleet) {
    const fits = x.refits.reduce((m, k) => m | (1 << REFIT_LIST.indexOf(k)), 0);
    b.push(SHIP_LIST.indexOf(x.id), (x.shell << 6) | x.cell, fits >> 8, fits & 255);
  }
  const who = cleanName(name) || 'UNNAMED', c = sum([...b, ...[...who].map(ch => ch.charCodeAt(0))]);
  b.push(c >> 8, c & 255);
  let out = '', acc = 0, n = 0;
  for (const x of b) { acc = (acc << 8) | x; n += 8; while (n >= 6) { n -= 6; out += ABC[(acc >> n) & 63]; } acc &= (1 << n) - 1; }
  if (n) out += ABC[(acc << (6 - n)) & 63];
  return who.replace(/ /g, '.') + '~' + out;
}
// { ok, name, fleet } or { ok: false, msg }. Takes a bare code or a whole link.
export function decode(text) {
  const bad = msg => ({ ok: false, msg });
  const m = String(text || '').slice(0, 2000).match(/([A-Z0-9.]{1,14})~([\w-]{8,60})(?![\w-])/);
  if (!m) return bad('That is not a fleet code.');
  const b = []; let acc = 0, n = 0;
  for (const ch of m[2]) { acc = (acc << 6) | ABC.indexOf(ch); n += 6; if (n >= 8) { n -= 8; b.push((acc >> n) & 255); acc &= (1 << n) - 1; } }
  const who = cleanName(m[1].replace(/\./g, ' ')), end = b.splice(-2);
  if (b[0] !== 1) return bad(b[0] > 1 && b[0] < 16 ? 'That code is from a newer version of the game.' : 'That is not a fleet code.');
  if (((end[0] << 8) | end[1]) !== sum([...b, ...[...who].map(ch => ch.charCodeAt(0))])) return bad('Part of that code is missing or mistyped.');
  const fleet = [];
  for (let i = 1; i + 3 < b.length; i += 4) {
    const fits = (b[i + 2] << 8) | b[i + 3];
    fleet.push({ id: SHIP_LIST[b[i]], refits: REFIT_LIST.filter((k, j) => fits & (1 << j) && REFITS[k]), shell: b[i + 1] >> 6, cell: b[i + 1] & 63 });
  }
  const wrong = fault(fleet);
  return wrong ? bad('That fleet breaks the rules. ' + wrong) : { ok: true, name: who, fleet };
}
