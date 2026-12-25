// What the phone remembers for the replay extras: daily results, charters
// earned, the charter in use and rare bosses destroyed. Guarded like store.js.
const KEY = 'orbit-ac-replay', EMPTY = { days: {}, charters: [], charter: 'standard', bosses: {}, told: [] };
const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' ? { ...EMPTY, ...v } : structuredClone(EMPTY); } catch { return structuredClone(EMPTY); } };
export const log = load();
export const saveLog = () => { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* private window: keep it for this visit */ } };
