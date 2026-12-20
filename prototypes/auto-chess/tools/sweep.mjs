// Balance sweep: node tools/sweep.mjs [seeds]
import { playRun } from './play.mjs';
const N = +process.argv[2] || 60;
const styles = ['smart', 'varied', 'repeat', 'random', 'idle'];
for (const st of styles) {
  let won = 0, exp = 0, roundWins = Array(8).fill(0), roundN = Array(8).fill(0), secs = 0, fights = 0;
  for (let i = 1; i <= N; i++) {
    const { s, rounds } = playRun(i, st);
    if (s.over.won) won++;
    exp += s.exposure;
    rounds.forEach((r, k) => { roundN[k]++; if (r === 'win') roundWins[k]++; });
    s.history.forEach(h => { secs += h.seconds; fights++; });
  }
  console.log(st.padEnd(7), 'survive', (100 * won / N).toFixed(0) + '%', 'avgExp', (exp / N).toFixed(0),
    'round wins', roundWins.map((w, k) => roundN[k] ? Math.round(100 * w / roundN[k]) : '-').join(' '), 'avg fight', (secs / fights).toFixed(0) + 's');
}
