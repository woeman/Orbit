// Fairness sweep: node tools/fairness.mjs [seeds]
import { playRun } from './play.mjs';
import { HULLS, REFIT_ORDER } from '../src/data.js';

const N = +process.argv[2] || 300;
const styles = ['smart', 'beginner', 'idle', 'screen', 'ambush', 'dive', 'heavy', 'mixed', 'titan'];

function tally(style) {
  let won = 0, fall = {};
  const hulls = {}, powers = {}, refits = {};
  for (const k of Object.keys(HULLS)) hulls[k] = 0;
  for (const k of REFIT_ORDER) refits[k] = 0;
  for (let i = 1; i <= N; i++) {
    const { s } = playRun(i, style);
    const last = s.history[s.history.length - 1];
    if (s.over && !s.over.won && last) fall[last.round] = (fall[last.round] || 0) + 1;
    if (!(s.over && s.over.won)) continue;
    won++;
    const seenHull = new Set(), seenPower = new Set(), seenRefit = new Set();
    for (const f of s.fleet) {
      seenHull.add(f.hull);
      if (f.power) seenPower.add(f.power);
      for (const r of f.refits) seenRefit.add(r);
    }
    for (const h of seenHull) hulls[h]++;
    for (const p of seenPower) powers[p] = (powers[p] || 0) + 1;
    for (const r of seenRefit) refits[r]++;
  }
  const share = obj => Object.entries(obj).filter(([, n]) => n).sort((a, b) => b[1] - a[1])
    .map(([k, n]) => k + ' ' + (100 * n / Math.max(1, won)).toFixed(1) + '%').join(', ');
  return { style, won, rate: won / N, fall, hulls: share(hulls), powers: share(powers), refits: share(refits),
    topHull: Math.max(0, ...Object.values(hulls)) / Math.max(1, won),
    topPower: Math.max(0, ...Object.values(powers)) / Math.max(1, won),
    topRefit: Math.max(0, ...Object.values(refits)) / Math.max(1, won) };
}

for (const style of styles) {
  const t = tally(style);
  console.log(style.padEnd(9), (100 * t.rate).toFixed(1) + '%', 'wins', t.won + '/' + N,
    'fall', JSON.stringify(t.fall));
  if (t.won) console.log('  hulls', t.hulls);
  if (t.won) console.log('  powers', t.powers);
  if (t.won) console.log('  refits', t.refits || '(none)');
  if (t.won) console.log('  top', 'hull', Math.round(100 * t.topHull) + '%', 'power', Math.round(100 * t.topPower) + '%', 'refit', Math.round(100 * t.topRefit) + '%');
}
