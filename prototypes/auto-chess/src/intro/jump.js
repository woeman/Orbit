// STUB. How a ship of yours leaves and arrives.
export class Jump {
  constructor(view, play) { this.view = view; this.play = play; }
  // e: the ship's entry in view.ships. n: { kind, t, life, delay, fold, rang }; t runs from -delay and reaches 0 when the ship arrives.
  pose(e, n, show) {
    if (n.t < 0) return { show: show && n.kind === 'jump' && n.t + n.delay < n.fold + 0.3, grow: 1, stretch: 1, gone: 0 };
    const k = Math.min(1, n.t / n.life), ease = 1 - Math.pow(1 - k, 3);
    if (!n.rang) { n.rang = true; this.view.blast.gate(e.pos.clone()); }
    return { show, grow: 0.15 + 0.85 * ease, stretch: 1 + (1 - ease) * 2.2, gone: 1 - k };
  }
  update() {}
  clear() {}
}
