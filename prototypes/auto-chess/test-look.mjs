// Checks for the look and sound pass that need no browser: node test-look.mjs
import assert from 'node:assert/strict';
import { Pace, startStep } from './src/pace.js';
import { behindMoon } from './src/look.js';
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
// A pretend phone: frame time depends on the pixel ratio in use.
const run = (cost, frames, start = 4) => { const steps = [1, 1.25, 1.5, 1.75, 2]; let pr = steps[start], floor = 0; const log = []; const p = new Pace(steps, start, i => { pr = steps[i]; log.push(pr); }); for (let i = 0; i < frames; i++) if (p.frame(cost(pr, i)) === 'floor') floor++; return { pr, log, floor }; };
ok('a fast phone stays sharp', () => assert.deepEqual(run(() => 16.7, 2000).log, []));
ok('a 120 Hz phone stays sharp', () => assert.deepEqual(run(() => 8.3, 2000).log, []));
ok('a slow phone settles and never bounces', () => { const r = run(pr => (pr > 1.5 ? 28 : 16.7), 6000); assert.equal(r.pr, 1.5); assert.equal(r.log.length, 2); });
ok('a stuck 30 fps phone is noticed from its first window', () => assert.ok(run(() => 33.3, 2000).floor > 0));
ok('one long hitch changes nothing', () => assert.deepEqual(run((pr, i) => (i % 200 === 0 ? 120 : 16.7), 3000).log, []));
ok('returning from the background changes nothing', () => assert.deepEqual(run((pr, i) => (i === 500 ? 9000 : 16.7), 1500).log, []));
ok('a phone starts one step above where it settled last time', () => { const s = [1, 1.25, 1.5, 1.75, 2]; assert.deepEqual([null, 1, 1.5, 2, 3, 'x'].map(v => startStep(s, v)), [4, 1, 3, 4, 4, 4]); });
ok('ships behind the moon are found', () => { const c = { x: 0, y: 0, z: 6 }; assert.equal(behindMoon(c, { x: 0, y: 0, z: -1.6 }), true); assert.equal(behindMoon(c, { x: 0, y: 0, z: 1.6 }), false); assert.equal(behindMoon(c, { x: 1.6, y: 0, z: 0 }), false); });
console.log(`\n${n} passed`);
