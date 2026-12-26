// Pledges, and what was fixed beside them: node test-pledge.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import * as P from './src/pledge.js';
import { runToEnd, shipStats } from './src/sim.js';
import { effectText } from './src/story.js';
import { BOARD, dot } from './src/geo.js';
import { COLONY } from './src/data.js';
let bad = 0, n = 0; const ok = (name, v) => { n++; if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + name); };
const ready = (x, seed = 11, rounds = 0) => { const s = G.newRun(seed, 'standard', x); for (let i = 0; i < rounds; i++) { B.smartPrep(s); const b = G.startFight(s).battle; runToEnd(b); G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); } B.smartPrep(s); if (s.pledge) P.drop(s); s.flux += 20; return s; };
const on = s => s.fleet.find(f => f.placed && (f.marks || 0) < 2);
{ const s = ready(null); ok('a run without the switch takes no pledges', !P.back(s, on(s).uid, P.deedsOf(s)[0]).ok && !s.pledge); }
{ const s = ready({ p: 1 }), f = on(s), had = s.flux; ok('a pledge costs what it says', P.back(s, f.uid, P.deedsOf(s)[0]).ok && s.flux === had - P.stakeOf(s, f));
  ok('withdrawing gives it all back', P.drop(s).ok && s.flux === had && !s.pledge);
  const g = s.fleet.filter(x => x.placed)[1]; P.back(s, f.uid, P.deedsOf(s)[0]); P.back(s, g.uid, P.deedsOf(s)[1]); ok('only one at a time, and changing ships costs nothing', s.flux === had - P.stakeOf(s, g) && s.pledge.uid === g.uid);
  s.flux = 0; ok('a stake already down counts towards the next', P.closed(s, f, P.deedsOf(s)[0]) === (s.pledge.stake < P.stakeOf(s, f) ? 'Not enough Flux.' : null)); }
{ const s = ready({ p: 1 }, 12, 2), f = on(s), had = s.flux; P.back(s, f.uid, P.deedsOf(s)[0]); G.unplace(s, f.uid); const r = G.startFight(s); ok('a ship left out of the fight gives the stake back', r.ok && !s.pledge && s.flux === had); }
{ const s = ready({ p: 1 }, 12, 2), f = on(s), had = s.flux; P.back(s, f.uid, P.deedsOf(s)[0]); const r = G.sendBack(s, f.uid); ok('so does one sent back to the vault', r.ok && !s.pledge && s.flux >= had); }
{ let kept = 0, lost = 0, right = true; for (let seed = 1; seed <= 25; seed++) for (const k of [0, 1]) { const s = ready({ p: 1 }, seed, 1 + seed % 3); const f = on(s); if (!f) continue; const m = f.marks || 0, deed = P.deedsOf(s)[k]; P.back(s, f.uid, deed); const stake = s.pledge.stake, b = runToEnd(G.startFight(s).battle), had = s.flux, u = b.units.find(x => x.uid === f.uid), e = G.resolveFight(s, b).entry, paid = s.flux - had - b.loot;
    const did = b.result === 'win' && { hunt: u.kills >= P.PLEDGE.kills[u.hull], first: b.firstKill === u.uid, steady: u.dealt > 0 && u.hp > u.maxHp / 2, ambush: u.underline && u.kills > 0, van: u.alive && u.startShell === 0 && dot(BOARD[u.startCell].dir, b.approachDir) > 0.35 }[deed];
    if (e.pledge.kept !== !!did || (f.marks || 0) !== m + (did ? 1 : 0) || paid !== (did ? stake : 0) || s.pledge) right = false; if (e.pledge.kept) kept++; else lost++; }
  ok(`kept and lost pledges pay as they say (${kept} kept, ${lost} lost)`, right && kept > 5 && lost > 5); }
{ const f = { hull: 'cruiser', roles: ['lance'], refits: [] }, a = shipStats(f, null), z = shipStats({ ...f, marks: 1 }, null); ok('a mark is 15% more hull and damage', Math.abs(z.hp / a.hp - 1.15) < 0.01 && Math.abs(z.dmg / a.dmg - 1.15) < 0.01); }
{ const s = ready({ p: 1 }), f = on(s); f.marks = 1; ok('a mark goes into the fight', G.battleSpecs(s).find(x => x.uid === f.uid).marks === 1); f.marks = 2; ok('two marks is the most', !P.back(s, f.uid, P.deedsOf(s)[0]).ok); f.marks = 0; s.wave.boss = true; ok('none on the last wave', !P.back(s, f.uid, P.deedsOf(s)[0]).ok); }
{ const seen = [1, 2, 3, 4, 5, 6, 7].map(round => P.deedsOf({ seed: 5, round }).join()); ok('the pair of deeds changes every round', seen.every((d, i) => d !== seen[i - 1])); }
{ let right = true, told = true; for (let seed = 1; seed <= 20; seed++) { const s = ready({ p: 1 }, seed, 1), f = on(s), dir = G.approachDirOf(s); s.scanned = false; if (!/scan/.test(P.placedFor(s, f, 'van', dir))) told = false; s.scanned = true; const says = ['ambush', 'van'].map(d => /is in place/.test(P.placedFor(s, f, d, dir))), b = G.startFight(s).battle, u = b.units.find(x => x.uid === f.uid);
    if (f.power !== 'float' && f.power !== 'notice') ['ambush', 'van'].forEach((deed, i) => { const at = P.standing({ pledge: { uid: f.uid, deed } }, b).so; if (says[i] === /^not/.test(at)) right = false; }); }
  ok('the side of the wave stays hidden until a scan', told); ok('and what the sheet says of a place is what the fight counts', right); }
{ let same = true, right = true, some = 0; for (let seed = 1; seed <= 12; seed++) { const s = G.newRun(seed, 'standard', { p: 1 }); B.repeatPrep(s, 0); const b = runToEnd(G.startFight(s).battle); G.resolveFight(s, b); if (s.phase === 'salvage') B.smartSalvage(s); G.scan(s); for (const f of s.fleet.filter(x => !x.placed)) G.sendBack(s, f.uid); const before = JSON.stringify(s), cost = B.formCost(s); if (JSON.stringify(s) !== before) same = false; const e = G.energyLeft(s); B.formUp(s); if (e - G.energyLeft(s) !== cost) right = false; if (cost) some++; }
  ok('pricing Form up changes nothing', same); ok(`and the price is right (${some} cost Energy)`, right && some > 2); }
{ const s = ready(null); s.colony.hp = COLONY.hp; ok('a gift of hull to a whole colony says so', /already whole/.test(effectText({ colony: 120 }, s))); s.colony.hp = COLONY.hp - 50; ok('and a part gift says how much', /\+50 colony/.test(effectText({ colony: 120 }, s))); }
{ const words = Object.values(P.DEEDS).map(d => d.name + d.text({ hull: 'titan' })).join(' ') + P.PRIZE; ok('no crew, no dashes, nothing hidden', !/crew|captain|Attention|\u2014/i.test(words)); }
console.log(`\n${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
