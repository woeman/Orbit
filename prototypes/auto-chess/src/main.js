// Page controller: wires the run state, the battle sim, the 3D view and the HUD.
import { View } from './render.js';
import { BOARD, SHELL_R, LOW, HIGH, APPROACH, BEARINGS, cellPos, dot } from './geo.js';
import { HULLS, HULL_ORDER, ROLES, ROLE_ORDER, DOCTRINE, REFITS, REFIT_ORDER, RULES, VAULT_LEVEL_ROUND, repairCost, sendBackRefund, ATTACKS, DEFENCES, DEFENCE_ORDER, COLONY, MOVE_ENERGY } from './data.js';
import * as G from './game.js';
import * as Bot from './bot.js';
import { step, shipStats, roleCounts, tierOf } from './sim.js';

const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const view = new View($('view'));
view.buildColony(G.colonyDir(), G.DEFENCE_SITES);

const app = {
  mode: 'title', s: null, battle: null, tab: 'fleet', sel: null, placing: null, line: 'both',
  speed: 1, paused: false, acc: 0, watch: null, feed: [], lastFrame: performance.now(), resultShown: false,
  pend: new Map(), // damage in flight: hull bars drop when the shot lands, not when it is fired
};

// ---------- helpers ----------
function roleChips(roles) { return '<div class="chips">' + roles.map(r => `<span class="chip" style="background:${ROLES[r].colour}">${ROLES[r].name}</span>`).join('') + '</div>'; }
function fitChips(fits) { return fits.length ? '<div class="fits">' + fits.map(f => `<span class="fit">${esc(REFITS[f].name)}</span>`).join('') + '</div>' : ''; }
function toast(msg) {
  if (!msg) return;
  const t = $('toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.style.display = 'none'; }, 2200);
}
function act(res) { if (!res.ok) toast(res.msg); else if (res.msg) toast(res.msg); refresh(); return res; }
const fleetShip = uid => app.s.fleet.find(f => f.uid === uid);
const lineOf = role => (role === 'lance' || role === 'harrier') ? 'high' : 'low';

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
  view.cam.tYaw = 0.9; view.cam.tPitch = 0.3;
  refresh();
  if (mode === 'watch') runWatch();
  else hintFirst();
}
function hintFirst() {
  if (app.s.round === 1 && !app.s.fleet.length) {
    showModal(`<div class="kicker">Round 1 of ${RULES.rounds}</div><h1>The vault is open</h1>
      <p>A hunter is searching for Earth. Our <b style="color:#ffc070">colony</b> on the ice holds the records that would lead it home. Keep it standing, and keep <b>Exposure</b> under 100.</p>
      <ul><li>Spend <b style="color:var(--glow)">Flux</b> to pull one-off ships from the vault through the gate. A new ship's first placement is free.</li>
      <li>Place them round Enceladus: <b>low orbit</b> is the front line, <b>high orbit</b> the back line, and the <b>far side</b> from the wave is the hidden Underline for ambushes.</li>
      <li><b style="color:#8fdcff">Energy</b> refills every round and does not carry over. A scan costs ${RULES.scanEnergy}; moving a ship that has already fought costs 1 to 3.</li>
      <li>Build flak, rail towers and shields round the colony from the <b>Colony</b> tab.</li></ul>
      <div class="opts"><button class="primary" id="mOk"><b>Open the vault</b></button></div>`);
    $('mOk').onclick = () => { closeModal(); app.tab = 'vault'; refresh(); };
  }
}

// ---------- HUD ----------
function refresh() {
  const s = app.s;
  if (!s) return;
  const fight = s.phase === 'fight';
  $('roundV').textContent = s.round + '/' + RULES.rounds;
  $('fluxV').textContent = s.flux;
  $('expV').textContent = s.exposure;
  $('expBar').style.width = s.exposure + '%';
  $('capV').textContent = G.deployed(s).length + '/' + G.cap(s);
  const en = G.energyLeft(s);
  $('energyV').textContent = fight ? '–' : en + '/' + RULES.energy;
  $('colonyV').textContent = s.colony.hp;
  $('colonyV').style.color = s.colony.hp < COLONY.hp * 0.35 ? 'var(--red)' : '';
  $('tray').style.display = fight ? 'none' : '';
  $('strip').style.display = fight ? 'none' : '';
  $('fightTop').style.display = fight ? 'flex' : 'none';
  $('fightBar').style.display = fight ? 'flex' : 'none';
  $('feed').style.display = fight ? 'flex' : 'none';
  // Hunter line: one thing it has learned, or the scan result.
  const w = s.wave;
  let hl = '<b>Hunter</b>' + esc(w.lines[0]);
  if (s.scanned) hl = `<b>Scan</b>${w.ships.length} ship${w.ships.length === 1 ? '' : 's'} from ${esc(BEARINGS[w.approach].name)}${w.pincer != null ? ', and a group round ' + esc(BEARINGS[w.pincer].name) : ''}. Red cells face the wave; violet cells are the Underline.`;
  if (w.boss && !s.scanned) hl = '<b>Hunter</b>This is its main fleet. Everything it has learned comes with it.';
  $('hunterLine').innerHTML = hl;
  for (const b of document.querySelectorAll('#lines button')) b.classList.toggle('on', b.dataset.line === app.line);
  // Doctrine chips.
  const counts = G.playerRoleCounts(s);
  $('doctrine').innerHTML = ROLE_ORDER.map(r => {
    const t = tierOf(counts[r]);
    return `<div class="doc t${t}" data-role="${r}"><i style="background:${ROLES[r].colour}"></i>${ROLES[r].name} ${counts[r]}${t ? ' · ' + DOCTRINE[r][t].split(',')[0] : ''}</div>`;
  }).join('');
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === app.tab);
  const fleetTab = document.querySelector('#tabs [data-tab=fleet]');
  fleetTab.textContent = 'Fleet ' + s.fleet.length;
  const hurt = s.colony.hp < COLONY.hp;
  document.querySelector('#tabs [data-tab=colony]').textContent = 'Colony ' + s.defences.length + '/' + G.DEFENCE_SITES.length;
  document.querySelector('#tabs [data-tab=colony]').style.color = hurt && s.colony.hp < COLONY.hp * 0.6 ? 'var(--red)' : '';
  document.querySelector('#tabs [data-tab=vault]').textContent = 'Vault ' + s.vault.filter(v => G.vaultOpen(s, v)).length;
  renderCards();
  $('scanBtn').textContent = s.scanned ? 'Scanned' : 'Scan · ' + RULES.scanEnergy + ' Energy';
  $('scanBtn').disabled = s.scanned || s.phase !== 'prep' || en < RULES.scanEnergy;
  $('fightBtn').disabled = s.phase !== 'prep' || !G.deployed(s).length;
  $('fightBtn').textContent = s.wave.boss ? 'Launch final fight' : 'Launch fight';
  updateHint();
  view.setApproach(s.scanned || fight ? BEARINGS[w.approach].dir : null, (s.scanned || fight) && w.pincer != null ? BEARINGS[w.pincer].dir : null);
  if (app.sheetFor) openSheet(app.sheetFor, true);
}

function updateHint() {
  const s = app.s;
  let h = '';
  if (s.phase === 'prep') {
    if (app.placing) {
      const f = fleetShip(app.placing);
      const c = f.fresh ? 0 : MOVE_ENERGY[f.hull];
      h = 'Tap a cell for ' + f.name + '. ' + (lineOf(f.roles[0]) === 'low' ? 'Low orbit suits it.' : 'High orbit suits it.') +
        (f.fresh ? ' First placement is free.' : ' Moving it costs ' + c + ' Energy (back to where it started is free).');
    } else if (!s.fleet.length) h = 'Pick a ship from the vault.';
    else if (!G.deployed(s).length) h = 'Tap a ship in your fleet, then a cell on the sphere.';
    else if (!s.scanned && G.energyLeft(s) >= RULES.scanEnergy) h = 'Scan to see where the wave comes from, or launch blind.';
    else if (!s.defences.length && s.flux >= 3 && s.round >= 2) h = 'The Colony tab builds defences round the colony.';
  }
  $('hint').textContent = h;
}

function shipCard(f) {
  const st = shipStats(f, G.playerRoleCounts(app.s));
  const where = f.placed ? (f.placed.shell === LOW ? 'Low orbit' : 'High orbit') : 'In reserve';
  return `<button class="card ${app.sel === 'f' + f.uid || app.placing === f.uid ? 'sel' : ''}" data-uid="${f.uid}">
    <div class="nm">${esc(f.name)}</div><div class="hl">${HULLS[f.hull].name} · ${st.hp} hull</div><div class="hl">${ATTACKS[f.hull].name}${f.fresh || !f.placed ? '' : ' · move <span class="ecost">' + MOVE_ENERGY[f.hull] + '</span>'}</div>${roleChips(f.roles)}${fitChips(f.refits)}
    <div class="tag ${f.damaged ? 'bad' : ''}">${f.damaged ? 'Damaged · ' : ''}${where}</div></button>`;
}
function vaultCard(v) {
  const open = G.vaultOpen(app.s, v);
  return `<button class="card ${open ? '' : 'locked'} ${app.sel === 'v' + v.id ? 'sel' : ''}" data-vault="${v.id}">
    <span class="cost">${HULLS[v.hull].cost}</span><div class="nm">${esc(v.name)}</div><div class="hl">${HULLS[v.hull].name} · ${ATTACKS[v.hull].name}</div>${roleChips(v.roles)}${fitChips(v.refits)}
    <div class="tag">${app.s.held === v.id ? 'Held' : open ? '' : 'Opens round ' + VAULT_LEVEL_ROUND[v.level]}</div></button>`;
}
function hunterCard(w, i) {
  return `<button class="card" data-hunter="${i}"><div class="nm">${esc(w.name)}</div><div class="hl">${HULLS[w.hull].name}${w.group === 'pincer' ? ' · far side' : ''}</div>${roleChips(w.roles)}${fitChips(w.refits)}</button>`;
}
function renderCards() {
  const s = app.s, el = $('cards');
  let html = '';
  if (app.tab === 'fleet') {
    html = s.fleet.length ? s.fleet.map(shipCard).join('') : '<div class="empty">No ships yet. Open the vault.</div>';
    if (s.parts.length) html += `<div class="card" style="cursor:default"><div class="nm">Spare parts</div>${fitChips(s.parts)}<div class="hl">Fit from a ship's card.</div></div>`;
  } else if (app.tab === 'vault') {
    const held = s.held ? s.vault.find(v => v.id === s.held) : null;
    const list = (s.offers || []).map(id => s.vault.find(v => v.id === id)).filter(Boolean);
    html = `<button class="card" data-reroll="1"><div class="nm">New offer</div><div class="hl">1 Flux for a new six</div></button>`;
    if (held) html += vaultCard(held);
    html += list.map(vaultCard).join('') || '<div class="empty">No ships on offer.</div>';
  } else if (app.tab === 'colony') {
    const c = s.colony;
    html = `<button class="card colony" data-colony="1"><div class="nm" style="color:#ffc070">The colony</div><div class="hl">${c.hp}/${COLONY.hp} hull</div><div class="ebar"><i style="width:${100 * c.hp / COLONY.hp}%"></i></div>
      <div class="hl">${c.known ? 'The hunter knows where it is.' : 'The hunter has not found it.'}</div></button>`;
    html += G.DEFENCE_SITES.map((_, i) => {
      const d = s.defences.find(x => x.site === i);
      return d ? `<button class="card site ${app.sel === 'd' + i ? 'sel' : ''}" data-site="${i}"><div class="nm">${esc(DEFENCES[d.type].name)}</div><div class="hl">Site ${i + 1}</div><div class="hl">${esc(DEFENCES[d.type].blurb || '')}</div></button>`
        : `<button class="card site ${app.sel === 'd' + i ? 'sel' : ''}" data-site="${i}"><div class="nm" style="color:var(--muted)">Empty site</div><div class="hl">Site ${i + 1}</div><div class="tag">Tap to build</div></button>`;
    }).join('');
  } else {
    html = '<div class="card" style="cursor:default;flex-basis:220px"><div class="nm">What it has learned</div>' + s.wave.lines.map(l => `<div class="hl">${esc(l)}</div>`).join('') + '</div>';
    html += s.scanned ? s.wave.ships.map(hunterCard).join('') : '<div class="empty">Scan to see this wave.</div>';
  }
  if (el.dataset.sig !== html) { const x = el.scrollLeft; el.innerHTML = html; el.dataset.sig = html; el.scrollLeft = x; }
}

// ---------- sheet ----------
function attackLine(hull) { return `<div class="roleline"><b style="color:var(--amber)">${ATTACKS[hull].name}.</b> ${esc(ATTACKS[hull].blurb)}</div>`; }
function statsGrid(st, spec) {
  return `<div class="stats"><div><span>Hull</span><b>${st.hp}</b></div><div><span>Damage</span><b>${st.dmg}</b></div><div><span>Range</span><b>${st.range}</b></div>
    <div><span>Fires every</span><b>${st.everyS}s</b></div><div><span>Move</span><b>${st.moveS}s</b></div><div><span>Dodge</span><b>${Math.round(st.evasion * 100)}%</b></div>
    ${st.cloakS ? `<div><span>Cloak</span><b>${st.cloakS}s</b></div>` : ''}${st.reveal ? `<div><span>Sees cloaks</span><b>${st.reveal}</b></div>` : ''}</div>`;
}
function rolesBlock(roles) {
  return roles.map((r, i) => `<div class="roleline"><b style="color:${ROLES[r].colour}">${ROLES[r].name}</b>${i ? ' (second role)' : ''}: ${esc(ROLES[r].blurb)}${r === 'harrier' ? ' Ignores the low-orbit screen.' : ''}</div>`).join('');
}
function openSheet(what, quiet) {
  const s = app.s, el = $('sheet');
  app.sheetFor = what;
  let html = '<button class="close" id="shClose" aria-label="Close">✕</button>';
  if (what.uid) {
    const f = fleetShip(what.uid);
    if (!f) return closeSheet();
    const st = shipStats(f, G.playerRoleCounts(s));
    const slots = HULLS[f.hull].slots;
    html += `<h2>${esc(f.name)}</h2><div class="sub">${HULLS[f.hull].name} · ${f.refits.length}/${slots} refit slots${f.damaged ? ' · <span style="color:var(--red)">damaged: starts fights at 60% hull</span>' : ''}</div>
      ${attackLine(f.hull)}${rolesBlock(f.roles)}${statsGrid(st, f)}<div class="note">${esc(f.note || '')}</div>`;
    if (s.phase === 'prep') {
      html += '<div class="sect">Position</div><div class="row">';
      const mc = f.fresh ? 0 : MOVE_ENERGY[f.hull];
      html += `<button id="shPlace"><b>${f.placed ? 'Move' : 'Place on the sphere'} <span class="ecost">${mc ? mc + ' Energy' : 'free'}</span></b><small>${lineOf(f.roles[0]) === 'low' ? 'Best in low orbit' : 'Best in high orbit'}${f.fresh ? '. New this round, so placing it is free' : ''}</small></button>`;
      if (f.placed) html += `<button id="shBench"><b>Pull back to reserve</b><small>Sits this fight out</small></button>`;
      html += '</div>';
      if (f.refits.length) html += '<div class="sect">Fitted</div>' + fitChips(f.refits);
      if (f.refits.length < slots) {
        html += '<div class="sect">Refit</div><div class="row">';
        for (const k of REFIT_ORDER) {
          if (f.refits.includes(k)) continue;
          const spare = s.parts.includes(k);
          const c = REFITS[k].cost;
          html += `<button data-refit="${k}" data-free="${spare ? 1 : 0}" ${!spare && s.flux < c ? 'disabled' : ''}><b>${esc(REFITS[k].name)} <span class="c">${spare ? 'spare' : c + ' Flux'}</span></b><small>${REFITS[k].kind}: ${esc(REFITS[k].blurb)}</small></button>`;
        }
        html += '</div>';
      }
      html += '<div class="sect">Yard</div><div class="row">';
      if (f.damaged) html += `<button id="shRepair" ${s.flux < repairCost(f.hull) ? 'disabled' : ''}><b>Repair <span class="c">${repairCost(f.hull)} Flux</span></b><small>Back to full hull</small></button>`;
      html += `<button id="shSend"><b>${f.derelict ? 'Scuttle' : 'Send back to the vault'} <span class="c">+${sendBackRefund(f.hull)} Flux</span></b><small>${f.derelict ? 'It is gone for good' : 'It keeps its refits'}</small></button></div>`;
    }
  } else if (what.vault) {
    const v = s.vault.find(x => x.id === what.vault);
    if (!v) return closeSheet();
    const st = shipStats(v, null);
    const open = G.vaultOpen(s, v);
    html += `<h2>${esc(v.name)}</h2><div class="sub">${HULLS[v.hull].name} · ${HULLS[v.hull].slots} refit slots · one of a kind</div>${attackLine(v.hull)}${rolesBlock(v.roles)}${statsGrid(st, v)}${v.refits.length ? fitChips(v.refits) : ''}<div class="note">${esc(v.note)}</div>
      <div class="row" style="margin-top:10px"><button class="primary" id="shPull" ${!open || s.flux < HULLS[v.hull].cost || s.phase !== 'prep' ? 'disabled' : ''}><b>${open ? 'Pull through the gate · ' + HULLS[v.hull].cost + ' Flux' : 'Vault level opens round ' + VAULT_LEVEL_ROUND[v.level]}</b><small>${G.fleetRoom(s) ? 'It arrives before the fight' : 'Fleet is full: send a ship back first'}</small></button>
      <button id="shHold" ${s.phase !== 'prep' ? 'disabled' : ''}><b>${s.held === v.id ? 'Held for next round' : 'Hold for next round'}</b><small>Keeps this ship on offer after the fight</small></button></div>`;
  } else if (what.hunter != null) {
    const w = app.battle ? app.battle.units.find(u => u.uid === what.hunter) : s.wave.ships[what.hunter];
    if (!w) return closeSheet();
    const st = shipStats(w, null);
    html += `<h2 style="color:var(--red)">${esc(w.name)}</h2><div class="sub">Hunter ${HULLS[w.hull].name}</div>${attackLine(w.hull)}${rolesBlock(w.roles)}${statsGrid(st, w)}${fitChips(w.refits || [])}`;
  } else if (what.colony) {
    const c = s.colony, cost = COLONY.repairCost;
    html += `<h2 style="color:#ffc070">The colony</h2><div class="sub">${c.hp}/${COLONY.hp} hull · ${c.known ? 'the hunter knows where it is' : 'not yet found by the hunter'}</div>
      <div class="roleline">Domes on the ice, and the records that would lead the hunter to Earth. Every ${COLONY.exposurePerDamage} damage it takes adds 1 Exposure. If it falls, the run is lost.</div>
      <div class="roleline">Once the hunter sees it, later waves come for it. Hull carries over between rounds.</div>`;
    if (s.phase === 'prep') html += `<div class="row" style="margin-top:8px"><button id="shColRepair" ${c.hp >= COLONY.hp || s.flux < cost ? 'disabled' : ''}><b>Patch the domes <span class="c">${cost} Flux</span></b><small>+${COLONY.repairPer} hull</small></button></div>`;
  } else if (what.site != null) {
    const i = what.site, d = s.defences.find(x => x.site === i);
    app.sel = 'd' + i;
    if (d) {
      const D = DEFENCES[d.type];
      html += `<h2>${esc(D.name)}</h2><div class="sub">Site ${i + 1} beside the colony · ${D.hp} hull</div><div class="roleline">${esc(D.blurb || '')}</div>`;
      if (s.phase === 'prep') html += `<div class="row" style="margin-top:8px"><button id="shScrap"><b>Scrap it <span class="c">+${Math.floor(D.cost / 2)} Flux</span></b><small>Frees the site</small></button></div>`;
    } else {
      html += `<h2>Empty site ${i + 1}</h2><div class="sub">Beside the colony. Defences stay until they are destroyed.</div>`;
      if (s.phase === 'prep') {
        html += '<div class="row">';
        for (const k of DEFENCE_ORDER) {
          const D = DEFENCES[k];
          html += `<button data-build="${k}" ${s.flux < D.cost ? 'disabled' : ''}><b>${esc(D.name)} <span class="c">${D.cost} Flux</span></b><small>${esc(D.blurb || '')}</small></button>`;
        }
        html += '</div>';
      }
    }
  } else if (what.role) {
    const r = what.role, c = G.playerRoleCounts(s)[r];
    html += `<h2 style="color:${ROLES[r].colour}">${ROLES[r].name} doctrine</h2><div class="sub">${c} deployed ship${c === 1 ? '' : 's'} with this role</div>
      <div class="roleline">${esc(ROLES[r].blurb)}</div><div class="roleline"><b>Two:</b> ${DOCTRINE[r][1]}</div><div class="roleline"><b>Three:</b> ${DOCTRINE[r][2]}</div>`;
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
function showModal(html) { $('modalBox').innerHTML = html; $('modal').classList.add('open'); }
function closeModal() { $('modal').classList.remove('open'); }

function titleScreen() {
  app.mode = 'title';
  showModal(`<div class="kicker">Orbit · auto-chess test 2</div><div class="title">ORBIT</div>
    <p>Auto-chess round Enceladus. Pull one-off ships from the vault with Flux, refit them, place them on the sphere, guard the colony on the ice and watch the armada fight. A hunter learns your habits. Lose the colony, or let it learn too much, and it finds Earth.</p>
    <div class="opts"><button class="primary" id="tPlay"><b>Play</b><small>Eight rounds, about 15 minutes</small></button>
    <button id="tWatch"><b>Watch it play</b><small>The armada's own planner plays and explains each choice</small></button>
    <button id="tHelp"><b>How it works</b></button></div>
    <p class="keys">Drag to turn the moon, pinch or scroll to zoom. On a computer: I, J, K, L turn the camera, U and O zoom, Space pauses, 1 2 3 pick a line.</p>`);
  $('tPlay').onclick = () => startRun('play');
  $('tWatch').onclick = () => startRun('watch');
  $('tHelp').onclick = helpScreen;
}
function helpScreen() {
  const back = app.s ? '<button id="hBack" class="primary"><b>Back</b></button>' : '<button id="hBack" class="primary"><b>Back</b></button>';
  showModal(`<h1>How it works</h1><ul>
    <li><b>The vault.</b> Every ship is one of a kind. Each round the vault shows 6 ships, with at least one of each role and at least two you can afford. Spend Flux to pull one through the gate. Hold one ship to keep it for the next round, or spend 1 Flux to see a new 6. A ship sent back can be offered again later. Deeper vault levels open in rounds ${VAULT_LEVEL_ROUND[2]} and ${VAULT_LEVEL_ROUND[3]}.</li>
    <li><b>Hulls.</b> Corvette (twin cannons), Destroyer (pulse laser), Cruiser (missile salvo), Battleship (broadside), Titan (spinal beam). Small hulls dodge and move fast; big hulls hit hard and take a beating.</li>
    <li><b>Flux and Energy.</b> Flux pulls ships through the gate, refits them and builds defences. Energy (${RULES.energy} a round, never banked) pays for scans (${RULES.scanEnergy}) and for moving ships that have already fought: Corvette or Destroyer 1, Cruiser or Battleship 2, Titan 3. A new ship's first placement is free, and putting a ship back where it started the round is free.</li>
    <li><b>The colony.</b> ${COLONY.hp} hull, carried between rounds. Every ${COLONY.exposurePerDamage} damage adds 1 Exposure; if it falls, the run is lost. Once the hunter has seen it, later waves come for it. Patch it for ${COLONY.repairCost} Flux. Six sites round it take a flak battery (shoots down small ships), rail tower (long-range heavy shot), shield dome (soaks hits on the colony) or sensor spire (sees cloaked ships).</li>
    <li><b>Roles.</b> Picket holds the front, Lance shoots from range, Shade starts cloaked, Harrier dives the backline. Two or three ships sharing a role unlock doctrine bonuses.</li>
    <li><b>Refits.</b> Guns, cloaks, sensors, armour and drives, 2 to 4 Flux. Each one shows on the hull.</li>
    <li><b>Lines.</b> Low orbit is the front: ships there are shot first. High orbit is the back line. The far side of the moon from the wave is the Underline: ships there are hidden, and their first three shots are an ambush (Shades hit twice as hard).</li>
    <li><b>The hunter.</b> It only learns from fights it has seen, never from your current setup. It comes at the side you left thin and brings counters to what you rely on.</li>
    <li><b>Exposure.</b> A lost round adds ${RULES.exposure.lossBase} plus 2 for each surviving hunter hull point, and hits on the colony add more. At 100 the hunter finds Earth.</li>
    <li><b>Salvage.</b> After each fight, pick one of three: the only random part.</li>
    <li><b>Flux.</b> +${RULES.income} a round, +${RULES.winBonus} after a win, +1 for every ${RULES.interestPer} banked (up to +${RULES.interestMax}).</li></ul>
    <div class="opts">${back}</div>`);
  $('hBack').onclick = () => { if (app.s) closeModal(); else titleScreen(); };
}
function menuScreen() {
  showModal(`<h1>Paused</h1><p>Seed ${app.s ? app.s.seed : ''}. Share the address to replay this run.</p><div class="opts">
    <button class="primary" id="mResume"><b>Resume</b></button>
    <button id="mHelp"><b>How it works</b></button>
    <button id="mWatch"><b>${app.mode === 'watch' ? 'Take over from the planner' : 'Let the planner play from here'}</b></button>
    <button id="mNew"><b>New run</b></button></div>`);
  $('mResume').onclick = closeModal;
  $('mHelp').onclick = helpScreen;
  $('mWatch').onclick = () => { closeModal(); if (app.mode === 'watch') { stopWatch(); app.mode = 'play'; refresh(); } else { app.mode = 'watch'; runWatch(); } };
  $('mNew').onclick = () => { stopWatch(); app.s = null; titleScreen(); };
}

// ---------- fight ----------
function launch() {
  const s = app.s;
  const r = G.startFight(s);
  if (!r.ok) return toast(r.msg);
  app.pend.clear();
  app.battle = r.battle; app.acc = 0; app.paused = false; app.resultShown = false; app.feed = []; $('feed').innerHTML = '';
  app.placing = null; app.sel = null; closeSheet();
  view.lookAtDir(BEARINGS[s.wave.approach].dir, 0.3);
  view.zoom(1);
  refresh();
}

function pushFeed(text, colour) {
  const el = document.createElement('div');
  el.innerHTML = text; if (colour) el.style.color = colour;
  $('feed').appendChild(el);
  while ($('feed').children.length > 4) $('feed').firstChild.remove();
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
      }
      else land();
      if (e.tags.includes('ambush') && a.side === 0 && a.ambushShots === 2) pushFeed(esc(a.name) + ' strikes from the Underline', '#be89ff');
    } else if (e.type === 'destroyed') {
      const u = by.get(e.uid), k = by.get(e.by);
      if (u.kind === 'colony') pushFeed('<span style="color:#d45252">The colony has fallen</span>');
      else if (u.kind === 'defence') pushFeed('<span style="color:#d45252">' + esc(u.name) + ' destroyed</span>');
      else pushFeed(u.side ? esc(u.name) + ' destroyed by ' + esc(k.name) : '<span style="color:#d45252">' + esc(u.name) + ' lost</span>');
    } else if (e.type === 'spot') {
      const u = by.get(e.uid);
      if (u.firstSeenAt > 2) pushFeed('Contact: ' + esc(u.name), '#e5aa56');
    } else if (e.type === 'colonyFound') {
      pushFeed('<span style="color:#ffc070">The hunter has seen the colony</span>');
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
    while (app.acc >= T && !b.over && n < 40) { step(b); handleEvents(b); app.acc -= T; n++; }
  }
  const t = Math.floor(b.tick / RULES.tickHz);
  $('clock').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + '/' + RULES.fightCapS + 's';
  if (b.colony) {
    const chp = Math.max(0, Math.round(b.colony.hp + (app.pend.get(b.colony.uid) || 0)));
    $('colonyPill').innerHTML = 'Col ' + chp + (b.shieldLeft > 0 ? ' <span style="color:#8fdcff">+' + Math.round(b.shieldLeft) + '</span>' : '');
  }
  const alive = s => b.units.filter(u => u.alive && u.side === s && !u.kind).length;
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
  const s = app.s, b = app.battle;
  const res = G.resolveFight(s, b);
  const e = res.entry;
  const won = e.result === 'win';
  const colonyLine = e.colonyDamage ? `<div><span>Colony took ${e.colonyDamage} damage${e.shielded ? ' (shields soaked ' + e.shielded + ')' : ''}</span><span>+${e.colonyExp}</span></div>` : (e.shielded ? `<div><span>Shields soaked ${e.shielded}</span><span>+0</span></div>` : '');
  const lossBase = s.wave.boss ? RULES.exposure.bossLossBase : RULES.exposure.lossBase;
  const ledger = `<div class="ledger">${!won ? `<div><span>Round lost</span><span>+${lossBase}</span></div>` : ''}
    ${e.survivorPts ? `<div><span>${won ? 'Ships that slipped away' : 'Hunter ships left'} (${e.survivorPts} hull points)</span><span>+${e.survivorPts * (won ? RULES.exposure.escapePoint : RULES.exposure.perSurvivorPoint)}</span></div>` : ''}
    ${colonyLine}<div><b>Exposure</b><b>${e.exposure}/100</b></div></div>`;
  let lost = e.lost.length ? `<p>Damaged: ${e.lost.map(esc).join(', ')}. They start the next fight at 60% hull until repaired.</p>` : '<p>No ships lost.</p>';
  if (e.razed.length) lost += `<p style="color:var(--red)">Destroyed on the surface: ${e.razed.map(esc).join(', ')}.</p>`;
  if (e.colonyFound) lost += `<p style="color:#ffc070">The hunter saw the colony. Later waves will come for it.</p>`;
  lost += `<p>Colony: ${s.colony.hp}/${COLONY.hp} hull.</p>`;
  app.battle = null;
  if (s.phase === 'over') { stopWatch(); return endScreen(res.entry); }
  showModal(`<div class="kicker">Round ${e.round} of ${RULES.rounds}</div><h1 class="${won ? 'win' : 'loss'}">${won ? 'Wave stopped' : 'The wave got through'}</h1>
    <p>${esc(e.why)} ${e.kills} of ${e.waveSize} hunter ships destroyed in ${e.seconds} s.</p>${lost}${ledger}
    <div class="sect">Salvage: pick one</div><div class="opts">${s.salvage.map((o, i) => `<button data-salv="${i}"><b>${esc(o.title)}</b><small>${esc(o.text)}</small></button>`).join('')}</div>`);
  for (const btn of document.querySelectorAll('[data-salv]')) btn.onclick = () => pickSalvage(+btn.dataset.salv);
  refresh();
}

function pickSalvage(i) {
  const s = app.s;
  const inc = G.incomePreview(s);
  const r = G.pickSalvage(s, i);
  if (!r.ok) return toast(r.msg);
  closeModal();
  toast(`Round ${s.round}: +${inc.base + inc.win + inc.interest} Flux (${inc.base} income${inc.win ? ', +' + inc.win + ' win' : ''}${inc.interest ? ', +' + inc.interest + ' interest' : ''})`);
  const opened = Object.entries(VAULT_LEVEL_ROUND).find(([lv, r2]) => r2 === s.round && +lv > 1);
  if (opened) setTimeout(() => toast('Vault level ' + opened[0] + ' is open.'), 2300);
  if (G.cap(s) > G.cap({ ...s, round: s.round - 1 })) setTimeout(() => toast('Fleet cap is now ' + G.cap(s) + '.'), 4500);
  refresh();
}

function endScreen(e) {
  const s = app.s;
  refresh();
  const wins = s.history.filter(h => h.result === 'win').length;
  const won = s.over.won;
  const clean = won && e.result === 'win';
  showModal(`<div class="kicker">Run over · seed ${s.seed}</div><h1 class="${won ? 'win' : 'loss'}">${clean ? 'The hunter loses the trail' : won ? 'Earth is still hidden' : 'Earth is found'}</h1>
    <p>${esc(s.over.why)}</p><p>${wins} of ${s.history.length} waves stopped. Exposure ${s.exposure}/100.</p>
    <div class="ledger">${s.history.map(h => `<div><span>Round ${h.round}: ${h.result === 'win' ? 'stopped' : 'lost'}, from ${esc(BEARINGS[h.approach].name)}</span><span>+${h.exposureDelta}</span></div>`).join('')}</div>
    <div class="opts"><button class="primary" id="eAgain"><b>Play again</b><small>New seed</small></button><button id="eSame"><b>Replay this seed</b></button><button id="eWatch"><b>Watch the planner play this seed</b></button></div>`);
  $('eAgain').onclick = () => startRun('play', Date.now() % 100000);
  $('eSame').onclick = () => startRun('play', s.seed);
  $('eWatch').onclick = () => startRun('watch', s.seed);
}

// ---------- watch mode ----------
function stopWatch() { if (app.watch) { app.watch.stop = true; app.watch = null; } $('caption').style.display = 'none'; }
function caption(text) {
  const c = $('caption');
  c.innerHTML = `<b>Planner</b>${esc(text)}<button class="take" id="takeOver">Take over</button>`;
  c.style.display = 'block';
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
        caption('Round ' + s.round + '. The hunter: ' + s.wave.lines[0]);
        await wait(2600, token);
        // Plan on a copy to get the captions, then play the steps out on the real state.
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
        while (app.battle && !app.battle.over) { view.rotate(0.0018, 0); await wait(100, token); }
        await wait(1600, token);
      }
      if (s.phase === 'salvage') {
        await wait(2200, token);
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
      if (fight) return;
      app.sel = 'f' + id; openSheet({ uid: +id }); refresh();
    } else openSheet({ hunter: +id });
    return;
  }
  if (fight || s.phase !== 'prep') return;
  if (app.placing) {
    const r = G.place(s, app.placing, hit.shell, hit.cell);
    if (r.ok) { view.gateFlash(cellPos(hit.shell, hit.cell)); app.placing = null; }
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
  // HUD buttons.
  for (const b of document.querySelectorAll('#lines button')) b.onclick = () => setLine(b.dataset.line);
  for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => { app.tab = b.dataset.tab; refresh(); };
  $('cards').addEventListener('click', e => {
    const c = e.target.closest('.card'); if (!c) return;
    if (c.dataset.uid) {
      const uid = +c.dataset.uid, f = fleetShip(uid);
      if (app.s.phase === 'prep' && !f.placed && app.placing !== uid) { app.placing = uid; app.line = lineOf(f.roles[0]); app.sel = 'f' + uid; closeSheet(); }
      else { app.placing = null; app.sel = 'f' + uid; openSheet({ uid }); }
      refresh();
    } else if (c.dataset.reroll) act(G.rerollOffers(app.s));
    else if (c.dataset.vault) { app.sel = 'v' + c.dataset.vault; openSheet({ vault: c.dataset.vault }); refresh(); }
    else if (c.dataset.hunter) openSheet({ hunter: +c.dataset.hunter });
    else if (c.dataset.colony) openSheet({ colony: true });
    else if (c.dataset.site) { openSheet({ site: +c.dataset.site }); refresh(); }
  });
  $('doctrine').addEventListener('click', e => { const d = e.target.closest('.doc'); if (d) openSheet({ role: d.dataset.role }); });
  $('scanBtn').onclick = () => { const r = act(G.scan(app.s)); if (r.ok) { view.lookAtDir(BEARINGS[app.s.wave.approach].dir, 0.35); app.tab = app.tab === 'vault' ? 'vault' : app.tab; } };
  $('fightBtn').onclick = launch;
  $('hunterLine').onclick = () => { app.tab = 'hunter'; refresh(); };
  $('menuBtn').onclick = () => { if (app.s) menuScreen(); else titleScreen(); };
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
        hp: u.hp + pend, maxHp: u.maxHp, cloaked: u.cloaked, visible: vis, echo: ls ? ls.pos : null, alive: u.alive || pend > 0, selected: false });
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
  const dt = Math.min(0.1, (now - app.lastFrame) / 1000);
  app.lastFrame = now;
  if (app.s && app.s.phase === 'fight') fightTick(dt);
  syncView();
  view.frame(dt, app.s ? app.s.phase : 'title');
  requestAnimationFrame(loop);
}

// Debug and test hooks.
window.orbit = { app, G, Bot, view, startRun, launch, skipFight, refresh, step, openSheet };

view.resize();
setupInput();
if (/watch/.test(location.hash)) startRun('watch', seedFromHash());
else titleScreen();
requestAnimationFrame(loop);
