/*
 * ORBIT · two-cycle mechanics prototype · deterministic simulation core
 *
 * Plain JavaScript with no DOM access, so the page and the Node tests run the
 * same code. It mirrors the planned C# Orbit.Sim layout (cycle runner, battle
 * sim, seeded streams) so the rules can be ported 1:1.
 *
 * Determinism: only + - * / and Math.sqrt (all IEEE-exact) touch simulation
 * numbers. Trigonometry uses the polynomial sin/cos below, never Math.sin, so
 * every JavaScript engine produces the same bits. Randomness comes from a
 * counter-based hash keyed by (seed, stream, counter).
 *
 * Hidden state: Cosmic Attention lives in state.hidden and in a battle's
 * `hidden` block. The page reads only publicView() and result.public, and a
 * test checks that neither carries it.
 */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ maths
  const PI = 3.141592653589793;
  const DEG = PI / 180;

  function sinD(deg) { // deterministic sine of degrees
    let d = deg % 360; if (d < 0) d += 360;
    let sign = 1;
    if (d > 180) { d -= 180; sign = -1; }
    if (d > 90) d = 180 - d;
    const x = d * DEG, x2 = x * x;
    // Taylor to x^19 on [0, pi/2]: error < 1e-15
    let t = x, s = x;
    for (let n = 1; n <= 9; n++) { t = -t * x2 / ((2 * n) * (2 * n + 1)); s += t; }
    return sign * s;
  }
  function cosD(deg) { return sinD(deg + 90); }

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

  // y is the polar axis. Longitude 0 points to +x (Neptune-ward, the outer
  // system); longitude 180 points to Saturn.
  function sph(lonDeg, latDeg, r) {
    const cl = cosD(latDeg);
    return v(r * cl * cosD(lonDeg), r * sinD(latDeg), r * cl * sinD(lonDeg));
  }

  // Does the segment a-b pass through a sphere at c with radius rad?
  function segHitsSphere(a, b, c, rad) {
    const d = sub(b, a), f = sub(a, c);
    const dd = dot(d, d);
    if (dd < 1e-12) return dot(f, f) < rad * rad;
    let t = -dot(f, d) / dd;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const p = add(f, mul(d, t));
    return dot(p, p) < rad * rad;
  }

  // ------------------------------------------------------------------- rng
  // Counter-based 32-bit hash (a SplitMix-style finaliser). Same inputs, same
  // output, in any engine. The C# port swaps in SplitMix64 over (seed, stream).
  function mix32(h) {
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function hashStr(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; }
  class Rng {
    constructor(seed, stream) { this.k = mix32((seed >>> 0) ^ mix32(hashStr(stream))); this.n = 0; }
    next() { this.n++; return mix32(this.k ^ mix32(this.n * 0x9e3779b1)) / 4294967296; }
    range(a, b) { return a + (b - a) * this.next(); }
    pick(arr) { return arr[Math.floor(this.next() * arr.length) % arr.length]; }
  }

  // ------------------------------------------------------------------ data
  // First-pass numbers, taken from docs/ORBIT_Systems_And_Narrative.md where it
  // has them. Everything tunable sits here so Gemini can retune it as JSON.
  const BAL = {
    start: { capital: 400, solMass: 60, veil: 96, att: 8 },
    income: { quiet: 100, bold: 170 },
    upkeep: { TapeHull: 6, OpticalLink: 10 },
    gate: { capacity: 40, ballastBonus: 10 },
    yard: { capital: 150, mass: 20 },
    survey: { capital: 120, mass: 30, frontierYield: 14 },
    escortGateMass: 15,
    veilDrift: 0.5,
    attDrift: 0.3, attQuiet: -0.8,
    att: { bold: 0.5, yardIgnition: 0.3, crossing: 0.6, ping: 1, opticalDeployed: 1, escape: 3 },
    veilHit: { yardSeen: -3, bold: -2 },
    salvagePerKill: 2,
  };

  const SHIPS = {
    TapeHull: { hp: 6, speed: 4, accel: 3, range: 22, dmg: 1, cd: 2.0, sensor: 30, sig: 0.6 },
    OpticalLink: { hp: 4, speed: 9, accel: 8, range: 20, dmg: 1, cd: 1.2, sensor: 34, sig: 1.0 },
  };
  const TICK = { hp: 2, speed: 10, fleeSpeed: 11, accel: 9, sensor: 30, biteRange: 5, biteDps: 0.5, observeNeed: 12 };

  const BATTLE = {
    hz: 20, capSeconds: 90, keyEvery: 5,
    moonR: 10, losR: 10.5, gm: 600,
    escapeR: 110, startR: 90,
    decks: { Sub: 16, Ecliptic: 24, High: 34 },
    lons: [0, 45, 90, 135, 180, 225, 270, 315],
    lats: [-60, -30, 0, 30, 60],
    buoy: v(260, 0, 0),          // Saturn buoy, out on the Neptune-ward side
    buoyEvery: 40,               // steps between buoy fixes (2 s)
    buoyNoise: 10,
    dock: v(0, -10.5, 0),        // dock under the south-polar ice
    vantage: v(0, -36, 0),       // where a Tick wants to hover to read the dock
    echoRadius: 22,
  };

  // ------------------------------------------------------------- campaign
  function newCampaign(seed) {
    return {
      seed: seed >>> 0,
      cycle: 1,
      phase: 'cycle1',
      capital: BAL.start.capital,
      solMass: BAL.start.solMass,
      frontierMass: 0,
      veil: BAL.start.veil,
      sightings: [],
      fleet: [
        { id: 'TH-1', cls: 'TapeHull', theatre: 'Sol' },
        { id: 'TH-2', cls: 'TapeHull', theatre: 'Sol' },
        { id: 'TH-3', cls: 'TapeHull', theatre: 'Sol' },
        { id: 'OL-1', cls: 'OpticalLink', theatre: 'Sol' },
      ],
      yard: false, frontier: { kit: 'none', mine: false, report: '' },
      gate: { capacity: BAL.gate.capacity, out: [], in: [] },
      funding: 'quiet',
      research: [],
      log: [],
      memory: [], // dated recollections; Cycle 2 shows one
      hidden: { att: BAL.start.att, loud: false },
      setup: null, pinged: [], battles: [], nextDecision: null,
    };
  }

  // Cycle 1 forecast the Sol tab can show before the player commits. It is a
  // published civilian schedule, so the player may see it.
  function forecast(state) {
    const r = new Rng(state.seed, 'forecast');
    const windowOpen = r.next() < 0.6;
    return {
      observatory: 'Lisbon amateur array (Marta Quintela)',
      windowOpen,
      note: windowOpen
        ? 'Her new camera is pointed at Saturn this cycle. A hot ignition would be on her plate.'
        : 'Lisbon is clouded over this cycle. Nothing civilian is watching the rings.',
    };
  }

  function gateLoad(c1) {
    let load = 0;
    if (c1.opening === 'survey') load += BAL.survey.mass;
    if (c1.escort) load += BAL.escortGateMass;
    return load;
  }

  // c1 = { opening: 'yard'|'survey', ignition: 'now'|'shadow', funding: 'quiet'|'bold', escort: bool }
  function validateCycle1(state, c1) {
    const errs = [];
    if (c1.opening !== 'yard' && c1.opening !== 'survey') errs.push('Choose a Saturn yard or a Frontier survey kit.');
    const load = gateLoad(c1);
    if (load > state.gate.capacity) errs.push(`The gate carries ${state.gate.capacity} M a cycle in both directions. This manifest needs ${load}.`);
    const cost = c1.opening === 'yard' ? BAL.yard : BAL.survey;
    if (cost && state.capital + BAL.income[c1.funding || 'quiet'] - upkeep(state) < cost.capital) errs.push('Not enough Shadow Capital.');
    if (cost && state.solMass < cost.mass) errs.push('Not enough mass at Saturn.');
    return errs;
  }

  function upkeep(state) {
    let u = 0;
    for (const s of state.fleet) if (!s.lost) u += BAL.upkeep[s.cls];
    return u;
  }

  function runCycle1(state, c1) {
    const errs = validateCycle1(state, c1);
    if (errs.length) throw new Error(errs.join(' '));
    const s = JSON.parse(JSON.stringify(state));
    const log = [];
    let attStart = s.hidden.att, loud = false;
    s.funding = c1.funding || 'quiet';

    // 1 Income
    const inc = BAL.income[s.funding];
    s.capital += inc; log.push(`Income: Earth markets +₵${inc}.`);
    if (s.funding === 'bold') {
      s.veil += BAL.veilHit.bold; s.hidden.att += BAL.att.bold; loud = true;
      log.push('Bold trading: a financial columnist asks who keeps buying ring futures. VEIL ' + BAL.veilHit.bold + '.');
    }
    // 2 Upkeep
    const up = upkeep(s); s.capital -= up; log.push(`Upkeep: −₵${up}.`);

    // 3 Shadow Market
    const fc = forecast(s);
    if (c1.opening === 'yard') {
      s.capital -= BAL.yard.capital; s.solMass -= BAL.yard.mass; s.yard = true;
      if (c1.ignition === 'shadow') {
        s.fleet.push({ id: 'TH-4', cls: 'TapeHull', theatre: 'Sol', readyCycle: 3 });
        log.push('Saturn yard lit cold in the shadow of Enceladus. TH-4 will not be ready until after this fight.');
      } else {
        s.fleet.push({ id: 'TH-4', cls: 'TapeHull', theatre: 'Sol', readyCycle: 2 });
        s.hidden.att += BAL.att.yardIgnition; loud = true;
        log.push('Saturn yard ignited at full heat. TH-4 rolls out in time for the next cycle.');
        if (fc.windowOpen) {
          s.veil += BAL.veilHit.yardSeen;
          s.sightings.push({ cycle: 1, who: fc.observatory, what: 'A warm point in the B ring, three frames running.', status: 'unexplained' });
          log.push(`SIGHTING: ${fc.observatory} photographed the ignition. VEIL ${BAL.veilHit.yardSeen}.`);
        }
      }
    } else {
      s.capital -= BAL.survey.capital; s.solMass -= BAL.survey.mass;
      s.frontier.kit = 'in transit';
      s.gate.out.push({ what: 'Survey kit', mass: BAL.survey.mass, arrives: 2 });
      s.hidden.att += BAL.att.crossing; loud = true;
      log.push('Survey kit committed to the gate. It arrives at the Frontier next cycle.');
    }
    if (c1.escort) {
      const ol = s.fleet.find((f) => f.id === 'OL-1');
      ol.theatre = 'Gate';
      s.gate.out.push({ what: 'OL-1 escort', mass: BAL.escortGateMass, arrives: 2 });
      log.push('OL-1 crosses as escort. It cannot also fight at Saturn.');
    }

    // 4 Deduction: the Saturn buoy hears something
    log.push('Saturn buoy: two faint echoes, inbound toward Enceladus. Type matches Tick.');
    // 6 Drift
    s.veil = Math.min(100, s.veil + BAL.veilDrift);
    s.hidden.att += BAL.attDrift + (loud ? 0 : BAL.attQuiet);
    s.hidden.att = Math.max(0, s.hidden.att);

    s.cycle1 = { ...c1, gateLoad: gateLoad(c1), forecast: fc };
    s.log.push({ cycle: 1, lines: log });
    s.cycle = 2; s.phase = 'deduction';
    void attStart;
    return startCycle2(s);
  }

  function startCycle2(s) {
    const log = [];
    const inc = BAL.income[s.funding];
    s.capital += inc; log.push(`Income: Earth markets +₵${inc}.`);
    if (s.frontier.kit === 'in transit') {
      s.frontier.kit = 'deployed'; s.frontier.mine = true;
      s.frontierMass += BAL.survey.frontierYield;
      s.gate.out = s.gate.out.filter((g) => g.what !== 'Survey kit');
      s.frontier.report = 'Survey kit landed beside the Reliquary. A metal-rich shoal answers the drills: first Frontier mass banked. The violet light in the wreck pulsed twice while we worked.';
      log.push(`Frontier: survey kit landed, mine staked, +${BAL.survey.frontierYield} M (Frontier stock).`);
      addResearch(s, { branch: 'Expansion', name: 'Ballast Survey', effect: `Gate capacity +${BAL.gate.ballastBonus} M from next cycle.`, evidence: 'First crossing completed and local extraction started.' });
    }
    const esc = s.gate.out.find((g) => g.what === 'OL-1 escort');
    if (esc) {
      s.gate.out = s.gate.out.filter((g) => g !== esc);
      s.fleet.find((f) => f.id === 'OL-1').theatre = 'Frontier';
      log.push('OL-1 reached the Frontier. Saturn fights without it.');
    }
    const up = upkeep(s); s.capital -= up; log.push(`Upkeep: −₵${up}.`);
    s.memory.push({ dated: 2240, place: 'Jupiter', text: 'Recollection, dated 2240: an optical relay went dark behind a moon, and the voices of Earth fell into unison. Not a sensor report.' });
    s.log.push({ cycle: 2, lines: log });
    s.setup = makeSetup(s);
    return s;
  }

  function addResearch(s, r) { if (!s.research.find((x) => x.name === r.name)) s.research.push({ cycle: s.cycle, ...r }); }

  // ----------------------------------------------------------- deduction
  function makeSetup(s) {
    const r = new Rng(s.seed, 'setup-c2');
    const lonC = r.range(-60, 60), latC = r.range(-35, 35);
    const center = sph(lonC, latC, BATTLE.startR);
    const tight = s.research.some((x) => x.name === 'Tick Gait Model') ? 0.7 : 1;
    const ticks = [];
    for (let i = 0; i < 2; i++) {
      const off = mul(norm(v(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1))), r.range(4, 14));
      const pos = add(center, off);
      // per-route tie-break noise, fixed before the battle so the same seed
      // always gives the same hive behaviour against the same formation
      const noise = [r.next(), r.next(), r.next(), r.next()];
      ticks.push({ id: i === 0 ? 'A' : 'B', pos: pos.map(r3), noise });
    }
    const echoCenter = add(center, mul(norm(v(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1))), r.range(0, 8)));
    return {
      ticks,                                   // hidden truth: never sent to the page
      echo: { center: echoCenter.map(r3), radius: r3(BATTLE.echoRadius * tight), count: 2 },
    };
  }

  // Public deduction picture for the page.
  function deductionView(s) {
    const e = s.setup.echo;
    return {
      echoes: [{ center: e.center, radius: e.radius, label: 'Two Ticks, one cloud' }],
      contacts: s.pinged.map((id) => ({ id, pos: s.setup.ticks.find((t) => t.id === id).pos })),
      note: 'The buoy can tell you two Ticks are inside the cloud. It cannot tell you exactly where, or which way they will swing.',
    };
  }

  function ping(s) {
    const n = JSON.parse(JSON.stringify(s));
    const left = n.setup.ticks.filter((t) => !n.pinged.includes(t.id));
    if (!left.length) return n;
    n.pinged.push(left[0].id);
    n.hidden.att += BAL.att.ping;
    n.log.push({ cycle: 2, lines: [`Active ping: Tick ${left[0].id} resolved to a single point. The sky heard a noise.`] });
    return n;
  }

  // -------------------------------------------------------------- staging
  function stationPos(st) { return sph(st.lon, st.lat, BATTLE.decks[st.deck]); }

  function availableShips(s) {
    return s.fleet.filter((f) => !f.lost && f.theatre === 'Sol' && (f.readyCycle || 0) <= s.cycle);
  }

  function defaultOrders(s) {
    const ships = availableShips(s);
    const base = {
      'TH-1': { lon: 0, lat: 0, deck: 'Ecliptic', order: 'hold' },
      'TH-2': { lon: 45, lat: -30, deck: 'Sub', order: 'hold' },
      'TH-3': { lon: 315, lat: -30, deck: 'Sub', order: 'hold' },
      'TH-4': { lon: 0, lat: -60, deck: 'Sub', order: 'hold' },
      'OL-1': { lon: 0, lat: 30, deck: 'High', order: 'intercept' },
    };
    const o = { relay: 'TH-1', ships: {} };
    for (const sh of ships) o.ships[sh.id] = { ...base[sh.id] };
    return o;
  }

  // Waypoints for an order, in world space.
  function routeFor(st, order) {
    const r = BATTLE.decks[st.deck];
    const start = stationPos(st);
    if (order === 'flankN' || order === 'flankS') {
      const pole = order === 'flankN' ? 80 : -80;
      return [start, sph(st.lon, pole, r), sph(st.lon + 180, st.lat, r)];
    }
    return [start];
  }

  function linkClear(a, b) { return !segHitsSphere(a, b, v(0, 0, 0), BATTLE.losR); }

  // What the staging screen draws: stations, routes and which links hold at t=0.
  function stagingView(s, orders) {
    const out = [];
    const relay = orders.ships[orders.relay] ? stationPos(orders.ships[orders.relay]) : null;
    for (const [id, st] of Object.entries(orders.ships)) {
      const cls = id.startsWith('OL') ? 'OpticalLink' : 'TapeHull';
      const p = stationPos(st);
      out.push({
        id, cls, pos: p, route: routeFor(st, st.order), order: st.order,
        link: cls === 'OpticalLink' ? (relay ? linkClear(p, relay) : false) : null,
      });
    }
    return out;
  }

  function validateOrders(s, orders) {
    const errs = [];
    const ships = availableShips(s).map((x) => x.id);
    if (!ships.includes(orders.relay) || !orders.relay.startsWith('TH')) errs.push('Pick a TapeHull as the optical relay.');
    const seen = new Set();
    for (const id of ships) {
      const st = orders.ships[id];
      if (!st) { errs.push(`${id} has no station.`); continue; }
      if (!BATTLE.decks[st.deck] || !BATTLE.lons.includes(st.lon) || !BATTLE.lats.includes(st.lat)) errs.push(`${id} is off the staging lattice.`);
      const key = `${st.lon}/${st.lat}/${st.deck}`;
      if (seen.has(key)) errs.push(`Two ships share station ${key}.`); seen.add(key);
      const okOrders = id.startsWith('OL') ? ['hold', 'flankN', 'flankS', 'intercept'] : ['hold', 'flankN', 'flankS'];
      if (!okOrders.includes(st.order)) errs.push(`${id} cannot take order ${st.order}.`);
    }
    for (const id of Object.keys(orders.ships)) if (!ships.includes(id)) errs.push(`${id} is not available at Saturn.`);
    return errs;
  }

  // --------------------------------------------------------------- battle
  // Pure: (seed, setup, orders, research) -> result. Locked orders, no input
  // during the run. 20 Hz, 90 s cap.
  function runBattle(s, orders) {
    const errs = validateOrders(s, orders);
    if (errs.length) throw new Error(errs.join(' '));
    const rng = new Rng(s.seed, 'battle-c2');
    const dt = 1 / BATTLE.hz, steps = BATTLE.hz * BATTLE.capSeconds;
    const mirrors = s.research.some((x) => x.name === 'Relay Mirrors');
    const events = [];
    const ev = (t, text, kind) => events.push({ t: r3(t), text, kind: kind || 'info' });

    const ships = availableShips(s).map((f) => {
      const st = orders.ships[f.id], C = SHIPS[f.cls];
      const route = routeFor(st, st.order);
      return {
        id: f.id, cls: f.cls, C, hp: C.hp, pos: route[0], vel: v(0, 0, 0),
        route, wp: 1, order: st.order, home: route[route.length - 1],
        cd: 0, linked: true, lastThrust: v(0, 0, 0), linkLostAt: -1, dead: false,
      };
    });
    const relayShip = ships.find((x) => x.id === orders.relay);
    const ticks = s.setup.ticks.map((t) => ({
      id: t.id, pos: t.pos.slice(), vel: v(0, 0, 0), hp: TICK.hp, state: 'approach',
      route: null, observed: 0, dead: false, escaped: false,
      lastSeen: s.pinged.includes(t.id) ? 0 : -1, lastSeenPos: s.pinged.includes(t.id) ? t.pos.slice() : null,
      buoyFix: null, buoyAt: -1, noise: t.noise,
    }));
    const kills = [], losses = [], escapes = [];
    let linkBreaks = 0, husks = 0, firstContactAt = -1;
    const keyframes = [];

    // Both sides flank: each Tick picks the approach with the least exposure to
    // the hulls it can read at the start, plus fixed per-seed noise.
    for (const t of ticks) {
      const lon = Math.atan2(t.pos[2], t.pos[0]) / DEG; // atan2 only picks a candidate; result is rounded
      const L = Math.round(lon);
      const cands = [sph(L + 70, 0, 40), sph(L - 70, 0, 40), sph(L, 65, 40), sph(L, -65, 40)];
      let best = 0, bestScore = Infinity;
      cands.forEach((w, i) => {
        let exp = 0;
        for (const sh of ships) {
          const d = Math.min(dist(sh.pos, w), dist(sh.pos, BATTLE.vantage));
          exp += sh.C.sig * Math.max(0, 1 - d / 45);
        }
        const score = exp + 0.3 * t.noise[i];
        if (score < bestScore) { bestScore = score; best = i; }
      });
      t.route = [cands[best], BATTLE.vantage];
      t.routeName = ['east swing', 'west swing', 'north pole', 'south pole'][best];
    }

    const gravity = (p) => { const r = len(p); const rr = Math.max(r, BATTLE.moonR); return mul(p, -BATTLE.gm / (rr * rr * rr)); };
    const steer = (body, target, maxSpeed, accel, arriveK) => {
      const to = sub(target, body.pos);
      const d = len(to);
      const desired = mul(norm(to), Math.min(maxSpeed, d * (arriveK || 0.8)));
      // cancel gravity so station-keeping holds
      const a = sub(mul(sub(desired, body.vel), 2), gravity(body.pos));
      return clampLen(a, accel);
    };
    const keepOut = (body) => {
      const r = len(body.pos);
      if (r < BATTLE.moonR + 1) { const n = norm(body.pos); body.pos = mul(n, BATTLE.moonR + 1); const vn = dot(body.vel, n); if (vn < 0) body.vel = sub(body.vel, mul(n, vn)); }
    };
    const sees = (a, b, range) => dist(a, b) <= range && linkClear(a, b);

    let step = 0;
    for (; step <= steps; step++) {
      const t = step * dt;
      const liveTicks = ticks.filter((k) => !k.dead && !k.escaped);
      const liveShips = ships.filter((x) => !x.dead);

      // 1 Sense
      for (const k of liveTicks) {
        let contact = false;
        for (const sh of liveShips) if (sees(sh.pos, k.pos, sh.C.sensor)) { contact = true; break; }
        if (contact) {
          if (k.lastSeen < 0 && firstContactAt < 0) { firstContactAt = t; ev(t, `Contact: Tick ${k.id} on the ${k.routeName}.`, 'contact'); }
          k.lastSeen = t; k.lastSeenPos = k.pos.slice(); k.contact = true;
        } else k.contact = false;
        if (step % BATTLE.buoyEvery === 0 && linkClear(BATTLE.buoy, k.pos)) {
          const n = mul(norm(v(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1))), rng.range(0, BATTLE.buoyNoise));
          k.buoyFix = add(k.pos, n); k.buoyAt = t;
        }
      }
      // 2 Link
      for (const sh of liveShips) {
        if (sh.cls !== 'OpticalLink') continue;
        const ok = relayShip && !relayShip.dead && linkClear(sh.pos, relayShip.pos);
        if (sh.linked && !ok) { linkBreaks++; sh.linkLostAt = t; ev(t, `${sh.id}: optical link to ${orders.relay} broken${relayShip && relayShip.dead ? ' (relay lost)' : ' behind Enceladus'}. Holding last heading.`, 'link'); }
        if (!sh.linked && ok) ev(t, `${sh.id}: optical link restored.`, 'link');
        sh.linked = ok;
      }
      // Hive observation
      for (const k of liveTicks) {
        let watching = dist(k.pos, BATTLE.dock) <= TICK.sensor && linkClear(k.pos, BATTLE.dock) ? 1 : 0;
        for (const sh of liveShips) if (sees(k.pos, sh.pos, TICK.sensor * sh.C.sig)) { watching = 1; break; }
        if (watching && k.state !== 'flee') {
          k.observed += dt;
          if (k.observed >= TICK.observeNeed) { k.state = 'flee'; ev(t, `Tick ${k.id} has seen enough. It is running for the edge.`, 'warn'); }
        }
      }
      // keyframe (before moving): public picture only
      if (step % BATTLE.keyEvery === 0) keyframes.push(snapshot(t, ships, ticks));
      if (step === steps) break;
      if (!liveTicks.length) break;

      // 3 Decide + 4 Move
      for (const sh of liveShips) {
        let acc;
        if (sh.cls === 'OpticalLink' && !sh.linked) {
          const grace = mirrors && t - sh.linkLostAt <= 5;
          acc = grace ? sh.lastThrust : v(0, 0, 0); // drift on last heading
        } else {
          let target;
          if (sh.wp < sh.route.length) {
            target = sh.route[sh.wp];
            if (dist(sh.pos, target) < 3) sh.wp++;
          } else if (sh.order === 'intercept' || ((sh.order === 'flankN' || sh.order === 'flankS') && sh.cls === 'OpticalLink')) {
            // OpticalLink improvises: chase what it or the buoy (through the link) can see
            let best = null, bd = Infinity;
            for (const k of liveTicks) {
              const p = k.contact ? k.pos : (k.buoyFix && t - k.buoyAt < 4 ? k.buoyFix : null);
              if (!p) continue;
              const d = dist(sh.pos, p); if (d < bd) { bd = d; best = p; }
            }
            target = best ? add(best, mul(norm(sub(sh.pos, best)), sh.C.range * 0.6)) : sh.home;
          } else target = sh.home;
          acc = steer(sh, target, sh.C.speed, sh.C.accel);
          sh.lastThrust = acc;
        }
        sh.vel = clampLen(add(sh.vel, mul(add(acc, gravity(sh.pos)), dt)), sh.C.speed * 1.4);
        sh.pos = add(sh.pos, mul(sh.vel, dt));
        keepOut(sh);
      }
      for (const k of liveTicks) {
        let acc;
        if (k.state === 'flee') {
          const out = mul(norm(k.pos), BATTLE.escapeR + 20);
          acc = steer(k, out, TICK.fleeSpeed, TICK.accel, 5);
        } else {
          if (k.route.length > 1 && dist(k.pos, k.route[0]) < 4) k.route.shift();
          acc = steer(k, k.route[0], TICK.speed, TICK.accel);
        }
        k.vel = clampLen(add(k.vel, mul(add(acc, gravity(k.pos)), dt)), TICK.fleeSpeed * 1.2);
        k.pos = add(k.pos, mul(k.vel, dt));
        keepOut(k);
        if (len(k.pos) > BATTLE.escapeR) { k.escaped = true; escapes.push({ id: k.id, t: r3(t) }); ev(t, `Tick ${k.id} crossed the edge. Contact lost.`, 'escape'); }
      }
      // 5 Fire (each hull only on what it sees itself; TapeHulls share nothing)
      for (const sh of liveShips) {
        if (sh.cd > 0) { sh.cd -= dt; continue; }
        let tgt = null, bd = Infinity;
        for (const k of ticks) {
          if (k.dead || k.escaped) continue;
          const d = dist(sh.pos, k.pos);
          if (d <= sh.C.range && linkClear(sh.pos, k.pos) && d < bd) { bd = d; tgt = k; }
        }
        if (!tgt) continue;
        sh.cd = sh.C.cd;
        const p = 0.75 - 0.4 * (bd / sh.C.range);
        if (rng.next() < p) {
          tgt.hp -= sh.C.dmg;
          if (tgt.hp <= 0) { tgt.dead = true; husks++; kills.push({ id: tgt.id, by: sh.id, t: r3(t) }); ev(t, `Tick ${tgt.id} destroyed by ${sh.id}. Husk recovered.`, 'kill'); }
        }
      }
      // Tick bite
      for (const k of liveTicks) {
        if (k.dead || k.escaped) continue;
        for (const sh of liveShips) {
          if (sh.dead) continue;
          if (dist(k.pos, sh.pos) <= TICK.biteRange) {
            sh.hp -= TICK.biteDps * dt;
            if (sh.hp <= 0) { sh.dead = true; losses.push({ id: sh.id, t: r3(t) }); ev(t, `${sh.id} lost.`, 'loss'); }
          }
        }
      }
    }
    const endT = Math.min(step, steps) * dt;
    for (const k of ticks) if (!k.dead && !k.escaped) { k.escaped = true; escapes.push({ id: k.id, t: r3(endT), cap: true }); ev(endT, `Battle cap reached. Tick ${k.id} slipped away.`, 'escape'); }

    // One research unlock, chosen by the evidence gathered
    let research;
    if (husks > 0) research = { branch: 'Xenobiology', name: 'Tick Gait Model', effect: 'Future Tick echo clouds are 30% tighter.', evidence: 'A recovered husk shows how a Tick turns.' };
    else if (linkBreaks > 0) research = { branch: 'Concealment', name: 'Relay Mirrors', effect: 'OpticalLinks keep their last order for 5 s after the beam breaks.', evidence: 'A logged break behind Enceladus.' };
    else research = { branch: 'Xenobiology', name: 'Echo Calibration', effect: 'Buoy fixes on Ticks are steadier.', evidence: 'Buoy tracks compared with what the fleet saw.' };

    const damaged = ships.filter((x) => !x.dead && x.hp < x.C.hp).map((x) => ({ id: x.id, hp: r3(x.hp), max: x.C.hp }));
    const pub = {
      seconds: r3(endT), steps: Math.min(step, steps),
      kills, escapes, losses, damaged,
      zeroTrace: escapes.length === 0,
      salvage: kills.length * BAL.salvagePerKill,
      linkBreaks, research, events,
      tickRoutes: ticks.map((k) => ({ id: k.id, route: k.routeName })),
      keyframes,
    };
    const hidden = { att: (ships.some((x) => x.cls === 'OpticalLink') ? BAL.att.opticalDeployed : 0) + escapes.length * BAL.att.escape };
    pub.hash = hashStr(JSON.stringify([pub.kills, pub.escapes, pub.losses, pub.damaged, pub.linkBreaks, pub.keyframes]));
    return { public: pub, hidden };
  }

  // The replay record: true positions of Ticks only while the fleet holds a
  // contact. Otherwise only an echo (buoy fix or last-seen) with a radius.
  function snapshot(t, ships, ticks) {
    return {
      t: r3(t),
      ships: ships.map((x) => ({ id: x.id, p: x.pos.map(r3), hp: r3(Math.max(0, x.hp)), dead: x.dead, link: x.cls === 'OpticalLink' ? x.linked : null })),
      ticks: ticks.map((k) => {
        if (k.dead) return { id: k.id, dead: true };
        if (k.escaped) return { id: k.id, gone: true };
        if (k.contact) return { id: k.id, p: k.pos.map(r3), fleeing: k.state === 'flee' };
        if (k.buoyFix && t - k.buoyAt < 4) return { id: k.id, echo: k.buoyFix.map(r3), r: BATTLE.buoyNoise + 2 };
        if (k.lastSeenPos) return { id: k.id, echo: k.lastSeenPos.map(r3), r: r3(8 + 10 * (t - k.lastSeen)) };
        return { id: k.id, unknown: true };
      }),
    };
  }

  function applyBattle(s, res, orders) {
    const n = JSON.parse(JSON.stringify(s));
    const p = res.public;
    n.solMass += p.salvage;
    for (const l of p.losses) n.fleet.find((f) => f.id === l.id).lost = true;
    n.hidden.att += res.hidden.att + BAL.attDrift;
    addResearch(n, p.research);
    n.veil = Math.min(100, n.veil + BAL.veilDrift);
    n.battles.push({ hash: p.hash, kills: p.kills.length, escapes: p.escapes.length, losses: p.losses.length, orders });
    const ex = [];
    ex.push(`Battle at Enceladus: ${p.kills.length} destroyed, ${p.escapes.length} lost at the edge, ${p.losses.length} hulls lost. Salvage +${p.salvage} M.`);
    ex.push(p.zeroTrace ? 'Zero trace. That proves the signal stopped here. It does not prove nobody heard.' : 'Something left with what it saw. Whether anything received it is not something a buoy can measure.');
    n.log.push({ cycle: 2, lines: ex });
    n.phase = 'debrief';
    const cap = n.gate.capacity + (n.research.some((x) => x.name === 'Ballast Survey') ? BAL.gate.ballastBonus : 0);
    n.nextDecision = {
      gateCapacity: cap,
      options: [
        { id: 'reinforce', label: 'Reinforce Saturn', detail: `Bring ${n.frontierMass > 0 ? 'Frontier ore home to arm a TapeHull' : 'nothing home; build a TapeHull from Sol stock'} (₵80, M20).` },
        { id: 'expedition', label: 'Expedition to the Reliquary', detail: `Send a second kit and an escort through the gate (${BAL.survey.mass + BAL.escortGateMass} of ${cap} M).` },
      ],
    };
    return n;
  }

  // Everything the page may show. No Cosmic Attention, no pressure values.
  function publicView(s) {
    return {
      seed: s.seed, cycle: s.cycle, phase: s.phase,
      capital: s.capital, solMass: s.solMass, frontierMass: s.frontierMass,
      veil: Math.round(s.veil * 10) / 10,
      sightings: s.sightings,
      fleet: s.fleet.map((f) => ({ id: f.id, cls: f.cls, theatre: f.theatre, lost: !!f.lost, ready: (f.readyCycle || 0) <= s.cycle })),
      yard: s.yard, frontier: s.frontier, gate: s.gate, funding: s.funding,
      research: s.research, log: s.log, memory: s.memory,
      pinged: s.pinged, battles: s.battles.map((b) => ({ kills: b.kills, escapes: b.escapes, losses: b.losses, hash: b.hash })),
      nextDecision: s.nextDecision,
    };
  }

  const Orbit = {
    BAL, SHIPS, TICK, BATTLE, Rng, sinD, cosD, sph, segHitsSphere, hashStr,
    newCampaign, forecast, validateCycle1, runCycle1, gateLoad, upkeep,
    deductionView, ping, availableShips, defaultOrders, stagingView, validateOrders, routeFor, stationPos,
    runBattle, applyBattle, publicView,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Orbit; else root.Orbit = Orbit;
})(typeof self !== 'undefined' ? self : this);
