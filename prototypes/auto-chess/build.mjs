// Builds one self-contained page: node build.mjs (after npm install).
import { build } from 'esbuild';
import fs from 'node:fs';
import { shrinkGlb } from './tools/shrink-glb.mjs';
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
// The campaign's pictures (tools/gen_iapetus.py, tools/gen_war_map.py).
const CAMPAIGN = { 'iapetus-color': 'env/iapetus-color.jpg', 'iapetus-normal': 'env/iapetus-normal.jpg', 'war-map': 'war/map.jpg', 'war-iapetus-stage': 'war/iapetus-stage.jpg',
  ...Object.fromEntries(['phoebe', 'iapetus', 'titan', 'hyperion', 'rhea', 'dione', 'tethys', 'mimas', 'enceladus'].map(k => ['war-' + k, `war/${k}.webp`])) };

// Paintings for the opening, the last wave and the two endings (art/ui/scenes).
const SCENES = ['room', 'gate', 'hush', 'lisbon'];

// The heavy art, in the order it should arrive. src/assets.js picks it up.
async function heavyArt() {
  const env = k => [k, fs.readFileSync(`${here}art/env/${ENV_TEX[k][0]}`)];
  const hulls = await Promise.all([...SHIP_KEYS.map(k => [k, `hulls/${k}`]), ['refits', 'refits/refits']].map(async ([k, f]) => [k, await shrinkGlb(fs.readFileSync(`${here}art/${f}.glb`))]));
  // Recorded lines come last of all. The game plays without them.
  const voices = fs.existsSync(`${here}art/voice/voices.bin`) ? [['voices', fs.readFileSync(`${here}art/voice/voices.bin`)]] : [];
  const scenes = SCENES.map(k => ['scene-' + k, fs.readFileSync(`${here}art/ui/scenes/${k}.jpg`)]);
  return [...scenes, ...Object.keys(ENV_TEX).map(env), ...hulls, ...Object.entries(CAMPAIGN).map(([k, f]) => [k, fs.readFileSync(`${here}art/${f}`)]), ...voices];
}

const artKeys = {
  name: 'art-keys',
  setup(b) {
    b.onResolve({ filter: /^virtual:art-keys$/ }, () => ({ path: 'virtual:art-keys', namespace: 'art-keys' }));
    b.onLoad({ filter: /.*/, namespace: 'art-keys' }, () => ({ loader: 'js', contents:
      `export const SCENE_KEYS = ${JSON.stringify(SCENES)};\nexport const HULL_KEYS = ${JSON.stringify(SHIP_KEYS)};\nexport const ENV_MIME = ${JSON.stringify(Object.fromEntries(Object.entries(ENV_TEX).map(([k, v]) => [k, v[1]])))};` }));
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
      return { contents: `export const UI_ASSETS = ${JSON.stringify({ thumbs, titleBg, scenes: {} })};`, loader: 'js' };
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
  plugins: [artKeys, inlineUiAssets],
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const fontsCss = buildFontCss();
const art = (await heavyArt()).map(([k, buf]) => `<script type="text/plain" id="art-${k}">${buf.toString('base64')}</script><script>window.orbitAsset&&orbitAsset('${k}')</script>`).join('\n');
const html = fs.readFileSync(here + 'index.src.html', 'utf8')
  .replace('/*FONTS*/', () => fontsCss)
  .replace('</style>', () => fs.readFileSync(here + 'src/look.css', 'utf8') + fs.readFileSync(here + 'src/replay/replay.css', 'utf8') + fs.readFileSync(here + 'src/fields/fields.css', 'utf8') + fs.readFileSync(here + 'src/rivals/rivals.css', 'utf8') + fs.readFileSync(here + 'src/voice/voice.css', 'utf8') + fs.readFileSync(here + 'src/campaign/campaign.css', 'utf8') + fs.readFileSync(here + 'src/orders.css', 'utf8') + fs.readFileSync(here + 'src/intro/intro.css', 'utf8') + fs.readFileSync(here + 'src/watch/watch.css', 'utf8') + '</style>')
  .replace('/*APP*/', () => js)
  .replace('<!--ART-->', () => art);
const dest = process.env.OUT || here + '../orbit-auto-chess.html'; // OUT: build somewhere else, to look at work in progress
fs.writeFileSync(dest, html);
console.log('Built ' + (process.env.OUT || 'prototypes/orbit-auto-chess.html') + ', ' + (Buffer.byteLength(html) / 1024).toFixed(0) + ' KiB');
