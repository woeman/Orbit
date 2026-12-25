// Small captions as transparent pictures, in the game's own lettering.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const font = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../chatgpt-review/batch-10/src/BarlowCondensed_700Bold.woff');
export const FACE = () => `@font-face{font-family:OrbitDisplay;src:url(data:font/woff;base64,${fs.readFileSync(font).toString('base64')})}`;
export async function sheet(lines, dir) {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 700, height: 200 } });
  await p.setContent(`<style>${FACE()}body{margin:0;background:transparent}b{display:table;padding:4px 10px;font:700 40px/1.2 OrbitDisplay;letter-spacing:.045em;text-transform:uppercase;color:#f3e6c8;white-space:nowrap}</style>${lines.map(l => `<b>${l}</b>`).join('')}`);
  await p.evaluate(() => document.fonts.ready);
  const files = []; for (const [i, el] of (await p.$$('b')).entries()) { files.push(path.join(dir, `words-${i}.png`)); await el.screenshot({ path: files[i], omitBackground: true }); }
  await b.close(); return files;
}
