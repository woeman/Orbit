// What the phone remembers between visits: settings, the run in progress and
// the records. Every read and write is guarded, because private windows and
// full phones throw.
const KEY = { set: 'orbit-ac-settings', run: 'orbit-ac-run', daily: 'orbit-ac-daily', camp: 'orbit-ac-camp', war: 'orbit-ac-war', sharp: 'orbit-ac-sharp', rec: 'orbit-ac-records', tut: 'orbit-ac-taught' };
const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const drop = k => { try { localStorage.removeItem(k); } catch { /* nothing to forget */ } };

const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const DEFAULTS = { sfx: 0.8, music: 0.55, voice: 0.9, subtitles: true, buzz: true, director: true, shake: !calm, quality: 'auto', level: 'calm', numbers: true, intros: !calm };
export const settings = { ...DEFAULTS, ...read(KEY.set, {}) };
export const saveSettings = () => write(KEY.set, settings);

// The sharpness this phone settled on last time (a pixel ratio), so it need not search again.
export const sharpness = { get: () => read(KEY.sharp, null), set: v => write(KEY.sharp, v) };

// Bump when a saved run from an older build could no longer be played on.
export const SAVE_VERSION = 2;
// The daily challenge keeps its own place, so it never replaces a normal run.
// A campaign moon has a place of its own too.
export const slotOf = s => (s.camp ? 'camp' : s.x && s.x.daily ? 'daily' : 'run');
export function saveRun(s) { return write(KEY[slotOf(s)], { v: SAVE_VERSION, at: Date.now(), s }); }
export function loadRun(slot = 'run') {
  const r = read(KEY[slot], null);
  return r && r.v === SAVE_VERSION && r.s && r.s.phase !== 'over' && Array.isArray(r.s.fleet) && r.s.wave ? r.s : null;
}
export const clearRun = (slot = 'run') => drop(KEY[slot]);

// The war for Saturn: everything that outlives a single moon.
export const readWar = () => read(KEY.war, null);
export const writeWar = w => (w ? write(KEY.war, w) : drop(KEY.war));

export const records = () => ({ runs: 0, survived: 0, clean: 0, bestRound: 0, lowExposure: null, streak: 0, ...read(KEY.rec, {}) });
export function recordRun({ won, clean, round, exposure }) {
  const r = records();
  r.runs++; r.bestRound = Math.max(r.bestRound, round);
  if (won) { r.survived++; r.streak++; if (r.lowExposure == null || exposure < r.lowExposure) r.lowExposure = exposure; } else r.streak = 0;
  if (clean) r.clean++;
  write(KEY.rec, r);
  return r;
}

const taught = new Set(read(KEY.tut, []));
export const isTaught = id => taught.has(id);
export const teach = id => { taught.add(id); write(KEY.tut, [...taught]); };
export const unteach = () => { taught.clear(); drop(KEY.tut); };
