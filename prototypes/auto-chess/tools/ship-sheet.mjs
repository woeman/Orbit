// Draws every hunter ship with the game's own renderer code and light.
//   node tools/ship-sheet.mjs sheet out.jpg     side, above, three-quarter and 60 px silhouettes
//   node tools/ship-sheet.mjs refits out.jpg    every refit part on the armada Cruiser
//   node tools/ship-sheet.mjs thumbs            rewrites art/ui/thumbs/*-hunter.jpg (320 x 180)
import { build } from 'esbuild';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const here = new URL('..', import.meta.url).pathname;
const [mode = 'sheet', dest = '/tmp/sheet.jpg'] = process.argv.slice(2);
const NAMES = ['corvette', 'destroyer', 'cruiser', 'battleship', 'titan', 'rasp', 'cantor', 'brood', 'hollow'];
const keys = [...NAMES.map(n => n + '-hunter'), 'cruiser-armada', 'corvette-armada', 'titan-armada'];
const glb = Object.fromEntries(keys.map(k => [k, fs.readFileSync(`${here}art/hulls/${k}.glb`).toString('base64')]));
const refits = fs.existsSync(here + 'art/refits/refits.glb') ? fs.readFileSync(here + 'art/refits/refits.glb').toString('base64') : '';
const entry = `
import * as THREE from 'three';
import { buildShip, preloadHulls, buildSpaceEnvMap } from './src/render.js';
import { HUNTER_PATTERNS } from './src/data.js';
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.04;
const sc = new THREE.Scene(); sc.environment = buildSpaceEnvMap(r);
sc.add(new THREE.HemisphereLight(0x7ca4b8, 0x162530, 0.22));
const sun = new THREE.DirectionalLight(0xfff0d8, 3.1); sun.position.set(6, 9, 5); sc.add(sun);
window.ready = preloadHulls();
window.shot = (hull, pattern, side, view, w, h, fits, zoom, bg) => {
  r.setSize(w, h, false); r.setClearColor(bg ? 0x0b0910 : 0, bg ? 1 : 0);
  const o = buildShip({ hull, pattern, refits: fits || [] }, side); o.scale.setScalar(1 / o.userData.span); sc.add(o);
  const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3());
  const d = { side: [1, 0.02, 0], top: [0.001, 1, 0], q: [0.75, 0.55, 0.62], thumb: [0.9, 0.42, 0.42] }[view];
  const cam = new THREE.OrthographicCamera(); cam.position.copy(c).addScaledVector(new THREE.Vector3(...d).normalize(), 5);
  if (view === 'top') cam.up.set(1, 0, 0); cam.lookAt(c); cam.updateMatrixWorld();
  let half = zoom ? 0.62 / zoom : 0;
  if (!half) { const inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); let mx = 0, my = 0; o.traverse(q => { if (!q.isMesh) return; const p = q.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(q.matrixWorld).applyMatrix4(inv); mx = Math.max(mx, Math.abs(v.x)); my = Math.max(my, Math.abs(v.y)); } }); half = Math.max(mx, my * w / h) * 1.06; }
  cam.left = -half; cam.right = half; cam.top = half * h / w; cam.bottom = -cam.top; cam.near = 0.1; cam.far = 20; cam.updateProjectionMatrix();
  r.render(sc, cam); sc.remove(o); return r.domElement.toDataURL('image/png');
};
window.HP = HUNTER_PATTERNS;`;
const virt = { name: 'v', setup(b) {
  b.onResolve({ filter: /^virtual:/ }, a => ({ path: a.path, namespace: 'v' }));
  b.onLoad({ filter: /.*/, namespace: 'v' }, a => ({ contents: `export const HULL_KEYS=${JSON.stringify(keys)},ENV_MIME={},UI_ASSETS={};`, loader: 'js' }));
} };
const js = (await build({ stdin: { contents: entry, resolveDir: here }, bundle: true, write: false, format: 'iife', plugins: [virt] })).outputFiles[0].text;
const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await br.newPage({ viewport: { width: 1500, height: 1000 } });
page.on('pageerror', e => console.error(e.message));
await page.setContent('<body style="margin:0;background:#0b0910;color:#b9b2a4;font:14px sans-serif"></body>');
await page.addScriptTag({ content: js });
// Hand the models over the way the built page does.
await page.evaluate(art => { for (const [k, b64] of Object.entries(art)) { const el = document.createElement('script'); el.type = 'text/plain'; el.id = 'art-' + k; el.textContent = b64; document.body.append(el); window.orbitAsset(k); } }, { ...glb, refits });
await page.evaluate(() => window.ready);
const CLASS = { rasp: 'destroyer', cantor: 'cruiser', brood: 'cruiser', hollow: 'battleship' };
if (mode === 'thumbs') {
  for (const n of NAMES) {
    const url = await page.evaluate(async ([h, n]) => {
      const src = window.shot(h, n, 1, 'thumb', 640, 360);
      const im = new Image(); im.src = src; await im.decode();
      const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d');
      const bg = g.createRadialGradient(170, 80, 10, 160, 90, 190); bg.addColorStop(0, '#34242f'); bg.addColorStop(1, '#0c0a10'); g.fillStyle = bg; g.fillRect(0, 0, 320, 180);
      g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 320, 180); return c.toDataURL('image/jpeg', 0.86);
    }, [CLASS[n] || n, n]);
    fs.writeFileSync(`${here}art/ui/thumbs/${n}-hunter.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  }
} else {
  await page.evaluate(([mode, NAMES, CLASS]) => {
    const add = (src, css) => { const i = new Image(); i.src = src; i.style.cssText = css; return i; };
    const box = document.createElement('div');
    if (mode === 'sheet') {
      box.style.cssText = 'display:grid;grid-template-columns:repeat(3,500px)';
      for (const n of NAMES) {
        const h = CLASS[n] || n, d = document.createElement('div'); d.style.cssText = 'position:relative;height:430px;border:1px solid #241d28;box-sizing:border-box';
        d.append(add(window.shot(h, n, 1, 'q', 960, 520), 'width:480px;display:block'));
        d.append(add(window.shot(h, n, 1, 'side', 440, 300), 'width:200px;position:absolute;left:4px;bottom:10px'));
        d.append(add(window.shot(h, n, 1, 'top', 440, 300), 'width:200px;position:absolute;left:206px;bottom:10px'));
        ['side', 'top'].forEach((v, i) => { const w = document.createElement('div'); w.style.cssText = 'position:absolute;right:8px;background:#b9b2a4;width:72px;height:52px;display:grid;place-items:center;bottom:' + (14 + i * 58) + 'px'; w.append(add(window.shot(h, n, 1, v, 60, 44), 'filter:brightness(0)')); d.append(w); });
        const t = document.createElement('div'); t.textContent = n; t.style.cssText = 'position:absolute;left:10px;top:8px;font-size:18px'; d.append(t);
        box.append(d);
      }
    } else {
      box.style.cssText = 'display:grid;grid-template-columns:repeat(4,375px)';
      for (const f of ['coil', 'spine', 'flak', 'grapnel', 'veil', 'baffle', 'mast', 'relay', 'plate', 'aegis', 'mend', 'drive']) {
        const d = document.createElement('div'); d.style.cssText = 'position:relative;height:320px;border:1px solid #241d28;box-sizing:border-box';
        d.append(add(window.shot('cruiser', null, 0, 'q', 720, 480, [f], 0.92), 'width:370px;display:block'));
        const w = document.createElement('div'); w.style.cssText = 'position:absolute;right:6px;bottom:6px;background:#b9b2a4;padding:4px'; w.append(add(window.shot('cruiser', null, 0, 'q', 72, 48, [f], 0.92), 'filter:brightness(0)')); d.append(w);
        const t = document.createElement('div'); t.textContent = f; t.style.cssText = 'position:absolute;left:10px;top:8px;font-size:18px'; d.append(t); box.append(d);
      }
    }
    document.body.append(box);
  }, [mode, NAMES, CLASS]);
  await page.waitForTimeout(300);
  await page.screenshot({ path: dest, type: 'jpeg', quality: 90, fullPage: true });
}
await br.close();
