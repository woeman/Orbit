// Google Play's wide banner, 1024x500 with no transparency: node feature.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FACE } from '../capture/words.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), art = path.join(here, '../../prototypes/auto-chess/art/ui/title-painted.jpg');
const url = `url(data:image/jpeg;base64,${fs.readFileSync(art).toString('base64')})`;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 1024, height: 500 } });
await p.setContent(`<style>${FACE()}*{margin:0}body{width:1024px;height:500px;overflow:hidden;background:#0d0f12;position:relative}
i{position:absolute;background:${url} no-repeat}
.sky{left:-150px;top:0;width:880px;height:500px;background-size:880px auto;background-position:0 -20px;-webkit-mask:linear-gradient(90deg,#000 62%,transparent 98%)}
.moon{right:0;top:0;width:640px;height:500px;background-size:640px auto;background-position:0 -540px;-webkit-mask:linear-gradient(90deg,transparent 6%,#000 40%),linear-gradient(#000,#000);-webkit-mask-composite:source-in}
b{position:absolute;right:62px;top:326px;width:420px;text-align:center;font:700 128px/1 OrbitDisplay;letter-spacing:.1em;text-indent:.1em;color:#f3e6c8;text-shadow:0 4px 30px #000}
</style><i class="moon"></i><i class="sky"></i><b>ORBIT</b>`);
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: path.join(here, 'google-feature-1024x500.jpg'), type: 'jpeg', quality: 94 });
await b.close();
