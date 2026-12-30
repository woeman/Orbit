// The screens for the four replay extras: daily challenge, unlocks, rare
// bosses and strange sectors. Each has its own switch in Settings, and SHIPPED
// removes one from the game for good. main.js calls in here; nothing in the
// rules depends on this file.
import { settings, records, loadRun, clearRun } from '../store.js';
import { LEVELS, RULES } from '../data.js';
import { dailyFor, dayKey, dayName, isDay, score, streak, shareText, MAX_SCORE } from './daily.js';
import { modText } from './mods.js';
import { CHARTERS, charterOf, earned } from './charters.js';
import { BOSSES, bossText, bossOf, bellTolls } from './bosses.js';
import { bossEvent, skyOf } from './boss-fx.js';
import { SECTORS, STRAYS, chooseSector, sectorOf, prizeText } from './sectors.js';
import { HUNTER_PATTERNS } from '../data.js';
import { log, saveLog } from './log.js';
import * as War from '../campaign/ui.js';
import { lossBase } from '../game.js';
import * as Back from '../changed.js';
import { CHANGES } from '../changed.js';

export const SHIPPED = { daily: true, unlocks: true, bosses: true, sectors: true, fields: true, orders: true, back: true };
export const on = k => SHIPPED[k] && settings[k] !== false;
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let host = null; // { showModal, closeModal, toast, play, refresh, startRun, titleScreen, app }
export const connect = h => { host = h; };

// ---------- which extras a run plays with ----------
const tidy = x => (x.b || x.s || x.f || x.o || x.r || x.charter || x.daily ? x : null);
const base = () => ({ ...(on('bosses') ? { b: 1 } : {}), ...(on('sectors') ? { s: 1 } : {}), ...(on('fields') ? { f: 1 } : {}), ...(on('orders') ? { o: 1 } : {}), ...(on('back') ? { r: 1 } : {}) });
const charterNow = () => (on('unlocks') && log.charters.includes(log.charter) ? log.charter : 'standard');
export function freshExtras() {
  const c = charterNow();
  return tidy({ ...base(), ...(c !== 'standard' ? { charter: c } : {}) });
}
// A shared address carries its extras after a ~, so it replays the same run.
export function hashTail(x) { return x ? '~' + (x.b ? 'b' : '') + (x.s ? 's' : '') + (x.f ? 'f' : '') + (x.o ? 'o' : '') + (x.r ? 'r' : '') + (x.charter ? '.' + x.charter : '') + (x.daily ? '.' + x.daily : '') : ''; }
export function extrasFromHash(hash) {
  if (!/seed-\d/.test(hash)) return undefined;
  const m = hash.match(/~([bsfor]*)((?:\.[\w-]+)*)/);
  if (!m) return null;
  const x = { ...(m[1].includes('b') ? { b: 1 } : {}), ...(m[1].includes('s') ? { s: 1 } : {}), ...(m[1].includes('f') ? { f: 1 } : {}), ...(m[1].includes('o') ? { o: 1 } : {}), ...(m[1].includes('r') ? { r: 1 } : {}) };
  for (const t of m[2].split('.').filter(Boolean)) { if (isDay(t)) x.daily = t; else if (CHARTERS.some(c => c.id === t && c.id !== 'standard')) x.charter = t; }
  return tidy(x);
}

// ---------- title ----------
export function titleRow() {
  const b = [];
  if (on('daily')) { const done = log.days[dayKey()]; b.push(`<button id="tDaily"><span>Daily challenge</span><small>${done ? done.score + ' points today' : esc(dailyFor(dayKey()).twist.name)}</small></button>`); }
  if (on('unlocks') || on('bosses')) b.push(`<button id="tLog"><span>${on('unlocks') ? 'Charters' : 'Rare bosses'}</span><small>${on('unlocks') ? esc(charterOf(charterNow()).name) : Object.keys(log.bosses).length + ' of ' + Object.keys(BOSSES).length + ' destroyed'}</small></button>`);
  return b.length ? `<div class="trio extras">${b.join('')}</div>` : '';
}
export function bindTitle() {
  // Runs finished before charters existed still count.
  if (on('unlocks') && records().runs > 0 && !log.charters.includes('scrap')) { log.charters.push('scrap'); saveLog(); }
  if ($('tDaily')) $('tDaily').onclick = () => { host.play('tap'); dailyScreen(); };
  if ($('tLog')) $('tLog').onclick = () => { host.play('tap'); logScreen(); };
}
const list = m => `<ul class="mods">${modText(m).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;

function dailyScreen() {
  const key = dayKey(), d = dailyFor(key), done = log.days[key], saved = loadRun('daily'), going = saved && saved.x.daily === key ? saved : null;
  const run = streak(log.days, key), past = Object.entries(log.days).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 5);
  host.showModal(`<div class="eyebrow">Daily challenge / ${esc(dayName(key))}</div><h1>${esc(d.twist.name)}</h1>
    <p class="story">${esc(d.twist.note)}</p>${list(d.twist.mods)}
    <p>Everyone gets this same run today, on ${LEVELS[d.level].name}. Your first finish sets your score, out of ${MAX_SCORE}. After that you can practise it as often as you like.</p>
    ${done ? `<p class="planline">Today: ${done.score} points${done.won ? '' : ', Earth was found'}.${run > 1 ? ' ' + run + ' days in a row.' : ''}</p>` : run ? `<p class="planline">${run} day${run > 1 ? 's' : ''} in a row so far.</p>` : ''}
    <div class="opts">${going ? `<button class="primary" id="dCont"><b>Continue · round ${going.round} →</b></button>` : ''}
      <button class="${going ? 'outline' : 'primary'}" id="dGo"><b>${going ? 'Start it again' : done ? 'Practise it →' : 'Start →'}</b></button>
      <button id="dBack"><b>Back</b></button></div>
    ${past.length ? `<div class="sect">Your last days</div><div class="ledger">${past.map(([k, v]) => `<div><span>${esc(dayName(k))} · ${esc(dailyFor(k).twist.name)}</span><span>${v.score}</span></div>`).join('')}</div>` : ''}`);
  if (going) $('dCont').onclick = () => host.startRun('play', going.seed, going.level, going);
  $('dGo').onclick = () => { clearRun('daily'); host.startRun('play', d.seed, d.level, null, { ...base(), daily: key }); };
  $('dBack').onclick = host.titleScreen;
}

function logScreen() {
  const now = charterNow(), have = c => c.id === 'standard' || log.charters.includes(c.id);
  host.showModal(`${on('unlocks') ? `<div class="eyebrow">How your next run starts</div><h1>Charters</h1>
    <p>Each one starts a run differently. None of them locks a ship away.</p>
    <div class="opts">${CHARTERS.map(c => (have(c)
      ? `<button class="choice ${c.id === now ? 'picked' : ''}" data-charter="${c.id}" aria-pressed="${c.id === now}"><span class="opt-txt"><b>${esc(c.name)}</b><small>${esc(c.note)}</small>${modText(c.mods).length ? `<span class="opt-pwr">${modText(c.mods).map(esc).join(' · ')}</span>` : ''}</span>${c.id === now ? '<em class="tick">In use</em>' : ''}</button>`
      : `<button class="choice" disabled><span class="opt-txt"><b>${esc(c.name)}</b><small>To earn it: ${esc(c.how)}</small></span></button>`)).join('')}</div>` : ''}
    ${on('bosses') ? `<div class="${on('unlocks') ? 'sect' : 'eyebrow'}">Rare bosses destroyed</div><div class="ledger">${Object.entries(BOSSES).map(([k, b]) => `<div><span>${log.bosses[k] ? esc(b.title) : 'Not destroyed yet'}</span><span>${log.bosses[k] || 0}</span></div>`).join('')}</div>` : ''}
    <div class="opts"><button class="primary" id="lBack"><b>Done</b></button></div>`);
  for (const b of document.querySelectorAll('[data-charter]')) b.onclick = () => { const top = $('modalBox').scrollTop; log.charter = b.dataset.charter; saveLog(); host.play('tap'); logScreen(); $('modalBox').scrollTop = top; };
  $('lBack').onclick = host.titleScreen;
}

// ---------- settings ----------
export const settingsRows = row => {
  const r = [['daily', 'Daily challenge', 'One shared run a day, with a twist'], ['unlocks', 'Charters', 'New ways to start a run, earned by playing'],
    ['bosses', 'Rare bosses', 'Sometimes something else leads the last wave. Off also stops the Grave Bell tolling'], ['sectors', 'Strange sectors', 'Before rounds 3, 5 and 7, choose the sky you fight under'], ['fields', 'Battlefields', 'In rounds 2, 4 and 6 (only 4 and 6 on Calm) the moon takes part: vents, storms, debris or a dying station'], ['orders', 'Fleet orders', 'Energy you save before a launch pays for orders during the fight. Later waves are slightly bigger. Not in the war for Saturn'], ['back', 'What comes back', 'A ship destroyed for the first time comes back changed, if you let it. Not in the war for Saturn']].filter(x => SHIPPED[x[0]]);
  return r.length ? `<div class="sect">Replay extras, from your next run</div>${r.map(x => row(...x)).join('')}` : '';
};

// Story messages read lately on this phone, so new runs open on others first.
export const toldLately = () => log.told.slice();
export function told(id) { log.told = [...log.told.filter(x => x !== id), id].slice(-9); saveLog(); }

// ---------- between fights ----------
// The sector choice, or the warning about a rare boss. Rounds never clash with
// the story's messages. Returns true if it opened something.
export function between(s) {
  if (host.app.mode !== 'play' || s.phase !== 'prep') return false;
  if (Back.waiting(s)) { backChoice(s); return true; }
  if (s.sector && !s.sector.pick) { sectorChoice(s); return true; }
  if ((s.wave.rare || bellTolls(s)) && !s.bossTold) {
    const t = bossText(bossOf(s), s.wave.copied);
    host.showModal(`<div class="eyebrow">${esc(t.eyebrow)}</div><h1 class="loss">${esc(t.title)}</h1><p class="story">${esc(t.warn)}</p>
      <div class="rulebox"><b>What it does</b>${esc(t.rule)}</div><p>It leads the last wave${s.wave.rare && !s.camp ? ' in place of the Grave Bell' : ''}. If that wave gets through, it adds ${lossBase(s, true)} Exposure before anything else is counted.</p>
      <div class="opts"><button class="primary" id="bGo"><b>Ready the fleet →</b></button></div>`);
    host.play('toll');
    $('bGo').onclick = () => { s.bossTold = true; host.closeModal(); host.refresh(); };
    return true;
  }
  return false;
}
function backChoice(s) {
  const w = Back.waiting(s), f = w.ship;
  host.showModal(`<div class="eyebrow back">Round ${s.round} / recovered</div><h1>${esc(w.title)}</h1><p class="story">${esc(w.body)}</p>
    <div class="backpic"><img src="${host.thumb(f.hull)}" alt=""></div>
    <p>It is not the same ship. Keep one of these changes for the rest of the run, or scrub it.</p>
    <div class="opts">${w.options.map(o => `<button class="choice changed" data-back="${o.id}"><span class="opt-txt"><b>${esc(o.name)}</b><small>${esc(o.text)}</small><span class="chg good">${esc(o.good)}</span><span class="chg bad">${esc(o.bad)}</span></span></button>`).join('')}
      <button data-back="scrub"><span class="opt-txt"><b>Scrub it</b><small>${esc(w.scrub)}</small></span></button></div>`);
  host.play('toll');
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => {
    const r = Back.choose(s, b.dataset.back);
    if (!r.ok) return host.toast(r.msg);
    host.play(b.dataset.back === 'scrub' ? 'tap' : 'fit'); host.closeModal(); host.refresh(); host.toast(r.msg); host.next();
  };
}
export const backTag = f => (f.change ? `<span class="chgtag">${esc(CHANGES[f.change].name)}</span>` : '');
export const backBlock = f => { const c = f.change && CHANGES[f.change]; return c ? `<div class="rulebox changed"><b>Came back: ${esc(c.name)}</b><span class="chg good">${esc(c.good)}</span><span class="chg bad">${esc(c.bad)}</span></div>` : ''; };
function sectorChoice(s) {
  const stray = HUNTER_PATTERNS[STRAYS[s.round]].name;
  host.showModal(`<div class="eyebrow">Round ${s.round} / strange sector</div><h1>Choose your sky</h1>
    <p>Enceladus can cross one of these for a single fight. The rule applies to both sides. One extra ${esc(stray)} joins the wave, and you are paid if you stop it.</p>
    <div class="opts">${s.sector.options.map(k => { const c = SECTORS[k]; return `<button class="choice sector" style="--tint:${c.tint}" data-sector="${k}"><span class="opt-txt"><b>${esc(c.name)}</b><small>${esc(c.text)}</small><span class="opt-rule">${esc(c.rule)}</span><span class="opt-pwr">Stop the wave: ${esc(prizeText(s, k))}</span></span></button>`; }).join('')}
      <button data-sector="none"><span class="opt-txt"><b>Stay in ordinary space</b><small>No strange rule, no extra ship, no pay</small></span></button></div>`);
  for (const b of document.querySelectorAll('[data-sector]')) b.onclick = () => {
    const r = chooseSector(s, b.dataset.sector);
    if (!r.ok) return host.toast(r.msg);
    host.play('tap'); host.closeModal(); host.refresh(); host.toast(r.msg);
  };
}
export const hunterNote = s => (s.wave.rare ? '<b>Hunter</b>' + esc(s.wave.voice) : null);
export function strip(s) {
  const id = sectorOf(s), out = [War.strip(s)];
  if (s.wave.rare || bellTolls(s)) out.push(`<button class="doc t2" data-strange="boss">${esc(bossText(bossOf(s)).title)}</button>`);
  if (id) out.push(`<button class="doc t2" data-strange="sector" style="border-color:${SECTORS[id].tint}"><i style="background:${SECTORS[id].tint}"></i>${esc(SECTORS[id].name)}</button>`);
  return out.join('');
}
export function strangeSheet(s, what) {
  if (what === 'moon') return War.sheet(s);
  if (what === 'boss' && bossOf(s)) { const t = bossText(bossOf(s), s.wave.copied); return `<div class="eyebrow">${esc(t.eyebrow)}</div><h2 style="color:var(--warn)">${esc(t.title)}</h2><div class="roleline">${esc(t.warn)}</div><div class="rulebox"><b>What it does</b>${esc(t.rule)}</div>`; }
  const id = sectorOf(s); if (!id) return '';
  const c = SECTORS[id];
  return `<div class="eyebrow">Strange sector, this fight only</div><h2>${esc(c.name)}</h2><div class="roleline">${esc(c.text)}</div><div class="rulebox"><b>For both sides</b>${esc(c.rule)}</div><div class="roleline">Stop the wave: ${esc(prizeText(s, id))}.</div>`;
}
export const tintOf = s => { const id = s && sectorOf(s); return id ? SECTORS[id].tint : skyOf(s); };

// ---------- the fight ----------
export const sectorName = s => { const id = sectorOf(s); return id ? SECTORS[id].name : War.siteName(s); };
// Shows what a sector or a boss just did. fx: { view, posOf, feed, sees }.
export function fightEvent(e, by, fx) {
  const u = by.get(e.uid), t = e.to != null ? by.get(e.to) : null, at = x => fx.view.blastVec(fx.posOf(x)), blast = fx.view.blast;
  if (bossEvent(e, u, t, { ...fx, esc })) return;
  if (e.kind === 'rain') { if (fx.sees(u)) blast.sparks(at(u), null, 5, 0.6, 0xdff2f7, { life: 0.5 }); return; }
  if (e.kind === 'fed') { fx.feed(esc(u.name) + ' feeds, ' + e.n + ' hull so far', '#c9afd9'); if (fx.sees(u)) blast.ring(at(u), 0xa06fd0, 0.5, 0.6, 0.8); return; }
  if (e.kind === 'echo') { fx.feed(esc(u.name) + ' is still there', '#c9afd9'); if (fx.sees(u)) { blast.ring(at(u), 0xb08acb, 0.6, 0.7, 0.9); blast.glow(at(u), 0xb08acb, 0.4, 0.7, 0.8); } }
}

// ---------- reports ----------
export function reportNote(e) {
  if (e.site) return War.reportNote(e);
  const back = e.changed ? `<p class="backnote">${e.changed.map(x => `<b>${esc(x.name)}</b> (${CHANGES[x.id].name}) ${Back.says(x)}.`).join(' ')}</p>` : '';
  if (!e.sector) return back;
  const c = SECTORS[e.sector.id];
  return back + `<p style="color:var(--fog)">${esc(c.name)}: ${e.sector.prize ? 'paid ' + esc(e.sector.prize) + '.' : 'no pay, because the wave got through.'}</p>`;
}

// Called once when a run ends. Keeps the daily score, charters and bosses.
export function settle(s, { clean }) {
  const out = { charters: [], daily: null };
  if (s.helped) { if (s.x && s.x.daily) out.daily = { ...score(s), key: s.x.daily, kept: false, helped: true }; return out; }
  const last = s.history[s.history.length - 1], boss = last && last.boss && last.boss.down ? last.boss.id : null;
  if (boss) log.bosses[boss] = (log.bosses[boss] || 0) + 1;
  if (on('unlocks')) {
    out.charters = earned({ won: s.over.won, clean, level: s.level, colony: s.colony.hp, exposure: s.exposure, boss }, { runs: records().runs }, log.charters);
    log.charters.push(...out.charters);
  }
  const key = s.x && s.x.daily;
  if (key) {
    const r = score(s), kept = !log.days[key] && key === dayKey();
    if (kept) log.days[key] = { score: r.total, won: s.over.won };
    out.daily = { ...r, key, kept, best: log.days[key] ? log.days[key].score : null };
  }
  saveLog();
  return out;
}
export function endBlock(s, out) {
  if (!out) return '';
  const d = out.daily;
  return (d ? `<div class="sect">Daily challenge · ${esc(dayName(d.key))}</div><div class="ledger">${d.lines.map(([n, v]) => `<div><span>${esc(n)}</span><span>${v}</span></div>`).join('')}<div class="tot"><span>${d.kept ? 'Your score' : 'Practice score'}</span><span>${d.total}/${MAX_SCORE}</span></div></div>
      <p class="planline">${d.helped ? 'The planner played part of this run, so it does not count.' : d.kept ? `Kept as today’s score.${streak(log.days, d.key) > 1 ? ' ' + streak(log.days, d.key) + ' days in a row.' : ''}` : d.best != null ? 'Your score for that day stays at ' + d.best + '.' : 'That day has passed, so this one is for practice.'}</p>
      <div class="opts"><button class="outline" id="eShare"><b>Copy result</b></button></div>` : '')
    + (out.charters.length ? `<div class="sect">New charter${out.charters.length > 1 ? 's' : ''}</div>${out.charters.map(id => { const c = charterOf(id); return `<div class="rulebox"><b>${esc(c.name)}</b>${modText(c.mods).map(esc).join(' · ')}</div>`; }).join('')}<p>Choose ${out.charters.length > 1 ? 'one' : 'it'} from the title screen.</p>` : '');
}
export function bindEnd(s, out) {
  const b = $('eShare');
  if (!b) return;
  b.onclick = async () => {
    const text = shareText(s, out.daily.key, out.daily.total);
    try { await navigator.clipboard.writeText(text); host.toast('Copied.'); } catch { host.toast('This browser would not let the page copy.'); }
  };
}
export const runLabel = s => [s.x && s.x.daily ? 'Daily, ' + dayName(s.x.daily) : null, s.x && s.x.charter ? charterOf(s.x.charter).name : null].filter(Boolean).map(t => ' // ' + esc(t)).join('');
