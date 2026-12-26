// First import of the page. In the show, everything the game would remember goes
// to a store of its own that is empty at the start and gone at the end, so a
// player's runs, scores and settings are neither read nor written.
const q = typeof location === 'object' ? new URLSearchParams(location.search) : new URLSearchParams();
export const WANTED = q.has('watch') && q.get('watch') !== '0';
export const query = q;
if (WANTED) {
  const m = new Map();
  const mem = { getItem: k => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: k => { m.delete(String(k)); }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } };
  try { Object.defineProperty(window, 'localStorage', { configurable: true, value: mem }); } catch { /* an old browser: store.js still guards every write */ }
}
