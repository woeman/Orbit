// What the hunter keeps on this phone between runs. Hunter.keepNotes decides
// what goes in it; the player can wipe it or switch it off in Settings.
const KEY = 'orbit-ac-hunter';
export function loadNotes() { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.habits && d.habits.roles ? d : null; } catch { return null; } }
export function saveNotes(d) { try { if (d) localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* full or private */ } }
export function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing to forget */ } }
