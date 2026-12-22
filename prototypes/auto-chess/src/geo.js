// Hex sphere board: a Goldberg polyhedron (the dual of a twice-subdivided
// icosahedron). 42 cells per shell: 30 hexes and 12 pentagons, with pentagons
// at the north and south poles. Y is up (three.js convention).

export const MOON_R = 1.0;
// Shell radii. Low orbit is the frontline, high orbit the backline. The
// approach shell is where the hunter's wave enters; the player cannot place there.
export const SHELL_R = [1.45, 2.0, 2.75];
export const SHELL_NAMES = ['Low orbit', 'High orbit', 'Approach'];
export const LOW = 0, HIGH = 1, APPROACH = 2;

const v = (x, y, z) => [x, y, z];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function icosahedron() {
  const lat = Math.atan(0.5);
  const verts = [v(0, 1, 0)];
  for (let k = 0; k < 5; k++) {
    const lon = k * 2 * Math.PI / 5;
    verts.push(v(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)));
  }
  for (let k = 0; k < 5; k++) {
    const lon = (k + 0.5) * 2 * Math.PI / 5;
    verts.push(v(Math.cos(lat) * Math.cos(lon), -Math.sin(lat), Math.cos(lat) * Math.sin(lon)));
  }
  verts.push(v(0, -1, 0));
  const U = k => 1 + (k % 5), L = k => 6 + (k % 5), S = 11;
  const faces = [];
  for (let k = 0; k < 5; k++) {
    faces.push([0, U(k + 1), U(k)]);
    faces.push([U(k), U(k + 1), L(k)]);
    faces.push([U(k + 1), L(k + 1), L(k)]);
    faces.push([S, L(k), L(k + 1)]);
  }
  return { verts, faces };
}

function subdivide({ verts, faces }) {
  const out = verts.slice();
  const mid = new Map();
  const m = (a, b) => {
    const key = a < b ? a + ',' + b : b + ',' + a;
    if (!mid.has(key)) { out.push(norm(add(out[a], out[b]))); mid.set(key, out.length - 1); }
    return mid.get(key);
  };
  const nf = [];
  for (const [a, b, c] of faces) {
    const ab = m(a, b), bc = m(b, c), ca = m(c, a);
    nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
  }
  return { verts: out, faces: nf };
}

// Build the 42-cell board once. Each cell: id, dir (unit vector), lat/lon in
// degrees, neighbours (cell ids), corners (unit vectors, ordered round the
// cell), pentagon flag.
export function buildBoard() {
  const ico = subdivide(icosahedron());
  const n = ico.verts.length;
  const nb = Array.from({ length: n }, () => new Set());
  const facesOf = Array.from({ length: n }, () => []);
  ico.faces.forEach((f, fi) => {
    for (let i = 0; i < 3; i++) {
      nb[f[i]].add(f[(i + 1) % 3]); nb[f[i]].add(f[(i + 2) % 3]);
      facesOf[f[i]].push(fi);
    }
  });
  const centroid = fi => norm(ico.faces[fi].reduce((s, vi) => add(s, ico.verts[vi]), [0, 0, 0]));
  const cells = ico.verts.map((d, id) => {
    // Order corners round the cell's normal.
    const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const e1 = norm(cross(up, d)), e2 = cross(d, e1);
    const corners = facesOf[id].map(centroid)
      .map(c => ({ c, a: Math.atan2(dot(c, e2), dot(c, e1)) }))
      .sort((p, q) => p.a - q.a).map(p => p.c);
    const lat = Math.asin(Math.max(-1, Math.min(1, d[1]))) * 180 / Math.PI;
    let lon = Math.atan2(d[2], d[0]) * 180 / Math.PI; if (lon < 0) lon += 360;
    return { id, dir: d, lat, lon, neighbours: [...nb[id]].sort((a, b) => a - b), corners, pentagon: corners.length === 5 };
  });
  return cells;
}

export const BOARD = buildBoard();
export const CELL_COUNT = BOARD.length;

export function cellPos(shell, cell) { return scale(BOARD[cell].dir, SHELL_R[shell]); }

// True when the segment p-q clears the moon.
export function lineOfSight(p, q) {
  const d = sub(q, p);
  const dd = dot(d, d) || 1e-9;
  let t = -dot(p, d) / dd;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const c = add(p, scale(d, t));
  return dot(c, c) > (MOON_R + 0.03) * (MOON_R + 0.03);
}

// Approach bearings the hunter can come from: six round the equator, two poles.
export const BEARINGS = [
  ...[0, 60, 120, 180, 240, 300].map(deg => {
    const r = deg * Math.PI / 180;
    return { id: 'e' + deg, name: compass(deg), dir: [Math.cos(r), 0, Math.sin(r)] };
  }),
  { id: 'n', name: 'the north pole', dir: [0, 1, 0] },
  { id: 's', name: 'the south pole', dir: [0, -1, 0] },
];
function compass(deg) {
  // Saturn sits off the +X axis, so the sides are named against it.
  return ['the Saturn side', 'the Saturn-leading side', 'the leading side', 'the outer side', 'the trailing side', 'the Saturn-trailing side'][deg / 60];
}

// Where a cell sits relative to an approach direction.
export function zoneOf(cell, approachDir) {
  const c = dot(BOARD[cell].dir, approachDir);
  if (c > 0.35) return 'front';
  if (c < -0.35) return 'under';
  return 'flank';
}
