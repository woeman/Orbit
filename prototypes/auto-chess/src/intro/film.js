// The opening of a run and the opening of a fight: what plays, in what order,
// when it can be skipped, and what the words say. It reads the run and the
// battle and never changes either. The pictures are made elsewhere:
//   galaxy.js  the galaxy, down to the sun and out to Saturn (its own scene)
//   scouts.js  past Saturn to the moon, the gate, and the hunter's scouts
//   jump.js    your fleet folding away and coming back
//   sound.js   the sounds of all three
// Set ON to false to leave all of it out of the game.
import * as THREE from 'three';
import { Galaxy } from './galaxy.js';
import { Scouts } from './scouts.js';
import { Jump } from './jump.js';
import { filmWords, battleWords } from './text.js';

export const ON = true;
let h = null; // { app, view, settings, sound, banner, buzz, keyOf, setClean }
let film = null, fight = null, el = null;
const $ = id => document.getElementById(id);
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

export function connectIntro(host) {
  h = host; const v = h.view;
  // A phone that refuses a sound still gets the picture.
  h.play = (n, o) => { try { h.sound.play(n, o); } catch (e) { console.warn('sound', n, e); } };
  // Made before the view warms up, so no shader is first built in the middle of a shot.
  v.jump = new Jump(v, h.play);
  if (!ON) return;
  h.galaxy = new Galaxy(v); h.scouts = new Scouts(v, h.play);
  v.sideScenes = [h.galaxy];
}
const wanted = () => ON && h.settings.intros !== false;

// ---------- the opening of a run ----------
// Seconds each shot lasts, for the first run ever and for every run after it.
export const SHOTS = {
  full: { galaxy: 9, arrive: 4.5, scouts: 5.5 },
  short: { galaxy: 3.4, arrive: 2.6, scouts: 0 },
};
const SETTLE = 1.1; // the last shot eases into the ordinary view

export const filming = () => !!film;
export function playOpening(s, first, then) {
  if (!wanted()) return then();
  const len = SHOTS[first ? 'full' : 'short'], moon = s.moon ? s.moon.id || s.moon : 'enceladus';
  const shots = []; let at = 0;
  for (const k of ['galaxy', 'arrive', 'scouts']) if (len[k]) { shots.push({ k, at, len: len[k] }); at += len[k]; }
  film = { t: 0, len: at, shots, now: null, then, first, moon, words: filmWords(s, first, len), word: null };
  overlay(); el.className = 'on'; document.body.classList.add('filming');
  h.view.film = view3d; h.play('filmStart', { len: at, full: first });
  frame(0);
}
function overlay() {
  if (el) return;
  el = document.createElement('div'); el.id = 'film';
  el.innerHTML = '<b></b><i></i><i></i><p aria-live="polite"></p><button type="button">Tap to skip</button>';
  document.body.appendChild(el);
  el.addEventListener('click', e => { e.stopPropagation(); if (film && film.t > 0.35) endFilm(); });
  window.addEventListener('keydown', e => { if (film && ['Escape', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); endFilm(); } }, true);
}
const partOf = k => (k === 'galaxy' ? h.galaxy : h.scouts);
function endFilm() {
  if (!film) return;
  const f = film; film = null;
  if (f.now) partOf(f.now.k).end();
  h.play('filmEnd'); h.view.film = null; el.className = ''; document.body.classList.remove('filming');
  f.then();
}
// What the view asks while a film is on. draw: a shot with a scene of its own.
// aim: a shot in the ordinary scene moves the ordinary camera.
const view3d = {
  draw(renderer) { return !!film && !!film.now && film.now.k === 'galaxy' && (h.galaxy.draw(renderer), true); },
  aim(camera) {
    if (!film || !film.now || film.now.k === 'galaxy') return;
    const p = camera.position.clone(), q = camera.quaternion.clone(), fov = camera.fov, k = smooth((film.t - film.len + SETTLE) / SETTLE);
    h.scouts.aim(camera, film.now.k, film.t - film.now.at, film.now.len);
    if (k > 0) { camera.position.lerp(p, k); camera.quaternion.slerp(q, k); camera.fov += (fov - camera.fov) * k; }
    camera.updateProjectionMatrix();
  },
};
function filmFrame(dt) {
  film.t += dt;
  if (film.t >= film.len) return endFilm();
  const shot = film.shots.filter(x => film.t >= x.at).pop();
  if (shot !== film.now) {
    if (film.now) partOf(film.now.k).end();
    film.now = shot; partOf(shot.k).start({ shot: shot.k, len: shot.len, first: film.first, moon: film.moon });
  }
  partOf(shot.k).update(film.t - shot.at, dt);
  // The galaxy ends in Saturn's own light, and the next shot opens out of it.
  el.firstChild.style.opacity = shot.k === 'arrive' ? Math.max(0, 1 - (film.t - shot.at) / 0.45) ** 1.6 : 0;
  const w = film.words.filter(x => film.t >= x.at && film.t < x.at + x.life).pop() || null;
  if (w !== film.word) { film.word = w; const p = el.querySelector('p'); p.classList.remove('on'); if (w) { void p.offsetWidth; p.textContent = w.text; p.classList.add('on'); } }
}

// ---------- the opening of a fight ----------
// Your fleet goes dark, the scouts look the moon over and call it in, the wave
// drops, and the fleet comes back round it. Times are in effect seconds.
export const FIGHT = {
  long: { scouts: 0.25, contact: 2.3, back: 3.4, len: 5.2 },
  short: { scouts: 0.1, contact: 1.2, back: 2.2, len: 3.7 },
};
const HULL_RANK = { corvette: 0, destroyer: 1, cruiser: 2, battleship: 3, titan: 4 };
// The fleet folds away now and comes back from `back` on, the largest last.
function fleetJumps(b, back, span, home) {
  const ours = b.units.filter(u => u.side === 0 && !u.kind && u.alive && !u.dormant).sort((x, y) => HULL_RANK[x.hull] - HULL_RANK[y.hull]);
  ours.forEach((u, i) => h.view.enter(h.keyOf(u), 'jump', back + (ours.length > 1 ? span * i / (ours.length - 1) : span / 2), { fold: 0.04 * i, home }));
  return ours.length;
}
// Plays over a boss's own entrance, or a duel.
export function jumpOnly(b, back, span = 0.9) { if (wanted()) fleetJumps(b, back, span); }
// Starts an ordinary fight. contact() announces the wave and brings it in.
// Returns how many effect seconds to hold the fight for, or 0 if switched off.
export function openFight(s, b, dir, first, contact) {
  if (!wanted()) return 0;
  const T = first ? FIGHT.long : FIGHT.short;
  fight = { t: 0, T, b, contact, told: false, on: false, dir };
  fleetJumps(b, T.back, T.len - T.back - 0.75);
  return T.len;
}
export const opening = () => !!fight;
function fightFrame(dt) {
  const f = fight, T = f.T;
  if (h.app.battle !== f.b) return clearFight();
  f.t += dt;
  if (!f.on && f.t >= T.scouts) { f.on = true; const w = battleWords(h.app.s); if (w && T === FIGHT.long) h.banner(w[0], w[1], '', 1500); h.scouts.start({ shot: 'sweep', len: T.contact - T.scouts + 0.8, dir: f.dir, first: T === FIGHT.long }); }
  if (f.on) h.scouts.update(f.t - T.scouts, dt);
  if (!f.told && f.t >= T.contact) { f.told = true; f.contact(); }
  if (f.t >= T.len) clearFight();
}
function clearFight() { if (fight && fight.on) h.scouts.end(); fight = null; }
// A tap cuts straight to the fight.
export function skipFightOpening() {
  if (!fight) return false;
  const f = fight; clearFight();
  if (!f.told) f.contact(true);
  h.view.arriveNow(); h.view.jump.clear();
  return true;
}
// dt: real seconds. ft: effect seconds, which stop on pause.
export function frame(dt, ft = dt) { if (film) filmFrame(dt); if (fight) fightFrame(ft); }
// Leaving the run in the middle of anything.
export function stop() { if (film) { film.then = () => {}; endFilm(); } clearFight(); if (h) h.view.jump.clear(); }
export const state = () => ({ film, fight });
