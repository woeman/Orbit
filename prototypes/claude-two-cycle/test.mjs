// Headless checks for the two-cycle prototype. Run: node prototypes/claude-two-cycle/test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const O = createRequire(import.meta.url)(join(here, 'sim.js'));
const SEED = 19; // forecast window open, and the Ticks split over both poles
let pass = 0; const out = [];
const check = (name, fn) => { fn(); pass++; out.push(`ok  ${name}`); };
const log = (s) => out.push('    ' + s);

const campaign = (seed, c1) => O.runCycle1(O.newCampaign(seed), { ignition: 'now', funding: 'quiet', escort: false, ...c1 });
const ledger = (s) => { const p = O.publicView(s); return `₵${p.capital} SolM ${p.solMass} FrontierM ${p.frontierMass} VEIL ${p.veil} sightings ${p.sightings.length} fleet@Sol ${O.availableShips(s).map((f) => f.id).join(',')} research ${p.research.map((r) => r.name).join(',') || '-'}`; };
const flank = (state, order) => { const o = O.defaultOrders(state); o.ships['OL-1'] = { lon: 90, lat: 0, deck: 'High', order }; return o; };
const brief = (p) => `kills ${p.kills.map((k) => `${k.id}@${k.t}s by ${k.by}`).join(', ') || 'none'} | lost at edge ${p.escapes.map((e) => `${e.id}@${e.t}s`).join(', ') || 'none'} | hulls lost ${p.losses.length} | link breaks ${p.linkBreaks} | hive ${p.tickRoutes.map((t) => t.id + ' ' + t.route).join(', ')} | ${p.seconds}s | unlock ${p.research.name} | hash ${p.hash.toString(16)}`;

// 1. Both openings
check('opening A: Saturn yard (ignite now)', () => {
  const s = campaign(SEED, { opening: 'yard' });
  log('after cycle 1 + cycle 2 income: ' + ledger(s));
  assert.equal(O.availableShips(s).length, 5);
  assert.equal(s.frontierMass, 0);
  const r = O.runBattle(s, O.defaultOrders(s)); log('default battle: ' + brief(r.public));
  const end = O.applyBattle(s, r, O.defaultOrders(s)); log('end of cycle 2: ' + ledger(end));
});
check('opening A2: Saturn yard (cold start in shadow)', () => {
  const s = campaign(SEED, { opening: 'yard', ignition: 'shadow' });
  log(ledger(s));
  assert.equal(s.sightings.length, 0);
  assert.equal(O.availableShips(s).length, 4, 'TH-4 not ready for the fight');
});
check('opening B: Frontier survey kit', () => {
  const s = campaign(SEED, { opening: 'survey' });
  log('after cycle 1 + cycle 2 income: ' + ledger(s));
  assert.equal(s.frontierMass, O.BAL.survey.frontierYield);
  assert.ok(s.research.some((r) => r.name === 'Ballast Survey'));
  assert.equal(s.sightings.length, 0, 'nothing civilian sees the Frontier');
  const r = O.runBattle(s, O.defaultOrders(s)); log('default battle: ' + brief(r.public));
  const end = O.applyBattle(s, r, O.defaultOrders(s)); log('end of cycle 2: ' + ledger(end) + ' | next gate capacity ' + end.nextDecision.gateCapacity);
});
check('gate is a shared limit: survey kit + escort is refused', () => {
  const errs = O.validateCycle1(O.newCampaign(SEED), { opening: 'survey', escort: true, funding: 'quiet' });
  assert.ok(errs.some((e) => e.includes('gate')));
  const s = campaign(SEED, { opening: 'yard', escort: true });
  assert.ok(!O.availableShips(s).some((f) => f.id === 'OL-1'), 'escort cannot also fight at Saturn');
});

// 2. Determinism
check('identical commands twice give identical results (in-process)', () => {
  const a = campaign(SEED, { opening: 'yard' }), b = campaign(SEED, { opening: 'yard' });
  assert.deepEqual(a, b);
  const ra = O.runBattle(a, O.defaultOrders(a)), rb = O.runBattle(b, O.defaultOrders(b));
  assert.equal(ra.public.hash, rb.public.hash);
  assert.deepEqual(ra.public, rb.public);
  log('hash both runs: ' + ra.public.hash.toString(16));
});
check('identical commands in a separate process give the same hash', () => {
  const code = `const O=require(${JSON.stringify(join(here, 'sim.js'))});const s=O.runCycle1(O.newCampaign(${SEED}),{opening:'yard',ignition:'now',funding:'quiet'});process.stdout.write(String(O.runBattle(s,O.defaultOrders(s)).public.hash))`;
  const other = execFileSync(process.execPath, ['-e', code]).toString();
  const s = campaign(SEED, { opening: 'yard' });
  assert.equal(other, String(O.runBattle(s, O.defaultOrders(s)).public.hash));
});

// 3. Flank comparison on one seed
check('two flank orders on the same seed', () => {
  const s = campaign(SEED, { opening: 'yard' });
  const n = O.runBattle(s, flank(s, 'flankN')).public, so = O.runBattle(s, flank(s, 'flankS')).public;
  log('OL-1 over the north pole: ' + brief(n));
  log('OL-1 under the south pole: ' + brief(so));
  assert.notEqual(n.hash, so.hash);
  // across many seeds: aggregate effect of each order
  const agg = {};
  for (const order of ['hold', 'flankN', 'flankS', 'intercept']) for (const opening of ['yard', 'survey']) {
    let k = 0, e = 0, z = 0, N = 300;
    for (let sd = 1; sd <= N; sd++) { const st = campaign(sd, { opening }); const p = O.runBattle(st, flank(st, order)).public; k += p.kills.length; e += p.escapes.length; z += p.zeroTrace ? 1 : 0; }
    agg[`${opening}/${order}`] = `kills ${(k / N).toFixed(2)} lost-at-edge ${(e / N).toFixed(2)} zero-trace ${Math.round(100 * z / N)}%`;
  }
  for (const [k, v2] of Object.entries(agg)) log(`300 seeds, OL-1 at 90°/Eq/High, ${k.padEnd(17)} ${v2}`);
});
check('the hive flanks too: Tick routes change with the player formation', () => {
  const s = campaign(SEED, { opening: 'yard' });
  const routes = new Set();
  for (const lon of [0, 90, 180, 270]) { const o = O.defaultOrders(s); for (const id of Object.keys(o.ships)) o.ships[id].lon = (o.ships[id].lon + lon) % 360; routes.add(O.runBattle(s, o).public.tickRoutes.map((t) => t.route).join('/')); }
  log('distinct hive routes across 4 rotated formations: ' + [...routes].join(' | '));
  assert.ok(routes.size > 1);
});
check('moon breaks optical links: OL on the far side of the relay starts blind', () => {
  const s = campaign(SEED, { opening: 'yard' });
  const o = O.defaultOrders(s); o.ships['OL-1'] = { lon: 180, lat: 0, deck: 'Ecliptic', order: 'intercept' };
  assert.equal(O.stagingView(s, o).find((x) => x.id === 'OL-1').link, false);
  assert.ok(O.runBattle(s, o).public.linkBreaks >= 1);
});

// 4. Hidden values
const findKeys = (obj, re, path = '') => { const hits = []; if (obj && typeof obj === 'object') for (const [k, val] of Object.entries(obj)) { if (re.test(k)) hits.push(path + k); hits.push(...findKeys(val, re, path + k + '.')); } return hits; };
check('no Cosmic Attention or pressure value in anything the page reads', () => {
  const re = /^(att|attention|pressure|hidden|atl)$/i;
  for (const opening of ['yard', 'survey']) {
    let s = campaign(SEED, { opening });
    s = O.ping(s);
    const r = O.runBattle(s, O.defaultOrders(s));
    const end = O.applyBattle(s, r, O.defaultOrders(s));
    for (const view of [O.publicView(s), O.publicView(end), O.deductionView(s), O.stagingView(s, O.defaultOrders(s)), r.public]) assert.deepEqual(findKeys(view, re), []);
    assert.ok(end.hidden.att > 0, 'sim still tracks it internally');
  }
  const page = readFileSync(join(here, 'index.src.html'), 'utf8').split('/*@@SIM@@*/')[1];
  assert.ok(!/\.hidden\b|\.att\b|attention/i.test(page.replace(/Hidden simulation values never reach this script\./, '')), 'page script must not read hidden state');
});
check('replay frames carry no Tick position without a contact', () => {
  const s = campaign(SEED, { opening: 'survey' });
  const p = O.runBattle(s, O.defaultOrders(s)).public;
  let hiddenFrames = 0;
  for (const f of p.keyframes) for (const k of f.ticks) if (!k.p) { hiddenFrames++; assert.ok(!('pos' in k)); }
  log(`${p.keyframes.length} keyframes, ${hiddenFrames} Tick entries shown only as echoes`);
});
check('legal stations never depend on where the enemy is', () => {
  const a = campaign(1, { opening: 'yard' }), b = campaign(99, { opening: 'yard' });
  assert.notDeepEqual(a.setup.ticks, b.setup.ticks);
  assert.deepEqual(O.stagingView(a, O.defaultOrders(a)), O.stagingView(b, O.defaultOrders(b)));
});
check('20 Hz, 90 s cap', () => {
  let maxSteps = 0;
  for (let sd = 1; sd <= 100; sd++) { const s = campaign(sd, { opening: 'yard' }); const o = O.defaultOrders(s); for (const id of Object.keys(o.ships)) o.ships[id].lon = 180; o.ships['TH-1'].lat = 0; o.ships['TH-2'].lat = -30; o.ships['TH-3'].lat = 30; o.ships['TH-4'].lat = 60; o.ships['OL-1'].lat = -60; maxSteps = Math.max(maxSteps, O.runBattle(s, o).public.steps); }
  assert.ok(maxSteps <= 1800); log('longest of 100 battles: ' + maxSteps + ' steps');
});
check('deterministic trig matches Math within 1e-12', () => { for (let d = -720; d <= 720; d += 7.3) assert.ok(Math.abs(O.sinD(d) - Math.sin(d * Math.PI / 180)) < 1e-12); });

console.log(out.join('\n'));
console.log(`\n${pass} checks passed`);
