/*
 * ORBIT · real-time-with-pause mechanics prototype · deterministic simulation core
 *
 * One continuous clock at 20 Hz of game time. Economy, construction, gate
 * crossings, the hive's approach and the fight all advance on that clock. The
 * page can pause it or run it at 1x, 2x or 4x; pausing never changes results.
 *
 * Player input is a log of timestamped commands: { t: tick, type, ... }. A run
 * is fully described by (seed, command log), so a save, a replay and a rewind
 * are all "re-run the log". The same shape maps to the C# CommandQueue.
 *
 * Determinism: only + - * / and Math.sqrt (IEEE-exact) touch simulation
 * numbers; trigonometry uses the polynomial below; randomness is a
 * counter-based hash keyed by (seed, stream, counter).
 *
 * Hidden state: Cosmic Attention lives only in world.hidden. The page reads
 * publicView() and nothing else; a test checks it never carries ATT.
 */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ maths
  const PI = 3.141592653589793, DEG = PI / 180;
  function sinD(deg) {
    let d = deg % 360; if (d < 0) d += 360;
    let sign = 1;
    if (d > 180) { d -= 180; sign = -1; }
    if (d > 90) d = 180 - d;
    const x = d * DEG, x2 = x * x;
    let t = x, s = x;
    for (let n = 1; n <= 9; n++) { t = -t * x2 / ((2 * n) * (2 * n + 1)); s += t; }
    return sign * s;
  }
  const cosD = (deg) => sinD(deg + 90);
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
  // y is the polar axis. Longitude 0 = +x, Neptune-ward (the outer system).
  function sph(lon, lat, r) { const cl = cosD(lat); return v(r * cl * cosD(lon), r * sinD(lat), r * cl * sinD(lon)); }
  function segHitsSphere(a, b, c, rad) {
    const d = sub(b, a), f = sub(a, c), dd = dot(d, d);
    if (dd < 1e-12) return dot(f, f) < rad * rad;
    let t = -dot(f, d) / dd; if (t < 0) t = 0; else if (t > 1) t = 1;
    const p = add(f, mul(d, t)); return dot(p, p) < rad * rad;
  }
  // Longitude of a point, snapped to whole degrees, without atan2.
  function lonOf(p) {
    const h = Math.sqrt(p[0] * p[0] + p[2] * p[2]) || 1;
    let best = 0, bd = Infinity;
    for (let L = 0; L < 360; L++) { const dx = cosD(L) - p[0] / h, dz = sinD(L) - p[2] / h, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = L; } }
    return best;
  }

  // ------------------------------------------------------------------- rng
  function mix32(h) { h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); return (h ^ (h >>> 16)) >>> 0; }
  function hashStr(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; }
  class Rng {
    constructor(seed, stream) { this.k = mix32((seed >>> 0) ^ mix32(hashStr(stream))); this.n = 0; }
    next() { this.n++; return mix32(this.k ^ mix32(this.n * 0x9e3779b1)) / 4294967296; }
    range(a, b) { return a + (b - a) * this.next(); }
  }

  // ------------------------------------------------------------------ data
  const HZ = 20;
  const sec = (s) => Math.round(s * HZ);
  const BAL = {
    monthSeconds: 15,                        // one month of game time; 1 s = 2 days
    start: { capital: 400, solMass: 60, veil: 96, att: 8 },
    income: { quiet: 100, bold: 170 },       // per month
    upkeep: { TapeHull: 6, OpticalLink: 10 }, // per month
    gateCapacity: 40, ballastBonus: 10,      // M per month, both directions
    crossingSeconds: 30,
    yard: { capital: 150, mass: 20, buildSeconds: 20, hullSeconds: 25, coldFactor: 3 },
    survey: { capital: 120, mass: 30, minePerMonth: 7 },
    escortMass: 15,
    veilPerMonth: 0.5,
    att: { bold: 0.5, hotWork: 0.3, crossing: 0.6, ping: 1, opticalInFight: 1, escape: 3, perMonth: 0.3, quietMonth: -0.8 },
    veilHit: { sighting: -3, bold: -2 },
    salvagePerKill: 2,
  };
  const SHIPS = {
    TapeHull: { hp: 6, speed: 4, accel: 3, range: 22, dmg: 1, cd: 2.0, sensor: 30, sig: 0.6 },
    OpticalLink: { hp: 4, speed: 9, accel: 8, range: 20, dmg: 1, cd: 1.2, sensor: 34, sig: 1.0 },
  };
  const TICK = { hp: 2, cruise: 3.5, speed: 10, fleeSpeed: 11, accel: 9, sensor: 30, biteRange: 5, biteDps: 0.5, observeNeed: 12 };
  const W = {
    moonR: 10, losR: 10.5, gm: 600,
    startR: 420, routeR: 130, drumR: 110, escapeR: 150, alertR: 170,
    decks: { Sub: 16, Ecliptic: 24, High: 34 },
    lons: [0, 45, 90, 135, 180, 225, 270, 315],
    lats: [-60, -30, 0, 30, 60],
    buoy: v(600, 0, 0), buoyEvery: sec(2),
    dock: v(0, -10.5, 0), vantage: v(0, -36, 0), pingReach: 30,
    keyEvery: 5,
  };

  // ------------------------------------------------------------- the world
  function makeShip(id, cls, st, pos) {
    return { id, cls, theatre: 'Sol', hp: SHIPS[cls].hp, pos: pos || sph(st.lon, st.lat, W.decks[st.deck]), vel: v(0, 0, 0), order: 'hold', station: { ...st }, path: [], dead: false, linked: true, linkLostAt: -1, lastThrust: v(0, 0, 0), cd: 0 };
  }
  function newWorld(seed) {
    seed >>>= 0;
    const r = new Rng(seed, 'world');
    const winStart = sec(r.range(4, 60)), winLen = sec(r.range(15, 30));
    const center = sph(r.range(-60, 60), r.range(-35, 35), W.startR);
    const ticks = ['A', 'B'].map((id) => {
      const off = mul(norm(v(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1))), r.range(6, 20));
      return { id, pos: add(center, off), vel: v(0, 0, 0), hp: TICK.hp, state: 'inbound', route: null, routeName: '', observed: 0,
        contact: false, everSeen: false, saw: [], lastSeen: -1, lastSeenPos: null, fix: null, fixR: 0, fixAt: -1, noise: [r.next(), r.next(), r.next(), r.next()] };
    });
    return {
      seed, tick: 0,
      capital: BAL.start.capital, solMass: BAL.start.solMass, frontierMass: 0, veil: BAL.start.veil,
      funding: 'quiet', sightings: [], research: [], alerts: [], log: [],
      observer: { name: 'Lisbon amateur array (Marta Quintela)', from: winStart, to: winStart + winLen, seen: false },
      yard: { state: 'none', mode: 'hot', progress: 0, hull: 0 },
      gate: { usedThisMonth: 0, transits: [] },
      frontier: { kit: 'none', report: '' },
      relay: 'TH-1', drumsCut: false, alerted: false, firstEcho: false, pings: 0,
      buoy: { id: 'S-1', deafUntil: -1 },
      emissions: [],            // the player's own signal trail
      linkRecords: [],          // dated optical link breaks
      memories: [{ id: 'MEM-2240', year: 2240, text: 'At Jupiter, two Ticks came in over the north pole while the fleet guarded the equator.', overlay: 'north-pole pass', assumptions: ['no yard at Enceladus'], status: 'valid' }],
      ships: [
        makeShip('TH-1', 'TapeHull', { lon: 0, lat: 0, deck: 'Ecliptic' }),
        makeShip('TH-2', 'TapeHull', { lon: 45, lat: -30, deck: 'Sub' }),
        makeShip('TH-3', 'TapeHull', { lon: 315, lat: -30, deck: 'Sub' }),
        Object.assign(makeShip('OL-1', 'OpticalLink', { lon: 0, lat: 30, deck: 'High' }), { order: 'intercept' }),
      ],
      ticks, kills: [], escapes: [], losses: [], linkBreaks: 0, outcome: null,
      loudThisMonth: false, keyframes: [],
      hidden: { att: BAL.start.att },
      rngN: 0,
    };
  }

  const tSec = (w) => w.tick / HZ;
  const monthTicks = sec(BAL.monthSeconds);
  function alert(w, text, kind, pause) { w.alerts.push({ t: r3(tSec(w)), text, kind: kind || 'info', pause: !!pause }); }
  function brng(w) { w.rngN++; return mix32(mix32(w.seed ^ 0x5bd1e995) ^ mix32(w.rngN * 0x9e3779b1)) / 4294967296; }
  function upkeep(w) { let u = 0; for (const s of w.ships) if (!s.dead) u += BAL.upkeep[s.cls]; return u; }
  function gateCap(w) { return BAL.gateCapacity + (w.research.some((x) => x.name === 'Ballast Survey') ? BAL.ballastBonus : 0); }
  function emit(w, kind, what) { w.emissions.push({ t: r3(tSec(w)), kind, what }); }
  function retireMemories(w, by, broken) {
    for (const m of w.memories) if (m.status === 'valid' && m.assumptions.includes(broken)) { m.status = 'retired'; m.retiredAt = r3(tSec(w)); m.retiredBy = by; alert(w, `Memory ${m.year} retired: assumption broken (${broken}).`, 'info'); }
  }
  function addResearch(w, r) { if (!w.research.find((x) => x.name === r.name)) { w.research.push({ t: r3(tSec(w)), ...r }); alert(w, `Research: ${r.branch} · ${r.name}. ${r.effect}`, 'research'); } }
  const stationPos = (st) => sph(st.lon, st.lat, W.decks[st.deck]);
  const linkClear = (a, b) => !segHitsSphere(a, b, v(0, 0, 0), W.losR);
  const liveShips = (w) => w.ships.filter((s) => !s.dead && s.theatre === 'Sol');
  const shipById = (w, id) => w.ships.find((s) => s.id === id);
  const liveTicks = (w) => w.ticks.filter((k) => k.state !== 'dead' && k.state !== 'escaped');

  // ------------------------------------------------------------- commands
  // check() returns an error string, or '' when the command would be accepted.
  // The page uses it to grey out buttons; step() applies the same rules.
  function check(w, c) {
    switch (c.type) {
      case 'funding': return ['quiet', 'bold'].includes(c.mode) ? '' : 'Unknown stance.';
      case 'buildYard':
        if (w.yard.state !== 'none') return 'The yard is already under way.';
        if (w.capital < BAL.yard.capital) return `Needs ₵${BAL.yard.capital}.`;
        if (w.solMass < BAL.yard.mass) return `Needs ${BAL.yard.mass} M at Saturn.`;
        return '';
      case 'yardMode': return w.yard.state === 'building' || w.yard.state === 'hull' ? '' : 'No work under way.';
      case 'shipKit':
        if (w.frontier.kit !== 'none') return 'A kit has already gone.';
        if (w.capital < BAL.survey.capital) return `Needs ₵${BAL.survey.capital}.`;
        if (w.solMass < BAL.survey.mass) return `Needs ${BAL.survey.mass} M at Saturn.`;
        if (w.gate.usedThisMonth + BAL.survey.mass > gateCap(w)) return `The gate has ${gateCap(w) - w.gate.usedThisMonth} M left this month.`;
        return '';
      case 'escort': {
        const ol = shipById(w, 'OL-1');
        if (!ol || ol.dead || ol.theatre !== 'Sol') return 'OL-1 is not at Saturn.';
        if (w.drumsCut) return 'Too late: the fight has started.';
        if (w.gate.usedThisMonth + BAL.escortMass > gateCap(w)) return `The gate has ${gateCap(w) - w.gate.usedThisMonth} M left this month.`;
        return '';
      }
      case 'ping': {
        if (w.tick < w.buoy.deafUntil) return `Buoy ${w.buoy.id} is deaf for ${Math.ceil((w.buoy.deafUntil - w.tick) / HZ * 2)} more days.`;
        const p = c.target;
        if (!p || p.length !== 3) return 'Pick a point to ping.';
        if (!linkClear(W.buoy, p)) return 'No buoy has line of sight to that point.';
        return '';
      }
      case 'relay': {
        const s = shipById(w, c.ship);
        if (!s || s.cls !== 'TapeHull' || s.dead || s.theatre !== 'Sol') return 'Pick a TapeHull at Saturn.';
        return w.drumsCut ? 'Drums are cut. The relay is fixed for this fight.' : '';
      }
      case 'order': {
        const s = shipById(w, c.ship);
        if (!s || s.dead || s.theatre !== 'Sol') return 'That ship is not at Saturn.';
        if (s.cls === 'TapeHull' && w.drumsCut) return `${s.id}'s drum is cut. It flies its last programme.`;
        if (s.cls === 'OpticalLink' && !s.linked) return `${s.id} has no beam. It cannot hear you.`;
        if (!['move', 'hold', 'flankN', 'flankS', 'intercept'].includes(c.order)) return 'Unknown order.';
        if (c.order === 'intercept' && s.cls !== 'OpticalLink') return 'TapeHulls cannot improvise.';
        if (c.order === 'move') {
          const st = c.station;
          if (!st || !W.decks[st.deck] || !W.lons.includes(st.lon) || !W.lats.includes(st.lat)) return 'Off the staging lattice.';
          if (w.ships.some((o) => o !== s && !o.dead && o.theatre === 'Sol' && o.station.lon === st.lon && o.station.lat === st.lat && o.station.deck === st.deck)) return 'Another ship holds that station.';
        }
        return '';
      }
      default: return 'Unknown command.';
    }
  }

  function apply(w, c) {
    const err = check(w, c);
    if (err) { alert(w, err, 'refused'); return; }
    switch (c.type) {
      case 'funding':
        w.funding = c.mode;
        alert(w, c.mode === 'bold' ? 'Ring Platinum Rush under way. Columnists will start asking who is buying.' : 'Back to quiet skimming.', 'info');
        break;
      case 'buildYard':
        w.capital -= BAL.yard.capital; w.solMass -= BAL.yard.mass;
        w.yard = { state: 'building', mode: c.mode === 'cold' ? 'cold' : 'hot', progress: 0, hull: 0 };
        if (w.yard.mode === 'hot') emit(w, 'HotLaunch', 'hot yard work at Enceladus');
        retireMemories(w, 'Saturn yard started', 'no yard at Enceladus');
        alert(w, `Saturn yard started, ${w.yard.mode === 'hot' ? 'hot' : 'cold in the moon shadow'}.`, 'info');
        break;
      case 'yardMode': w.yard.mode = c.mode === 'cold' ? 'cold' : 'hot'; if (w.yard.mode === 'hot') emit(w, 'HotLaunch', 'yard switched to hot work'); alert(w, `Yard switched to ${w.yard.mode} work.`, 'info'); break;
      case 'shipKit':
        w.capital -= BAL.survey.capital; w.solMass -= BAL.survey.mass; w.gate.usedThisMonth += BAL.survey.mass;
        w.gate.transits.push({ what: 'Survey kit', mass: BAL.survey.mass, arrive: w.tick + sec(BAL.crossingSeconds) });
        w.frontier.kit = 'in transit'; w.hidden.att += BAL.att.crossing; w.loudThisMonth = true; emit(w, 'GateTransit', 'survey kit outbound');
        alert(w, 'Survey kit entered the gate.', 'info');
        break;
      case 'escort': {
        const ol = shipById(w, 'OL-1'); ol.theatre = 'Gate'; w.gate.usedThisMonth += BAL.escortMass;
        w.gate.transits.push({ what: 'OL-1 escort', mass: BAL.escortMass, arrive: w.tick + sec(BAL.crossingSeconds) });
        w.hidden.att += BAL.att.crossing; w.loudThisMonth = true; emit(w, 'GateTransit', 'OL-1 outbound');
        alert(w, 'OL-1 entered the gate. It cannot also fight at Saturn.', 'info');
        break;
      }
      case 'ping': {
        // resolves one location: whatever is within reach of that point
        const p = c.target.map(Number), found = [];
        for (const k of liveTicks(w)) if (!k.contact && dist(k.pos, p) <= W.pingReach) { k.lastSeen = tSec(w); k.lastSeenPos = k.pos.slice(); k.pinged = true; k.everSeen = true; found.push(k.id); }
        w.pings++; w.hidden.att += BAL.att.ping; w.loudThisMonth = true;
        w.buoy.deafUntil = w.tick + monthTicks;
        emit(w, 'Ping', `ping from ${w.buoy.id}`);
        alert(w, found.length ? `Ping: ${found.length === 2 ? 'two Ticks' : 'Tick ' + found[0]} resolved at that point. Buoy ${w.buoy.id} is deaf for a month.` : `Ping: nothing at that point. Buoy ${w.buoy.id} is deaf for a month.`, 'warn');
        break;
      }
      case 'relay': w.relay = c.ship; break;
      case 'order': {
        const s = shipById(w, c.ship);
        s.order = c.order;
        if (c.order === 'move') { s.station = { ...c.station }; s.path = [stationPos(s.station)]; s.order = 'hold'; }
        else if (c.order === 'flankN' || c.order === 'flankS') {
          // swing over the chosen pole and come down on the longitude of the
          // nearest thing the fleet knows about (else the far side)
          const L = lonOf(s.pos), R = W.decks[s.station.deck], lat = s.station.lat;
          let far = (L + 180) % 360, bd = Infinity;
          for (const k of liveTicks(w)) {
            const p = k.contact ? k.pos : k.fix ? k.fix : k.lastSeenPos;
            if (p && dist(p, s.pos) < bd) { bd = dist(p, s.pos); far = lonOf(p); }
          }
          s.station = { lon: far - (far % 45), lat, deck: s.station.deck };
          s.path = [sph(L, c.order === 'flankN' ? 80 : -80, R), sph(far, lat, R)];
        } else if (c.order === 'hold') s.path = [stationPos(s.station)];
        else s.path = [];
        break;
      }
    }
  }

  // ------------------------------------------------------------------ step
  function gravity(p) { const r = len(p), rr = Math.max(r, W.moonR); return mul(p, -W.gm / (rr * rr * rr)); }
  function steer(b, target, maxSpeed, accel, k) {
    const to = sub(target, b.pos), d = len(to);
    const desired = mul(norm(to), Math.min(maxSpeed, d * (k || 0.8)));
    return clampLen(sub(mul(sub(desired, b.vel), 2), gravity(b.pos)), accel);
  }
  function keepOut(b) {
    if (len(b.pos) < W.moonR + 1) { const n = norm(b.pos); b.pos = mul(n, W.moonR + 1); const vn = dot(b.vel, n); if (vn < 0) b.vel = sub(b.vel, mul(n, vn)); }
  }
  const sees = (a, b, range) => dist(a, b) <= range && linkClear(a, b);

  // Advance one tick (1/20 s of game time). cmds = commands stamped for this tick.
  function step(w, cmds) {
    const dt = 1 / HZ, t = tSec(w);
    if (cmds) for (const c of cmds) apply(w, c);

    // ---- economy and works, on the same clock
    if (w.tick > 0 && w.tick % monthTicks === 0) {
      const inc = BAL.income[w.funding], up = upkeep(w);
      w.capital += inc - up;
      if (w.funding === 'bold') { w.veil += BAL.veilHit.bold / 2; w.hidden.att += BAL.att.bold; w.loudThisMonth = true; }
      if (w.frontier.kit === 'mine') w.frontierMass += BAL.survey.minePerMonth;
      w.veil = Math.min(100, w.veil + BAL.veilPerMonth);
      w.hidden.att = Math.max(0, w.hidden.att + BAL.att.perMonth + (w.loudThisMonth ? 0 : BAL.att.quietMonth));
      w.loudThisMonth = false; w.gate.usedThisMonth = 0;
      w.log.push({ t: r3(t), text: `Month ${w.tick / monthTicks} closed: +₵${inc} income, −₵${up} upkeep${w.frontier.kit === 'mine' ? `, +${BAL.survey.minePerMonth} Frontier M` : ''}.` });
    }
    const y = w.yard;
    if (y.state === 'building' || y.state === 'hull') {
      const rate = y.mode === 'cold' ? 1 / BAL.yard.coldFactor : 1;
      if (y.mode === 'hot') {
        w.loudThisMonth = true;
        if (w.tick % HZ === 0) w.hidden.att += BAL.att.hotWork / 20;
        if (w.tick >= w.observer.from && w.tick < w.observer.to && !w.observer.seen) {
          w.observer.seen = true; w.veil += BAL.veilHit.sighting;
          w.sightings.push({ t: r3(t), who: w.observer.name, what: 'A warm point in the B ring, three frames running.', status: 'unexplained' });
          alert(w, `SIGHTING: ${w.observer.name} photographed the yard's heat. VEIL ${BAL.veilHit.sighting}.`, 'warn', true);
        }
      }
      if (y.state === 'building') {
        y.progress += rate * dt / BAL.yard.buildSeconds;
        if (y.progress >= 1) { y.state = 'hull'; y.progress = 1; alert(w, 'Saturn yard online. Laying TH-4.', 'info'); }
      } else {
        y.hull += rate * dt / BAL.yard.hullSeconds;
        if (y.hull >= 1) {
          y.state = 'done'; y.hull = 1;
          let st = { lon: 0, lat: -60, deck: 'Sub' };
          if (w.ships.some((o) => !o.dead && o.station.lon === 0 && o.station.lat === -60 && o.station.deck === 'Sub')) st = { lon: 180, lat: -60, deck: 'Sub' };
          const s = makeShip('TH-4', 'TapeHull', st, sph(0, -80, W.decks.Sub));
          s.path = [stationPos(st)];
          if (w.drumsCut) s.order = 'hold';
          w.ships.push(s);
          alert(w, 'TH-4 rolled out of the yard under Enceladus.', 'info', true);
        }
      }
    }
    for (const g of w.gate.transits.slice()) {
      if (w.tick < g.arrive) continue;
      w.gate.transits.splice(w.gate.transits.indexOf(g), 1);
      if (g.what === 'Survey kit') {
        w.frontier.kit = 'mine';
        w.frontier.report = 'Survey kit landed beside the Reliquary. A metal-rich shoal answers the drills. The violet light in the wreck pulsed twice while we worked.';
        alert(w, 'Frontier: survey kit landed and a mine is staked.', 'info', true);
        addResearch(w, { branch: 'Expansion', name: 'Ballast Survey', effect: `Gate capacity +${BAL.ballastBonus} M a month.`, evidence: 'First crossing completed and local extraction started.' });
      } else { shipById(w, 'OL-1').theatre = 'Frontier'; alert(w, 'OL-1 reached the Frontier.', 'info'); }
    }

    // ---- the hive and the fleet
    const ships = liveShips(w), ticks = liveTicks(w);
    const relay = shipById(w, w.relay);
    const tight = w.research.some((x) => x.name === 'Tick Gait Model') ? 0.7 : 1;
    // sense
    for (const k of ticks) {
      let c = false;
      for (const s of ships) if (sees(s.pos, k.pos, SHIPS[s.cls].sensor)) { c = true; break; }
      if (c && !k.everSeen) alert(w, `Contact: Tick ${k.id}${k.routeName ? ' on ' + k.routeName : ''}.`, 'contact', true);
      k.contact = c;
      if (c) { k.lastSeen = t; k.lastSeenPos = k.pos.slice(); k.everSeen = true; }
      if (w.tick % W.buoyEvery === 0 && w.tick >= w.buoy.deafUntil && linkClear(W.buoy, k.pos)) {
        const noise = (8 + 0.06 * len(k.pos)) * tight;
        k.fix = add(k.pos, mul(norm(v(brng(w) * 2 - 1, brng(w) * 2 - 1, brng(w) * 2 - 1)), brng(w) * noise));
        k.fixR = noise; k.fixAt = t;
        if (!w.firstEcho) { w.firstEcho = true; alert(w, 'Saturn buoy: faint echoes far out, inbound toward Enceladus. Type matches Tick.', 'warn', true); }
      }
    }
    // links
    for (const s of ships) {
      if (s.cls !== 'OpticalLink') continue;
      const ok = !!relay && !relay.dead && relay.theatre === 'Sol' && linkClear(s.pos, relay.pos);
      if (s.linked && !ok) { w.linkBreaks++; s.linkLostAt = t; w.linkRecords.push({ ship: s.id, relay: w.relay, occluder: relay && relay.dead ? 'relay lost' : 'Enceladus', start: r3(t), end: null }); alert(w, `${s.id}: optical link broken${relay && relay.dead ? ' (relay lost)' : ' behind Enceladus'}. Holding last heading.`, 'link', true); }
      if (!s.linked && ok) { alert(w, `${s.id}: optical link restored.`, 'link'); const lr = w.linkRecords.filter((x) => x.ship === s.id).pop(); if (lr) lr.end = r3(t); }
      s.linked = ok;
    }
    // hive decisions
    for (const k of ticks) {
      const r = len(k.pos);
      if (!w.alerted && r < W.alertR) { w.alerted = true; alert(w, 'Ticks closing on Enceladus. TapeHull drums are cut when they arrive. Last chance to reposition.', 'warn', true); }
      if (!w.drumsCut && r < W.drumR) {
        w.drumsCut = true; w.drumsCutAt = w.tick;
        alert(w, 'Drums cut. TapeHulls fly their last programme. Only linked OpticalLinks take new orders.', 'warn');
        if (ships.some((s) => s.cls === 'OpticalLink')) w.hidden.att += BAL.att.opticalInFight;
      }
      if (k.state === 'inbound' && r < W.routeR) {
        // both sides flank: take the approach least exposed to the hulls it can read now
        const L = lonOf(k.pos);
        const cands = [sph(L + 70, 0, 40), sph(L - 70, 0, 40), sph(L, 65, 40), sph(L, -65, 40)];
        let best = 0, bs = Infinity;
        cands.forEach((c, i) => {
          let exp = 0;
          for (const s of ships) { const d = Math.min(dist(s.pos, c), dist(s.pos, W.vantage)); exp += SHIPS[s.cls].sig * Math.max(0, 1 - d / 45); }
          const sc = exp + 0.3 * k.noise[i]; if (sc < bs) { bs = sc; best = i; }
        });
        k.route = [cands[best], W.vantage]; k.routeName = ['the east swing', 'the west swing', 'a north-pole pass', 'a south-pole pass'][best]; k.state = 'approach';
      }
      if (k.state === 'inbound') continue;
      let watching = dist(k.pos, W.dock) <= TICK.sensor && linkClear(k.pos, W.dock);
      if (watching && !k.saw.includes('dock')) k.saw.push('dock');
      for (const s of ships) if (sees(k.pos, s.pos, TICK.sensor * SHIPS[s.cls].sig)) { watching = true; if (!k.saw.includes(s.id)) k.saw.push(s.id); }
      if (watching && k.state !== 'flee') { k.observed += dt; if (k.observed >= TICK.observeNeed) { k.state = 'flee'; alert(w, `Tick ${k.id} has seen enough. It is running for the edge.`, 'warn', true); } }
    }
    // move ships
    for (const s of ships) {
      const C = SHIPS[s.cls];
      let acc;
      if (s.cls === 'OpticalLink' && !s.linked) {
        const mirrors = w.research.some((x) => x.name === 'Relay Mirrors') && t - s.linkLostAt <= 5;
        acc = mirrors ? s.lastThrust : v(0, 0, 0);
      } else {
        if (s.path.length > 1 && dist(s.pos, s.path[0]) < 3) s.path.shift();
        const arrived = !s.path.length || (s.path.length === 1 && dist(s.pos, s.path[0]) < 3);
        let target = s.path.length ? s.path[0] : stationPos(s.station);
        const hunts = s.order === 'intercept' || (s.cls === 'OpticalLink' && (s.order === 'flankN' || s.order === 'flankS') && arrived);
        if (hunts) {
          let bp = null, bd = Infinity;
          for (const k of ticks) {
            const p = k.contact ? k.pos : (k.fix && t - k.fixAt < 4 && len(k.pos) < W.escapeR ? k.fix : null);
            if (!p) continue; const d = dist(s.pos, p); if (d < bd) { bd = d; bp = p; }
          }
          if (bp) target = add(bp, mul(norm(sub(s.pos, bp)), C.range * 0.6));
        }
        acc = steer(s, target, C.speed, C.accel); s.lastThrust = acc;
      }
      s.vel = clampLen(add(s.vel, mul(add(acc, gravity(s.pos)), dt)), C.speed * 1.4);
      s.pos = add(s.pos, mul(s.vel, dt)); keepOut(s);
    }
    // move ticks
    for (const k of ticks) {
      let acc, max;
      if (k.state === 'flee') { acc = steer(k, mul(norm(k.pos), W.escapeR + 30), TICK.fleeSpeed, TICK.accel, 5); max = TICK.fleeSpeed; }
      else if (k.state === 'inbound') { acc = steer(k, mul(norm(k.pos), W.routeR - 10), TICK.cruise, TICK.accel, 5); max = TICK.cruise; }
      else { if (k.route.length > 1 && dist(k.pos, k.route[0]) < 4) k.route.shift(); acc = steer(k, k.route[0], TICK.speed, TICK.accel); max = TICK.speed; }
      k.vel = clampLen(add(k.vel, mul(add(acc, gravity(k.pos)), dt)), max * 1.2);
      k.pos = add(k.pos, mul(k.vel, dt)); keepOut(k);
      if (k.state === 'flee' && len(k.pos) > W.escapeR) { k.state = 'escaped'; k.contact = false; w.escapes.push({ id: k.id, t: r3(t), secondsInSight: r3(k.observed), sawWhat: k.saw.slice(), exit: norm(k.pos).map(r3) }); w.hidden.att += BAL.att.escape; alert(w, `Tick ${k.id} crossed the edge. Contact lost.`, 'escape', true); }
    }
    // fire: each hull only on what it sees itself; TapeHulls share nothing
    for (const s of ships) {
      if (s.cd > 0) { s.cd -= dt; continue; }
      const C = SHIPS[s.cls];
      let tgt = null, bd = Infinity;
      for (const k of ticks) { if (k.state === 'dead' || k.state === 'escaped') continue; const d = dist(s.pos, k.pos); if (d <= C.range && linkClear(s.pos, k.pos) && d < bd) { bd = d; tgt = k; } }
      if (!tgt) continue;
      s.cd = C.cd;
      if (brng(w) < 0.75 - 0.4 * (bd / C.range)) {
        tgt.hp -= C.dmg;
        if (tgt.hp <= 0) { tgt.state = 'dead'; tgt.contact = false; w.kills.push({ id: tgt.id, by: s.id, t: r3(t) }); w.solMass += BAL.salvagePerKill; alert(w, `Tick ${tgt.id} destroyed by ${s.id}. Husk recovered, +${BAL.salvagePerKill} M.`, 'kill', true); }
      }
    }
    // bite
    for (const k of ticks) {
      if (k.state === 'dead' || k.state === 'escaped') continue;
      for (const s of ships) if (!s.dead && dist(k.pos, s.pos) <= TICK.biteRange) { s.hp -= TICK.biteDps * dt; if (s.hp <= 0) { s.dead = true; w.losses.push({ id: s.id, t: r3(t) }); alert(w, `${s.id} lost.`, 'loss', true); } }
    }
    // 90 s cap from the moment the drums are cut: anything still alive slips away
    if (w.drumsCut && !w.outcome && w.tick - w.drumsCutAt >= sec(90)) for (const k of liveTicks(w)) { k.state = 'escaped'; k.contact = false; w.escapes.push({ id: k.id, t: r3(t), cap: true, secondsInSight: r3(k.observed), sawWhat: k.saw.slice(), exit: norm(k.pos).map(r3) }); w.hidden.att += BAL.att.escape; alert(w, `90 s cap: Tick ${k.id} slipped away.`, 'escape', true); }
    // replay keyframes (the public picture only)
    if (w.alerted && !w.outcome && w.tick % W.keyEvery === 0) w.keyframes.push(snapshot(w));
    // outcome, with one research unlock chosen by the evidence
    if (!w.outcome && w.ticks.every((k) => k.state === 'dead' || k.state === 'escaped')) {
      let research;
      if (w.kills.length) research = { branch: 'Xenobiology', name: 'Tick Gait Model', effect: 'Future Tick echoes are 30% tighter.', evidence: 'A recovered husk shows how a Tick turns.' };
      else if (w.linkBreaks) research = { branch: 'Concealment', name: 'Relay Mirrors', effect: 'OpticalLinks keep their last order for 5 s after the beam breaks.', evidence: 'A logged break behind Enceladus.' };
      else research = { branch: 'Xenobiology', name: 'Echo Calibration', effect: 'Buoy fixes on Ticks are steadier.', evidence: 'Buoy tracks compared with what the fleet saw.' };
      addResearch(w, research);
      const damaged = liveShips(w).filter((s) => s.hp < SHIPS[s.cls].hp).map((s) => ({ id: s.id, hp: r3(s.hp), max: SHIPS[s.cls].hp }));
      w.outcome = { t: r3(t), kills: w.kills.slice(), escapes: w.escapes.slice(), losses: w.losses.slice(), damaged, zeroTrace: w.escapes.length === 0,
        salvage: w.kills.length * BAL.salvagePerKill, linkBreaks: w.linkBreaks, research, routes: w.ticks.map((k) => ({ id: k.id, route: k.routeName || 'never closed' })) };
      w.keyframes.push(snapshot(w));
      alert(w, w.outcome.zeroTrace ? 'Engagement over. Zero trace: the signal stopped here. That does not prove nobody heard.' : 'Engagement over. Something left with what it saw. Whether anything received it cannot be measured from here.', 'end', true);
    }
    w.tick++;
  }

  function snapshot(w) {
    const t = tSec(w);
    return { t: r3(t), ships: w.ships.filter((s) => s.theatre === 'Sol').map((s) => ({ id: s.id, p: s.pos.map(r3), dead: s.dead, link: s.cls === 'OpticalLink' ? s.linked : null })), ticks: w.ticks.map((k) => tickView(k, t)) };
  }
  // What the player may know about a Tick right now. No true position without contact.
  function tickView(k, t) {
    if (k.state === 'dead') return { id: k.id, dead: true };
    if (k.state === 'escaped') return { id: k.id, gone: true };
    if (k.contact) return { id: k.id, p: k.pos.map(r3), fleeing: k.state === 'flee' };
    if (k.pinged && t - k.lastSeen < 3) return { id: k.id, p: k.lastSeenPos.map(r3), pinged: true };
    if (k.fix && t - k.fixAt < 4) return { id: '?', echo: k.fix.map(r3), r: r3(k.fixR) };
    if (k.lastSeenPos) return { id: k.everSeen ? k.id : '?', echo: k.lastSeenPos.map(r3), r: r3(8 + 10 * (t - k.lastSeen)) };
    return { id: '?', unknown: true };
  }

  // Candidate approach lanes, computed ONLY from what the page can see: the
  // echoes in the public view and our own ships. Identical records give
  // identical lanes whatever the hidden truth is (tested).
  function estimateLanes(view) {
    const echoes = view.ticks.filter((k) => k.echo && !k.p).map((k) => k.echo);
    const contacts = view.ticks.filter((k) => k.p).map((k) => k.p);
    const pts = echoes.concat(contacts).filter((p) => len(p) > W.routeR);
    const groups = [];
    for (const p of pts) { const g = groups.find((x) => dist(x.c, p) < 60); if (g) { g.n++; g.c = mul(add(mul(g.c, g.n - 1), p), 1 / g.n); } else groups.push({ c: p, n: 1 }); }
    const ships = view.ships.filter((s) => s.theatre === 'Sol' && !s.dead);
    return groups.map((g, gi) => {
      const L = lonOf(g.c);
      const names = ['east swing', 'west swing', 'north-pole pass', 'south-pole pass'];
      const ways = [sph(L + 70, 0, 40), sph(L - 70, 0, 40), sph(L, 65, 40), sph(L, -65, 40)];
      const exp = ways.map((c) => { let e = 0; for (const s of ships) { const d = Math.min(dist(s.p, c), dist(s.p, W.vantage)); e += SHIPS[s.cls].sig * Math.max(0, 1 - d / 45); } return e; });
      const order = [0, 1, 2, 3].sort((a, b) => exp[a] - exp[b] || a - b);
      const support = {}; order.forEach((i, r) => { support[i] = r === 0 ? 'strong' : r === 1 ? 'moderate' : 'weak'; });
      const fix = contacts.some((p) => dist(p, g.c) < 60) ? 'CONTACT' : view.buoy.status === 'deaf' ? 'BEARING ONLY' : 'ONE-BUOY';
      return { group: 'G' + (gi + 1), centre: g.c.map(r3), count: g.n, fix, lanes: ways.map((wpt, i) => ({ id: `G${gi + 1}-${i}`, name: names[i], support: support[i], path: [g.c, wpt, W.vantage].map((p) => p.map(r3)) })) };
    });
  }

  // Everything the page may show. No Cosmic Attention, no pressure values.
  function publicView(w) {
    const t = tSec(w);
    return {
      seed: w.seed, tick: w.tick, seconds: r3(t), month: Math.floor(w.tick / monthTicks) + 1, day: Math.floor((w.tick % monthTicks) * 30 / monthTicks) + 1,
      capital: w.capital, solMass: w.solMass, frontierMass: w.frontierMass, veil: Math.round(w.veil * 10) / 10, funding: w.funding,
      sightings: w.sightings, research: w.research, log: w.log,
      observer: { name: w.observer.name, opensIn: r3(Math.max(0, (w.observer.from - w.tick) / HZ)), open: w.tick >= w.observer.from && w.tick < w.observer.to, closesIn: r3(Math.max(0, (w.observer.to - w.tick) / HZ)), seen: w.observer.seen },
      yard: { state: w.yard.state, mode: w.yard.mode, progress: r3(w.yard.progress), hull: r3(w.yard.hull) },
      gate: { capacity: gateCap(w), used: w.gate.usedThisMonth, transits: w.gate.transits.map((g) => ({ what: g.what, mass: g.mass, arrivesIn: r3((g.arrive - w.tick) / HZ) })) },
      frontier: w.frontier, relay: w.relay, drumsCut: w.drumsCut,
      ships: w.ships.map((s) => ({ id: s.id, cls: s.cls, theatre: s.theatre, dead: s.dead, p: s.pos.map(r3), hp: r3(Math.max(0, s.hp)), max: SHIPS[s.cls].hp, order: s.order, station: s.station, path: s.path.map((p) => p.map(r3)), link: s.cls === 'OpticalLink' ? s.linked : null })),
      ticks: w.ticks.map((k) => tickView(k, t)),
      outcome: w.outcome, alerts: w.alerts, keyframes: w.keyframes,
      buoy: { id: w.buoy.id, status: w.tick < w.buoy.deafUntil ? 'deaf' : 'listening', deafDays: Math.max(0, Math.ceil((w.buoy.deafUntil - w.tick) / HZ * 2)), pos: W.buoy },
      emissions: w.emissions, memories: w.memories, linkRecords: w.linkRecords, escapes: w.escapes,
    };
  }
  function publicViewWithLanes(w) { const v2 = publicView(w); v2.groups = w.drumsCut ? [] : estimateLanes(v2); return v2; }

  // Headless runs. Same (seed, log, tick) -> same world, bit for bit.
  function indexLog(log) { const m = new Map(); for (const c of log) { if (!m.has(c.t)) m.set(c.t, []); m.get(c.t).push(c); } return m; }
  function runLog(seed, log, untilTick) { const w = newWorld(seed), m = indexLog(log); while (w.tick < untilTick) step(w, m.get(w.tick)); return w; }
  function runUntilOutcome(seed, log, maxSeconds) { const w = newWorld(seed), m = indexLog(log), cap = sec(maxSeconds || 400); while (!w.outcome && w.tick < cap) step(w, m.get(w.tick)); return w; }
  function hashWorld(w) { const { alerts, log, keyframes, ...rest } = w; return hashStr(JSON.stringify([rest, keyframes, alerts.map((a) => a.t + a.text)])); }

  const Orbit = { HZ, sec, BAL, SHIPS, TICK, W, Rng, sinD, cosD, sph, segHitsSphere, hashStr, stationPos, linkClear, lonOf,
    newWorld, check, command: apply, step, publicView: publicViewWithLanes, estimateLanes, runLog, runUntilOutcome, hashWorld };
  if (typeof module !== 'undefined' && module.exports) module.exports = Orbit; else root.Orbit = Orbit;
})(typeof self !== 'undefined' ? self : this);
