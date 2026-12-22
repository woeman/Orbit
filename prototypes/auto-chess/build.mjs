// Builds one self-contained page: node build.mjs (after npm install).
import { build } from 'esbuild';
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;

const HULLS = ['corvette', 'destroyer', 'cruiser', 'battleship', 'titan'];
const SIDES = ['armada', 'hunter'];

const inlineHulls = {
  name: 'inline-hulls',
  setup(b) {
    b.onResolve({ filter: /^virtual:hull-glbs$/ }, () => ({ path: 'virtual:hull-glbs', namespace: 'hull-glbs' }));
    b.onLoad({ filter: /.*/, namespace: 'hull-glbs' }, () => {
      const map = {};
      for (const h of HULLS) {
        for (const s of SIDES) {
          const key = `${h}-${s}`;
          const buf = fs.readFileSync(`${here}art/hulls/${key}.glb`);
          map[key] = buf.toString('base64');
        }
      }
      return { contents: `export const HULL_GLBS = ${JSON.stringify(map)};`, loader: 'js' };
    });
  },
};

const out = await build({
  entryPoints: [here + 'src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  legalComments: 'none',
  plugins: [inlineHulls],
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync(here + 'index.src.html', 'utf8').replace('/*APP*/', () => js);
const dest = here + '../orbit-auto-chess.html';
fs.writeFileSync(dest, html);
console.log('Built prototypes/orbit-auto-chess.html, ' + (Buffer.byteLength(html) / 1024).toFixed(0) + ' KiB');
