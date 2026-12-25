// Builds one self-contained page: node build.mjs (after npm install).
import { build } from 'esbuild';
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;

const HULLS = ['corvette', 'destroyer', 'cruiser', 'battleship', 'titan'];
const SIDES = ['armada', 'hunter'];
// Hunter ships with a hull of their own (see HUNTER_MODELS in src/data.js).
const SPECIALS = ['rasp', 'cantor', 'brood', 'hollow'].map(k => `${k}-hunter`);
const SHIP_KEYS = [...HULLS.flatMap(h => SIDES.map(s => `${h}-${s}`)), ...SPECIALS];
const ENV_TEX = {
  moonColor: ['moon-color.jpg', 'image/jpeg'],
  moonNormal: ['moon-normal.jpg', 'image/jpeg'],
  saturn: ['saturn.jpg', 'image/jpeg'],
  rings: ['rings.png', 'image/png'],
  sky: ['sky.jpg', 'image/jpeg'],
  plates: ['plates.jpg', 'image/jpeg'],
  entity: ['entity.jpg', 'image/jpeg'],
};

const inlineHulls = {
  name: 'inline-hulls',
  setup(b) {
    b.onResolve({ filter: /^virtual:hull-glbs$/ }, () => ({ path: 'virtual:hull-glbs', namespace: 'hull-glbs' }));
    b.onLoad({ filter: /.*/, namespace: 'hull-glbs' }, () => {
      const map = {};
      for (const key of SHIP_KEYS) map[key] = fs.readFileSync(`${here}art/hulls/${key}.glb`).toString('base64');
      const refits = fs.readFileSync(`${here}art/refits/refits.glb`).toString('base64');
      return { contents: `export const HULL_GLBS = ${JSON.stringify(map)}; export const REFIT_GLB = ${JSON.stringify(refits)};`, loader: 'js' };
    });
  },
};

const inlineEnvTextures = {
  name: 'inline-env-textures',
  setup(b) {
    b.onResolve({ filter: /^virtual:env-textures$/ }, () => ({ path: 'virtual:env-textures', namespace: 'env-textures' }));
    b.onLoad({ filter: /.*/, namespace: 'env-textures' }, () => {
      const map = {};
      for (const [key, [file, mime]] of Object.entries(ENV_TEX)) {
        const buf = fs.readFileSync(`${here}art/env/${file}`);
        map[key] = `data:${mime};base64,${buf.toString('base64')}`;
      }
      return { contents: `export const ENV_TEXTURES = ${JSON.stringify(map)};`, loader: 'js' };
    });
  },
};

const inlineUiAssets = {
  name: 'inline-ui-assets',
  setup(b) {
    b.onResolve({ filter: /^virtual:ui-assets$/ }, () => ({ path: 'virtual:ui-assets', namespace: 'ui-assets' }));
    b.onLoad({ filter: /.*/, namespace: 'ui-assets' }, () => {
      const thumbs = {};
      for (const key of SHIP_KEYS) thumbs[key] = `data:image/jpeg;base64,${fs.readFileSync(`${here}art/ui/thumbs/${key}.jpg`).toString('base64')}`;
      const titleBuf = fs.readFileSync(`${here}art/ui/title-painted.jpg`);
      const titleBg = `data:image/jpeg;base64,${titleBuf.toString('base64')}`;
      // The paintings for the opening, the last wave and the two endings.
      const scenes = Object.fromEntries(['room', 'gate', 'hush', 'eye'].map(k => [k, `data:image/jpeg;base64,${fs.readFileSync(`${here}art/ui/scenes/${k}.jpg`).toString('base64')}`]));
      return { contents: `export const UI_ASSETS = ${JSON.stringify({ thumbs, titleBg, scenes })};`, loader: 'js' };
    });
  },
};

function buildFontCss() {
  const fontRoot = `${here}../../chatgpt-review/batch-10/src/`;
  const defs = [
    ['OrbitDisplay', 700, 'BarlowCondensed_700Bold.woff'],
    ['OrbitMono', 400, 'DMMono_400Regular.woff'],
    ['OrbitSans', 400, 'DMSans_400Regular.woff'],
  ];
  return defs.map(([family, weight, file]) => {
    const b64 = fs.readFileSync(fontRoot + file).toString('base64');
    return `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;font-display:swap;src:url(data:font/woff;base64,${b64}) format('woff');}`;
  }).join('\n');
}

const out = await build({
  entryPoints: [here + 'src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  legalComments: 'none',
  plugins: [inlineHulls, inlineEnvTextures, inlineUiAssets],
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const fontsCss = buildFontCss();
const html = fs.readFileSync(here + 'index.src.html', 'utf8')
  .replace('/*FONTS*/', () => fontsCss)
  .replace('</style>', () => fs.readFileSync(here + 'src/look.css', 'utf8') + fs.readFileSync(here + 'src/replay/replay.css', 'utf8') + '</style>')
  .replace('/*APP*/', () => js);
const dest = here + '../orbit-auto-chess.html';
fs.writeFileSync(dest, html);
console.log('Built prototypes/orbit-auto-chess.html, ' + (Buffer.byteLength(html) / 1024).toFixed(0) + ' KiB');
