// How often the planner expends a ship, and what it gets: node tools/expend.mjs [seeds] [style] [level]
import { playRun } from './play.mjs';
const [n = 60, style = 'smart', level = 'standard'] = process.argv.slice(2); let runs = 0, used = 0, down = 0, dmg = 0, wins = 0; const hulls = {};
for (let i = 1; i <= +n; i++) { const { s } = playRun(i, style, level, { o: 1, e: 1 }); runs++; for (const h of s.history) if (h.expended) { used++; down += h.expended.down; dmg += h.expended.dmg; wins += h.result === 'win'; hulls[h.expended.hull] = (hulls[h.expended.hull] || 0) + 1; } }
console.log(`${style} ${level}: ${(used / runs).toFixed(1)} a run, ${Math.round(100 * down / used)}% destroyed the target, ${Math.round(dmg / used)} damage each, ${Math.round(100 * wins / used)}% of those rounds stopped`, hulls);
