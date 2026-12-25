// Keeps the picture as sharp as the phone can sustain, and no sharper.
// Judges real frame times over short windows. It steps down fast when frames
// are late, steps back up slowly, and never retries a level that failed.
const WINDOW = 45, SETTLE = 20;

// Where to begin: one step above what this phone held last time, so a slow phone
// starts smooth and one that was only hot gets its sharpness back.
export function startStep(steps, last) {
  const i = typeof last === 'number' ? steps.findIndex(x => x >= last - 0.01) : -1;
  return i < 0 ? steps.length - 1 : Math.min(steps.length - 1, i + 1);
}

export class Pace {
  // steps: pixel ratios to choose from, sharpest last. set(i) applies one.
  constructor(steps, start, set) { this.steps = steps; this.i = start; this.set = set; this.ceil = steps.length - 1; this.best = 16.7; this.good = 0; this.clear(); }
  clear() { this.t = []; this.skip = SETTLE; }
  // Returns 'down' or 'up' when it changed something, 'floor' when nothing is left to give.
  frame(ms) {
    if (ms > 250) return this.clear(); // came back from the background
    if (this.skip > 0) { this.skip--; return; }
    this.t.push(ms);
    if (this.t.length < WINDOW) return;
    const p75 = this.t.sort((a, b) => a - b)[Math.floor(WINDOW * 0.75)];
    this.t = [];
    // Phones that refresh faster than 60 are still judged against 60.
    this.best = Math.max(16.7, Math.min(this.best, p75));
    if (p75 > this.best * 1.3) {
      this.good = 0;
      if (this.i === 0) return 'floor';
      this.ceil = Math.max(0, this.i - 1); this.i--; this.apply(); return 'down';
    }
    if (p75 < this.best * 1.15 && ++this.good >= 4 && this.i < this.ceil) { this.good = 0; this.i++; this.apply(); return 'up'; }
  }
  apply() { this.set(this.i); this.clear(); }
}
