// Makes the store screenshots: node stills.mjs [store,store] [shot,shot]
// Each is a real screen of the game under one line of words. They go to
// launch/store/screenshots/<store>/ as JPEGs, which both stores accept.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as C from './cuts.mjs';
import { still } from './film.mjs';
import { FACE } from './words.mjs';
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), sharp = createRequire(path.join(here, '../../prototypes/auto-chess/package.json'))('sharp');
const pick = (i, all) => (process.argv[i] && process.argv[i] !== 'all' ? process.argv[i].split(',') : all);
const stores = pick(2, Object.keys(C.STORES)), ids = pick(3, C.shots.map(s => s.id)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stills-'));
const jobs = stores.flatMap(s => C.shots.filter(c => ids.includes(c.id) && (!c.apple || s.startsWith('apple'))).map(c => [s, c]));
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--force-color-profile=srgb'] });
let bad = 0;
await Promise.all(Array.from({ length: +process.env.JOBS || 4 }, async () => {
  for (let j; (j = jobs.shift());) {
    const [store, c] = j, { W, H, k: k0 } = C.STORES[store], k = c.k?.[store] || k0, dir = path.join(here, '../store/screenshots', store), raw = path.join(tmp, `${store}-${c.id}.png`);
    try {
      const head = Math.round(H * 0.15), side = Math.round(W * 0.045), gw = Math.round((W - 2 * side) / k), gh = Math.round((H - head - side) / k);
      await still(c, { w: gw, h: gh, dpr: k }, raw);
      const p = await browser.newPage({ viewport: { width: W, height: H } });
      await p.setContent(`<style>${FACE()}*{box-sizing:border-box}body{margin:0;width:${W}px;height:${H}px;background:radial-gradient(120% 50% at 50% 0,#24302e,#111514 70%);overflow:hidden}
        header{height:${head}px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-family:OrbitDisplay;text-transform:uppercase}
        small{font-size:${W * 0.027}px;letter-spacing:.16em;color:#eeb366;margin-bottom:.55em}b{font-size:${Math.min(W * 0.074, H * 0.04)}px;line-height:1.05;letter-spacing:.03em;color:#f1e5ca;max-width:92%;text-wrap:balance}
        img{display:block;margin:0 auto;width:${W - 2 * side}px;height:${H - head - side}px;border:${Math.round(W / 440)}px solid #6e624a}</style>
        <header><small>${c.eyebrow}</small><b>${c.words}</b></header><img src="data:image/png;base64,${fs.readFileSync(raw).toString('base64')}">`);
      await p.evaluate(() => Promise.all([document.fonts.ready, document.images[0].decode()]));
      const png = await p.screenshot({ type: 'png' }); await p.close();
      fs.mkdirSync(dir, { recursive: true });
      await sharp(png).flatten().jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toFile(path.join(dir, c.id + '.jpg'));
      console.log(store, c.id);
    } catch (e) { bad++; console.error(store, c.id, e.message.split('\n')[0]); }
  }
}));
await browser.close(); fs.rmSync(tmp, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
