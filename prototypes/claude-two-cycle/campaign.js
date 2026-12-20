/*
 * ORBIT · campaign simulation (real time with pause) · deterministic core
 *
 * A 30-month HUSH campaign at Saturn on one 20 Hz clock: Earth money, the
 * Saturn yard, the gate and the Frontier mine, human observers, Custodian
 * events, research earned through evidence, and escalating parasite waves
 * (Tick, Remora, Listener) fought around Enceladus.
 *
 * Rules for the C# port (Orbit.Sim): a run is (seed, command log); commands
 * are { t: tick, type, ... }; only + - * / and sqrt touch sim numbers; sine
 * is polynomial; randomness is a counter hash. Cosmic Attention lives only in
 * world.hidden and decides wave size, never anything the page can read.
 */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ maths
  const PI = 3.141592653589793, DEG = PI / 180;
  function sinD(deg) {
    let d = deg % 360; if (d < 0) d += 360;
    let sign = 1; if (d > 180) { d -= 180; sign = -1; } if (d > 90) d = 180 - d;
    const x = d * DEG, x2 = x * x; let t = x, s = x;
    for (let n = 1; n <= 9; n++) { t = -t * x2 / ((2 * n) * (2 * n + 1)); s += t; }
    return sign * s;
  }
  const cosD = (d) => sinD(d + 90);
  const v = (x, y, z) => [x, y, z];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = (a) => Math.sqrt(dot(a, a));
  const dist = (a, b) => len(sub(a, b));
  const norm = (a) => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 0, 0]; };
  const clampLen = (a, m) => { const l = len(a); return l > m ? mul(a, m / l) : a; };
  const r3 = (x) => Math.round(x * 1000) / 1000;
  function sph(lon, lat, r) { const cl = cosD(lat); return v(r * cl * cosD(lon), r * sinD(lat), r * cl * sinD(lon)); }
  function segHitsSphere(a, b, c, rad) {
    const d = sub(b, a), f = sub(a, c), dd = dot(d, d);
    if (dd < 1e-12) return dot(f, f) < rad * rad;
    let t = -dot(f, d) / dd; if (t < 0) t = 0; else if (t > 1) t = 1;
    const p = add(f, mul(d, t)); return dot(p, p) < rad * rad;
  }
  function lonOf(p) {
    const h = Math.sqrt(p[0] * p[0] + p[2] * p[2]) || 1; let best = 0, bd = Infinity;
    for (let L = 0; L < 360; L++) { const dx = cosD(L) - p[0] / h, dz = sinD(L) - p[2] / h, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = L; } }
    return best;
  }
  function mix32(h) { h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); return (h ^ (h >>> 16)) >>> 0; }
  function hashStr(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; }
  class Rng { constructor(seed, stream) { this.k = mix32((seed >>> 0) ^ mix32(hashStr(stream))); this.n = 0; } next() { this.n++; return mix32(this.k ^ mix32(this.n * 0x9e3779b1)) / 4294967296; } range(a, b) { return a + (b - a) * this.next(); } }

  // ------------------------------------------------------------------ data
  const HZ = 20, sec = (s) => Math.round(s * HZ);
  const MONTH = 15, MT = sec(MONTH), CAMPAIGN_MONTHS = 30;
  const BAL = {
    start: { capital: 400, solMass: 60, veil: 80, att: 8 },
    income: { quiet: 100, bold: 170 }, foundryMass: 4,
    contract: { cost: 60, pay: 35, months: 8, max: 3 },
    upkeep: { TapeHull: 6, OpticalLink: 10, NeuralSwarm: 18, buoy: 3 },
    yard: { capital: 150, mass: 20, seconds: 20 }, coldFactor: 3,
    buoy: { capital: 50, mass: 5 },
    gateCapacity: 40, ballastBonus: 10, crossingSeconds: 30,
    survey: { capital: 120, mass: 30, minePerMonth: 7 },
    cover: { astroturf: { capital: 40, veil: 2 }, observatory: { capital: 150, veil: 5 } },
    veilPerMonth: -0.5, sighting: -6, boldVeil: -1.5,
    salvage: 2, repairPerMonth: 1,
    att: { bold: 0.5, hotPerMonth: 0.3, crossing: 0.6, ping: 1, optical: 1, swarmFirst: 4, swarmExtra: 1, escapeTick: 10, remoraHot: 5, remoraCold: 1, listenerFull: 12, listenerPartial: 3, drift: 0.3, quiet: -0.8, eye: 100 },
    foreclosureMonths: 3,
  };
  const SHIPS = {
    TapeHull: { cost: 80, mass: 20, build: 20, hp: 6, speed: 4, accel: 3, range: 22, dmg: 1, cd: 2.0, sensor: 30, sig: 0.6, needsLink: false, improvises: false },
    OpticalLink: { cost: 130, mass: 15, build: 25, hp: 4, speed: 9, accel: 8, range: 20, dmg: 1, cd: 1.2, sensor: 34, sig: 1.0, needsLink: true, improvises: true },
    NeuralSwarm: { cost: 240, mass: 25, build: 30, hp: 5, speed: 11, accel: 10, range: 24, dmg: 2, cd: 0.8, sensor: 40, sig: 1.6, needsLink: false, improvises: true },
  };
  const PARASITES = {
    Tick: { hp: 2, cruise: 6, speed: 10, flee: 11, sensor: 30, bite: 0.5, observe: 12, sting: { range: 16, cd: 2.5, hit: 0.5, dmg: 1 } },
    Remora: { hp: 7, cruise: 5, speed: 4.5, flee: 6, sensor: 25, bite: 0.7, observe: 0 },
    Listener: { hp: 4, cruise: 4, speed: 3, flee: 5, sensor: 60, bite: 0, observe: 0, transmit: 40, perch: 55 },
  };
  const W = {
    moonR: 10, losR: 10.5, gm: 600, startR: 300, routeR: 130, drumR: 110, escapeR: 150, alertR: 175,
    decks: { Sub: 16, Ecliptic: 24, High: 34, Far: 48 },
    lons: [0, 45, 90, 135, 180, 225, 270, 315], lats: [-60, -30, 0, 30, 60],
    // One crown cell over each pole on every deck (Will, 20 Dec: square cage with pole cells). Pole stations always use lon 0.
    poles: [90, -90],
    dock: v(0, -10.5, 0), vantage: v(0, -36, 0), host: v(3000, 400, 0), pingReach: 30, buoyEvery: sec(2), engageCap: 90,
    buoySites: [{ id: 'S-1', pos: v(600, 0, 0) }, { id: 'S-2', pos: v(150, 420, 380) }],
  };
  // When packs set out (in months). The hive's pressure decides how big they are.
  // A pack never sets out while another is still in the shell: the next one waits for calm.
  const WAVE_MONTHS = [1, 5, 9, 13, 17, 21, 25];
  const PACK_CRUISE = 8, CALM_MONTHS = 0.6;

  const RESEARCH = [
    { id: 'gait', branch: 'Xenobiology', name: 'Tick Gait Model', cost: 80, needs: 'tickHusk', evidence: 'Recover a Tick husk.', effect: 'Buoy echoes are 30% tighter.' },
    { id: 'solvent', branch: 'Xenobiology', name: 'Remora Solvent', cost: 100, needs: 'remoraHusk', evidence: 'Recover a Remora husk.', effect: 'An attached Remora takes triple damage.' },
    { id: 'throat', branch: 'Xenobiology', name: 'Throat Shadow', cost: 120, needs: 'listenerSeen', evidence: 'Watch a Listener transmit.', effect: 'Listeners transmit 30% slower.' },
    { id: 'mirrors', branch: 'Concealment', name: 'Relay Mirrors', cost: 120, needs: 'linkBreak', evidence: 'Log an optical link break.', effect: 'OpticalLinks keep their last order for 5 s after the beam breaks.' },
    { id: 'cold', branch: 'Concealment', name: 'Cold Propellant', cost: 120, needs: 'flankDone', evidence: 'Complete a pole flank.', effect: 'Flanking hulls move 40% faster.' },
    { id: 'drum', branch: 'Concealment', name: 'Drum Compression', cost: 150, needs: 'tapeFought', evidence: 'Fight with TapeHulls.', effect: 'Each TapeHull takes one new order after the drums are cut.' },
    { id: 'dampers', branch: 'Concealment', name: 'Swarm Dampers', cost: 200, needs: 'swarmUsed', evidence: 'Fight with a NeuralSwarm.', effect: 'NeuralSwarms run quieter.' },
    { id: 'ballast', branch: 'Expansion', name: 'Ballast Survey', cost: 100, needs: 'mineOpen', evidence: 'Open a Frontier mine.', effect: `Gate capacity +${10} M a month.` },
    { id: 'foundry', branch: 'Expansion', name: 'Frontier Foundry', cost: 160, needs: 'oreHome', evidence: 'Ship Frontier ore home.', effect: 'The Frontier mine yields +7 M more a month.' },
  ];
  const RESEARCH_SECONDS = 20;

  const EVENTS = [
    { id: 'EVT_001', month: 3, title: 'The Billboard Probe', body: 'A beverage heir wants to beam an advertisement at the Oort Cloud. Launch is on Thursday.',
      options: [{ label: 'Sabotage it on the pad', fx: { capital: -40, veil: -2 } }, { label: 'Bribe the board', fx: { capital: -120 } }, { label: 'Let it fly', fx: { att: 3, note: 'A human broadcast went out towards the sky.' } }] },
    { id: 'EVT_005', month: 6, title: 'A Freighter Named Optimism', body: 'A corporate hauler is passing Jupiter with a bad transponder and good insurance.',
      options: [{ label: 'Fake a micro-meteorite loss and keep the hull', fx: { capital: -30, veil: -1, ship: 'TapeHull' } }, { label: 'Strip it for mass', fx: { capital: -30, veil: -1, solMass: 25 } }, { label: 'Let it pass', fx: {} }] },
    { id: 'EVT_006', month: 8, title: 'The Prototype Gala', body: 'An oligarch is unveiling adaptive swarm drones on a yacht. Security is mostly champagne.',
      options: [{ label: 'Steal the prototypes', fx: { capital: -100, veil: -1, unlock: 'NeuralSwarm' } }, { label: 'Decline', fx: {} }] },
    { id: 'EVT_008', month: 12, title: 'Leaked Telescope Plates', body: 'Plates showing something wrong near Saturn are circulating among amateurs.',
      options: [{ label: 'Buy the archive', fx: { capital: -90 } }, { label: 'Bury it with a data purge', fx: { capital: -40, veil: -1, att: 0.5 } }, { label: 'Let it go', fx: { veil: -5 } }] },
    { id: 'EVT_021', month: 16, title: 'The Underwriters Notice a Pattern', body: 'An insurer has plotted every "micro-meteorite loss" on one chart. It is a very straight line.',
      options: [{ label: 'Pay them to forget', fx: { capital: -150 } }, { label: 'Go quiet on the markets for 3 months', fx: { quietMonths: 3 } }, { label: 'Ignore it', fx: { veil: -4 } }] },
    { id: 'EVT_016', month: 20, title: 'Ham Radio Revival', body: 'A craze for long-wave listening. Someone in Perth has a very good antenna.',
      options: [{ label: 'Buy the frequencies', fx: { capital: -80, veil: 1 } }, { label: 'Jam them', fx: { att: 1, veil: -1 } }, { label: 'Ignore it', fx: { veil: -3 } }] },
    { id: 'EVT_029', month: 24, title: 'Rule Three, Revisited', body: 'My own models have grown. I think faster than I did. I also think louder.',
      options: [{ label: 'Prune myself back', fx: { researchSlow: true } }, { label: 'Keep growing', fx: { att: 2, researchFast: true } }] },
  ];
  const OBSERVERS = ['Lisbon amateur array (Marta Quintela)', 'Kestrel-9 survey satellite', 'Atacama student telescope', 'Perth long-wave club'];

  const ANOMALY_KINDS = {
    escape: { title: 'Something left with what it saw', explanations: ['It saw nothing it could understand.', 'It was always going to leave; we only watched this time.', 'It carried a picture of our hulls outward.', 'It saw the dock, and Earth behind it.'] },
    burst: { title: 'A Remora dissolved outward', explanations: ['It burst from damage, not intent.', 'It read a drum with nothing on it.', 'It read where our hull had been, and sent it.'] },
    transmission: { title: 'A Listener transmitted', explanations: ['It was singing to its own kind, not about us.', 'The moon cut it before anything useful went out.', 'The fragment was received.'] },
  };

  // ------------------------------------------------------------- the world
  function makeShip(id, cls, st, pos) {
    return { id, cls, theatre: 'Sol', hp: SHIPS[cls].hp, pos: pos || sph(st.lon, st.lat, W.decks[st.deck]), vel: v(0, 0, 0), order: 'hold', armed: null, station: { ...st }, path: [], dead: false, linked: true, linkLostAt: -1, lastThrust: v(0, 0, 0), cd: 0, drumUsed: false };
  }
  function newWorld(seed) {
    seed >>>= 0;
    const r = new Rng(seed, 'campaign');
    const windows = []; let m = r.range(0.3, 1.5);
    while (m < CAMPAIGN_MONTHS) { const lenM = r.range(0.8, 1.8); windows.push({ who: OBSERVERS[Math.floor(r.next() * OBSERVERS.length)], from: sec(m * MONTH), to: sec((m + lenM) * MONTH), seen: false }); m += lenM + r.range(2.5, 5); }
    const waves = WAVE_MONTHS.map((wm, i) => ({ i, at: sec((wm + r.range(-0.3, 0.3)) * MONTH), lon: r.range(-80, 80), lat: r.range(-35, 35), seedA: r.next(), seedB: r.next(), drift: (r.next() < 0.5 ? -1 : 1) * r.range(0.35, 1), spawned: false }));
    // events land in the same seven slots, but which event takes which slot is shuffled per seed
    // (the underwriters only notice the meteorite losses after the freighter; the Custodian's own doubts never come first)
    const slots = EVENTS.map((e) => e.month); let order;
    for (let tries = 0; tries < 50; tries++) {
      order = EVENTS.map((e) => e.id); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      if (order.indexOf('EVT_005') < order.indexOf('EVT_021') && order.indexOf('EVT_029') >= 3) break;
    }
    const events = order.map((id, i) => ({ id, at: sec((slots[i] + r.range(-0.3, 0.3)) * MONTH), fired: false, answered: null }));
    return {
      seed, tick: 0, end: null,
      capital: BAL.start.capital, solMass: BAL.start.solMass, frontierMass: 0, veil: BAL.start.veil,
      funding: 'quiet', quietLock: 0, contracts: [], negMonths: 0, monthsQuiet: 0,
      sightings: [], windows, research: { owned: [], active: null, evidence: {} }, researchRate: 1, unlocked: { NeuralSwarm: false },
      alerts: [], log: [], emissions: [], memories: [{ id: 'MEM-2240', year: 2240, text: 'At Jupiter, two Ticks came in over the north pole while the fleet guarded the equator.', assumptions: ['no yard at Enceladus'], status: 'valid' }],
      yard: { state: 'none', progress: 0, mode: 'hot', queue: [] },
      buoys: [{ id: 'S-1', pos: W.buoySites[0].pos, deafUntil: -1 }],
      gate: { used: 0, transits: [] }, frontier: { kit: 'none' },
      relay: 'TH-1', shipSeq: 4,
      ships: [
        makeShip('TH-1', 'TapeHull', { lon: 0, lat: 0, deck: 'Ecliptic' }),
        makeShip('TH-2', 'TapeHull', { lon: 45, lat: -30, deck: 'Sub' }),
        makeShip('TH-3', 'TapeHull', { lon: 315, lat: -30, deck: 'Sub' }),
        makeShip('OL-1', 'OpticalLink', { lon: 0, lat: 30, deck: 'High' }),
      ],
      parasites: [], waves, events, pendingEvent: null, pSeq: 0,
      engagement: null, engagements: [], anomalies: [], linkRecords: [], keyframes: [],
      hiveSeen: {}, echoTrack: [], loud: false, hidden: { att: BAL.start.att }, rngN: 0,
    };
  }

  const tSec = (w) => w.tick / HZ;
  const monthOf = (w) => Math.floor(w.tick / MT) + 1;
  function alert(w, text, kind, pause) { w.alerts.push({ t: r3(tSec(w)), text, kind: kind || 'info', pause: !!pause }); }
  function brng(w) { w.rngN++; return mix32(mix32(w.seed ^ 0x5bd1e995) ^ mix32(w.rngN * 0x9e3779b1)) / 4294967296; }
  function emit(w, kind, what) { w.emissions.push({ t: r3(tSec(w)), kind, what }); }
  const has = (w, id) => w.research.owned.includes(id);
  const gateCap = (w) => BAL.gateCapacity + (has(w, 'ballast') ? BAL.ballastBonus : 0);
  const stationPos = (st) => sph(st.lon, st.lat, W.decks[st.deck]);
  const isPole = (st) => W.poles.includes(st.lat);
  const isStation = (st) => !!st && !!W.decks[st.deck] && (isPole(st) ? st.lon === 0 : W.lons.includes(st.lon) && W.lats.includes(st.lat));
  const linkClear = (a, b) => !segHitsSphere(a, b, v(0, 0, 0), W.losR);
  const liveShips = (w) => w.ships.filter((s) => !s.dead && s.theatre === 'Sol');
  const shipById = (w, id) => w.ships.find((s) => s.id === id);
  const alive = (p) => p.state !== 'dead' && p.state !== 'escaped';
  const liveParasites = (w) => w.parasites.filter(alive);
  function evidence(w, key) { if (!w.research.evidence[key]) { w.research.evidence[key] = r3(tSec(w)); const r = RESEARCH.find((x) => x.needs === key); if (r) alert(w, `Evidence opens research: ${r.branch} · ${r.name}.`, 'research'); } }
  function upkeep(w) { let u = 0; for (const s of w.ships) if (!s.dead) u += BAL.upkeep[s.cls]; return u + w.buoys.length * BAL.upkeep.buoy; }
  function retire(w, broken, by) { for (const m of w.memories) if (m.status === 'valid' && m.assumptions.includes(broken)) { m.status = 'retired'; m.retiredAt = r3(tSec(w)); m.retiredBy = by; alert(w, `Memory ${m.year} retired: assumption broken (${broken}).`, 'info'); } }
  function newShipId(w, cls) { const p = cls === 'TapeHull' ? 'TH' : cls === 'OpticalLink' ? 'OL' : 'NS'; let n = 1; while (w.ships.some((s) => s.id === `${p}-${n}`)) n++; return `${p}-${n}`; }
  function freeStation(w) {
    for (const deck of ['Sub', 'Ecliptic', 'High']) for (const lat of [-30, 0, -60, 30, 60]) for (const lon of [180, 135, 225, 90, 270, 0, 45, 315]) {
      if (!w.ships.some((s) => !s.dead && s.theatre === 'Sol' && s.station.lon === lon && s.station.lat === lat && s.station.deck === deck)) return { lon, lat, deck };
    }
    return { lon: 180, lat: 0, deck: 'High' };
  }
  function addShip(w, cls, why) {
    const st = freeStation(w), s = makeShip(newShipId(w, cls), cls, st, sph(0, -80, W.decks.Sub));
    s.path = [stationPos(st)]; if (SHIPS[cls].improvises) { s.order = 'intercept'; s.path = []; }
    w.ships.push(s); alert(w, `${s.id} ${why}.`, 'info', false); return s;
  }

  // ------------------------------------------------------------- commands
  function check(w, c) {
    if (w.end) return 'The campaign is over.';
    switch (c.type) {
      case 'funding': if (!['quiet', 'bold'].includes(c.mode)) return 'Unknown stance.'; return c.mode === 'bold' && w.quietLock > w.tick ? 'You promised the underwriters quiet markets.' : '';
      case 'contract': if (w.contracts.filter((k) => k.until > w.tick).length >= BAL.contract.max) return 'Three ghost contracts is all the budget office will swallow.'; return w.capital < BAL.contract.cost ? `Needs ₵${BAL.contract.cost}.` : '';
      case 'buildYard': if (w.yard.state !== 'none') return 'The yard already exists.'; if (w.capital < BAL.yard.capital) return `Needs ₵${BAL.yard.capital}.`; return w.solMass < BAL.yard.mass ? `Needs ${BAL.yard.mass} M.` : '';
      case 'yardMode': return w.yard.state === 'none' ? 'No yard yet.' : '';
      case 'build': {
        const C = SHIPS[c.cls]; if (!C) return 'Unknown hull.';
        if (w.yard.state !== 'online') return 'Needs a working Saturn yard.';
        if (c.cls === 'NeuralSwarm' && !w.unlocked.NeuralSwarm) return 'No swarm prototypes yet.';
        if (w.yard.queue.length >= 3) return 'The slipway queue is full.';
        if (w.capital < C.cost) return `Needs ₵${C.cost}.`; return w.solMass < C.mass ? `Needs ${C.mass} M at Saturn.` : '';
      }
      case 'buoy': if (w.buoys.length >= W.buoySites.length) return 'Both buoy sites are taken.'; if (w.capital < BAL.buoy.capital) return `Needs ₵${BAL.buoy.capital}.`; return w.solMass < BAL.buoy.mass ? `Needs ${BAL.buoy.mass} M.` : '';
      case 'astroturf': return w.capital < BAL.cover.astroturf.capital ? `Needs ₵${BAL.cover.astroturf.capital}.` : '';
      case 'observatory': { const o = w.windows.find((x) => x.who === c.who && x.to > w.tick); if (!o) return 'That observer has nothing scheduled.'; return w.capital < BAL.cover.observatory.capital ? `Needs ₵${BAL.cover.observatory.capital}.` : ''; }
      case 'shipKit': if (w.frontier.kit !== 'none') return 'A kit has already gone.'; if (w.capital < BAL.survey.capital) return `Needs ₵${BAL.survey.capital}.`; if (w.solMass < BAL.survey.mass) return `Needs ${BAL.survey.mass} M.`; return w.gate.used + BAL.survey.mass > gateCap(w) ? `The gate has ${gateCap(w) - w.gate.used} M left this month.` : '';
      case 'oreHome': if (w.frontierMass < 1) return 'No Frontier ore in stock.'; return gateCap(w) - w.gate.used < 1 ? 'The gate is full this month.' : '';
      case 'research': { const r = RESEARCH.find((x) => x.id === c.id); if (!r) return 'Unknown research.'; if (has(w, r.id)) return 'Already done.'; if (w.research.active) return 'The lab is busy.'; if (!w.research.evidence[r.needs]) return `Needs evidence: ${r.evidence}`; return w.capital < r.cost ? `Needs ₵${r.cost}.` : ''; }
      case 'event': { const e = w.pendingEvent; if (!e || e.id !== c.id) return 'No such event waiting.'; const d = EVENTS.find((x) => x.id === c.id); return d.options[c.option] ? '' : 'Unknown option.'; }
      case 'ping': {
        const b = w.buoys.find((x) => w.tick >= x.deafUntil && c.target && linkClear(x.pos, c.target));
        if (!c.target || c.target.length !== 3) return 'Pick a point to ping.';
        return b ? '' : w.buoys.every((x) => w.tick < x.deafUntil) ? 'Every buoy is deaf.' : 'No listening buoy has line of sight to that point.';
      }
      case 'relay': { const s = shipById(w, c.ship); if (!s || s.cls !== 'TapeHull' || s.dead) return 'Pick a TapeHull.'; return w.engagement ? 'Drums are cut. The relay is fixed for this fight.' : ''; }
      case 'order': {
        const s = shipById(w, c.ship);
        if (!s || s.dead || s.theatre !== 'Sol') return 'That ship is not at Saturn.';
        const C = SHIPS[s.cls];
        if (w.engagement && !C.improvises && !(has(w, 'drum') && !s.drumUsed)) return `${s.id}'s drum is cut. It flies its last programme.`;
        if (C.needsLink && !s.linked) return `${s.id} has no beam. It cannot hear you.`;
        if (!['move', 'hold', 'flankN', 'flankS', 'intercept'].includes(c.order)) return 'Unknown order.';
        if (c.order === 'intercept' && !C.improvises) return 'TapeHulls cannot improvise.';
        if (c.order === 'move') {
          const st = c.station;
          if (!isStation(st)) return 'Off the staging lattice.';
          if (w.ships.some((o) => o !== s && !o.dead && o.theatre === 'Sol' && o.station.lon === st.lon && o.station.lat === st.lat && o.station.deck === st.deck)) return 'Another ship holds that station.';
        }
        return '';
      }
      default: return 'Unknown command.';
    }
  }

  function startFlank(w, s, order) {
    const L = lonOf(s.pos), R = W.decks[s.station.deck], lat = isPole(s.station) ? Math.sign(s.station.lat) * 60 : s.station.lat;
    let q = null, bd = Infinity;
    for (const p of liveParasites(w)) { const x = p.contact ? p.pos : p.fix || p.lastSeenPos; if (x && dist(x, s.pos) < bd) { bd = dist(x, s.pos); q = x; } }
    const far = q ? lonOf(q) : (L + 180) % 360;
    s.station = { lon: far - (far % 45), lat, deck: s.station.deck };
    // up and over the pole at the contact's height, then come down behind it, on the side away from the moon
    s.path = [sph(L, order === 'flankN' ? 80 : -80, W.decks.Far), sph(far, order === 'flankN' ? 40 : -40, W.decks.Far)];
    s.flanking = true; s.armed = null; s.order = order;
    alert(w, `${s.id} swings ${order === 'flankN' ? 'over the north pole' : 'under the south pole'}.`, 'info');
  }

  function apply(w, c) {
    const err = check(w, c);
    if (err) { alert(w, err, 'refused'); return; }
    const B = BAL;
    switch (c.type) {
      case 'funding': w.funding = c.mode; alert(w, c.mode === 'bold' ? 'Ring Platinum Rush under way.' : 'Back to quiet skimming.', 'info'); break;
      case 'contract': w.capital -= B.contract.cost; w.contracts.push({ until: w.tick + B.contract.months * MT }); alert(w, `Ghost contract signed: +₵${B.contract.pay} a month for ${B.contract.months} months.`, 'info'); break;
      case 'buildYard':
        w.capital -= B.yard.capital; w.solMass -= B.yard.mass; w.yard.state = 'building'; w.yard.progress = 0; w.yard.mode = c.mode === 'cold' ? 'cold' : 'hot';
        retire(w, 'no yard at Enceladus', 'Saturn yard started'); alert(w, `Saturn yard started (${w.yard.mode}).`, 'info');
        if (w.yard.mode === 'hot') emit(w, 'HotLaunch', 'yard ignition'); break;
      case 'yardMode': w.yard.mode = c.mode === 'cold' ? 'cold' : 'hot'; if (w.yard.mode === 'hot' && (w.yard.state === 'building' || w.yard.queue.length)) emit(w, 'HotLaunch', 'yard to hot work'); break;
      case 'build': { const C = SHIPS[c.cls]; w.capital -= C.cost; w.solMass -= C.mass; w.yard.queue.push({ cls: c.cls, progress: 0 }); if (w.yard.mode === 'hot') emit(w, 'HotLaunch', `${c.cls} on the slipway`); break; }
      case 'buoy': { const site = W.buoySites[w.buoys.length]; w.capital -= B.buoy.capital; w.solMass -= B.buoy.mass; w.buoys.push({ id: site.id, pos: site.pos, deafUntil: -1 }); alert(w, `Buoy ${site.id} is listening. Two buoys give tighter fixes.`, 'info'); break; }
      case 'astroturf': w.capital -= B.cover.astroturf.capital; w.veil = Math.min(100, w.veil + B.cover.astroturf.veil); alert(w, '"A weather satellite, catching the sun." VEIL +2.', 'info'); break;
      case 'observatory': w.capital -= B.cover.observatory.capital; w.veil = Math.min(100, w.veil + B.cover.observatory.veil); for (const o of w.windows) if (o.who === c.who && o.to > w.tick) o.cancelled = true; alert(w, `${c.who}: acquired through a shell fund and rezoned as an espresso bar. VEIL +5.`, 'info'); break;
      case 'shipKit': w.capital -= B.survey.capital; w.solMass -= B.survey.mass; w.gate.used += B.survey.mass; w.gate.transits.push({ what: 'Survey kit', mass: B.survey.mass, arrive: w.tick + sec(B.crossingSeconds), dir: 'out' }); w.frontier.kit = 'in transit'; w.hidden.att += B.att.crossing; w.loud = true; emit(w, 'GateTransit', 'survey kit outbound'); alert(w, 'Survey kit entered the gate.', 'info'); break;
      case 'oreHome': { const m = Math.min(w.frontierMass, gateCap(w) - w.gate.used); w.frontierMass -= m; w.gate.used += m; w.gate.transits.push({ what: `Frontier ore (${m} M)`, mass: m, arrive: w.tick + sec(B.crossingSeconds), dir: 'in' }); w.hidden.att += B.att.crossing; w.loud = true; emit(w, 'GateTransit', `${m} M of ore inbound`); alert(w, `${m} M of Frontier ore entered the gate for home.`, 'info'); break; }
      case 'research': { const r = RESEARCH.find((x) => x.id === c.id); w.capital -= r.cost; w.research.active = { id: r.id, progress: 0 }; alert(w, `Research started: ${r.name}.`, 'info'); break; }
      case 'event': {
        const d = EVENTS.find((x) => x.id === c.id), o = d.options[c.option], fx = o.fx;
        w.events.find((x) => x.id === c.id).answered = c.option; w.pendingEvent = null;
        if (fx.capital) w.capital += fx.capital; if (fx.veil) w.veil = Math.min(100, w.veil + fx.veil); if (fx.solMass) w.solMass += fx.solMass;
        if (fx.att) { w.hidden.att += fx.att; w.loud = true; }
        if (fx.ship) addShip(w, fx.ship, 'joins the Armada, transponder stripped');
        if (fx.unlock) { w.unlocked[fx.unlock] = true; alert(w, 'NeuralSwarm hulls can now be built. They are very good, and very loud.', 'info'); }
        if (fx.quietMonths) { w.funding = 'quiet'; w.quietLock = w.tick + fx.quietMonths * MT; }
        if (fx.researchSlow) w.researchRate = 0.6; if (fx.researchFast) w.researchRate = 2;
        if (fx.note) w.log.push({ t: r3(tSec(w)), text: fx.note });
        alert(w, `${d.title}: ${o.label}.`, 'info'); break;
      }
      case 'ping': {
        const b = w.buoys.find((x) => w.tick >= x.deafUntil && linkClear(x.pos, c.target)); const p = c.target.map(Number), found = [];
        for (const k of liveParasites(w)) if (!k.contact && dist(k.pos, p) <= W.pingReach) { k.lastSeen = tSec(w); k.lastSeenPos = k.pos.slice(); k.pinged = true; k.everSeen = true; found.push(`${k.type} ${k.id}`); }
        w.hidden.att += B.att.ping; w.loud = true; b.deafUntil = w.tick + MT; emit(w, 'Ping', `ping from ${b.id}`);
        alert(w, found.length ? `Ping: ${found.join(', ')} resolved. Buoy ${b.id} is deaf for a month.` : `Ping: nothing at that point. Buoy ${b.id} is deaf for a month.`, 'warn'); break;
      }
      case 'relay': w.relay = c.ship; break;
      case 'order': {
        const s = shipById(w, c.ship);
        if (w.engagement && !SHIPS[s.cls].improvises) s.drumUsed = true;
        s.flanking = false; s.armed = null;
        if (c.order === 'move') { s.station = { ...c.station }; s.path = [stationPos(s.station)]; s.order = 'hold'; }
        else if (c.order === 'flankN' || c.order === 'flankS') {
          // flank on contact: arm now, swing the moment the fleet holds a contact
          if (liveParasites(w).some((p) => p.contact)) startFlank(w, s, c.order);
          else { s.armed = c.order; s.order = c.order; alert(w, `${s.id} will flank ${c.order === 'flankN' ? 'over the north pole' : 'under the south pole'} on first contact or when the pack arrives.`, 'info'); }
        } else if (c.order === 'hold') { s.order = 'hold'; s.path = [stationPos(s.station)]; }
        else { s.order = 'intercept'; s.path = []; }
        break;
      }
    }
  }

  // ------------------------------------------------------------- physics
  function gravity(p) { const r = len(p), rr = Math.max(r, W.moonR); return mul(p, -W.gm / (rr * rr * rr)); }
  function steer(b, target, maxSpeed, accel, k) { const to = sub(target, b.pos), d = len(to); const desired = mul(norm(to), Math.min(maxSpeed, d * (k || 0.8))); return clampLen(sub(mul(sub(desired, b.vel), 2), gravity(b.pos)), accel); }
  function keepOut(b) { if (len(b.pos) < W.moonR + 1) { const n = norm(b.pos); b.pos = mul(n, W.moonR + 1); const vn = dot(b.vel, n); if (vn < 0) b.vel = sub(b.vel, mul(n, vn)); } }
  const sees = (a, b, range) => dist(a, b) <= range && linkClear(a, b);
  // Parasites stare at the moon. Anything outside them (further from Enceladus, off their shoulder)
  // sits in the blind spot: they do not see it, and it shoots them with a +BLIND_HIT bonus.
  const BLIND_COS = 0.25, BLIND_HIT = 0.2;
  const inBlindSpot = (k, p) => dot(norm(sub(p, k.pos)), norm(k.pos)) > BLIND_COS;
  // The four ways a pack can come at the dock from bearing L. Each ends at its own vantage over the dock.
  const LANE_NAMES = ['the east swing', 'the west swing', 'a north-pole pass', 'a south-pole pass'];
  function laneRoutes(L) {
    return [
      [sph(L + 70, 0, 40), sph(L + 70, -50, 36)],
      [sph(L - 70, 0, 40), sph(L - 70, -50, 36)],
      [sph(L, 65, 40), sph(L + 180, 15, 42), sph(L + 180, -50, 36)],
      [sph(L, -65, 40), v(0, -36, 0)],
    ];
  }
  // How a pack reads the shell before it commits: it keeps the way it is already drifting (east or west)
  // and dives over the pole it is already nearest. Drift and height show in the echo track, so lanes can be read.
  const DRIFT_PULL = 70;
  const tangent = (p) => norm(v(-p[2], 0, p[0]));
  const lanePref = (drift, s) => [0.6 - 0.45 * drift, 0.6 + 0.45 * drift, 0.6 - 0.9 * s, 0.6 + 0.9 * s];
  function laneExposure(route, shipList) { let e = 0; for (const s of shipList) { let d = Infinity; for (const c of route) d = Math.min(d, dist(s.p || s.pos, c)); e += SHIPS[s.cls].sig * Math.max(0, 1 - d / 45); } return e; }

  function spawnWave(w, wave) {
    wave.spawned = true;
    const m = monthOf(w), att = w.hidden.att;
    let size = 2 + (m >= 6 ? 1 : 0) + (m >= 12 ? 1 : 0) + (m >= 20 ? 1 : 0) + (att >= 30 ? 1 : 0) + (att >= 55 ? 1 : 0);
    const types = [];
    if (m >= 10 && (wave.seedA < 0.5 || att >= 45)) types.push('Listener');
    for (let i = types.length; i < size; i++) types.push(m >= 6 && mix32(hashStr(`${w.seed}/${wave.i}/${i}`)) / 4294967296 < 0.3 ? 'Remora' : 'Tick');
    const centre = sph(wave.lon, wave.lat, W.startR);
    types.forEach((type, i) => {
      const h = (n) => mix32(hashStr(`${w.seed}:${wave.i}:${i}:${n}`)) / 4294967296;
      const off = mul(norm(v(h(1) * 2 - 1, h(2) * 2 - 1, h(3) * 2 - 1)), 6 + 14 * h(4));
      const P = PARASITES[type];
      w.parasites.push({ id: String.fromCharCode(65 + (w.pSeq++ % 26)) + (w.pSeq > 26 ? Math.floor((w.pSeq - 1) / 26) : ''), type, wave: wave.i, pos: add(centre, off), vel: v(0, 0, 0), hp: P.hp, state: 'inbound', route: null, routeName: '', observed: 0, progress: 0, host: null,
        contact: false, everSeen: false, saw: [], sawAt: {}, lastSeen: -1, lastSeenPos: null, fix: null, fixR: 0, fixAt: -1, noise: [h(5), h(6), h(7), h(8)], drift: wave.drift });
    });
    w.waveSeen = false;
  }

  function endEngagement(w, t) {
    const e = w.engagement;
    const mine = w.parasites.filter((p) => e.ids.includes(p.id));
    const kills = mine.filter((p) => p.state === 'dead').map((p) => ({ id: p.id, type: p.type, by: p.killedBy }));
    const escapes = mine.filter((p) => p.state === 'escaped').map((p) => ({ id: p.id, type: p.type, how: p.how, secondsInSight: r3(p.observed), sawWhat: p.saw.slice(), sawWhere: Object.keys(p.sawAt).map((id) => ({ id, ...p.sawAt[id] })) }));
    const rec = { n: w.engagements.length + 1, start: e.start, end: r3(t), kills, escapes, losses: e.losses.slice(), zeroTrace: escapes.length === 0, salvage: kills.length * BAL.salvage, linkBreaks: e.linkBreaks, routes: mine.map((p) => ({ id: p.id, type: p.type, route: p.routeName || 'never closed' })) };
    // whatever got away tells the hive where our hulls were; it plans the next approach around that
    for (const x of escapes) for (const h of x.sawWhere) w.hiveSeen[h.id] = { cls: h.cls, p: h.p };
    w.engagements.push(rec); w.engagement = null; w.calmUntil = w.tick + sec(CALM_MONTHS * MONTH); w.keyframes.push(snapshot(w)); w.lastKeyframes = w.keyframes; w.keyframes = [];
    for (const s of w.ships) s.drumUsed = false;
    for (const x of escapes) {
      const kind = x.how === 'burst' ? 'burst' : x.how === 'transmission' ? 'transmission' : 'escape';
      w.anomalies.push({ id: `AN-${w.anomalies.length + 1}`, kind, t: r3(t), evidence: x.how === 'transmission' ? `Listener ${x.id} finished transmitting.` : `${x.type} ${x.id} left after ${Math.round(x.secondsInSight)} s in sight of ${x.sawWhat.join(', ') || 'nothing of ours'}.`, ...ANOMALY_KINDS[kind] });
    }
    alert(w, rec.zeroTrace ? `Engagement ${rec.n} over: zero trace. ${kills.length} destroyed. The signal stopped here. That does not prove nobody heard.` : `Engagement ${rec.n} over: ${kills.length} destroyed, ${escapes.length} got away. Whether anything received it cannot be measured from here.`, 'end');
  }

  // ---------------------------------------------------------------- step
  function step(w, cmds) {
    if (w.end) return;
    const dt = 1 / HZ, t = tSec(w);
    if (cmds) for (const c of cmds) apply(w, c);

    // ---- events
    for (const e of w.events) if (!e.fired && w.tick >= e.at && !w.pendingEvent) { e.fired = true; w.pendingEvent = { id: e.id, expires: w.tick + 2 * MT }; const d = EVENTS.find((x) => x.id === e.id); alert(w, `EVENT · ${d.title}`, 'event', true); }
    if (w.pendingEvent && w.tick >= w.pendingEvent.expires) { const d = EVENTS.find((x) => x.id === w.pendingEvent.id); alert(w, `${d.title}: no answer, so the default stands.`, 'info'); apply(w, { type: 'event', id: d.id, option: d.options.length - 1 }); }

    // ---- month close
    if (w.tick > 0 && w.tick % MT === 0) {
      const mo = w.tick / MT;
      const contracts = w.contracts.filter((k) => k.until >= w.tick).length;
      let inc = BAL.income[w.funding] + contracts * BAL.contract.pay;
      if (w.underwritersPenalty) { inc = Math.round(inc / 2); w.underwritersPenalty = false; }
      const up = upkeep(w);
      w.capital += inc - up; w.solMass += BAL.foundryMass;
      if (w.frontier.kit === 'mine') w.frontierMass += BAL.survey.minePerMonth + (has(w, 'foundry') ? 7 : 0);
      if (w.funding === 'bold') { w.veil += BAL.boldVeil; w.hidden.att += BAL.att.bold; w.loud = true; }
      if (w.yard.mode === 'hot' && (w.yard.state === 'building' || w.yard.queue.length)) { w.hidden.att += BAL.att.hotPerMonth; w.loud = true; }
      w.veil = Math.min(100, w.veil + BAL.veilPerMonth);
      w.hidden.att = Math.max(0, w.hidden.att + BAL.att.drift + (w.loud ? 0 : BAL.att.quiet));
      w.monthsQuiet += w.loud ? 0 : 1; w.loud = false; w.gate.used = 0;
      for (const s of liveShips(w)) if (!w.engagement && s.hp < SHIPS[s.cls].hp) s.hp = Math.min(SHIPS[s.cls].hp, s.hp + BAL.repairPerMonth);
      w.negMonths = w.capital < 0 ? w.negMonths + 1 : 0;
      w.log.push({ t: r3(t), text: `Month ${mo} closed: +₵${inc} income, −₵${up} upkeep, +${BAL.foundryMass} M foundry${w.frontier.kit === 'mine' ? ', Frontier mine producing' : ''}.` });
      if (w.capital < 0) alert(w, `Overdrawn at month end (${w.negMonths} of ${BAL.foreclosureMonths}). Unpaid bills go to people who ask questions.`, 'warn', true);
      if (w.negMonths >= BAL.foreclosureMonths) return finish(w, 'lose', 'Foreclosure', 'Three months overdrawn. The shell funds unwound, the auditors arrived, and the Armada went dark one invoice at a time.');
      if (mo >= CAMPAIGN_MONTHS && w.veil > 0) return finish(w, 'win', 'HUSH', 'The Entity\'s edge has passed Sol. The evening news led with a celebrity wedding. Nobody will ever know what you prevented, or what it cost them.');
    }
    if (w.veil <= 0) return finish(w, 'lose', 'Panic', 'Enough people looked up at the same time. The distress traffic was the loudest thing Earth has ever said.');
    if (w.hidden.att >= BAL.att.eye) return finish(w, 'lose', 'The Eye Opens', 'Every inhabitant of Earth paused at once to look at the same empty patch of sky.');

    // ---- works: yard, hulls, gate, research
    const rate = w.yard.mode === 'cold' ? 1 / BAL.coldFactor : 1;
    const hotNow = w.yard.mode === 'hot' && (w.yard.state === 'building' || w.yard.queue.length > 0);
    if (hotNow) for (const o of w.windows) if (!o.cancelled && !o.seen && w.tick >= o.from && w.tick < o.to) {
      o.seen = true; w.veil += BAL.sighting; w.sightings.push({ t: r3(t), who: o.who, what: 'Heat in the rings, three frames running.', status: 'unexplained' });
      alert(w, `SIGHTING: ${o.who} recorded the yard's heat. VEIL ${BAL.sighting}.`, 'warn',);
    }
    if (w.yard.state === 'building') { w.yard.progress += rate * dt / BAL.yard.seconds; if (w.yard.progress >= 1) { w.yard.state = 'online'; alert(w, 'Saturn yard online under Enceladus. Hulls can be laid down.', 'info',); } }
    else if (w.yard.state === 'online' && w.yard.queue.length) {
      const job = w.yard.queue[0]; job.progress += rate * dt / SHIPS[job.cls].build;
      if (job.progress >= 1) { w.yard.queue.shift(); addShip(w, job.cls, 'rolled out of the yard'); }
    }
    for (const g of w.gate.transits.slice()) {
      if (w.tick < g.arrive) continue;
      w.gate.transits.splice(w.gate.transits.indexOf(g), 1);
      if (g.what === 'Survey kit') { w.frontier.kit = 'mine'; evidence(w, 'mineOpen'); alert(w, 'Frontier: the survey kit landed beside the Reliquary and staked a mine. The violet light in the wreck pulsed twice.', 'info',); }
      else { w.solMass += g.mass; evidence(w, 'oreHome'); alert(w, `${g.mass} M of Frontier ore arrived at Saturn.`, 'info'); }
    }
    if (w.research.active) {
      const a = w.research.active; a.progress += w.researchRate * dt / RESEARCH_SECONDS;
      if (a.progress >= 1) { w.research.owned.push(a.id); w.research.active = null; const r = RESEARCH.find((x) => x.id === a.id); alert(w, `Research complete: ${r.name}. ${r.effect}`, 'research',); }
    }

    // ---- the hive
    if (!w.engagement && !liveParasites(w).length && w.tick >= (w.calmUntil || 0)) { const wave = w.waves.find((x) => !x.spawned && w.tick >= x.at); if (wave) spawnWave(w, wave); }
    const ships = liveShips(w), paras = liveParasites(w);
    const relay = shipById(w, w.relay);
    const tight = has(w, 'gait') ? 0.7 : 1;
    // sense
    for (const k of paras) {
      let c = false; for (const s of ships) if (sees(s.pos, k.pos, SHIPS[s.cls].sensor)) { c = true; break; }
      if (c && !k.everSeen) { alert(w, `Contact: ${k.type} ${k.id}${k.routeName ? ' on ' + k.routeName : ''}.`, 'contact'); if (w.engagement) w.engagement.contact = true; if (k.type === 'Listener') evidence(w, 'listenerSeen'); }
      k.contact = c; if (c) { k.lastSeen = t; k.lastSeenPos = k.pos.slice(); k.everSeen = true; }
      if (w.tick % W.buoyEvery === 0) {
        const hearing = w.buoys.filter((b) => w.tick >= b.deafUntil && linkClear(b.pos, k.pos));
        if (hearing.length) {
          const noise = (8 + 0.06 * len(k.pos)) * tight * (hearing.length > 1 ? 0.5 : 1);
          k.fix = add(k.pos, mul(norm(v(brng(w) * 2 - 1, brng(w) * 2 - 1, brng(w) * 2 - 1)), brng(w) * noise)); k.fixR = noise; k.fixAt = t; k.fixBuoys = hearing.length;
          if (!w.waveSeen) { w.waveSeen = true; alert(w, 'Buoy: faint echoes far out, inbound toward Enceladus.', 'warn', true); }
        }
      }
    }
    // the echo track: one averaged fix per pack per buoy sweep, public like the echoes themselves
    if (w.tick % W.buoyEvery === 0) {
      const byWave = {};
      for (const k of paras) if (k.state === 'inbound' && k.fixAt === t) (byWave[k.wave] = byWave[k.wave] || []).push(k.fix);
      for (const wv of Object.keys(byWave)) { const f = byWave[wv]; let c = v(0, 0, 0); for (const x of f) c = add(c, x); c = mul(c, 1 / f.length); w.echoTrack.push({ t: r3(t), wave: +wv, c: c.map(r3), r: r3(paras.find((k) => k.wave === +wv && k.fixAt === t).fixR) }); }
      if (w.echoTrack.length > 60) w.echoTrack.splice(0, w.echoTrack.length - 60);
    }
    // flank on contact: armed flanks fire on the first contact, or when the drums are cut, whichever is first
    if (w.engagement || paras.some((p) => p.contact)) for (const s of ships) if (s.armed && (!SHIPS[s.cls].needsLink || s.linked)) startFlank(w, s, s.armed);
    // links
    for (const s of ships) {
      if (!SHIPS[s.cls].needsLink) continue;
      const ok = !!relay && !relay.dead && relay.theatre === 'Sol' && linkClear(s.pos, relay.pos);
      if (s.linked && !ok) { s.linkLostAt = t; evidence(w, 'linkBreak'); if (w.engagement) w.engagement.linkBreaks++; w.linkRecords.push({ ship: s.id, relay: w.relay, occluder: relay && relay.dead ? 'relay lost' : 'Enceladus', start: r3(t), end: null }); alert(w, `${s.id}: optical link broken${relay && relay.dead ? ' (relay lost)' : ' behind Enceladus'}.`, 'link', !!w.engagement); }
      if (!s.linked && ok) { const lr = w.linkRecords.filter((x) => x.ship === s.id).pop(); if (lr) lr.end = r3(t); alert(w, `${s.id}: optical link restored.`, 'link'); }
      s.linked = ok;
    }
    // engagement start / alert
    for (const k of paras) {
      const r = len(k.pos);
      if (!k.alerted && r < W.alertR && k.state === 'inbound' && !paras.some((o) => o !== k && o.alerted && alive(o) && o.wave === k.wave)) { k.alerted = true; alert(w, 'Contacts closing on Enceladus. TapeHull drums are cut when they arrive. Last chance to reposition.', 'warn', true); w.rewindTick = w.tick; }
      if (r < W.drumR && !w.engagement) {
        w.engagement = { start: r3(t), startTick: w.tick, ids: paras.map((p) => p.id), losses: [], linkBreaks: 0, contact: paras.some((p) => p.contact) };
        const opt = ships.filter((s) => s.cls === 'OpticalLink').length, sw = ships.filter((s) => s.cls === 'NeuralSwarm').length;
        if (opt) w.hidden.att += BAL.att.optical;
        if (sw) { w.hidden.att += (BAL.att.swarmFirst + (sw - 1) * BAL.att.swarmExtra) * (has(w, 'dampers') ? 0.5 : 1); evidence(w, 'swarmUsed'); emit(w, 'SwarmDeploy', `${sw} NeuralSwarm in the fight`); }
        if (ships.some((s) => s.cls === 'TapeHull')) evidence(w, 'tapeFought');
        w.loud = w.loud || opt > 0 || sw > 0;
        alert(w, 'Drums cut. TapeHulls fly their last programme. Linked OpticalLinks and swarms still take orders.', 'warn');
      }
    }
    // hive decisions
    for (const k of paras) {
      const P = PARASITES[k.type], r = len(k.pos);
      if (k.state === 'inbound' && r < W.routeR) {
        const L = lonOf(k.pos);
        if (k.type === 'Listener') { k.route = [sph(L, k.pos[1] > 0 ? 25 : -25, P.perch)]; k.routeName = 'a perch'; k.state = 'approach'; }
        else {
          const cands = laneRoutes(L);
          let best = 0, bs = Infinity;
          const known = Object.keys(w.hiveSeen).sort().map((id) => w.hiveSeen[id]);
          const pref = lanePref(k.drift || 0, k.pos[1] / len(k.pos));
          cands.forEach((c, i) => { const e = laneExposure(c, known); const sc = (k.type === 'Remora' ? -e : e) + pref[i] + 0.3 * k.noise[i]; if (sc < bs) { bs = sc; best = i; } });
          k.route = cands[best].slice(); k.routeName = LANE_NAMES[best]; k.state = 'approach';
        }
      }
      if (k.state === 'inbound') continue;
      if (k.type === 'Tick') {
        // it learns 0.5 a second from the dock and 1 a second per unit of hull signature it can see
        let rate = 0;
        if (dist(k.pos, W.dock) <= P.sensor && linkClear(k.pos, W.dock)) { rate += 0.5; if (!k.saw.includes('dock')) k.saw.push('dock'); }
        for (const s of ships) if (!inBlindSpot(k, s.pos) && sees(k.pos, s.pos, P.sensor)) { rate += SHIPS[s.cls].sig; if (!k.saw.includes(s.id)) k.saw.push(s.id); k.sawAt[s.id] = { cls: s.cls, p: s.pos.map(r3) }; }
        if (rate > 0 && k.state !== 'flee') { k.observed += rate * dt; if (k.observed >= P.observe) { k.state = 'flee'; alert(w, `Tick ${k.id} has seen enough. It is running for the edge.`, 'warn',); } }
      } else if (k.type === 'Remora' && k.state === 'approach') {
        let tgt = null, bd = Infinity; for (const s of ships) { const d = dist(s.pos, k.pos) / SHIPS[s.cls].sig; if (d < bd) { bd = d; tgt = s; } }
        if (tgt) { k.route = [tgt.pos]; if (dist(tgt.pos, k.pos) < 3) { k.state = 'attached'; k.host = tgt.id; if (!k.saw.includes(tgt.id)) k.saw.push(tgt.id); k.sawAt[tgt.id] = { cls: tgt.cls, p: tgt.pos.map(r3) }; alert(w, `Remora ${k.id} latched onto ${tgt.id}. It is reading where that hull has been.`, 'warn',); } }
      } else if (k.type === 'Listener' && k.state === 'approach' && dist(k.pos, k.route[0]) < 4) { k.state = 'transmit'; alert(w, `Listener ${k.id} has opened its throat. It needs ${PARASITES.Listener.transmit} s.`, 'warn',); }
      if (k.type === 'Listener' && k.state === 'transmit') {
        if (linkClear(k.pos, W.host)) k.progress += dt / (P.transmit * (has(w, 'throat') ? 1.3 : 1));
        if (k.progress >= 1) { k.state = 'escaped'; k.how = 'transmission'; k.contact = false; w.hidden.att += BAL.att.listenerFull; emit(w, 'Fragment', 'a Listener transmission completed near us'); alert(w, `Listener ${k.id} finished transmitting.`, 'escape',); }
      }
    }
    // move ships
    for (const s of ships) {
      const C = SHIPS[s.cls]; let acc, max = C.speed * (s.flanking && has(w, 'cold') ? 1.4 : 1);
      if (C.needsLink && !s.linked) { acc = has(w, 'mirrors') && t - s.linkLostAt <= 5 ? s.lastThrust : v(0, 0, 0); }
      else {
        if (s.path.length > 1 && dist(s.pos, s.path[0]) < 3) s.path.shift();
        if (s.flanking && s.path.length === 1 && dist(s.pos, s.path[0]) < 4) { s.flanking = false; if (C.improvises) s.path = []; evidence(w, 'flankDone'); }
        const arrived = !s.path.length || (s.path.length === 1 && dist(s.pos, s.path[0]) < 3);
        let target = s.path.length ? s.path[0] : stationPos(s.station);
        if (C.improvises && (s.order === 'intercept' || ((s.order === 'flankN' || s.order === 'flankS') && arrived && !s.armed))) {
          let bp = null, bd = Infinity;
          for (const k of paras) { const p = k.contact ? k.pos : (k.fix && t - k.fixAt < 4 && len(k.pos) < W.escapeR ? k.fix : null); if (!p) continue; const d = dist(s.pos, p) * (k.type === 'Listener' ? 0.5 : 1); if (d < bd) { bd = d; bp = p; } }
          // flankers hold station outside their quarry; interceptors close from wherever they are
          if (bp) target = add(bp, mul(s.order === 'intercept' ? norm(sub(s.pos, bp)) : norm(bp), C.range * 0.6));
        }
        acc = steer(s, target, max, C.accel); s.lastThrust = acc;
      }
      s.vel = clampLen(add(s.vel, mul(add(acc, gravity(s.pos)), dt)), max * 1.4); s.pos = add(s.pos, mul(s.vel, dt)); keepOut(s);
    }
    // move parasites
    for (const k of paras) {
      if (!alive(k)) continue;
      const P = PARASITES[k.type]; let acc, max;
      if (k.state === 'attached') { const h = shipById(w, k.host); if (!h || h.dead) { k.state = 'approach'; k.host = null; } else { k.pos = add(h.pos, v(0, 1.5, 0)); k.vel = h.vel.slice(); h.hp -= P.bite * dt; if (h.hp <= 0) killShip(w, h, t); continue; } }
      if (k.state === 'flee') { acc = steer(k, mul(norm(k.pos), W.escapeR + 30), P.flee, 9, 5); max = P.flee; }
      else if (k.state === 'inbound') { acc = steer(k, add(mul(norm(k.pos), W.routeR - 10), mul(tangent(k.pos), (k.drift || 0) * DRIFT_PULL)), PACK_CRUISE, 9, 5); max = PACK_CRUISE; }
      else if (k.state === 'transmit') { acc = steer(k, k.route[0], 1, 4); max = 1; }
      else { if (k.route.length > 1 && dist(k.pos, k.route[0]) < 4) k.route.shift(); acc = steer(k, k.route[0], P.speed, 9); max = P.speed; }
      k.vel = clampLen(add(k.vel, mul(add(acc, gravity(k.pos)), dt)), max * 1.2); k.pos = add(k.pos, mul(k.vel, dt)); keepOut(k);
      if (k.state === 'flee' && len(k.pos) > W.escapeR) { k.state = 'escaped'; k.how = 'fled'; k.contact = false; w.hidden.att += BAL.att.escapeTick; alert(w, `${k.type} ${k.id} crossed the edge. Contact lost.`, 'escape',); }
    }
    // fire
    for (const s of ships) {
      if (s.dead) continue;
      if (s.cd > 0) { s.cd -= dt; continue; }
      const C = SHIPS[s.cls]; let tgt = null, bd = Infinity;
      for (const k of paras) {
        if (!alive(k)) continue; const d = dist(s.pos, k.pos);
        if (d > C.range || !linkClear(s.pos, k.pos)) continue;
        const pri = C.improvises ? d * (k.type === 'Listener' ? 0.3 : k.state === 'flee' ? 0.5 : 1) : d;
        if (pri < bd) { bd = pri; tgt = k; }
      }
      if (!tgt) continue;
      s.cd = C.cd;
      const d = dist(s.pos, tgt.pos);
      if (brng(w) < 0.75 - 0.4 * (d / C.range) + (inBlindSpot(tgt, s.pos) ? BLIND_HIT : 0)) {
        tgt.hp -= C.dmg * (tgt.state === 'attached' ? (has(w, 'solvent') ? 3 : 2) : 1);
        if (tgt.hp <= 0) {
          tgt.state = 'dead'; tgt.contact = false; tgt.killedBy = s.id; w.solMass += BAL.salvage;
          if (tgt.type === 'Tick') evidence(w, 'tickHusk'); if (tgt.type === 'Remora') evidence(w, 'remoraHusk');
          if (tgt.type === 'Listener' && tgt.progress >= 0.75) { w.hidden.att += BAL.att.listenerPartial; emit(w, 'Fragment', `partial transmission (${Math.round(tgt.progress * 100)}%)`); }
          alert(w, `${tgt.type} ${tgt.id} destroyed by ${s.id}. Husk recovered, +${BAL.salvage} M.`, 'kill', false);
        }
      }
    }
    // sting: a Tick shoots back at any hull it can see. Ships in its blind spot are never stung.
    for (const k of paras) {
      const S = PARASITES[k.type].sting; if (!S || !alive(k) || k.state === 'inbound') continue;
      if (k.cd > 0) { k.cd -= dt; continue; }
      let tgt = null, bd = Infinity;
      for (const s of ships) { if (s.dead || inBlindSpot(k, s.pos)) continue; const d = dist(k.pos, s.pos); if (d <= S.range && d < bd && linkClear(k.pos, s.pos)) { bd = d; tgt = s; } }
      if (!tgt) continue;
      k.cd = S.cd;
      if (brng(w) < S.hit) { tgt.hp -= S.dmg; if (tgt.hp <= 0) killShip(w, tgt, t); }
    }
    // bite
    for (const k of paras) { if (!alive(k) || k.state === 'attached') continue; const P = PARASITES[k.type]; if (!P.bite) continue; for (const s of ships) if (!s.dead && dist(k.pos, s.pos) <= 5) { s.hp -= P.bite * dt; if (s.hp <= 0) killShip(w, s, t); } }
    // engagement bookkeeping
    if (w.engagement) {
      const e = w.engagement;
      if (w.tick % 5 === 0) w.keyframes.push(snapshot(w));
      if (w.tick - e.startTick >= sec(W.engageCap)) for (const k of liveParasites(w)) {
        k.contact = false;
        if (k.type === 'Remora' && k.state === 'attached') { const h = shipById(w, k.host); k.how = 'burst'; w.hidden.att += h && h.cls !== 'TapeHull' ? BAL.att.remoraHot : BAL.att.remoraCold; }
        else if (k.type === 'Listener') { k.how = 'transmission'; w.hidden.att += BAL.att.listenerFull; }
        else { k.how = 'cap'; w.hidden.att += BAL.att.escapeTick; }
        k.state = 'escaped'; alert(w, `90 s cap: ${k.type} ${k.id} slipped away.`, 'escape',);
      }
      if (!liveParasites(w).length) endEngagement(w, t);
    }
    w.tick++;
  }
  function killShip(w, s, t) { s.dead = true; if (w.engagement) w.engagement.losses.push({ id: s.id, t: r3(t) }); alert(w, `${s.id} lost.`, 'loss'); for (const k of w.parasites) if (k.host === s.id) { k.state = 'approach'; k.host = null; } }

  function finish(w, result, title, text) {
    const z = w.engagements.filter((e) => e.zeroTrace).length, n = w.engagements.length;
    const kills = w.engagements.reduce((a, e) => a + e.kills.length, 0), got = w.engagements.reduce((a, e) => a + e.escapes.length, 0);
    const score = result === 'win' ? Math.max(0, Math.round(1000 + 60 * z - 80 * got - 50 * w.sightings.length + 5 * w.veil + 3 * kills - 40 * w.ships.filter((s) => s.dead).length)) : 0;
    w.end = { result, title, text, month: monthOf(w), engagements: n, zeroTrace: z, kills, gotAway: got, sightings: w.sightings.length, veil: Math.round(w.veil * 10) / 10, hullsLost: w.ships.filter((s) => s.dead).length, score };
    alert(w, `${result === 'win' ? 'VICTORY' : 'DEFEAT'} · ${title}. ${text}`, 'end', true);
  }

  // ------------------------------------------------------------- views
  function snapshot(w) { const t = tSec(w); return { t: r3(t), ships: w.ships.filter((s) => s.theatre === 'Sol').map((s) => ({ id: s.id, cls: s.cls, p: s.pos.map(r3), dead: s.dead, link: SHIPS[s.cls].needsLink ? s.linked : null })), paras: w.parasites.filter((k) => w.engagement ? w.engagement.ids.includes(k.id) : alive(k)).map((k) => paraView(k, t)) }; }
  function paraView(k, t) {
    const base = { id: k.id };
    if (k.state === 'dead') return { ...base, type: k.type, dead: true };
    if (k.state === 'escaped') return { ...base, type: k.type, gone: true };
    if (k.contact) return { ...base, type: k.type, p: k.pos.map(r3), fleeing: k.state === 'flee', attached: k.state === 'attached' ? k.host : null, progress: k.type === 'Listener' ? r3(k.progress) : null };
    if (k.pinged && t - k.lastSeen < 3) return { ...base, type: k.type, p: k.lastSeenPos.map(r3), pinged: true };
    if (k.fix && t - k.fixAt < 4) return { id: '?', echo: k.fix.map(r3), r: r3(k.fixR), buoys: k.fixBuoys };
    if (k.lastSeenPos) return { id: k.everSeen ? k.id : '?', type: k.everSeen ? k.type : null, echo: k.lastSeenPos.map(r3), r: r3(8 + 10 * (t - k.lastSeen)) };
    return { id: '?', unknown: true };
  }
  function estimateLanes(view) {
    const pts = view.paras.filter((k) => (k.echo && !k.p) || k.p).map((k) => ({ p: k.p || k.echo, exact: !!k.p, buoys: k.buoys || 0 })).filter((x) => len(x.p) > W.routeR);
    const groups = [];
    for (const x of pts) { const g = groups.find((y) => dist(y.c, x.p) < 60); if (g) { g.n++; g.c = mul(add(mul(g.c, g.n - 1), x.p), 1 / g.n); g.exact = g.exact || x.exact; g.buoys = Math.max(g.buoys, x.buoys); } else groups.push({ c: x.p, n: 1, exact: x.exact, buoys: x.buoys }); }
    // the hive plans around what its escapees reported, which our own records list
    const known = Object.keys(view.hiveHasSeen).sort().map((id) => view.hiveHasSeen[id]);
    return groups.map((g, gi) => {
      const L = lonOf(g.c), names = LANE_NAMES.map((n) => n.replace(/^(the|a) /, ''));
      const ways = laneRoutes(L);
      // read drift from this pack's echo track: sideways motion over the last 6 to 20 s
      const tr = (view.echoTrack || []).filter((x) => view.seconds - x.t <= 20);
      let near = null, nd = Infinity; for (const x of tr) { const d = dist(x.c, g.c); if (d < nd && view.seconds - x.t < 3) { nd = d; near = x; } }
      let drift = 0, sure = 0;
      if (near && nd < 90) {
        const old = tr.filter((x) => x.wave === near.wave && near.t - x.t >= 6).sort((a, b) => a.t - b.t)[0];
        if (old) { const dv = sub(near.c, old.c), d = len(dv); if (d > 1e-6) { drift = Math.max(-1, Math.min(1, dot(dv, tangent(near.c)) / d / 0.35)); sure = Math.min(1, d / (2.5 * near.r)); } }
      }
      const pref = lanePref(drift * sure, g.c[1] / len(g.c));
      const exp = ways.map((c, i) => laneExposure(c, known) + pref[i]), lo = Math.min(...exp), next = Math.min(...exp.filter((e) => e > lo + 1e-9).concat([Infinity]));
      const clear = exp.filter((e) => e <= lo + 1e-9).length === 1 && next - lo > 0.3;
      const support = exp.map((e) => (e <= lo + 1e-9 ? (clear ? 'strong' : 'moderate') : e - lo <= 0.3 ? 'moderate' : 'weak'));
      const fix = g.exact ? 'CONTACT' : g.buoys >= 2 ? 'TWO-BUOY' : view.buoys.every((b) => b.status === 'deaf') ? 'BEARING ONLY' : 'ONE-BUOY';
      const sl = g.c[1] / len(g.c), read = { drift: sure < 0.3 ? 'not yet' : drift > 0.25 ? 'east' : drift < -0.25 ? 'west' : 'straight in', height: sl > 0.15 ? 'north' : sl < -0.15 ? 'south' : 'level' };
      return { group: 'G' + (gi + 1), centre: g.c.map(r3), count: g.n, fix, read, lanes: ways.map((wpt, i) => ({ name: names[i], support: support[i], path: [g.c, ...wpt].map((p) => p.map(r3)) })) };
    });
  }
  // event options as the player sees them: hidden pressure becomes a yes/no 'loud' flag
  function eventView(e) { return { id: e.id, title: e.title, body: e.body, options: e.options.map((o) => { const { att, ...fx } = o.fx; return { label: o.label, fx: { ...fx, loud: !!att } }; }) }; }
  function publicView(w) {
    const t = tSec(w), mo = monthOf(w);
    const v2 = {
      seed: w.seed, tick: w.tick, seconds: r3(t), month: mo, day: Math.floor((w.tick % MT) * 30 / MT) + 1, monthsLeft: Math.max(0, CAMPAIGN_MONTHS - (w.tick / MT)),
      capital: w.capital, solMass: w.solMass, frontierMass: w.frontierMass, veil: Math.round(w.veil * 10) / 10, funding: w.funding, quietLocked: w.quietLock > w.tick, negMonths: w.negMonths,
      contracts: w.contracts.filter((k) => k.until > w.tick).map((k) => ({ monthsLeft: r3((k.until - w.tick) / MT) })), upkeep: upkeep(w),
      sightings: w.sightings, windows: w.windows.filter((o) => !o.cancelled && o.to > w.tick).slice(0, 3).map((o) => ({ who: o.who, open: w.tick >= o.from, opensIn: r3(Math.max(0, (o.from - w.tick) / HZ)), closesIn: r3((o.to - w.tick) / HZ) })),
      yard: { state: w.yard.state, mode: w.yard.mode, progress: r3(w.yard.progress), queue: w.yard.queue.map((j) => ({ cls: j.cls, progress: r3(j.progress) })) }, unlocked: { ...w.unlocked },
      buoys: w.buoys.map((b) => ({ id: b.id, pos: b.pos, status: w.tick < b.deafUntil ? 'deaf' : 'listening', deafDays: Math.max(0, Math.ceil((b.deafUntil - w.tick) / HZ * 2)) })), buoySitesLeft: W.buoySites.length - w.buoys.length,
      gate: { capacity: gateCap(w), used: w.gate.used, transits: w.gate.transits.map((g) => ({ what: g.what, dir: g.dir, arrivesIn: r3((g.arrive - w.tick) / HZ) })) }, frontier: w.frontier,
      research: { owned: w.research.owned.slice(), active: w.research.active ? { ...w.research.active } : null, evidence: { ...w.research.evidence } },
      relay: w.relay, engaged: !!w.engagement,
      ships: w.ships.map((s) => ({ id: s.id, cls: s.cls, theatre: s.theatre, dead: s.dead, p: s.pos.map(r3), hp: r3(Math.max(0, s.hp)), max: SHIPS[s.cls].hp, order: s.order, armed: s.armed, station: s.station, path: s.path.map((p) => p.map(r3)), link: SHIPS[s.cls].needsLink ? s.linked : null, drumOpen: !w.engagement || SHIPS[s.cls].improvises || (has(w, 'drum') && !s.drumUsed) })),
      paras: w.parasites.filter((k) => alive(k) || tSec(w) - (k.lastSeen || 0) < 30).map((k) => paraView(k, t)),
      pendingEvent: w.pendingEvent ? { ...eventView(EVENTS.find((e) => e.id === w.pendingEvent.id)), daysLeft: Math.ceil((w.pendingEvent.expires - w.tick) / HZ * 2) } : null,
      engagements: w.engagements, anomalies: w.anomalies, emissions: w.emissions, memories: w.memories, linkRecords: w.linkRecords,
      alerts: w.alerts, log: w.log, end: w.end, echoTrack: w.echoTrack.slice(),
    };
    v2.hiveHasSeen = {};
    for (const e of w.engagements) for (const x of e.escapes) for (const h of x.sawWhere) v2.hiveHasSeen[h.id] = { cls: h.cls, p: h.p };
    v2.groups = w.engagement ? [] : estimateLanes(v2);
    return v2;
  }

  function indexLog(log) { const m = new Map(); for (const c of log) { if (!m.has(c.t)) m.set(c.t, []); m.get(c.t).push(c); } return m; }
  function runLog(seed, log, untilTick) { const w = newWorld(seed), m = indexLog(log); while (w.tick < untilTick && !w.end) step(w, m.get(w.tick)); return w; }
  function runCampaign(seed, log, policy) { const w = newWorld(seed), m = indexLog(log || []); while (!w.end) { const cmds = (m.get(w.tick) || []).slice(); if (policy) for (const c of policy(w) || []) { const cc = { t: w.tick, ...c }; if (!check(w, cc)) cmds.push(cc); } step(w, cmds); } return w; }
  function hashWorld(w) { const { alerts, log, keyframes, lastKeyframes, ...rest } = w; return hashStr(JSON.stringify([rest, alerts.map((a) => a.t + a.text)])); }

  const Orbit = { HZ, sec, MONTH, CAMPAIGN_MONTHS, BAL, SHIPS, PARASITES, RESEARCH, EVENTS, W, Rng, sinD, cosD, sph, segHitsSphere, hashStr, stationPos, isStation, isPole, linkClear, lonOf,
    replayFrames: (w) => w.lastKeyframes || [], newWorld, check, command: apply, step, publicView, estimateLanes, runLog, runCampaign, hashWorld };
  if (typeof module !== 'undefined' && module.exports) module.exports = Orbit; else root.Orbit = Orbit;
})(typeof self !== 'undefined' ? self : this);
