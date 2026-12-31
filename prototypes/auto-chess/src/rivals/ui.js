// The screens for the reserve list: the ranking, each rival's file, building a
// fleet, the result, and fleet codes for fighting a friend. main.js calls in here.
// SHIPPED takes the whole thing out of the game.
import { HULLS, REFITS, ROLES, ROLE_ORDER, POWERS } from '../data.js';
import { hashStr, rng } from '../sim.js';
import { SHIP, BUDGET, SHIPS, turned } from './duel.js';
import { cellPos } from '../geo.js';
import { PEOPLE, INTRO, TOP, say } from './people.js';
import * as Ladder from './ladder.js';
import * as Draft from './draft.js';
import { randomFleet } from './breed.js';
import { encode, decode, cleanName } from './code.js';

export const SHIPPED = true;
const KEY = 'orbit-ac-rivals', $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
let L = Ladder.mend(read()), host = null, role = 'all';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch { /* private window: keep it for this visit */ } };
// h: { app, view, showModal, closeModal, toast, refresh, titleScreen, play, startDuel, thumb, damageBars }
export const connect = h => { host = h; };
const { YOU, REACH } = Ladder, last = () => L.order.length;
const nameOf = id => (id === YOU ? 'You' : PEOPLE[id].name);
const places = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth'];
const place = n => places[n] || n + 'th';

// ---------- title ----------
export const titleRow = () => (SHIPPED ? `<div class="trio extras"><button id="tRivals"><span>Rivals</span><small>${L.call ? esc(nameOf(L.call)) + ' has called you out' : L.duels ? 'You are ' + place(Ladder.rankOf(L)) + ' of ' + last() : 'Thirteen other minds want your job'}</small></button></div>` : '');
export function bindTitle() { if ($('tRivals')) $('tRivals').onclick = () => { host.play('tap'); open(); }; }
// A link that carries a fleet opens straight on it.
export function fromHash(hash) {
  const m = SHIPPED && /#fleet-(.+)$/.exec(hash);
  if (!m) return false;
  let t = m[1]; try { t = decodeURIComponent(t); } catch { /* as it came */ }
  friendScreen(t); return true;
}
export function open() {
  if (L.duels || L.met) return listScreen();
  host.showModal(`<div class="eyebrow">${esc(INTRO.eyebrow)}</div><h1>${esc(INTRO.title)}</h1>${INTRO.text.map(p => `<p class="story">${esc(p)}</p>`).join('')}
    <div class="opts"><button class="primary" id="rvGo"><b>${esc(INTRO.button)}</b></button><button id="rvBack"><b>Back</b></button></div>`);
  $('rvGo').onclick = () => { L.met = 1; save(); host.play('tap'); listScreen(); };
  $('rvBack').onclick = host.titleScreen;
}

// ---------- the list ----------
const pips = n => (n ? `<span class="rv-grudge" aria-label="Grudge ${n} of 3">${'●'.repeat(n)}${'○'.repeat(3 - n)}</span>` : '');
function row(id) {
  const n = Ladder.rankOf(L, id), a = L.at[id], t = id === YOU ? '' : Ladder.terms(L, id);
  if (id === YOU) return `<div class="rv-row you"><b>${n}</b><i></i><span><strong>You</strong><small>${L.duels ? 'Best place: ' + place(L.best) : 'Not yet tested'}</small></span></div>`;
  const slim = t === 'far' || t === 'wait', note = slim ? PEOPLE[id].job : { call: 'Has called you out', climb: 'Within reach', practice: 'Practice' }[t];
  return `<button class="rv-row ${t}" data-rival="${id}" style="--p:${PEOPLE[id].paint}"><b>${n}</b><i></i><span><strong>${esc(PEOPLE[id].name)}</strong>${slim ? '' : `<small>${esc(PEOPLE[id].job)}${a && a.won + a.lost ? ' · <span style="white-space:nowrap">you ' + a.lost + ', it ' + a.won + '</span>' : ''}</small>`}</span><em>${pips(a ? a.grudge : 0)}${esc(note)}</em></button>`;
}
export function listScreen() {
  work();
  const c = L.call;
  host.showModal(`<div class="eyebrow">The lunar vault · sealed annex</div><h1>The reserve list</h1>
    ${c ? `<div class="rv-call" style="--p:${PEOPLE[c].paint}"><b>${esc(nameOf(c))} has called you out</b><p class="voice">${esc(say(c, 'callout'))}</p><p>Beat it and the grudge is over. Lose and it takes your place.</p>
      <div class="opts"><button class="primary" id="rvAns"><b>Answer it →</b></button><button id="rvDown"><span class="opt-txt"><b>Stand down</b><small>It takes ${place(Ladder.rankOf(L))} place, and drops the grudge</small></span></button></div></div>`
      : `<p>${Ladder.rankOf(L) === 1 ? 'You hold first place. The others are still working.' : `Beat a mind up to ${REACH} places above you and you take its place.`} Everyone gets ${BUDGET} Flux and up to ${SHIPS} ships. Nothing here touches your runs.</p>`}
    <div class="rv-list">${L.order.map(row).join('')}</div>
    ${L.news.length ? `<div class="sect">Elsewhere on the list</div>${L.news.map(t => `<p class="news">${esc(t)}</p>`).join('')}` : ''}
    <div class="opts"><button id="rvFriend"><span class="opt-txt"><b>Fight a friend’s fleet</b><small>Swap fleet codes. No account needed</small></span></button><button id="rvBack"><b>Back</b></button></div>`);
  for (const b of document.querySelectorAll('[data-rival]')) b.onclick = () => { host.play('tap'); fileScreen(b.dataset.rival); };
  if (c) {
    $('rvAns').onclick = () => prepare(c);
    $('rvDown').onclick = () => { const id = Ladder.standDown(L); note(`${nameOf(id)} took ${place(Ladder.rankOf(L, id))} place when you stood down.`); save(); host.play('tap'); listScreen(); };
  }
  $('rvFriend').onclick = () => { host.play('tap'); friendScreen(); };
  $('rvBack').onclick = host.titleScreen;
}
const note = t => { L.news = [t, ...L.news].slice(0, 3); };

const shipRow = (x, i) => { const v = SHIP[x.id]; return `<div class="rv-ship"><img src="${host.thumb(v.hull)}" alt="${esc(HULLS[v.hull].name)}"><span><b>${esc(v.name)}</b><small>${HULLS[v.hull].name} · ${v.roles.map(r => ROLES[r].name).join(', ')}${x.refits.length ? ' · ' + x.refits.map(k => REFITS[k].name).join(', ') : ''}</small></span></div>`; };
function fileScreen(id) {
  const P = PEOPLE[id], a = Ladder.stand(L, id), t = Ladder.terms(L, id), met = a.won + a.lost > 0;
  const quote = a.grudge ? say(id, 'grudge', a.ship) : met ? say(id, a.lastWon ? 'win' : 'meet') : P.meet;
  const why = { climb: `Win and you take ${place(Ladder.rankOf(L, id))} place.`, practice: 'Practice: no places change hands.', call: 'It called you out. Lose and it takes your place.', far: `Too far above you. You can challenge minds up to ${REACH} places up.`, wait: L.call ? `Answer ${nameOf(L.call)} first.` : '' }[t];
  host.showModal(`<div class="rv-file" style="--p:${P.paint}"><div class="eyebrow">${place(Ladder.rankOf(L, id))} place · ${esc(P.job)}</div><h1>${esc(P.name)}</h1>
    <p>${esc(P.way)}</p><p class="voice"><b>${esc(P.name)}</b>${esc(quote)}</p>
    ${a.grudge ? `<div class="rulebox"><b>Grudge ${pips(a.grudge)}</b>It has studied the fleet that beat it. ${esc(a.told ? Ladder.changeText(a.told) : 'It is still working.')}</div>` : ''}
    <div class="sect">${met ? 'Its fleet when you last fought' : 'Its fleet'}</div>
    ${met && a.seen ? a.seen.map(shipRow).join('') : `<p>Unknown until you have fought it. Its flagship is said to be a ${HULLS[SHIP[flag(Ladder.rivalFleet(id, L)).id].hull].name}.</p>`}
    <p class="planline">${esc(why)}</p>
    <div class="opts"><button class="primary" id="rvFight" ${t === 'far' || t === 'wait' ? 'disabled' : ''}><b>Ready a fleet →</b></button><button id="rvBack"><b>Back to the list</b></button></div></div>`);
  $('rvFight').onclick = () => prepare(id);
  $('rvBack').onclick = listScreen;
}
const flag = f => f.slice().sort((a, b) => HULLS[SHIP[b.id].hull].points - HULLS[SHIP[a.id].hull].points)[0];

// ---------- building a fleet ----------
function prepare(id) {
  const a = Ladder.stand(L, id);
  host.play('tap');
  // What stood where last time is shown on the board, unless it has moved since.
  begin({ id, name: PEOPLE[id].name, paint: PEOPLE[id].paint, theirs: Ladder.rivalFleet(id, L), seen: a.seen, grudge: a.grudge });
}
const begin = foe => host.startDuel(Draft.newDraft(L.fleet, foe, hashStr((foe.id || foe.name) + ':' + L.duels)));
const fleetNow = s => Draft.fleetOf(s);
// The board during a duel: called at the end of main's refresh.
export function dress(s) {
  const on = !!(s && s.duel);
  document.body.classList.toggle('dueling', on);
  host.view.showColony(!on);
  if (!on) { document.querySelector('#tabs [data-tab=hunter]').textContent = 'Hunter'; return; }
  const prep = s.phase === 'prep', d = s.duel, tab = k => document.querySelector(`#tabs [data-tab=${k}]`);
  if (prep) { const f = fleetNow(s); if (f.length || L.fleet) { L.fleet = f.length ? f : null; save(); } }
  $('capV').textContent = s.fleet.filter(f => f.placed).length + '/' + SHIPS;
  $('hunterLine').innerHTML = `<b>${esc(d.name)}</b>${esc(d.id ? (d.grudge ? Ladder.changeText(L.at[d.id].told) || 'It has been studying you.' : PEOPLE[d.id].way) : 'A fleet someone sent you. It fights the way they set it out.')}`;
  tab('hunter').textContent = 'Rival';
  tab('vault').textContent = 'Vault ' + s.vault.length;
  $('scanBtn').disabled = !prep || (s.fleet.length > 0 && s.flux < 2);
  $('scanBtn').textContent = s.fleet.length ? 'Fit out' : 'Suggest'; $('scanBtn').classList.remove('on');
  $('fightBtn').textContent = 'Duel →';
  let bar = $('duelRoles');
  if (!bar) { bar = document.createElement('div'); bar.id = 'duelRoles'; $('cardsRow').before(bar); bar.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { role = b.dataset.r; $('cards').scrollLeft = 0; host.refresh(); } }; }
  bar.style.display = prep && host.app.tab === 'vault' ? 'flex' : 'none';
  bar.innerHTML = ['all', ...ROLE_ORDER].map(r => `<button data-r="${r}" class="${r === role ? 'on' : ''}" aria-pressed="${r === role}">${r === 'all' ? 'All' : ROLES[r].name}</button>`).join('');
}
// The ships shown in the vault: what you can afford first, biggest first.
export const vaultList = (s, l) => l.filter(v => role === 'all' || v.roles.includes(role)).sort((a, b) => (HULLS[a.hull].cost > s.flux) - (HULLS[b.hull].cost > s.flux) || HULLS[b.hull].cost - HULLS[a.hull].cost);
export function rivalTab(s) {
  const d = s.duel;
  return `<div class="card intel-card"><div class="card-nm" style="color:${d.paint || 'var(--warn)'}">${esc(d.name)}</div><div class="hl">${d.seen ? 'Its fleet when you last fought.' : d.id ? 'You have not fought it. Its fleet is unknown.' : 'You will see it when it moves.'}</div></div>` +
    (d.seen || []).map(x => { const v = SHIP[x.id]; return `<div class="card" style="cursor:default"><div class="card-pic"><img src="${host.thumb(v.hull)}" alt="${esc(HULLS[v.hull].name)}"></div><div class="card-body"><div class="card-head"><span class="card-nm">${esc(v.name)}</span></div><div class="card-pwr">${v.roles.map(r => ROLES[r].name).join(' / ')}. ${esc(reword(POWERS[v.power] || ''))}${x.refits.length ? ' Fitted: ' + x.refits.map(k => REFITS[k].name).join(', ') + '.' : ''}</div></div></div>`; }).join('');
}
// Ship powers are written about the hunter. In a duel they mean the other fleet.
export const reword = t => t.replace(/([Hh])unter ship/g, (m, h) => (h === 'H' ? 'Enemy ship' : 'enemy ship')).replace(/\ba enemy ship/gi, m => (m[0] === 'A' ? 'An' : 'an') + ' enemy ship').replace(/the (hunter|wave)\b/g, 'the enemy');
// Where each of its ships stood last time, for the board.
export const ghosts = s => (s.phase === 'prep' && s.duel.seen ? s.duel.seen.map((x, i) => ({ key: 'h:g' + i, spec: { ...SHIP[x.id], refits: x.refits, rival: true, paint: s.duel.paint }, side: 1, pos: cellPos(x.shell, turned[x.cell]), hp: 1, maxHp: 1, visible: true, cloaked: true, ghost: true, alive: true, face: null, selected: false })) : []);
// The left button: a whole fleet when there is none, refits when there is.
export function help(s) {
  if (!s.fleet.length) { Draft.load(s, randomFleet('free', rng(hashStr('suggest:' + L.duels + ':' + (s.asked = (s.asked || 0) + 1))))); host.play('gate'); host.app.tab = 'fleet'; host.toast('A fair fleet, not a great one. Change what you like.'); }
  else { const n = Draft.fitOut(s); host.play(n ? 'fit' : 'deny'); host.toast(n ? n + (n === 1 ? ' refit' : ' refits') + ' fitted.' : 'Nothing left that fits.'); }
  host.refresh();
}
export const start = s => { const r = Draft.start(s); if (r.ok) { L.fleet = fleetNow(s); save(); for (const u of r.battle.units) if (u.side) u.paint = s.duel.paint; } return r; };
export const strip = (s, uid, k) => Draft.strip(s, uid, k);
export function menu(s, back) {
  host.showModal(`<div class="eyebrow">Duel · ${esc(s.duel.name)}</div><h1>Paused</h1><p>Your fleet is saved as you build it. Everything goes back for what it cost.</p>
    <div class="opts"><button class="primary" id="rvRes"><b>Resume →</b></button>${s.phase === 'prep' ? '<button id="rvClear"><span class="opt-txt"><b>Send every ship back</b><small>Start the fleet again</small></span></button>' : ''}<button id="rvLeave"><span class="opt-txt"><b>Leave the duel</b><small>${s.phase === 'fight' ? 'This one will not count' : 'Your fleet is kept'}</small></span></button></div>`);
  $('rvRes').onclick = back;
  if ($('rvClear')) $('rvClear').onclick = () => { Draft.load(s, []); host.app.tab = 'vault'; back(); host.refresh(); };
  $('rvLeave').onclick = () => leave(s.duel.id ? listScreen : () => friendScreen());
}
const leave = then => { host.endDuel(); then(); };

// ---------- the result ----------
export function finish(s, b) {
  const won = b.result === 'win', d = s.duel, list = sd => b.units.filter(u => u.side === sd).map(u => ({ name: u.name, dealt: Math.round(u.dealt), kills: u.kills, alive: u.alive })).sort((x, y) => y.dealt - x.dealt);
  const ours = list(0), theirs = list(1), down = l => l.filter(x => !x.alive).length, foe = fleetNow(s);
  let out = null, head = '';
  if (d.id) {
    out = Ladder.settle(L, d.id, won, d.theirs, ours[0] && ours[0].name);
    const a = L.at[d.id]; a.lastWon = !won;
    if (out.studies) L.todo = { id: d.id, foe };
    else if (!won) a.told = null;
    L.pend = { busy: d.id };
    save();
    head = `<p class="planline">${esc(out.kind === 'call' ? (won ? 'The grudge is settled. You keep ' + place(out.now) + ' place.' : nameOf(d.id) + ' takes ' + place(out.now - 1) + ' place. You are now ' + place(out.now) + '.')
      : out.now < out.was ? 'You are now ' + place(out.now) + ' on the list.' : out.kind === 'practice' ? 'Practice. No places changed hands.' : 'You stay ' + place(out.now) + '.')}${out.even ? ' It considers the two of you even.' : ''}</p>
      <p class="voice"><b>${esc(d.name)}</b>${esc(say(d.id, won ? 'lose' : 'win'))}</p>${out.studies ? `<div class="rulebox" id="rvStudy"><b>It is studying how you won ${pips(a.grudge)}</b><span>It has your fleet, ship by ship. Each loss to you fills a mark, up to three, and it studies harder with each one.</span><i class="rv-bar"><em></em></i></div>` : ''}`;
  }
  host.showModal(`<div class="rv-file" style="--p:${d.paint || 'var(--amber)'}"><div class="eyebrow">Duel · ${esc(d.name)}</div><h1 class="${won ? 'win' : 'loss'}">${won ? 'You win' : esc(d.name) + ' wins'}</h1><p>${esc(b.why)}.</p>${head}
    <div class="tally"><div><b class="cool">${down(theirs)}/${theirs.length}</b><small>Destroyed</small></div><div><b class="${down(ours) ? 'warn' : ''}">${down(ours)}/${ours.length}</b><small>Lost</small></div><div><b>${Math.round(b.tick / 10)}s</b><small>Duration</small></div></div>
    <div class="sect">Your fleet’s damage</div>${host.damageBars(ours)}<div class="sect">${esc(d.name)}</div>${host.damageBars(theirs)}
    <div class="opts"><button class="primary" id="rvNext"><b>${out && out.top ? 'Read the list →' : d.id ? 'Back to the list →' : 'Done →'}</b></button><button id="rvAgain"><span class="opt-txt"><b>${(L.call && d.id && L.call !== d.id) || (d.id && ['far', 'wait'].includes(Ladder.terms(L, d.id))) ? 'Choose another duel' : won ? 'Fight it again' : 'Change the fleet and try again'}</b></span></button></div></div>`);
  work();
  $('rvNext').onclick = () => leave(out && out.top ? topScreen : d.id ? listScreen : () => friendScreen());
  $('rvAgain').onclick = () => { const f = L.call && d.id && L.call !== d.id; host.endDuel(); if (f || (d.id && ['far', 'wait'].includes(Ladder.terms(L, d.id)))) return listScreen(); if (d.id) prepare(d.id); else { L.duels++; save(); begin({ ...d, seen: d.theirs }); } };
}
function topScreen() {
  host.showModal(`<div class="eyebrow">${esc(TOP.eyebrow)}</div><h1 class="win">${esc(TOP.title)}</h1><p class="story">${esc(TOP.text)}</p><div class="opts"><button class="primary" id="rvGo"><b>Continue →</b></button></div>`);
  $('rvGo').onclick = listScreen;
}
// Everything that takes thinking happens a little at a time, so the page never
// stalls. What is not finished is picked up the next time the list opens.
let job = null;
function work() {
  if (job || !(L.todo || L.pend)) return;
  const t = L.todo; let n = 0, all = 1;
  if (t) { all = 6 * Ladder.tries(L, t.id); job = Ladder.study(L, t.id, t.foe); } else job = [][Symbol.iterator]();
  const tick = () => {
    const t0 = performance.now();
    if (host.app.battle && !host.app.battle.over) return setTimeout(tick, 400); // never during a fight
    for (;;) {
      const r = job.next(); n++;
      if (r.done) { done(r.value); return; }
      if (performance.now() - t0 > 8) break;
    }
    const em = document.querySelector('#rvStudy em'); if (em) em.style.width = Math.min(100, Math.round(100 * n / all)) + '%';
    setTimeout(tick, 12);
  };
  const done = v => {
    if (t) { Ladder.learn(L, t.id, v); L.todo = null; const el = $('rvStudy'); if (el) el.innerHTML = `<b>It has finished ${pips(L.at[t.id].grudge)}</b>${esc(Ladder.changeText(v.changed))}`; }
    if (L.pend) {
      const e = Ladder.elsewhere(L, L.pend.busy); L.pend = null;
      if (e) note(e.moved ? `${nameOf(e.low)} beat ${nameOf(e.up)} and took ${place(e.rank)} place.` : `${nameOf(e.up)} held ${place(e.rank)} place against ${nameOf(e.low)}.`);
      Ladder.callOut(L);
    }
    job = null; save();
    if (document.querySelector('.rv-list')) listScreen();
  };
  setTimeout(tick, 300);
}

// ---------- fleet codes ----------
function friendScreen(given = '') {
  const mine = L.fleet && L.fleet.length ? L.fleet : null;
  host.showModal(`<div class="eyebrow">Fleet codes</div><h1>Fight a friend’s fleet</h1>
    <p>A code holds a whole fleet: its ships, their refits and where they stand. Paste theirs here.</p>
    <textarea id="rvIn" rows="2" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="A friend’s fleet code" placeholder="Paste a code or a link">${esc(given)}</textarea><p class="planline" id="rvMsg"></p>
    <div class="opts"><button class="primary" id="rvFight" disabled><b>Ready a fleet →</b></button></div>
    <div class="sect">Your fleet’s code</div>
    ${mine ? `<label class="setrow"><span><b>Call sign</b><small>Goes in the code, so use one you are happy to share</small></span><input id="rvName" maxlength="14" value="${esc(L.name)}" placeholder="UNNAMED" autocomplete="off"></label><textarea id="rvOut" rows="2" readonly aria-label="Your fleet code"></textarea>
      <div class="opts"><button id="rvCopy"><b>Copy the code</b></button><button id="rvLink"><b>Copy as a link</b></button></div>` : '<p>Build a fleet for any duel first. Its code will be here afterwards.</p>'}
    <div class="opts"><button id="rvBack"><b>Back to the list</b></button></div>`);
  let got = null;
  const look = () => { const t = $('rvIn').value.trim(); got = t ? decode(t) : null; $('rvFight').disabled = !(got && got.ok); $('rvMsg').textContent = !got ? '' : got.ok ? `${got.name}: ${got.fleet.length} ships, led by ${SHIP[flag(got.fleet).id].name}.` : got.msg; };
  $('rvIn').oninput = look; look();
  $('rvFight').onclick = () => { host.play('tap'); begin({ id: null, name: got.name, paint: '#8fb7d9', theirs: got.fleet, seen: null, grudge: 0 }); };
  if (mine) {
    const code = () => encode(mine, L.name), show = () => { $('rvOut').value = code(); };
    $('rvName').oninput = () => { L.name = cleanName($('rvName').value); save(); show(); };
    const copy = async (t, said) => { try { await navigator.clipboard.writeText(t); host.toast(said); } catch { $('rvOut').value = t; $('rvOut').focus(); $('rvOut').select(); host.toast('Press and hold the code to copy it.'); } };
    $('rvCopy').onclick = () => copy(code(), 'Code copied.');
    $('rvLink').onclick = () => copy(location.href.split('#')[0] + '#fleet-' + code(), 'Link copied.');
    show();
  }
  $('rvBack').onclick = () => { history.replaceState(null, '', location.pathname + location.search); L.met = 1; save(); listScreen(); };
}
export const debug = { list: () => L, set: x => { L = Ladder.mend(x); save(); }, busy: () => !!job, prepare, fileScreen, friendScreen };
