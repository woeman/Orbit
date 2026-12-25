// Stills of the opening shots, from the real page. No clock runs: each still is
// stepped to exactly. Needs a built page (OUT=/tmp/x.html node build.mjs).
//   node tools/film.mjs <page.html> <out folder> <what> <t,t,t...> [width x height] [key=value...]
// what: full | short (the opening of a run), fight1 (round 1), fight (round 3),
// boss, place (one ship set down). t: seconds in. Also writes sheet.jpg.
// Keys: moon=iapetus  speed=2  ships=9 (how many to deploy)  hull=titan (for place)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [html, out, what, times, size = '390x844', ...kv] = process.argv.slice(2);
const K = Object.fromEntries(kv.map(x => x.split('='))), [width, height] = size.split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
const br = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await br.newPage({ viewport: { width, height } }), errs = new Set();
page.on('pageerror', e => errs.add(String(e.stack || e))); page.on('console', m => m.type() === 'error' && !/ERR_FILE/.test(m.text()) && errs.add(m.text()));
await page.addInitScript(() => { localStorage.setItem('orbit-ac-settings', JSON.stringify({ quality: 'high', intros: true })); });
await page.goto('file://' + html); await page.waitForFunction(() => window.orbit && orbit.view.loaded, null, { timeout: 120000 });
await page.evaluate(async ({ what, K }) => {
  const o = orbit; o.app.manual = true;
  await new Promise(r => setTimeout(r, 300));
  if (what === 'full' || what === 'short') {
    if (K.moon) { await o.setMoon(o.view, K.moon); const s = o.G.newRun(7, 'calm', null); s.moon = K.moon; o.app.s = s; }
    else o.startRun('play', 7, 'calm');
    document.getElementById('modal').classList.remove('open');
    o.Intro.playOpening(o.app.s, what === 'full', () => {}); return;
  }
  o.startRun('play', 7, 'calm'); document.getElementById('modal').classList.remove('open'); o.guide.skip();
  const s = o.app.s;
  if (what === 'boss') s.round = 8; else if (what === 'fight') s.round = 3;
  if (what !== 'fight1') { s.flux = 90; o.G.buildWave && o.G.buildWave(s); }
  if (K.ships) s.flux = 200;
  o.Bot.smartPrep(s); o.app.tab = 'fleet'; o.refresh(); o.insets(); o.stepTo(2500, 50);
  if (what === 'place') { const f = s.fleet.find(x => x.placed && (!K.hull || x.hull === K.hull)) || s.fleet.find(x => x.placed); if (K.hull) f.hull = K.hull; o.stepTo(200, 50); const d = o.view.posOf('a:' + f.uid); o.view.lookAtDir([d.x, d.y, d.z], 0.2, 0.1); o.view.cam.tDist = 5; o.stepTo(900, 50); o.view.enter('a:' + f.uid, 'gate'); return; }
  if (K.speed) o.app.speed = +K.speed;
  o.launch(); o.insets();
}, { what, K });
await page.screenshot({ type: 'jpeg' }); // the first picture of a new page can come out blank
let at = 0; const files = [];
for (const t of times.split(',').map(Number)) {
  await page.evaluate(ms => orbit.stepTo(ms, 1000 / 30), Math.max(1, (t - at) * 1000)); at = t;
  await page.waitForTimeout(80);
  const f = `${out}/${what}-${t.toFixed(2).padStart(5, '0')}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 85 }); files.push(f);
}
console.log('stills:', files.length, 'errors:', [...errs]); await br.close();
const cols = Math.min(files.length, width > height ? 3 : 6), w = width > height ? 640 : 300;
fs.writeFileSync(out + '/list.txt', files.map(f => `file '${fs.realpathSync(f)}'\nduration 1`).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', out + '/list.txt', '-vf', `scale=${w}:-2,tile=${cols}x${Math.ceil(files.length / cols)}:padding=4`, '-frames:v', '1', '-update', '1', out + '/sheet.jpg']);
