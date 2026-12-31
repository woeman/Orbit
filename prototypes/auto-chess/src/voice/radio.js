// Who speaks, and when. It watches the run and the fight and never changes
// either. A fight gets a handful of calls, not a commentary: one line at a time,
// a silence after each, and the more important line wins. Set ON to false to
// leave every voice and subtitle out of the game.
import { CALLS, HUNTER_CALLS } from './lines.js';
import { lastRound } from '../data.js';
import { speak, hushVoices, speaking, canSpeak } from './speech.js';

export const ON = true;
export const WEIGHT = { hurt: 1, first: 2, down: 2, contact: 3, second: 4, listen: 4, colony: 4, boss: 5, domes: 5, taken: 6, last: 6, won: 7, lost: 7, broken: 7, through: 7 };
export const MAX_CALLS = 6, GAP = 4.5, STALE = 3.5; // calls a fight; seconds between them; seconds one will wait its turn
const BIG = new Set(['bell', 'choir', 'door', 'lamp']); // bosses the calls make sense for

let offAt = Infinity; // when the subtitle goes, on the game's own clock
let h = null, el = null; // h: { app, settings, ear, modalOpen }
let fight = null, clock = 0, quietAt = 0, waiting = null, greeted = '', greet = 0, busy = false, laterT = 0;
const used = new Set();
export const connectRadio = host => { h = host; };

const pick = list => { let l = list.filter(x => !used.has(x)); if (!l.length) { list.forEach(x => used.delete(x)); l = list; } const x = l[Math.floor(Math.random() * l.length)]; used.add(x); return x; };
// Every ship has a pitch of its own, and always the same one.
export function pitchOf(name) { let n = 7; for (let i = 0; i < name.length; i++) n = (n * 31 + name.charCodeAt(i)) % 997; return 0.955 + (n / 997) * 0.09; }

// ---------- subtitles ----------
function show(who, text, secs) {
  if (h.settings.subtitles === false) return;
  if (!el) { el = document.createElement('div'); el.id = 'radio'; el.setAttribute('aria-live', 'polite'); el.innerHTML = '<b></b><span></span>'; document.body.appendChild(el); }
  el.className = who === 'Hunter' ? 'hunter' : ''; el.firstChild.textContent = who; el.lastChild.textContent = text;
  void el.offsetWidth; el.classList.add('on');
  offAt = clock + Math.max(1.6 + text.length * 0.045, secs + 0.5);
}
const hide = () => { if (el) el.classList.remove('on'); };

// ---------- one line at a time ----------
async function say(who, name, line, how = {}, sub = true) {
  busy = true;
  const text = line.replace('{ship}', how.ship || ''), secs = await speak(who, line, how);
  busy = false;
  if (sub) show(name, text, secs);
  quietAt = clock + (secs || 1.5) + GAP;
}
function offer(kind, who, name, line, how) {
  if (!fight || (fight.calls >= MAX_CALLS && WEIGHT[kind] < 6)) return;
  if (waiting && WEIGHT[waiting.kind] >= WEIGHT[kind]) return;
  waiting = { kind, who, name, line, how, by: clock + STALE + (WEIGHT[kind] > 5 ? 4 : 0) };
}
function pump() {
  if (!waiting || busy) return;
  if (clock > waiting.by) { waiting = null; return; }
  if (speaking() || (clock < quietAt && WEIGHT[waiting.kind] < 6)) return;
  const w = waiting; waiting = null;
  if (fight) { fight.calls++; fight.told.push(w.kind); }
  say(w.who, w.name, w.line, w.how);
}

// ---------- the fight ----------
const ours = b => b.units.filter(u => u.side === 0 && !u.kind && u.alive && !u.dormant && !h.app.blown.has(u.uid));
function call(kind, u) {
  const list = u && CALLS[kind][u.hull]; if (!list) return;
  const ear = h.ear(u.pos);
  offer(kind, u.hull, u.name, pick(list), { rate: pitchOf(u.name), hurt: u.hp < u.maxHp * 0.35 ? 0.8 : 0, pan: (ear.pan || 0) * 0.5 });
}
// The hunter has no part in a duel between commanders.
const hunter = (kind, ship) => !h.app.s.duel && offer(kind, 'hunter', 'Hunter', pick(HUNTER_CALLS[kind]), { ship });
// Somebody who has not just spoken.
function anyone(b, not) { const l = ours(b).filter(u => u.uid !== not), f = l.filter(u => u.uid !== fight.last); const u = (f.length ? f : l)[Math.floor(Math.random() * (f.length ? f : l).length)]; if (u) fight.last = u.uid; return u; }

function begin(b) {
  hushVoices(); hide(); waiting = null; clearTimeout(laterT);
  const s = h.app.s;
  fight = { b, calls: 0, told: [], done: new Set(), last: null, size: ours(b).length, killer: null, colony: b.colony ? b.colony.hp : 0, known: s.colony.known, at: clock + Math.max(s.wave.boss ? 4.2 : 1.6, h.app.intro - 0.6), over: false };
}
const once = k => !fight.done.has(k) && !!fight.done.add(k);
// main.js passes on each event of the fight as it happens.
export function heard(e, by) {
  if (!ON || !fight) return;
  if (e.type === 'destroyed') { const u = by.get(e.uid), k = by.get(e.by); if (u.side === 1 && k && k.side === 0 && !k.kind && !fight.killer) fight.killer = { of: u.uid, by: k }; }
  if (e.type === 'arrive' && by.get(e.uid).guestOf == null && once('second')) call('second', anyone(fight.b));
  if (e.type === 'listen' && once('listen')) call('listen', anyone(fight.b));
}
function watch() {
  const { app } = h, b = app.battle, s = app.s;
  if (!fight || fight.b !== b) begin(b);
  if (app.paused || app.speed >= 4 || app.skipped || b.over) return;
  if (clock > fight.at && once('open')) { if (!s.wave.boss) call('contact', anyone(b)); else if (BIG.has(s.wave.rare || 'bell')) call('boss', anyone(b)); }
  const k = fight.killer;
  if (k && app.blown.has(k.of) && k.by.alive && once('first')) { fight.last = k.by.uid; call('first', k.by); }
  const left = ours(b);
  for (const u of b.units) {
    if (u.side || u.kind || u.dormant) continue;
    if (app.blown.has(u.uid) && once('lost' + u.uid)) {
      const g = s.wave.grudge;
      if (u.expended) continue; // it said its own goodbye
      if (g && g.uid === u.uid) hunter('taken', u.name);
      else if (left.length === 1 && fight.size > 1 && once('last')) call('last', left[0]);
      else if (left.length > 1) call('down', anyone(b, u.uid));
    } else if (u.alive && u.hp > 0 && u.hp < u.maxHp * 0.3 && once('hurt' + u.uid)) call('hurt', u);
  }
  if (b.colony && b.colony.hp + (app.pend.get(b.colony.uid) || 0) < fight.colony - 1 && once('colony')) { if (!fight.known) hunter('domes'); else call('colony', anyone(b)); }
}
// The fight has just been called. Either side may have the last word.
export function over(b) {
  if (!ON || !fight || fight.over) return;
  fight.over = true; waiting = null;
  const s = h.app.s, won = b.result === 'win', left = ours(b), last = s.round >= lastRound(s);
  const wiped = won && !b.units.some(u => u.side === 1 && u.alive && !u.kind);
  if (b.colonyFell) return; // the end screen has its own last words
  if (!s.duel && (won ? wiped && !last && Math.random() < 0.4 : !last && (!left.length || Math.random() < 0.5))) hunter(won ? 'broken' : 'through');
  else if (left.length) call(won ? 'won' : 'lost', anyone(b));
  if (waiting) waiting.by = clock + 6;
}

// ---------- between fights ----------
const later = (ms, fn) => { clearTimeout(laterT); laterT = setTimeout(fn, ms); };
// A ship answers as it comes through the gate. Its words are already on screen.
export function woke(ship, line) { if (ON) { clearTimeout(laterT); say(ship.hull, ship.name, line, { rate: pitchOf(ship.name) }, false); } }
// A ship that is not coming back. Nothing talks over it.
export function farewell(ship, line) { if (!ON) return; hushVoices(); waiting = null; say(ship.hull, ship.name, line, { rate: pitchOf(ship.name) }); }
// The report prints what one ship said, or what two said together.
export function report(voices, s) {
  if (!ON || !voices.length) return;
  const f = voices.map(v => s.fleet.find(x => x.name === v.name)).filter(Boolean), together = voices.length > 1 && f.length > 1;
  if (!f.length || (!together && fight && ['won', 'lost'].includes(fight.told[fight.told.length - 1]))) return;
  const go = n => later(n ? 700 : 1500, () => {
    if (h.app.s !== s || s.phase !== 'salvage') return;
    if (speaking() && n < 8) return go(n + 1);
    if (together) say(f.map(x => x.hull), '', voices[0].text, {}, false);
    else say(f[0].hull, f[0].name, voices[0].text, { rate: pitchOf(f[0].name), hurt: f[0].damaged ? 0.8 : 0 }, false);
  });
  go(0);
}
// What the hunter says when it has won.
export function lastWords(line) { if (ON && line) later(2600, () => say('hunter', 'Hunter', line, {}, false)); }

// ---------- every frame ----------
export function frame(dt) {
  if (!ON || !h) return;
  clock += dt;
  if (clock > offAt) { offAt = Infinity; hide(); }
  const { app } = h, s = app.s;
  if (!s) { if (fight) fight = null; greet = 0; return; }
  if (s.phase === 'fight' && app.battle) { greet = 0; watch(); }
  else if (s.phase === 'prep') {
    // The hunter's line for the round, once the screen is clear.
    fight = null;
    const key = s.seed + ':' + s.round, w = s.wave;
    if (greeted === key || !w || !w.voice || w.boss || w.rare || s.scanned) return;
    if (h.modalOpen() || !canSpeak()) { greet = 0; return; }
    if ((greet += dt) > 1.1 && !speaking() && !busy) { greeted = key; const g = shipIn(w.voice, s); say('hunter', 'Hunter', g.line, { ship: g.ship }, false); }
  }
  pump();
}
// The round's line arrives with a ship's name already in it, but names are
// recorded on their own, so put the gap back.
export function shipIn(voice, s) {
  const names = [...s.fleet.map(f => f.name), ...(s.dossier && s.dossier.foe ? [s.dossier.foe] : [])].sort((a, b) => b.length - a.length);
  const n = names.find(x => voice.includes(x)); return n ? { line: voice.replace(n, '{ship}'), ship: n } : { line: voice, ship: '' };
}
export function stopVoices() { hushVoices(); hide(); waiting = null; clearTimeout(laterT); }
export const state = () => ({ fight, waiting, greeted });
