// Times every scene of the show in a real browser and writes src/watch/times.json.
//   node tools/watch-times.mjs <built page's address> <folder holding playwright-core> <path to Chromium> [pages at once]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const [, , url, lib, exe, many = 3] = process.argv, { chromium } = createRequire(lib + '/')('playwright-core');
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const out = {}, bad = []; let next = 0, total = 1;
await Promise.all(Array.from({ length: +many }, async () => {
  while (next < total) {
    const i = next++, p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', e => bad.push(i + ' ' + e.message));
    await p.goto(url + '?watch=1&tv=1&seed=1&scene=' + i); await p.waitForFunction(() => window.OrbitWatch && (OrbitWatch.scenes), null, { timeout: 60000 });
    const r = await p.evaluate(async () => { orbit.app.manual = true; for (let n = 0; n < 60 && !OrbitWatch.ended && !OrbitWatch.failed; n++) await OrbitWatch.step(20); return { t: OrbitWatch.times, n: OrbitWatch.scenes, f: OrbitWatch.failed, c: OrbitWatch.clock }; });
    total = r.n; if (r.f) bad.push(i + ' ' + r.f); Object.assign(out, r.t); console.log(i + '/' + total, r.c.toFixed(1), r.f || ''); await p.close();
  }
}));
await b.close(); console.log(bad.length ? bad : 'no errors');
if (!bad.length) fs.writeFileSync(new URL('../src/watch/times.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
