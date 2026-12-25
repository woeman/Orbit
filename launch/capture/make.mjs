// Films the real game and cuts the trailers.
//   node make.mjs trailer         the wide trailer, 1920 x 1080
//   node make.mjs preview         Apple's app preview, 886 x 1920
//   add --draft for a quick rough version, --only a,b to film just those cuts again
// Needs the page built first (npm install && node build.mjs in prototypes/auto-chess), Chrome and ffmpeg.
// Nothing here is committed: the films go to launch/out/.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as C from './cuts.mjs';
import { shoot, FPS } from './film.mjs';
import { score } from './score.mjs';
import { GAME } from './stage.mjs';
import { sheet } from './words.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), what = process.argv[2], draft = process.argv.includes('--draft');
const only = (process.argv[process.argv.indexOf('--only') + 1] || '').split(','), one = process.argv.includes('--only');
const out = path.resolve(process.env.OUT || path.join(here, '../out')), dir = path.join(out, draft ? 'draft' : 'cuts');
fs.mkdirSync(dir, { recursive: true });
const wide = what === 'trailer', list = wide ? C.trailer : what === 'preview' ? C.preview : null;
if (!list) { console.log('node make.mjs trailer | preview [--draft] [--only cut,cut]'); process.exit(1); }
const size = wide ? C.WIDE : C.TALL, [W, H] = wide ? [1920, 1080] : [886, 1920];

// A cut is filmed again only if its script, the camera code or the game changed.
const build = crypto.createHash('md5').update(fs.readFileSync(GAME)).update(fs.readFileSync(path.join(here, 'film.mjs'))).update(fs.readFileSync(path.join(here, 'stage.mjs'))).digest('hex');
const jobs = [...(wide ? C.phones.map(c => [c, C.PHONE]) : []), ...list.filter(c => !c.phones).map(c => [c, size])].filter(([c, s]) => {
  const { score: _, ...look } = c, key = crypto.createHash('md5').update(build + JSON.stringify([look, s])).digest('hex'), mark = path.join(dir, c.id + '.key');
  c.key = [mark, key];
  return one ? only.includes(c.id) : !fs.existsSync(path.join(dir, c.id + '.mp4')) || !fs.existsSync(mark) || fs.readFileSync(mark, 'utf8') !== key;
}).sort((a, b) => b[0].len - a[0].len);
console.log(`${jobs.length} cuts to film`);
let bad = 0;
await Promise.all(Array.from({ length: +process.env.JOBS || 4 }, async () => {
  for (let j; (j = jobs.shift());) {
    const [{ key, ...c }, s] = j, t = Date.now();
    try { const r = await shoot(c, s, dir, { draft }); fs.writeFileSync(...key); console.log(`${c.id} (seed ${r.seed}) ${Math.round((Date.now() - t) / 1000)} s`); } catch (e) { bad++; console.error(e.message); }
  }
}));
if (bad) process.exit(1);

const ff = a => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
// The three phones side by side, each arriving in turn.
for (const c of list.filter(c => c.phones)) {
  const words = await sheet(c.phones.map(p => p[2]), dir), pw = 432, ph = 934, x = i => 960 - pw / 2 + (i - 1) * (pw + 110), y = 34;
  const f = [`color=0x0b0f10:s=1920x1080:r=${FPS}:d=${c.len}[b0]`];
  c.phones.forEach(([, t], i) => {
    f.push(`[${i}:v]scale=${pw}:${ph}:flags=lanczos,setsar=1,drawbox=0:0:iw:ih:0x3a4442:2,format=yuva420p,fade=in:st=0:d=0.3:alpha=1,setpts=PTS+${t}/TB[p${i}]`,
      `[${i + 3}:v]format=rgba,fade=in:st=${t + 0.15}:d=0.3:alpha=1[w${i}]`,
      `[b${i}][p${i}]overlay=${x(i)}:y='${y}+40*pow(1-min(1\\,max(0\\,(t-${t})/0.45))\\,3)':eof_action=repeat:enable='gte(t,${t})'[c${i}]`, `[c${i}][w${i}]overlay=${x(i) + pw / 2}-w/2:${y + ph + 26}[b${i + 1}]`);
  });
  ff([...c.phones.flatMap(p => ['-i', path.join(dir, p[0] + '.mp4')]), ...words.flatMap(w => ['-loop', '1', '-framerate', String(FPS), '-t', String(c.len), '-i', w]), '-filter_complex', f.join(';'), '-map', '[b3]', '-t', String(c.len), '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', path.join(dir, c.id + '.mp4')]);
}
const wav = path.join(dir, what + '.wav'), len = await score(list, dir, wav), name = path.join(out, (wide ? 'orbit-trailer-1080p' : 'orbit-app-preview-886x1920') + (draft ? '-draft' : '') + '.mp4');
// One steady gain to -15 LUFS with a limiter on top, so the quiet parts stay quiet.
const heardAt = +execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "$0" -af ebur128 -f null - 2>&1 | grep -E '^ +I:' | tail -1`, wav]).toString().match(/-?[\d.]+/)[0], gain = (-15 - heardAt).toFixed(1);
console.log(`the mix is at ${heardAt} LUFS, gain ${gain} dB`);
const f = list.map((_, i) => `[${i}:v]scale=${W}:${H},setsar=1,fps=${FPS}[v${i}]`).join(';') + ';' + list.map((_, i) => `[v${i}]`).join('') + `concat=n=${list.length}:v=1[v];[${list.length}:a]volume=${gain}dB,alimiter=limit=0.84:level=0:attack=3:release=80,afade=out:st=${len - 1}:d=1[a]`;
ff([...list.flatMap(c => ['-i', path.join(dir, c.id + '.mp4')]), '-i', wav, '-filter_complex', f, '-map', '[v]', '-map', '[a]', '-t', String(len), '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-level', '4.0', '-pix_fmt', 'yuv420p',
  ...(wide ? ['-crf', '17', '-maxrate', '20M', '-bufsize', '25M'] : ['-b:v', '11M', '-maxrate', '12M', '-bufsize', '12M']), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ac', '2', '-movflags', '+faststart', name]);
console.log(`${name}  ${len.toFixed(1)} s`);
