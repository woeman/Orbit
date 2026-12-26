// The campaign's screens: the war map, the route across a moon, and what each
// moon leaves behind. main.js calls in here from a handful of places. SHIPPED
// is the switch: set it to false and the title button goes, and nothing else in
// the game can start a campaign.
import { asset } from '../assets.js';
import { HULLS, LEVELS, COLONY, REFITS } from '../data.js';
import { settings, readWar, writeWar, loadRun, clearRun } from '../store.js';
import { MOONS, STEPS } from './moons.js';
import * as Camp from './run.js';
import * as War from './war.js';
import { setMoon, isMoon } from './view.js';
import { WAR_OPENING, MOON_ENDINGS, FLAG_ENDS, REST_LINES, FORK } from './text.js';
import { bossText } from '../replay/bosses.js';
import { outcome } from './run.js';

export const SHIPPED = true;

const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let host = null, war = null, el = null; // host: { app, view, showModal, closeModal, startRun, titleScreen, play, sound, thumb, scene, takeRoute, toast }
export const connect = h => { host = h; war = readWar(); if (war && war.v !== War.WAR_VERSION) war = null; };
const save = () => writeWar(war);

// The paintings arrive late, like the rest of the heavy art.
const PIC = {};
for (const k of ['map', 'iapetus-stage', ...Object.keys(MOONS)]) asset('war-' + k).then(b64 => {
  if (!b64) return;
  PIC[k] = `data:image/${k === 'map' || k.endsWith('stage') ? 'jpeg' : 'webp'};base64,` + b64;
  if (el) for (const i of el.querySelectorAll(`[data-pic="${k}"]`)) i.src = PIC[k];
});
export const painting = k => PIC[k] || null;
const pic = k => `<img data-pic="${k}" alt="" src="${PIC[k] || 'data:,'}" draggable="false">`;
// A hazard on the battlefield, by id. A build that has them gives its names here.
let hazardOf = () => null;
export const nameHazards = fn => { hazardOf = fn; };

// ---------- title ----------
export function titleRow() {
  if (!SHIPPED) return '';
  const r = war && loadRun('camp'), at = !war ? 'Iapetus is open. What you lose stays lost'
    : war.pending ? MOONS[war.pending.moon].name + ' is decided' : r ? MOONS[r.moon].name + ', round ' + (r.phase === 'route' ? r.round + 1 : r.round) + ' of ' + r.camp.rounds : war.over ? 'The last war is over' : war.now ? MOONS[war.now].name + ' is next' : War.choices(war).some(id => MOONS[id].play) ? 'Choose the next moon' : 'More moons are on the way';
  return `<button id="tWar" class="war-row"><span class="opt-txt"><b>The war for Saturn</b><small>${esc(at)}</small></span><em>${war && !war.over ? 'Continue' : 'Campaign'} →</em></button>`;
}
export function bindTitle() { if ($('tWar')) $('tWar').onclick = () => { host.play('tap'); open(); }; }

export function open() {
  setMoon(host.view, 'iapetus'); // unpacked while the map is being read
  if (war && war.pending) return moonEnd(war.pending);
  if (war && !war.over) return map();
  war = War.newWar(Date.now() % 1e6, host.app.level || settings.level); save();
  const o = WAR_OPENING;
  map();
  host.showModal(`${host.scene('room')}<div class="eyebrow">${esc(o.eyebrow)}</div><h1>${esc(o.title)}</h1>${o.text.map(p => `<p class="story">${esc(p)}</p>`).join('')}
    <div class="opts"><button class="primary" id="wGo"><b>${esc(o.button)}</b></button></div>`);
  $('wGo').onclick = () => { host.play('tap'); host.closeModal(); };
}

// ---------- the frame both maps share ----------
function frame(cls, stage, panel, head) {
  if (!el) { el = document.createElement('div'); el.id = 'war'; document.body.append(el); }
  host.closeModal(); // the title or the report may still be up
  el.className = 'open ' + cls;
  el.innerHTML = `<div class="war-stage"><div class="war-in">${stage}</div></div><header>${head}</header><section class="war-panel" aria-live="polite">${panel}</section>`;
}
export function close() { if (el) { el.className = ''; el.innerHTML = ''; } }
const panelTo = html => { const p = el.querySelector('.war-panel'); p.innerHTML = html; p.scrollTop = 0; };
// Points are percentages of a stage three wide and four high.
const bend = (a, b, k = 0.12) => { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y; return `M${a.x} ${a.y * 4 / 3} Q${mx + dy * k} ${(my - dx * k) * 4 / 3} ${b.x} ${b.y * 4 / 3}`; };
const lines = list => `<svg viewBox="0 0 100 133.33" aria-hidden="true">${list.map(([d, cls]) => `<path d="${d}" class="${cls}"/>`).join('')}</svg>`;

// ---------- the war map ----------
const AT = { phoebe: [12, 19, 9], iapetus: [43, 20.5, 18], titan: [19, 39, 21], hyperion: [71, 36, 13], rhea: [32, 57, 15], dione: [76, 52, 13], tethys: [14, 73, 13], mimas: [49, 70.5, 11], enceladus: [35, 88, 16] };
const at = id => ({ x: AT[id][0], y: AT[id][1] });
const STATE = { held: 'Held', scarred: 'Scarred', fell: 'Fallen', lost: 'Lost', left: 'Given up', now: 'Next', ahead: '' };
function map(focus) {
  const w = war, open = War.choices(w), cur = focus || w.now || open[0] || 'iapetus', links = [['phoebe', 'iapetus']];
  for (let i = 0; i < STEPS.length - 1; i++) for (const a of STEPS[i]) for (const b of STEPS[i + 1]) links.push([a, b]);
  const st = id => War.stateOf(w, id), mine = id => ['held', 'scarred', 'fell'].includes(st(id));
  const cls = ([a, b]) => (a === 'phoebe' ? 'enemy' : mine(a) && (mine(b) || w.now === b) ? 'done' : mine(a) && open.includes(b) ? 'go' : st(a) === 'left' || st(b) === 'left' ? 'cut' : 'far');
  const ships = w.fleet.length, held = Object.values(w.moons).filter(m => m.state === 'held' || m.state === 'scarred').length;
  frame('map', pic('map').replace('<img', '<img class="war-bg"') + lines(links.map(l => [bend(at(l[0]), at(l[1])), cls(l)]))
    + Object.keys(MOONS).map(id => { const [x, y, s] = AT[id], k = st(id), can = open.includes(id) || w.now === id;
      return `<button class="moon ${k}${can ? ' can' : ''}${id === cur ? ' sel' : ''}" data-moon="${id}" style="left:${x}%;top:${y}%;--s:${s}%"><i>${pic(id)}</i><span>${MOONS[id].name}${STATE[k] || can ? `<small>${can && !w.now ? 'Within reach' : STATE[k]}</small>` : ''}</span></button>`; }).join(''),
  '', `<button id="wBack" aria-label="Back to the title">←</button><div><b>The war for Saturn</b><small>${ships ? '' : LEVELS[w.level].name + ' · '}${held} held${ships ? ' · ' + ships + ' ship' + (ships === 1 ? '' : 's') : ''}${w.exposure ? ' · Exposure ' + w.exposure : ''}</small></div><button id="wNew">New war</button>`);
  host.app.mode = 'title'; host.sound('map');
  const show = id => { for (const b of el.querySelectorAll('.moon')) b.classList.toggle('sel', b.dataset.moon === id); panelTo(moonPanel(id)); bindPanel(id); };
  for (const b of el.querySelectorAll('.moon')) b.onclick = () => { host.play('tab'); show(b.dataset.moon); };
  $('wBack').onclick = () => { host.play('tap'); close(); host.titleScreen(); };
  $('wNew').onclick = e => { const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sure?'; b.classList.add('sure'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'New war'; b.classList.remove('sure'); } }, 2600); return; } clearRun('camp'); war = null; save(); close(); open_(); };
  show(cur);
}
const open_ = () => open();
const line = (k, name, text, cls = '') => `<div class="wl ${cls}"><b>${esc(k)}</b><span>${name ? `<strong>${esc(name)}.</strong> ` : ''}${esc(text)}</span></div>`;
function moonPanel(id) {
  const M = MOONS[id], k = War.stateOf(war, id), rec = war.moons[id], can = War.choices(war).includes(id), other = M.fork && MOONS[M.fork], r = loadRun('camp');
  const left = war.marks.find(m => m.moon === id), guard = (war.guard[id] || []).map(f => f.name);
  let h = `<div class="eyebrow">${esc(M.place)}${STATE[k] ? ' · ' + STATE[k] : ''}</div><h2>${esc(M.name)}</h2><p class="story">${esc(M.text)}</p>`;
  if (rec && left) {
    h += `<div class="rulebox"><b>${esc(left.name)}</b>${esc(left.text)}</div>`;
    if (guard.length) h += `<p class="dimline">On guard here: ${guard.map(esc).join(', ')}.</p>`;
    const gone = war.gone.filter(g => g.moon === id); if (gone.length) h += `<p class="dimline warn">Lost here: ${gone.map(g => esc(g.name)).join(', ')}.</p>`;
  } else if (!M.lost) {
    if (can) h += `<p class="fork">${esc(FORK)}</p>`;
    h += line('Its rule', M.rule.name, M.rule.text) + (M.boss ? line('Last wave', '', M.boss + ' leads it.') : '') + (M.hazard ? line('Expect', '', M.hazard + '.') : '');
    if (M.held) h += line('Hold it', M.held.name, M.held.text, 'good');
    if (M.scarred) h += line('Half hold it', M.scarred.name, M.scarred.text);
    if (M.fell) h += line('Lose it', M.fell.name, M.fell.text, 'bad');
    if (other && !rec) h += line('Go to ' + other.name, M.left.name, M.left.text, 'bad');
  }
  if (war.now === id) h += r ? `<button class="primary" id="wPlay"><b>Continue · round ${r.phase === 'route' ? r.round + 1 : r.round} of ${r.camp.rounds} →</b></button>` : `<button class="primary" id="wPlay"><b>Sail for ${esc(M.name)} →</b></button>`;
  else if (can) h += M.play ? `<button class="primary" id="wSail"><b>Sail for ${esc(M.name)} →</b></button>` : `<button class="primary" disabled><b>Still being built</b></button><p class="dimline">Iapetus is the first moon finished. The fleet waits here, and the war is saved.</p>`;
  if (war.marks.length && (can || war.now === id)) h += `<div class="sect">What the war has left you</div>${war.marks.map(m => line(MOONS[m.moon].name, m.name, m.text, m.good ? 'good' : 'bad')).join('')}`;
  return h;
}
function bindPanel(id) {
  if ($('wPlay')) $('wPlay').onclick = () => { host.play('tap'); begin(); };
  if ($('wSail')) $('wSail').onclick = () => { host.play('gate'); war = War.sail(war, id); save(); map(id); };
}
async function begin() {
  const r = loadRun('camp'), id = war.now;
  await setMoon(host.view, id);
  close();
  if (r && r.moon === id) host.startRun('play', r.seed, r.level, r); else host.startRun('play', War.seedFor(war, id), war.level, null, War.runExtras(war, id));
}
// Called as any run starts, so a plain run is back at Enceladus. False means wait and call again.
export function ready(id, again) { if (isMoon(id)) return true; setMoon(host.view, id || 'enceladus').then(again); return false; }

// ---------- the route across a moon ----------
const FACE = { soot: 'From the black half', snow: 'From the white half', any: 'Side unknown' };
const SIZE = s => (s.rest ? 'No fight' : s.last ? 'The last wave' : (s.wave || 1) > 1.12 ? 'Heavy wave' : (s.wave || 1) > 1 ? 'Larger wave' : 'Ordinary wave');
const GLYPH = { flux: '<path d="M13 3 6 13h5l-1 8 8-11h-5z"/>', part: '<path d="M4 9h5V4h6v5h5v6h-5v5H9v-5H4z"/>', ship: '<path d="M12 3l5 9-2 8H9l-2-8z"/>', stripe: '<path d="M4 14l8-6 8 6M4 19l8-6 8 6" fill="none" stroke-width="2.6"/>', energy: '<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4" fill="none" stroke-width="2.4"/>', mend: '<path d="M4 18a8 8 0 0 1 16 0z"/>', rest: '<path d="M8 5v14M16 5v14" fill="none" stroke-width="4"/>', last: '<circle cx="12" cy="12" r="7" fill="none" stroke-width="2.4"/><circle cx="12" cy="12" r="2.6"/>' };
const glyph = s => { const p = s.prize || {}; return `<svg viewBox="0 0 24 24" aria-hidden="true">${GLYPH[s.last ? 'last' : s.rest ? 'rest' : p.flux ? 'flux' : p.part ? 'part' : p.derelict || p.cruiser ? 'ship' : p.stripe ? 'stripe' : p.energy ? 'energy' : 'mend']}</svg>`; };
const rowY = r => 18 + (r - 1) * 13.4;
export function route(s) {
  const m = Camp.moonOf(s), here = s.camp.site, go = Camp.nextSites(s).map(x => x.id), all = Object.entries(m.sites), P = id => ({ x: m.sites[id].x, y: rowY(m.sites[id].row) });
  const live = new Set(), walk = id => { if (live.has(id)) return; live.add(id); m.sites[id].next.forEach(walk); }; walk(here);
  const paths = all.flatMap(([a, A]) => A.next.map(b => [bend(P(a), P(b), 0.05), s.camp.path.includes(a) && s.camp.path[s.camp.path.indexOf(a) + 1] === b ? 'done' : a === here ? 'go' : live.has(a) ? 'far' : 'cut']));
  const last = s.history.at(-1), pay = last && last.site && last.site.id === here && last.site.paid && last.site.prize ? last.site : null;
  frame('route', pic(s.moon + '-stage').replace('<img', '<img class="war-bg"') + `<span class="half l">Black half<small>Dodge +15%</small></span><span class="half r">White half<small>Fires 15% faster</small></span>` + lines(paths)
    + all.map(([id, x]) => `<button class="site ${id === here ? 'here' : s.camp.path.includes(id) ? 'past' : go.includes(id) ? 'can' : live.has(id) ? 'far' : 'cut'}${x.last ? ' last' : ''}" data-site="${id}" style="left:${x.x}%;top:${rowY(x.row)}%"><i>${glyph(x)}</i><span>${esc(x.name)}</span></button>`).join(''),
  '', `<button id="wBack" aria-label="Back to the title">←</button><div><b>${esc(MOONS[s.moon].name)}</b><small>${s.round} of ${s.camp.rounds} rounds done · Exposure ${s.exposure} · Colony ${s.colony.hp}</small></div>`);
  $('wBack').onclick = () => { host.play('tap'); close(); host.app.s = null; host.titleScreen(); };
  const show = id => { for (const b of el.querySelectorAll('.site')) b.classList.toggle('sel', b.dataset.site === id); panelTo(sitePanel(s, id, go.includes(id), pay)); if ($('wEnter')) $('wEnter').onclick = () => { host.play('gate'); host.takeRoute(id); }; };
  for (const b of el.querySelectorAll('.site')) b.onclick = () => { host.play('tab'); show(b.dataset.site); };
  show(go[0]);
}
function sitePanel(s, id, can, pay) {
  const x = Camp.siteOf(s, id), hz = x.field && hazardOf(x.field), prize = Camp.prizeText(x), hurt = s.fleet.filter(f => f.damaged).length, last = Camp.moonOf(s).late * (s.camp.rests);
  return `<div class="eyebrow">${can ? 'Round ' + (s.round + 1) + ' · choose the way' : id === s.camp.site ? 'You are here' : s.camp.path.includes(id) ? 'Behind you' : 'Further on'}</div><h2>${esc(x.name)}</h2><p class="story">${esc(x.text)}</p>
    <div class="facts"><span>${SIZE(x)}</span>${x.rest ? '' : `<span class="${x.face}">${FACE[x.face]}</span>`}${hz ? `<span class="hz">${esc(hz)}</span>` : ''}</div>
    ${x.rest ? line('Rest here', '', Camp.restText(s).join('. ') + '.', 'good') : prize ? line('Stop it', '', prize + '.', 'good') : ''}
    ${x.last ? line('Hold it', '', 'Stop this wave and keep half the colony’s hull, and the moon is held. Do only one of those and it is scarred. Do neither and it falls.') + (last ? line('You rested', '', 'This wave is bigger because you waited.', 'bad') : '') : ''}
    ${can ? `<button class="primary" id="wEnter"><b>${x.rest ? 'Rest here' : 'Take the fleet there'} →</b></button>` : ''}
    ${hurt ? `<p class="dimline warn">${hurt} damaged ship${hurt === 1 ? '' : 's'}. A damaged ship that is destroyed again does not come back.</p>` : ''}`;
}
export const restLine = () => REST_LINES[0];

// ---------- during a run ----------
const chev = n => '▲'.repeat(n);
export const stripes = f => (f.rank ? `<span class="stripes" title="${f.rank} stripe${f.rank === 1 ? '' : 's'}">${chev(f.rank)}</span>` : '');
export function strip(s) {
  if (!s.camp) return '';
  const x = Camp.siteOf(s);
  return `<button class="doc t2" data-strange="moon"><i style="background:${x.face === 'soot' ? '#5a4236' : x.face === 'snow' ? '#e9e2d0' : 'linear-gradient(90deg,#5a4236 50%,#e9e2d0 50%)'}"></i>${esc(x.name)}</button>`;
}
export function sheet(s) {
  const x = Camp.siteOf(s), M = MOONS[s.moon], hz = x.field && hazardOf(x.field), p = Camp.prizeText(x);
  return `<div class="eyebrow">${esc(M.name)} · round ${s.round} of ${s.camp.rounds}</div><h2>${esc(x.name)}</h2><div class="roleline">${esc(x.text)}</div>
    <div class="rulebox"><b>${esc(M.rule.name)}</b>${esc(M.rule.text)}</div>
    <div class="roleline">${x.face === 'any' ? 'Nobody knows which half this wave is coming from.' : 'The main wave is coming in over the ' + (x.face === 'soot' ? 'black' : 'white') + ' half.'}${hz ? ' ' + esc(hz) + '.' : ''}${p ? ' Stop it: ' + esc(p) + '.' : ''}</div>
    <div class="roleline">A damaged ship that is destroyed again on this moon is gone for the rest of the war.</div>`;
}
export const siteName = s => (s.camp ? Camp.siteOf(s).name : null);
export const risk = (s, f) => (s.phase === 'prep' && Camp.atRisk(s, f) ? '<div class="note" style="color:var(--warn)">Damaged and on the line. If it is destroyed in this fight, it is gone for the rest of the war. Repair it, or pull it to reserve.</div>' : '');
export const placeHint = s => (s.camp ? ' · black half dodges, white half fires faster' : '');
export function reportNote(e) {
  let h = '';
  if (e.gone) h += `<p class="goneline">${e.gone.map(esc).join(' and ')} ${e.gone.length === 1 ? 'was' : 'were'} already damaged, and will not be coming back.</p>`;
  if (e.site && e.site.prize) h += `<p style="color:${e.site.paid ? 'var(--cool)' : 'var(--fog)'}">${e.site.paid ? 'You keep what was here: ' + esc(e.site.prize) + (e.site.got ? ' (' + esc(e.site.got) + ')' : '') + '.' : 'What was here went with the wave.'}</p>`;
  return h;
}

// ---------- the end of a moon ----------
// The finished run waits in the war until the player has chosen who sails on.
export function finished(s) { war.pending = s; save(); clearRun('camp'); moonEnd(s); }
function moonEnd(s) {
  const how = outcome(s), T = MOON_ENDINGS[s.moon][how], M = MOONS[s.moon], mark = M[how], last = s.history.at(-1), wins = s.history.filter(h => h.result === 'win').length;
  const boss = last && last.boss && last.boss.down ? bossText(last.boss.id).end : '', good = how === 'held' || how === 'scarred', flags = Object.keys((s.story && s.story.flags) || {}).map(f => FLAG_ENDS[f]).filter(Boolean);
  const list = War.survivors(s), pick = new Set(list.filter(f => !f.damaged).slice(0, War.CARRY).map(f => f.uid)); for (const f of list) if (pick.size < War.CARRY) pick.add(f.uid);
  host.app.mode = 'title'; host.sound('map'); close();
  host.showModal(`${host.scene(T.scene)}<div class="eyebrow">${esc(M.name)} · ${STATE[how] || 'Lost'}</div><h1 class="${good ? 'win' : 'loss'}">${esc(T.title)}</h1>
    <p class="story">${esc(T.text)}</p>${boss ? `<p class="story">${esc(boss)}</p>` : ''}
    <div class="tally"><div><b class="${good ? 'cool' : 'warn'}">${wins}/${s.history.length}</b><small>Waves stopped</small></div><div><b class="gold">${s.colony.hp}</b><small>Colony</small></div><div><b class="${s.exposure >= 70 ? 'warn' : ''}">${s.exposure}</b><small>Exposure</small></div></div>
    ${last && last.gone ? reportNote({ gone: last.gone }) : ''}
    ${mark ? `<div class="rulebox ${how === 'fell' ? 'bad' : ''}"><b>${esc(mark.name)}</b>${esc(mark.text)}</div><p>This lasts for the rest of the war.</p>` : ''}
    ${s.camp.gone.length ? `<div class="sect">Did not come back</div><p class="news">${s.camp.gone.map(g => esc(g.name) + ', at ' + esc(Camp.siteOf(s, g.site).name)).join('. ')}.</p>` : ''}
    ${flags.length ? `<div class="sect">Elsewhere</div>${flags.map(f => `<p class="news">${esc(f)}</p>`).join('')}` : ''}
    ${how === 'found' ? `<div class="opts"><button class="primary" id="wAgain"><b>Remember it differently →</b></button><button class="outline" id="wLeave"><b>Return to title</b></button></div><p>You go back to the first watch on ${esc(M.name)}. The fights will not be the same ones.</p>`
    : `<div class="sect">Who sails on</div><p>Choose up to ${War.CARRY}. They keep their refits and stripes, and are repaired on the way. ${how === 'fell' ? '<b class="warnt">Whoever stays is lost with the moon.</b>' : 'The rest stay here on guard, and come back for the last fight at Enceladus.'} Half your Exposure fades on the way.</p>
      <div class="carry">${list.map(f => `<button data-carry="${f.uid}" aria-pressed="false"><img src="${host.thumb(f.hull)}" alt=""><span><b>${esc(f.name)}${stripes(f)}</b><small>${HULLS[f.hull].name}${f.refits.length ? ' · ' + f.refits.map(r => REFITS[r].name).join(', ') : ''} · ${f.dealt} damage done</small></span><em></em></button>`).join('')}</div>
      <div class="opts"><button class="primary" id="wOn"><b></b></button></div>`}`);
  const paint = () => { for (const b of document.querySelectorAll('[data-carry]')) { const on = pick.has(+b.dataset.carry); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.querySelector('em').textContent = on ? 'Sails' : how === 'fell' ? 'Left' : 'Guards'; } if ($('wOn')) $('wOn').firstChild.textContent = pick.size ? 'Sail on with ' + pick.size + ' →' : 'Sail on alone →'; };
  for (const b of document.querySelectorAll('[data-carry]')) b.onclick = () => { const u = +b.dataset.carry; if (pick.has(u)) pick.delete(u); else if (pick.size < War.CARRY) pick.add(u); else return host.toast('Three at most. Tap one to leave it here.'); host.play('tap'); paint(); };
  paint();
  if ($('wOn')) $('wOn').onclick = () => { host.play('gate'); war = War.finishMoon(war, s, [...pick]); delete war.pending; save(); host.app.s = null; host.closeModal(); map(); };
  if ($('wAgain')) $('wAgain').onclick = () => { host.play('tap'); war.tries = (war.tries || 0) + 1; delete war.pending; save(); host.closeModal(); begin(); };
  if ($('wLeave')) $('wLeave').onclick = () => { war.tries = (war.tries || 0) + 1; delete war.pending; save(); host.app.s = null; host.titleScreen(); };
}
export const warNow = () => war;
