// Checks what the app adds to the game, with a pretend phone: node web.mjs && node test-shell.mjs
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const page = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), 'www/index.html')).href;
const phone = saved => {
  const log = window.__log = JSON.parse(sessionStorage.getItem('log') || '[]'), say = (k, v) => { log.push([k, v]); sessionStorage.setItem('log', JSON.stringify(log)); return Promise.resolve({}); };
  window.Capacitor = { isNativePlatform: () => true, Plugins: {
    Preferences: { get: () => Promise.resolve({ value: saved }), set: o => say('save', o.value) },
    Haptics: { impact: o => say('buzz', o.style) }, StatusBar: { hide: () => say('bar', 'hidden') },
    App: { addListener: (n, f) => { window.__back = f; }, minimizeApp: () => say('leave', 1) } } };
};
let bad = 0; const check = (name, ok) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name); };
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async saved => { const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); p.errors = []; p.asked = [];
  p.on('pageerror', e => p.errors.push(e.message)); p.on('request', r => { if (/^https?:/.test(r.url())) p.asked.push(r.url()); });
  if (saved !== undefined) await p.addInitScript(phone, saved);
  await p.goto(page); await p.waitForSelector('#modal.open.title-mode', { timeout: 60000 }); return p; };
const has = (p, k, v) => p.evaluate(([k, v]) => window.__log.some(x => x[0] === k && (v === undefined || String(x[1]).includes(v))), [k, v]);
const tap = (p, s) => p.evaluate(s => document.querySelector(s).click(), s);
const settings = p => p.evaluate(() => [...document.querySelectorAll('#modalBox button')].find(x => /^\s*settings/i.test(x.textContent)).click());

await Promise.all([(async () => {
  const p = await open(null);
  check('the status bar is hidden', await has(p, 'bar'));
  await settings(p); await p.waitForSelector('#sPrivacy');
  await tap(p, '#sPrivacy'); check('Settings opens the privacy policy', /does not collect/.test(await p.textContent('#orbit-privacy')));
  await p.evaluate(() => __back()); check('back closes the policy', !await p.$('#orbit-privacy'));
  await p.evaluate(() => __back()); await p.waitForSelector('#modal.title-mode'); check('back leaves Settings for the title', true);
  await tap(p, '#tRivals'); await tap(p, '#rvGo'); await p.waitForSelector('.rv-list'); await p.evaluate(() => __back()); await p.waitForSelector('#modal.title-mode'); check('back leaves the rivals for the title', true);
  await tap(p, '#tWar'); await tap(p, '#wGo'); await p.waitForSelector('#war.open .moon'); await p.evaluate(() => __back()); await p.waitForSelector('#modal.open.title-mode'); check('back leaves the war map for the title', !await p.$('#war.open'));
  await p.evaluate(() => __back()); check('back on the title leaves the app', await has(p, 'leave'));
  await p.evaluate(() => navigator.vibrate(120)); await p.waitForTimeout(80); check('a long buzz is a heavy tap', await has(p, 'buzz', 'HEAVY'));
  await p.evaluate(() => { localStorage.setItem('orbit-ac-records', '{"test":1}'); document.dispatchEvent(new Event('visibilitychange')); });
  check('leaving the app copies the saves', await has(p, 'save', 'orbit-ac-records'));
  check('no page errors, nothing asked of the internet', !p.errors.length && !p.asked.length); if (p.errors.length || p.asked.length) console.log(p.errors, p.asked);
})(), (async () => {
  const p = await open(JSON.stringify({ 'orbit-ac-hunter-test': 'kept' }));
  await p.waitForFunction(() => localStorage.getItem('orbit-ac-hunter-test') === 'kept', null, { timeout: 30000 }); check('lost saves are put back', true);
})(), (async () => {
  const p = await open(); await settings(p); await p.waitForSelector('#sBack');
  check('in a browser the shell stays out of the way', !(await p.evaluate(() => window.orbitShell.native)) && !p.errors.length);
})()]);
await b.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
