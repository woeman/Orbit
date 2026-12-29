// What pressing on is worth, by round: node tools/chase.mjs [seeds] [level]. CHASE=all takes every offer.
import { playRun } from './play.mjs';
const N = +process.argv[2] || 60, level = process.argv[3] || 'standard', by = {};
for (const style of ['smart', 'casual']) for (let i = 1; i <= N; i++) {
  const { s } = playRun(i, style, level, { b: 1, s: 0, f: 1, o: 1, c: 1 });
  for (const h of s.history) { const o = by[style + h.round] ||= { fights: 0, stopped: 0, taken: 0, won: 0, lost: 0, ex: 0, secs: 0 }; o.fights++; if (h.result === 'win') o.stopped++; if (h.chase) { o.taken++; o.won += h.chase.won; o.lost += h.chase.lost.length; o.ex += h.chase.gained; o.secs += h.chase.seconds; } }
}
for (const [k, o] of Object.entries(by)) if (o.taken) console.log(k, `stopped ${o.stopped}/${o.fights}, pressed on ${o.taken}, won ${Math.round(100 * o.won / o.taken)}%, ships lost ${(o.lost / o.taken).toFixed(1)}, Exposure ${(o.ex / o.taken).toFixed(1)}, ${Math.round(o.secs / o.taken)} s`);
