// Play a run from the command line, seeing only what the page shows a player.
// Used by the AI playtesters.
//   node tools/table.mjs <save.json> new [seed] [calm|standard|relentless] [plain|charter id|YYYY-MM-DD]
//   node tools/table.mjs <save.json> "pull escrow; form; launch"
import fs from 'node:fs';
import * as G from '../src/game.js';
import { formUp, formCost } from '../src/bot.js';
import { BOARD, LOW, HIGH, BEARINGS, SHELL_NAMES, dot, zoneOf } from '../src/geo.js';
import { HULLS, ROLES, ROLE_ORDER, packBonus, DOCTRINE, REFITS, REFIT_ORDER, POWERS, RULES, DEFENCES, DEFENCE_ORDER, COLONY, REINFORCE, PLANS, planText, LEVELS, HUNTER_PATTERNS, VAULT_LEVEL_ROUND, sendBackRefund } from '../src/data.js';
import { shipStats, paced, step } from '../src/sim.js';
import * as Chase from '../src/chase.js';
import { FIELDS, cellNote } from '../src/fields/fields.js';
import { ORDERS, ORDER, ORDER_LIST, give } from '../src/orders.js';
import { dispatchFor, answerDispatch } from '../src/story.js';
import { SECTORS, STRAYS, chooseSector, sectorOf, prizeText } from '../src/replay/sectors.js';
import { bossText, bossEnding, bossOf, bellTolls } from '../src/replay/bosses.js';
import { dailyFor, isDay } from '../src/replay/daily.js';
import { charterOf } from '../src/replay/charters.js';
import { modText } from '../src/replay/mods.js';

const [file, ...rest] = process.argv.slice(2);
if (!file || !rest.length) { console.log('usage: table.mjs <save.json> new [seed] [level] | "command; command"'); process.exit(1); }
const out = [], p = t => out.push(t);
const T0 = JSON.parse(process.env.TUNE || '{}');
Object.assign(RULES, T0.rules || {});

const HELP = `Commands (separate several with ;):
  look | help | cells | ship <uid or vault id> | hunter | parts
  pull <vault id>        buy a ship on offer        hold <vault id>   keep it on offer next round
  reroll                 1 Flux, a new six          send <uid>        back to the vault for a part refund
  place <uid> low|high <cell>    bench <uid>        form              the Form up button: places ships for you
  refit <uid> <refit>    uses a spare part if you have one
  repair <uid> | patch (colony) | build <site 0-5> flak|rail|shield|spire | scrap <site>
  reinforce <site>       ${REINFORCE.cost} Flux: double hull, stronger gun, shield or sensor
  burn                   ${RULES.burnFlux} Flux for 1 more Energy this round, up to ${RULES.burnMax} times
  scan                   3 Energy: the wave, its side and its plan
  launch [orders]        fight the round. Orders are paid with leftover Energy, ${ORDER.cost} each, once a fight, at a second you
                         choose: launch guns@6 brace@12 dark@15. ${ORDER_LIST.map(k => k + ' = ' + ORDERS[k].text).join(' ')}
  salvage <1-3>          after a fight
  press [orders]         after stopping a wave in rounds 3 to 7: chase its tail before you pick salvage
  answer <1-3>           reply to a message         sector <name|none>  cross a strange sector, or don't`;

function shipLine(f, counts) {
  const st = counts ? G.cardStats(s, f) : paced(shipStats(f, counts), f.power || f.id);
  return `${HULLS[f.hull].name}, ${f.roles.map(r => ROLES[r].name).join('+')} | hull ${st.hp} dmg ${st.dmg} every ${st.everyS}s range ${st.range} dodge ${Math.round(st.evasion * 100)}%${st.cloakS ? ' cloak ' + st.cloakS + 's' : ''} | ${POWERS[f.power || f.id] || ''}`;
}
function cellLabel(s, id) {
  const c = BOARD[id], colony = Math.round(Math.acos(Math.max(-1, Math.min(1, dot(c.dir, G.colonyDir())))) * 180 / Math.PI);
  const z = s.scanned ? ' ' + { front: 'FACING WAVE', flank: 'flank', under: 'FAR SIDE' }[zoneOf(id, BEARINGS[s.wave.approach].dir)] : '';
  return `${id} (lat ${Math.round(c.lat)}, lon ${Math.round(c.lon)}, ${colony}° from colony${z})`;
}
// What stands in front of the board until the player answers it.
function waiting(s) {
  if (s.phase !== 'prep') return null;
  const d = dispatchFor(s);
  if (d) {
    p(`MESSAGE from ${d.from}: ${d.title}. ${d.body}`);
    d.options.forEach((o, i) => p(`  answer ${i + 1}: ${o.label} (${o.effect})${o.can ? '' : ' [closed: ' + o.why + ']'}`));
    return 'Answer the message first.';
  }
  if (s.sector && !s.sector.pick) {
    p(`CHOOSE YOUR SKY. The rule applies to both sides for this fight. One extra ${HUNTER_PATTERNS[STRAYS[s.round]].name} joins the wave, and you are paid if you stop it.`);
    for (const k of s.sector.options) p(`  sector ${k}: ${SECTORS[k].name}. ${SECTORS[k].text} ${SECTORS[k].rule} Stop the wave: ${prizeText(s, k)}`);
    p('  sector none: ordinary space, no extra ship, no pay');
    return 'Choose a sector first.';
  }
  if ((s.wave.rare || bellTolls(s)) && !s.bossTold) {
    const t = bossText(bossOf(s), s.wave.copied); s.bossTold = true;
    p(`${t.eyebrow.toUpperCase()}: ${t.title}. ${t.warn} ${t.rule} It leads the last wave.`);
  }
  return null;
}
function look(s) {
  if (s.phase === 'over') { p(`RUN OVER. ${s.over.won ? 'SURVIVED' : 'LOST'}: ${s.over.why} Rounds: ${s.history.map(h => h.round + ':' + h.result).join(' ')}. Exposure ${s.exposure}, colony ${s.colony.hp}.`); return; }
  p(`== Round ${s.round}/${RULES.rounds} (${LEVELS[s.level].name}) | Flux ${s.flux} | ${s.phase === 'prep' ? 'Energy ' + G.energyLeft(s) + '/' + G.energyMax(s) + ' | ' : ''} Exposure ${s.exposure}/100 | Colony ${s.colony.hp}/${COLONY.hp}, mends ${LEVELS[s.level].mend} a round, patch costs ${G.patchCost(s)}${s.colony.known ? ', the hunter knows where it is' : ''} | Fleet ${G.deployed(s).length}/${G.cap(s)} placed`);
  if (s.phase === 'salvage') { if (s.chase) p(`PRESS ON? Its rearguard never joined the fight and is leaving orbit now: ${Chase.namesOf(s.chase)}, strength ${Chase.theirs(s.chase)}. Yours, as they are: strength ${Chase.ours(s.chase)} (${s.chase.fit.map(f => G.deployed(s).find(x => x.uid === f.uid).name + ' ' + Math.round(100 * f.frac) + '%').join(', ')}). Win: each ship still flying earns a stripe, ${Chase.PCT}% more hull and damage for the rest of the run (up to three), and you take two pieces of salvage. Lose: no salvage at all, and at least ${Chase.CHASE.breach} more Exposure. Win or lose, a ship knocked out needs repair. Energy for ${Chase.ordersLeft(s.chase)} more orders. The colony's guns cannot reach. Command: press [orders]`); if (s.salvageTwice) p('  You earned two pieces of salvage. Take one, then another.'); if (!s.salvage.length) p('  The salvage is gone. Command: salvage 1 to go on'); s.salvage.forEach((o, i) => p(`  Salvage ${i + 1}: ${o.title}. ${o.text} ${o.kind === 'derelict' ? POWERS[o.id] || '' : ''}`)); return; }
  if (sectorOf(s)) p(`Sector: ${SECTORS[sectorOf(s)].name}. ${SECTORS[sectorOf(s)].rule} Stop the wave: ${prizeText(s, sectorOf(s))}`);
  if (s.field) p(`Battlefield: ${FIELDS[s.field.id].name}. ${FIELDS[s.field.id].rule} ${FIELDS[s.field.id].plan} Cells: ${(s.field.cells || BOARD.filter(c => cellNote(s.field, LOW, c.id)).map(c => c.id + ' (' + cellNote(s.field, LOW, c.id) + ')')).join(', ')}`);
  p(`Hunter: ${s.wave.boss && !s.scanned ? 'Main fleet inbound. If it gets through, that alone adds ' + G.lossBase(s, true) + ' Exposure. The colony’s bulkheads will not hold this time.' : s.wave.voice || s.wave.lines[0]}`);
  if (s.scanned) wave(s);
  for (const f of s.fleet) if (G.isRanged(s, f)) p(`  RANGED: #${f.uid} ${f.name} stands in a cell the hunter has measured. Fire there cannot be dodged and hits 40% harder. Move it one cell to spoil that.`);
  const c = G.playerRoleCounts(s), t = G.doctrineTiers(s);
  p('Doctrine: ' + ROLE_ORDER.map(r => ROLES[r].name + ' ' + c[r] + (t[r].tier ? ' (' + DOCTRINE[r][t[r].tier] + ')' : '')).join(', '));
  p('Pack: ' + c.pack + ' Corvettes and Destroyers placed' + (packBonus(c.pack) ? ', each +' + Math.round(100 * packBonus(c.pack)) + '% hull and damage' : ' (bonus starts at 3)'));
  p('Fleet:'); if (!s.fleet.length) p('  none');
  for (const f of s.fleet) p(`  #${f.uid} ${f.name}${f.rank ? ' ' + '▲'.repeat(f.rank) : ''}${f.damaged ? ' [DAMAGED 60% hull, repair ' + G.repairCostOf(f) + ']' : ''} ${f.placed ? SHELL_NAMES[f.placed.shell] + ' cell ' + cellLabel(s, f.placed.cell) : 'RESERVE'}${f.fresh ? '' : ' move ' + G.moveCost(f) + ' Energy'} | refits ${f.refits.length}/${HULLS[f.hull].slots} ${f.refits.map(r => REFITS[r].name).join(', ')} | ${shipLine(f, c)}`);
  if (s.parts.length) p('Spare parts: ' + s.parts.join(', '));
  p('Form up would cost ' + formCost(s) + ' Energy.' + (s.scanned ? '' : ' A scan costs ' + RULES.scanEnergy + '.'));
  p('Vault offers:'); for (const v of G.offeredShips(s)) p(`  ${v.id}: ${v.name} ${HULLS[v.hull].cost} Flux${s.held === v.id ? ' [HELD]' : ''} | ${shipLine(v, null)}`);
  if (s.defences.length) p('Defences: ' + s.defences.map(d => d.site + ' ' + DEFENCES[d.type].name + (d.reinforced ? ' (reinforced)' : '')).join(', '));
}
function wave(s) {
  const w = s.wave;
  p(`SCAN: ${PLANS[w.plan].name}. ${planText(w)} ${w.ships.length} ships, mainly from ${BEARINGS[w.approach].name}${w.pincer != null ? ', others from ' + BEARINGS[w.pincer].name : ''}`);
  for (const x of w.ships) p(`  ${x.name}: ${HULLS[x.hull].name} ${x.roles.map(r => ROLES[r].name).join('+')}${x.group !== 'main' ? ' [' + x.group + ']' : ''}${x.refits.length ? ' {' + x.refits.map(r => REFITS[r].name).join(', ') + '}' : ''} ${(HUNTER_PATTERNS[x.pattern] || {}).note || ''}`);
}
function fight(s, orders = [], chase = false) {
  const plan = orders.map(x => x.split('@')).map(([id, at]) => ({ id, at: +at || 0 }));
  const r = chase ? G.startChase(s) : G.startFight(s); if (!r.ok) return r;
  const b = r.battle, by = new Map(b.units.map(u => [u.uid, u])), fired = new Map();
  p(chase ? '-- You press on after the tail of the wave' : `-- Fight, round ${s.round}: contact from ${BEARINGS[s.wave.approach].name}`);
  while (!b.over) {
    for (const o of plan) if (!o.done && b.tick >= o.at * RULES.tickHz) { o.done = true; const r = give(b, o.id); p('  ' + o.at + 's order ' + (r.ok ? ORDERS[o.id].name + '.' : 'REFUSED: ' + r.msg) + ' In sight then: ' + b.units.filter(u => u.side === 1 && u.alive && b.seen[0].has(u.uid)).length + ' hunter ships, fleet hull ' + Math.round(b.units.filter(u => u.side === 0 && !u.fixed).reduce((n, u) => n + u.hp, 0))); }
    step(b);
    const at = (b.tick / RULES.tickHz).toFixed(0) + 's ';
    for (const e of b.events) {
      const u = e.uid != null ? by.get(e.uid) : null;
      if (e.type === 'destroyed') p('  ' + at + (u.side ? 'KILL ' : 'LOST ') + u.name + ' (by ' + (by.get(e.by) ? by.get(e.by).name : 'the battlefield') + ')' + (u.side || u.fixed ? '' : u.power === 'freight' ? ', comes back whole' : ', comes back damaged'));
      else if (e.type === 'power' && u) fired.set(u.name, (fired.get(u.name) || 0) + 1);
      else if (e.kind === 'rain') fired.set('Ring rain hits', (fired.get('Ring rain hits') || 0) + 1);
      else if (e.type === 'strange') { const k = { echo: 'is still there:', quiet: 'goes silent:', door: 'the Slow Door opens' }[e.kind] || e.kind; p('  ' + at + k + ' ' + (e.to != null ? by.get(e.to).name : u ? u.name : '')); }
      else if (e.type === 'lastPass') p('  ' + at + 'fleet lost: the wave has ' + RULES.lastPassS + 's at the colony, then leaves');
      else if (e.type === 'arrive') p('  ' + at + 'late arrival: ' + u.name);
      else if (e.type === 'colonyFound') p('  ' + at + 'the hunter sights the colony');
      else if (e.type === 'sealed') p('  ' + at + 'bulkheads seal, the colony takes no more this fight');
    }
  }
  if (chase) {
    const { entry } = G.settleChase(s, b), c = entry.chase;
    p(`${c.won ? 'NONE OF THEM GOT HOME' : 'THEY GOT AWAY'} after ${c.seconds}s (${b.why}). ${c.kills}/${c.size} destroyed, Exposure +${c.gained}, now ${entry.exposure} of 100.${c.striped.length ? ' A stripe for ' + c.striped.join(', ') + '.' : ''}${c.lost.length ? ' Knocked out: ' + c.lost.join(', ') + '.' : ''}`);
    p('  Damage dealt: ' + c.fleet.map(x => x.name + ' ' + x.dealt + (x.alive ? '' : ' OUT')).join(', '));
    return { ok: true, msg: '' };
  }
  const { entry } = G.resolveFight(s, b);
  p(`${entry.result === 'win' ? 'WAVE STOPPED' : 'WAVE GOT THROUGH'} after ${entry.seconds}s (${entry.why}). ${entry.kills}/${entry.waveSize} destroyed, colony -${entry.colonyDamage}, ${entry.heard ? 'Listener signalled ' + entry.heard + (entry.heard === 1 ? ' time, ' : ' times, ') : ''}Exposure +${entry.gained}, now ${entry.exposure} of 100.${entry.shielded ? ' Shield domes soaked ' + entry.shielded + '.' : ''} Plan was ${PLANS[entry.plan].name}.`);
  p('  Damage dealt: ' + entry.fleet.map(x => x.name + ' ' + x.dealt + (x.kills ? ' (' + x.kills + (x.kills === 1 ? ' kill)' : ' kills)') : '') + (x.alive ? '' : ' KNOCKED OUT')).join(', '));
  if (entry.raiders.length) p('  Colony hit by: ' + entry.raiders.map(x => x.n + ' ' + x.name + ' ' + x.dmg).join(', '));
  if (entry.guns.length) p('  Defences dealt: ' + entry.guns.map(x => x.name + ' ' + x.dealt + (x.kills ? ' (' + x.kills + ' kills)' : '')).join(', '));
  if (entry.burst >= 60) p('  Bursting shells did ' + entry.burst + ' damage to ships standing side by side');
  if (fired.size) p('  Powers that fired: ' + [...fired].map(([n, k]) => n + ' ' + k).join(', '));
  if (entry.razed.length) p('  Defences lost: ' + entry.razed.join(', '));
  if (entry.orders) p('  Orders: ' + entry.orders.map(o => ORDERS[o.id].name + ' ' + { guns: 'did ' + o.n + ' damage', brace: 'kept off ' + o.n, dark: 'hid ' + o.n + ' ships' }[o.id]).join(', '));
  for (const o of plan) if (!o.done) p('  Order ' + o.id + ' was never given: the fight ended first');
  if (entry.sector) p('  Sector ' + SECTORS[entry.sector.id].name + ': ' + (entry.sector.prize ? 'paid ' + entry.sector.prize : 'no pay'));
  if (entry.boss) p('  ' + (entry.boss.down ? bossEnding(s, entry) : 'The rare boss is still out there.'));
  return { ok: true, msg: '' };
}
// The page starts runs with rare bosses and strange sectors on.
function start(seed = 1, level = 'standard', extra = '') {
  if (extra === 'plain') return G.newRun(+seed, level);
  const x = { b: 1, s: 1, f: 1, o: 1, c: 1 };
  if (isDay(extra)) { const d = dailyFor(extra); p(`Daily challenge: ${d.twist.name}. ${d.twist.note} ${modText(d.twist.mods).join(', ')}`); return G.newRun(d.seed, d.level, { ...x, daily: extra }); }
  if (extra) { const c = charterOf(extra); x.charter = c.id; p(`Charter: ${c.name}. ${c.note} ${modText(c.mods).join(', ')}`); }
  return G.newRun(+seed, level, x);
}

let s = rest[0] === 'new' ? start(...rest.slice(1)) : JSON.parse(fs.readFileSync(file, 'utf8'));
const cmds = rest[0] === 'new' ? ['look'] : rest.join(' ').split(';').map(x => x.trim()).filter(Boolean);
for (const line of cmds) {
  const [c, a, b, d] = line.split(/\s+/); let r = null;
  const stop = c === 'answer' || c === 'sector' ? null : waiting(s);
  if (stop) { p(`> ${line}: WAITING. ${stop}`); continue; }
  if (c === 'look') look(s);
  else if (c === 'answer') { r = dispatchFor(s) ? answerDispatch(s, +a - 1) : { ok: false, msg: 'No message is waiting.' }; if (r.ok) { r.msg = `${r.after} (${r.effect})`; } }
  else if (c === 'sector') r = chooseSector(s, a);
  else if (c === 'help') p(HELP);
  else if (c === 'hunter') { s.wave.lines.forEach(l => p('  ' + l)); if (s.scanned) wave(s); }
  else if (c === 'cells') for (const x of BOARD) p('  ' + cellLabel(s, x.id) + ' next to ' + x.neighbours.join(','));
  else if (c === 'parts') { for (const k of REFIT_ORDER) p(`  ${k}: ${REFITS[k].name} ${REFITS[k].cost} Flux. ${REFITS[k].blurb}`); for (const k of DEFENCE_ORDER) p(`  build ${k}: ${DEFENCES[k].name} ${DEFENCES[k].cost} Flux. ${DEFENCES[k].blurb}`); }
  else if (c === 'ship') { const f = s.fleet.find(x => x.uid === +a) || s.vault.find(x => x.id === a); p(f ? `${f.name}: ${shipLine(f, s.fleet.includes(f) ? G.playerRoleCounts(s) : null)} ${f.roles.map(x => ROLES[x].name + ': ' + ROLES[x].blurb).join(' ')} Send back +${sendBackRefund(f.hull)} Flux.${f.level > 1 && !G.vaultOpen(s, f) ? ' Opens round ' + VAULT_LEVEL_ROUND[f.level] : ''}` : 'No such ship.'); }
  else if (c === 'pull') r = G.pull(s, a);
  else if (c === 'hold') r = G.holdOffer(s, a);
  else if (c === 'reroll') r = G.rerollOffers(s);
  else if (c === 'send') r = G.sendBack(s, +a);
  else if (c === 'place') r = G.place(s, +a, b === 'low' ? LOW : HIGH, +d);
  else if (c === 'bench') r = G.unplace(s, +a);
  else if (c === 'form') { const q = formUp(s); r = { ok: true, msg: (q.aimed && q.aimed.length ? q.aimed[0].name + ' is still in a ranged cell. ' : '') + (q.idle ? q.idle.name + ' is not in this fight, because the fleet is full. Bench ' + q.least.name + ' to swap it in. ' : '') + (q.placed.length ? q.placed.length + (q.placed.length === 1 ? ' ship' : ' ships') + ' in place' + (q.spent > 0 ? ' for ' + q.spent + ' Energy.' : '.') : q.short ? q.short.name + ' needs ' + G.moveCost(q.short) + ' Energy to leave reserve.' : 'Already in formation.') }; }
  else if (c === 'refit') r = G.refit(s, +a, b, { free: s.parts.includes(b) });
  else if (c === 'repair') r = G.repair(s, +a);
  else if (c === 'patch') r = G.repairColony(s);
  else if (c === 'build') r = G.buildDefence(s, +a, b);
  else if (c === 'scrap') r = G.scrapDefence(s, +a);
  else if (c === 'burn') r = G.burnFlux(s);
  else if (c === 'reinforce') r = G.reinforceDefence(s, +a);
  else if (c === 'scan') { r = G.scan(s); if (r.ok) wave(s); }
  else if (c === 'launch') { r = fight(s, line.split(/\s+/).slice(1)); if (r.ok) look(s); }
  else if (c === 'press') { r = fight(s, line.split(/\s+/).slice(1), true); if (r.ok) look(s); }
  else if (c === 'salvage') { r = G.pickSalvage(s, +a - 1); if (r.ok && !waiting(s)) look(s); }
  else p('Unknown command: ' + c + '. Try help.');
  if (r) p(`> ${line}: ${r.ok ? r.msg || 'done' : 'REFUSED. ' + r.msg}`);
}
fs.writeFileSync(file, JSON.stringify(s));
console.log(out.join('\n'));
