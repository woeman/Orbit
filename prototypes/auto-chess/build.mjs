// Builds one self-contained page: node build.mjs (after npm install).
import { build } from 'esbuild';
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const out = await build({ entryPoints: [here + 'src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync(here + 'index.src.html', 'utf8').replace('/*APP*/', () => js);
const dest = here + '../orbit-auto-chess.html';
fs.writeFileSync(dest, html);
console.log('Built prototypes/orbit-auto-chess.html, ' + (Buffer.byteLength(html) / 1024).toFixed(0) + ' KiB');
