// The war for Saturn: node test-campaign.mjs
import * as G from './src/game.js';
import * as B from './src/bot.js';
import * as Camp from './src/campaign/run.js';
import * as War from './src/campaign/war.js';
import * as Rules from './src/campaign/rules.js';
import * as Text from './src/campaign/text.js';
import { MOONS, STEPS, ORDER } from './src/campaign/moons.js';
import { MOON_BOSSES } from './src/campaign/bosses.js';
import { playMoon } from './tools/campaign.mjs';
import { dispatchFor, answerDispatch } from './src/story.js';
import { runToEnd, shipStats, step } from './src/sim.js';
import { REFITS, COLONY, STRIPE, STRIPES_MAX, lastRound } from './src/data.js';
import { BOARD, BEARINGS } from './src/geo.js';
let bad = 0, n = 0;
const check = (name, ok, more = '') => { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (more ? '  (' + more + ')' : '')); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copy = x => JSON.parse(JSON.stringify(x));
const fresh = (seed = 5, level = 'standard') => { const w = War.newWar(seed, level); return { w, s: G.newRun(War.seedFor(w, 'iapetus'), level, War.runExtras(w, 'iapetus')) }; };
const fight = s => G.resolveFight(s, runToEnd(G.startFight(s).battle)).entry;

// ---------- the single run is left alone ----------
{ const s = G.newRun(9);
  check('a plain run has no moon, no route and eight rounds', !s.moon && !s.camp && lastRound(s) === 8 && !Camp.nextSites(s).length && Camp.bearings(s) === null);
  let route = false; while (s.phase !== 'over') { if (s.phase === 'route') { route = true; break; } if (s.phase === 'salvage') B.smartSalvage(s); else { B.smartPrep(s); fight(s); } }
  check('and never opens a route map', !route); }

// ---------- the map of sites ----------
{ const { sites, rounds, start, waves, caps } = MOONS.iapetus.play, all = Object.entries(sites);
  check('one wave size and one fleet size for every round', waves.length === rounds && caps.length === rounds);
  check('every road leads one row down, to a site that exists', all.every(([, x]) => x.next.every(id => sites[id] && sites[id].row === x.row + 1)));
  const seen = new Set(), walk = id => { seen.add(id); sites[id].next.forEach(walk); }; walk(start);
  check('every site can be reached', all.every(([id]) => seen.has(id)));
  check('only the last site is a dead end', all.every(([, x]) => !x.next.length === !!x.last) && sites[start].row === 1 && all.find(([, x]) => x.last)[1].row === rounds);
  check('every fork is a real choice', all.every(([, x]) => x.next.length < 2 || new Set(x.next.map(id => Camp.prizeText(sites[id]) + sites[id].face)).size === x.next.length));
  check('every spare part on offer exists', all.every(([, x]) => !x.prize || !x.prize.part || REFITS[x.prize.part]));
  check('the last wave has a boss of its own', !!MOON_BOSSES[MOONS.iapetus.play.boss]); }

// ---------- soot and snow ----------
{ const soot = BOARD.find(c => Rules.isSoot(c.dir)).id, snow = BOARD.find(c => !Rules.isSoot(c.dir)).id, b = { moon: 'iapetus', tick: 0, litUntil: 0, dark: false }, at = (cell, side = 0) => ({ cell, side });
  const half = BOARD.filter(c => Rules.isSoot(c.dir)).length / BOARD.length;
  check('the two halves are about the same size', half > 0.4 && half < 0.6, Math.round(half * 100) + '% black');
  check('over the black half a ship dodges 15% more, on both sides', Rules.dodge(b, at(soot), 0.1) === 0.25 && Rules.dodge(b, at(soot, 1), 0.1) === 0.25 && Rules.dodge(b, at(snow), 0.1) === 0.1);
  check('over the white half its guns are 15% faster, on both sides', Rules.haste(b, at(snow)) === 1.15 && Rules.haste(b, at(snow, 1)) === 1.15 && Rules.haste(b, at(soot)) === 1);
  check('a colony gets neither', Rules.haste(b, { ...at(snow), fixed: true }) === 1 && Rules.dodge(b, { ...at(soot), fixed: true }, 0) === 0);
  b.litUntil = 9;
  check('the lamp takes dodge from your ships over the black half, not from the hunter', Rules.dodge(b, at(soot), 0.4) === 0 && Rules.dodge(b, at(soot, 1), 0.1) === 0.25 && Rules.dodge(b, at(snow), 0.1) === 0.1);
  b.dark = true;
  check('when the lamp goes out the whole moon is black, for both sides', !Rules.isLit(b, at(soot)) && Rules.dodge(b, at(snow), 0) === 0.15 && Rules.haste(b, at(snow, 1)) === 1);
  check('no moon, no rule', Rules.dodge({ moon: null }, at(soot), 0.1) === 0.1 && Rules.haste({ moon: null }, at(snow)) === 1); }

// ---------- a round, a route, a prize ----------
{ const { s } = fresh();
  check('a moon starts at its first site and runs six rounds', s.camp.site === 'slope' && lastRound(s) === 6);
  check('you cannot sail on before the fight', !G.takeRoute(s, 'plain').ok);
  B.smartPrep(s); const flux = s.flux, e = fight(s); if (s.phase === 'salvage') B.smartSalvage(s);
  check('after the fight comes the route', s.phase === 'route' && e.site && e.site.id === 'slope', e.result);
  check('you can only go where the road goes', !G.takeRoute(s, 'lamp').ok && !G.takeRoute(s, 'berth').ok && s.phase === 'route');
  const t = copy(s);
  check('a run saved on the map carries on from there', G.takeRoute(t, 'plain').ok && G.takeRoute(s, 'plain').ok && same(t, s) && s.round === 2 && s.phase === 'prep');
  const faces = Camp.bearings(s);
  check('a wave from the black half comes over the black half', faces.length > 0 && faces.every(i => Rules.isSoot(BEARINGS[i].dir))); }
{ const { s } = fresh(); const pay = (site, won = true, entry = { fleet: [] }, give = {}) => { s.camp.site = site; return Camp.settle(s, won, entry, give); };
  const f0 = s.flux; pay('depot', false); const lost = s.flux; pay('depot');
  check('a prize is paid only for a wave stopped', lost === f0 && s.flux === f0 + 4);
  pay('plain'); check('a spare part goes in the stores', s.parts.at(-1) === 'veil');
  s.colony.hp = 100; pay('farm'); check('the dishes mend the colony', s.colony.hp === 250);
  const en = (s.mods || {}).energy || 0; pay('dish'); check('Dish Nine pays Energy', s.mods.energy === en + 1);
  const f1 = s.flux; pay('yard', true, { fleet: [] }, { cruiser: () => null }); check('with no room for the ship you get Flux', s.flux === f1 + 4);
  s.camp.site = 'berth'; s.colony.hp = 500; s.fleet.push({ uid: 99, id: 'x', damaged: true }); const last0 = MOONS.iapetus.play; Camp.rest(s);
  check('a rest repairs the fleet and the colony', !s.fleet.at(-1).damaged && s.colony.hp === COLONY.hp);
  s.camp.site = 'lamp'; s.round = 6; check('and makes the last wave bigger', Camp.waveSize(s) === last0.waves[5] + last0.late); }

// ---------- stripes ----------
{ const st = rank => shipStats({ uid: 1, side: 0, hull: 'cruiser', roles: ['lance'], refits: [], power: 'none', rank }, {}), a = st(0), b = st(1);
  check('a stripe is worth 8% hull', STRIPE === 0.08 && STRIPES_MAX > 0 && Math.abs(b.hp / a.hp - 1.08) < 0.01, a.hp + ' to ' + b.hp); }

// ---------- lost for good ----------
{ let found = null, late = false;
  for (let seed = 1; seed < 40 && !found; seed++) {
    const { s } = fresh(seed, 'relentless');
    while (s.phase !== 'over' && !found) {
      if (s.phase === 'route') { G.takeRoute(s, Camp.nextSites(s)[0].id); continue; }
      if (s.phase === 'salvage') { B.smartSalvage(s); continue; }
      B.randomPrep(s); const risk = s.fleet.filter(f => Camp.atRisk(s, f)).map(f => f.uid), before = s.camp.gone.length; fight(s);
      const gone = s.camp.gone.slice(before); if (gone.some(g => !risk.includes(g.uid))) late = true;
      if (gone.length) found = { s, g: gone[0] };
    }
  }
  check('a damaged ship destroyed again is gone', !!found && !found.s.fleet.some(f => f.uid === found.g.uid));
  check('a sound ship never is', !late);
  if (found) { const s = found.s; s.phase = 'over'; s.over = s.over || { won: false }; const w = War.finishMoon(War.newWar(1, 'standard'), s, []);
    w.over = null; check('and is not in the vault on the next moon', w.gone.some(g => g.id === found.g.id) && !G.newRun(4, 'standard', War.runExtras(w, 'iapetus')).vault.some(v => v.id === found.g.id)); } }

// ---------- how a moon ends, and what it leaves ----------
const ended = (result, hp, exposure = 10) => { const { w, s } = fresh(); s.history.push({ result, round: 6, fleet: [] }); s.colony.hp = hp; s.exposure = exposure; s.over = { won: result === 'win' }; s.phase = 'over'; s.fleet = [1, 2, 3, 4, 5].map(i => ({ uid: i, id: 'ship' + i, name: 'S' + i, hull: 'frigate', roles: ['L'], refits: [], power: 'x', rank: i === 5 ? 1 : 0 })); return { w, s }; };
{ const how = (r, hp, x) => Camp.outcome(ended(r, hp, x).s);
  check('held, scarred, fallen and found', how('win', 300) === 'held' && how('win', 299) === 'scarred' && how('loss', 300) === 'scarred' && how('loss', 299) === 'fell' && how('win', 600, 100) === 'found');
  const { w, s } = ended('win', 600, 21), h = War.finishMoon(w, s, [5, 1, 2, 3]);
  check('three ships sail on and the rest stand guard', h.fleet.length === 3 && h.guard.iapetus.length === 2);
  check('the best ship is offered first', War.survivors(s)[0].uid === 5);
  check('half the Exposure fades', h.exposure === 10);
  check('Long Ear pays Energy on the next moon', War.warMods(h).energy === 1 && h.marks[0].good);
  check('the fork is Titan or Hyperion', same(War.choices(h), ['titan', 'hyperion']));
  const t = War.sail(h, 'titan');
  check('the moon you do not choose is given up, and that lasts', t.now === 'titan' && War.stateOf(t, 'hyperion') === 'left' && War.warMods(t).exposure === 6 && !War.choices(t).length);
  check('you cannot sail where there is no road', War.sail(h, 'mimas') === h && War.sail(t, 'hyperion') === t);
  const lost = ended('loss', 100), f = War.finishMoon(lost.w, lost.s, [1]);
  check('when a moon falls its guard falls with it', f.gone.length === 4 && !f.guard.iapetus && f.fleet.length === 1 && War.warMods(f).known === true);
  const seen = ended('win', 600, 100), o = War.finishMoon(seen.w, seen.s, [1]);
  check('Earth found ends the war', o.over && !o.over.won && !War.choices(o).length);
  check('a war is not changed in place', same(w, War.newWar(5, 'standard'))); }
{ // Everything a mark promises has to reach the next moon's run.
  const next = (id, k) => { const w = War.newWar(5, 'standard'); w.marks = [{ moon: id, mods: MOONS[id][k].mods }]; w.fleet = []; return G.newRun(77, 'standard', War.runExtras(w, 'iapetus')); }, base = next('iapetus', 'held');
  const plain = G.newRun(77, 'standard', War.runExtras(War.newWar(5, 'standard'), 'iapetus'));
  check('half an ear pays 2 Flux', next('iapetus', 'scarred').flux === plain.flux + 2);
  check('giving up Rhea costs 3 Flux', next('rhea', 'left').flux === plain.flux - 3);
  check('giving up Hyperion adds 6 Exposure', next('hyperion', 'left').exposure === plain.exposure + 6);
  check('giving up Dione costs 100 hull', next('dione', 'left').colony.hp === plain.colony.hp - 100);
  check('Hyperion sends a derelict', next('hyperion', 'held').fleet.length === plain.fleet.length + 1);
  check('Long Ear gives an Energy', G.energyMax(base) === G.energyMax(plain) + 1); }
check('a war is five moons long, and every fork points both ways', STEPS.length === 5 && ORDER.every(id => !MOONS[id].fork || (MOONS[MOONS[id].fork].fork === id && MOONS[id].left)));

// ---------- whole moons ----------
{ let ok = true, ends = {}, twice = true;
  for (let seed = 1; seed <= 12; seed++) for (const style of ['smart', 'random']) {
    const w = War.newWar(seed, 'standard'), s = playMoon(w, 'iapetus', style);
    ends[Camp.outcome(s)] = (ends[Camp.outcome(s)] || 0) + 1;
    if (s.camp.path.length !== s.round || !Camp.outcome(s)) ok = false;
    if (seed < 4 && !same(s, playMoon(w, 'iapetus', style))) twice = false;
  }
  check('24 wars reach an ending', ok, JSON.stringify(ends));
  check('the same war deals the same moon', twice);
  const { w } = fresh(8); let s = playMoon(w, 'iapetus', 'smart'), t = copy(War.newWar(8, 'standard'));
  check('a war survives being saved', same(War.finishMoon(w, s, [s.fleet[0].uid]), War.finishMoon(t, copy(s), [s.fleet[0].uid]))); }

// ---------- the boss ----------
{ let lit = 0, dark = 0;
  for (let seed = 1; seed <= 8; seed++) { const w = War.newWar(seed, 'standard'), s = G.newRun(War.seedFor(w, 'iapetus'), 'standard', War.runExtras(w, 'iapetus'));
    while (s.phase !== 'over' && s.round < 6) { if (s.phase === 'route') G.takeRoute(s, Camp.nextSites(s)[0].id); else if (s.phase === 'salvage') B.smartSalvage(s); else { B.smartPrep(s); fight(s); } }
    while (s.phase === 'salvage') B.smartSalvage(s); if (s.phase === 'route') G.takeRoute(s, 'lamp'); if (s.phase !== 'prep') continue;
    B.smartPrep(s); const b = G.startFight(s).battle; while (!b.over) { step(b); if (b.tick < b.litUntil) lit++; if (b.dark) dark++; } }
  check('the lamp is lit in real fights', lit > 0); check('and goes out when the boss is half beaten', dark > 0); }

// ---------- the words ----------
{ const { s } = fresh(); let free = true, any = 0;
  for (const list of Object.values(Text.MOON_DISPATCHES)) for (const d of list) { any++; if (!d.options.some(o => !o.cost && !o.exposure && !(o.flux < 0))) free = false; }
  check('every message has an answer that costs nothing', any === 4 && free);
  s.round = 2; const d = dispatchFor(s); check('a moon tells its own story', !!d && d.id.startsWith('i-')); answerDispatch(s, 0);
  check('every way a moon can end has words', ['held', 'scarred', 'fell', 'found'].every(k => Text.MOON_ENDINGS.iapetus[k].text));
  const words = JSON.stringify([Text.WAR_OPENING, Text.MOON_OPENING, Text.MOON_DISPATCHES, Text.MOON_ENDINGS, Text.FLAG_ENDS, Text.REST_LINES, Text.FORK, MOONS]);
  check('no em dashes', !/—/.test(words));
  check('Australian spelling', !/\b(color|gray|armor|harbor|center|defense|honor|meter[s]? away|organiz\w*|recogniz\w*)\b/i.test(words));
  check('nobody is aboard, and the hidden number stays hidden', !/\b(crews?|pilots?|sailors?)\b/i.test(words) && !/cosmic attention/i.test(words)); }

console.log(`${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
