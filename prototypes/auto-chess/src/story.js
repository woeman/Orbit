// Story and dread: picks which line, message, sign and ending to show. Pure
// logic over the run state, seeded from the run, so a shared seed tells the
// same story. It never touches the wave, and never hints at the coming one:
// signs only describe the fight that has just ended.
import { rng, hashStr } from './sim.js';
import { REFITS, COLONY, RULES } from './data.js';
import { PROLOGUE, OPENINGS, DISPATCHES, VOICES, VOICE_SPARE, UNISON, SIGNS, NEWS_UNEASY, NEWS_CUT, ENDINGS, LISBON_END, VERDICT, LAST_WORDS } from './story-text.js';
import { bossEnding } from './replay/bosses.js';
import { MOON_OPENING, MOON_DISPATCHES } from './campaign/text.js';
import NEWS from '../../../docs/lore/grok/auto-chess/vault-news.json' with { type: 'json' };
import FILES from '../../../docs/lore/grok/auto-chess/ship-files.json' with { type: 'json' };

const FILE_BY_ID = new Map(FILES.map(f => [f.id, f.file]));
const roll = (s, ...tags) => rng(hashStr([s.seed, 'story', ...tags].join(':')));
const one = (list, r) => list[Math.floor(r() * list.length)];
// Rounds that open with a message. Three a run, so they stay an event.
export const DISPATCH_ROUNDS = { 2: 'first', 4: 'open', 6: 'answer' };
// Exposure at which Earth's news turns strange, and at which ships start to agree.
export const UNEASY = 40, IN_UNISON = 70;

// Kept on the run so it saves with it. Runs from before the story have none.
export function storyOf(s) {
  return s.story || (s.story = { flags: {}, costs: [], used: [], said: [], notes: {}, dispatch: null, asked: 0 });
}

// ---------- the opening ----------
export function opening(s, first) {
  if (s.camp) return MOON_OPENING[s.moon];
  if (first) return PROLOGUE;
  const [eyebrow, text] = one(OPENINGS, roll(s, 'opening'));
  return { eyebrow, title: 'You remember another one', text: [text, 'It is 2126 again. The vault is open, and Enceladus is yours to hold.'], button: 'Open the vault →' };
}

// ---------- messages between fights ----------
const pairOf = s => s.fleet.filter(f => !f.derelict).slice(0, 2);
function meets(s, need) {
  const st = storyOf(s);
  if (!need) return true;
  if (need === 'hurt') return s.colony.hp < COLONY.hp;
  if (need === 'pair') return pairOf(s).length === 2;
  return !!st.flags[need];
}
// A campaign moon has messages of its own.
const findDispatch = id => DISPATCHES.find(x => x.id === id) || Object.values(MOON_DISPATCHES).flat().find(x => x.id === id);
const moonDispatch = s => (MOON_DISPATCHES[s.moon] || []).filter(d => d.when === s.round);
// The message for this round, or null. The same one comes back until answered.
export function dispatchFor(s) {
  const st = storyOf(s), slot = s.camp ? moonDispatch(s).length : DISPATCH_ROUNDS[s.round];
  if (s.phase !== 'prep' || !slot) return null;
  if (st.asked < s.round) {
    st.asked = s.round;
    const r = roll(s, s.round, 'dispatch');
    const fits = DISPATCHES.filter(d => !st.used.includes(d.id) && meets(s, d.needs));
    // Messages the player read in recent runs wait, as long as others are left.
    const told = st.told || [], news = fits.filter(d => d.slot === 'answer' || !told.includes(d.id));
    const open = news.some(d => !d.slot) ? news : fits;
    const reply = open.find(d => d.slot === 'answer');
    // Lisbon opens about half of all runs; the lesson from Earth waits for late ones.
    let pick = null;
    if (slot === 'first' && r() < 0.5) pick = open.find(d => d.slot === 'first');
    else if (slot === 'answer' && reply) pick = reply;
    if (s.camp) pick = one(moonDispatch(s), r);
    if (!pick) pick = one(open.filter(d => !d.slot || (d.slot === 'late' && s.round >= 6)), r);
    if (pick) {
      st.used.push(pick.id);
      const [a, b] = pairOf(s);
      st.dispatch = { id: pick.id, a: a && a.name, b: b && b.name };
    }
  }
  if (!st.dispatch) return null;
  const d = findDispatch(st.dispatch.id);
  if (!d) { st.dispatch = null; return null; }
  const fill = t => t.replace('{a}', st.dispatch.a).replace('{b}', st.dispatch.b);
  return { id: d.id, from: d.from, title: d.title, body: fill(d.body),
    options: d.options.map(o => ({ label: o.label, effect: effectText(o, canAnswer(s, o) ? s : null), can: canAnswer(s, o), why: whyNot(s, o) })) };
}
// What an answer does, in words made from its numbers.
// With the run given, a gift of hull says what it would really add.
export function effectText(o, s) {
  const parts = [], sign = n => (n > 0 ? '+' : '−') + Math.abs(n);
  if (o.flux) parts.push(sign(o.flux) + ' Flux');
  const gain = s && o.colony > 0 ? Math.min(o.colony, COLONY.hp - s.colony.hp) : o.colony;
  if (gain) parts.push(sign(gain) + ' colony hull'); else if (o.colony) parts.push('The colony is already whole');
  if (o.part) parts.push('Spare part: ' + REFITS[o.part].name);
  if (o.exposure) parts.push(sign(o.exposure) + ' Exposure');
  return parts.join(' · ') || 'Changes nothing you can count';
}
// A message can hurt, but it can never end the run or spend what you lack.
export function canAnswer(s, o) {
  return meets(s, o.needs) && s.flux + (o.flux || 0) >= 0 && s.exposure + (o.exposure || 0) < RULES.exposure.max && s.colony.hp + (o.colony || 0) > 0;
}
// Why an answer is closed, for the button.
function whyNot(s, o) {
  if (canAnswer(s, o)) return '';
  if (o.needs === 'hurt' && s.colony.hp >= COLONY.hp) return 'The domes are whole';
  if (s.flux + (o.flux || 0) < 0) return 'Not enough Flux';
  if (s.colony.hp + (o.colony || 0) <= 0) return 'The domes would not survive it';
  if (s.exposure + (o.exposure || 0) >= RULES.exposure.max) return 'It would give Earth away';
  return 'Not possible now';
}
export function answerDispatch(s, i) {
  const st = storyOf(s), d = st.dispatch && findDispatch(st.dispatch.id), o = d && d.options[i];
  if (!o || s.phase !== 'prep' || !canAnswer(s, o)) return { ok: false, msg: 'You cannot do that now.' };
  const effect = effectText(o, s);
  s.flux += o.flux || 0;
  s.exposure += o.exposure || 0;
  s.colony.hp = Math.min(COLONY.hp, s.colony.hp + (o.colony || 0));
  if (o.part) s.parts.push(o.part);
  if (o.flag) st.flags[o.flag] = true;
  if (o.cost) st.costs.push(o.cost);
  st.dispatch = null;
  return { ok: true, msg: '', after: o.after, effect };
}

// ---------- the ships ----------
const voiceOf = id => VOICES[id] || VOICE_SPARE;
export const wakeLine = ship => voiceOf(ship.id)[0];
export const shipFile = id => FILE_BY_ID.get(id) || '';
// The line on a ship's card: what it would say about how it is now.
export const shipLine = f => voiceOf(f.id)[f.damaged ? 1 : 0];

// ---------- after a fight ----------
// The signs that fit this fight, most telling first.
function signGroups(s, e) {
  const has = p => s.wave && s.wave.ships.some(w => w.pattern === p), won = e.result === 'win', out = [], wiped = won && e.kills === e.waveSize;
  const prev = s.history[s.history.indexOf(e) - 1];
  if (e.colonyFound) out.push('seenColony');
  // The Brood and the Hollow are described as wrecks, so both must be down.
  for (const p of ['hollow', 'brood', 'cantor']) if (has(p) && (wiped || p === 'cantor')) out.push(p);
  if (SIGNS[e.plan] && e.plan !== 'mass') out.push(e.plan);
  if (e.colonyDamage > 0) out.push('colonyHit');
  if (e.lost.length >= 3) out.push('heavyLoss');
  if (prev && prev.approach === e.approach && prev.kills > 0) out.push('sameSide');
  if (won && e.survivorPts > 0) out.push('escaped');
  if (!won) out.push('through');
  if (wiped) out.push('wiped');
  if (won && e.seconds <= 12) out.push('quick');
  if (e.plan === 'mass' && e.waveSize >= 3) out.push('mass');
  if (e.kills > 0) out.push('any');
  return out;
}
// What the report says besides the numbers. Kept once written, because the
// player can close the report and come back to it.
export function fieldNotes(s, e) {
  const st = storyOf(s);
  if (st.notes[e.round]) return st.notes[e.round];
  const r = roll(s, e.round, 'notes'), fresh = l => !st.said.includes(l);
  let sign = null;
  for (const g of signGroups(s, e)) { const left = SIGNS[g].filter(l => fresh(l) && !(e.sector && e.sector.id === 'glass' && /line of sight/.test(l))); if (left.length) { sign = one(left, r); break; } }
  // One ship speaks: usually the one that did the most, sometimes one that was hurt.
  const fleet = (e.fleet || []).map(x => ({ ...x, id: (s.fleet.find(f => f.uid === x.uid) || (s.camp && s.camp.gone.find(g => g.uid === x.uid)) || {}).id }));
  const best = fleet.find(x => x.alive && x.kills > 0), hurt = fleet.find(x => !x.alive);
  let voices = [];
  if (e.exposure >= IN_UNISON && fleet.length >= 2) {
    const line = one(UNISON.filter(fresh).length ? UNISON.filter(fresh) : UNISON, r);
    voices = fleet.slice(0, 2).map(x => ({ name: x.name, text: line }));
  } else {
    const x = hurt && (!best || r() < 0.4) ? hurt : best;
    const say = y => ({ name: y.name, text: voiceOf(y.id)[y.alive ? 2 : 1] }), others = fleet.filter(y => y !== x && (!y.alive || y.kills > 0));
    if (x) voices = [[x, ...others].map(say).find(v => fresh(v.text)) || say(x)]; // a line said before gives way to a new one
  }
  const pool = e.exposure >= UNEASY ? NEWS_UNEASY : NEWS;
  const news = one(pool.filter(fresh).length ? pool.filter(fresh) : pool, r);
  st.said.push(...[sign, news, voices.length && voices[0].text].filter(Boolean));
  return (st.notes[e.round] = { sign, voices, news });
}

// ---------- the endings ----------
export function endingKind(s, e) {
  if (!s.over.won) return s.colony.hp <= 0 ? 'colony' : 'found';
  if (!e || e.result !== 'win') return 'through';
  return s.exposure < UNEASY ? 'quiet' : 'narrow';
}
export function ending(s, e) {
  const st = storyOf(s), kind = endingKind(s, e), won = s.over.won, r = roll(s, 'ending');
  const met = st.flags.bought ? 'bought' : st.flags.left ? 'left' : null;
  const bag = NEWS.slice(), bulletin = [];
  while (bulletin.length < 3) bulletin.push(bag.splice(Math.floor(r() * bag.length), 1)[0]);
  const text = one(ENDINGS[kind], r);
  return {
    kind, text,
    // The painting follows the words: the domes fall at Enceladus, and the hunter
    // stops over Lisbon or over the Custodian's own vault on the Moon.
    scene: won ? 'hush' : kind === 'colony' ? 'gate' : text.includes('Moon') ? 'room' : 'lisbon',
    sign: s.wave && s.wave.rare ? bossEnding(s, e) : s.wave && s.wave.boss ? one(SIGNS.bell, r) : '',
    lisbon: met ? LISBON_END[won ? 'won' : 'lost'][met] : '',
    // A win is an ordinary bulletin. A loss starts as one.
    lastWords: won ? '' : one(LAST_WORDS, r),
    bulletin: won ? bulletin : bulletin.map(h => h.split('. ')[0].replace(/\.$/, '') + '. ' + NEWS_CUT),
    costs: st.costs.slice(), verdict: VERDICT[won ? 'won' : 'lost'],
  };
}
