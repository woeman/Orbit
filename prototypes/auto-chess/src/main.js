// Page controller: wires the run state, the battle sim, the 3D view and the HUD.
import { View } from './render.js';
import { BOARD, SHELL_R, LOW, HIGH, APPROACH, BEARINGS, cellPos, dot, dist, lineOfSight } from './geo.js';
import { HULLS, HULL_ORDER, ROLES, ROLE_ORDER, DOCTRINE, REFITS, REFIT_ORDER, POWERS, DERELICTS, RULES, VAULT_LEVEL_ROUND, repairCost, sendBackRefund, ATTACKS, DEFENCES, DEFENCE_ORDER, COLONY, MOVE_ENERGY } from './data.js';
import { UI_ASSETS } from 'virtual:ui-assets';
import * as G from './game.js';
import * as Bot from './bot.js';
import { step, shipStats, roleCounts, tierOf } from './sim.js';

const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const view = new View($('view'));
view.buildColony(G.colonyDir(), G.DEFENCE_SITES);

const HULL_CODE = { corvette: 'COR', destroyer: 'DES', cruiser: 'CRU', battleship: 'BAT', titan: 'TIT' };
const shipPower = s => (s ? POWERS[s.power || s.id] || '' : '');
const shipThumb = (hull, side = 0) => UI_ASSETS.thumbs[hull + '-' + (side ? 'hunter' : 'armada')] || '';

// Short combat callouts & visual styles for all 40 unique ship powers (1970s muted instrument palette).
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
  tally:       { short: 'FOCUS FIRE',  style: 'tether', ...P_COL.ochre },
  petty:       { short: 'DASH · PIN',  style: 'tether', ...P_COL.ochre },
  under:       { short: 'COLONY WARD', style: 'shock',  ...P_COL.amber },
  receiver:    { short: 'BULWARK',     style: 'shock',  ...P_COL.amber },
  clause:      { short: 'PIN 2S',      style: 'tether', ...P_COL.amber },
  lost:        { short: 'GHOST HULL',  style: 'veil',   ...P_COL.violet },
  amort:       { short: 'ANCHOR LOCK', style: 'scan',   ...P_COL.teal },
  float:       { short: 'SURGE LOCK',  style: 'salvo',  ...P_COL.teal },
  hush:        { short: 'SILENT FIRE', style: 'veil',   ...P_COL.violet },
  bearer:      { short: 'UNTOUCHED',   style: 'veil',   ...P_COL.violet },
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
  minute:      { short: 'SHADE LINK',  style: 'veil',   ...P_COL.violet },
  bond:        { short: 'MOON PIERCE', style: 'tether', ...P_COL.teal },
  sovereign:   { short: 'BASTION +80', style: 'shock',  ...P_COL.amber },
  consol:      { short: 'ALL-TARGET',  style: 'salvo',  ...P_COL.amber },
  sealed:      { short: 'FALSE SHADE', style: 'veil',   ...P_COL.violet },
  notice:      { short: 'LEAP · ROOT', style: 'shock',  ...P_COL.ochre },
  freight:     { short: 'FULL HULL',   style: 'shock',  ...P_COL.amber },
  lantern:     { short: 'DEEP SCAN',   style: 'scan',   ...P_COL.teal },
  widow:       { short: 'AVENGE ×2',   style: 'salvo',  ...P_COL.ochre },
  ash:         { short: 'PHASE VEIL',  style: 'veil',   ...P_COL.violet },
};

const app = {
  mode: 'title', s: null, battle: null, tab: 'vault', sel: null, placing: null, line: 'both',
  speed: 1, paused: false, acc: 0, watch: null, feed: [], lastFrame: performance.now(), resultShown: false,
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
function toast(msg) {
  if (!msg) return;
  const t = $('toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.style.display = 'none'; }, 2200);
}
function act(res) { if (!res.ok) toast(res.msg); else if (res.msg) toast(res.msg); refresh(); return res; }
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
function startRun(mode, seed) {
  stopWatch();
  app.s = G.newRun(seed ?? seedFromHash());
  app.mode = mode; app.battle = null; app.sel = null; app.placing = null; app.tab = 'vault'; app.feed = [];
  history.replaceState(null, '', '#seed-' + app.s.seed + (mode === 'watch' ? '-watch' : ''));
  closeModal(); closeSheet();
  setGameChrome(true);
  view.cam.tYaw = 0.9; view.cam.tPitch = 0.3; view.cam.lift = 0; view.applyLift();
  refresh();
  if (mode === 'watch') runWatch();
  else hintFirst();
}
function hintFirst() {
  if (app.s.round === 1 && !app.s.fleet.length) {
    showModal(`<div class="eyebrow">Round 1 of ${RULES.rounds}</div>
      <h1>Hold the colony</h1>
      <p>Pull a ship, tap Scan, and place it on a low cell over the colony.</p>
      <p>Launch the fight. Keep the colony standing.</p>
      <div class="opts"><button class="primary" id="mOk"><b>Open the vault →</b></button></div>`);
    $('mOk').onclick = () => { closeModal(); app.tab = 'vault'; refresh(); };
  }
}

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

  $('roundV').textContent = s.round + '/' + RULES.rounds;
  $('fRound').textContent = s.round + '/' + RULES.rounds;
  $('fluxV').textContent = s.flux;
  $('expV').textContent = s.exposure;
  $('expBar').style.width = s.exposure + '%';
  $('capV').textContent = G.deployed(s).length + '/' + G.cap(s);
  const en = G.energyLeft(s);
  $('energyV').textContent = fight ? '–' : en + '/' + RULES.energy;
  $('colonyV').textContent = s.colony.hp;
  $('colonyV').style.color = s.colony.hp < COLONY.hp * 0.35 ? 'var(--warn)' : '';

  // Hunter intel line or scan result.
  const w = s.wave;
  let hl = '<b>Hunter</b>' + esc(w.voice || w.lines[0]);
  const seen = w.ships.filter(sh => !sh.hidden).length;
  if (s.scanned) hl = `<b>Scan</b>${seen} ship${seen === 1 ? '' : 's'} from ${esc(BEARINGS[w.approach].name)}${w.pincer != null ? ', and a second group from ' + esc(BEARINGS[w.pincer].name) : ''}${seen < w.ships.length ? '. One contact is missing.' : '.'}`;
  else if (w.face) {
    const plot = (!s.scanned && w.shownApproach != null && w.shownApproach !== w.approach)
      ? ' The plot shows ' + BEARINGS[w.shownApproach].name + '.'
      : '';
    hl = '<b>Hunter</b>' + esc(w.face.arrive + ' ' + w.face.want + ' ' + w.face.hide + plot);
  }
  if (w.boss && !s.scanned) hl = '<b>Hunter</b>Main fleet inbound. Everything it has learned comes with it.';
  $('hunterLine').innerHTML = hl;
  for (const b of document.querySelectorAll('#lines button')) b.classList.toggle('on', b.dataset.line === app.line);

  // Compact doctrine telemetry strip.
  const counts = G.playerRoleCounts(s);
  $('doctrine').innerHTML = ROLE_ORDER.map(r => {
    const t = tierOf(counts[r]);
    return `<div class="doc t${t}" data-role="${r}"><i style="background:${ROLES[r].colour}"></i>${ROLES[r].name} ${counts[r]}${t ? ' · ' + DOCTRINE[r][t].split(',')[0] : ''}</div>`;
  }).join('');

  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === app.tab);
  const offers = currentOffers(s);
  document.querySelector('#tabs [data-tab=vault]').textContent = 'Vault ' + offers.length;
  document.querySelector('#tabs [data-tab=fleet]').textContent = 'Fleet ' + s.fleet.length;
  const hurt = s.colony.hp < COLONY.hp;
  const colTab = document.querySelector('#tabs [data-tab=colony]');
  colTab.textContent = 'Colony ' + s.defences.length + '/' + G.DEFENCE_SITES.length;
  colTab.style.color = hurt && s.colony.hp < COLONY.hp * 0.6 ? 'var(--warn)' : '';

  // Dedicated small New offer button beside the Vault ship cards.
  const showReroll = app.tab === 'vault' && s.phase === 'prep';
  $('rerollWrap').style.display = showReroll ? 'flex' : 'none';
  $('rerollBtn').disabled = !showReroll || s.flux < 1;

  renderCards(offers);
  $('scanBtn').textContent = s.scanned ? 'Scanned' : 'Scan the wave · ' + G.scanCost(s);
  $('scanBtn').disabled = s.scanned || s.phase !== 'prep' || en < G.scanCost(s);
  $('scanBtn').classList.toggle('on', s.scanned);
  $('fightBtn').disabled = s.phase !== 'prep' || !G.deployed(s).length;
  $('fightBtn').textContent = !G.deployed(s).length ? 'Place a ship first' : (s.wave.boss ? 'Launch final fight →' : 'Launch fight →');
  updateHint();
  const plotSide = s.scanned || fight ? w.approach : (w.shownApproach ?? w.approach);
  const showPlot = s.scanned || fight || (w.shownApproach != null && w.shownApproach !== w.approach);
  view.setApproach(showPlot ? BEARINGS[plotSide].dir : null, (s.scanned || fight) && w.pincer != null ? BEARINGS[w.pincer].dir : null);
  if (app.sheetFor) openSheet(app.sheetFor, true);
}

function updateHint() {
  const s = app.s;
  let h = '';
  if (s.phase === 'prep' && app.placing) {
    const f = fleetShip(app.placing);
    if (f) {
      const c = f.fresh ? 0 : MOVE_ENERGY[f.hull];
      h = 'Tap a cell for ' + f.name + ' (' + (lineOf(f.roles[0]) === 'low' ? 'low orbit' : 'high orbit') +
        (f.fresh ? ' · free' : ' · ' + c + ' Enr') + ')';
    }
  }
  $('hint').textContent = h;
}

function shipCard(f) {
  const where = f.placed ? (f.placed.shell === LOW ? 'Low' : 'High') : 'Reserve';
  const badgeCls = f.damaged ? 'bad' : f.placed ? (f.placed.shell === LOW ? 'low' : 'high') : '';
  const badgeTxt = f.damaged ? 'Hurt' : where;
  const pwr = f.roles.map(r => ROLES[r].name).join(' · ') + ' · ' + ATTACKS[f.hull].name;
  return `<button class="card ${app.sel === 'f' + f.uid || app.placing === f.uid ? 'sel' : ''}" data-uid="${f.uid}">
    <div class="card-pic">
      <img src="${shipThumb(f.hull, 0)}" alt="${esc(HULLS[f.hull].name)}">
      <span class="card-badge ${badgeCls}">${badgeTxt}</span>
      ${!f.fresh && f.placed ? `<span class="card-cost" style="color:var(--cool)">${MOVE_ENERGY[f.hull]} Energy</span>` : ''}
    </div>
    <div class="card-body">
      <div class="card-head"><span class="card-nm">${esc(f.name)}</span><span class="card-cls">${HULL_CODE[f.hull]}</span></div>
      <div class="card-pwr">${esc(pwr)}</div>
    </div>
  </button>`;
}

function vaultCard(v) {
  const open = G.vaultOpen(app.s, v);
  const held = app.s.held === v.id;
  const pwr = v.roles.map(r => ROLES[r].name).join(' · ') + ' · ' + ATTACKS[v.hull].name;
  return `<button class="card ${open ? '' : 'locked'} ${app.sel === 'v' + v.id ? 'sel' : ''}" data-vault="${v.id}">
    <div class="card-pic">
      <img src="${shipThumb(v.hull, 0)}" alt="${esc(HULLS[v.hull].name)}">
      ${held ? '<span class="card-badge held">Held</span>' : (!open ? `<span class="card-badge">Round ${VAULT_LEVEL_ROUND[v.level]}</span>` : '')}
      <span class="card-cost">${HULLS[v.hull].cost} Flux</span>
    </div>
    <div class="card-body">
      <div class="card-head"><span class="card-nm">${esc(v.name)}</span><span class="card-cls">${HULL_CODE[v.hull]}</span></div>
      <div class="card-pwr">${esc(pwr)}</div>
    </div>
  </button>`;
}

function hunterCard(w, i) {
  const roles = w.roles.map(r => ROLES[r].name).join(' / ');
  return `<button class="card hunter-card" data-hunter="${i}">
    <div class="card-pic">
      <img src="${shipThumb(w.hull, 1)}" alt="Hunter ${esc(HULLS[w.hull].name)}">
      ${w.group === 'pincer' ? '<span class="card-badge bad">Far side</span>' : ''}
    </div>
    <div class="card-body">
      <div class="card-head"><span class="card-nm">${esc(w.name)}</span><span class="card-cls">${HULL_CODE[w.hull]}</span></div>
      <div class="card-pwr">${esc(ATTACKS[w.hull].name)} · ${esc(roles)}</div>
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
    html = offers.length ? offers.map(vaultCard).join('') : '<div class="empty">No ships on offer.</div>';
  } else if (app.tab === 'colony') {
    const c = s.colony;
    html = `<button class="card colony-card" data-colony="1">
      <div class="card-nm" style="color:var(--amber)">The colony</div>
      <div class="hl" style="font-family:var(--mono);color:var(--paper)">${c.hp}/${COLONY.hp} HULL</div>
      <div class="ebar"><i style="width:${100 * c.hp / COLONY.hp}%"></i></div>
      <div class="hl">${c.known ? 'Known to the hunter.' : 'Unseen by the hunter.'}</div>
      <div class="tag">Tap to patch</div>
    </button>`;
    html += G.DEFENCE_SITES.map((_, i) => {
      const d = s.defences.find(x => x.site === i);
      return d
        ? `<button class="card info-card ${app.sel === 'd' + i ? 'sel' : ''}" data-site="${i}"><div class="card-nm">${esc(DEFENCES[d.type].name)}</div><div class="hl">Site ${i + 1}</div><div class="hl">${esc(DEFENCES[d.type].blurb || '')}</div></button>`
        : `<button class="card info-card ${app.sel === 'd' + i ? 'sel' : ''}" data-site="${i}"><div class="card-nm" style="color:var(--dim)">Empty site ${i + 1}</div><div class="hl">Colony perimeter</div><div class="tag">Tap to build</div></button>`;
    }).join('');
  } else {
    html = '<div class="card intel-card"><div class="card-nm" style="color:var(--warn)">Hunter record</div>' +
      s.wave.lines.map(l => `<div class="hl">${esc(l)}</div>`).join('') + '</div>';
    html += s.scanned ? s.wave.ships.filter(sh => !sh.hidden).map(hunterCard).join('') + (s.wave.ships.some(sh => sh.hidden) ? '<div class="empty">One contact is missing from the scan.</div>' : '') : '<div class="empty">Scan to reveal wave contacts.</div>';
  }
  if (el.dataset.sig !== html) { const x = el.scrollLeft; el.innerHTML = html; el.dataset.sig = html; el.scrollLeft = x; }
}

// ---------- detail sheet ----------
function powerPlate(ship) {
  const p = shipPower(ship);
  return p ? `<div class="power-box"><div class="ey">Ship power</div><p>${esc(p)}</p></div>` : '';
}
function attackLine(hull) { return `<div class="roleline"><b style="color:var(--amber)">${ATTACKS[hull].name}.</b> ${esc(ATTACKS[hull].blurb)}</div>`; }
function statsGrid(st) {
  return `<div class="stats-grid">
    <div><span>Hull</span><b>${st.hp}</b></div>
    <div><span>Damage</span><b>${st.dmg}</b></div>
    <div><span>Range</span><b>${st.range}</b></div>
    <div><span>Fires</span><b>${st.everyS}s</b></div>
    <div><span>Move</span><b>${st.moveS}s</b></div>
    <div><span>Dodge</span><b>${Math.round(st.evasion * 100)}%</b></div>
    ${st.cloakS ? `<div><span>Cloak</span><b>${st.cloakS}s</b></div>` : ''}
    ${st.reveal ? `<div><span>Sees cloaks</span><b>${st.reveal}</b></div>` : ''}
  </div>`;
}
function rolesBlock(roles) {
  return roles.map((r, i) => `<div class="roleline"><b style="color:${ROLES[r].colour}">${ROLES[r].name}</b>${i ? ' (second role)' : ''}: ${esc(ROLES[r].blurb)}${r === 'harrier' ? ' Ignores the low-orbit screen.' : ''}</div>`).join('');
}

function openSheet(what, quiet) {
  const s = app.s, el = $('sheet');
  app.sheetFor = what;
  const inFight = s.phase === 'fight';
  el.classList.toggle('fight-sheet', inFight);
  let html = '<button class="close" id="shClose" aria-label="Close">✕</button>';
  if (what.uid) {
    const f = fleetShip(what.uid);
    if (!f) return closeSheet();
    const bu = app.battle ? app.battle.units.find(u => u.uid === f.uid && !u.kind) : null;
    const st = bu ? bu.st : shipStats(f, G.playerRoleCounts(s));
    const slots = HULLS[f.hull].slots;
    const hpSub = bu ? ` · ${Math.max(0, Math.round(bu.hp))}/${bu.maxHp} hull` : (f.damaged ? ' · <span style="color:var(--warn)">Damaged (60% hull)</span>' : '');
    html += `<div class="sh-top">
        <img class="sh-thumb" src="${shipThumb(f.hull, 0)}" alt="${esc(HULLS[f.hull].name)}">
        <div>
          <h2>${esc(f.name)}</h2>
          <div class="sub">${HULLS[f.hull].name}${f.derelict ? ' · Derelict' : ''} · ${f.refits.length}/${slots} refits${hpSub}</div>
        </div>
      </div>
      ${powerPlate(f)}`;
    if (s.phase === 'prep') {
      html += '<div class="row" style="margin:6px 0">';
      const mc = f.fresh ? 0 : MOVE_ENERGY[f.hull];
      html += `<button class="primary" id="shPlace"><b>${f.placed ? 'Move ship' : 'Place on sphere'} · ${mc ? mc + ' Enr' : 'Free'}</b><small>${lineOf(f.roles[0]) === 'low' ? 'Best in low orbit' : 'Best in high orbit'}${f.fresh ? ' · First placement is free' : ''}</small></button>`;
      if (f.placed) html += `<button id="shBench"><b>Pull to reserve</b><small>Sits this fight out</small></button>`;
      html += '</div>';
    }
    html += `${attackLine(f.hull)}${rolesBlock(f.roles)}${statsGrid(st)}<div class="note">${esc(f.note || '')}</div>`;
    if (s.phase === 'prep') {
      if (f.refits.length) html += '<div class="sect">Fitted</div>' + fitChips(f.refits);
      if (f.refits.length < slots) {
        html += '<div class="sect">Refit</div><div class="row">';
        for (const k of REFIT_ORDER) {
          if (f.refits.includes(k)) continue;
          const spare = s.parts.includes(k);
          const c = REFITS[k].cost;
          html += `<button data-refit="${k}" data-free="${spare ? 1 : 0}" ${!spare && s.flux < c ? 'disabled' : ''}><b>${esc(REFITS[k].name)} <span class="c">${spare ? 'SPARE' : c + ' FLX'}</span></b><small>${REFITS[k].kind}: ${esc(REFITS[k].blurb)}</small></button>`;
        }
        html += '</div>';
      }
      html += '<div class="sect">Yard</div><div class="row">';
      if (f.damaged) html += `<button id="shRepair" ${s.flux < repairCost(f.hull) ? 'disabled' : ''}><b>Repair <span class="c">${repairCost(f.hull)} FLX</span></b><small>Restore full hull</small></button>`;
      html += `<button id="shSend"><b>${f.derelict ? 'Scuttle' : 'Return to vault'} <span class="c">+${sendBackRefund(f.hull)} FLX</span></b><small>${f.derelict ? 'Gone for good' : 'Keeps its refits'}</small></button></div>`;
    }
  } else if (what.vault) {
    const v = s.vault.find(x => x.id === what.vault);
    if (!v) return closeSheet();
    const st = shipStats(v, null);
    const open = G.vaultOpen(s, v);
    html += `<div class="sh-top">
        <img class="sh-thumb" src="${shipThumb(v.hull, 0)}" alt="${esc(HULLS[v.hull].name)}">
        <div>
          <h2>${esc(v.name)}</h2>
          <div class="sub">${HULLS[v.hull].name} · ${HULLS[v.hull].slots} refit slot${HULLS[v.hull].slots === 1 ? '' : 's'} · One of a kind</div>
        </div>
      </div>
      ${powerPlate(v)}
      <div class="row" style="margin:6px 0">
        <button class="primary" id="shPull" ${!open || s.flux < HULLS[v.hull].cost || s.phase !== 'prep' ? 'disabled' : ''}><b>${open ? 'Pull · ' + HULLS[v.hull].cost + ' Flux →' : 'Opens round ' + VAULT_LEVEL_ROUND[v.level]}</b><small>${G.fleetRoom(s) ? 'Arrives before the fight' : 'Fleet is full: return a ship first'}</small></button>
        <button id="shHold" class="${s.held === v.id ? 'on' : ''}" ${s.phase !== 'prep' ? 'disabled' : ''}><b>${s.held === v.id ? 'Held for next round' : 'Hold for next round'}</b><small>Keeps this ship on offer</small></button>
      </div>
      ${attackLine(v.hull)}${rolesBlock(v.roles)}${statsGrid(st)}${v.refits.length ? fitChips(v.refits) : ''}<div class="note">${esc(v.note)}</div>`;
  } else if (what.hunter != null) {
    const w = app.battle ? app.battle.units.find(u => u.uid === what.hunter) : s.wave.ships[what.hunter];
    if (!w) return closeSheet();
    const st = shipStats(w, null);
    html += `<div class="sh-top">
        <img class="sh-thumb" src="${shipThumb(w.hull, 1)}" alt="Hunter ${esc(HULLS[w.hull].name)}">
        <div>
          <h2 style="color:var(--warn)">${esc(w.name)}</h2>
          <div class="sub">Hunter ${HULLS[w.hull].name}</div>
        </div>
      </div>
      ${attackLine(w.hull)}${rolesBlock(w.roles)}${statsGrid(st)}${fitChips(w.refits || [])}`;
  } else if (what.colony) {
    const c = s.colony, cost = COLONY.repairCost;
    html += `<div class="eyebrow">Surface installation</div>
      <h2 style="color:var(--amber)">The colony</h2>
      <div class="sub">${c.hp}/${COLONY.hp} hull · ${c.known ? 'Known to the hunter' : 'Not yet found by the hunter'}</div>
      <div class="roleline">Domes on the ice holding the records that would lead the hunter to Earth. Every ${COLONY.exposurePerDamage} damage adds 1 Exposure. If it falls, the run is lost.</div>
      <div class="roleline">Once seen, later waves target it directly. Hull carries between rounds.</div>`;
    if (s.phase === 'prep') html += `<div class="row" style="margin-top:10px"><button class="primary" id="shColRepair" ${c.hp >= COLONY.hp || s.flux < cost ? 'disabled' : ''}><b>Patch domes · ${cost} Flux</b><small>+${COLONY.repairPer} hull</small></button></div>`;
  } else if (what.site != null) {
    const i = what.site, d = s.defences.find(x => x.site === i);
    app.sel = 'd' + i;
    if (d) {
      const D = DEFENCES[d.type];
      html += `<div class="eyebrow">Colony perimeter · site ${i + 1}</div><h2>${esc(D.name)}</h2><div class="sub">${D.hp} hull</div><div class="roleline">${esc(D.blurb || '')}</div>`;
      if (s.phase === 'prep') html += `<div class="row" style="margin-top:10px"><button id="shScrap"><b>Scrap battery <span class="c">+${Math.floor(D.cost / 2)} FLX</span></b><small>Frees the site</small></button></div>`;
    } else {
      html += `<div class="eyebrow">Colony perimeter · site ${i + 1}</div><h2>Empty site</h2><div class="sub">Defences remain until destroyed.</div>`;
      if (s.phase === 'prep') {
        html += '<div class="row" style="margin-top:8px">';
        for (const k of DEFENCE_ORDER) {
          const D = DEFENCES[k];
          html += `<button data-build="${k}" ${s.flux < D.cost ? 'disabled' : ''}><b>${esc(D.name)} <span class="c">${D.cost} FLX</span></b><small>${esc(D.blurb || '')}</small></button>`;
        }
        html += '</div>';
      }
    }
  } else if (what.role) {
    const r = what.role, c = G.playerRoleCounts(s)[r];
    html += `<div class="eyebrow">Fleet doctrine</div><h2 style="color:${ROLES[r].colour}">${ROLES[r].name}</h2><div class="sub">${c} deployed ship${c === 1 ? '' : 's'}</div>
      <div class="roleline">${esc(ROLES[r].blurb)}</div>
      <div class="power-box"><div class="ey">Bonuses</div><p><b>Two:</b> ${DOCTRINE[r][1]}<br><b>Three:</b> ${DOCTRINE[r][2]}</p></div>`;
  }
  el.innerHTML = html;
  el.classList.add('open');
  $('shClose').onclick = closeSheet;
  const on = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
  on('shPull', () => { const r = act(G.pull(s, what.vault)); if (r.ok) { app.tab = 'fleet'; app.placing = r.uid; app.line = lineOf(fleetShip(r.uid).roles[0]); app.sel = 'f' + r.uid; closeSheet(); refresh(); } });
  on('shHold', () => act(G.holdOffer(s, what.vault)));
  on('shPlace', () => { app.placing = what.uid; app.line = lineOf(fleetShip(what.uid).roles[0]); closeSheet(); refresh(); });
  on('shBench', () => { act(G.unplace(s, what.uid)); });
  on('shRepair', () => act(G.repair(s, what.uid)));
  on('shSend', () => { act(G.sendBack(s, what.uid)); closeSheet(); });
  on('shColRepair', () => act(G.repairColony(s)));
  on('shScrap', () => act(G.scrapDefence(s, what.site)));
  for (const b of el.querySelectorAll('[data-build]')) b.onclick = () => act(G.buildDefence(s, what.site, b.dataset.build));
  for (const b of el.querySelectorAll('[data-refit]')) b.onclick = () => act(G.refit(s, what.uid, b.dataset.refit, { free: b.dataset.free === '1' }));
}
function closeSheet() { app.sheetFor = null; if (app.sel && app.sel[0] === 'd') app.sel = null; $('sheet').classList.remove('open'); }

// ---------- modal ----------
function showModal(html, { title = false } = {}) {
  const m = $('modal');
  m.classList.toggle('title-mode', !!title);
  $('modalBox').innerHTML = html;
  m.classList.add('open');
}
function closeModal() {
  const m = $('modal');
  m.classList.remove('open', 'title-mode');
}

function titleScreen() {
  app.mode = 'title';
  clearPowerTags();
  setGameChrome(false);
  closeSheet();
  showModal(`<div class="title-stage" style="background-image:url('${UI_ASSETS.titleBg}')">
      <div class="title-top"><span><i class="dot"></i>SATURN SECTOR // ENCELADUS</span><span>DIRECTIVE 01</span></div>
      <div class="title-center">
        <div class="title-word">ORBIT</div>
        <div class="title-sub">HOLD THE ICE · KEEP EARTH HIDDEN</div>
      </div>
      <div class="title-foot">
        <div class="opts">
          <button class="primary" id="tPlay"><b>Play →</b></button>
          <button class="outline" id="tWatch"><span class="opt-txt"><b>Watch it play</b><small>The armada planner plays and narrates each turn</small></span></button>
          <button id="tHelp"><span class="opt-txt"><b>How it works</b></span></button>
        </div>
        <p class="keys">Drag to orbit · Pinch/scroll to zoom · I J K L camera · U/O zoom · 1 2 3 lines</p>
      </div>
    </div>`, { title: true });
  $('tPlay').onclick = () => startRun('play');
  $('tWatch').onclick = () => startRun('watch');
  $('tHelp').onclick = helpScreen;
}

function helpScreen() {
  showModal(`<div class="eyebrow">Operations manual</div><h1>How it works</h1><ul>
    <li><b>The vault.</b> Every ship is one of a kind with its own signature power. Each round offers 6 ships (every role represented, at least two affordable). Hold one for next round, or spend 1 Flux for a new offer. Deeper vault levels open in rounds ${VAULT_LEVEL_ROUND[2]} and ${VAULT_LEVEL_ROUND[3]}.</li>
    <li><b>Hulls.</b> Corvette (twin cannons), Destroyer (pulse laser), Cruiser (missile salvo), Battleship (broadside), Titan (spinal beam).</li>
    <li><b>Flux &amp; Energy.</b> Flux pulls ships, fits refits and builds defences. Energy (${RULES.energy}/round, never banked) pays for scans (${RULES.scanEnergy}) and moving veteran ships (1–3 Energy). A new ship's first placement is free.</li>
    <li><b>The colony.</b> ${COLONY.hp} hull across rounds. Every ${COLONY.exposurePerDamage} damage adds 1 Exposure; if it falls, the run is lost. Patch for ${COLONY.repairCost} Flux and build flak, rail towers, shields or sensor spires on the six perimeter sites.</li>
    <li><b>Orbits &amp; Underline.</b> Low orbit screens the front; high orbit fires from the rear. The far side from the wave is the hidden Underline: ships there open with three ambush shots.</li>
    <li><b>The hunter &amp; Exposure.</b> It learns only from ships it saw, probes thin sides and brings counters. Exposure at 100 reveals Earth.</li>
    <li><b>Controls.</b> Drag to rotate, pinch or scroll to zoom. Keyboard: I, J, K, L rotate, U/O zoom, Space pauses, 1 2 3 switch lines.</li></ul>
    <div class="opts"><button id="hBack" class="primary"><b>Back</b></button></div>`);
  $('hBack').onclick = () => { if (app.s) closeModal(); else titleScreen(); };
}

function menuScreen() {
  showModal(`<div class="eyebrow">System hold // seed ${app.s ? app.s.seed : ''}</div><h1>Paused</h1>
    <p>Share the page address to replay this exact seed.</p>
    <div class="opts">
      <button class="primary" id="mResume"><b>Resume →</b></button>
      <button id="mHelp"><b>How it works</b></button>
      <button id="mWatch"><b>${app.mode === 'watch' ? 'Take over from planner' : 'Let planner play from here'}</b></button>
      <button id="mNew"><b>Return to title</b></button>
    </div>`);
  $('mResume').onclick = closeModal;
  $('mHelp').onclick = helpScreen;
  $('mWatch').onclick = () => { closeModal(); if (app.mode === 'watch') { stopWatch(); app.mode = 'play'; refresh(); } else { app.mode = 'watch'; runWatch(); } };
  $('mNew').onclick = () => { stopWatch(); app.s = null; titleScreen(); };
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

function scheduleOpeningPowers(b, prePos) {
  const queue = [];
  const colDir = b.colony ? b.colony.pos : [0, 1, 0];
  for (const u of b.units) {
    if (!u.alive || u.fixed || u.side !== 0 || !u.power) continue;
    const p = u.power;
    const giantRank = u.hull === 'titan' ? 0 : u.hull === 'battleship' ? 1 : 2;
    if (p === 'notice') {
      const rooted = b.units.filter(o => o.alive && o.side === 1 && !o.fixed && o.rootedUntil > 0).map(o => o.pos.slice());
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
    } else if (p === 'minute') {
      const mate = b.units.find(o => o !== u && o.alive && o.side === 0 && !o.fixed && o.roles.includes('shade') && o.shell === u.shell && adjCells(o.cell, u.cell));
      if (mate) queue.push({ prio: 2, u, opts: { targetPos: mate.pos.slice() } });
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
    }, 220 + idx * 420);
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

function detectStepPowers(b, snap) {
  const by = new Map(b.units.map(u => [u.uid, u]));
  const colDir = b.colony ? b.colony.pos : [0, 1, 0];

  // 1. State-transition powers (recloak, blind jam, lien clamp, slip, contingency, bond 30s unlock).
  for (const u of b.units) {
    if (u.fixed || u.side !== 0 || !u.power) continue;
    const pr = snap.units.get(u.uid);
    if (!pr) continue;
    const p = u.power;
    if (p === 'audit' && u.alive && u.cloaked && !pr.cloaked && b.tick >= 95) {
      triggerPowerFx(u, { force: true });
    } else if (p === 'blind' && u.blindUsed && !pr.blindUsed) {
      const jammed = b.units.find(o => o.alive && o.side === 1 && !o.fixed && o.cooldown >= 28 && o.cooldown > (snap.units.get(o.uid)?.cooldown || 0) + 5);
      triggerPowerFx(u, { targetPos: jammed ? jammed.pos.slice() : null, force: true });
    } else if (p === 'lien' && u.lienUsed && !pr.lienUsed) {
      const clamped = b.units.find(o => o.alive && o.side === 1 && !o.fixed && o.hull === u.hull && o.rootedUntil > (snap.units.get(o.uid)?.rootedUntil || 0));
      triggerPowerFx(u, { targetPos: clamped ? clamped.pos.slice() : null, force: true });
    } else if (p === 'silent' && u.alive && u.cell !== pr.cell && !u.move && !pr.move) {
      triggerPowerFx(u, { fromPos: pr.pos, force: true });
    } else if (p === 'contingency' && u.alive && u.cell !== pr.cell && !u.move && !pr.move) {
      triggerPowerFx(u, { fromPos: pr.pos, force: true });
    } else if (p === 'bond' && u.alive && b.tick === 300) {
      triggerPowerFx(u, { label: 'MOON PIERCE', style: 'shock', force: true });
    } else if (p === 'diligence' && u.diligenceRoot && !pr.diligenceRoot) {
      const pinned = b.units.find(o => o.side === 1 && !o.fixed && o.rootedUntil > (snap.units.get(o.uid)?.rootedUntil || 0));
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
    const hurtAlly = b.units.find(o => o.side === 0 && !o.fixed && o !== receiver && o.shell === receiver.shell && adjCells(o.cell, receiver.cell) && o.hp < (snap.units.get(o.uid)?.hp ?? o.hp));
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
      if (!e.hit && t.power === 'hands' && t.cloaked && prA && a.hp < prA.hp) {
        triggerPowerFx(t, { targetPos: a.pos.slice(), force: true });
      }
      if (!e.hit && t.power === 'ash' && t.side === 0) {
        triggerPowerFx(t, { label: 'EVADE', cooldownMs: 4200 });
      }
      if (t.power === 'bylaw' && a.side === 1 && a.shell === LOW) {
        triggerPowerFx(t, { label: 'TAUNT', cooldownMs: 5200 });
      }

      // Attacker powers (armada ships):
      if (a.side !== 0 || !a.power) continue;
      const ap = a.power;
      if (ap === 'consol' && e.hit) {
        const extra = b.units
          .filter(o => o.side === 1 && o !== t && !o.fixed && o.hp < (snap.units.get(o.uid)?.hp ?? o.hp))
          .map(o => o.pos.slice());
        triggerPowerFx(a, { targetPos: t.pos.slice(), targets: extra, force: true });
      } else if (ap === 'session' && e.hit && prA && !prA.powerFired) {
        const near = b.units.find(o => o.side === 1 && o !== t && !o.fixed && o.shell === t.shell && adjCells(o.cell, t.cell) && o.hp < (snap.units.get(o.uid)?.hp ?? o.hp));
        triggerPowerFx(a, { targetPos: t.pos.slice(), targets: near ? [near.pos.slice()] : null, force: true });
      } else if (ap === 'bond' && b.tick >= 300) {
        const pierced = !lineOfSight(a.pos, t.pos);
        triggerPowerFx(a, { label: pierced ? 'MOON PIERCE' : 'LONG BOND', targetPos: t.pos.slice(), cooldownMs: 2600 });
      } else if (ap === 'sealed' && e.tags.includes('undodge')) {
        triggerPowerFx(a, { label: 'TRUE SHOT', style: 'salvo', ...P_COL.amber, targetPos: t.pos.slice(), force: true });
      } else if ((ap === 'copy' || ap === 'float') && e.tags.includes('undodge')) {
        triggerPowerFx(a, { label: 'TRUE SHOT', targetPos: t.pos.slice(), force: true });
      } else if (ap === 'petty' && e.tags.includes('undodge')) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), force: true });
      } else if (ap === 'clause' && prT && t.rootedUntil > prT.rootedUntil) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 2400 });
      } else if (ap === 'amort' && e.tags.includes('undodge')) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 4200 });
      } else if (ap === 'hush' && a.underline && a.cloaked) {
        triggerPowerFx(a, { cooldownMs: 3600 });
      } else if (ap === 'escrow' && a.shell === HIGH) {
        const picketLow = b.units.some(o => o.alive && o.side === 0 && o.roles.includes('picket') && o.shell === LOW);
        if ((picketLow && t.shell === HIGH) || dist(a.pos, t.pos) > a.st.range - 0.05) {
          triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 4000 });
        }
      } else if (ap === 'tally') {
        const mate = b.units.find(o => o !== a && o.alive && o.side === 0 && o.roles.includes('harrier') && o.target === t.uid);
        if (mate) triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 4000 });
      } else if (ap === 'standing' && a.lastCell && a.lastCell.shell === a.shell && a.lastCell.cell === a.cell) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 5000 });
      } else if (ap === 'opening' && a.shell === HIGH && dist(a.pos, t.pos) > a.st.range - 0.05) {
        triggerPowerFx(a, { targetPos: t.pos.slice(), cooldownMs: 4500 });
      } else if ((ap === 'paper' || ap === 'bearer' || ap === 'ledger') && prA && !prA.powerFired) {
        triggerPowerFx(a, { force: true });
      } else if (ap === 'lost' && e.tags.includes('unseen')) {
        triggerPowerFx(a, { cooldownMs: 4800 });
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

// Aim the phone camera at a group of board points and pull back far enough to hold them.
function framePoints(points, pitch, side, dist, lift = 0) {
  const acc = [0, 0, 0];
  for (const p of points) { acc[0] += p[0]; acc[1] += p[1]; acc[2] += p[2]; }
  const len = Math.hypot(acc[0], acc[1], acc[2]);
  const dir = len > 1e-4 ? [acc[0] / len, acc[1] / len, acc[2] / len] : [0, 0, 1];
  view.lookAtDir(dir, 0, side);
  // Keep the moon near the middle of the phone. A high aim pitch drops the fight under the HUD.
  view.cam.tPitch = pitch;
  view.cam.pitch = pitch;
  view.cam.yaw = view.cam.tYaw;
  view.cam.dist = dist;
  view.cam.tDist = dist;
  view.cam.lift = lift;
  view.applyLift();
}

// ---------- fight ----------
function launch() {
  const s = app.s;
  const prePos = new Map();
  for (const f of s.fleet) if (f.placed) prePos.set(f.uid, cellPos(f.placed.shell, f.placed.cell));
  const r = G.startFight(s);
  if (!r.ok) return toast(r.msg);
  app.pend.clear();
  clearPowerTags();
  app.battle = r.battle; app.acc = 0; app.paused = false; app.resultShown = false; app.feed = []; $('feed').innerHTML = '';
  app.placing = null; app.sel = null; closeSheet();
  const fightPoints = [];
  if (s.colony.known) fightPoints.push(G.colonyDir());
  for (const u of r.battle.units) if (u.alive && u.pos) fightPoints.push(u.pos);
  if (!fightPoints.length) fightPoints.push(BEARINGS[s.wave.approach].dir);
  // Pull back so the moon, the colony, and the ships in this fight share the phone frame.
  framePoints(fightPoints, 0.10, -0.24, 9.85);
  scheduleOpeningPowers(r.battle, prePos);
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

function attackStyle(u) { return u.kind === 'defence' ? u.type : u.hull; }
function pendAdd(uid, n) { app.pend.set(uid, (app.pend.get(uid) || 0) + n); }
function handleEvents(b) {
  const by = new Map(b.units.map(u => [u.uid, u]));
  for (const e of b.events) {
    if (e.type === 'fire' || e.type === 'pierce') {
      const a = by.get(e.from), t = by.get(e.to);
      const seenA = a.side === 0 || b.seen[0].has(a.uid);
      const dmg = e.dmg || 0;
      if (dmg) pendAdd(t.uid, dmg);
      const land = () => {
        if (dmg) pendAdd(t.uid, -dmg);
        if (e.shielded) view.pulseShield(t.pos);
        if (e.killed) blowUp(t);
      };
      if (e.type === 'pierce') { setTimeout(land, 250); continue; }
      if (seenA) {
        const from = a.kind ? a.pos : view.muzzlePos((a.side ? 'h:' : 'a:') + a.uid, a.pos);
        view.attack(attackStyle(a), from, t.pos, a.side, e.hit, land);
      } else land();
      if (e.tags.includes('ambush') && a.side === 0 && a.ambushShots === 2) pushFeed(esc(a.name) + ' · Underline ambush', '#c9afd9');
    } else if (e.type === 'destroyed') {
      const u = by.get(e.uid), k = by.get(e.by);
      if (u.kind === 'colony') pushFeed('Colony fallen', '#e06a5c');
      else if (u.kind === 'defence') pushFeed(esc(u.name) + ' destroyed', '#e06a5c');
      else pushFeed(u.side ? esc(u.name) + ' down (' + esc(k.name) + ')' : esc(u.name) + ' lost', u.side ? '#95d0c3' : '#e06a5c');
    } else if (e.type === 'spot') {
      const u = by.get(e.uid);
      if (u.firstSeenAt > 2) pushFeed('Contact: ' + esc(u.name), '#eeb366');
    } else if (e.type === 'colonyFound') {
      pushFeed('Colony sighted by hunter', '#fa9579');
    }
  }
}
function blowUp(u) {
  const size = u.kind === 'colony' ? 0.5 : u.kind === 'defence' ? 0.12 : HULLS[u.hull].size;
  view.explode(u.pos, u.side, size);
  if (u.kind === 'colony' || u.hull === 'titan' || u.hull === 'battleship') view.shake = Math.max(view.shake, u.kind === 'colony' ? 0.06 : 0.03);
}

function fightTick(dt) {
  const b = app.battle;
  if (!b) return;
  if (!b.over && !app.paused) {
    app.acc += dt * app.speed;
    const T = 1 / RULES.tickHz;
    let n = 0;
    while (app.acc >= T && !b.over && n < 40) {
      const snap = snapshotBattle(b);
      step(b);
      detectStepPowers(b, snap);
      handleEvents(b);
      app.acc -= T; n++;
    }
  }
  const t = Math.floor(b.tick / RULES.tickHz);
  $('clock').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + '/' + RULES.fightCapS + 's';
  if (b.colony) {
    const chp = Math.max(0, Math.round(b.colony.hp + (app.pend.get(b.colony.uid) || 0)));
    $('colonyPill').innerHTML = chp + (b.shieldLeft > 0 ? '<span class="sh">+' + Math.round(b.shieldLeft) + '</span>' : '');
  }
  const alive = sd => b.units.filter(u => u.alive && u.side === sd && !u.kind).length;
  $('tally').textContent = alive(0) + ':' + alive(1);
  if (b.over && !app.resultShown) { app.resultShown = true; setTimeout(showResult, 900); }
}

function skipFight() {
  const b = app.battle;
  if (!b) return;
  while (!b.over) step(b);
  app.pend.clear();
}

function showResult() {
  clearPowerTags();
  const s = app.s, b = app.battle;
  const res = G.resolveFight(s, b);
  const e = res.entry;
  const won = e.result === 'win';
  const story = e.story || e.why || '';
  if (e.focusUid != null) {
    const focus = b.units.find(u => u.uid === e.focusUid);
    if (focus) view.lookAtDir(focus.pos, 0.2);
    app.sel = focus && focus.side === 0 && !focus.kind ? 'f' + focus.uid : null;
  }
  const hullWord = e.colonyDamage === 1 ? '1 hull' : e.colonyDamage + ' hull';
  const soak = e.shielded ? ' after shields soaked ' + e.shielded : '';
  const colonySentence = e.colonyDamage
    ? (e.colonyExp
      ? `The colony lost ${hullWord}${soak}, and Exposure rose by ${e.colonyExp}.`
      : `The colony lost ${hullWord}${soak} and gained no Exposure, because the loss is under ${COLONY.exposurePerDamage} hull.`)
    : (e.shielded ? `Shields soaked ${e.shielded}, and the colony gained no Exposure.` : '');
  const colonyLine = colonySentence ? `<div class="note"><span>${colonySentence}</span></div>` : '';
  const lossBase = s.wave.boss ? RULES.exposure.bossLossBase : RULES.exposure.lossBase;
  const ledger = `<div class="ledger">
    ${!won ? `<div><span>Round lost</span><span>+${lossBase}</span></div>` : ''}
    ${e.survivorPts ? `<div><span>${won ? 'Escaped hunter hulls' : 'Surviving hunter hulls'} (${e.survivorPts} pts)</span><span>+${e.survivorPts * (won ? RULES.exposure.escapePoint : RULES.exposure.perSurvivorPoint)}</span></div>` : ''}
    ${colonyLine}
    <div class="tot"><span>Exposure</span><span>${e.exposure}/100</span></div>
  </div>`;
  let notes = e.lost.length ? `<p>Damaged: <b>${e.lost.map(esc).join(', ')}</b> (60% hull until repaired).</p>` : '<p>No allied hulls lost.</p>';
  if (e.razed.length) notes += `<p style="color:var(--warn)">Surface batteries lost: ${e.razed.map(esc).join(', ')}.</p>`;
  if (e.colonyFound) notes += `<p style="color:var(--amber)">The hunter sighted the colony. Later waves will target it.</p>`;

  app.battle = null;
  if (s.phase === 'over') { stopWatch(); return endScreen(res.entry); }
  showModal(`<div class="eyebrow">Debrief / round ${e.round} of ${RULES.rounds}</div>
    <h1 class="${won ? 'win' : 'loss'}">${won ? 'Wave stopped' : 'The wave got through'}</h1>
    <p class="story">${esc(story)}</p>
    <div class="tally">
      <div><b class="${won ? 'cool' : ''}">${e.kills}/${e.waveSize}</b><small>Destroyed</small></div>
      <div><b>${e.seconds}s</b><small>Duration</small></div>
      <div><b class="gold">${s.colony.hp}</b><small>Colony</small></div>
      <div><b class="${e.exposure >= 70 ? 'warn' : ''}">${e.exposure}</b><small>Exposure</small></div>
    </div>
    ${notes}${ledger}
    <div class="sect">Salvage · select one</div>
    <div class="opts">${s.salvage.map((o, i) => {
      const dpwr = o.kind === 'derelict' ? (POWERS[o.id] || '') : '';
      return `<button class="choice" data-salv="${i}"><i class="radio"></i><span class="opt-txt"><b>${esc(o.title)}</b><small>${esc(o.text)}</small>${dpwr ? `<span class="opt-pwr">${esc(dpwr)}</span>` : ''}</span></button>`;
    }).join('')}</div>`);
  for (const btn of document.querySelectorAll('[data-salv]')) btn.onclick = () => pickSalvage(+btn.dataset.salv);
  refresh();
}

function pickSalvage(i) {
  const s = app.s;
  const inc = G.incomePreview(s);
  const r = G.pickSalvage(s, i);
  if (!r.ok) return toast(r.msg);
  if (s.phase === 'event') { showEvent(); return; }
  closeModal();
  toast(`Round ${s.round}: +${inc.base + inc.win + inc.interest} Flux`);
  const opened = Object.entries(VAULT_LEVEL_ROUND).find(([lv, r2]) => r2 === s.round && +lv > 1);
  if (opened) setTimeout(() => toast('Vault level ' + opened[0] + ' is open.'), 2300);
  if (G.cap(s) > G.cap({ ...s, round: s.round - 1 })) setTimeout(() => toast('Fleet cap is now ' + G.cap(s) + '.'), 4500);
  refresh();
}

function showEvent() {
  const s = app.s, e = s.event;
  if (!e) return;
  showModal(`<div class="eyebrow">Between rounds</div>
    <h1>The Custodian</h1>
    <p>${esc(e.text)}</p>
    <div class="opts">
      <button class="choice" data-event="0" ${e.costA && e.costA.flux > 0 && s.flux < e.costA.flux ? 'disabled' : ''}><i class="radio"></i><span class="opt-txt"><b>${esc(e.a)}</b></span></button>
      <button class="choice" data-event="1" ${e.costB && e.costB.flux > 0 && s.flux < e.costB.flux ? 'disabled' : ''}><i class="radio"></i><span class="opt-txt"><b>${esc(e.b)}</b></span></button>
    </div>`);
  for (const btn of document.querySelectorAll('[data-event]')) btn.onclick = () => {
    const r = G.pickEvent(s, +btn.dataset.event);
    if (!r.ok) return toast(r.msg);
    closeModal();
    refresh();
  };
}

function endScreen(e) {
  const s = app.s;
  refresh();
  const wins = s.history.filter(h => h.result === 'win').length;
  const won = s.over.won;
  const clean = won && e && e.result === 'win';
  showModal(`<div class="eyebrow">Final directive // seed ${s.seed}</div>
    <h1 class="${won ? 'win' : 'loss'}">${clean ? 'The hunter loses the trail' : won ? 'Earth is still hidden' : 'Earth is found'}</h1>
    <p>${esc(s.over.why)}</p>
    ${e && e.story ? `<p class="story">${esc(e.story)}</p>` : ''}
    <div class="tally">
      <div><b class="${won ? 'cool' : 'warn'}">${wins}/${s.history.length}</b><small>Waves stopped</small></div>
      <div><b class="${s.exposure >= 100 ? 'warn' : ''}">${s.exposure}/100</b><small>Exposure</small></div>
      <div><b class="gold">${s.colony.hp}</b><small>Colony</small></div>
    </div>
    <div class="ledger">${s.history.map(h => `<div><span>R${h.round} · ${h.result === 'win' ? 'Stopped' : 'Breach'} · ${esc(BEARINGS[h.approach].name)}</span><span>+${h.exposureDelta}</span></div>`).join('')}</div>
    <div class="opts">
      <button class="primary" id="eAgain"><b>Play again →</b></button>
      <button class="outline" id="eSame"><b>Replay this seed</b></button>
      <button id="eWatch"><b>Watch planner play this seed</b></button>
    </div>`);
  $('eAgain').onclick = () => startRun('play', Date.now() % 100000);
  $('eSame').onclick = () => startRun('play', s.seed);
  $('eWatch').onclick = () => startRun('watch', s.seed);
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
  $('takeOver').onclick = () => { stopWatch(); app.mode = 'play'; app.speed = 1; setSpeed(1); refresh(); toast('You have the fleet.'); };
}
const wait = (ms, token) => new Promise(r => setTimeout(r, ms)).then(() => { if (token.stop) throw new Error('stopped'); });
async function runWatch() {
  stopWatch();
  const token = { stop: false };
  app.watch = token;
  const s = app.s;
  try {
    closeModal();
    while (s.phase !== 'over') {
      if (s.phase === 'prep') {
        caption('Round ' + s.round + '.');
        await wait(900, token);
        Bot.smartPrep(s);
        app.tab = 'fleet';
        refresh();
        const placed = s.fleet.filter(f => f.placed);
        const watchPoints = [G.colonyDir(), G.colonyDir(), G.colonyDir()];
        for (const f of placed) watchPoints.push(cellPos(f.placed.shell, f.placed.cell));
        if (s.scanned) {
          for (const w of s.wave.ships) if (!w.hidden) watchPoints.push(cellPos(APPROACH, w.cell));
        }
        // Phone cards cover the lower board. Pull back and lift so the moon, the colony, the fleet, and the wave share the open band.
        framePoints(watchPoints, -1.06, 0.40, 12.0, 30);
        caption('Launch.');
        await wait(700, token);
        setSpeed(2);
        launch();
      }
      if (s.phase === 'fight') {
        while (app.battle && !app.battle.over) { view.rotate(0.0018, 0); await wait(100, token); }
        await wait(1600, token);
      }
      if (s.phase === 'salvage') {
        await wait(2200, token);
        const choice = Bot.smartSalvageIndex(s);
        caption('Salvage.');
        await wait(700, token);
        pickSalvage(choice);
        await wait(400, token);
      }
      if (s.phase === 'event') {
        const side = Bot.smartEventSide(s);
        caption('Noted.');
        await wait(600, token);
        if (!G.pickEvent(s, side).ok) G.pickEvent(s, 1 - side);
        closeModal();
        refresh();
      }
      if (s.phase === 'fight' && !app.battle) await wait(300, token);
    }
    caption('Run over.');
  } catch (e) { if (e.message !== 'stopped') throw e; }
}

// ---------- input ----------
function onTap(x, y) {
  const s = app.s;
  if (!s || app.mode === 'title') return;
  const fight = s.phase === 'fight';
  const shells = app.line === 'low' ? [LOW] : app.line === 'high' ? [HIGH] : [HIGH, LOW];
  const hit = view.pick(x, y, { shells, ships: !app.placing, surface: !app.placing });
  if (!hit) { if (app.placing) toast('Tap a cell on the sphere.'); return; }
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
    if (r.ok) { view.gateFlash(cellPos(hit.shell, hit.cell)); app.placing = null; app.sel = null; }
    act(r);
    return;
  }
  const occ = G.occupant(s, hit.shell, hit.cell);
  if (occ) { app.sel = 'f' + occ.uid; openSheet({ uid: occ.uid }); refresh(); }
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
      if (pinch) view.zoom(pinch / d); pinch = d;
      return;
    }
    if (down) down.moved += Math.abs(dx) + Math.abs(dy);
    if (!down || down.moved > 6) { view.rotate(-dx * 0.008, dy * 0.008); view.cam.yaw = view.cam.tYaw; view.cam.pitch = view.cam.tPitch; }
  });
  const up = e => {
    if (down && pts.size === 1 && down.moved <= 6) onTap(e.clientX, e.clientY);
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!pts.size) down = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); down = null; pinch = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); view.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    const step = 0.16;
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
  window.addEventListener('resize', () => view.resize());

  for (const b of document.querySelectorAll('#lines button')) b.onclick = () => setLine(b.dataset.line);
  for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => { app.tab = b.dataset.tab; refresh(); };
  $('rerollBtn').onclick = () => act(G.rerollOffers(app.s));
  $('cards').addEventListener('click', e => {
    const c = e.target.closest('.card'); if (!c) return;
    if (c.dataset.uid) {
      const uid = +c.dataset.uid, f = fleetShip(uid);
      if (app.s.phase === 'prep' && !f.placed && app.placing !== uid) { app.placing = uid; app.line = lineOf(f.roles[0]); app.sel = 'f' + uid; closeSheet(); }
      else { app.placing = null; app.sel = 'f' + uid; openSheet({ uid }); }
      refresh();
    } else if (c.dataset.vault) { app.sel = 'v' + c.dataset.vault; openSheet({ vault: c.dataset.vault }); refresh(); }
    else if (c.dataset.hunter) openSheet({ hunter: +c.dataset.hunter });
    else if (c.dataset.colony) openSheet({ colony: true });
    else if (c.dataset.site) { openSheet({ site: +c.dataset.site }); refresh(); }
  });
  $('doctrine').addEventListener('click', e => { const d = e.target.closest('.doc'); if (d) openSheet({ role: d.dataset.role }); });
  $('scanBtn').onclick = () => { const r = act(G.scan(app.s)); if (r.ok) view.lookAtDir(BEARINGS[app.s.wave.approach].dir, 0.35); };
  $('fightBtn').onclick = launch;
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
function togglePause() { app.paused = !app.paused; $('pauseBtn').textContent = app.paused ? 'Resume' : 'Pause'; $('pauseBtn').classList.toggle('on', app.paused); }

// ---------- per-frame sync to the view ----------
function syncView() {
  const s = app.s;
  if (!s) { view.syncShips([]); view.setHighlight({}); return; }
  const list = [];
  const b = app.battle;
  if (b) {
    for (const u of b.units) {
      if (u.kind) continue;
      const pend = app.pend.get(u.uid) || 0;
      const vis = u.side === 0 || b.seen[0].has(u.uid);
      const ls = u.side === 1 ? b.lastSeen[0].get(u.uid) : null;
      list.push({ key: (u.side ? 'h:' : 'a:') + u.uid, spec: u, side: u.side, pos: u.pos, face: u.facing && u.cooldown > 0 ? u.facing : null,
        hp: u.hp + pend, maxHp: u.maxHp, cloaked: u.cloaked, visible: vis, echo: ls ? ls.pos : null, alive: u.alive || pend > 0, selected: u.side === 0 && app.sel === 'f' + u.uid });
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
        if (w.hidden) return;
        const st = shipStats(w, null);
        list.push({ key: 'h:' + (100 + i), spec: w, side: 1, pos: cellPos(APPROACH, w.cell), face: null, hp: st.hp, maxHp: st.hp, cloaked: false, visible: true, alive: true, selected: false });
      });
    }
    view.setShellView(app.line);
    const shieldUp = s.defences.filter(d => d.type === 'shield').length * (DEFENCES.shield.shield || 0);
    view.setColony({ hp: s.colony.hp, maxHp: COLONY.hp, shield: shieldUp, alive: s.colony.hp > 0 });
    view.setDefences(s.defences.map(d => ({ site: d.site, type: d.type, hp: 1, maxHp: 1, alive: true })),
      { markers: s.phase === 'prep' && app.tab === 'colony', selected: app.sel && app.sel[0] === 'd' ? +app.sel.slice(1) : -1 });
    const place = new Set();
    if (app.placing && s.phase === 'prep') {
      for (const shell of [LOW, HIGH]) for (const c of BOARD) if (!G.occupant(s, shell, c.id)) place.add(shell + ':' + c.id);
    }
    const occupied = new Set();
    for (const f of s.fleet) if (f.placed) occupied.add(f.placed.shell + ':' + f.placed.cell);
    const sel = app.sel && app.sel[0] === 'f' ? fleetShip(+app.sel.slice(1)) : null;
    view.setHighlight({ place, occupied, zones: s.scanned ? BEARINGS[s.wave.approach].dir : null, selected: sel && sel.placed ? sel.placed.shell + ':' + sel.placed.cell : null });
  }
  view.syncShips(list);
}

function loop(now) {
  // A slow software frame can take longer than 0.1 s. Keep the fight clock
  // moving, and still refuse a jump longer than a third of a second.
  const dt = Math.min(0.34, (now - app.lastFrame) / 1000);
  app.lastFrame = now;
  if (app.s && app.s.phase === 'fight') fightTick(dt);
  syncView();
  view.frame(dt, app.s ? app.s.phase : 'title');
  updatePowerTags(dt);
  requestAnimationFrame(loop);
}

// Debug and test hooks.
window.orbit = {
  app, G, Bot, view, startRun, launch, skipFight, refresh, step, openSheet,
  triggerPowerFx,
  showCaption: caption,
  showEndScreen: () => app.s && app.s.over && endScreen(app.s.history[app.s.history.length - 1]),
};

view.resize();
setupInput();
if (location.hash.includes('watch')) startRun('watch');
else titleScreen();
requestAnimationFrame(loop);
