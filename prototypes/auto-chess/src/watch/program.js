// What is on. A style is who plays, how it is filmed, and a running order.
//   who    smart, casual, shade, heavy or pack (players.js)
//   from, to   the rounds shown; the ones before are fought off camera
//   seed   picks the run. These were chosen for how the fights go, not changed.
const pick = (l, r) => l[Math.floor(r() * l.length)];
const boss = (id, seeds, more = {}) => ({ seed: seeds, from: 8, to: 8, who: 'smart', x: { boss: id }, brief: true, ...more });

export const STYLES = {
  long: {
    name: 'The whole war',
    chapters: [
      { title: 'The way in', scenes: [{ film: true }, { seed: [6, 1, 7], from: 1, to: 3, who: 'smart' }] },
      { title: 'The place takes sides', scenes: [{ paint: 'room', title: 'The place takes sides' }, { seed: [6, 4], from: 4, to: 6, who: 'smart', brief: true }] },
      { title: 'The last wave', scenes: [{ paint: 'gate', title: 'The last wave' }, { seed: [4], from: 7, who: 'smart', sights: [{ k: 'wide', s: 8, yaw: 0.35, pitch: 0.12, dist: 5.6, turn: 0.035, fov: 46, eye: 0.95 }] }, { seed: [4], from: 7, to: 8, who: 'smart', brief: true }] },
      { title: 'Iapetus, black and white', scenes: [{ paint: 'map', title: 'Iapetus', at: [50, 30], from: 1.02, to: 1.12 }, { moon: 'iapetus', seed: [3], from: 1, to: 6, who: 'smart', route: { 1: 'plain', 2: 'wreck', 3: 'yard', 4: 'gap', 5: 'lamp' } }] },
      { title: 'Four strange bosses', scenes: [boss('door', [1]), boss('returned', [6]), boss('quiet', [5])] },
      { title: 'Strange skies', scenes: [{ seed: 1, from: 5, to: 5, who: 'smart' }, { seed: 3, from: 5, to: 5, who: 'smart', brief: true }, { seed: 11, from: 7, to: 7, who: 'smart', brief: true }] },
      { title: 'Small ships, many of them', scenes: [{ seed: 6, from: 4, to: 7, who: 'pack', level: 'calm', brief: true }] },
      { title: 'A bad day', scenes: [{ paint: 'iapetus-stage', title: 'A bad day', at: [50, 40] }, { seed: 9, from: 7, to: 8, who: 'smart', brief: true }] },
      { title: 'A duel', scenes: [{ paint: 'title', title: 'A duel', at: [50, 22] }, { duel: ['giants', 'collections'], seed: 5 }, { duel: ['wall', 'guns'], seed: 9 }] },
      { title: 'Nobody noticed', scenes: [{ paint: 'hush', s: 5 }, { paint: 'lisbon', s: 6, title: 'Nobody noticed' }] },
    ],
  },
  dark: {
    name: 'Go dark', cut: [5, 7.5], mix: ['across', 'chase', 'wide', 'duel', 'chase'], speed: 0.85, names: false, ships: 1, bare: true, far: 5.8,
    chapters: [{ title: 'Go dark', scenes: [{ seed: [1], from: 7, to: 7, who: 'shade', level: 'calm', sector: 'dim' }, { seed: [3], from: 5, to: 5, who: 'shade', level: 'calm', brief: true }, boss('quiet', [5], { who: 'shade', level: 'calm' })] }],
  },
  guns: {
    name: 'All guns', cut: [2.2, 3.6], mix: ['duel', 'across', 'beauty', 'duel', 'chase', 'wide'], ships: 2,
    chapters: [{ title: 'All guns', scenes: [{ seed: [3], from: 6, to: 7, who: 'heavy', level: 'calm' }, boss('door', [6], { who: 'heavy', level: 'calm' }), boss('choir', [4], { who: 'heavy', level: 'calm' })] }],
  },
  patrol: {
    name: 'Night patrol', names: false,
    chapters: [{ title: 'Night patrol', scenes: [
      { seed: [6], from: 8, who: 'smart', sights: [
        { k: 'saturn', s: 9, dist: 9, fov: 36, off: 0.22, slide: 0.012, say: 'Enceladus' }, { k: 'skim', s: 8, from: [-0.5, -0.1, 0.85], to: [0.98, 0.11, 0.18], h: 0.16, speed: 0.08 },
        { k: 'beauty', s: 8, ship: 0, a: 0.6, turn: 0.13, r: 1.5, side: -0.3, say: 'name' }, { k: 'ground', s: 8 }, { k: 'chase', s: 8, ship: 1, side: 0.6, h: 0.35 },
        { k: 'wide', s: 8, yaw: 2.6, pitch: -0.5, dist: 3.4, turn: 0.07, side: 0.5, fov: 44 }, { k: 'beauty', s: 8, ship: 2, a: 2.6, turn: -0.12, r: 1.7, h: 0.1, side: 0.3, say: 'name' }] },
      { moon: 'iapetus', seed: [3], from: 4, who: 'smart', route: { 1: 'plain', 2: 'wreck', 3: 'yard' }, sights: [
        { k: 'wide', s: 9, yaw: -1.9, pitch: 0.12, dist: 4.4, turn: 0.07, side: -0.7, fov: 40, say: 'Iapetus' }, { k: 'skim', s: 9, from: [-0.95, 0.12, -0.35], to: [-0.4, 0.3, 0.9], h: 0.2, speed: 0.09 },
        { k: 'chase', s: 8, ship: 0, side: -0.5, h: 0.4 }, { k: 'saturn', s: 9, dist: 8, fov: 40, off: 0.2 }] },
      { paint: 'lisbon', s: 7, title: 'Earth, asleep' }] }],
  },
};
// One take of a style: where a scene has several seeds, this picks one.
export const scenesOf = (st, r) => st.chapters.map(c => ({ ...c, scenes: c.scenes.map(x => ({ ...x, seed: Array.isArray(x.seed) ? pick(x.seed, r) : x.seed })) }));
// A short name for a scene as a style plays it, to look its length up by, and the list of all of them.
export const nameOf = (sc, st) => { let n = 5381; const t = JSON.stringify({ sc, sp: st.speed, n: st.ships }); for (let i = 0; i < t.length; i++) n = ((n * 33) ^ t.charCodeAt(i)) >>> 0; return n.toString(36); };
export function every() {
  const m = new Map();
  for (const st of Object.values(STYLES)) for (const c of st.chapters) for (const x of c.scenes) for (const seed of [].concat(x.seed ?? null)) { const sc = { ...x }; if (seed != null) sc.seed = seed; m.set(nameOf(sc, st), [sc, st]); }
  return [...m];
}
