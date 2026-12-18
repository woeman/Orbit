// Headless checks for the real-time-with-pause prototype.
// Run: node prototypes/claude-two-cycle/test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const O = createRequire(import.meta.url)(join(here, 'sim.js'));
const SEED = Number(process.env.SEED || 2); // observer window open; the two flank orders end differently
let pass = 0; const out = [];
const check = (name, fn) => { fn(); pass++; out.push(`ok  ${name}`); };
const log = (s) => out.push('    ' + s);
const ledger = (w) => { const p = O.publicView(w); return `${p.month > 1 ? 'M' + p.month + ' ' : ''}₵${p.capital} SolM ${p.solMass} FrontierM ${p.frontierMass} VEIL ${p.veil} sightings ${p.sightings.length} fleet@Sol ${p.ships.filter((s) => s.theatre === 'Sol' && !s.dead).map((s) => s.id).join(',')} research ${p.research.map((r) => r.name).join(',') || '-'}`; };
const brief = (o) => `kills ${o.kills.map((k) => `${k.id}@${k.t}s by ${k.by}`).join(', ') || 'none'} | lost at edge ${o.escapes.map((e) => `${e.id}@${e.t}s`).join(', ') || 'none'} | hulls lost ${o.losses.length} | link breaks ${o.linkBreaks} | hive ${o.routes.map((r) => r.id + ' ' + r.route).join(', ')} | over at ${o.t}s | unlock ${o.research.name}`;
const alertTick = (seed, logIn) => { const w = O.newWorld(seed); const m = new Map(); for (const c of logIn) { if (!m.has(c.t)) m.set(c.t, []); m.get(c.t).push(c); } while (!w.alerted) O.step(w, m.get(w.tick)); return w.tick; };
const openings = { yardHot: [{ t: 0, type: 'buildYard', mode: 'hot' }], yardCold: [{ t: 0, type: 'buildYard', mode: 'cold' }], survey: [{ t: 0, type: 'shipKit' }] };

// 1. Openings on one clock
for (const [name, l] of Object.entries(openings)) check(`opening ${name}`, () => {
  const w = O.runUntilOutcome(SEED, l);
  log(`${name}: ${ledger(w)}`);
  log(`  fight: ${brief(w.outcome)}`);
  if (name === 'survey') { assert.ok(w.frontierMass > 0); assert.ok(w.research.some((r) => r.name === 'Ballast Survey')); assert.equal(w.sightings.length, 0); }
  if (name === 'yardHot') assert.ok(w.ships.some((s) => s.id === 'TH-4'));
});
check('hot work during the observer window makes a sighting; waiting it out does not', () => {
  let seen = 0, dodged = 0;
  for (let s = 1; s <= 100; s++) {
    const w0 = O.newWorld(s);
    if (O.runUntilOutcome(s, [{ t: 0, type: 'buildYard', mode: 'hot' }]).sightings.length) seen++;
    if (!O.runUntilOutcome(s, [{ t: w0.observer.to, type: 'buildYard', mode: 'hot' }]).sightings.length) dodged++;
  }
  log(`100 seeds: hot at once seen ${seen} times; starting after the window closes avoided it ${dodged} times`);
  assert.equal(dodged, 100);
});
check('gate is a shared monthly limit', () => {
  const w = O.runLog(SEED, [{ t: 0, type: 'shipKit' }], 1);
  assert.match(O.check(w, { type: 'escort' }), /gate/);
  const w2 = O.runLog(SEED, [{ t: 0, type: 'shipKit' }], O.sec(O.BAL.monthSeconds) + 1);
  assert.equal(O.check(w2, { type: 'escort' }), '', 'capacity resets next month');
});

// 2. Determinism of the command log
const L1 = [{ t: 0, type: 'buildYard', mode: 'hot' }, { t: 40, type: 'order', ship: 'OL-1', order: 'move', station: { lon: 90, lat: 0, deck: 'High' } }, { t: 41, type: 'order', ship: 'OL-1', order: 'intercept' }];
check('identical command logs give identical worlds (in-process)', () => {
  const a = O.runUntilOutcome(SEED, L1), b = O.runUntilOutcome(SEED, L1);
  assert.equal(O.hashWorld(a), O.hashWorld(b)); assert.deepEqual(a, b);
  log('hash both runs: ' + O.hashWorld(a).toString(16));
});
check('identical command logs give the same hash in a separate process', () => {
  const code = `const O=require(${JSON.stringify(join(here, 'sim.js'))});process.stdout.write(String(O.hashWorld(O.runUntilOutcome(${SEED},${JSON.stringify(L1)}))))`;
  assert.equal(execFileSync(process.execPath, ['-e', code]).toString(), String(O.hashWorld(O.runUntilOutcome(SEED, L1))));
});
check('pausing changes nothing: an order given live while paused equals the logged replay', () => {
  const T = alertTick(SEED, []);
  const live = O.newWorld(SEED);
  while (live.tick < T) O.step(live);           // run, then "pause" at T
  const cmd = { t: T, type: 'order', ship: 'OL-1', order: 'flankS' };
  O.command(live, cmd);                           // what the page does on a tap
  while (!live.outcome) O.step(live);
  assert.equal(O.hashWorld(live), O.hashWorld(O.runUntilOutcome(SEED, [cmd])));
});
check('rewind is exact: replaying a log prefix then continuing equals one straight run', () => {
  const T = 1234, a = O.runLog(SEED, L1, T); while (!a.outcome) O.step(a);
  assert.equal(O.hashWorld(a), O.hashWorld(O.runUntilOutcome(SEED, L1)));
});

// 3. Flanking on one seed
check('two flank orders at the same moment on the same seed', () => {
  const stage = [{ t: 0, type: 'order', ship: 'OL-1', order: 'move', station: { lon: 90, lat: 0, deck: 'High' } }];
  const T = alertTick(SEED, stage);
  const n = O.runUntilOutcome(SEED, [...stage, { t: T, type: 'order', ship: 'OL-1', order: 'flankN' }]);
  const s = O.runUntilOutcome(SEED, [...stage, { t: T, type: 'order', ship: 'OL-1', order: 'flankS' }]);
  log(`OL-1 ordered at ${T / O.HZ}s (the "Ticks closing" alert)`);
  log('  over the north pole: ' + brief(n.outcome));
  log('  under the south pole: ' + brief(s.outcome));
  assert.notEqual(O.hashWorld(n), O.hashWorld(s));
  const agg = {};
  for (const order of ['hold', 'flankN', 'flankS', 'intercept']) {
    let z = 0, k = 0; const N = 200;
    for (let sd = 1; sd <= N; sd++) { const t = alertTick(sd, stage); const w = O.runUntilOutcome(sd, [...stage, { t, type: 'order', ship: 'OL-1', order }]); z += w.outcome.zeroTrace ? 1 : 0; k += w.outcome.kills.length; }
    agg[order] = `kills ${(k / N).toFixed(2)} zero-trace ${Math.round(100 * z / N)}%`;
  }
  for (const [k, v] of Object.entries(agg)) log(`  200 seeds, OL-1 at 90°/Eq/High, ${k.padEnd(9)} at the alert: ${v}`);
});
check('the hive flanks too: its routes change with the formation', () => {
  const routes = new Set();
  for (const rot of [0, 90, 180, 270]) {
    const l = [['TH-1', 0, 0, 'Ecliptic'], ['TH-2', 45, -30, 'Sub'], ['TH-3', 315, -30, 'Sub'], ['OL-1', 0, 30, 'High']].map(([ship, lon, lat, deck], i) => ({ t: i, type: 'order', ship, order: 'move', station: { lon: (lon + rot) % 360, lat, deck } }));
    routes.add(O.runUntilOutcome(SEED, l).outcome.routes.map((r) => r.route).join(' / '));
  }
  log('distinct hive routes across 4 rotated formations: ' + [...routes].join(' | '));
  assert.ok(routes.size > 1);
});
check('drums and beams: TapeHulls lock when the Ticks arrive; a blind OpticalLink cannot be ordered', () => {
  const T = alertTick(SEED, []);
  const w = O.newWorld(SEED); while (!w.drumsCut) O.step(w);
  assert.match(O.check(w, { type: 'order', ship: 'TH-1', order: 'hold' }), /drum is cut/);
  const b = O.newWorld(SEED); O.command(b, { t: 0, type: 'order', ship: 'OL-1', order: 'move', station: { lon: 180, lat: 0, deck: 'Ecliptic' } });
  while (b.ships.find((s) => s.id === 'OL-1').linked && b.tick < O.sec(120)) O.step(b);
  assert.equal(b.ships.find((s) => s.id === 'OL-1').linked, false);
  assert.match(O.check(b, { type: 'order', ship: 'OL-1', order: 'intercept' }), /no beam/);
  void T;
});

// 4. Hidden values and fair information
const findKeys = (obj, re, path = '') => { const hits = []; if (obj && typeof obj === 'object') for (const [k, v] of Object.entries(obj)) { if (re.test(k)) hits.push(path + k); hits.push(...findKeys(v, re, path + k + '.')); } return hits; };
check('no Cosmic Attention or pressure value in anything the page reads', () => {
  const w0 = O.runLog(SEED, openings.survey, 400); const g = O.publicView(w0).groups[0];
  const w = O.runUntilOutcome(SEED, [...openings.survey, { t: 400, type: 'ping', target: g.centre }]);
  assert.equal(w.pings, 1);
  assert.deepEqual(findKeys(O.publicView(w), /^(att|attention|pressure|hidden)$/i), []);
  assert.ok(w.hidden.att > 0);
  const page = readFileSync(join(here, 'index.src.html'), 'utf8').split('/*@@SIM@@*/')[1].replace('Hidden simulation values never reach this script.', '');
  assert.ok(!/\.hidden\b|\.att\b|attention|awareness|threat level|danger|risk|discovery/i.test(page), 'forbidden words in the page script');
});
check('no Tick position reaches the page without a contact or a ping', () => {
  const w = O.newWorld(SEED); let hiddenViews = 0;
  while (!w.outcome) { O.step(w); for (const [i, k] of O.publicView(w).ticks.entries()) { const real = w.ticks[i]; if (k.p && !real.contact && !k.pinged) assert.fail('leak'); if (!k.p && !k.dead && !k.gone) hiddenViews++; } }
  log(`${hiddenViews} Tick-ticks shown only as echoes or nothing; ${w.keyframes.length} replay keyframes`);
});
check('ping resolves one location, deafens the buoy for a month and joins the signal trail', () => {
  const T = 400, w = O.runLog(SEED, [], T), g = O.publicView(w).groups[0];
  O.command(w, { t: T, type: 'ping', target: g.centre });
  const v = O.publicView(w);
  assert.equal(v.buoy.status, 'deaf'); assert.equal(v.emissions.at(-1).kind, 'Ping');
  log('ping at the group centre: ' + w.alerts.at(-1).text);
  assert.match(O.check(w, { type: 'ping', target: g.centre }), /deaf/);
  const fixesBefore = w.ticks.map((k) => k.fixAt); for (let i = 0; i < O.sec(10); i++) O.step(w);
  assert.deepEqual(w.ticks.map((k) => k.fixAt), fixesBefore, 'no buoy fixes while deaf');
  const e = O.runLog(SEED, [], T); O.command(e, { t: T, type: 'ping', target: [200, 150, -150] });
  log('ping at empty space: ' + e.alerts.at(-1).text);
  assert.match(e.alerts.at(-1).text, /nothing at that point/);
});
check('lanes come from records only: same records, different hidden truth, same lanes', () => {
  const a = O.runLog(SEED, [], 600), b = O.runLog(SEED, [], 600);
  b.hidden.att += 50; for (const k of b.ticks) k.noise = k.noise.map((x) => 1 - x); // hidden intent changed
  const va = O.publicView(a), vb = O.publicView(b);
  assert.deepEqual(vb, va);
  log('groups at 30 s: ' + va.groups.map((g) => `${g.group} ${g.fix}: ` + g.lanes.map((l) => `${l.name} ${l.support}`).join(', ')).join(' | '));
});
check('the 2240 memory retires when the yard breaks its assumption', () => {
  const w = O.runLog(SEED, openings.yardHot, 2);
  assert.equal(w.memories[0].status, 'retired'); assert.equal(O.runLog(SEED, [], 2).memories[0].status, 'valid');
});
check('escapes are recorded with what they saw and for how long', () => {
  let found = null;
  for (let sd = 1; sd < 40 && !found; sd++) { const w = O.runUntilOutcome(sd, []); if (w.escapes.length) found = w.escapes[0]; }
  log(`example escape: Tick ${found.id}, ${found.secondsInSight} s in sight of ${found.sawWhat.join(', ')}`);
  assert.ok(found.sawWhat.length > 0);
});
check('legal stations never depend on where the enemy is', () => {
  const a = O.newWorld(1), b = O.newWorld(99);
  assert.notDeepEqual(a.ticks.map((k) => k.pos), b.ticks.map((k) => k.pos));
  for (const lon of O.W.lons) for (const lat of O.W.lats) for (const deck of Object.keys(O.W.decks)) { const c = { type: 'order', ship: 'TH-2', order: 'move', station: { lon, lat, deck } }; assert.equal(O.check(a, c), O.check(b, c)); }
});
check('deterministic trig matches Math within 1e-12', () => { for (let d = -720; d <= 720; d += 7.3) assert.ok(Math.abs(O.sinD(d) - Math.sin(d * Math.PI / 180)) < 1e-12); });
check('speed: one game second costs under 2 ms', () => { const w = O.newWorld(SEED); const t0 = performance.now(); while (!w.outcome) O.step(w); const ms = performance.now() - t0; log(`${(ms / (w.tick / O.HZ)).toFixed(3)} ms per game second (${w.tick} ticks)`); assert.ok(ms / (w.tick / O.HZ) < 2); });

console.log(out.join('\n'));
console.log(`\n${pass} checks passed`);
