// Play a run from the command line, seeing only what the page shows a player.
// Used by the AI playtesters.
//   node tools/table.mjs <save.json> new [seed] [calm|standard|relentless]
//   node tools/table.mjs <save.json> "pull escrow; form; launch"
import fs from 'node:fs';
import * as G from '../src/game.js';
import { formUp } from '../src/bot.js';
import { BOARD, LOW, HIGH, BEARINGS, SHELL_NAMES, dot, zoneOf } from '../src/geo.js';
import { HULLS, ROLES, DOCTRINE, REFITS, REFIT_ORDER, POWERS, RULES, DEFENCES, DEFENCE_ORDER, COLONY, REINFORCE, PLANS, LEVELS, HUNTER_PATTERNS, VAULT_LEVEL_ROUND, sendBackRefund } from '../src/data.js';
import { shipStats, step } from '../src/sim.js';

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
  launch                 fight the round            salvage <1-3>     after a fight`;

function shipLine(f, counts) {
  const st = shipStats(f, counts);
  return `${HULLS[f.hull].name}, ${f.roles.map(r => ROLES[r].name).join('+')} | hull ${st.hp} dmg ${st.dmg} every ${st.everyS}s range ${st.range} dodge ${Math.round(st.evasion * 100)}%${st.cloakS ? ' cloak ' + st.cloakS + 's' : ''} | ${POWERS[f.power || f.id] || ''}`;
}
function cellLabel(s, id) {
  const c = BOARD[id], colony = Math.round(Math.acos(Math.max(-1, Math.min(1, dot(c.dir, G.colonyDir())))) * 180 / Math.PI);
  const z = s.scanned ? ' ' + { front: 'FACING WAVE', flank: 'flank', under: 'FAR SIDE' }[zoneOf(id, BEARINGS[s.wave.approach].dir)] : '';
  return `${id} (lat ${Math.round(c.lat)}, lon ${Math.round(c.lon)}, ${colony}° from colony${z})`;
}
function look(s) {
  if (s.phase === 'over') { p(`RUN OVER. ${s.over.won ? 'SURVIVED' : 'LOST'}: ${s.over.why} Rounds: ${s.history.map(h => h.round + ':' + h.result).join(' ')}. Exposure ${s.exposure}, colony ${s.colony.hp}.`); return; }
  p(`== Round ${s.round}/${RULES.rounds} (${LEVELS[s.level].name}) | Flux ${s.flux} | ${s.phase === 'prep' ? 'Energy ' + G.energyLeft(s) + '/' + G.energyMax(s) + ' | ' : ''} Exposure ${s.exposure}/100 | Colony ${s.colony.hp}/${COLONY.hp}${s.colony.known ? ' (known to hunter)' : ''} | Fleet ${G.deployed(s).length}/${G.cap(s)} placed`);
  if (s.phase === 'salvage') { s.salvage.forEach((o, i) => p(`  Salvage ${i + 1}: ${o.title}. ${o.kind === 'part' ? REFITS[o.refit].blurb + ' ' : ''}${o.text} ${o.kind === 'derelict' ? POWERS[o.id] || '' : ''}`)); return; }
  p(`Hunter: ${s.wave.boss && !s.scanned ? 'Main fleet inbound. The bulkheads will not hold against it.' : s.wave.voice || s.wave.lines[0]}`);
  if (s.scanned) wave(s);
  for (const f of s.fleet) if (G.isRanged(s, f)) p(`  RANGED: #${f.uid} ${f.name} stands in a cell the hunter has measured. Fire there cannot be dodged and hits 25% harder. Move it one cell to spoil that.`);
  const c = G.playerRoleCounts(s), t = G.doctrineTiers(s);
  p('Doctrine: ' + Object.keys(c).map(r => ROLES[r].name + ' ' + c[r] + (t[r].tier ? ' (' + DOCTRINE[r][t[r].tier] + ')' : '')).join(', '));
  p('Fleet:'); if (!s.fleet.length) p('  none');
  for (const f of s.fleet) p(`  #${f.uid} ${f.name}${f.damaged ? ' [DAMAGED 60% hull, repair ' + G.repairCostOf(f) + ']' : ''} ${f.placed ? SHELL_NAMES[f.placed.shell] + ' cell ' + cellLabel(s, f.placed.cell) : 'RESERVE'}${f.fresh ? '' : ' move ' + G.moveCost(f) + ' Energy'} | refits ${f.refits.length}/${HULLS[f.hull].slots} ${f.refits.map(r => REFITS[r].name).join(', ')} | ${shipLine(f, c)}`);
  if (s.parts.length) p('Spare parts: ' + s.parts.join(', '));
  p('Vault offers:'); for (const v of G.offeredShips(s)) p(`  ${v.id}: ${v.name} ${HULLS[v.hull].cost} Flux${s.held === v.id ? ' [HELD]' : ''} | ${shipLine(v, null)}`);
  if (s.defences.length) p('Defences: ' + s.defences.map(d => d.site + ' ' + DEFENCES[d.type].name + (d.reinforced ? ' (reinforced)' : '')).join(', '));
}
function wave(s) {
  const w = s.wave;
  p(`SCAN: ${PLANS[w.plan].name}. ${PLANS[w.plan].text} ${w.ships.length} ships, mainly from ${BEARINGS[w.approach].name}${w.pincer != null ? ', others from ' + BEARINGS[w.pincer].name : ''}`);
  for (const x of w.ships) p(`  ${x.name}: ${HULLS[x.hull].name} ${x.roles.map(r => ROLES[r].name).join('+')}${x.group !== 'main' ? ' [' + x.group + ']' : ''}${x.refits.length ? ' {' + x.refits.map(r => REFITS[r].name).join(', ') + '}' : ''} ${(HUNTER_PATTERNS[x.pattern] || {}).note || ''}`);
}
function fight(s) {
  const r = G.startFight(s); if (!r.ok) return r;
  const b = r.battle, by = new Map(b.units.map(u => [u.uid, u])), hits = new Map();
  p(`-- Fight, round ${s.round}: contact from ${BEARINGS[s.wave.approach].name}`);
  while (!b.over) {
    step(b);
    const at = (b.tick / RULES.tickHz).toFixed(0) + 's ';
    for (const e of b.events) {
      const u = e.uid != null ? by.get(e.uid) : null, a = e.from != null ? by.get(e.from) : null;
      if (e.dmg && a) hits.set(a.name, (hits.get(a.name) || 0) + 1);
      if (e.type === 'destroyed') p('  ' + at + (u.side ? 'KILL ' : 'LOST ') + u.name + ' (by ' + by.get(e.by).name + ')' + (u.side || u.fixed ? '' : ', comes back damaged'));
      else if (e.type === 'arrive') p('  ' + at + 'late arrival: ' + u.name);
      else if (e.type === 'colonyFound') p('  ' + at + 'the hunter sights the colony');
      else if (e.type === 'sealed') p('  ' + at + 'bulkheads seal, the colony takes no more this fight');
    }
  }
  const { entry } = G.resolveFight(s, b);
  p(`${entry.result === 'win' ? 'WAVE STOPPED' : 'WAVE GOT THROUGH'} after ${entry.seconds}s (${entry.why}). ${entry.kills}/${entry.waveSize} destroyed, colony -${entry.colonyDamage}, ${entry.heard ? 'Listener signalled ' + entry.heard + ' times, ' : ''}Exposure +${entry.exposureDelta} to ${entry.exposure}. Plan was ${PLANS[entry.plan].name}.`);
  p('  Damage dealt: ' + entry.fleet.map(x => x.name + ' ' + x.dealt + (x.kills ? ' (' + x.kills + ' kills)' : '') + (x.alive ? '' : ' DAMAGED')).join(', '));
  if (entry.raiders.length) p('  Colony hit by: ' + entry.raiders.map(x => x.n + ' ' + x.name + ' ' + x.dmg).join(', '));
  if (entry.guns.length) p('  Defences dealt: ' + entry.guns.map(x => x.name + ' ' + x.dealt + (x.kills ? ' (' + x.kills + ' kills)' : '')).join(', '));
  if (entry.razed.length) p('  Defences lost: ' + entry.razed.join(', '));
  return { ok: true, msg: '' };
}

let s = rest[0] === 'new' ? G.newRun(+(rest[1] ?? 1), rest[2] || 'standard') : JSON.parse(fs.readFileSync(file, 'utf8'));
const cmds = rest[0] === 'new' ? ['look'] : rest.join(' ').split(';').map(x => x.trim()).filter(Boolean);
for (const line of cmds) {
  const [c, a, b, d] = line.split(/\s+/); let r = null;
  if (c === 'look') look(s);
  else if (c === 'help') p(HELP);
  else if (c === 'hunter') { s.wave.lines.forEach(l => p('  ' + l)); if (s.scanned) wave(s); }
  else if (c === 'cells') for (const x of BOARD) p('  ' + cellLabel(s, x.id) + ' next to ' + x.neighbours.join(','));
  else if (c === 'parts') { for (const k of REFIT_ORDER) p(`  ${k}: ${REFITS[k].name} ${REFITS[k].cost} Flux. ${REFITS[k].blurb}`); for (const k of DEFENCE_ORDER) p(`  build ${k}: ${DEFENCES[k].name} ${DEFENCES[k].cost} Flux. ${DEFENCES[k].blurb}`); }
  else if (c === 'ship') { const f = s.fleet.find(x => x.uid === +a) || s.vault.find(x => x.id === a); p(f ? `${f.name}: ${shipLine(f, s.fleet.includes(f) ? G.playerRoleCounts(s) : null)}. ${f.roles.map(x => ROLES[x].name + ': ' + ROLES[x].blurb).join(' ')} Send back +${sendBackRefund(f.hull)} Flux.${f.level > 1 && !G.vaultOpen(s, f) ? ' Opens round ' + VAULT_LEVEL_ROUND[f.level] : ''}` : 'No such ship.'); }
  else if (c === 'pull') r = G.pull(s, a);
  else if (c === 'hold') r = G.holdOffer(s, a);
  else if (c === 'reroll') r = G.rerollOffers(s);
  else if (c === 'send') r = G.sendBack(s, +a);
  else if (c === 'place') r = G.place(s, +a, b === 'low' ? LOW : HIGH, +d);
  else if (c === 'bench') r = G.unplace(s, +a);
  else if (c === 'form') { const q = formUp(s); r = { ok: true, msg: q.placed.length ? q.placed.length + ' ships take station.' : 'Already in formation.' }; }
  else if (c === 'refit') r = G.refit(s, +a, b, { free: s.parts.includes(b) });
  else if (c === 'repair') r = G.repair(s, +a);
  else if (c === 'patch') r = G.repairColony(s);
  else if (c === 'build') r = G.buildDefence(s, +a, b);
  else if (c === 'scrap') r = G.scrapDefence(s, +a);
  else if (c === 'burn') r = G.burnFlux(s);
  else if (c === 'reinforce') r = G.reinforceDefence(s, +a);
  else if (c === 'scan') { r = G.scan(s); if (r.ok) wave(s); }
  else if (c === 'launch') { r = fight(s); if (r.ok) look(s); }
  else if (c === 'salvage') { r = G.pickSalvage(s, +a - 1); if (r.ok) look(s); }
  else p('Unknown command: ' + c + '. Try help.');
  if (r) p(`> ${line}: ${r.ok ? r.msg || 'done' : 'REFUSED. ' + r.msg}`);
}
fs.writeFileSync(file, JSON.stringify(s));
console.log(out.join('\n'));
