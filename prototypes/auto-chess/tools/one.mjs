import * as G from '../src/game.js';
import * as B from '../src/bot.js';
import { runToEnd } from '../src/sim.js';
import { HULLS } from '../src/data.js';
const seed = +process.argv[2] || 3;
const s = G.newRun(seed);
while (s.phase !== 'over') {
  const cap = B.smartPrep(s);
  const fleet = G.deployed(s).map(f => f.name + '[' + f.hull[0] + (f.refits.length ? ':' + f.refits.join('+') : '') + (f.damaged ? ' DMG' : '') + ']').join(' ');
  const wave = s.wave.ships.map(w => w.name + (w.refits.length ? ':' + w.refits.join('+') : '')).join(' ');
  const f = G.startFight(s);
  runToEnd(f.battle);
  const b = f.battle;
  const res = G.resolveFight(s, b);
  console.log('R' + res.entry.round, b.result, b.why, res.entry.seconds + 's', 'exp+' + res.entry.exposureDelta, '=', s.exposure, 'flux', s.flux);
  console.log('   fleet:', fleet);
  console.log('   wave :', wave, '| lines:', s.wave.lines.length);
  console.log('   units:', b.units.map(u => (u.side ? 'H:' : 'A:') + u.name + ' ' + u.hp + '/' + u.maxHp + ' k' + u.kills + ' d' + u.dealt).join(', '));
  if (s.phase === 'salvage') B.smartSalvage(s);
  if (s.phase === 'event' && !G.pickEvent(s, 1).ok) G.pickEvent(s, 0);
}
console.log(s.over);
