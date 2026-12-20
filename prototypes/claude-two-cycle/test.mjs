// Headless checks for the 30-month campaign sim (campaign.js).
// Run: node prototypes/claude-two-cycle/test.mjs     (SEED=n to change the main seed, N=n for sweep size)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const O = createRequire(import.meta.url)(join(here, 'campaign.js'));
const SEED = Number(process.env.SEED || 2), N = Number(process.env.N || 30);
let pass = 0; const out = [];
const check = (name, fn) => { const t = Date.now(); fn(); pass++; out.push(`ok  ${name} (${Date.now() - t} ms)`); };
const log = (s) => out.push('    ' + s);
const M = O.sec(O.MONTH);
const stepTo = (w, tick, cmds) => { const m = new Map(); for (const c of cmds || []) { if (!m.has(c.t)) m.set(c.t, []); m.get(c.t).push(c); } while (w.tick < tick && !w.end) O.step(w, m.get(w.tick)); return w; };
const firstFight = (seed, order, ship = 'OL-1') => {
  const w = O.newWorld(seed); let given = false;
  while (!w.engagements.length && w.tick < 5000) { const c = []; if (!given && w.parasites.length) { given = true; c.push({ t: w.tick, type: 'order', ship, order }); } O.step(w, c); }
  return w.engagements[0];
};

// ------------------------------------------------------------ bot players
// Used for balance sweeps only. "smart" reads the same public view as the page.
const snap = (x) => ((Math.round(x / 45) * 45) % 360 + 360) % 360;
const EVQ = { EVT_001: 0, EVT_005: 0, EVT_006: 1, EVT_008: 0, EVT_021: 1, EVT_016: 0, EVT_029: 0 };
const EVL = { EVT_001: 2, EVT_005: 0, EVT_006: 0, EVT_008: 1, EVT_021: 2, EVT_016: 1, EVT_029: 1 };
const staged = new WeakMap(); // bot memory lives outside the world so it never touches the hash
function bot(o) {
  return (w) => {
    const out = [];
    if (w.pendingEvent) out.push({ type: 'event', id: w.pendingEvent.id, option: (o.loud ? EVL : EVQ)[w.pendingEvent.id] });
    if (o.loud && w.funding !== 'bold') out.push({ type: 'funding', mode: 'bold' });
    if (w.yard.state === 'none') out.push({ type: 'buildYard', mode: o.loud ? 'hot' : 'cold' });
    if (!o.loud && w.yard.state !== 'none') {
      const soon = w.windows.some((x) => !x.cancelled && !x.seen && x.from - w.tick < O.sec(8) && x.to > w.tick);
      const want = o.smart && !soon ? 'hot' : 'cold'; if (w.yard.mode !== want) out.push({ type: 'yardMode', mode: want });
    }
    if (w.buoys.length < 2 && w.capital > 200) out.push({ type: 'buoy' });
    for (const r of O.RESEARCH) out.push({ type: 'research', id: r.id });
    if (w.yard.state === 'online' && !w.yard.queue.length && w.ships.filter((s) => !s.dead).length < 8 && w.capital > 150)
      out.push({ type: 'build', cls: o.loud && w.unlocked.NeuralSwarm ? 'NeuralSwarm' : w.ships.filter((s) => !s.dead && s.cls === 'OpticalLink').length < 2 && !o.loud ? 'OpticalLink' : 'TapeHull' });
    if (o.mine && w.frontier.kit === 'none' && w.capital > 300) out.push({ type: 'shipKit' });
    if (o.mine && w.frontierMass >= 10) out.push({ type: 'oreHome' });
    if (o.loud && w.tick % 40 === 0) for (const k of w.parasites) if (k.state === 'inbound' && !k.pinged && k.fix) { out.push({ type: 'ping', target: k.fix }); break; }
    const v = O.publicView(w), wave = w.waves.filter((x) => x.spawned).length;
    const key = v.groups.length ? wave + ':' + (o.smart ? v.groups[0].lanes.map((l) => l.support[0]).join('') : '') : '';
    if (!v.engaged && v.groups.length && staged.get(w) !== key && w.tick % 20 === 0) {
      staged.set(w, key); const g = v.groups[0], L = O.lonOf(g.centre);
      const tapes = v.ships.filter((s) => !s.dead && s.cls === 'TapeHull'), im = v.ships.filter((s) => !s.dead && s.cls !== 'TapeHull');
      if (o.smart) {
        const vs = g.lanes.filter((l) => (o.anti ? l.support === 'weak' : o.tour ? l.support === 'strong' : l.support !== 'weak')).map((l) => l.path[l.path.length - 1]), used = new Set();
        if (!vs.length) return out;
        tapes.forEach((s, i) => { let lon = snap(O.lonOf(vs[i % vs.length])), lat = -60, k = 0; while (used.has(lon + '/' + lat) && k < 8) { k++; lon = snap(lon + 45 * (k % 2 ? 1 : -1) * Math.ceil(k / 2)); if (k > 4) lat = -30; } used.add(lon + '/' + lat); out.push({ type: 'order', ship: s.id, order: 'move', station: { lon, lat, deck: 'Far' } }); });
        im.forEach((s, i) => out.push({ type: 'order', ship: s.id, order: o.noflank ? 'intercept' : i % 2 ? 'flankN' : 'flankS' }));
      } else {
        const slots = [[0, 0, 'Ecliptic'], [45, 30, 'Ecliptic'], [-45, -30, 'Ecliptic'], [0, 60, 'High'], [0, -60, 'High'], [90, 0, 'Ecliptic'], [-90, 0, 'Ecliptic']];
        tapes.forEach((s, i) => { const q = slots[i % slots.length]; out.push({ type: 'order', ship: s.id, order: 'move', station: { lon: snap(L + q[0]), lat: q[1], deck: q[2] } }); });
        im.forEach((s) => out.push({ type: 'order', ship: s.id, order: 'intercept' }));
      }
    }
    return out;
  };
}
const POLICIES = { idle: null, basic: bot({}), tour: bot({ smart: true, tour: true }), anti: bot({ smart: true, anti: true, mine: true }), noflank: bot({ smart: true, mine: true, noflank: true }), smart: bot({ smart: true, mine: true }), loud: bot({ loud: true, smart: true, mine: true }) };

// ------------------------------------------------------------ checks
check('a campaign with no input runs to an ending', () => {
  const w = O.runCampaign(SEED, []);
  assert.ok(w.end && ['win', 'lose'].includes(w.end.result));
  log(`seed ${SEED}, no input: ${w.end.title} at month ${w.end.month}, ${w.end.engagements} fights, ${w.end.kills} destroyed, ${w.end.gotAway} got away`);
});
check('identical command logs give identical worlds (in process and in a fresh process)', () => {
  const pol = POLICIES.smart, a = O.newWorld(SEED), logA = [];
  while (!a.end) { const c = (pol(a) || []).map((x) => ({ t: a.tick, ...x })).filter((x) => !O.check(a, x)); logA.push(...c); O.step(a, c); }
  const b = O.runLog(SEED, logA, a.tick + 1);
  assert.equal(O.hashWorld(a), O.hashWorld(b));
  const src = `const O=require(${JSON.stringify(join(here, 'campaign.js'))});const w=O.runLog(${SEED},${JSON.stringify(logA)},${a.tick + 1});process.stdout.write(String(O.hashWorld(w)))`;
  const h = execFileSync(process.execPath, ['-e', src]).toString();
  assert.equal(h, String(O.hashWorld(a)));
  log(`${logA.length} commands over ${a.tick} ticks · hash ${O.hashWorld(a).toString(16)} in both processes · ${a.end.title}`);
});
check('pausing changes nothing: a live command equals the same command replayed', () => {
  const cmds = [{ t: 7, type: 'buildYard', mode: 'cold' }, { t: 300, type: 'order', ship: 'OL-1', order: 'flankN' }, { t: 301, type: 'order', ship: 'TH-2', order: 'move', station: { lon: 90, lat: -60, deck: 'Far' } }];
  const live = O.newWorld(SEED);
  while (live.tick < 2000) { for (const c of cmds) if (c.t === live.tick) O.command(live, c); for (let i = 0; i < 3 && live.tick === 120; i++); O.step(live); }
  assert.equal(O.hashWorld(live), O.hashWorld(O.runLog(SEED, cmds, 2000)));
});
check('rewind is exact: rebuilding a prefix and carrying on matches the straight run', () => {
  const cmds = [{ t: 0, type: 'buildYard', mode: 'hot' }, { t: 500, type: 'order', ship: 'OL-1', order: 'flankS' }];
  const straight = O.runLog(SEED, cmds, 3000);
  const part = O.runLog(SEED, cmds, 1400); stepTo(part, 3000, cmds);
  assert.equal(O.hashWorld(part), O.hashWorld(straight));
});
check('flank on contact: armed with nothing in sight, swings when the pack arrives', () => {
  const w = O.newWorld(SEED);
  O.command(w, { t: 0, type: 'order', ship: 'OL-1', order: 'flankN' });
  const s = w.ships.find((x) => x.id === 'OL-1');
  assert.equal(s.armed, 'flankN'); assert.equal(O.publicView(w).ships.find((x) => x.id === 'OL-1').armed, 'flankN');
  while (s.armed && w.tick < 4000) O.step(w);
  assert.equal(s.armed, null); assert.ok(s.path.length > 0);
  log(`armed at 0 s, swung at ${(w.tick / O.HZ).toFixed(1)} s (${w.engagement ? 'drums cut' : 'first contact'})`);
});
check(`flank beats charging in on the first fight (${Math.max(N, 100)} seeds)`, () => {
  const n = Math.max(N, 100), r = {};
  for (const ord of ['intercept', 'flankN', 'flankS', 'hold']) { let z = 0, k = 0; for (let s = 1; s <= n; s++) { const e = firstFight(s, ord); z += e.zeroTrace ? 1 : 0; k += e.kills.length; } r[ord] = z; log(`OL-1 ${ord.padEnd(9)} zero trace ${(100 * z / n).toFixed(0)}% · ${(k / n).toFixed(2)} destroyed per fight`); }
  assert.ok(r.flankN > r.intercept && r.flankS > r.intercept && r.intercept > r.hold);
});
check('same seed, two orders: flanking leaves zero trace where charging in does not', () => {
  let s = 1; while (s < 60 && !(firstFight(s, 'flankS').zeroTrace && !firstFight(s, 'intercept').zeroTrace)) s++;
  const a = firstFight(s, 'flankS'), b = firstFight(s, 'intercept');
  log(`seed ${s}: flankS ${a.kills.length} destroyed / ${a.escapes.length} away · intercept ${b.kills.length} destroyed / ${b.escapes.length} away (${b.escapes.map((e) => e.type + ' ' + e.id + ' saw ' + e.sawWhat.join('+')).join('; ')})`);
  assert.ok(a.zeroTrace && !b.zeroTrace);
});
check('the page view carries no hidden pressure', () => {
  const w = O.runCampaign(SEED, [], POLICIES.loud);
  const v = O.publicView(w), json = JSON.stringify(v);
  assert.ok(!/"att"|"hidden"|"noise"|"seedA"|"seedB"/.test(json));
  const w2 = O.newWorld(SEED); while (!w2.pendingEvent) O.step(w2);
  for (const opt of O.publicView(w2).pendingEvent.options) assert.ok(!('att' in opt.fx));
});
check('the page script never names hidden pressure', () => {
  const page = readFileSync(join(here, 'index.src.html'), 'utf8').split('/*@@SIM@@*/')[1];
  for (const word of ['attention', 'awareness', 'threat level', 'danger', 'risk', 'discovery']) assert.ok(!page.toLowerCase().includes(word), word);
  for (const re of [/\.hidden\b/, /hiveSeen/, /world\.parasites/, /\.att\b/]) assert.ok(!re.test(page), String(re));
});
check('no position leak: unseen parasites show only echoes', () => {
  const w = O.newWorld(SEED); let checked = 0;
  while (w.tick < 6 * M) { O.step(w); if (w.tick % 20) continue; const v = O.publicView(w);
    for (const k of w.parasites) { if (k.contact || k.state === 'dead' || k.state === 'escaped' || (k.pinged && w.tick / O.HZ - k.lastSeen < 3)) continue;
      const json = JSON.stringify(v.paras); assert.ok(!json.includes(JSON.stringify(k.pos.map((x) => Math.round(x * 1000) / 1000)))); checked++; } }
  log(`${checked} unseen parasite-ticks checked`);
});
check('ping: resolves one point, deafens the buoy for a month, goes on the signal trail', () => {
  const w = O.newWorld(SEED); while (!w.parasites.length || !w.parasites[0].fix) O.step(w);
  const k = w.parasites[0];
  O.command(w, { t: w.tick, type: 'ping', target: k.pos.slice() });
  const v = O.publicView(w);
  assert.equal(v.buoys[0].status, 'deaf'); assert.equal(v.emissions.at(-1).kind, 'Ping');
  assert.ok(v.paras.some((p) => p.pinged && p.id === k.id));
  assert.match(O.check(w, { t: w.tick, type: 'ping', target: k.pos }), /deaf/);
  stepTo(w, w.tick + M + 1); assert.equal(O.publicView(w).buoys[0].status, 'listening');
  const w2 = O.newWorld(SEED); stepTo(w2, 10); O.command(w2, { t: 10, type: 'ping', target: [200, 150, -150] });
  assert.match(w2.alerts.at(-1).text, /nothing at that point/);
});
check('pole cells: one station over each pole per deck, reachable, and a flank from it lands on the lattice', () => {
  const w = O.newWorld(SEED);
  const mv = (ship, station) => ({ t: w.tick, type: 'order', ship, order: 'move', station });
  assert.equal(O.check(w, mv('TH-2', { lon: 0, lat: 90, deck: 'Far' })), '');
  assert.equal(O.check(w, mv('TH-2', { lon: 0, lat: -90, deck: 'Sub' })), '');
  assert.notEqual(O.check(w, mv('TH-2', { lon: 45, lat: 90, deck: 'Far' })), '', 'a pole has one cell, at lon 0');
  stepTo(w, 400, [mv('TH-2', { lon: 0, lat: 90, deck: 'Far' })]);
  assert.notEqual(O.check(w, mv('TH-3', { lon: 0, lat: 90, deck: 'Far' })), '', 'two ships cannot share the pole cell');
  const s = w.ships.find((x) => x.id === 'TH-2');
  assert.ok(Math.abs(s.pos[1]) > 0 && s.pos[1] / Math.hypot(...s.pos) > 0.95, 'TH-2 sits over the north pole');
  const f = O.newWorld(SEED); stepTo(f, 400, [{ t: 0, type: 'order', ship: 'OL-1', order: 'move', station: { lon: 0, lat: -90, deck: 'High' } }]);
  while (!f.parasites.length && f.tick < 5000) O.step(f);
  O.step(f, [{ t: f.tick, type: 'order', ship: 'OL-1', order: 'flankN' }]);
  for (let i = 0; i < 2000 && !f.engagements.length && !f.end; i++) O.step(f);
  const ol = f.ships.find((x) => x.id === 'OL-1');
  assert.ok(O.isStation(ol.station), `OL-1 station after a flank from the pole: ${JSON.stringify(ol.station)}`);
});
check('lanes come from public records only', () => {
  const a = O.runLog(SEED, [], 80 * O.HZ), b = O.runLog(SEED, [], 80 * O.HZ);
  b.hidden.att += 50; for (const k of b.parasites) k.noise = k.noise.map((x) => 1 - x);
  assert.deepEqual(O.publicView(a).groups, O.publicView(b).groups);
  const w = O.runCampaign(SEED, []), v = O.publicView(w);
  assert.deepEqual(v.hiveHasSeen, w.hiveSeen);
  log(`hive has seen ${Object.keys(v.hiveHasSeen).join(', ') || 'nothing'} by the end; the record and the planner agree`);
});
check('the 2240 memory retires when the yard starts', () => {
  const w = O.runLog(SEED, [{ t: 0, type: 'buildYard', mode: 'cold' }], 2);
  assert.equal(O.publicView(w).memories[0].status, 'retired');
});
check('research needs evidence first', () => {
  const w = O.newWorld(SEED);
  assert.match(O.check(w, { type: 'research', id: 'gait' }), /evidence/);
  w.research.evidence.tickHusk = 1; assert.equal(O.check(w, { type: 'research', id: 'gait' }), '');
});
check('the gate is a shared monthly limit', () => {
  const w = O.newWorld(SEED); w.capital = 999; w.solMass = 200;
  O.command(w, { t: 0, type: 'shipKit' }); w.frontierMass = 40;
  assert.equal(w.gate.used, 30); O.command(w, { t: 0, type: 'oreHome' }); assert.equal(w.gate.used, 40);
  assert.match(O.check(w, { type: 'oreHome' }), /gate/);
});
check('hot work in an open observer window is a sighting; cold work is not', () => {
  let hot = 0, cold = 0;
  for (let s = 1; s <= 40; s++) {
    hot += O.runLog(s, [{ t: 0, type: 'buildYard', mode: 'hot' }], 8 * M).sightings.length > 0;
    cold += O.runLog(s, [{ t: 0, type: 'buildYard', mode: 'cold' }], 8 * M).sightings.length > 0;
  }
  log(`40 seeds, first 8 months: hot yard seen on ${hot}, cold yard seen on ${cold}`);
  assert.ok(hot > 0); assert.equal(cold, 0);
});
check('unanswered events fall back to their last option', () => {
  const w = O.newWorld(SEED); while (!w.pendingEvent) O.step(w); const id = w.pendingEvent.id;
  stepTo(w, w.tick + 2 * M + 1);
  assert.equal(w.events.find((e) => e.id === id).answered, O.EVENTS.find((e) => e.id === id).options.length - 1);
});
check('every ending is reachable', () => {
  const f = O.newWorld(SEED); f.capital = -2000; stepTo(f, 4 * M); assert.equal(f.end.title, 'Foreclosure');
  const p = O.newWorld(SEED); p.veil = 0.2; stepTo(p, 2 * M); assert.equal(p.end.title, 'Panic');
  const e = O.newWorld(SEED); e.hidden.att = 99.9; stepTo(e, 2 * M, [{ t: 1, type: 'funding', mode: 'bold' }]); assert.equal(e.end.title, 'The Eye Opens');
  const h = O.runCampaign(SEED, [], POLICIES.smart); log(`smart play on seed ${SEED}: ${h.end.title}, score ${h.end.score}`);
});
check(`balance sweep over ${N} seeds`, () => {
  const res = {};
  for (const [name, pol] of Object.entries(POLICIES)) {
    const r = { win: 0, ends: {}, zero: 0, away: 0, score: 0, months: 0, lost: 0 };
    for (let s = 1; s <= N; s++) { const w = O.runCampaign(s, [], pol); if (w.end.result === 'win') r.win++; r.ends[w.end.title] = (r.ends[w.end.title] || 0) + 1; r.zero += w.end.zeroTrace; r.away += w.end.gotAway; r.score += w.end.score; r.lost += w.end.hullsLost; r.months += Math.min(30, w.end.month); }
    res[name] = r;
    log(`${name.padEnd(6)} wins ${String(Math.round(100 * r.win / N)).padStart(3)}% · ${Object.entries(r.ends).map(([k, v]) => `${k} ${v}`).join(', ')} · zero-trace fights ${(r.zero / N).toFixed(1)} · got away ${(r.away / N).toFixed(1)} · hulls lost ${(r.lost / N).toFixed(1)} · avg score ${Math.round(r.score / N)} · avg months ${(r.months / N).toFixed(1)}`);
  }
  assert.ok(res.smart.win > res.basic.win && res.basic.win >= res.idle.win - N * 0.1 && res.smart.win > res.loud.win);
  assert.ok(res.idle.win <= N * 0.1, 'doing nothing should lose');
  assert.ok(res.smart.lost > 0, 'fights can cost hulls');
  assert.ok(res.smart.win >= N * 0.8, 'careful play should usually win');
  assert.ok(res.anti.win <= res.smart.win - N * 0.15, 'guarding the wrong lanes should cost you');
});
check('trig is accurate without Math.sin', () => { for (let d = -720; d <= 720; d += 0.37) assert.ok(Math.abs(O.sinD(d) - Math.sin(d * Math.PI / 180)) < 1e-9); });
check('a whole 30-month campaign simulates fast enough for a phone', () => {
  const t = Date.now(); const w = O.runCampaign(SEED, [], POLICIES.smart); const ms = Date.now() - t;
  log(`${w.tick} ticks with a bot reading the view every tick, in ${ms} ms (a phone at 1× needs ${30 * M} ticks over ${30 * O.MONTH} s)`); assert.ok(ms < 3000);
});

console.log(out.join('\n'));
console.log(`\n${pass} checks passed (seed ${SEED})`);
