// The page's side of the battlefields: the warning, the button on the strip,
// the countdown in a fight, the tags on the moon and what a strike looks like.
// main.js calls in here; nothing in the rules depends on this file.
import { FIELDS, N, spotAt, cellNote } from './fields.js';
import { nextStrike, inside } from './battle.js';
import { STATION_R } from './view.js';
import { RULES } from '../data.js';
import { BOARD, SHELL_R, LOW, dot, scale } from '../geo.js';
import { INK } from '../fx.js';
import { isTaught, teach } from '../store.js';

const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let h = null, bar = null, tags = null, tagKey = null, linkT = 0; // h: { app, view, showModal, closeModal, banner, feed, buzz, play, posOf, behind }
export const connect = host => { h = host; h.view.fields.onFrame = frame; };
const of = s => (s && s.field && FIELDS[s.field.id] ? FIELDS[s.field.id] : null);
export const fieldName = s => { const d = of(s); return d ? d.name : null; };

// ---------- planning ----------
export const strip = s => { const d = of(s); return d ? `<button class="doc t2" data-field="1" style="border-color:${d.tint}"><i style="background:${d.tint}"></i>${esc(d.name)}</button>` : ''; };
const facts = d => `<div class="rulebox"><b>What it does</b>${esc(d.rule)}</div><div class="rulebox"><b>Planning around it</b>${esc(d.plan)}</div>`;
export const sheet = s => { const d = of(s); return d ? `<div class="eyebrow">Battlefield, this round only</div><h2 style="color:${d.tint}">${esc(d.name)}</h2><div class="roleline">${esc(d.text)}</div>${facts(d)}` : ''; };
export const note = (s, shell, cell) => cellNote(s.field, shell, cell);
export const caption = s => { const d = of(s); return d ? d.name + '. ' + d.rule : null; };
// Said once a round, after any story message has been read.
function warnOnce(s) {
  if (h.app.mode !== 'play' || s.phase !== 'prep' || s.fieldTold === s.round || $('modal').classList.contains('open') || (s.sector && !s.sector.pick)) return;
  s.fieldTold = s.round;
  const d = of(s), id = 'field-' + s.field.id;
  if (isTaught(id)) { h.toast(d.name + ' this round. Tap its tag to read it.'); h.play('scan'); return; } // the full card once, then a word
  teach(id);
  h.showModal(`<div class="eyebrow">Round ${s.round} / the battlefield</div><h1 style="color:${d.tint}">${esc(d.name)}</h1><p class="story">${esc(d.text)}</p>${facts(d)}
    <div class="opts"><button class="primary" id="fGo"><b>Show me →</b></button></div>`);
  h.play('scan');
  $('fGo').onclick = () => { h.closeModal(); look(s.field); };
}
function look(f) {
  const d = f.id === 'storm' ? spotAt(f, 12) : BOARD[f.cells[Math.floor(f.cells.length / 2)]].dir;
  h.view.lookAtDir(d, 0.25, 0.25);
}

// ---------- after the fight ----------
export function report(e) {
  const d = e.field && FIELDS[e.field.id]; if (!d) return '';
  const [us, them] = e.field.hurt;
  if (e.field.id === 'storm') return `<p style="color:var(--fog)">${esc(d.name)}: guns inside it took three times as long to reload.${e.field.caught ? ' It passed over ' + e.field.caught[0] + ' of yours and ' + e.field.caught[1] + ' of the wave.' : ''}</p>`;
  if (!us && !them) return `<p style="color:var(--fog)">${esc(d.name)}: nobody was caught in it.</p>`;
  return `<p style="color:var(--fog)">${esc(d.name)}: did ${them} damage to the wave and ${us} to your fleet.</p>`;
}

// ---------- every frame ----------
function frame(dt, ft, phase) {
  const s = h.app.s, d = of(s), b = h.app.battle, fight = phase === 'fight' && !!b, v = h.view.fields;
  const show = !!d && !s.chasing && (fight || phase === 'prep');
  v.set(show ? s.field : null);
  setBar(show && fight ? d : null, b); setTags(show && !fight ? s.field : null);
  if (!show) return;
  if (!fight) warnOnce(s);
  const sec = fight ? b.tick / RULES.tickHz : null;
  v.frame(fight ? ft : dt, sec, fight ? nextStrike(s.field, b.tick) : null);
  if (fight && s.field.id === 'station' && sec < N.station.blowS && !b.over && (linkT += ft) > 0.5) {
    linkT = 0; // the station's targeting, lent to whoever is near
    const p = h.view.blastVec(scale(BOARD[s.field.cells[0]].dir, STATION_R));
    for (const u of b.units) if (u.alive && !u.fixed && u.shell !== 2 && (u.side === 0 || b.seen[0].has(u.uid)) && inside(b, u)) h.view.blast.beam(p, () => h.view.blastVec(h.posOf(u)), { col: INK.teal, life: 0.45, w: 0.009 });
  }
}

function setBar(d, b) {
  if (!bar) { if (!d) return; bar = document.createElement('div'); bar.id = 'fieldBar'; bar.innerHTML = '<b></b><span></span>'; $('fightTop').after(bar); }
  bar.classList.toggle('on', !!d);
  if (!d) return;
  const f = b.field, left = nextStrike(f, b.tick), sec = b.tick / RULES.tickHz;
  const text = f.id === 'geysers' ? 'Next in ' + Math.ceil(left) + ' s' : f.id === 'station' ? (left == null ? 'Gone' : 'Blows in ' + Math.ceil(left) + ' s')
    : f.id === 'storm' ? stormText(b, sec) : 'Dodge +' + Math.round(N.debris.dodge * 100) + '% inside';
  if (bar.dataset.k !== d.name + text) { bar.dataset.k = d.name + text; bar.style.setProperty('--tint', d.tint); bar.firstChild.textContent = d.name; bar.lastChild.textContent = text; }
  bar.classList.toggle('hot', left != null && left <= N[f.id].warnS);
}
function stormText(b, sec) {
  const n = b.units.filter(u => u.alive && !u.fixed && u.side === 0 && inside(b, u)).length, over = b.colony && dot(scale(b.colony.pos, 1 / Math.hypot(...b.colony.pos)), spotAt(b.field, sec)) > Math.cos(N.storm.reach);
  return n ? n + (n === 1 ? ' ship' : ' ships') + ' of yours in it' : over ? 'Over the colony' : 'Clear of your ships';
}

// Small labels that sit on the moon while planning: when the storm is where.
function setTags(f) {
  const key = f ? f.id + f.round : null;
  if (key !== tagKey) {
    tagKey = key;
    if (tags) { tags.box.remove(); tags = null; }
    const list = !f ? [] : f.id === 'storm' ? [5, 10, 15, 20, 25].map(t => ({ p: scale(spotAt(f, t), SHELL_R[LOW] * 1.06), text: t + ' s' }))
      : f.id === 'station' ? [{ p: scale(BOARD[f.cells[0]].dir, STATION_R + 0.3), text: 'Blows at ' + N.station.blowS + ' s' }] : [];
    if (list.length) {
      const box = document.createElement('div'); box.id = 'fieldTags'; box.style.setProperty('--tint', FIELDS[f.id].tint);
      for (const t of list) { t.el = document.createElement('i'); t.el.textContent = t.text; box.append(t.el); }
      document.body.append(box); tags = { box, list };
    }
  }
  if (!tags) return;
  const off = $('modal').classList.contains('open') || $('sheet').classList.contains('open');
  tags.box.style.display = off ? 'none' : '';
  if (off) return;
  const shown = []; // a label that would land on an earlier one waits until there is room
  for (const t of tags.list) {
    const q = h.view.projectPos(t.p), hide = h.behind(t.p) || shown.some(o => Math.abs(o.x - q.x) < 44 && Math.abs(o.y - q.y) < 22);
    if (!hide) shown.push(q);
    t.el.style.opacity = hide ? 0 : 1; if (!hide) t.el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)`;
  }
}

// ---------- strikes ----------
export function event(e, by, b) {
  const f = b.field, d = FIELDS[f.id], blast = h.view.blast, P = p => h.view.blastVec(p);
  if (e.kind === 'warn') { h.play(f.id === 'station' ? 'alarm' : 'scan', { vol: 0.6 }); if (f.id === 'station') h.feed('The station is about to go', '#e06a5c'); return; }
  if (e.kind === 'vent') {
    h.play('boom', { vol: 0.55 }); h.play('missile'); h.view.kick(0.3); h.buzz(40);
    for (const c of f.cells) { const p = P(scale(BOARD[c].dir, 1.05)); blast.ring(p, INK.ice, 0.55, 0.7, 0.55); blast.smoke(p, 3, 0.22, 1.3, { col: INK.frost, speed: 0.35, alpha: 0.35 }); }
    return;
  }
  if (e.kind === 'blow') {
    const at = scale(BOARD[f.cells[0]].dir, STATION_R), p = P(at);
    h.view.explode(at, 1, 0.4); h.view.epic.nova(p, 1.6, 1.4, 1);
    for (const [t, r] of [[0, 1.5], [0.2, 2.2]]) blast.later(t, () => blast.ring(p, INK.ember, r, 1, 0.8));
    h.view.kick(0.9); h.buzz([60, 40, 120]); h.banner(d.name, 'Its reactor goes', 'loss', 1300);
    return;
  }
  if (e.kind !== 'hit') return;
  const u = by.get(e.uid), at = h.posOf(u), seen = u.side === 0 || b.seen[0].has(u.uid);
  h.hurt(u, at, e.dmg, seen);
  if (!seen) return;
  if (f.id === 'geysers') { blast.sparks(P(at), P(at).normalize(), 9, 0.7, INK.ice, { life: 0.7 }); if (e.dmg) h.feed(esc(u.name) + (u.alive ? ' thrown up by a vent' : ' broken by a vent'), u.side ? '#95d0c3' : '#e06a5c'); }
  if (f.id === 'debris') { blast.hit(P(at), null, u.side, 0.1); h.play('crack', { vol: 0.6 }); }
}
