// Page controller: wires the run state, the battle sim, the 3D view and the HUD.
import { View } from './render.js';
import { BOARD, SHELL_R, LOW, HIGH, APPROACH, BEARINGS, cellPos, dot, dist, lineOfSight } from './geo.js';
import { HULLS, HULL_ORDER, ROLES, ROLE_ORDER, DOCTRINE, REFITS, REFIT_ORDER, POWERS, DERELICTS, RULES, VAULT_LEVEL_ROUND, repairCost, sendBackRefund, ATTACKS, DEFENCES, DEFENCE_ORDER, REINFORCE, COLONY, PLANS, planText, LEVELS, HUNTER_PATTERNS, HUNTER, PACK, packBonus, modelKey, lastRound } from './data.js';
import { UI_ASSETS } from 'virtual:ui-assets';
import { SCENE_KEYS } from 'virtual:art-keys';
import { asset } from './assets.js';
import { DESKS, DESK_ORDER, signatureOf, deskOf, deskCounts, deskTier, attackText, isMatched } from './ships.js';
import * as Boss from './replay/boss-fx.js';
import { DESK_CSS, lookOf, showSignature, showStatuses } from './sigfx.js';
import * as G from './game.js';
import * as Bot from './bot.js';
import { isOurs } from './rivals/duel.js';
import { step, shipStats, staticStats, paced, roleCounts, tierOf } from './sim.js';
import { sound } from './audio.js';
import { settings, saveSettings, saveRun, loadRun, clearRun, slotOf, records, recordRun, isTaught, teach } from './store.js';
import { Guide } from './guide.js';
import * as Story from './story.js';
import { keepNotes } from './hunter.js';
import { loadNotes, saveNotes, forget } from './dossier.js';
import * as Juice from './juice.js';
import { behindMoon } from './look.js';
import * as Replay from './replay/ui.js';
import * as Fields from './fields/ui.js';
import { FIELDS } from './fields/fields.js';
import * as Rivals from './rivals/ui.js';
import { chooseSector, sectorOf } from './replay/sectors.js';
import * as Chase from './chase.js';
import * as Orders from './orders-ui.js';
import { ORDER, ORDERS, ORDER_LIST } from './orders.js';
import * as Radio from './voice/radio.js';
import { loadVoices } from './voice/speech.js';
import * as War from './campaign/ui.js';
import * as Intro from './intro/film.js';
import { setMoon } from './campaign/view.js';

const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const view = new View($('view'));
view.buildColony(G.colonyDir(), G.DEFENCE_SITES);
Intro.connectIntro({ get app() { return app; }, view, settings, sound, banner: (...a) => banner(...a), buzz: ms => buzz(ms), keyOf: u => keyOf(u) });

const HULL_CODE = { corvette: 'COR', destroyer: 'DES', cruiser: 'CRU', battleship: 'BAT', titan: 'TIT' };
const shipPower = s => { const t = s ? POWERS[s.power || s.id] || '' : ''; return app.s && app.s.duel ? Rivals.reword(t) : t; };
const shipThumb = (hull, side = 0, pattern = null) => UI_ASSETS.thumbs[modelKey({ hull, pattern }, side)] || '';

// Short combat callouts & visual styles for every signature power (1970s muted instrument palette).
const P_COL = {
  amber:  { hex: 0xe6a64c, css: '#e6a64c' },
  teal:   { hex: 0x74bdb4, css: '#74bdb4' },
  violet: { hex: 0xb390ce, css: '#b390ce' },
  ochre:  { hex: 0xd67a42, css: '#d67a42' },
};
const POWER_META = {
  margin:      { short: 'GRAV HOLD',   style: 'tether', ...P_COL.amber },
  lien:        { short: 'CLAMP 6S',    style: 'tether', ...P_COL.amber },
  escrow:      { short: 'OVER-SCREEN', style: 'scan',   ...P_COL.teal },
  diligence:   { short: 'LOCK · PIN',  style: 'tether', ...P_COL.teal },
  ledger:      { short: 'DEEP VEIL',   style: 'veil',   ...P_COL.violet },
  copy:        { short: 'TRUE SHOT',   style: 'salvo',  ...P_COL.violet },
  tally:       { short: 'NINTH STROKE',  style: 'tether', ...P_COL.ochre },
  petty:       { short: '+1 FLUX',  style: 'shock', ...P_COL.ochre },
  under:       { short: 'COLONY WARD', style: 'shock',  ...P_COL.amber },
  receiver:    { short: 'BULWARK',     style: 'shock',  ...P_COL.amber },
  clause:      { short: 'PIN 2S',      style: 'tether', ...P_COL.amber },
  lost:        { short: 'GHOST HULL',  style: 'veil',   ...P_COL.violet },
  amort:       { short: 'ANCHOR LOCK', style: 'scan',   ...P_COL.teal },
  float:       { short: 'SURGE LOCK',  style: 'salvo',  ...P_COL.teal },
  hush:        { short: 'SILENT FIRE', style: 'veil',   ...P_COL.violet },
  bearer:      { short: 'LONE HULL',   style: 'shock',   ...P_COL.violet },
  opening:     { short: 'HIGH SCAN',   style: 'scan',   ...P_COL.teal },
  stamp:       { short: 'DEFLECT',     style: 'tether', ...P_COL.amber },
  silent:      { short: 'SLIP',        style: 'veil',   ...P_COL.violet },
  bid:         { short: 'COUNTER-PIN', style: 'tether', ...P_COL.ochre },
  audit:       { short: 'RECLOAK',     style: 'veil',   ...P_COL.violet },
  bylaw:       { short: 'TAUNT +40',   style: 'shock',  ...P_COL.amber },
  hold:        { short: 'DUAL LINE',   style: 'shock',  ...P_COL.teal },
  standing:    { short: 'HELD POST',   style: 'scan',   ...P_COL.teal },
  paper:       { short: 'CARGO MASK',  style: 'veil',   ...P_COL.teal },
  blind:       { short: 'JAM 3S',      style: 'tether', ...P_COL.violet },
  session:     { short: 'DOUBLE HIT',  style: 'salvo',  ...P_COL.violet },
  contingency: { short: 'TAKE POST',   style: 'shock',  ...P_COL.amber },
  sale:        { short: 'VETERAN',     style: 'salvo',  ...P_COL.ochre },
  hands:       { short: 'REFLECT',     style: 'tether', ...P_COL.violet },
  minute:      { short: 'ALL JAMMED',  style: 'tether',   ...P_COL.violet },
  bond:        { short: 'MOON PIERCE', style: 'tether', ...P_COL.teal },
  sovereign:   { short: 'BASTION +80', style: 'shock',  ...P_COL.amber },
  consol:      { short: 'ALL-TARGET',  style: 'salvo',  ...P_COL.amber },
  sealed:      { short: 'FALSE SHADE', style: 'veil',   ...P_COL.violet },
  notice:      { short: 'LEAP · ROOT', style: 'shock',  ...P_COL.ochre },
  handshake:   { short: 'PAYOUT +40',  style: 'shock',  ...P_COL.amber },
  leader:      { short: 'BAIT',        style: 'shock',  ...P_COL.amber },
  arrears:     { short: 'PILING ON',   style: 'tether', ...P_COL.teal },
  letter:      { short: '+1 FLUX',     style: 'veil',   ...P_COL.violet },
  grace:       { short: 'GRACE 3S',    style: 'shock',  ...P_COL.amber },
  moving:      { short: 'RUN-UP',      style: 'salvo',  ...P_COL.ochre },
  writeoff:    { short: 'TOTAL LOSS',  style: 'shock',  ...P_COL.ochre },
  compound:    { short: 'COMPOUNDING', style: 'salvo',  ...P_COL.teal },
  sunk:        { short: 'LONG AMBUSH', style: 'veil',   ...P_COL.violet },
  freight:     { short: 'FULL HULL',   style: 'shock',  ...P_COL.amber },
  lantern:     { short: 'DEEP SCAN',   style: 'scan',   ...P_COL.teal },
  widow:       { short: 'AVENGE ×2',   style: 'salvo',  ...P_COL.ochre },
  ash:         { short: 'PHASE VEIL',  style: 'veil',   ...P_COL.violet },
};

const app = {
  mode: 'title', s: null, battle: null, tab: 'vault', sel: null, placing: null, line: 'both',
  speed: 1, paused: false, acc: 0, watch: null, feed: [], lastFrame: performance.now(), touched: 0, manual: false, resultShown: false,
  blown: new Set(), intro: 0, outro: 0, slow: null, called: false, skipped: false,
  pend: new Map(), // damage in flight: hull bars drop when the shot lands, not when it is fired
  powerTags: [], powerLast: new Map(), powerTimers: [], powerTriggers: 0,
};

// ---------- helpers ----------
function roleChips(roles) {
  return '<div class="chips">' + roles.map(r => `<span class="chip" style="background:${ROLES[r].colour}">${ROLES[r].name}</span>`).join('') + '</div>';
}
function fitChips(fits) {
  return fits && fits.length ? '<div class="fits">' + fits.map(f => `<span class="fit">${esc(REFITS[f].name)}</span>`).join('') + '</div>' : '';
}
// Puts the toast in the first spot that is clear of a tip. A tip that has no
// room to spare wins, and the toast goes.
function placeToast() {
  const t = $('toast'), c = $('coach'), h = t.offsetHeight;
  if (!h) return;
  const tip = c.classList.contains('open') ? c.getBoundingClientRect() : null;
  const spots = [($('hint').textContent ? $('hint').getBoundingClientRect().bottom : $('topHud').offsetHeight) + 8, $('tray').getBoundingClientRect().top - h - 10];
  if (tip) spots.push(tip.bottom + 10, tip.top - h - 10);
  const y = spots.find(y => y > 50 && y + h < window.innerHeight - 50 && (!tip || y > tip.bottom + 4 || y + h < tip.top - 4));
  if (y === undefined) t.style.display = 'none'; else t.style.top = y + 'px';
}
function toast(msg) {
  if (!msg) return;
  const t = $('toast'); t.textContent = msg; t.style.display = 'block';
  placeToast();
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.style.display = 'none'; }, 2200);
}
function act(res, snd) { toast(res.msg); if (!res.ok) sound.play('deny'); else if (snd) sound.play(snd); refresh(); return res; }
// A duel borrows the board: no colony, no saving, its own result.
function startDuel(s) {
  $('banner').classList.remove('show');
  if (!view.loaded) { closeModal(); view.ready.then(() => startDuel(s)); return; }
  if (!War.ready(null, () => startDuel(s))) return; // duels are fought over Enceladus, whatever was on screen last
  stopWatch(); guide.stop();
  app.s = s; app.mode = 'duel'; setPaused(false); setSpeed(1); app.battle = null; app.sel = null; app.placing = null; app.feed = [];
  app.tab = s.fleet.length ? 'fleet' : 'vault'; app.line = 'both';
  closeModal(); closeSheet();
  sound.setMood('prep', 0.2);
  view.lookAtDir(G.approachDirOf(s), 0.3, -0.6);
  refresh();
}
// Nothing from one fight may hang over the next game.
function sweepSky() { app.pend.clear(); view.blast.clear(); clearPowerTags(); Juice.clearDamage(); }
function endDuel() { app.battle = null; app.s = null; app.mode = 'title'; app.menuPaused = false; setPaused(false); closeSheet(); sweepSky(); setGameChrome(false); Rivals.dress(null); sound.setMood('title'); $('feed').innerHTML = ''; }
const fleetShip = uid => app.s.fleet.find(f => f.uid === uid);
const lineOf = role => (role === 'lance' || role === 'harrier') ? 'high' : 'low';

// Deduplicated list of ships currently on offer in the vault (held first, then current offers).
function currentOffers(s) {
  const out = [];
  const seen = new Set();
  if (s.held) {
    const hv = s.vault.find(v => v.id === s.held);
    if (hv) { out.push(hv); seen.add(hv.id); }
  }
  for (const id of (s.offers || [])) {
    if (seen.has(id)) continue;
    const v = s.vault.find(x => x.id === id);
    if (v) { out.push(v); seen.add(v.id); }
  }
  return out;
}

function setGameChrome(visible) {
  $('topHud').style.display = visible ? 'flex' : 'none';
  if (!visible) {
    $('tray').style.display = 'none';
    $('fightBar').style.display = 'none';
    $('feed').style.display = 'none';
  }
}

// ---------- run lifecycle ----------
function seedFromHash() {
  const m = location.hash.match(/seed-(\d+)/);
  return m ? +m[1] : (Date.now() % 100000);
}
const levelFromHash = () => (location.hash.match(/-(calm|standard|relentless)\b/) || [])[1];
// x: the replay extras to play with. Left out, a shared address decides, then Settings.
function startRun(mode, seed, level, saved, x) {
  // The art may still be on its way: the opening screen holds until it is here.
  if (!view.loaded) { closeModal(); view.ready.then(() => startRun(mode, seed, level, saved, x)); return; }
  if (!War.ready(saved ? saved.moon : x && x.moon, () => startRun(mode, seed, level, saved, x))) return;
  stopWatch(); War.close(); Intro.stop();
  const shared = seed == null ? /seed-\d/.test(location.hash) : !!app.s && app.s.seed === seed;
  if (x === undefined) x = seed == null ? Replay.extrasFromHash(location.hash) : undefined;
  if (x === undefined) x = Replay.freshExtras();
  app.s = saved || G.newRun(seed ?? seedFromHash(), level || levelFromHash() || settings.level, x);
  // It remembers you, except in a shared or replayed run, which must play out the same.
  if (!saved && mode === 'play' && !shared && settings.remember !== false) G.meetAgain(app.s, loadNotes());
  // The daily is the same for everyone, so it ignores what this phone has read.
  if (!saved && !(x && x.daily)) Story.storyOf(app.s).told = Replay.toldLately();
  Radio.stopVoices(); sound.moon(app.s.moon && (app.s.moon.id || app.s.moon));
  app.mode = mode; setPaused(false); setSpeed(mode === 'watch' ? 2 : 1); app.battle = null; app.sel = null; app.placing = null; app.tab = 'vault'; app.feed = [];
  history.replaceState(null, '', app.s.camp ? location.pathname + location.search : '#seed-' + app.s.seed + (app.s.level === 'standard' ? '' : '-' + app.s.level) + (mode === 'watch' ? '-watch' : '') + Replay.hashTail(app.s.x));
  closeModal(); closeSheet();
  setGameChrome(true);
  view.cam.tYaw = 0.9; view.cam.tPitch = 0.3;
  if (app.s.phase === 'prep' && app.s.fleet.length) app.tab = 'fleet';
  sound.setMood('prep', app.s.exposure / 100);
  refresh();
  if (mode === 'watch') { guide.stop(); runWatch(); }
  else if (app.s.phase === 'salvage') debrief(app.s.history[app.s.history.length - 1]);
  else if (app.s.phase === 'route') War.route(app.s);
  else storyOpening(() => { storyMessage(); Replay.between(app.s); guide.start(); });
}

// ---------- story ----------
// A new run opens on something the Custodian remembers: the whole prologue the
// first time, one line of another ending after that.
function storyOpening(then) {
  const s = app.s;
  if (s.round !== 1 || (s.fleet.length && !s.camp) || s.history.length) return then();
  const o = Story.opening(s, !records().runs && !isTaught('prologue'));
  showModal(`${scene('room')}<div class="eyebrow">${esc(o.eyebrow)}</div><h1>${esc(o.title)}</h1>
    ${o.text.map(p => `<p class="story">${esc(p)}</p>`).join('')}
    <div class="opts"><button class="primary" id="stGo"><b>${esc(o.button)}</b></button></div>`);
  // The words come first and the pictures answer them.
  $('stGo').onclick = () => { const full = !isTaught('film'); teach('prologue'); sound.play('tap'); closeModal(); app.tab = 'vault'; refresh(); Intro.playOpening(s, full, () => { teach('film'); then(); }); };
}
// A message between fights. It waits for an answer.
function storyMessage() {
  const s = app.s;
  if (app.mode !== 'play' || settings.story === false) return;
  const d = Story.dispatchFor(s);
  if (!d) return;
  Replay.told(d.id);
  saveRun(s);
  showModal(`<div class="eyebrow">${esc(d.from)}</div><h1>${esc(d.title)}</h1>
    <p class="story">${esc(d.body)}</p>
    <div class="opts">${d.options.map((o, i) => `<button class="choice" data-answer="${i}" ${o.can ? '' : 'disabled'}><span class="opt-txt"><b>${esc(o.label)}</b><small>${esc(o.effect)}${o.why ? ' · ' + esc(o.why) : ''}</small></span></button>`).join('')}</div>`);
  for (const b of document.querySelectorAll('[data-answer]')) b.onclick = () => {
    const r = Story.answerDispatch(s, +b.dataset.answer);
    if (!r.ok) { sound.play('deny'); return toast(r.msg); }
    sound.play('tap');
    refresh();
    showModal(`<div class="eyebrow">${esc(d.from)}</div><h1>${esc(d.title)}</h1>
      <p class="story">${esc(r.after)}</p><p class="planline">${esc(r.effect)}</p>
      <div class="opts"><button class="primary" id="stDone"><b>Back to the fleet →</b></button></div>`);
    $('stDone').onclick = () => { closeModal(); refresh(); };
  };
}
// A painting across the top of a screen that matters.
// They arrive before the ships do, and no run starts until the ships are in.
for (const k of SCENE_KEYS) asset('scene-' + k).then(b64 => { if (b64) UI_ASSETS.scenes[k] = 'data:image/jpeg;base64,' + b64; });
const scene = k => `<div class="scene ${k}"><i style="background-image:url('${UI_ASSETS.scenes[k]}')"></i></div>`;
const said = v => `<p class="voice"><b>${esc(v.name)}</b>${esc(v.text)}</p>`;
const fileBlock = id => { const f = Story.shipFile(id); return f ? `<details class="file"><summary>Vault file</summary><small>Human paperwork, with the Custodian's notes</small><p>${esc(f)}</p></details>` : ''; };

// ---------- HUD ----------
function refresh() {
  const s = app.s;
  if (!s) return;
  const fight = s.phase === 'fight';
  const watching = app.mode === 'watch' && $('caption').style.display !== 'none';
  setGameChrome(true);

  $('top').style.display = fight ? 'none' : 'flex';
  $('fightTop').style.display = fight ? 'flex' : 'none';
  $('tray').style.display = fight ? 'none' : '';
  $('strip').style.display = fight ? 'none' : 'flex';
  $('hunterLine').style.display = watching ? 'none' : '';
  $('fightBar').style.display = fight ? 'flex' : 'none';
  $('feed').style.display = fight ? 'flex' : 'none';

  $('roundV').textContent = s.round + '/' + lastRound(s);
  $('fRound').textContent = s.round + '/' + lastRound(s);
  $('fExp').textContent = s.exposure + (fight && app.leak ? ' +' + app.leak : ''); $('fExp').parentNode.classList.toggle('hot', s.exposure >= 60); $('fExp').parentNode.style.display = s.duel ? 'none' : '';
  $('fluxV').textContent = s.flux;
  $('expV').textContent = s.exposure;
  $('expBar').style.width = s.exposure + '%';
  $('capV').textContent = G.deployed(s).length + '/' + G.cap(s);
  const en = G.energyLeft(s);
  $('energyV').textContent = s.phase !== 'prep' ? '–' : en + '/' + G.energyMax(s);
  $('colonyV').textContent = s.colony.hp;
  $('colonyV').style.color = s.colony.hp < COLONY.hp * 0.35 ? 'var(--warn)' : '';

  // Hunter intel line or scan result.
  const w = s.wave;
  if (app.mode === 'play' && ['prep', 'salvage', 'route'].includes(s.phase)) saveRun(s);
  let hl = '<b>Hunter</b>' + esc(w.voice || w.lines[0]);
  if (s.scanned) hl = `<b>${esc(PLANS[w.plan].name)}</b>${w.ships.length} ship${w.ships.length === 1 ? '' : 's'}, mainly from ${esc(BEARINGS[w.approach].name)}. ${esc(planText(w))}`;
  if (w.rare && !s.scanned) hl = Replay.hunterNote(s);
  else if (w.boss && !s.scanned) hl = '<b>Hunter</b>Main fleet inbound. If it gets through, that alone adds ' + G.lossBase(s, true) + ' Exposure. The colony’s bulkheads will not hold this time.';
  $('hunterLine').innerHTML = hl;
  for (const b of document.querySelectorAll('#lines button')) b.classList.toggle('on', b.dataset.line === app.line);

  // Compact doctrine telemetry strip.
  const counts = G.playerRoleCounts(s);
  $('doctrine').innerHTML = (counts.pack > 1 ? `<div class="doc t${packBonus(counts.pack) ? 2 : 0}" data-pack="1"><i style="background:var(--paper)"></i>Pack ${counts.pack}${packBonus(counts.pack) ? ' · +' + Math.round(100 * packBonus(counts.pack)) + '%' : ''}</div>` : '') + Fields.strip(s) + Replay.strip(s) + deskStrip(s, true) + ROLE_ORDER.map(r => {
    const t = tierOf(counts[r]);
    return `<div class="doc t${t}" data-role="${r}"><i style="background:${ROLES[r].colour}"></i>${ROLES[r].name} ${counts[r]}${t ? ' · ' + DOCTRINE[r][t].split(',')[0] : ''}</div>`;
  }).join('') + deskStrip(s, false);

  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === app.tab);
  const offers = currentOffers(s);
  document.querySelector('#tabs [data-tab=vault]').textContent = 'Vault ' + offers.length;
  document.querySelector('#tabs [data-tab=fleet]').textContent = 'Fleet ' + s.fleet.length;
  const hurt = s.colony.hp < COLONY.hp;
  const colTab = document.querySelector('#tabs [data-tab=colony]');
  colTab.textContent = 'Colony ' + s.defences.length + '/' + G.DEFENCE_SITES.length;
  colTab.style.color = hurt && s.colony.hp < COLONY.hp * 0.6 ? 'var(--warn)' : '';

  // Dedicated small New offer button beside the Vault ship cards.
  const showReroll = !s.duel && app.tab === 'vault' && s.phase === 'prep';
  $('rerollWrap').style.display = showReroll ? 'flex' : 'none';
  $('rerollBtn').disabled = !showReroll || s.flux < 1;

  renderCards(offers);
  $('scanBtn').textContent = s.scanned ? 'Scanned' : 'Scan · ' + RULES.scanEnergy;
  $('scanBtn').disabled = s.scanned || s.phase !== 'prep' || en < RULES.scanEnergy;
  $('scanBtn').classList.toggle('on', s.scanned);
  const alone = G.stranded(s);
  $('fightBtn').disabled = s.phase !== 'prep' || (!G.deployed(s).length && !alone);
  $('fightBtn').textContent = alone ? 'Hold out alone →' : s.wave.boss ? 'Final fight →' : 'Launch →';
  const fc = Bot.formCost(s);
  $('formBtn').innerHTML = 'Form up' + (fc > 0 ? ` · ${fc}` : ''); $('formBtn').setAttribute('aria-label', 'Form up' + (fc > 0 ? ', costs ' + fc + ' Energy' : ''));
  $('formBtn').disabled = s.phase !== 'prep' || !s.fleet.length;
  $('formBtn').classList.toggle('on', s.phase === 'prep' && s.fleet.some(f => !f.placed) && G.deployed(s).length < G.cap(s));
  updateHint();
  Rivals.dress(s);
  setSky(Replay.tintOf(s));
  view.setApproach(s.scanned || fight ? G.approachDirOf(s) : null, (s.scanned || fight) && w.pincer != null ? BEARINGS[w.pincer].dir : null);
  if (app.sheetFor) openSheet(app.sheetFor, true);
  placeToast(); // the hint and the intel line above it may have changed size
}

// Desks with a deployed ship. The ones paying out go in front of the roles, where a phone shows them.
function deskStrip(s, paying) {
  const c = deskCounts(G.deployed(s));
  return DESK_ORDER.filter(d => c[d] && (deskTier(c[d]) > 0) === paying).sort((a, b) => c[b] - c[a])
    .map(d => `<div class="doc t${deskTier(c[d])}" data-desk="${d}"><i class="desk" style="background:${DESK_CSS[d]}"></i>${DESKS[d].name} ${c[d]}${c[d] < 3 ? '/' + (c[d] + 1) : ''}</div>`).join('');
}
// The line above a ship's power on its card: its desk, lit when the fleet already has one.
function deskTag(ship) {
  const d = deskOf(ship), mates = app.s.fleet.filter(f => f.id !== ship.id && deskOf(f) === d).length;
  return d ? `<div class="card-desk ${mates ? 'on' : ''}"><i style="background:${DESK_CSS[d]}"></i>${DESKS[d].name}</div>` : '';
}

function updateHint() {
  const s = app.s;
  let h = '';
  if (s.phase === 'prep' && app.placing) {
    const f = fleetShip(app.placing);
    if (f) {
      const c = G.moveCost(f);
      if (!f.placed && G.deployed(s).length >= G.cap(s)) h = 'Fleet is full (' + G.cap(s) + '). Tap a ship to swap ' + f.name + ' in';
      else h = 'Tap a cell for ' + f.name + ' (' + (lineOf(f.roles[0]) === 'low' ? 'low orbit' : 'high orbit') +
        (c ? ' · ' + c + ' Energy' : ' · free') + ')' + War.placeHint(s);
    }
  }
  $('hint').textContent = h;
}

function shipCard(f) {
  const where = f.placed ? (f.placed.shell === LOW ? 'Low' : 'High') : 'Reserve';
  const ranged = G.isRanged(app.s, f);
  const badgeCls = ranged || f.damaged ? 'bad' : f.placed ? (f.placed.shell === LOW ? 'low' : 'high') : '';
  const badgeTxt = ranged ? (f.damaged ? 'Ranged, hurt' : 'Ranged · ' + where) : f.damaged ? (f.placed ? 'Damaged · ' : 'Hurt · ') + where : where;
  const pwr = shipPower(f) || ATTACKS[f.hull].name;
  return `<button class="card ${app.sel === 'f' + f.uid || app.placing === f.uid ? 'sel' : ''}" data-uid="${f.uid}">
    <div class="card-pic">
      <img src="${shipThumb(f.hull, 0)}" alt="${esc(HULLS[f.hull].name)}">
      <span class="card-badge ${badgeCls}">${badgeTxt}${War.stripes(f)}</span>
      ${!f.fresh && f.placed ? `<span class="card-cost mv" style="color:var(--cool)">Move ${G.moveCost(f)}</span>` : ''}
    </div>
    <div class="card-body">
      <div class="card-head"><span class="card-nm">${esc(f.name)}</span><span class="card-cls">${HULL_CODE[f.hull]}</span></div>
      ${deskTag(f)}<div class="card-pwr">${esc(pwr)}</div>
    </div>
  </button>`;
}

function vaultCard(v) {
  const open = G.vaultOpen(app.s, v);
  const held = app.s.held === v.id;
  const pwr = shipPower(v) || ATTACKS[v.hull].name;
  return `<button class="card ${open ? '' : 'locked'} ${app.sel === 'v' + v.id ? 'sel' : ''}" data-vault="${v.id}">
    <div class="card-pic">
      <img src="${shipThumb(v.hull, 0)}" alt="${esc(HULLS[v.hull].name)}">
      ${held ? '<span class="card-badge held">Held</span>' : (!open ? `<span class="card-badge">Rnd ${G.levelRound(app.s, v.level)}</span>` : '')}
      <span class="card-cost">${HULLS[v.hull].cost} Flux</span>
    </div>
    <div class="card-body">
      <div class="card-head"><span class="card-nm">${esc(v.name)}</span><span class="card-cls">${HULL_CODE[v.hull]}</span></div>
      ${deskTag(v)}<div class="card-pwr">${esc(pwr)}</div>
    </div>
  </button>`;
}

const GROUP_TAG = { pincer: () => 'Far side', feint: () => 'Decoy', reserve: () => 'Second wave', listen: () => 'Listening', main: w => (w.arriveS ? 'Main force, later' : '') };
const patternNote = w => {
  const n = (HUNTER_PATTERNS[w.pattern] || {}).note || '';
  return loudSky() && /cloak/i.test(n) ? 'It usually hides in a cloak. Nothing can cloak under this sky.' : n;
};
const loudSky = () => !!app.s && sectorOf(app.s) === 'loud';
function hunterCard(w, i) {
  const roles = w.roles.map(r => ROLES[r].name).join(' / ');
  return `<button class="card hunter-card" data-hunter="${i}">
    <div class="card-pic">
      <img src="${shipThumb(w.hull, 1, w.pattern)}" alt="Hunter ${esc(HULLS[w.hull].name)}">
      ${GROUP_TAG[w.group](w) ? `<span class="card-badge bad">${GROUP_TAG[w.group](w)}</span>` : ''}
    </div>
    <div class="card-body">
      <div class="card-head"><span class="card-nm">${esc(w.name)}</span><span class="card-cls">${HULL_CODE[w.hull]}</span></div>
      <div class="card-pwr">${esc(roles)}. ${esc(patternNote(w) || ATTACKS[w.hull].blurb)}</div>
    </div>
  </button>`;
}

function renderCards(offers) {
  const s = app.s, el = $('cards');
  let html = '';
  if (app.tab === 'fleet') {
    html = s.fleet.length ? s.fleet.map(shipCard).join('') : '<div class="empty">No ships yet. Open the vault.</div>';
    if (s.parts.length) html += `<div class="card info-card" style="cursor:default"><div class="card-nm">Spare parts</div>${fitChips(s.parts)}<div class="hl">Fit from a ship's panel.</div></div>`;
  } else if (app.tab === 'vault') {
    if (s.duel) offers = Rivals.vaultList(s, offers);
    html = offers.length ? offers.map(vaultCard).join('') : '<div class="empty">No ships on offer.</div>';
  } else if (app.tab === 'colony') {
    const c = s.colony;
    html = `<button class="card colony-card" data-colony="1">
      <div class="card-nm" style="color:var(--amber)">The colony</div>
      <div class="hl" style="font-family:var(--mono);color:var(--paper)">${c.hp}/${COLONY.hp} HULL</div>
      <div class="ebar"><i style="width:${100 * c.hp / COLONY.hp}%"></i></div>
      <div class="hl">${c.known ? 'Known to the hunter.' : 'Unseen by the hunter.'}</div>
      <div class="tag">${c.hp < COLONY.hp ? 'Tap to patch' : 'Whole'}</div>
    </button>`;
    html += G.DEFENCE_SITES.map((_, i) => {
      const d = s.defences.find(x => x.site === i);
      return d
        ? `<button class="card info-card ${app.sel === 'd' + i ? 'sel' : ''}" data-site="${i}"><div class="card-nm">${esc(DEFENCES[d.type].name)}</div><div class="hl">Site ${i + 1}</div><div class="hl">${esc(DEFENCES[d.type].blurb || '')}</div></button>`
        : `<button class="card info-card ${app.sel === 'd' + i ? 'sel' : ''}" data-site="${i}"><div class="card-nm" style="color:var(--dim)">Empty site ${i + 1}</div><div class="hl">Colony perimeter</div><div class="tag">Tap to build</div></button>`;
    }).join('');
  } else if (s.duel) {
    html = Rivals.rivalTab(s);
  } else {
    html = '<div class="card intel-card"><div class="card-nm" style="color:var(--warn)">Hunter record</div>' +
      s.wave.lines.map(l => `<div class="hl">${esc(l)}</div>`).join('') + '</div>';
    html += s.scanned ? s.wave.ships.map(hunterCard).join('') : '<div class="empty">Scan to reveal wave contacts.</div>';
  }
  if (el.dataset.sig !== html) { const x = el.scrollLeft; el.innerHTML = html; el.dataset.sig = html; el.scrollLeft = x; }
  Juice.dressCards(el, { flux: s.flux, counts: G.playerRoleCounts(s),
    find: c => (c.dataset.vault ? s.vault.find(v => v.id === c.dataset.vault) : c.dataset.uid ? fleetShip(+c.dataset.uid) : c.dataset.hunter ? s.wave.ships[+c.dataset.hunter] : null) });
}

// ---------- detail sheet ----------
function powerPlate(ship) {
  const p = shipPower(ship);
  return p ? `<div class="power-box"><div class="ey">Ship power</div><p>${esc(p)}</p></div>` : '';
}
function attackLine(hull) { return `<div class="roleline"><b style="color:var(--amber)">${ATTACKS[hull].name}.</b> ${esc(ATTACKS[hull].blurb)}</div>`; }
// The ship's own attack, the refit that suits it, and its desk.
function signatureBlock(ship) {
  const g = signatureOf(ship);
  if (!g) return attackLine(ship.hull);
  const D = DESKS[g.desk], n = deskCounts(G.deployed(app.s).filter(f => f.id !== ship.id))[g.desk] + 1;
  return `<div class="roleline"><b style="color:var(--amber)">${esc(g.name)}.</b> ${esc(attackText(ship))}</div>
    <div class="roleline"><b style="color:var(--amber)">Matched refit: ${esc(REFITS[g.match].name)}.</b> ${isMatched(ship) ? 'Fitted, and counted above.' : esc(REFITS[g.match].blurb) + ' On this ship it also lifts the attack: ' + esc(attackText({ ...ship, refits: [g.match] }))}</div>
    <div class="roleline"><b style="color:${DESK_CSS[g.desk]}">${D.name} desk</b>, ${n} ${n === 1 ? 'ship' : 'ships'} counting this one.<br><span class="${n === 2 ? 'lit' : ''}">Two: ${esc(D.tiers[1])}.</span><br><span class="${n >= 3 ? 'lit' : ''}">Three: ${esc(D.tiers[2])}.</span></div>`;
}
function statsGrid(st) {
  return `<div class="stats-grid">
    <div><span>Hull</span><b>${st.hp}</b></div>
    <div><span>Damage</span><b>${st.dmg}</b></div>
    <div><span>Range</span><b>${st.range}</b></div>
    <div><span>Fires</span><b>${st.everyS}s</b></div>
    <div><span>Move</span><b>${st.moveS}s</b></div>
    <div><span>Dodge</span><b>${Math.round(st.evasion * 100)}%</b></div>
    ${st.cloakS ? `<div><span>Cloak</span><b>${loudSky() ? 'None here' : st.cloakS + 's'}</b></div>` : ''}
    ${st.reveal ? `<div><span>Sees cloaks</span><b>${st.reveal}</b></div>` : ''}
  </div>`;
}
function rolesBlock(roles) {
  return roles.map((r, i) => `<div class="roleline"><b style="color:${ROLES[r].colour}">${ROLES[r].name}</b>${i ? ' (second role)' : ''}: ${esc(ROLES[r].blurb)}${r === 'harrier' ? ' Ignores the low-orbit screen.' : ''}</div>`).join('');
}

// Where a heavy last round's Exposure came from, for the final screen.
function lastSplit(s) {
  const h = s.history[s.history.length - 1];
  if (!h || h.result === 'win' || h.exposureDelta < 15) return '';
  const base = G.lossBase(s, h.round === lastRound(s));
  return `<div class="split"><span>Last round: ${base} for the breach, ${h.survivorPts * RULES.exposure.perSurvivorPoint} for hunter ships still flying, ${h.colonyExp} for colony damage${h.heard ? ', ' + h.heard + ' for the Listener' : ''}${h.gained < h.exposureDelta ? '. It stops at ' + RULES.exposure.max : ''}</span></div>`;
}
// A defence in numbers, the same ones the fight uses.
function defenceLine(type, reinforced) {
  const st = staticStats({ kind: 'defence', type, reinforced });
  return [st.hp + ' hull', st.dmg && st.dmg + ' damage every ' + st.everyS + 's, range ' + st.range, st.shield && 'soaks ' + st.shield, st.reveal && 'sees cloaks to ' + +st.reveal.toFixed(1)].filter(Boolean).join(' · ');
}
function openSheet(what, quiet) {
  const s = app.s, el = $('sheet');
  if (JSON.stringify(app.sheetFor) !== JSON.stringify(what)) { el.scrollTop = 0; if (!quiet) $('toast').style.display = 'none'; }
  app.sheetFor = what;
  const inFight = s.phase === 'fight';
  el.classList.toggle('fight-sheet', inFight);
  let html = '<button class="close" id="shClose" aria-label="Close">✕</button>';
  if (what.uid) {
    const f = fleetShip(what.uid);
    if (!f) return closeSheet();
    const bu = app.battle ? app.battle.units.find(u => u.uid === f.uid && !u.kind) : null;
    const st = bu ? { ...bu.st, hp: bu.maxHp } : G.cardStats(s, f);
    const slots = HULLS[f.hull].slots;
    const hpSub = bu ? ` · <span id="shHull">${Math.max(0, Math.round(bu.hp))}/${bu.maxHp}</span> hull` : (f.damaged ? ' · <span style="color:var(--warn)">Damaged (60% hull)</span>' : '');
    html += `<div class="sh-top">
        <img class="sh-thumb" src="${shipThumb(f.hull, 0)}" alt="${esc(HULLS[f.hull].name)}">
        <div>
          <h2>${esc(f.name)}${War.stripes(f)}</h2>
          <div class="sub">${signatureOf(f) ? signatureOf(f).job + ' · ' : ''}${HULLS[f.hull].name}${f.derelict ? ' · Derelict' : ''} · ${f.refits.length}/${slots} refits${hpSub}</div>
        </div>
      </div>
      ${powerPlate(f)}${f.rank ? `<div class="note">${War.stripes(f)} ${f.rank} stripe${f.rank === 1 ? '' : 's'}: ${f.rank * Chase.PCT}% more hull and damage.</div>` : ''}${War.risk(s, f)}`;
    const repair = `<button id="shRepair" ${!f.damaged || s.flux < repairCost(f.hull) ? 'disabled' : ''}><b>Repair <span class="c">${repairCost(f.hull)} Flux</span></b><small>${f.damaged ? 'Restore full hull' : 'Hull is whole'}</small></button>`;
    if (s.phase === 'prep') {
      if (f.power !== 'freight' && !s.duel && f.damaged) html += '<div class="row">' + repair + '</div>'; // what it needs most comes first
      html += '<div class="row" style="margin:6px 0">';
      const mc = G.moveCost(f), at = f.lastCell;
      const stuck = f.placed && at && at.cell === f.placed.cell && at.shell === f.placed.shell && mc > G.energyLeft(s);
      if (G.isRanged(s, f)) html += `</div><div class="note" style="color:var(--warn)">The hunter has the range of this cell. Its fire here cannot be dodged and hits ${Math.round((HUNTER.rangedMul - 1) * 100)}% harder.</div><div class="row">`;
      html += `<button class="primary" id="shPlace" ${stuck ? 'disabled' : ''}><b>${f.placed ? 'Move ship' : G.deployed(s).length >= G.cap(s) ? 'Swap in' : 'Place on sphere'} · ${mc ? mc + ' Energy' : 'Free'}</b><small>${lineOf(f.roles[0]) === 'low' ? 'Best in low orbit' : 'Best in high orbit'}${f.fresh ? ' · First placement is free' : ''}</small></button>`;
      if (f.placed) html += `<button id="shBench"><b>Pull to reserve</b><small>Sits this fight out</small></button>`;
      html += '</div>';
    }
    html += `${signatureBlock(f)}${rolesBlock(f.roles)}${statsGrid(st)}${said({ name: 'It says', text: Story.shipLine(f) })}<div class="note">${esc(f.note || '')}</div>${fileBlock(f.id)}`;
    if (s.phase === 'prep') {
      if (f.refits.length) html += '<div class="sect">Fitted</div>' + (s.duel ? '<div class="row">' + f.refits.map(k => `<button data-strip="${k}"><b>Take off ${esc(REFITS[k].name)} <span class="c">+${REFITS[k].cost} Flux</span></b><small>${esc(REFITS[k].blurb)}</small></button>`).join('') + '</div>' : fitChips(f.refits));
      if (f.refits.length < slots || !s.duel) { // the list keeps its shape, so a quick second tap can't land on another part
        const full = f.refits.length >= slots;
        html += `<div class="sect">${full ? 'Refit · no free slot' : 'Refit'}</div><div class="row">`;
        const own = (signatureOf(f) || {}).match;
        for (const k of [own, ...REFIT_ORDER.filter(x => x !== own)]) {
          const fitted = f.refits.includes(k);
          if (!k || (fitted && s.duel)) continue;
          const spare = !fitted && s.parts.includes(k);
          const c = REFITS[k].cost;
          html += `<button data-refit="${k}" data-free="${spare ? 1 : 0}" ${fitted || full || (!spare && s.flux < c) ? 'disabled' : ''}><b>${esc(REFITS[k].name)} <span class="c">${fitted ? 'Fitted' : spare ? 'Spare' : c + ' Flux'}</span></b><small>${k === own ? '<span class="own">Matched.</span> ' : REFITS[k].kind + ': '}${esc(REFITS[k].blurb)}</small></button>`;
        }
        html += '</div>';
      }
      html += '<div class="sect">Yard</div><div class="row">';
      if (f.power !== 'freight' && !s.duel && !f.damaged) html += repair;
      html += `<button id="shSend"><b>${f.derelict ? 'Scuttle' : 'Return to vault'} <span class="c">+${s.duel ? HULLS[f.hull].cost + f.refits.reduce((t, k) => t + REFITS[k].cost, 0) : sendBackRefund(f.hull)} Flux</span></b><small>${s.duel ? 'Everything it cost comes back' : f.derelict ? 'Gone for good' : 'Keeps its refits'}</small></button></div>`;
    }
  } else if (what.vault) {
    const v = s.vault.find(x => x.id === what.vault);
    if (!v) return closeSheet();
    const st = paced(shipStats(v, null), v.power || v.id);
    const open = G.vaultOpen(s, v);
    html += `<div class="sh-top">
        <img class="sh-thumb" src="${shipThumb(v.hull, 0)}" alt="${esc(HULLS[v.hull].name)}">
        <div>
          <h2>${esc(v.name)}</h2>
          <div class="sub">${signatureOf(v).job} · ${HULLS[v.hull].name} · ${HULLS[v.hull].slots} slot${HULLS[v.hull].slots === 1 ? '' : 's'}</div>
        </div>
      </div>
      ${powerPlate(v)}
      <div class="row" style="margin:6px 0">
        <button class="primary" id="shPull" ${!open || s.flux < HULLS[v.hull].cost || s.phase !== 'prep' ? 'disabled' : ''}><b>${open ? 'Pull · ' + HULLS[v.hull].cost + ' Flux →' : 'Opens round ' + G.levelRound(s, v.level)}</b><small>${G.fleetRoom(s) ? (G.deployed(s).length >= G.cap(s) ? 'Goes to reserve: ' + G.cap(s) + ' already placed' : 'Arrives before the fight') : 'Fleet is full: return a ship first'}</small></button>
        ${s.duel ? '' : `<button id="shHold" class="${s.held === v.id ? 'on' : ''}" ${s.phase !== 'prep' ? 'disabled' : ''}><b>${s.held === v.id ? 'Held for next round' : 'Hold for next round'}</b><small>Keeps this ship on offer</small></button>`}
      </div>
      ${signatureBlock(v)}${rolesBlock(v.roles)}${statsGrid(st)}${v.refits.length ? fitChips(v.refits) : ''}<div class="note">${esc(v.note)}</div>${fileBlock(v.id)}`;
  } else if (what.hunter != null) {
    const w = app.battle ? app.battle.units.find(u => u.uid === what.hunter) : s.wave.ships[what.hunter];
    if (!w) return closeSheet();
    const st = w.rival && w.st ? w.st : shipStats(w, null);
    html += `<div class="sh-top">
        <img class="sh-thumb" src="${shipThumb(w.hull, w.rival ? 0 : 1, w.pattern)}" alt="${w.rival ? '' : 'Hunter '}${esc(HULLS[w.hull].name)}">
        <div>
          <h2 style="color:var(--warn)">${esc(w.name)}</h2>
          <div class="sub">${w.rival ? esc(s.duel.name) + ' · ' : 'Hunter '}${HULLS[w.hull].name}</div>
        </div>
      </div>
      ${patternNote(w) ? `<div class="power-box"><div class="ey">Watch for</div><p>${esc(patternNote(w))}</p></div>` : ''}${w.rival ? powerPlate(w) + signatureBlock(w) : HUNTER.burstHulls.includes(w.hull) ? `<div class="roleline">Its shells burst: ships beside the one it hits take ${Math.round(HUNTER.burst * 100)}% as well.</div>` : ''}${attackLine(w.hull)}${rolesBlock(w.roles)}${statsGrid(st)}${fitChips(w.refits || [])}`;
  } else if (what.colony) {
    const c = s.colony, cost = G.patchCost(s);
    html += `<div class="eyebrow">Surface installation</div>
      <h2 style="color:var(--amber)">${s.camp ? 'Long Ear' : 'The colony'}</h2>
      <div class="sub">${c.hp}/${COLONY.hp} hull · ${c.known ? 'Known to the hunter' : 'Not yet found by the hunter'}</div>
      <div class="roleline">Domes on the ice holding the records that would lead the hunter to Earth. Every ${COLONY.exposurePerDamage} damage adds 1 Exposure. ${s.camp ? 'If it falls, the moon falls with it.' : 'If it falls, the run is lost.'}</div>
      <div class="roleline">Bulkheads seal after ${COLONY.perFight} damage in one fight. The main fleet in round ${lastRound(s)} can break them. The domes mend ${LEVELS[s.level].mend} by themselves each round, and once seen, later waves come straight for them.</div>`;
    if (s.phase === 'prep') html += `<div class="row" style="margin-top:10px"><button class="primary" id="shColRepair" ${c.hp >= COLONY.hp || s.flux < cost ? 'disabled' : ''}><b>Patch domes · ${cost} Flux</b><small>+${Math.min(COLONY.repairPer, COLONY.hp - c.hp) || COLONY.repairPer} hull</small></button></div>`;
  } else if (what.site != null) {
    const i = what.site, d = s.defences.find(x => x.site === i);
    app.sel = 'd' + i;
    if (d) {
      const D = DEFENCES[d.type];
      html += `<div class="eyebrow">Colony perimeter · site ${i + 1}</div><h2>${esc(D.name)}</h2><div class="sub">${defenceLine(d.type, d.reinforced)}${d.reinforced ? ' · Reinforced' : ''}</div><div class="roleline">${esc(D.blurb || '')}</div>`;
      if (s.phase === 'prep') html += `<div class="row" style="margin-top:10px">${d.reinforced ? '' : `<button class="primary" id="shForce" ${s.flux < REINFORCE.cost ? 'disabled' : ''}><b>Reinforce · ${REINFORCE.cost} Flux</b><small>${D.shield ? 'Double hull, shield ' + Math.round(D.shield * REINFORCE.shield) : D.gun ? 'Double hull, 60% more damage' : 'Double hull, sees farther'}</small></button>`}<button id="shScrap"><b>Scrap <span class="c">+${G.scrapRefund(d)} Flux</span></b><small>Frees the site</small></button></div>`;
    } else {
      html += `<div class="eyebrow">Colony perimeter · site ${i + 1}</div><h2>Empty site</h2><div class="sub">Defences remain until destroyed.</div>`;
      if (s.phase === 'prep') {
        html += '<div class="row" style="margin-top:8px">';
        for (const k of DEFENCE_ORDER) {
          const D = DEFENCES[k];
          html += `<button data-build="${k}" ${s.flux < D.cost ? 'disabled' : ''}><b>${esc(D.name)} <span class="c">${D.cost} Flux</span></b><small>${esc(D.blurb || '')}</small><small>${defenceLine(k)}</small></button>`;
        }
        html += '</div>';
      }
    }
  } else if (what.gauge) {
    const inc = G.incomePreview(s);
    const [name, now, text] = s.duel ? (what.gauge === 'flux' ? ['Flux', String(s.flux), 'Everyone on the list gets the same Flux for ships and refits. Everything goes back for what it cost, so you can try things out.'] : ['Fleet', G.deployed(s).length + ' placed', 'Up to six ships. Ships in reserve do not fight.']) : {
      round: ['Round', s.round + ' of ' + lastRound(s), `Survive ${lastRound(s)} waves. The last one is the hunter's main fleet. Bigger ships open in rounds ${G.levelRound(s, 2)} and ${G.levelRound(s, 3)}.`],
      flux: ['Flux', String(s.flux), `Pays for ships, refits, repairs and defences. You get ${inc.base} next round, ${RULES.winBonus} more after a win, and 1 for every ${RULES.interestPer} you save, up to ${RULES.interestMax}.`],
      energy: ['Energy', G.energyLeft(s) + ' of ' + G.energyMax(s), `Pays for scans and for moving ships that have already fought. It refills every round and cannot be banked. A new ship's first placement is free.${G.ordersOn(s) ? ' ' + Orders.note : ''}`],
      exposure: ['Exposure', s.exposure + ' of 100', `How close the hunter is to finding Earth. At 100 the run is lost. A wave that gets through adds ${G.lossBase(s, false)}, or ${G.lossBase(s, true)} for the last one. Hunter ships that get away and damage to the colony add more.`],
      colony: ['Colony', s.colony.hp + ' of ' + COLONY.hp + ' hull', `If the domes fall, ${s.camp ? 'the moon' : 'the run'} is lost. Every ${COLONY.exposurePerDamage} damage adds 1 Exposure. Patch it and build defences in the Colony tab.`],
      fleet: ['Fleet', G.deployed(s).length + ' of ' + G.cap(s) + ' placed', `How many ships can fight this round. The limit grows as the ${s.camp ? 'moon' : 'run'} goes on. You can keep ${RULES.reserveMax} more in reserve.`],
    }[what.gauge];
    const burn = what.gauge === 'energy' && s.phase === 'prep' ? `<div class="row" style="margin-top:10px"><button class="primary" id="shBurn" ${s.flux < RULES.burnFlux || (s.burned || 0) >= RULES.burnMax ? 'disabled' : ''}><b>Burn ${RULES.burnFlux} Flux for 1 Energy</b><small>${RULES.burnMax - (s.burned || 0)} of ${RULES.burnMax} left this round</small></button></div>` : '';
    html += `<div class="eyebrow">Instruments</div><h2>${name}</h2><div class="sub">${now}</div><div class="roleline" style="font-size:14px">${esc(text)}</div>${burn}`;
  } else if (what.desk) {
    const d = what.desk, D = DESKS[d], c = deskCounts(G.deployed(s))[d];
    html += `<div class="eyebrow">Desk</div><h2 style="color:${DESK_CSS[d]}">${D.name}</h2><div class="sub">${c} deployed ship${c === 1 ? '' : 's'}</div>
      <div class="roleline">${esc(D.blurb)} The bonus helps your whole fleet.</div>
      <div class="power-box"><div class="ey">Bonuses</div><p><b>Two:</b> ${esc(D.tiers[1])}<br><b>Three:</b> ${esc(D.tiers[2])}</p></div>
      <div class="roleline">On offer now: ${G.offeredShips(s).filter(v => deskOf(v) === d).map(v => esc(v.name)).join(', ') || 'none'}.</div>`;
  } else if (what.pack) {
    const n = G.playerRoleCounts(s).pack;
    html += `<div class="eyebrow">Small ships</div><h2>The pack</h2><div class="sub">${n} small ship${n === 1 ? '' : 's'} deployed</div>
      <div class="roleline">Small hulls fight better together. The bonus is for Corvettes and Destroyers only.</div>
      <div class="power-box"><div class="ey">More hull and damage for each of them</div><p>${[3, 4, 5, 6].map(k => `<b>${k} ships:</b> +${Math.round(100 * packBonus(k))}%`).join('<br>')}</p></div>`;
  } else if (what.field) {
    html += Fields.sheet(s);
  } else if (what.strange) {
    html += Replay.strangeSheet(s, what.strange);
  } else if (what.role) {
    const r = what.role, c = G.playerRoleCounts(s)[r];
    html += `<div class="eyebrow">Fleet doctrine</div><h2 style="color:${ROLES[r].colour}">${ROLES[r].name}</h2><div class="sub">${c} deployed ship${c === 1 ? '' : 's'}</div>
      <div class="roleline">${esc(ROLES[r].blurb)}</div>
      <div class="power-box"><div class="ey">Bonuses</div><p><b>Two:</b> ${DOCTRINE[r][1]}<br><b>Three:</b> ${DOCTRINE[r][2]}</p></div>`;
  }
  el.innerHTML = html;
  el.classList.add('open');
  $('shClose').onclick = closeSheet;
  // Things that cannot be undone take a second, separate tap.
  const sure = (id, fn) => { const b = $(id); if (!b) return; b.onclick = () => {
    if (b.dataset.sure) { if (performance.now() - b.dataset.sure > 350) fn(); return; }
    b.dataset.sure = performance.now(); b.classList.add('sure'); b.querySelector('small').textContent = 'Tap again to confirm'; }; };
  const on = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
  on('shPull', () => { const r = act(G.pull(s, what.vault)); if (r.ok) { const f = fleetShip(r.uid); toast(f.name + ': “' + Story.wakeLine(f) + '”'); sound.play('buy'); Radio.woke(f, Story.wakeLine(f)); buzz(15); app.tab = 'fleet'; app.placing = r.uid; app.line = lineOf(fleetShip(r.uid).roles[0]); app.sel = 'f' + r.uid; closeSheet(); refresh(); } });
  on('shHold', () => act(G.holdOffer(s, what.vault)));
  on('shPlace', () => { app.placing = what.uid; app.line = lineOf(fleetShip(what.uid).roles[0]); closeSheet(); refresh(); });
  on('shBench', () => { act(G.unplace(s, what.uid)); });
  on('shRepair', () => act(G.repair(s, what.uid), 'fit'));
  sure('shSend', () => { act(G.sendBack(s, what.uid)); closeSheet(); });
  on('shColRepair', () => act(G.repairColony(s), 'fit'));
  on('shForce', () => act(G.reinforceDefence(s, what.site), 'fit'));
  on('shBurn', () => act(G.burnFlux(s), 'fit'));
  sure('shScrap', () => act(G.scrapDefence(s, what.site)));
  for (const b of el.querySelectorAll('[data-build]')) b.onclick = () => { if (act(G.buildDefence(s, what.site, b.dataset.build), 'fit').ok) { closeSheet(); refresh(); } }; // or the next tap lands on Reinforce
  for (const b of el.querySelectorAll('[data-strip]')) b.onclick = () => act(Rivals.strip(s, what.uid, b.dataset.strip), 'fit');
  for (const b of el.querySelectorAll('[data-refit]')) b.onclick = () => {
    const k = b.dataset.refit, was = b.getBoundingClientRect().top, r = act(G.refit(s, what.uid, k, { free: b.dataset.free === '1' }), 'fit'), now = el.querySelector(`[data-refit="${k}"]`);
    if (now) el.scrollTop += now.getBoundingClientRect().top - was; // the same part stays under the thumb
    return r;
  };
}
function closeSheet() { app.sheetFor = null; if (app.sel && app.sel[0] === 'd') app.sel = null; $('sheet').classList.remove('open'); }

// ---------- modal ----------
function showModal(html, { title = false } = {}) {
  const m = $('modal');
  m.classList.toggle('title-mode', !!title);
  $('modalBox').innerHTML = html;
  $('toast').style.display = 'none'; // never over the words
  m.classList.add('open');
}
function closeModal() {
  const m = $('modal');
  m.classList.remove('open', 'title-mode');
}

function titleScreen() {
  app.mode = 'title'; Radio.stopVoices(); sweepSky();
  clearPowerTags();
  setGameChrome(false); Boss.clearBoss(); setSky(null); War.close();
  closeSheet(); guide.stop();
  sound.setMood('title');
  const saved = loadRun(), rec = records();
  showModal(`<div class="title-stage"><div class="title-art" style="background-image:url('${UI_ASSETS.titleBg}')"><i></i></div><div class="motes"></div>
      <div class="title-top"><span><i class="dot"></i>SATURN SECTOR // ENCELADUS</span><span>DIRECTIVE 01</span></div>
      <div class="title-center">
        <div class="title-word">ORBIT</div>
        <div class="title-sub">HOLD THE ICE · KEEP EARTH HIDDEN</div>
      </div>
      <div class="title-foot">
        <div class="levels" role="group" aria-label="Difficulty">${Object.entries(LEVELS).map(([k, l]) => `<button data-level="${k}">${l.name}</button>`).join('')}</div>
        <p class="lvl-blurb" id="lvlBlurb"></p>
        <div class="opts">
          ${saved ? `<button class="primary" id="tCont"><b>Continue · round ${saved.round} →</b></button><button class="outline" id="tPlay"><b>New run</b></button>` : '<button class="primary" id="tPlay"><b>Play →</b></button>'}
          ${War.titleRow()}${Replay.titleRow()}${Rivals.titleRow()}
          <div class="trio"><button id="tWatch">Watch</button><button id="tHelp">How to play</button><button id="tSet">Settings</button></div>
        </div>
        <p class="keys">${rec.runs ? `${rec.survived} of ${rec.runs} runs survived${rec.lowExposure != null ? ' · lowest Exposure ' + rec.lowExposure : ' · furthest round ' + rec.bestRound}` : 'Eight waves. One secret. Best with sound.'}</p>
      </div>
    </div>`, { title: true });
  const lvl = levelFromHash(); // a shared link brings its own level
  const setLevel = k => {
    app.level = k;
    for (const b of document.querySelectorAll('[data-level]')) { b.classList.toggle('on', b.dataset.level === k); b.setAttribute('aria-pressed', b.dataset.level === k); }
    $('lvlBlurb').textContent = LEVELS[k].blurb;
  };
  setLevel(lvl || settings.level);
  for (const b of document.querySelectorAll('[data-level]')) b.onclick = () => { setLevel(b.dataset.level); settings.level = app.level; saveSettings(); };
  if (saved) $('tCont').onclick = () => startRun('play', saved.seed, saved.level, saved);
  $('tPlay').onclick = () => startRun('play', undefined, app.level);
  $('tWatch').onclick = () => startRun('watch', undefined, app.level);
  Replay.bindTitle(); Rivals.bindTitle(); War.bindTitle();
  $('tHelp').onclick = helpScreen;
  $('tSet').onclick = settingsScreen;
}

function helpScreen() {
  showModal(`<div class="eyebrow">Operations manual</div><h1>How it works</h1><ul>
    <li><b>The vault.</b> Every ship is one of a kind with its own signature power. Each round offers 6 ships (every role represented, at least two affordable). Hold one for next round, or spend 1 Flux for a new offer. Bigger ships open in rounds ${VAULT_LEVEL_ROUND[2]} and ${VAULT_LEVEL_ROUND[3]}.</li>
    <li><b>Hulls.</b> Corvette (twin cannons), Destroyer (pulse laser), Cruiser (missile salvo), Battleship (broadside), Titan (spinal beam).</li>
    <li><b>Flux &amp; Energy.</b> Flux pulls ships, fits refits and builds defences. Energy (${RULES.energy}/round, never banked) pays for scans (${RULES.scanEnergy}) and moving veteran ships (1–3 Energy). A new ship's first placement is free.</li>
    <li><b>The colony.</b> ${COLONY.hp} hull across rounds. Every ${COLONY.exposurePerDamage} damage adds 1 Exposure; if it falls, the run is lost. Its bulkheads seal after ${COLONY.perFight} damage in a fight, but not against the last wave. Patch it for ${COLONY.repairCost} Flux, and ${COLONY.repairRise} more each time, and build flak, rail towers, shields or sensor spires on the six perimeter sites.</li>
    <li><b>Orbits.</b> Low orbit is the front line and gets shot first. High orbit fires over it. A ship on the far side of the moon from the wave opens with ${RULES.ambush.shots} ambush shots that hit ${Math.round((RULES.ambush.mul - 1) * 100)}% harder and stagger the target. A Shade's ambush more than doubles.</li>
    <li><b>The hunter &amp; Exposure.</b> It learns only from ships it saw, probes thin sides, and repeats the plans that hurt you: a second wave, a pincer, a feint, a siege or a Listener. A scan names the plan. At 100 Exposure it has found Earth.</li>
    <li><b>Ranged cells.</b> A ship that starts two fights in the same cell can be ranged: hunter fire there cannot be dodged and hits ${Math.round((HUNTER.rangedMul - 1) * 100)}% harder. The Hunter tab names the ship and its cell turns red. Move it one cell to spoil the aim.</li>
    <li><b>Listeners.</b> A Listener sits on the side you leave empty and never moves. It adds Exposure until it is destroyed, so keep something fast on the far side.</li>
    <li><b>Bursting shells.</b> Shots from hunter Cruisers, Battleships and Titans burst. Ships in the same orbit, in the cells beside the one they hit, take ${Math.round(HUNTER.burst * 100)}% of the damage too, so leave gaps.</li>
    <li><b>The pack.</b> From the third Corvette or Destroyer you place, each one adds another ${Math.round(PACK.step * 100)}% hull and damage to every Corvette and Destroyer you have placed. Small ships are cheap, and a full pack can match a fleet of giants.</li>
    ${Replay.on('orders') ? `<li><b>Fleet orders.</b> Energy you do not spend before a launch is still there in the fight. Each order costs ${ORDER.cost} and can be given once a fight, even while paused. There are none in the war for Saturn. ${ORDER_LIST.map(k => ORDERS[k].name + ': ' + ORDERS[k].text).join(' ')}</li>` : ''}
    <li><b>Doctrine.</b> Two or three ships that share a role give each other a bonus. Tap a role above the tabs to see it.</li>
    <li><b>Desks.</b> Every ship also answers to a desk, such as Collections or Records. Two or three ships from one desk give your whole fleet a bonus.</li>
    <li><b>Matched refits.</b> Each ship has its own attack, and one refit that makes it half as strong again.</li>
    <li><b>Controls.</b> Drag to rotate, pinch or scroll to zoom. Tap any number at the top to see what it means. Keyboard: I, J, K, L rotate, U/O zoom, Space pauses, 1 2 3 switch orbits.</li></ul>
    <div class="opts"><button id="hBack" class="primary"><b>Back</b></button></div>`);
  $('hBack').onclick = () => { if (app.s) menuScreen(); else titleScreen(); };
}

function settingsScreen() {
  const row = (k, name, note) => `<label class="setrow"><span><b>${name}</b><small>${note}</small></span><input type="checkbox" role="switch" data-set="${k}" ${settings[k] !== false ? 'checked' : ''}></label>`;
  const slide = (k, name) => `<label class="setrow"><span><b>${name}</b></span><input type="range" min="0" max="1" step="0.05" value="${settings[k]}" data-set="${k}" aria-label="${name}"></label>`;
  showModal(`<div class="eyebrow">Ship's systems</div><h1>Settings</h1>
    ${slide('sfx', 'Effects')}${slide('music', 'Music')}${Radio.ON ? slide('voice', 'Voices') + row('subtitles', 'Subtitles', 'Shows what is said during a fight') : ''}
    ${navigator.vibrate ? row('buzz', 'Vibration', 'A short buzz on big hits') : ''}
    ${row('director', 'Fight camera', 'Follows the action until you drag')}
    ${row('shake', 'Screen shake', 'Heavy hits rock the view')}
    ${Intro.ON ? row('intros', 'Opening shots', 'The galaxy, the scouts and your fleet jumping in. A tap skips any of them') : ''}
    ${row('story', 'Messages between fights', 'Three choices a run, from Earth and the moon')}
    ${row('numbers', 'Damage numbers', 'Shown over ships as shots land')}
    ${row('remember', 'The hunter remembers you', 'It keeps notes on how you play between runs. Its waves are never bigger for it')}
    ${Replay.settingsRows(row)}
    <div class="setrow"><span><b>Graphics</b><small>Auto lowers the detail if the phone struggles</small></span>
      <div class="levels small">${['auto', 'high', 'low'].map(q => `<button data-quality="${q}" class="${settings.quality === q ? 'on' : ''}">${q}</button>`).join('')}</div></div>
    <div class="opts"><button id="sTips"><span class="opt-txt"><b>Show the tips again</b><small>From the start of your next run</small></span></button>${loadNotes() ? '<button id="sForget"><span class="opt-txt"><b>Make the hunter forget</b><small>Wipes its notes on you</small></span></button>' : ''}<button id="sBack" class="primary"><b>Done</b></button></div>`);
  for (const i of document.querySelectorAll('[data-set]')) i.oninput = () => {
    settings[i.dataset.set] = i.type === 'checkbox' ? i.checked : +i.value;
    applySettings(); saveSettings();
    if (i.dataset.set === 'sfx') sound.play('tap');
    if (i.dataset.set === 'buzz') buzz(40);
  };
  for (const b of document.querySelectorAll('[data-quality]')) b.onclick = () => { settings.quality = b.dataset.quality; applySettings(); saveSettings(); settingsScreen(); };
  $('sTips').onclick = () => { guide.replay(); toast('Tips are back on.'); };
  if ($('sForget')) $('sForget').onclick = () => { forget(); toast('It has nothing on you now.'); settingsScreen(); };
  $('sBack').onclick = () => { if (app.s) menuScreen(); else titleScreen(); };
}
function applySettings() {
  sound.volumes(settings.sfx, settings.music, settings.voice);
  view.shakeMul = settings.shake ? 1 : 0;
  view.setQuality(settings.quality);
  if (!settings.director) view.setDirector(false); else if (app.battle) view.setDirector(true);
}

function menuScreen() {
  if (app.battle && !app.paused) { app.menuPaused = true; setPaused(true); }
  const back = () => { closeModal(); if (app.menuPaused) { app.menuPaused = false; setPaused(false); } };
  if (app.s.duel) return Rivals.menu(app.s, back);
  if (app.s.phase === 'salvage') return debrief(app.s.history[app.s.history.length - 1]);
  showModal(`<div class="eyebrow">${LEVELS[app.s.level].name} // seed ${app.s.seed}${Replay.runLabel(app.s)}</div><h1>Paused</h1>
    <p>Your run is saved at the start of each round${app.mode === 'watch' ? ' once you take over' : ''}. ${app.s.camp ? 'The war carries on from the title screen.' : 'Share the page address to give someone this same run.'}</p>
    <div class="opts">
      <button class="primary" id="mResume"><b>Resume →</b></button>
      <button id="mHelp"><b>How to play</b></button>
      <button id="mSet"><b>Settings</b></button>
      ${app.s.camp ? '' : `<button id="mWatch"><b>${app.mode === 'watch' ? 'Take over from planner' : 'Let planner play from here'}</b></button>`}
      <button id="mNew"><b>Return to title</b></button>
    </div>`);
  $('mResume').onclick = back;
  $('mSet').onclick = settingsScreen;
  $('mHelp').onclick = helpScreen;
  if ($('mWatch')) $('mWatch').onclick = () => { back(); if (app.mode === 'watch') { stopWatch(); app.mode = 'play'; refresh(); Replay.between(app.s); } else { app.mode = 'watch'; runWatch(); } };
  $('mNew').onclick = () => { stopWatch(); Intro.stop(); app.menuPaused = false; setPaused(false); app.battle = null; app.s = null; $('feed').innerHTML = ''; history.replaceState(null, '', location.pathname + location.search); titleScreen(); };
}

// ---------- combat power visuals & floating short-name tags ----------
function adjCells(a, c) { return a === c || (BOARD[a] && BOARD[a].neighbours.includes(c)); }

function clearPowerTags() {
  for (const tid of app.powerTimers) clearTimeout(tid);
  app.powerTimers.length = 0;
  for (const t of app.powerTags) t.el.remove();
  app.powerTags.length = 0;
  app.powerLast.clear();
}

function triggerPowerFx(u, opts = {}) {
  if (!u || !u.power) return;
  const meta = POWER_META[u.power];
  if (!meta) return;
  const now = performance.now();
  const giant = u.hull === 'battleship' || u.hull === 'titan';
  const minGap = opts.force ? 350 : (opts.cooldownMs ?? (giant ? 1400 : 2500));
  const last = app.powerLast.get(u.uid) || 0;
  if (now - last < minGap) return;
  app.powerLast.set(u.uid, now);
  app.powerTriggers++;

  const label = opts.label || meta.short;
  const style = opts.style || meta.style;
  const hex = opts.hex ?? meta.hex;
  const css = opts.css || meta.css;

  view.powerEffect(style, u.pos, {
    targetPos: opts.targetPos || null,
    fromPos: opts.fromPos || null,
    targets: opts.targets || null,
    color: hex,
    hull: u.hull,
  });

  // Floating minimal short-name tag anchored above the ship (never covers the ship, max 4 at once).
  const host = $('powerTags');
  if (!host) return;
  const existing = app.powerTags.find(t => t.uid === u.uid);
  if (existing) {
    existing.el.remove();
    app.powerTags.splice(app.powerTags.indexOf(existing), 1);
  }
  while (app.powerTags.length >= 4) {
    const oldest = app.powerTags.shift();
    oldest.el.remove();
  }
  const el = document.createElement('div');
  el.className = 'ptag' + (giant ? ' giant' : '');
  el.style.borderColor = css;
  el.style.color = giant ? '#f3ece0' : css;
  el.textContent = label;
  host.appendChild(el);
  app.powerTags.push({
    uid: u.uid, el, pos: u.pos.slice(), giant,
    t: 0, life: giant ? 2.25 : 1.75,
  });
}

function updatePowerTags(dt) {
  if (!app.powerTags.length) return;
  const b = app.battle;
  const by = b ? new Map(b.units.map(u => [u.uid, u])) : null;
  const placed = [];
  for (let i = app.powerTags.length - 1; i >= 0; i--) {
    const tag = app.powerTags[i];
    if (!app.paused) tag.t += dt;
    if (tag.t >= tag.life) {
      tag.el.remove();
      app.powerTags.splice(i, 1);
      continue;
    }
    const u = by && by.get(tag.uid);
    if (u && u.alive) tag.pos = u.pos.slice();
    const p = view.projectPos(tag.pos);
    if (!p.visible) { tag.el.style.opacity = '0'; continue; }
    const k = tag.t / tag.life;
    const op = k < 0.12 ? (k / 0.12) : k > 0.72 ? Math.max(0, (1 - k) / 0.28) : 1;
    const baseLift = tag.giant ? 36 : 26;
    const hw = Math.max(54, (tag.el.offsetWidth || 100) * 0.5 + 8);
    let x = Math.max(hw, Math.min((window.innerWidth || 390) - hw, p.x));
    let y = Math.max(66, Math.min((window.innerHeight || 844) - 86, p.y - baseLift - k * 16));
    // Gently separate overlapping power tags so they stay crisp and legible.
    for (const prev of placed) {
      if (Math.abs(x - prev.x) < 92 && Math.abs(y - prev.y) < 24) y = Math.max(64, prev.y - 25);
    }
    placed.push({ x, y });
    tag.el.style.opacity = op.toFixed(3);
    tag.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`;
  }
}

function scheduleOpeningPowers(b, prePos, wait = 0) {
  const queue = [];
  const colDir = b.colony ? b.colony.pos : [0, 1, 0];
  for (const u of b.units) {
    if (!u.alive || u.fixed || u.side !== 0 || !u.power) continue;
    const p = u.power;
    const giantRank = u.hull === 'titan' ? 0 : u.hull === 'battleship' ? 1 : 2;
    if (p === 'notice') {
      const rooted = b.units.filter(o => o.alive && o.side !== u.side && !o.fixed && o.rootedUntil > 0).map(o => o.pos.slice());
      queue.push({ prio: 0, u, opts: { fromPos: prePos.get(u.uid) || null, targets: rooted, force: true } });
    } else if (p === 'sovereign') {
      const allies = b.units.filter(o => o.alive && o.side === 0 && !o.fixed && o !== u).map(o => o.pos.slice());
      queue.push({ prio: 0, u, opts: { targets: allies, force: true } });
    } else if (p === 'under') {
      const near = b.units.filter(o => o.alive && o.side === 0 && !o.fixed && o !== u && o.shell === u.shell && adjCells(o.cell, u.cell)).map(o => o.pos.slice());
      if (near.length || (u.shell === LOW && dot(BOARD[u.cell].dir, colDir) > 0.7)) {
        queue.push({ prio: 1, u, opts: { targets: near.length ? near : null, force: true } });
      }
    } else if (p === 'receiver') {
      const near = b.units.filter(o => o.alive && o.side === 0 && !o.fixed && o !== u && o.shell === u.shell && adjCells(o.cell, u.cell)).map(o => o.pos.slice());
      queue.push({ prio: 1, u, opts: { label: 'BULWARK +60', targets: near.length ? near : null, force: true } });
    } else if (p === 'sealed') {
      queue.push({ prio: 1, u, opts: { label: 'FALSE SHADE', force: true } });
    } else if (p === 'float') {
      const fp = prePos.get(u.uid);
      const moved = fp && dist(fp, u.pos) > 0.05;
      if (moved) queue.push({ prio: 2, u, opts: { label: 'FREE SURGE', fromPos: fp, force: true } });
    } else if (p === 'bylaw') {
      queue.push({ prio: 2, u, opts: { label: 'TAUNT +40' } });
    } else if (p === 'freight') {
      queue.push({ prio: 2, u, opts: {} });
    } else if (p === 'sale' && (u.survived || 0) > 0) {
      queue.push({ prio: 2, u, opts: { label: 'VETERAN ×' + u.survived } });
    } else if (p === 'hush') {
      const near = b.units.filter(o => o.alive && o.side === 0 && !o.fixed && o !== u && o.shell === u.shell && adjCells(o.cell, u.cell)).map(o => o.pos.slice());
      if (near.length) queue.push({ prio: 2, u, opts: { label: 'CLOAK SHARED', targets: near } });
    } else if (p === 'hold') {
      queue.push({ prio: 3, u, opts: {} });
    } else if (p === 'standing' && u.lastCell && u.lastCell.shell === u.shell && u.lastCell.cell === u.cell) {
      queue.push({ prio: 3, u, opts: {} });
    } else if (p === 'ash') {
      queue.push({ prio: 3, u, opts: {} });
    } else if (p === 'ledger' && u.underline && u.cloaked) {
      queue.push({ prio: 3, u, opts: {} });
    } else if (p === 'bearer') {
      const crowded = b.units.some(o => o !== u && o.alive && o.side === 0 && !o.fixed && o.shell === u.shell && adjCells(o.cell, u.cell));
      if (!crowded) queue.push({ prio: 3, u, opts: {} });
    } else if (p === 'paper' || p === 'lost' || p === 'lantern') {
      queue.push({ prio: 3, u, opts: {} });
    } else if (p === 'margin' && u.shell === LOW) {
      queue.push({ prio: 4, u, opts: {} });
    } else if ((p === 'escrow' || p === 'opening') && u.shell === HIGH) {
      queue.push({ prio: 4, u, opts: {} });
    } else if (giantRank === 0) {
      queue.push({ prio: 1, u, opts: {} });
    }
  }
  queue.sort((a, b2) => a.prio - b2.prio);
  // Show at most 3 staggered opening callouts so the screen stays uncluttered.
  const shown = queue.slice(0, 3);
  shown.forEach((item, idx) => {
    const tid = setTimeout(() => {
      if (app.battle !== b || b.over || !item.u.alive) return;
      triggerPowerFx(item.u, item.opts);
    }, wait + 220 + idx * 420);
    app.powerTimers.push(tid);
  });
}

function snapshotBattle(b) {
  const units = new Map();
  for (const u of b.units) {
    units.set(u.uid, {
      hp: u.hp, alive: u.alive, cell: u.cell, shell: u.shell, pos: u.pos.slice(),
      cloaked: u.cloaked, powerFired: u.powerFired, stampUsed: u.stampUsed,
      lienUsed: u.lienUsed, blindUsed: u.blindUsed, diligenceRoot: !!u.diligenceRoot,
      rootedUntil: u.rootedUntil || 0, cooldown: u.cooldown, move: !!u.move,
    });
  }
  return { tick: b.tick, colonyDamage: b.colonyDamage, shieldLeft: b.shieldLeft, units };
}

// The hunter's ships have no powers. A rival's do, and they show while it is in sight.
const seesRival = (b, u) => b.duel && b.seen[0].has(u.uid);
function detectStepPowers(b, snap) {
  const by = new Map(b.units.map(u => [u.uid, u]));
  const colDir = b.colony ? b.colony.pos : [0, 1, 0];

  // 1. State-transition powers (recloak, blind jam, lien clamp, slip, contingency, bond's 10 s unlock).
  for (const u of b.units) {
    if (u.fixed || !u.power || (u.side && !seesRival(b, u))) continue;
    const pr = snap.units.get(u.uid);
    if (!pr) continue;
    const p = u.power;
    if (p === 'audit' && u.alive && u.cloaked && !pr.cloaked && b.tick >= 95) {
      triggerPowerFx(u, { force: true });
    } else if (p === 'blind' && u.blindUsed && !pr.blindUsed) {
      const jammed = b.units.find(o => o.alive && o.side !== u.side && !o.fixed && o.cooldown >= 28 && o.cooldown > (snap.units.get(o.uid)?.cooldown || 0) + 5);
      triggerPowerFx(u, { targetPos: jammed ? jammed.pos.slice() : null, force: true });
    } else if (p === 'lien' && u.lienUsed && !pr.lienUsed) {
      const clamped = b.units.find(o => o.alive && o.side !== u.side && !o.fixed && o.rootedUntil > (snap.units.get(o.uid)?.rootedUntil || 0));
      triggerPowerFx(u, { targetPos: clamped ? clamped.pos.slice() : null, force: true });
    } else if (p === 'silent' && u.alive && u.cell !== pr.cell && !u.move && !pr.move) {
      triggerPowerFx(u, { fromPos: pr.pos, force: true });
    } else if (p === 'contingency' && u.alive && u.cell !== pr.cell && !u.move && !pr.move) {
      triggerPowerFx(u, { fromPos: pr.pos, force: true });
    } else if (p === 'bond' && u.alive && b.tick === 100) {
      triggerPowerFx(u, { label: 'MATURED +30%', style: 'shock', force: true });
    } else if (p === 'diligence' && u.diligenceRoot && !pr.diligenceRoot) {
      const pinned = b.units.find(o => o.side !== u.side && !o.fixed && o.rootedUntil > (snap.units.get(o.uid)?.rootedUntil || 0));
      triggerPowerFx(u, { targetPos: pinned ? pinned.pos.slice() : null, force: true });
    }
  }

  // 2. Colony ward (Underwriter Battleship) & ally ward (Receivership Battleship).
  if (b.colonyDamage > snap.colonyDamage || b.shieldLeft < snap.shieldLeft) {
    const guard = b.units.find(o => o.alive && o.power === 'under' && o.shell === LOW && dot(BOARD[o.cell].dir, colDir) > 0.7);
    if (guard) triggerPowerFx(guard, { label: 'WARD -15%', targetPos: b.colony ? b.colony.pos.slice() : null, cooldownMs: 4200 });
  }
  const receiver = b.units.find(o => o.alive && o.power === 'receiver');
  if (receiver) {
    const hurtAlly = b.units.find(o => o.side === receiver.side && !o.fixed && o !== receiver && o.shell === receiver.shell && adjCells(o.cell, receiver.cell) && o.hp < (snap.units.get(o.uid)?.hp ?? o.hp));
    if (hurtAlly) triggerPowerFx(receiver, { label: 'WARD -15%', targetPos: hurtAlly.pos.slice(), cooldownMs: 4200 });
  }

  // 3. Per-event firing / deflection / reflection / volley / spot powers.
  const widowShots = b.events.filter(e => e.type === 'fire' && by.get(e.from)?.power === 'widow');
  if (widowShots.length >= 2) {
    const w = by.get(widowShots[0].from), wt = by.get(widowShots[0].to);
    if (w) triggerPowerFx(w, { targetPos: wt ? wt.pos.slice() : null, force: true });
  }

  for (const e of b.events) {
    if (e.type === 'fire') {
      const a = by.get(e.from), t = by.get(e.to);
      if (!a || !t) continue;
      const prA = snap.units.get(a.uid), prT = snap.units.get(t.uid);

      // Defender powers triggered by incoming fire:
      if (e.tags.includes('stamp')) {
        const st = b.units.find(o => o.power === 'stamp' && o.stampUsed && !snap.units.get(o.uid)?.stampUsed);
        if (st) triggerPowerFx(st, { targetPos: t.pos.slice(), force: true });
        continue;
      }
      if (!e.hit && t.power === 'bid' && prA && a.rootedUntil > prA.rootedUntil) {
        triggerPowerFx(t, { targetPos: a.pos.slice(), force: true });
      }
      if (!e.hit && t.power === 'hands' && prA && a.hp < prA.hp) {
        triggerPowerFx(t, { targetPos: a.pos.slice(), force: true });
      }
      if (!e.hit && t.power === 'ash' && t.side === 0) {
        triggerPowerFx(t, { label: 'EVADE', cooldownMs: 4200 });
      }
      if (t.power === 'leader' && a.side !== t.side) triggerPowerFx(t, { cooldownMs: 5200 });
      if (t.power === 'bylaw' && a.side !== t.side && a.shell === LOW) {
        triggerPowerFx(t, { label: 'TAUNT', cooldownMs: 5200 });
      }

      // Attacker powers (armada ships):
      if (!a.power || (a.side && !seesRival(b, a))) continue;
      const ap = a.power;
      if (ap === 'consol' && e.hit) {
        const extra = b.units
          .filter(o => o.side === t.side && o !== t && !o.fixed && o.hp < (snap.units.get(o.uid)?.hp ?? o.hp))
          .map(o => o.pos.slice());
        triggerPowerFx(a, { targetPos: t.pos.slice(), targets: extra, force: true });
      } else if (ap === 'session' && e.hit && prA && !prA.powerFired) {
        const near = b.units.find(o => o.side === t.side && o !== t && !o.fixed && o.shell === t.shell && adjCells(o.cell, t.cell) && o.hp < (snap.units.get(o.uid)?.hp ?? o.hp));
        triggerPowerFx(a, { targetPos: t.pos.slice(), targets: near ? [near.pos.slice()] : null, force: true });
      } else if (ap === 'bond') {
        const pierced = !lineOfSight(a.pos, t.pos);
        triggerPowerFx(a, { label: pierced ? 'MOON PIERCE' : 'LONG BOND', targetPos: t.pos.slice(), cooldownMs: 2600 });
      } else if (ap === 'sealed' && e.tags.includes('undodge')) {
        triggerPowerFx(a, { label: 'TRUE SHOT', style: 'salvo', ...P_COL.amber, targetPos: t.pos.slice(), force: true });
      } else if ((ap === 'copy' || ap === 'float') && e.tags.includes('undodge')) {
        triggerPowerFx(a, { label: 'TRUE SHOT', targetPos: t.pos.slice(), force: true });
      } else if (ap === 'clause' && prT && t.rootedUntil > prT.rootedUntil) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 2400 });
      } else if (ap === 'amort' && e.tags.includes('undodge')) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 4200 });
      } else if (ap === 'hush' && a.cloaked) {
        triggerPowerFx(a, { cooldownMs: 3600 });
      } else if (ap === 'escrow' && a.shell === HIGH) {
        const picketLow = b.units.some(o => o.alive && o.side === a.side && o.roles.includes('picket') && o.shell === LOW);
        if ((picketLow && t.shell === HIGH) || dist(a.pos, t.pos) > a.st.range - 0.05) {
          triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 4000 });
        }
      } else if (ap === 'standing' && a.lastCell && a.lastCell.shell === a.shell && a.lastCell.cell === a.cell) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 5000 });
      } else if (ap === 'opening' && a.shell === HIGH && dist(a.pos, t.pos) > a.st.range - 0.05) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 4500 });
      } else if ((ap === 'paper' || ap === 'ledger') && prA && !prA.powerFired) {
        triggerPowerFx(a, { force: true });
      } else if (ap === 'lost' && e.tags.includes('unseen')) {
        triggerPowerFx(a, { cooldownMs: 4800 });
      } else if (ap === 'arrears' && (a.streak || 0) >= 3) {
        triggerPowerFx(a, { label: '+' + a.streak * 12 + '%', targetPos: t.pos.slice(), cooldownMs: 3200 });
      } else if (ap === 'compound' && (a.shots === 10 || a.shots === 20)) {
        triggerPowerFx(a, { label: a.shots === 20 ? 'DOUBLE RATE' : 'COMPOUNDING', targetPos: t.pos.slice(), force: true });
      } else if (ap === 'moving' && a.shots <= 3) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 1500 });
      } else if (ap === 'sunk' && e.tags.includes('ambush')) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 2800 });
      } else if (ap === 'margin' && a.shell === LOW && t.shell === LOW && adjCells(a.cell, t.cell)) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 4800 });
      }
    } else if (e.type === 'spot') {
      const spotted = by.get(e.uid);
      if (!spotted || spotted.side !== 1) continue;
      const scout = b.units.find(o => o.alive && o.side === 0 && ((o.power === 'lantern') || ((o.power === 'opening' || o.power === 'diligence') && o.shell === HIGH && spotted.cloaked)));
      if (scout) triggerPowerFx(scout, { label: scout.power === 'lantern' ? 'DEEP SCAN' : 'REVEAL', style: 'scan', targetPos: spotted.pos.slice(), cooldownMs: 3600 });
    }
  }
}

// ---------- sound, touch and banners ----------
const buzz = ms => { if (settings.buzz && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* not allowed yet */ } };
// Where a sound comes from: left or right of the screen, muffled behind the moon.
function earAt(p) {
  const q = Array.isArray(p) ? p : [p.x, p.y, p.z], c = view.camera.position;
  return { pan: (view.projectPos(q).x / (window.innerWidth || 390)) * 1.4 - 0.7, far: !lineOfSight([c.x, c.y, c.z], q) };
}
view.blast.onSound = (name, p, side) => {
  sound.play(name, { ...earAt(p), foe: !!side });
  if (name === 'boomTitan') buzz([60, 40, 120]); else if (name === 'boomBig' || name === 'beam') buzz(55);
};
function banner(eyebrow, title, cls = '', life = 1700) {
  const el = $('banner');
  el.className = cls; el.innerHTML = `<small>${esc(eyebrow)}</small><b>${esc(title)}</b>`;
  void el.offsetWidth; // restart the animation
  el.style.animationDuration = life + 'ms'; el.classList.add('show');
  clearTimeout(banner.t); banner.t = setTimeout(() => el.classList.remove('show'), life);
}

// ---------- fight ----------
const keyOf = u => (u.side ? 'h:' : 'a:') + u.uid;
function launch(chase = false) {
  const s = app.s;
  const prePos = new Map();
  for (const f of s.fleet) if (f.placed) prePos.set(f.uid, cellPos(f.placed.shell, f.placed.cell));
  const r = chase ? G.startChase(s) : s.duel ? Rivals.start(s) : G.startFight(s);
  if (!r.ok) { sound.play('deny'); return toast(r.msg); }
  app.leak = 0;
  app.pend.clear(); app.blown.clear(); app.toldArrive = app.toldHatch = false;
  clearPowerTags();
  app.battle = r.battle; app.acc = 0; app.paused = false; app.resultShown = false; app.feed = []; $('feed').innerHTML = '';
  app.intro = app.speed >= 4 ? 0.7 : 1.6; app.outro = 0; app.slow = null; app.skipped = false;
  app.placing = null; app.sel = null; closeSheet(); $('toast').style.display = 'none';
  setPaused(false);
  const w = s.wave;
  view.setDirector(settings.director);
  view.lookAtDir(G.approachDirOf(s), 0.3, 0.5);
  view.cam.tDist = 6.4;
  // At high speed the effects run faster too, so an entrance is over sooner.
  const rate = app.speed >= 4 ? 2.2 : app.speed >= 2 ? 1.45 : 1, entrance = w.boss ? Boss.enterBoss(s, r.battle, rate) : 0;
  if (entrance) { app.intro = entrance; if (app.speed < 4) Intro.jumpOnly(r.battle, 2.3, 0.7); }
  else if (s.duel) {
    Intro.jumpOnly(r.battle, 0.75, 0.6);
    view.arrive(false); banner('Duel', s.duel.name, '', 1700); sound.play('alarm'); buzz(30); sound.setMood('fight', 0.3 + 0.15 * s.duel.grudge);
  }
  else if (chase) {
    const tail = r.battle.units.filter(u => u.side === 1 && !u.dormant);
    view.arrive(false); tail.forEach((u, i) => view.enter(keyOf(u), 'drop', 0.2 + i * 0.09));
    banner('Press on', 'You are on its rearguard', '', 1700); sound.play('alarm'); buzz(30); sound.setMood('fight', s.exposure / 100);
  }
  else {
    const wave = r.battle.units.filter(u => u.side === 1 && !u.arriveAt);
    let hold = 0;
    const contact = cut => {
      view.arrive(false);
      // The wave falls out of transfer orbit, one hull after another.
      wave.forEach((u, i) => { if (!cut) view.enter(keyOf(u), 'drop', 0.25 + i * 0.09); });
      banner(Replay.sectorName(s) || Fields.fieldName(s) || 'Round ' + s.round + ' of ' + lastRound(s), 'Contact: ' + BEARINGS[w.approach].name, '', hold ? 1250 : 1700); sound.play('alarm'); buzz(30);
      sound.setMood('fight', s.exposure / 100);
    };
    hold = app.speed >= 4 ? 0 : Intro.openFight(s, r.battle, G.approachDirOf(s), s.round === 1, contact);
    if (hold) { app.intro = hold / rate; wave.forEach(u => view.enter(keyOf(u), 'drop', 99)); } else contact();
  }
  const callouts = wait => scheduleOpeningPowers(r.battle, prePos, wait);
  app.callouts = () => { clearPowerTags(); callouts(0); };
  callouts(Math.max(0, app.intro - 1.6) * 1000);
  refresh();
}

function pushFeed(text, colour) {
  const el = document.createElement('div');
  el.innerHTML = text;
  if (colour) el.style.borderLeftColor = colour;
  $('feed').appendChild(el);
  while ($('feed').children.length > 2) $('feed').firstChild.remove();
  setTimeout(() => el.remove(), 2200);
}

function slowMo(factor, life) {
  if (!settings.director || app.speed > 2) return;
  if (!app.slow || app.slow.f >= factor) app.slow = { f: factor, t: 0, life };
}

function attackStyle(u) { return u.kind === 'defence' ? u.type : u.hull; }
function pendAdd(uid, n) { app.pend.set(uid, (app.pend.get(uid) || 0) + n); }
function handleEvents(b) {
  const by = new Map(b.units.map(u => [u.uid, u]));
  const killing = new Set();
  for (const e of b.events) {
    Radio.heard(e, by);
    if (e.type === 'order') { Orders.show(e, b); continue; }
    if (e.type === 'fire' || e.type === 'pierce' || e.type === 'splash' || e.type === 'volley' || e.type === 'reflect' || e.type === 'leak') {
      const a = by.get(e.from), t = by.get(e.to);
      const seenA = a.side === 0 || b.seen[0].has(a.uid);
      const dmg = e.dmg || 0;
      if (dmg) pendAdd(t.uid, dmg);
      if (e.killed) killing.add(t.uid);
      const at = () => { const p = !t.kind && view.posOf(keyOf(t)); return p ? [p.x, p.y, p.z] : t.pos; };
      const land = dir => {
        if (dmg) pendAdd(t.uid, -dmg);
        if (e.shielded) { if (t.kind) view.pulseShield(t.pos); else view.struck(keyOf(t), dir, 0.25); sound.play('shield', earAt(t.pos)); }
        if (dmg && !t.kind) view.struck(keyOf(t), dir, Math.min(1, dmg / Math.max(60, t.maxHp) * 2.5));
        if (dmg) view.interest(t.pos, Math.min(1.2, 0.15 + dmg / 90) * (t.kind === 'colony' ? 1.6 : 1));
        if (dmg && (t.side === 0 || b.seen[0].has(t.uid))) Juice.damage(t.uid, at(), dmg, t.maxHp, { side: t.side, strong: !!e.tags && e.tags.includes('ambush') });
        if (e.killed) blowUp(t);
      };
      if (e.type !== 'fire') {
        const from = a.kind ? a.pos : view.muzzlePos(keyOf(a), a.pos);
        if (e.type === 'volley' && seenA) view.attack('rail', from, at, a.side, true, land);
        else view.blast.later(e.type === 'pierce' ? 0.25 : 0.4, () => { view.blast.hit(view.blastVec(at()), null, a.side, 0.08); land(); });
        continue;
      }
      if (seenA) {
        const from = a.kind ? a.pos : view.muzzlePos(keyOf(a), a.pos);
        view.attack(attackStyle(a), from, at, a.side, e.hit, land, { surface: !!t.kind, ...lookOf(a) });
        if (!a.kind) {
          const to = at(), d = view.blastVec([from[0] - to[0], from[1] - to[1], from[2] - to[2]]).normalize();
          view.recoil(keyOf(a), d, { corvette: 0.012, destroyer: 0.016, cruiser: 0.022, battleship: 0.045, titan: 0.06 }[a.hull]);
        }
        view.interest(a.pos, 0.08);
      } else land();
      if (e.tags.includes('ambush') && a.side === 0 && a.roles && !a.toldAmbush) { a.toldAmbush = true; pushFeed(esc(a.name) + ' · far-side ambush', '#c9afd9'); }
    } else if (e.type === 'destroyed') {
      const u = by.get(e.uid), k = by.get(e.by) || { name: Fields.fieldName(app.s) };
      if (!killing.has(u.uid)) blowUp(u);
      if (u.kind === 'colony') pushFeed('Colony fallen', '#e06a5c');
      else if (u.kind === 'defence') pushFeed(esc(u.name) + ' destroyed', '#e06a5c');
      else pushFeed(u.side ? (b.duel ? 'Their ' : '') + esc(u.name) + ' down (' + esc(k.name) + ')' : esc(u.name) + ' out of the fight', u.side ? '#95d0c3' : '#e06a5c');
    } else if (e.type === 'spot') {
      const u = by.get(e.uid);
      if (u.firstSeenAt > 2) pushFeed('Contact: ' + esc(u.name), '#eeb366');
    } else if (e.type === 'sig') {
      const u = by.get(e.uid), t = by.get(e.to);
      if (u.side === 0 || b.seen[0].has(u.uid)) showSignature(view, e.kind, deskOf(u), u.pos, t.pos);
    } else if (e.type === 'field') {
      Fields.event(e, by, b);
    } else if (e.type === 'strange') {
      Replay.fightEvent(e, by, { view, feed: pushFeed, sees: u => u.side === 0 || b.seen[0].has(u.uid), posOf: u => { const p = view.posOf(keyOf(u)); return p ? [p.x, p.y, p.z] : u.pos; } });
    } else if (e.type === 'power') {
      const u = by.get(e.uid), t = e.to != null ? by.get(e.to) : null;
      if (u.side && !seesRival(b, u)) continue;
      triggerPowerFx(u, { targetPos: t ? t.pos.slice() : null, targets: e.targets ? e.targets.map(id => by.get(id).pos.slice()) : u.power === 'handshake' ? b.units.filter(o => o.alive && o.side === u.side && !o.fixed).map(o => o.pos.slice()) : null, force: true });
    } else if (e.type === 'arrive') {
      const u = by.get(e.uid);
      view.enter(keyOf(u), 'drop', 0); view.interest(u.pos, 1.2);
      if (!app.toldArrive && u.guestOf == null) {
        app.toldArrive = true;
        const feint = app.s.wave.plan === 'feint';
        banner(feint ? 'The first ones were decoys' : 'More contacts dropping in', feint ? 'It was a feint' : 'Second wave', 'loss', 1500);
        sound.play('alarm'); buzz(40);
      }
    } else if (e.type === 'hatch') {
      view.enter(keyOf(by.get(e.uid)), 'drop', 0);
      if (!app.toldHatch) { app.toldHatch = true; pushFeed('The Brood splits', '#e06a5c'); }
    } else if (e.type === 'lastPass') {
      banner('Every ship is lost', 'The wave makes one last pass, then leaves', 'loss', 2400);
    } else if (e.type === 'sealed') {
      pushFeed('Bulkheads sealed: the domes hold', '#eeb366');
    } else if (e.type === 'listen') {
      const u = by.get(e.uid);
      view.blast.ring(view.blastVec(u.pos), 0xb08acb, 1.5, 1.4, 0.8);
      app.leak = e.n; $('fExp').textContent = app.s.exposure + ' +' + app.leak;
      pushFeed('Listener transmitting: Exposure +1', '#c9a0e0');
      if (e.n === 1) { view.interest(u.pos, 1); sound.play('scan'); }
    } else if (e.type === 'colonyFound') {
      pushFeed('Colony sighted by hunter', '#fa9579');
    }
  }
}
function blowUp(u) {
  if (app.blown.has(u.uid)) return;
  app.blown.add(u.uid);
  const b = app.battle, key = keyOf(u);
  const size = u.kind === 'colony' ? 0.5 : u.kind === 'defence' ? 0.12 : HULLS[u.hull].size;
  const live = !u.kind && view.posOf(key), p = live ? [live.x, live.y, live.z] : u.pos;
  const seen = u.side === 0 || !b || b.seen[0].has(u.uid) || u.firstSeenAt >= 0;
  if (!seen) return;
  view.explode(p, u.side, size, { hull: u.kind === 'colony' ? 'battleship' : u.kind ? 'destroyer' : u.hull, surface: !!u.kind });
  if (!u.kind) view.wreck(key, u, u.side);
  view.interest(p, 1.2 + size * 5);
  Boss.bossFell(u);
  if (!u.kind && u.side === 0) { sound.play('lost'); buzz(70); }
  const lastOne = b && b.over && b.result === 'win' && !b.units.some(x => x.side === 1 && x.alive) && b.units.every(x => x.side !== 1 || x.dormant || app.blown.has(x.uid));
  if (u.hull === 'titan') { view.closeUp(p, 3.2, 4.4); slowMo(0.35, 1.5); }
  else if (u.kind === 'colony') { view.closeUp(p, 3, 4); slowMo(0.4, 1.4); }
  else if (lastOne) { view.closeUp(p, 2.2, 4.6); slowMo(0.3, 1.1); }
  else if (u.hull === 'battleship') { view.closeUp(p, 1.8, 5); slowMo(0.5, 0.7); }
}

function fightTick(dt) {
  const b = app.battle;
  if (!b) { view.fxRate = 1; return; }
  let slow = 1;
  if (app.slow && !app.paused) {
    app.slow.t += dt;
    const k = app.slow.t / app.slow.life;
    if (k >= 1) app.slow = null; else slow = app.slow.f + (1 - app.slow.f) * Math.max(0, (k - 0.6) / 0.4);
  }
  // Effects keep pace with the fight, but not all the way: at 4x they still read.
  view.fxRate = app.paused ? 0 : slow * (app.speed >= 4 ? 2.2 : app.speed >= 2 ? 1.45 : 1);
  if (app.intro > 0) { if (!app.paused) app.intro -= dt; }
  else if (!b.over && !app.paused) {
    app.acc += dt * app.speed * slow;
    const T = 1 / RULES.tickHz;
    let n = 0;
    while (app.acc >= T && !b.over && n < 40) {
      const snap = snapshotBattle(b);
      Orders.planner(b);
      step(b);
      detectStepPowers(b, snap);
      handleEvents(b);
      showStatuses(view, b, u => { const p = view.posOf(keyOf(u)); return p ? [p.x, p.y, p.z] : u.pos; });
      app.acc -= T; n++;
    }
  }
  Boss.bossFrame(dt * view.fxRate);
  if (app.sheetFor && app.sheetFor.uid) { const u = b.units.find(x => x.uid === app.sheetFor.uid); if (u && $('shHull')) setText('shHull', Math.max(0, Math.round(u.hp)) + '/' + u.maxHp); }
  sound.heat(app.paused ? 0 : Math.min(1, 0.25 + view.dir.heat));
  const t = Math.max(0, RULES.fightCapS - Math.floor(b.tick / RULES.tickHz));
  setText('clock', '0:' + String(t).padStart(2, '0'));
  if (b.colony) {
    const chp = Math.max(0, Math.round(b.colony.hp + (app.pend.get(b.colony.uid) || 0)));
    const html = chp + (b.shieldLeft > 0 ? '<span class="sh">+' + Math.round(b.shieldLeft) + '</span>' : '');
    if (app.colHtml !== html) { app.colHtml = html; $('colonyPill').innerHTML = html; $('colonyPill').previousElementSibling.textContent = b.shieldLeft > 0 ? 'Colony + shield' : 'Colony'; }
  }
  // Tug of war: what is left of each side, by hull.
  const mass = sd => b.units.reduce((n, u) => n + (u.side === sd && !u.kind && !(u.dormant && (u.hatchOf || u.guestOf)) ? Math.max(0, u.hp + (app.pend.get(u.uid) || 0)) : 0), 0);
  const m0 = mass(0), m1 = mass(1);
  $('tugA').style.transform = `scaleX(${(m0 / Math.max(1, m0 + m1)).toFixed(3)})`;
  const alive = sd => b.units.filter(u => (u.alive || (app.pend.get(u.uid) || 0) > 0) && u.side === sd && !u.kind).length;
  setText('tallyA', alive(0)); setText('tallyH', alive(1));
  // The last blast plays out before the debrief comes up.
  if (b.over && !app.resultShown && !app.paused) {
    app.outro += dt;
    if (!app.called && (app.skipped || !view.blast.busy || app.outro > 4)) {
      app.called = true; app.outro = app.skipped ? 1.1 : 0;
      const won = b.result === 'win';
      banner(b.why, app.s.duel ? (won ? 'You win' : app.s.duel.name + ' wins') : b.chase ? (won ? 'None of them got home' : 'They got away') : won ? 'Wave stopped' : b.colonyFell ? 'The colony is gone' : 'The wave got through', won ? 'win' : 'loss', 1900);
      sound.play(won ? 'win' : 'lose'); Radio.over(b); buzz(won ? [30, 50, 30] : 160);
    }
    if (app.called && app.outro > 1.7) { app.resultShown = true; app.called = false; showResult(); }
  }
}
function setText(id, v) { v = String(v); const el = $(id); if (el.textContent !== v) el.textContent = v; }

function skipFight() {
  const b = app.battle;
  if (!b) return;
  Intro.skipFightOpening();
  while (!b.over) step(b);
  sweepSky();
  for (const u of b.units) if (!u.alive) app.blown.add(u.uid);
  app.intro = 0; app.slow = null; app.skipped = true; setPaused(false);
}

function showResult() {
  closeSheet(); app.sel = null; $('toast').style.display = 'none';
  view.setDirector(false); view.fxRate = 1; view.cam.tDist = 6.6; view.epic.lookAt = 0;
  sound.setMood('prep', app.s.exposure / 100);
  clearPowerTags(); Juice.clearDamage(); Juice.bossOpening(false); Boss.clearBoss();
  const s = app.s, b = app.battle;
  if (s.duel) return Rivals.finish(s, b);
  const res = b.chase ? G.settleChase(s, b) : G.resolveFight(s, b);
  app.battle = null;
  if (app.mode === 'play') {
    if (s.phase === 'over' && s.camp) { if (settings.remember !== false) saveNotes(keepNotes(s, loadNotes())); refresh(); return War.finished(s); }
    if (s.phase === 'over') { if (settings.remember !== false) saveNotes(keepNotes(s, loadNotes())); clearRun(slotOf(s)); app.rec = recordRun({ won: s.over.won, clean: s.over.won && b.result === 'win', round: s.round, exposure: s.exposure }); app.extras = Replay.settle(s, { clean: s.over.won && b.result === 'win' }); }
    else saveRun(s);
  }
  if (s.phase === 'over') { stopWatch(); return endScreen(res.entry); }
  debrief(res.entry);
}

const damageBars = list => { const top = Math.max(1, ...list.map(x => x.dealt)); return list.map(x => `<div class="dmgrow ${x.alive ? '' : 'out'}"><span>${esc(x.name)}</span><i><em style="width:${Math.round(100 * x.dealt / top)}%"></em></i><b>${x.dealt}</b>${x.kills ? `<small>${x.kills} kill${x.kills === 1 ? '' : 's'}</small>` : '<small></small>'}</div>`).join(''); };
// The report between rounds. Also what a run saved here comes back to.
// still: the same report again, for a second pick of salvage.
function debrief(e, still = false) {
  const s = app.s, won = e.result === 'win';
  const colonyLine = e.colonyDamage ? `<div><span>Colony damage${e.shielded ? ' (shields soaked ' + e.shielded + ')' : ''}</span><span>+${e.colonyExp}</span></div>` : (e.shielded ? `<div><span>Shields soaked ${e.shielded}</span><span>+0</span></div>` : '');
  const lossBase = G.lossBase(s, s.wave.boss);
  const ledger = `<div class="ledger">
    ${!won ? `<div><span>Round lost</span><span>+${lossBase}</span></div>` : ''}
    ${e.survivorPts ? `<div><span>${won ? 'Escaped hunter hulls' : 'Surviving hunter hulls'} (${e.survivorPts} point${e.survivorPts === 1 ? '' : 's'})</span><span>+${e.survivorPts * (won ? RULES.exposure.escapePoint : RULES.exposure.perSurvivorPoint)}</span></div>` : ''}
    ${colonyLine}
    ${e.heard ? `<div><span>The Listener’s signal</span><span>+${e.heard}</span></div>` : ''}
    ${e.chase && e.chase.gained ? `<div><span>Pressing on</span><span>+${e.chase.gained}</span></div>` : ''}
    <div class="tot"><span>Exposure</span><span>${e.exposure}/100</span></div>
  </div>`;
  const back = e.lost.filter(n => !(e.gone || []).includes(n));
  // Unclaimed Freight is whole again by the next fight, so it is never on the repair list.
  const whole = s.fleet.filter(f => f.power === 'freight').map(f => f.name), hurt = back.filter(n => !whole.includes(n)), same = back.filter(n => whole.includes(n));
  let notes = hurt.length ? `<p>Damaged: <b>${hurt.map(esc).join(', ')}</b> (60% hull until repaired).</p>` : e.lost.length ? '' : '<p>No allied hulls lost.</p>';
  if (same.length) notes += `<p><b>${same.map(esc).join(', ')}</b> was knocked out, and will be whole again next fight.</p>`;
  if (e.razed.length) notes += `<p style="color:var(--warn)">Surface batteries lost: ${e.razed.map(esc).join(', ')}.</p>`;
  if (e.colonyDamage && e.raiders && e.raiders.length) notes += `<p style="color:var(--warn)">The colony lost ${e.colonyDamage} hull to ${e.raiders.slice(0, 2).map(r => (r.n > 1 ? r.n + ' ' : 'a ') + esc(r.name) + (r.n > 1 ? 's' : '')).join(' and ')}${e.raiders.length > 2 ? ' and others' : ''}.</p>`;
  if (e.burst >= 60) notes += `<p style="color:var(--warn)">Bursting shells did ${e.burst} damage to ships standing side by side.</p>`;
  if (e.colonyFound) notes += `<p style="color:var(--amber)">The hunter sighted the colony. Later waves will target it.</p>`;

  if (e.loot) notes += `<p style="color:var(--fog)">Your ships brought home ${e.loot} Flux.</p>`;
  notes += Replay.reportNote(e) + Fields.report(e) + Orders.report(e);
  const n = Story.fieldNotes(s, e), c = e.chase, tail = s.chase;
  const mine = tail && Chase.ours(tail), them = tail && Chase.theirs(tail), ol = tail && Chase.ordersLeft(tail);
  const tailBlock = tail ? `<div class="sect">Press on?</div><div class="chase">
    <div class="ch-row"><span>Your ${tail.fit.length} ships still flying</span><i><em style="width:${Math.round(100 * mine / Math.max(mine, them))}%"></em></i><b>${mine}</b></div>
    <div class="ch-row foe"><span>${esc(Chase.namesOf(tail).replace(/^a/, "A"))}</span><i><em style="width:${Math.round(100 * them / Math.max(mine, them))}%"></em></i><b>${them}</b></div>
    <p class="ch-dim">${tail.fit.map(x => esc(fleetShip(x.uid).name) + ' <b class="' + (x.frac < 0.5 ? 'warnt' : '') + '">' + Math.round(100 * x.frac) + '%</b>').join(', ')}</p>
    <p><b class="cool">Win:</b> each ship still flying earns a stripe, ${Chase.PCT}% more hull and damage for the rest of the run, and you take two pieces of salvage.</p>
    <p><b class="warnt">Lose:</b> no salvage at all, and at least ${Chase.CHASE.breach} more Exposure. Win or lose, a ship knocked out needs repair.</p>
    ${ol == null ? '' : `<p class="ch-dim">${ol ? `Energy for ${ol} more order${ol === 1 ? '' : 's'}.` : 'No Energy left for orders.'} Too far out for the colony’s guns.</p>`}
    <div class="opts"><button class="choice" id="pressOn"><span class="opt-txt"><b>Press on →</b><small>Its rearguard never joined the fight. Catch it now</small></span></button></div></div>` : '';
  const after = c ? `<p>${c.kills} of ${c.size} destroyed in ${c.seconds}s.${c.striped.length ? ` A stripe for <b>${c.striped.map(esc).join(', ')}</b>: ${Chase.PCT}% more hull and damage.` : ''}${c.gained ? ` <span style="color:var(--warn)">Exposure +${c.gained}.</span>` : ''}</p>${c.lost.length ? `<p style="color:var(--warn)">Knocked out: <b>${c.lost.map(esc).join(', ')}</b> (60% hull until repaired).</p>` : ''}${c.won ? '' : '<p style="color:var(--warn)">The salvage went with them.</p>'}<div class="sect">Before that, the wave was stopped</div>` : '';
  if (app.mode === 'play') saveRun(s);
  showModal(`${e.round === lastRound(s) - 1 && !tail && !still ? scene('gate') : ''}<div class="eyebrow">Debrief / round ${e.round} of ${lastRound(s)}</div>
    <h1 class="${(c ? c.won : won) ? 'win' : 'loss'}">${c ? (c.won ? 'None of them got home' : 'They got away') : won ? 'Wave stopped' : 'The wave got through'}</h1>
    ${after}
    <div class="tally">
      <div><b class="${won ? 'cool' : ''}">${e.kills}/${e.waveSize}</b><small>Destroyed</small></div>
      <div><b>${e.seconds}s</b><small>Duration</small></div>
      <div><b class="gold">${s.colony.hp}</b><small>Colony</small></div>
      <div><b class="${e.exposure >= 70 ? 'warn' : ''}">${e.exposure}</b><small>Exposure</small></div>
    </div>
    <p class="planline">${esc(PLAN_PAST[e.plan] || '')}</p>
    ${notes}
    ${tailBlock}
    ${n.sign ? `<div class="sect">Observation</div><p class="story">${esc(n.sign)}</p>` : ''}${n.voices.map(said).join('')}
    <div class="sect">${!s.salvage.length ? 'Salvage' : s.salvageTwice ? 'Salvage · take two' : c && c.won ? 'Salvage · take one more' : 'Salvage · take one'}</div>
    <div class="opts">${s.salvage.length ? '' : '<button class="primary" data-salv="0"><b>Next round →</b></button>'}${s.salvage.map((o, i) => {
      const dpwr = o.kind === 'derelict' ? (POWERS[o.id] || '') : '';
      return `<button class="choice" data-salv="${i}"><i class="radio"></i><span class="opt-txt"><b>${esc(o.title)}</b><small>${esc(o.text)}</small>${dpwr ? `<span class="opt-pwr">${esc(dpwr)}</span>` : ''}</span></button>`;
    }).join('')}</div>
    ${c ? `<div class="sect">Damage dealt, pressing on</div>${damageBars(c.fleet)}` : ''}
    <div class="sect">Damage dealt</div>${damageBars([...(e.fleet || []), ...(e.guns || [])])}
    <div class="sect">Exposure</div>${ledger}
    <div class="sect">Tonight on Earth</div><p class="news">${esc(n.news)}</p>`);
  if (!c) Radio.report(n.voices, s); // said once
  Juice.dressReport($('modalBox'), { salvage: s.salvage, thumb: shipThumb, onTick: i => sound.play('tick', { step: i }), still: still || !!c });
  if (still) $('modalBox').querySelector('[data-salv]').scrollIntoView({ block: 'center' });
  for (const btn of document.querySelectorAll('[data-salv]')) btn.onclick = () => pickSalvage(+btn.dataset.salv);
  if ($('pressOn')) $('pressOn').onclick = pressOn;
  refresh();
}

function pressOn() { closeModal(); $('banner').classList.remove('show'); launch(true); }

const PLAN_PAST = { mass: 'It came all at once.', reserve: 'It held part of the wave back.', pincer: 'It came from both sides of the moon.', feint: 'It opened with decoys.', siege: 'It came for the colony.', listen: 'It left something behind the moon to listen.' };

function pickSalvage(i) {
  const s = app.s;
  const inc = G.incomePreview(s), hpWas = s.colony.hp;
  const r = G.pickSalvage(s, i);
  if (!r.ok) return toast(r.msg);
  sound.play('fit');
  if (s.phase === 'salvage') { toast(r.msg + ' taken. One more'); return debrief(s.history.at(-1), true); }
  closeModal(); $('banner').classList.remove('show');
  if (s.phase === 'route') { refresh(); return War.route(s); }
  roundOpens(s, inc, hpWas);
}
// The way on across a campaign moon. A rest leads straight back to the map.
function takeRoute(id) {
  const s = app.s, inc = G.incomePreview(s), hpWas = s.colony.hp, r = G.takeRoute(s, id);
  if (!r.ok) return toast(r.msg);
  if (s.phase === 'route') { refresh(); War.route(s); return toast(War.restLine()); }
  War.close(); roundOpens(s, inc, hpWas);
}
function roundOpens(s, inc, hpWas) {
  if (app.mode === 'play') app.tab = s.fleet.length < G.cap(s) + 1 ? 'vault' : 'fleet';
  const mended = s.colony.hp - hpWas;
  toast(`Round ${s.round}: +${inc.base + inc.win + inc.interest} Flux${mended > 0 ? ', domes mend ' + mended : ''}`);
  const opened = Object.entries(VAULT_LEVEL_ROUND).find(([lv]) => +lv > 1 && G.levelRound(s, lv) === s.round);
  // Later notes wait their turn, and are dropped if the player has already launched.
  const later = (ms, msg) => setTimeout(() => {
    if (app.s !== s || s.phase !== 'prep') return;
    if ($('modal').classList.contains('open')) later(1200, msg); else toast(msg);
  }, ms);
  if (opened) later(2300, 'Bigger ships are coming up in the vault.');
  if (s.round > 1 && G.cap(s) > G.cap({ ...s, round: s.round - 1 })) later(4500, 'Fleet cap is now ' + G.cap(s) + '.');
  refresh();
  storyMessage();
  Replay.between(s);
}

// Each ship's whole run, added up.
function career(s) {
  const m = new Map();
  for (const h of s.history) for (const x of h.fleet || []) { const c = m.get(x.uid) || { name: x.name, dealt: 0, kills: 0, alive: true }; c.dealt += x.dealt; c.kills += x.kills; m.set(x.uid, c); }
  return [...m.values()].sort((a, b) => b.dealt - a.dealt);
}
function endScreen(e) {
  const s = app.s;
  refresh();
  const wins = s.history.filter(h => h.result === 'win').length;
  const won = s.over.won;
  const clean = won && e && e.result === 'win';
  const end = Story.ending(s, e);
  showModal(`${scene(end.scene)}<div class="eyebrow">${LEVELS[s.level].name} // seed ${s.seed}${Replay.runLabel(s)}</div>
    <h1 class="${won ? 'win' : 'loss'}">${clean ? 'The hunter loses the trail' : won ? 'Earth is still hidden' : 'Earth is found'}</h1>
    <p>${esc(s.over.why)}</p>
    ${end.sign ? `<p class="story">${esc(end.sign)}</p>` : ''}<p class="story">${esc(end.text)}</p>${end.lastWords ? said({ name: 'Hunter', text: end.lastWords }) : ''}${end.lisbon ? `<p class="story">${esc(end.lisbon)}</p>` : ''}
    <div class="sect">${won ? 'The morning news' : 'The last bulletin'}</div>${end.bulletin.map(h => `<p class="news">${esc(h)}</p>`).join('')}
    ${end.costs.length ? `<div class="sect">What it cost them</div>${end.costs.map(c => `<p class="news">${esc(c)}</p>`).join('')}` : ''}
    <p class="planline">${esc(end.verdict)}</p>
    <div class="tally">
      <div><b class="${won ? 'cool' : 'warn'}">${wins}/${s.history.length}</b><small>Waves stopped</small></div>
      <div><b class="${s.exposure >= 100 ? 'warn' : ''}">${s.exposure}/100</b><small>Exposure</small></div>
      <div><b class="gold">${s.colony.hp}</b><small>Colony</small></div>
    </div>
    ${app.mode === 'play' && app.rec ? `<p class="planline">${app.rec.survived} of ${app.rec.runs} runs survived${won && app.rec.streak > 1 ? ' · ' + app.rec.streak + ' in a row' : ''}${won && s.exposure === app.rec.lowExposure ? ' · your lowest Exposure yet' : ''}</p>` : ''}
    ${app.mode === 'play' ? Replay.endBlock(s, app.extras) : ''}
    <div class="sect">Your fleet's damage</div>${damageBars(career(s).slice(0, 6))}
    <div class="sect">Rounds</div>
    <div class="ledger">${s.history.map(h => `<div><span>R${h.round} · ${h.result === 'win' ? 'Stopped' : 'Breach'} · ${esc(BEARINGS[h.approach].name)}</span><span>+${h.gained ?? h.exposureDelta}</span></div>`).join('')}${lastSplit(s)}</div>
    <div class="opts">
      <button class="primary" id="eAgain"><b>Play again →</b></button>
      <button class="outline" id="eLevel" style="display:none"></button>
      <button class="outline" id="eSame"><b>Replay this seed</b></button>
      <button id="eWatch"><b>Watch planner play this seed</b></button>
      <button id="eTitle"><b>Return to title</b></button>
    </div>`);
  Radio.lastWords(end.lastWords);
  Juice.dressReport($('modalBox'), { thumb: shipThumb, onTick: i => sound.play('tick', { step: i }) });
  Replay.bindEnd(s, app.extras);
  $('eTitle').onclick = () => { app.s = null; history.replaceState(null, '', location.pathname + location.search); titleScreen(); };
  $('eAgain').onclick = () => startRun('play', Date.now() % 100000, s.level);
  if (s.level === 'calm' && won || s.level !== 'calm' && !won) {
    const other = won ? 'standard' : s.level === 'relentless' ? 'standard' : 'calm', b = $('eLevel');
    b.style.display = ''; b.innerHTML = `<b>${won ? 'Step up to' : 'Try'} ${LEVELS[other].name}</b>`;
    b.onclick = () => { settings.level = other; saveSettings(); startRun('play', Date.now() % 100000, other); };
  }
  $('eSame').onclick = () => startRun('play', s.seed, s.level, null, s.x || null);
  $('eWatch').onclick = () => startRun('watch', s.seed, s.level, null, s.x || null);
}

// ---------- watch mode ----------
function stopWatch() {
  if (app.watch) { app.watch.stop = true; app.watch = null; }
  $('caption').style.display = 'none';
  if (app.s) $('hunterLine').style.display = '';
}
function caption(text) {
  const c = $('caption');
  c.innerHTML = `<span class="pl-tag">Planner</span><span class="pl-msg">${esc(text)}</span><button class="take" id="takeOver">Take over</button>`;
  c.style.display = 'flex';
  $('hunterLine').style.display = 'none';
  $('takeOver').onclick = () => { stopWatch(); app.mode = 'play'; app.speed = 1; setSpeed(1); refresh(); toast('You have the fleet.'); Replay.between(app.s); };
}
const wait = (ms, token) => new Promise(r => setTimeout(r, ms)).then(() => { if (token.stop) throw new Error('stopped'); });
async function runWatch() {
  stopWatch();
  const token = { stop: false };
  app.watch = token;
  const s = app.s;
  s.helped = true; // a run the planner touched earns nothing
  try {
    closeModal();
    while (s.phase !== 'over') {
      if (s.phase === 'prep') {
        caption('Round ' + s.round + '. ' + (s.wave.voice || s.wave.lines[0]));
        await wait(2600, token);
        if (s.sector && !s.sector.pick) { const r = chooseSector(s, s.sector.options[0]); caption(r.msg); refresh(); await wait(1900, token); }
        if (s.field) { caption(Fields.caption(s)); await wait(3000, token); }
        const lines = Bot.smartPrep(s);
        app.tab = 'fleet';
        refresh();
        for (const l of lines) { caption(l); await wait(1900, token); }
        view.lookAtDir(BEARINGS[s.wave.approach].dir, 0.3);
        caption('Launch the fight.');
        await wait(1200, token);
        setSpeed(2);
        launch();
      }
      if (s.phase === 'fight') {
        while (s.phase === 'fight') await wait(150, token);
      }
      if (s.phase === 'salvage') {
        await wait(2200, token);
        if (Chase.worthIt(s)) { caption('The fleet is in good shape. Press on.'); await wait(1400, token); pressOn(); continue; }
        if (!s.salvage.length) { pickSalvage(0); await wait(800, token); continue; }
        const choice = Bot.smartSalvageIndex(s);
        caption('Salvage: ' + s.salvage[choice].title + '.');
        await wait(1400, token);
        pickSalvage(choice);
        await wait(800, token);
      }
      if (s.phase === 'fight' && !app.battle) await wait(300, token);
    }
    caption('Run over.');
  } catch (e) { if (e.message !== 'stopped') throw e; }
}

// ---------- the guided first run ----------
const inPrep = () => app.s && app.mode === 'play' && app.s.phase === 'prep' && !$('modal').classList.contains('open');
const noSheet = () => !$('sheet').classList.contains('open');
// A fight on screen with nothing over it.
const fightClear = () => app.mode === 'play' && app.battle && app.intro <= 0 && !app.battle.over && noSheet() && !$('modal').classList.contains('open');
const guide = new Guide([
  { id: 'vault', when: () => inPrep() && noSheet(), at: () => { if (app.tab !== 'vault') { app.tab = 'vault'; refresh(); } return document.querySelector('#cards .card'); },
    done: () => app.s && (app.s.fleet.length > 0 || !noSheet()), text: '<b>The vault.</b> Every ship is one of a kind. Tap one to see what it does.' },
  { id: 'pull', when: () => inPrep() && !app.s.fleet.length && !noSheet() && !!$('shPull'), at: () => $('shPull'),
    done: () => app.s && app.s.fleet.length > 0, text: 'Flux is your money. <b>Pull</b> brings this ship through the gate.' },
  { id: 'place', when: () => inPrep() && app.s.fleet.length > 0 && noSheet(), done: () => app.s && G.deployed(app.s).length > 0,
    text: 'Drag to turn the moon, then <b>tap a lit cell</b> to station your ship. The amber glow is the colony you are guarding.' },
  { id: 'form', when: () => inPrep() && G.deployed(app.s).length > 0 && noSheet(), at: () => (app.s.fleet.some(f => !f.placed) ? $('formBtn') : document.querySelector('#tabs [data-tab=vault]')),
    done: () => app.s && (G.deployed(app.s).length > 1 || app.s.round > 1), ok: 'Got it', text: 'Two ships beat one. Pull another, then tap <b>Form up</b> and it finds its own place. Later on, moving ships that have fought costs Energy, and the button shows how much.' },
  { id: 'scan', when: () => inPrep() && G.deployed(app.s).length > 0 && noSheet(), at: () => $('scanBtn'), done: () => app.s && (app.s.scanned || app.s.round > 1), ok: 'Not now',
    text: 'A <b>scan</b> spends Energy to show which side the wave comes from, and how. Energy refills every round.' },
  { id: 'launch', when: () => inPrep() && G.deployed(app.s).length > 0 && noSheet(), at: () => $('fightBtn'), done: () => app.s && (app.s.phase !== 'prep' || app.s.round > 1),
    get text() { return 'When you are happy, <b>launch</b>. Your ships fight by themselves' + (app.s && G.ordersOn(app.s) ? ', and Energy you have left pays for orders during the fight.' : '.'); } },
  { id: 'fight', when: () => fightClear(), at: () => document.querySelector('#fightBar .spd'), ok: 'Got it', done: () => app.s && app.s.round > 1,
    text: 'Drag and pinch to look around. Speed it up here, or tap a ship to see how it is doing.' },
  { id: 'orders', when: () => fightClear() && app.battle.orders && app.battle.orders.energy >= ORDER.cost, at: () => document.querySelector('[data-order=guns]'), ok: 'Got it', done: () => app.battle && app.battle.orders && app.battle.orders.used.length > 0,
    text: 'Energy you saved pays for <b>orders</b>. Give one when it counts, or pause first and think.' },
  { id: 'salvage', when: () => app.s && app.mode === 'play' && app.s.phase === 'salvage' && !!document.querySelector('[data-salv]'), at: () => document.querySelector('[data-salv]'), ok: 'Got it', done: () => app.s && app.s.round > 1,
    text: 'After each fight, <b>take one</b> piece of salvage. Spare parts fit any ship with a free slot.' },
  { id: 'exposure', when: () => inPrep() && app.s.round > 1 && noSheet(), at: () => $('instExp'), ok: 'Got it',
    text: '<b>Exposure</b> is the one to watch. At 100 the hunter has found Earth. Tap any number up here to see what it means.' },
  { id: 'refit', when: () => inPrep() && app.s.round > 1 && noSheet(), at: () => document.querySelector('#tabs [data-tab=fleet]'), ok: 'Got it',
    text: 'Tap a ship in your <b>fleet</b> to refit, repair or move it. Refits show on its hull.' },
  { id: 'colony', when: () => inPrep() && app.s.round > 2 && noSheet(), at: () => document.querySelector('#tabs [data-tab=colony]'), ok: 'Got it', done: () => app.s && app.s.defences.length > 1,
    text: 'The <b>colony</b> takes six defences. A flak battery and a shield dome go a long way.' },
  { id: 'hunter', when: () => inPrep() && app.s.round > 2 && noSheet(), at: () => document.querySelector('#tabs [data-tab=hunter]'), ok: 'Got it',
    text: 'The <b>hunter</b> learns from every ship it sees. This is what it thinks it knows about you.' },
  { id: 'ranged', when: () => inPrep() && noSheet() && app.s.fleet.some(f => G.isRanged(app.s, f)), at: () => document.querySelector('#tabs [data-tab=fleet]'), ok: 'Got it',
    text: 'The hunter has the range of a <b>red cell</b>, because a ship stood there for two fights. Move that ship one cell and the aim is wasted.' },
  { id: 'ambush', when: () => inPrep() && app.s.round > 1 && noSheet() && app.s.fleet.some(f => f.roles.includes('shade')), ok: 'Got it',
    text: 'You have a <b>Shade</b>. Scan, then hide it on the far side of the moon from the wave: its first shots there hit more than twice as hard.' },
], placeToast);

// ---------- input ----------
function onTap(x, y) {
  const s = app.s;
  if (!s || app.mode === 'title') return;
  const fight = s.phase === 'fight';
  if (fight && Intro.skipFightOpening()) { app.intro = 0.25; app.callouts(); return; }
  const shells = app.line === 'low' ? [LOW] : app.line === 'high' ? [HIGH] : [HIGH, LOW];
  const hit = view.pick(x, y, { shells, ships: !app.placing, surface: !app.placing });
  if (!hit) { if (app.placing) toast('Tap a cell on the sphere.'); return; }
  if ((hit.colony || hit.site != null) && s.duel) return;
  if (hit.colony) { app.tab = 'colony'; openSheet({ colony: true }); refresh(); return; }
  if (hit.site != null) { app.tab = 'colony'; openSheet({ site: hit.site }); refresh(); return; }
  if (hit.ship) {
    const [side, id] = hit.ship.split(':');
    if (side === 'a') {
      app.sel = 'f' + id; openSheet({ uid: +id }); if (!fight) refresh();
    } else openSheet({ hunter: +id });
    return;
  }
  if (fight || s.phase !== 'prep') return;
  if (app.placing) {
    const r = G.place(s, app.placing, hit.shell, hit.cell);
    if (r.ok) arrive(fleetShip(app.placing));
    act(r.ok && !r.msg ? { ...r, msg: Fields.note(s, hit.shell, hit.cell) } : r);
    return;
  }
  const occ = G.occupant(s, hit.shell, hit.cell);
  if (occ) { app.sel = 'f' + occ.uid; openSheet({ uid: occ.uid }); refresh(); }
  else toast(Fields.note(s, hit.shell, hit.cell));
}

function arrive(f) {
  view.enter('a:' + f.uid, 'gate'); sound.play('gate', earAt(cellPos(f.placed.shell, f.placed.cell))); buzz(20);
  app.placing = null;
}

function setupInput() {
  const cv = $('view');
  const pts = new Map();
  let down = null, pinch = null;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) down = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() };
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); down = null; }
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const p = pts.get(e.pointerId);
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) { view.zoom(pinch / d); view.userMoved(); } pinch = d;
      return;
    }
    if (down) down.moved += Math.abs(dx) + Math.abs(dy);
    if (!down || down.moved > 6) { view.rotate(-dx * 0.008, dy * 0.008); view.userMoved(); view.cam.yaw = view.cam.tYaw; view.cam.pitch = view.cam.tPitch; }
  });
  const up = e => {
    if (down && pts.size === 1 && down.moved <= 6) onTap(e.clientX, e.clientY);
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!pts.size) down = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); down = null; pinch = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); view.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); view.userMoved(); }, { passive: false });
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    const step = 0.16;
    if ('jliku o-='.includes(k) && k !== ' ') view.userMoved();
    if (k === 'j') view.rotate(-step, 0);
    else if (k === 'l') view.rotate(step, 0);
    else if (k === 'i') view.rotate(0, step);
    else if (k === 'k') view.rotate(0, -step);
    else if (k === 'u' || k === '-') view.zoom(1.1);
    else if (k === 'o' || k === '=') view.zoom(1 / 1.1);
    else if (k === ' ') { if (app.battle) { e.preventDefault(); togglePause(); } }
    else if (k === '1') setLine('low');
    else if (k === '2') setLine('high');
    else if (k === '3') setLine('both');
    else if (k === 'escape') { if (app.placing) { app.placing = null; refresh(); } else closeSheet(); }
    else return;
  });
  window.addEventListener('resize', () => { view.resize(); insets(); });
  const wake = () => { app.touched = performance.now(); sound.unlock(); };
  for (const ev of ['pointerdown', 'pointerup', 'keydown', 'touchend']) window.addEventListener(ev, wake, { capture: true, passive: true });
  window.addEventListener('pointermove', () => { app.touched = performance.now(); }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { sound.sleep(); if (app.battle && !app.battle.over) setPaused(true); }
    else { app.lastFrame = performance.now(); if (sound.s) sound.unlock(); }
  });

  for (const b of document.querySelectorAll('#lines button')) b.onclick = () => setLine(b.dataset.line);
  for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => { app.tab = b.dataset.tab; if (app.tab !== 'fleet') app.placing = null; sound.play('tab'); closeSheet(); refresh(); };
  $('rerollBtn').onclick = () => act(G.rerollOffers(app.s), 'buy');
  $('cards').addEventListener('click', e => {
    const c = e.target.closest('.card'); if (!c) return;
    if (c.dataset.uid) {
      const uid = +c.dataset.uid, f = fleetShip(uid);
      const inn = app.placing && app.placing !== uid && fleetShip(app.placing);
      if (app.s.phase === 'prep' && inn && !inn.placed && f.placed && G.deployed(app.s).length >= G.cap(app.s)) { const r = act(G.place(app.s, inn.uid, f.placed.shell, f.placed.cell)); if (r.ok) arrive(inn); } // swap it in, as the hint says
      else if (app.s.phase === 'prep' && !f.placed && app.placing !== uid) { app.placing = uid; app.line = lineOf(f.roles[0]); app.sel = 'f' + uid; closeSheet(); }
      else { app.placing = null; app.sel = 'f' + uid; openSheet({ uid }); }
      refresh();
    } else if (c.dataset.vault) { app.sel = 'v' + c.dataset.vault; openSheet({ vault: c.dataset.vault }); refresh(); }
    else if (c.dataset.hunter) openSheet({ hunter: +c.dataset.hunter });
    else if (c.dataset.colony) openSheet({ colony: true });
    else if (c.dataset.site) { openSheet({ site: +c.dataset.site }); refresh(); }
  });
  $('doctrine').addEventListener('click', e => { const d = e.target.closest('.doc'); if (d) openSheet(d.dataset.pack ? { pack: 1 } : d.dataset.field ? { field: 1 } : d.dataset.strange ? { strange: d.dataset.strange } : d.dataset.desk ? { desk: d.dataset.desk } : { role: d.dataset.role }); });
  $('scanBtn').onclick = () => { if (app.s.duel) return Rivals.help(app.s); const r = act(G.scan(app.s)); if (r.ok) { sound.play('scan'); buzz(20); app.tab = 'hunter'; view.lookAtDir(BEARINGS[app.s.wave.approach].dir, 0.35); refresh(); } };
  $('fightBtn').onclick = () => launch();
  $('formBtn').onclick = () => {
    const s = app.s, r = Bot.formUp(s);
    app.placing = null;
    r.placed.forEach((f, i) => { view.enter('a:' + f.uid, 'gate', i * 0.14); });
    if (r.placed.length) { sound.play('gate'); buzz(20); }
    const said = r.placed.length ? (r.moved ? r.moved + (r.moved === 1 ? ' ship shifts' : ' ships shift') + ' position' + (r.spent > 0 ? ' for ' + r.spent + ' Energy.' : '.') : r.placed.length === 1 ? r.placed[0].name + ' takes station.' : r.placed.length + ' ships take station.') : r.short ? r.short.name + ' needs ' + G.moveCost(r.short) + ' Energy to leave reserve, and you have ' + G.energyLeft(s) + '.' : 'Already in formation.';
    toast(r.aimed && r.aimed.length ? said + ' ' + r.aimed[0].name + ' is still in a ranged cell.' : r.idle ? said + ' ' + r.idle.name + ' is not in this fight, because the fleet is full. Tap its card to swap it with ' + r.least.name + '.' : said);
    app.tab = 'fleet'; refresh();
  };
  for (const g of document.querySelectorAll('[data-gauge]')) g.onclick = () => { if (app.s && app.s.phase === 'prep') { sound.play('tap'); openSheet({ gauge: g.dataset.gauge }); } };
  document.addEventListener('click', e => { if (e.target.closest('button, .doc') && !e.target.closest('#fightBtn, #formBtn, #scanBtn, [data-refit], [data-build], #shPull, #tabs button')) sound.play('tap'); }, true);
  $('hunterLine').onclick = () => { app.tab = 'hunter'; refresh(); };
  const openMenu = () => { if (app.s) menuScreen(); else titleScreen(); };
  $('menuBtn').onclick = openMenu;
  $('fightMenuBtn').onclick = openMenu;
  $('pauseBtn').onclick = togglePause;
  $('skipBtn').onclick = skipFight;
  for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => setSpeed(+b.dataset.speed);
}
function setLine(l) { app.line = l; refresh(); }
function setSpeed(x) { app.speed = x; for (const b of document.querySelectorAll('[data-speed]')) b.classList.toggle('on', +b.dataset.speed === x); }
function setPaused(p) { app.paused = p; $('pauseBtn').textContent = p ? 'Resume' : 'Pause'; $('pauseBtn').classList.toggle('on', p); }
function togglePause() { if (app.battle) setPaused(!app.paused); }

// ---------- per-frame sync to the view ----------
function syncView() {
  const s = app.s;
  if (!s || Intro.filming()) { view.syncShips([]); view.setHighlight({}); return; }
  const list = [];
  const b = app.battle;
  if (b) {
    for (const u of b.units) {
      if (u.kind || u.dormant) continue;
      const pend = app.pend.get(u.uid) || 0;
      const vis = u.side === 0 || b.seen[0].has(u.uid);
      const ls = u.side === 1 ? b.lastSeen[0].get(u.uid) : null;
      list.push({ key: (u.side ? 'h:' : 'a:') + u.uid, spec: u, side: u.side, pos: u.pos, face: u.facing, fight: true,
        heading: u.move ? cellPos(u.move.toShell, u.move.toCell) : null,
        hp: u.hp + pend, maxHp: u.maxHp, cloaked: u.cloaked, visible: vis, echo: ls ? ls.pos : null, alive: u.alive || pend > 0, selected: u.side === 0 && app.sel === 'f' + u.uid, boss: Boss.isBoss(u) });
    }
    view.setShellView('both');
    view.setHighlight({});
    if (b.colony) view.setColony({ hp: b.colony.hp + (app.pend.get(b.colony.uid) || 0), maxHp: COLONY.hp, shield: b.shieldLeft, alive: b.colony.alive || (app.pend.get(b.colony.uid) || 0) > 0 });
    view.setDefences(b.units.filter(u => u.kind === 'defence').map(u => ({ site: u.site, type: u.type, hp: u.hp + (app.pend.get(u.uid) || 0), maxHp: u.maxHp, alive: u.alive || (app.pend.get(u.uid) || 0) > 0 })), { markers: false });
  } else {
    for (const f of s.fleet) {
      if (!f.placed) continue;
      const st = shipStats(f, G.playerRoleCounts(s));
      list.push({ key: 'a:' + f.uid, spec: f, side: 0, pos: cellPos(f.placed.shell, f.placed.cell), face: null, hp: st.hp * (f.damaged ? RULES.damagedHp : 1), maxHp: st.hp,
        cloaked: false, visible: true, alive: true, selected: app.sel === 'f' + f.uid, damaged: f.damaged });
    }
    if (s.scanned && s.phase === 'prep') {
      s.wave.ships.forEach((w, i) => {
        const st = shipStats(w, null);
        list.push({ key: 'h:' + (100 + i), spec: w, side: 1, pos: cellPos(APPROACH, w.cell), face: null, hp: st.hp, maxHp: st.hp, cloaked: false, visible: true, alive: true, selected: false });
      });
    }
    if (s.duel) list.push(...Rivals.ghosts(s));
    view.setShellView(app.line);
    const shieldUp = s.defences.filter(d => d.type === 'shield').reduce((n, d) => n + Math.round(DEFENCES.shield.shield * (d.reinforced ? REINFORCE.shield : 1)), 0);
    view.setColony({ hp: s.colony.hp, maxHp: COLONY.hp, shield: shieldUp, alive: s.colony.hp > 0 });
    view.setDefences(s.defences.map(d => ({ site: d.site, type: d.type, hp: 1, maxHp: 1, alive: true })),
      { markers: s.phase === 'prep' && app.tab === 'colony', selected: app.sel && app.sel[0] === 'd' ? +app.sel.slice(1) : -1 });
    const place = new Set();
    if (app.placing && s.phase === 'prep') {
      // With the fleet full, a ship from reserve can only take another's place.
      const pf = fleetShip(app.placing), fullSwap = !!pf && !pf.placed && G.deployed(s).length >= G.cap(s);
      for (const shell of [LOW, HIGH]) for (const c of BOARD) if (!!G.occupant(s, shell, c.id) === fullSwap && !(s.duel && !isOurs(c.id))) place.add(shell + ':' + c.id);
    }
    const occupied = new Set();
    for (const f of s.fleet) if (f.placed) occupied.add(f.placed.shell + ':' + f.placed.cell);
    const sel = app.sel && app.sel[0] === 'f' ? fleetShip(+app.sel.slice(1)) : null;
    const ranged = new Set(s.phase === 'prep' ? s.fleet.filter(f => G.isRanged(s, f)).map(f => f.placed.shell + ':' + f.placed.cell) : []);
    view.setHighlight({ place, occupied, ranged, zones: s.scanned ? G.approachDirOf(s) : null, selected: sel && sel.placed ? sel.placed.shell + ':' + sel.placed.cell : null });
  }
  view.syncShips(list);
}

function insets() {
  const s = app.s; if (!s || app.mode === 'title') return view.setInset(0, 0);
  const wide = window.innerWidth >= 900 && window.innerWidth > window.innerHeight * 4 / 3;
  if (s.phase === 'fight') return view.setInset(50, 58 + Orders.height());
  if (wide) return view.setInset(0, 0);
  const sheet = $('sheet'), open = sheet.classList.contains('open');
  view.setInset($('topHud').offsetHeight, open ? Math.max(sheet.offsetHeight, $('tray').offsetHeight) : $('tray').offsetHeight);
}
function frame(dt) {
  if (app.s && app.s.phase === 'fight') fightTick(dt); else view.fxRate = 1;
  Orders.frame();
  syncView();
  Intro.frame(dt, dt * view.fxRate);
  view.frame(dt, app.s ? app.s.phase : 'title');
  updatePowerTags(dt * (view.fxRate || 0));
  mood(dt);
  Radio.frame(dt);
  sound.tick();
}
// A strange sector colours the sky and the edge of the screen.
function setSky(tint) {
  view.setStrange(tint);
  const el = $('sky');
  if (tint) el.style.setProperty('--tint', tint);
  el.classList.toggle('on', !!tint);
}
// The sky, the edge of the screen and the score all follow the danger.
function mood(dt) {
  const s = app.s, b = app.battle;
  view.dread = s ? s.exposure / 100 : 0;
  const hp = !s ? 1 : (b && b.colony ? Math.max(0, b.colony.hp) : s.colony.hp) / COLONY.hp;
  Juice.warn(!s || app.mode === 'title' ? 0 : hp < 0.25 || s.exposure >= 80 ? 2 : hp < 0.45 || s.exposure >= 60 ? 1 : 0);
  sound.danger(!s ? 0 : Math.max(0, Math.min(1, Math.max((0.5 - hp) * 2.5, (s.exposure - 55) / 35))));
  Juice.drawDamage(dt * (view.fxRate || 0), p => view.projectPos(p), p => behindMoon(view.camera.position, { x: p[0], y: p[1], z: p[2] }));
}
// Between fights nothing moves fast, so half the frames are enough and the phone stays cool.
let insetT = 0, skipOdd = false;
function loop(now) {
  if (!app.manual) requestAnimationFrame(loop);
  const real = now - app.lastFrame;
  const hidden = !view.loaded || (app.mode === 'title' && $('modal').classList.contains('title-mode'));
  const idle = !hidden && app.s && app.s.phase !== 'fight' && now - app.touched > 2500 && !view.blast.busy && !Intro.filming();
  skipOdd = !skipOdd;
  if (hidden) { app.lastFrame = now; sound.tick(); return; }
  if (idle && skipOdd && real < 30) return;
  app.lastFrame = now;
  if ((insetT += real) > 200) { insetT = 0; insets(); guide.tick(); }
  if (!idle) view.watchSpeed(real);
  frame(Math.min(0.1, real / 1000));
}

// Debug and test hooks.
window.orbit = {
  app, G, Bot, Rivals, view, startRun, launch, skipFight, refresh, step, openSheet,
  triggerPowerFx, sound, Radio, Intro, setMoon, frame, insets, guide, settings, debrief,
  // Tests stop the clock and draw only the frames they want.
  stepTo(ms, dt = 33) { app.manual = true; for (let t = 0; t < ms; t += dt) { if (app.s && app.s.phase === 'fight') fightTick(dt / 1000); Orders.frame(); syncView(); Intro.frame(dt / 1000, dt / 1000 * view.fxRate); view.renderless = t + dt < ms; view.frame(dt / 1000, app.s ? app.s.phase : 'title'); Radio.frame(dt / 1000); updatePowerTags(dt / 1000); mood(dt / 1000); } view.renderless = false; },
  showCaption: caption,
  showEndScreen: () => app.s && app.s.over && endScreen(app.s.history[app.s.history.length - 1]),
};

Boss.connectBoss({ view, banner, buzz, slowMo, keyOf, setSky, bars: on => Juice.bossOpening(on), left: u => u.hp + (app.pend.get(u.uid) || 0),
  posOf: u => { const p = view.posOf(keyOf(u)); return p ? [p.x, p.y, p.z] : u.pos; } });
Fields.connect({ app, view, showModal, closeModal, toast, banner, buzz, feed: pushFeed, play: (n, o) => sound.play(n, o), behind: p => behindMoon(view.camera.position, { x: p[0], y: p[1], z: p[2] }),
  posOf: u => { const p = view.posOf(keyOf(u)); return p ? [p.x, p.y, p.z] : u.pos; },
  hurt: (u, at, dmg, seen) => { if (dmg) { view.struck(keyOf(u), view.blastVec(at).normalize(), Math.min(1, dmg / 60)); view.interest(at, 0.7); if (seen) Juice.damage(u.uid, at, dmg, u.maxHp, { side: u.side, strong: true }); } } });
Rivals.connect({ app, view, showModal, closeModal, toast, refresh, titleScreen, startDuel, endDuel, damageBars, thumb: hull => shipThumb(hull, 0), play: (n, o) => sound.play(n, o) });
Radio.connectRadio({ app, settings, ear: earAt, modalOpen: () => $('modal').classList.contains('open') || Intro.filming() });
asset('voices').then(loadVoices);
War.nameHazards(id => FIELDS[id] && FIELDS[id].name);
War.connect({ app, view, showModal, closeModal, toast, startRun, titleScreen, takeRoute, scene, thumb: shipThumb, play: (n, o) => sound.play(n, o), sound: m => sound.setMood(m) });
Orders.connect({ app, view, toast, feed: pushFeed, buzz, play: (n, o) => sound.play(n, o) });
Replay.connect({ app, showModal, closeModal, toast, refresh, startRun, titleScreen, play: (n, o) => sound.play(n, o) });
view.resize();
setupInput();
applySettings();
$('boot').classList.add('under'); // behind the title until the art is in
view.ready.then(() => $('boot').remove());
if (location.hash.includes('watch')) startRun('watch');
else { titleScreen(); Rivals.fromHash(location.hash); }
requestAnimationFrame(loop);
