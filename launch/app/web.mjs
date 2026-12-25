// Puts the built game into the app: node web.mjs
// The app holds the whole game. It never loads anything from the internet.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const page = path.resolve(process.env.PAGE || path.join(here, '../../prototypes/orbit-auto-chess.html'));
let html = fs.readFileSync(page, 'utf8');
// Home-screen links are for the web version. The app has its own icon.
html = html.replace(/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '').replace(/<meta name="claude:search"[^>]*>\n?/g, '');
const far = [...html.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)].map(m => m[1]);
if (far.length) throw new Error('The page loads from the internet: ' + far.join(', '));
const shell = fs.readFileSync(path.join(here, 'shell.js'), 'utf8').replace('/*PRIVACY*/', () => JSON.stringify(fs.readFileSync(path.join(here, '../store/privacy-policy.html'), 'utf8').match(/<main>([\s\S]*)<\/main>/)[1]));
if (!html.includes('</head>')) throw new Error('No </head> to put the shell after');
html = html.replace('</head>', () => `<script>${shell.replace(/<\/script/gi, '<\\/script')}</script></head>`);
fs.rmSync(path.join(here, 'www'), { recursive: true, force: true });
fs.mkdirSync(path.join(here, 'www'));
fs.writeFileSync(path.join(here, 'www/index.html'), html);
console.log(`www/index.html, ${(html.length / 1048576).toFixed(1)} MB`);
