import { playRun } from './play.mjs';
const N = +process.argv[2] || 60; const why = {}; const cd = Array(8).fill(0), ex = Array(8).fill(0), n = Array(8).fill(0);
for (let i = 1; i <= N; i++) { const { s } = playRun(i, 'smart'); why[s.over.why] = (why[s.over.why] || 0) + 1; s.history.forEach((h, k) => { cd[k] += h.colonyDamage; ex[k] += h.exposureDelta; n[k]++; }); }
console.log(why); console.log('colony dmg/round', cd.map((v, k) => n[k] ? Math.round(v / n[k]) : '-').join(' ')); console.log('exposure/round', ex.map((v, k) => n[k] ? Math.round(v / n[k]) : '-').join(' '));
