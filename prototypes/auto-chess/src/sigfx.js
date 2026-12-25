// What each ship's own attack looks like as it lands, and the marks it leaves.
// Built from the fight effects in fx.js. Never touches battle state.
import { INK } from './fx.js';
import { deskOf } from './ships.js';

// One faded paint per desk, so a bolt tells you whose ship fired it.
export const DESK_INK = {
  collections: INK.ochre, treasury: [0.93, 0.76, 0.36], records: INK.violet,
  counsel: INK.ice, claims: INK.teal, dispatch: [0.68, 0.76, 0.4],
};
export const DESK_CSS = Object.fromEntries(Object.entries(DESK_INK).map(([k, c]) => [k, 'rgb(' + c.map(x => Math.round(x * 235)).join(',') + ')']));
// How a ship's shot is drawn: its desk's paint, and one bolt at a time for a burst.
export function lookOf(u) {
  const desk = u.side === 0 && deskOf(u);
  return desk ? { tint: DESK_INK[desk], single: !!(u.sig && u.sig.kind === 'burst') } : {};
}

// One 'sig' event. a and b are live points: where it starts and where it lands.
export function showSignature(view, kind, desk, a, b) {
  const A = view.blastVec(a), B = view.blastVec(b), fx = view.blast, col = DESK_INK[desk] || INK.amber;
  const link = (c, w, life) => fx.beam(A, () => B, { life, col: c, w });
  // Wait for the shot itself to arrive.
  fx.later(0.32, () => {
    if (kind === 'chain') { link(col, 0.022, 0.28); fx.sparks(B, null, 6, 0.8, col); }
    else if (kind === 'burst') { fx.ring(B, col, 0.95, 0.42, 0.7); fx.sparks(B, null, 14, 1.4, INK.hot); }
    else if (kind === 'hold') { fx.ring(B, INK.ochre, 0.2, 0.5, 0.9); fx.ring(B, INK.ochre, 0.32, 0.7, 0.6); link(INK.ochre, 0.012, 0.5); }
    else if (kind === 'mark') { fx.ring(B, INK.violet, 0.42, 0.55, 0.9); fx.glow(B, INK.violet, 0.16, 0.5, 0.7); }
    else if (kind === 'jam') { fx.sparks(B, null, 10, 0.5, INK.ice, { life: 0.8 }); fx.ring(B, INK.ice, 0.22, 0.35, 0.6); }
    else if (kind === 'leak') drip(fx, B);
    else if (kind === 'mend') { fx.sparks(B, null, 7, 0.35, INK.teal, { life: 0.7 }); fx.ring(B, INK.teal, 0.26, 0.5, 0.6); }
    else if (kind === 'rally') { fx.ring(B, col, 0.24, 0.3, 0.6); link(col, 0.01, 0.25); }
    else if (kind === 'object') { fx.ring(A, INK.ice, 0.4, 0.45, 0.9); fx.sparks(A, null, 8, 0.9, INK.ice); }
  });
}
function drip(fx, p) { fx.smoke(p, 3, 0.09, 0.9, { col: DESK_INK.dispatch, speed: 0.22, alpha: 0.55 }); fx.sparks(p, null, 4, 0.4, DESK_INK.dispatch, { life: 0.7 }); }

// Once a second, ships still marked, held or leaking show it.
export function showStatuses(view, b, posOf) {
  if (b.tick % 10) return;
  for (const u of b.units) {
    if (!u.alive || u.side !== 1 || u.fixed || !b.seen[0].has(u.uid)) continue;
    const p = view.blastVec(posOf(u));
    if (u.markedUntil > b.tick) view.blast.ring(p, INK.violet, 0.3, 0.8, 0.55);
    if (u.leakUntil > b.tick) drip(view.blast, p);
    if (u.rootedUntil > b.tick) view.blast.ring(p, INK.ochre, 0.2, 0.9, 0.5);
  }
}
