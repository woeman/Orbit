// How a boss fight looks and sounds: each boss's entrance, its health bar, what
// ties it to its rule while it fights, its second act and its end. Everything
// here reads the battle and never changes it. The rules are in battle.js, the
// words in bosses.js and the music in boss-music.js.
import { roundNo } from '../data.js';
import { bossOf, bossDef, bossText } from './bosses.js';
import { INK } from '../fx.js';
import { sound } from '../audio.js';
import { isLit, SOOT_DIR } from '../campaign/rules.js';

const LONG = 3.6; // seconds an entrance takes at normal speed
// sky: what the sky turns to. eye: how much of the thing behind the moon shows.
const LOOK = {
  bell: { sky: '#7a3b20', eye: 0.9 }, choir: { sky: '#6a4a8c', eye: 0.6 }, door: { sky: '#6b5a2c', eye: 0.5 },
  returned: { sky: '#1f5a58', eye: 0.5 }, quiet: { sky: '#000000', eye: 0 }, lamp: { sky: '#3d2c10', eye: 0.35 },
};
const LAMP = [1, 0.86, 0.52], LIGHT = [1, 0.8, 0.5], DARK = [0.02, 0.02, 0.03];
let now = null, bar = null, h = null; // h: { view, banner, feed, bars, buzz, slowMo, keyOf, left }
export const connectBoss = host => { h = host; };
export const skyOf = s => (s && s.phase === 'fight' && now && !now.fell ? LOOK[now.id].sky : null);

// A point in the sky behind the moon, x across and y up, where the camera is about to look.
function skyPoint(x, y, deep = 6) {
  const { tYaw, tPitch } = h.view.cam, cp = Math.cos(tPitch), V = h.view.blastVec;
  const back = V([-Math.sin(tYaw) * cp, -Math.sin(tPitch), -Math.cos(tYaw) * cp]), right = V([Math.cos(tYaw), 0, -Math.sin(tYaw)]), up = right.clone().cross(back);
  const wide = h.view.camera.aspect > 1;
  return back.multiplyScalar(deep).addScaledVector(up, y + (wide ? 2.7 : 3.7)).addScaledVector(right, x * (wide ? 1.6 : 1));
}
const line = (a, b, col, life, w, delay = 0) => h.view.blast.beam(a, () => b, { col, life, w, delay });

// ---------- entrances ----------
// Each gets drop(delay), which brings the wave in from that moment: the boss
// first, then the rest one after another.
const ENTER = {
  // Dark, then one stroke that crosses the whole moon.
  bell({ later, say, boss, drop }) {
    h.bars(true); const p = skyPoint(0.2, -0.3);
    later(0.9, () => {
      say(2300); sound.play('knell'); h.buzz([90, 60, 160]); h.view.kick(1);
      h.view.epic.openGate(p, 5, 6.5, 1); h.view.epic.nova(p, 2.4, 2.2, 1);
      for (const [d, r] of [[0, 3], [0.35, 5], [0.8, 8]]) later(d, () => h.view.blast.ring(p, INK.crimson, r, 1.6, 0.7));
    });
    later(1.5, () => h.view.blast.ring(boss(), INK.ember, 2.6, 1.3, 0.8));
    drop(1.4);
  },
  // Four lights, four notes, and a line drawn between them.
  choir({ later, say, boss, drop }) {
    const at = [[0, 0.9], [-1.4, -0.1], [1.4, -0.1], [0, -1.3]].map(([x, y]) => skyPoint(x, y));
    [3, 2, 1, 0].forEach((note, i) => later(0.15 + i * 0.6, () => {
      const p = at[note]; sound.play('chant', { step: note, pan: [0, -0.6, 0.6, 0][note] }); h.buzz(25);
      h.view.blast.glow(p, INK.violet, note ? 0.7 : 1.3, 3, 0.95); h.view.blast.glow(p, INK.hot, note ? 0.2 : 0.4, 3, 1); h.view.blast.ring(p, INK.violet, 1.5, 1.1, 0.8);
      for (let k = note + 1; k < 4; k++) line(p, at[k], INK.violet, 2.6 - i * 0.4, 0.05);
    }));
    later(2.0, () => { h.bars(true); say(1900); });
    later(2.3, () => { h.view.epic.openGate(at[0], 3.2, 4, 0); h.view.blast.ring(boss(), INK.violet, 1.6, 1, 0.8); });
    drop(2.2);
  },
  // Three knocks draw a frame in the sky. Then it opens.
  door({ later, say, drop }) {
    const c = (x, y) => skyPoint(x, y), a = [c(-0.95, -1.8), c(0.95, -1.8), c(0.95, 0.9), c(-0.95, 0.9)];
    const edge = (i, j) => { line(a[i], a[j], LIGHT, 3.6, 0.09); h.view.blast.glow(a[j], INK.hot, 0.5, 0.5, 0.8); };
    later(0.15, () => { sound.play('knocks'); edge(0, 1); h.view.kick(0.35); h.buzz(50); });
    later(0.57, () => { edge(0, 3); edge(1, 2); h.view.kick(0.45); h.buzz(50); });
    later(0.99, () => { edge(3, 2); h.view.kick(0.6); h.buzz(80); });
    later(1.5, () => { h.bars(true); say(2000); sound.play('hinge'); });
    // Light through the gap, wider each time.
    for (let i = 0; i < 9; i++) later(1.55 + i * 0.13, () => { const x = -0.95 + 0.2 * (i + 1); for (const e of [x, x - 0.1]) line(c(e, -1.78), c(e, 0.88), LIGHT, 1.7 - i * 0.05, 0.1); });
    drop(2.3);
  },
  // It answers to a name you know.
  returned({ later, say, drop, text, name }) {
    const p = skyPoint(0, -0.4);
    later(0.1, () => { h.banner('Contact · friendly callsign', name, 'win', 1500); sound.play('hail'); h.view.blast.ring(p, INK.teal, 1.8, 1.2, 0.8); h.view.blast.glow(p, INK.teal, 1.1, 1.5, 0.8); });
    later(0.7, () => h.view.blast.ring(p, INK.teal, 1.8, 1.2, 0.6));
    later(1.65, () => {
      h.bars(true); say(1950, 'That is not ' + name, 'boss twice'); sound.play('mimic'); h.view.kick(0.7); h.buzz([30, 30, 30, 30, 120]);
      h.view.epic.openGate(p, 3.6, 4.6, 1); h.view.blast.ring(p, INK.crimson, 2.6, 1, 0.9);
    });
    drop(2);
  },
  // Nothing arrives. The stars go out.
  quiet({ later, say, drop }) {
    sound.play('hollow');
    later(1.25, () => { h.view.starMat.visible = false; h.buzz(200); });
    later(1.9, () => say(1700, null, 'boss hushed'));
    drop(2.2);
  },
  // Dark. Then one beam, coming round the moon towards you.
  lamp({ later, say, boss, drop }) {
    const src = skyPoint(0.55, 0.75, 5), n = 15;
    sound.play('hollow', { vol: 0.6 }); h.view.starMat.visible = false; h.view.moon.material.color.setScalar(0.3);
    later(0.5, () => { h.bars(true); h.view.blast.glow(src, LAMP, 0.9, 2.6, 0.95); h.view.blast.glow(src, INK.hot, 0.3, 2.6, 1); h.buzz(60); });
    for (let i = 0; i < n; i++) later(0.7 + i * 0.1, () => { const x = -1.5 + 3 * i / (n - 1), to = skyPoint(x, 0.35 * x * x - (h.view.camera.aspect > 1 ? 2.8 : 3.8), -0.85); line(src, to, LAMP, 0.42, 0.1 + 0.05 * Math.sin(Math.PI * i / n)); if (i % 3 === 0) sound.play('tick', { step: i / 3 }); });
    later(1.55, () => { say(2000); sound.play('knell', { vol: 0.8 }); h.view.kick(0.7); h.buzz([80, 40, 140]); h.view.epic.openGate(src, 3.4, 4, 0); });
    later(2.2, () => { h.view.starMat.visible = true; h.view.moon.material.color.setScalar(1); h.view.blast.ring(boss(), LAMP, 2, 1.2, 0.9); });
    drop(1.7);
  },
};

// Starts a boss fight. Returns how long its entrance takes, or 0 for any other wave.
export function enterBoss(s, b, rate) {
  clearBoss();
  const id = bossOf(s); if (!id) return 0;
  const def = bossDef(id), u = b.units.find(x => x.pattern === def.pattern); if (!u) return 0;
  const text = bossText(id, s.wave.copied);
  now = { id, b, u, text, tie: 0, t: 0, voices: 3, fell: false };
  const blast = h.view.blast, later = (t, fn) => blast.later(t, () => { if (now && now.b === b) fn(); });
  h.view.epic.lookAt = LOOK[id].eye;
  h.view.lookAtDir(b.approachDir, 0.3, 0.1); // it comes down in front of the moon, with its sign in the sky behind
  sound.boss(id, (LONG - 0.4) / rate, s.exposure / 100);
  const ships = b.units.filter(x => x.side === 1 && !x.arriveAt && !x.dormant);
  ENTER[id]({ later, text, name: s.wave.copied || '', boss: () => h.view.blastVec(u.pos),
    say: (life, eyebrow, cls = 'boss') => h.banner(eyebrow || 'Round ' + roundNo(s) + ' · main fleet', text.title, cls, life / rate),
    drop: t => { h.view.enter(h.keyOf(u), 'drop', t); let i = 0; for (const x of ships) if (x !== u) h.view.enter(h.keyOf(x), 'drop', t + 0.35 + 0.09 * i++); later(t + 0.2, () => h.view.closeUp(u.pos, 1.8, 5.6, 0.1)); } });
  showBar();
  return LONG / rate;
}

export const isBoss = u => !!now && now.u.uid === u.uid;

// ---------- during the fight ----------
function showBar() {
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'bossBar'; bar.innerHTML = '<b></b><span><i></i><u></u></span>';
    document.getElementById('fightTop').after(bar);
  }
  bar.firstChild.textContent = now.text.title;
  bar.querySelector('u').style.display = now.id === 'choir' || (now.id === 'bell' && !now.b.bell) ? 'none' : '';
  bar.className = 'on ' + now.id; now.shown = null;
}
export function bossFrame(dt) {
  if (!now || !dt) return;
  const { b, u, id } = now, blast = h.view.blast;
  const frac = Math.max(0, h.left(u) / u.maxHp).toFixed(3), lost = u.alive && !b.seen[0].has(u.uid), key = frac + lost;
  if (now.shown !== key) { now.shown = key; bar.querySelector('i').style.transform = `scaleX(${frac})`; bar.classList.toggle('lost', lost); bar.firstChild.textContent = now.text.title + (lost ? ' · out of sight' : ''); }
  now.t += dt;
  if (now.fell || now.t < 3 || (now.tie += dt) < 0.3) return;
  now.tie = 0;
  const pos = x => h.view.blastVec(h.posOf(x)), sees = x => x.alive && (x.side === 0 || b.seen[0].has(x.uid));
  if (id === 'choir') { // a line from each Voice to the ship it is guarding
    const v = b.units.filter(x => x.alive && x.pattern === 'voice');
    if (v.length !== now.voices) { now.voices = v.length; sound.cue({ voices: v.length }); }
    if (sees(u)) for (const x of v) if (sees(x)) blast.beam(pos(x), () => pos(u), { col: INK.violet, life: 0.5, w: 0.013 });
  }
  if (id === 'returned') { // the ship it copied, and the copy
    const own = b.units.find(x => x.uid === u.copyOf);
    if (own && own.alive && sees(u)) { blast.beam(pos(own), () => pos(u), { col: INK.teal, life: 0.42, w: 0.012 }); blast.ring(pos(u), INK.teal, 0.5, 0.5, 0.35); }
  }
  if (id === 'door' && sees(u)) { // light round the edges of nothing
    const q0 = h.view.camera.quaternion, p = pos(u), up = h.view.blastVec([0, 1, 0]).applyQuaternion(q0), across = h.view.blastVec([1, 0, 0]).applyQuaternion(q0), c = (x, y) => p.clone().addScaledVector(across, x).addScaledVector(up, y);
    const q = [c(-0.24, -0.36), c(0.24, -0.36), c(0.24, 0.4), c(-0.24, 0.4)]; q.forEach((x, i) => blast.beam(x, () => q[(i + 1) % 4], { col: LIGHT, life: 0.5, w: 0.018 }));
  }
}
// What a boss just did. Returns true if the event was a boss's.
export function bossEvent(e, u, t, fx) {
  const at = x => fx.view.blastVec(fx.posOf(x)), blast = fx.view.blast, seen = fx.sees(u);
  if (e.kind === 'toll') {
    fx.feed('The Bell tolls: the wave fires together', '#e06a5c'); sound.play('toll', { vol: 0.7 }); h.buzz(35);
    if (seen) for (const [d, r] of [[0, 1.1], [0.16, 2], [0.34, 3]]) blast.later(d, () => blast.ring(at(u), INK.crimson, r, 0.9, 0.7));
    return true;
  }
  if (e.kind === 'quiet') {
    fx.feed(fx.esc(t.name) + ' goes silent', '#e06a5c'); sound.play('mute'); sound.cue({ hush: 1.6 });
    blast.smoke(at(t), 7, 0.26, 3, { col: DARK, speed: 0.03, alpha: 0.75, jitter: 0.5 }); blast.ring(at(t), [0.36, 0.29, 0.53], 0.5, 1.1, 0.95);
    return true;
  }
  if (e.kind === 'door') {
    fx.feed('The Slow Door opens', '#e06a5c'); sound.play('hinge', { vol: 0.5 });
    if (seen) { blast.glow(at(u), LIGHT, 0.6, 0.7, 0.8); blast.ring(at(u), LIGHT, 0.8, 0.8, 0.7); }
    return true;
  }
  if (e.kind === 'lamp') {
    const lit = now ? now.b.units.filter(x => x.alive && isLit(now.b, x)) : [], soot = fx.view.blastVec(SOOT_DIR);
    fx.feed(lit.length ? 'The lamp finds ' + lit.slice(0, 2).map(x => fx.esc(x.name)).join(' and ') + (lit.length > 2 ? ' and ' + (lit.length - 2) + ' more' : '') : 'The lamp sweeps the black half', '#f3c66b'); sound.play('scan', { vol: 0.8 }); if (lit.length) h.buzz(30);
    const from = () => at(u), side = fx.view.blastVec([0, 1, 0]), across = side.clone().cross(soot);
    if (seen) { blast.glow(from(), LAMP, 0.8, 1.2, 0.9); for (let i = 0; i < 9; i++) blast.later(i * 0.09, () => { const a = -0.9 + 1.8 * i / 8, to = soot.clone().multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a)).multiplyScalar(1.03); blast.beam(from(), () => to, { col: LAMP, life: 0.4, w: 0.06 }); }); }
    for (const x of lit) blast.later(0.3, () => { if (!x.alive) return; if (seen) blast.beam(from(), () => at(x), { col: LAMP, life: 1.1, w: 0.03 }); blast.ring(at(x), LAMP, 0.6, 1.2, 0.95); blast.glow(at(x), LAMP, 0.45, 2.4, 0.7); });
    return true;
  }
  if (e.kind !== 'act' || !now) return false;
  sound.cue({ act: 2 }); h.buzz([50, 40, 90]); bar.classList.add('two');
  h.banner(now.text.title, now.text.act, 'boss short', 1500);
  if (now.id === 'quiet') { sound.play('hollow', { vol: 0.7 }); return true; }
  if (now.id === 'lamp') { sound.play('hollow', { vol: 0.9 }); h.view.starMat.visible = false; h.view.moon.material.color.setScalar(0.42); if (seen) blast.ring(at(u), LAMP, 1.8, 1.4, 0.8); return true; }
  sound.play({ bell: 'knell', choir: 'shriek', door: 'knocks', returned: 'mimic' }[now.id], { vol: 0.8 });
  h.slowMo(0.4, 1); fx.view.kick(0.6);
  if (now.id === 'returned') { fx.view.enter(h.keyOf(u), 'gate', 0); fx.view.closeUp(u.pos, 2, 4.2); }
  else if (seen) fx.view.closeUp(u.pos, 1.8, 4.4);
  if (seen) { const c = { bell: INK.crimson, choir: INK.violet, door: LIGHT, returned: INK.teal }[now.id]; blast.ring(at(u), c, 2.2, 1.2, 0.9); blast.glow(at(u), c, 0.9, 0.9, 0.9); }
  return true;
}
// Its hull has just come apart on screen.
export function bossFell(u) {
  if (!now || now.fell || u !== now.u) return;
  now.fell = true; h.view.starMat.visible = true; h.view.moon.material.color.setScalar(1); h.view.epic.lookAt = 0;
  bar.classList.add('dead'); h.setSky(null);
  if (now.id === 'quiet') h.view.epic.lookAt = 0.7; // now you can see what it was standing in front of
  const me = now;
  h.view.blast.later(1.35, () => { if (now !== me) return; sound.play('release'); if (!me.b.over) h.banner(me.text.title, me.text.fall, 'win short', 1800); });
  sound.setMood('fight', 0.5);
}
export function clearBoss() {
  if (bar) bar.className = '';
  if (h && h.view.starMat) { h.view.starMat.visible = true; h.view.moon.material.color.setScalar(1); }
  now = null;
}
