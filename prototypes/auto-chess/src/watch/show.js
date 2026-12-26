// The show: the game plays itself, filmed for a wide screen. Opened by
//   ?watch=1            a style of its own choosing, a different one each time
//   &style=long         see STYLES in program.js
//   &chapter=2          one chapter alone
//   &tv=1               inside the TV page: keys and taps do nothing
// Every fight is fought by the game's own rules. The show only decides who is
// playing, which rounds are worth seeing, and where to stand.
import { WANTED, query } from './guard.js';
import { Camera, wide, saturn, skim, beauty, chase, duel, across, ground, canSee, SATURN } from './camera.js';
import { STYLES, scenesOf, nameOf, every } from './program.js';
import TIMES from './times.json';
import * as P from './players.js';
import * as G from '../game.js';
import * as Boss from '../replay/boss-fx.js';
import * as War from '../campaign/war.js';
import * as Draft from '../rivals/draft.js';
import { PEOPLE } from '../rivals/people.js';
import { HULLS, ROLES, BEARINGS } from '../data.js';
import { BOARD, cellPos } from '../geo.js';

export const wanted = WANTED;
const TV = query.get('tv') === '1', RATE = Math.max(1, Math.min(60, +query.get('rate') || 1));
let h = null, cam = null, clock = 0, paused = false, over = false, waits = [], el = {}, look = null, style = null, rnd = Math.random;
export const state = { style: null, chapter: null, clock: 0, ended: false, failed: null, shots: 0 };

// ---------- talking to the TV page ----------
const HOME = 'https://woeman.github.io', mine = () => (location.origin === HOME || window.parent === window || !/^https?:/.test(location.origin) ? [location.origin === 'null' ? '*' : location.origin] : [location.origin]);
function send(event, more = {}) { for (const o of mine()) try { window.parent.postMessage({ app: 'watch', event, game: 'orbit', ...more }, o); } catch { /* nobody is listening */ } }
function hear(e) {
  if (e.origin !== HOME && e.origin !== location.origin) return;
  const d = e.data; if (!d || d.app !== 'watch' || !d.do) return;
  if (d.do === 'pause') paused = true; if (d.do === 'play') paused = false;
}
function fail(e) { if (over) return; over = true; state.failed = String((e && e.message) || e); console.error(e); send('failed', { reason: state.failed }); }

// ---------- time ----------
// The show runs on its own clock, so a pause stops everything and a test can hurry it.
const sleep = s => new Promise(done => waits.push({ at: clock + s, done }));
const until = fn => new Promise(done => waits.push({ fn, done }));
function tick(dt, draw) {
  clock += dt; state.clock = clock; draw(dt);
  if (h.app.battle) direct(dt);
  if (look) look(clock);
  if (!waits.length) return;
  const due = waits.filter(w => (w.fn ? w.fn() : w.at <= clock));
  if (due.length) { waits = waits.filter(w => !due.includes(w)); for (const w of due) w.done(); }
}
let busy = false, painter = null;
export function frame(dt, draw) {
  painter = draw; h.app.touched = performance.now(); // never at half speed
  if (paused || over || busy) return;
  if (RATE === 1) tick(dt, draw); else step(dt * RATE, dt);
}
// Plays on for some seconds and draws only the last frame. For tests.
async function step(s, dt = 1 / 30, show = true) {
  busy = true;
  const n = Math.max(1, Math.round(s / dt)); dt = s / n;
  for (let i = 1; i <= n && !over; i++) { h.view.renderless = !show || i < n; tick(dt, painter); for (let j = 0; j < 6; j++) await null; }
  h.view.renderless = false; busy = false;
}
state.step = async (s, dt) => { h.app.manual = true; for (let t = 0; t < s && !over; t += 0.5) { await step(Math.min(0.5, s - t), dt, t + 0.5 >= s); await new Promise(r => setTimeout(r, 0)); } };

// ---------- words and pictures over the board ----------
function furnish() {
  const add = (id, html = '') => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; document.body.appendChild(d); return d; };
  el = { paint: add('tvPaint', '<i></i>'), words: add('tvWords', '<img alt=""><span><b></b><small></small></span>'), title: add('tvTitle', '<b></b><i></i>'), dark: add('tvDark') };
  document.body.classList.add('tv');
}
async function fade(to, s = 0.6) { const from = +el.dark.style.opacity || 0, t0 = clock; for (;;) { const k = Math.min(1, (clock - t0) / s); el.dark.style.opacity = from + (to - from) * k; if (k >= 1) return; await sleep(0.001); } }
function words(title, small, img) {
  el.words.classList.remove('on'); if (!title) return;
  el.words.querySelector('b').textContent = title; el.words.querySelector('small').textContent = small || '';
  const im = el.words.querySelector('img'); im.style.display = img ? '' : 'none'; if (img) im.src = img;
  void el.words.offsetWidth; el.words.classList.add('on');
}
// A painting, slowly drawn closer. at: where in the picture to look, in percent.
async function painting(key, { s = 4.5, title = '', at = [50, 50], from = 1.05, to = 1.16 } = {}) {
  const src = h.painting(key);
  const i = el.paint.firstChild; if (src) { i.style.backgroundImage = `url(${src})`; i.style.backgroundPosition = at.join('% ') + '%'; }
  el.paint.classList.add('on'); el.title.querySelector('b').textContent = title; el.title.classList.toggle('on', !!title);
  const t0 = clock; look = t => { const k = (t - t0) / (s + 1.4); i.style.transform = `scale(${from + (to - from) * k}) translate(${(k - 0.5) * -1.2}%,${(0.5 - k) * 0.8}%)`; };
  await fade(0, 0.7); await sleep(s - 0.7); el.title.classList.remove('on'); await fade(1, 0.6);
  look = null; el.paint.classList.remove('on'); i.style.backgroundImage = '';
}

// ---------- setting a scene up ----------
async function moonIs(id) { await new Promise(done => { const go = () => (h.War.ready(id, go) ? done() : 0); go(); }); }
function clearBoard() { h.sweepSky(); Boss.clearBoss(); h.view.setDirector(false); h.view.arriveNow(); h.view.scenery = null; h.closeModal(); words(''); }
async function deal(sc) {
  clearBoard();
  const a = h.app; let s;
  if (sc.duel) {
    const [us, them] = sc.duel.map(id => h.roster.rivals.find(r => r.id === id)), who = PEOPLE[them.style];
    s = Draft.newDraft(us.fleet, { id: them.id, name: who.name, style: them.style, theirs: them.fleet, seen: them.fleet, paint: who.paint, grudge: 0 }, sc.seed);
  } else {
    const x = { b: 1, s: 1, f: 1, o: 1, ...(sc.x || {}) };
    if (sc.moon) { const w = War.newWar(sc.seed, sc.level || 'standard'); s = G.newRun(War.seedFor(w, sc.moon), w.level, { ...War.runExtras(w, sc.moon), o: 1 }); }
    else s = G.newRun(sc.seed, sc.level || 'standard', x);
    if (sc.from > 1) s = P.skipTo(s, sc.who, sc.from, sc);
    if (!s) throw new Error('scene ran out: ' + JSON.stringify(sc));
  }
  await moonIs(sc.moon);
  a.s = s; a.mode = 'watch'; a.battle = null; a.watch = null; a.sel = null; a.placing = null; a.feed = []; h.setPaused(false); h.setSpeed(style.speed || 1); h.closeModal(); h.refresh();
  return s;
}

// ---------- before a fight ----------
const flat = d => { const n = Math.hypot(d[0], d[2]) || 1; return [d[0] / n, 0, d[2] / n]; };
const yawOf = d => Math.atan2(d[0], d[2]);
let est = 0;
function establish(s) {
  const c = G.colonyDir(), n = est++ % 6, y = yawOf(c);
  if (s.field && s.field.cells) { // go and look at what is wrong with the place
    const f = BOARD[s.field.cells[0]].dir; return [wide({ yaw: yawOf(f) - 0.5, pitch: Math.max(-0.5, Math.min(0.7, f[1] + 0.25)), dist: 3.7, turn: 0.09, side: -0.35, fov: 40 }), 5];
  }
  return [
    [saturn({ dist: 7.5, fov: 34, off: 0.2, slide: 0.016 }), 5.5],
    [ground(h.view, c, [0.9, 0.2, 0.3]), 4.6],
    [wide({ yaw: y + 0.9, pitch: 0.12, dist: 4.3, turn: -0.07, side: 0.75, fov: 38 }), 4.6],
    [skim({ from: [-0.4, 0.5, 0.75], to: c, speed: 0.1 }), 4.6],
    [wide({ yaw: -1.25, pitch: 0.2, dist: 5.2, turn: 0.06, side: -1.1, rise: 0.15, fov: 36 }), 4.8],
    [skim({ from: [-0.5, -0.1, 0.85], to: SATURN.toArray(), h: 0.2, speed: 0.09, fov: 46, roll: 0.12 }), 4.8],
  ][n];
}
async function prepare(s, sc, first) {
  const v = h.view, had = new Set(s.duel ? [] : s.fleet.filter(f => f.placed).map(f => f.uid));
  if (!s.duel) P.prep(s, sc.who, sc.sector); // a duel is fought with a fleet already chosen
  const fresh = s.fleet.filter(f => f.placed && !had.has(f.uid)).sort((a, b) => HULLS[b.hull].points - HULLS[a.hull].points);
  h.app.tab = 'fleet';
  // New ships stay the other side of the gate until the camera gets to them.
  fresh.forEach(f => v.enter('a:' + f.uid, 'gate', 99));
  h.refresh();
  const [fn, long] = establish(s); cam.set(fn, { clean: true });
  if (el.dark.style.opacity !== '0') fade(0, 0.7);
  const place = s.duel ? s.duel.name : s.camp ? h.War.siteName(s) : s.sector && s.sector.pick !== 'none' && h.sectorName(s) || (s.field && h.fieldName(s));
  if (place) { await sleep(0.9); words(place, s.duel ? PEOPLE[s.duel.style].job : ''); await sleep(long - 1.4); words(''); await sleep(0.45); } else await sleep(first ? long : long * 0.8);
  const show = fresh.slice(0, style.ships ?? (first ? 3 : 2));
  fresh.slice(show.length).forEach((f, i) => v.enter('a:' + f.uid, 'gate', 0.3 * i));
  for (const [i, f] of show.entries()) {
    const big = HULLS[f.hull].points >= 5;
    v.enter('a:' + f.uid, 'gate', 0.05);
    cam.set(beauty(v, 'a:' + f.uid, { a: [0.75, -0.9, 2.3][i % 3], turn: [0.16, -0.17, 0.15][i % 3], r: big ? 1.55 : 1.8, h: [0.32, 0.12, 0.55][i % 3], side: [-0.28, 0.28, -0.25][i % 3], fov: 36 }), { clean: true });
    state.shots++;
    await sleep(0.6); if (style.names !== false) words(f.name, HULLS[f.hull].name + ' · ' + f.roles.map(r => ROLES[r].name).join(', '), null);
    await sleep(big ? 3.3 : 2.4); words(''); await sleep(0.4);
  }
  if (!show.length) { // nobody new: look over someone who has been here a while
    const old = s.fleet.filter(f => f.placed).sort((a, b) => (b.survived || 0) - (a.survived || 0) || HULLS[b.hull].points - HULLS[a.hull].points)[est % Math.max(1, Math.min(2, G.deployed(s).length))];
    if (old) { cam.set(est % 2 ? chase(v, 'a:' + old.uid, { side: 0.6 }) : beauty(v, 'a:' + old.uid, { a: 0.6, turn: 0.2, r: 1.7, side: -0.25 }), { clean: true }); await sleep(3.4); }
  }
}

// ---------- the fight ----------
let D = null;
function direct(dt) {
  const b = h.app.battle, v = h.view; if (!b || !D) return;
  D.t += dt; D.shot += dt;
  if (h.app.intro > 0) { // a boss's entrance is drawn for the game's own camera
    if (D.boss) { if (cam.shot) cam.free(); } else if (!D.opened) { D.opened = true; const d = b.approachDir; cam.set(wide({ yaw: yawOf(d) + 0.62, pitch: Math.max(-0.9, Math.min(1, Math.asin(d[1]) * 0.9 + 0.24)), dist: style.far ? 5.4 : 4.7, turn: -D.sign * 0.06, aim: d.map(x => x * 0.95), fov: 44 }), { clean: true }); }
    D.next = 0; return;
  }
  if (h.app.called || b.over) { if (!D.done) { D.done = true; after(b); } return; }
  const lost = cam.lost > 0.9;
  if (D.t < D.next && !lost) return;
  pick(b, v);
}
const key = u => (u.side ? 'h:' : 'a:') + u.uid;
function pick(b, v) {
  const mine = b.units.filter(u => u.side === 0 && u.alive && !u.kind && !u.dormant), his = b.units.filter(u => u.side === 1 && u.alive && !u.kind && !u.dormant && b.seen[0].has(u.uid) && v.ships.has(key(u)));
  const [lo, hi] = style.cut || [3.6, 5.6];
  const pairs = [];
  for (const a of [...mine, ...his]) { const t = b.units.find(u => u.uid === a.target); if (!t || !t.alive || t.kind || t.side === a.side || !v.ships.has(key(t)) || (t.side === 1 && !his.includes(t))) continue;
    if (!canSee(v, key(a), key(t))) continue;
    const id = a.uid + '>' + t.uid, weak = 1 - t.hp / t.maxHp;
    pairs.push({ a, t, id, k: weak * 2.4 + HULLS[a.hull].points * 0.16 + HULLS[t.hull].points * 0.12 + (Boss.isBoss(a) || Boss.isBoss(t) ? 1.1 : 0) + (a.side ? -0.3 : 0) - (D.seen[id] || 0) * 1.3 + rnd() * 0.7 }); }
  pairs.sort((x, y) => y.k - x.k); const p = pairs[0];
  for (const id in D.seen) D.seen[id] *= 0.7;
  let kind; const mix = style.mix || ['across', 'duel', 'wide', 'chase', 'duel', 'across', 'beauty'];
  do kind = p ? mix[D.i++ % mix.length] : 'wide'; while (kind === D.last && mix.length > 1 && p);
  if (!p && D.last === 'wide' && mine.length && D.t > 3) kind = 'patrol';
  D.last = kind; D.sign = -D.sign; state.shots++;
  let hold = lo + rnd() * (hi - lo), fn, opt = { clean: true };
  if (kind === 'wide') { // everyone, seen from outside the fight
    const c = [0, 0, 0]; for (const u of [...mine, ...his]) for (let i = 0; i < 3; i++) c[i] += u.pos[i];
    const y = yawOf(c) + D.sign * 0.45, e = Math.hypot(...c) || 1; fn = wide({ yaw: y, pitch: Math.max(-0.7, Math.min(0.75, Math.asin(c[1] / e) * 0.7 + 0.15)), dist: style.far || 4.4, turn: D.sign * 0.07, aim: c.map(x => x / e * 0.8), fov: 44, push: -0.05 }); opt.clean = !!style.bare; hold *= 0.9;
  } else if (kind === 'patrol') { const u = mine[D.i++ % mine.length]; fn = chase(v, key(u), { side: D.sign * 0.5 }); }
  else {
    D.seen[p.id] = (D.seen[p.id] || 0) + 1;
    const A = key(p.a), T = key(p.t);
    if (kind === 'across') fn = across(v, A, T, { sign: D.sign, d: 1.15, h: 0.3 });
    if (kind === 'duel') fn = duel(v, A, T, { sign: D.sign });
    if (kind === 'chase') { const big = HULLS[p.t.hull].points > HULLS[p.a.hull].points ? T : A; fn = chase(v, big, { side: D.sign * 0.55, back: 2.1, h: 0.45 }); }
    if (kind === 'beauty') { const big = HULLS[p.t.hull].points > HULLS[p.a.hull].points ? T : A; fn = beauty(v, big, { a: D.sign > 0 ? 0.7 : 2.5, turn: 0.2 * D.sign, r: 2, h: 0.3 }); }
  }
  cam.set(fn, { cut: true, ...opt }); cam.lost = 0; D.next = D.t + hold;
}
function after(b) { // the smoke clears
  const alive = b.units.filter(u => u.side === 0 && u.alive && !u.kind && !u.dormant).sort((x, y) => HULLS[y.hull].points - HULLS[x.hull].points)[0];
  if (b.result === 'win' && alive && rnd() < 0.6) cam.set(beauty(h.view, key(alive), { a: 0.5, turn: 0.14, r: 2.3, h: 0.5, side: -0.3 }), { clean: true });
  else cam.set(wide({ yaw: yawOf(G.colonyDir()) + 0.6, pitch: 0.25, dist: 5.4, turn: 0.05, push: 0.12, side: 0.3 }), { clean: true });
}
async function fight(s, first) {
  document.body.classList.toggle('tv-hush', !first); // the same announcement once a scene is plenty
  D = { boss: !!(s.wave && s.wave.boss), t: 0, shot: 0, next: 0, i: Math.floor(rnd() * 7), sign: rnd() < 0.5 ? 1 : -1, last: '', seen: {}, done: false };
  cam.free(); h.view.cam.dist = h.view.cam.tDist; h.launch();
  if (!h.app.battle) throw new Error('the fight would not start');
  await until(() => !h.app.battle || h.app.resultShown);
  D = null; h.closeModal(); if (h.app.battle) h.app.battle = null;
  if (cam.shot) await sleep(1.2);
}

// ---------- one scene ----------
async function play(sc) {
  if (sc.film) return film(sc);
  if (sc.paint) return painting(sc.paint, sc);
  if (sc.sights) return sights(sc);
  const s = await deal(sc);
  for (let first = true; ; first = false) {
    await prepare(s, sc, first && !sc.brief);
    await fight(s, first);
    if (sc.duel || s.phase === 'over' || s.history.length >= sc.to) break;
    if (s.phase === 'salvage') G.pickSalvage(s, h.Bot.smartSalvageIndex(s));
    if (s.phase === 'route') { await fade(1, 0.5); G.takeRoute(s, sc.route[s.round]); if (s.phase === 'salvage') G.pickSalvage(s, 0); }
    h.closeModal();
  }
  await fade(1, 0.8); cam.free(); h.app.s = null; h.app.mode = 'title'; clearBoard();
}
// The game's own opening: the galaxy, the sun, Saturn, the moon.
async function film(sc) {
  await deal({ seed: 7, from: 1, who: 'smart' });
  cam.free(); let done = false; h.Intro.playOpening(h.app.s, sc.full !== false, () => { done = true; });
  await fade(0, 0.8); await until(() => done);
  cam.set(wide({ yaw: 0.9, pitch: 0.3, dist: 6.4, turn: 0.04 }), { clean: true }); await sleep(1.4); await fade(1, 0.6); h.app.s = null; clearBoard();
}
// Nobody fights. A fleet on patrol, the ice, the colony and Saturn.
async function sights(sc) {
  const s = await deal(sc), v = h.view; P.prep(s, sc.who, 'none'); h.refresh();
  const ships = s.fleet.filter(f => f.placed).sort((a, b) => HULLS[b.hull].points - HULLS[a.hull].points), c = G.colonyDir();
  for (const x of sc.sights) {
    const f = ships[(x.ship || 0) % ships.length], K = 'a:' + f.uid, o = { ...x };
    const fn = { saturn: () => saturn(o), skim: () => skim({ to: c, ...o }), wide: () => wide(o), ground: () => ground(v, c, o.toward || [0.9, 0.2, 0.3], o), beauty: () => beauty(v, K, o), chase: () => chase(v, K, o) }[x.k]();
    cam.set(fn, { clean: true }); state.shots++; v.epic.lookAt = x.eye || 0; if (x.eye) v.epic.look = x.eye * 0.5;
    if (+el.dark.style.opacity > 0) await fade(0, 1.1);
    if (x.say) { words(x.say === 'name' ? f.name : x.say, x.say === 'name' ? HULLS[f.hull].name : ''); }
    await sleep(x.s || 7); words('');
    if (x.dip !== false) await fade(1, 0.7);
  }
  v.epic.lookAt = 0; cam.free(); h.app.s = null; clearBoard();
}

// ---------- the running order ----------
// How long each scene lasts, measured once (tools/watch-times.mjs) and looked up here.
const lasts = sc => TIMES[nameOf(sc, style)] || 45;
const TAIL = 4.7;
async function run() {
  const chapters = scenesOf(style, rnd), only = +query.get('chapter') || 0, list = only ? [chapters[Math.min(chapters.length, only) - 1]] : chapters;
  const secs = Math.round(list.reduce((n, c) => n + c.scenes.reduce((m, x) => m + lasts(x), 0), TAIL));
  send('ready', { style: state.style, seconds: secs }); state.seconds = secs;
  for (const [i, c] of list.entries()) {
    state.chapter = c.title; send('chapter', { title: c.title }); 
    for (const sc of c.scenes) { const t0 = clock; await play(sc); (state.times ||= {})[nameOf(sc, style)] = +(clock - t0).toFixed(1); }
    if (i === list.length - 1) break;
  }
  // Hold on Saturn.
  await deal({ seed: 7, from: 1, who: 'smart' }); cam.set(saturn({ dist: 7.5, fov: 32, off: 0.18, slide: 0.01 }), { clean: true }); await fade(0, 1.2); await sleep(3.5);
  over = true; state.ended = true; send('ended', { style: state.style });
}
export async function begin(host) {
  h = host; const { view, settings, sound } = h;
  try {
    Object.assign(settings, { sfx: 0, music: 0, voice: 0, subtitles: false, numbers: false, buzz: false, director: true, shake: true, intros: true, story: false, remember: false });
    // Silent, and nothing spent on being silent.
    for (let o = sound; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) for (const k of Object.getOwnPropertyNames(o)) if (k !== 'constructor' && typeof sound[k] === 'function') try { sound[k] = () => {}; } catch { /* read only */ }
    furnish(); el.dark.style.opacity = 1; cam = new Camera(view); state.cam = cam;
    const ids = Object.keys(STYLES); let id = query.get('style');
    if (!STYLES[id]) { let last = null; try { last = sessionStorage.getItem('orbit-show'); } catch { /* private */ } const l = ids.filter(x => x !== last); id = l[Math.floor(Math.random() * l.length)]; try { sessionStorage.setItem('orbit-show', id); } catch { /* private */ } }
    style = STYLES[id]; state.style = id; if (query.has('seed')) { let n = +query.get('seed') || 1; rnd = () => (n = (n * 16807) % 2147483647) / 2147483647; }
    window.addEventListener('message', hear); window.OrbitWatch = state;
    if (!TV) { const leave = e => { if (e.isTrusted !== false) { e.preventDefault(); e.stopImmediatePropagation(); location.href = location.pathname; } }; for (const t of ['keydown', 'pointerdown']) window.addEventListener(t, leave, true); }
    else for (const t of ['keydown', 'pointerdown', 'click', 'wheel', 'touchstart']) window.addEventListener(t, e => { e.stopImmediatePropagation(); }, true);
    window.addEventListener('webglcontextlost', () => fail(new Error('the graphics stopped')), true);
    await view.ready; sharpen(view);
    if (query.has('scene')) { // one scene alone, to time it
      const all = every(), one = all[+query.get('scene')]; state.scenes = all.length; if (!one) { over = state.ended = true; return; }
      style = one[1][1]; state.times = {}; send('ready', {}); play(one[1][0]).then(() => { state.times[one[0]] = +clock.toFixed(1); over = state.ended = true; }).catch(fail); return;
    }
    run().catch(fail);
  } catch (e) { fail(e); }
}
// As sharp as this screen can hold: starts above its own pixels and steps down if frames are late.
function sharpen(view) {
  const d = window.devicePixelRatio || 1, small = Math.min(innerWidth, innerHeight) < 600, steps = [0.75, 1, 1.25, 1.5, 2].filter(x => x <= (small ? Math.min(d, 2) : Math.max(1.5, Math.min(d, 2))));
  view.setQuality('auto'); view.pr = steps[steps.length - 1]; view.pace = new h.Pace(steps, steps.length - 1, i => { view.pr = steps[i]; view.resize(); }); view.resize();
}
