// The heavy art comes after the game in the page, one piece per tag, so the
// title is up while the rest is still downloading. build.mjs writes the tags.
const waiting = new Map(), arrived = new Map();
let ended = false;

// Resolves with the piece as base64 text, or null if the page ended without it.
export function asset(key) {
  if (arrived.has(key)) { const v = arrived.get(key); arrived.delete(key); return Promise.resolve(v); }
  if (ended) return Promise.resolve(null);
  return new Promise(done => waiting.set(key, done));
}

if (typeof window !== 'undefined') {
  window.orbitAsset = key => {
    const el = document.getElementById('art-' + key);
    if (!el) return;
    const text = el.textContent; el.remove(); // free the page's copy
    if (waiting.has(key)) { waiting.get(key)(text); waiting.delete(key); } else arrived.set(key, text);
  };
  window.addEventListener('load', () => { ended = true; for (const done of waiting.values()) done(null); waiting.clear(); });
}
