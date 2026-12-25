// Films one cut: finds the moment it is about, then shoots the seconds around it.
// A cut names a moment in a fight, not a time, so it still works after the
// balance or the ships change. If a run no longer reaches that moment, the next
// seed in the list is tried.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { openStage } from './stage.mjs';
import { hunterLine } from './voice.mjs';
export const FPS = 30;
const DT = 1000 / FPS, LAUNCHED = 9; // frames between the planning screen opening and the launch

// Besides 'start' (the planning screen) and 'launch': moments a cut can hang on, read from what the game played and showed.
const MOMENTS = {
  act2: h => h.some(e => e[1] === 'cue' && e[2].act === 2),
  titanDown: h => h.some(e => e[1] === 'play' && e[2] === 'boomTitan'),
  bigKill: h => h.some(e => e[1] === 'play' && e[2] === 'boomBig'),
  win: h => h.some(e => e[1] === 'play' && e[2] === 'win'),
};

const CSS = `
#cut-words{position:fixed;inset:0;z-index:99999;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;text-align:center;color:#f3e6c8;opacity:0}
#cut-words.low{justify-content:flex-end;padding-bottom:7.5vh;background:linear-gradient(to top,rgba(6,8,9,.82),rgba(6,8,9,.45) 17vh,transparent 32vh)}
#cut-words.mid{justify-content:center;background:rgba(6,8,9,.42)}
#cut-words.top{justify-content:flex-start;padding-top:64px;background:linear-gradient(to bottom,rgba(6,8,9,.88),rgba(6,8,9,.6) 130px,transparent 230px)}
#cut-words b{font:700 var(--fs)/1.08 OrbitDisplay,sans-serif;letter-spacing:.045em;text-transform:uppercase;max-width:88vw;text-wrap:balance}
#cut-words small{font:400 calc(var(--fs)*.34)/1.4 OrbitMono,monospace;letter-spacing:.12em;color:#e6a64c;text-transform:uppercase;margin-bottom:.5em}
#cut-say{position:fixed;left:0;right:0;bottom:6.5vh;z-index:99999;text-align:center;color:#f0a08c;opacity:0;pointer-events:none;font:400 calc(var(--fs)*.52)/1.35 OrbitMono,monospace;text-shadow:0 0 8px #000,0 0 18px #000,0 1px 2px #000;text-wrap:balance;padding:0 6vw}
#cut-say.top{top:64px;bottom:auto}
#cut-black{position:fixed;inset:0;z-index:99998;background:#000;opacity:0;pointer-events:none}
body.nohud .hud,body.nohud #feed,body.nohud #powerTags,body.nohud #toast,body.nohud #coach,body.nohud #strip,body.nohud #dmg,body.nohud .dmg,body.nohud #radio,body.nohud #fieldBar,body.nohud #fieldTags{visibility:hidden!important}
body.nobanner #banner{visibility:hidden!important}`;

const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// size: { w, h, dpr }. out: folder for <id>.mp4, <id>.json (sounds) and <id>.jpg (a middle frame).
export async function shoot(cut, size, out, { draft = false } = {}) {
  const S = { w: size.w, h: size.h, dpr: draft ? 0.5 : size.dpr };
  const fs0 = size.words || Math.round(Math.min(S.w, S.h) * 0.085);
  let lastErr = null;
  for (const seed of cut.seeds || [1]) {
    let st = null;
    try {
      const at = cut.at || 'start';
      let hit = 0;
      if (at === 'launch') hit = LAUNCHED;
      else if (at !== 'start') { // look for the moment first, small and undrawn
        st = await openStage({ ...S, dpr: 0.25 });
        hit = await find(st, cut, seed, at); await st.close();
      }
      st = await openStage({ ...S, css: CSS + `:root{--fs:${fs0}px}` });
      const got = await film(st, cut, seed, out, hit); await st.close();
      return got;
    } catch (e) { lastErr = e; console.error(`${cut.id}: seed ${seed}: ${e.message.split('\n')[0]}`); if (st) await st.close().catch(() => {}); }
  }
  throw new Error(`${cut.id}: no seed worked. ${lastErr && lastErr.message}`);
}

async function begin(st, cut, seed) {
  if (cut.title) return; // the game's own title screen
  await st.scene({ level: 'standard', prep: true, ...cut.run, seed });
}
async function doStep(st, a) {
  if (a.launch) { await st.launch(); await st.page.evaluate(() => window.__heard.push([window.__now(), 'launch'])); }
  if (a.tap) await st.page.evaluate(q => { const e = document.querySelector(q); if (!e) throw new Error('nothing to tap at ' + q); e.click(); }, a.tap);
  if (a.eval) await st.page.evaluate(a.eval);
}

// One frame of a cut, saved as a PNG. size: { w, h, dpr }.
export async function still(cut, size, file) {
  let lastErr;
  for (const seed of cut.seeds || [1]) {
    let st;
    try {
      let hit = 0;
      if (cut.at === 'launch') hit = LAUNCHED;
      else if (cut.at && cut.at !== 'start') { st = await openStage({ ...size, dpr: 0.25 }); hit = await find(st, cut, seed, cut.at); await st.close(); }
      st = await openStage(size); await begin(st, cut, seed);
      let i = 0;
      if (hit) { await st.run(300); await doStep(st, { launch: 1 }); i = LAUNCHED; } else await st.run(1500);
      for (const a of cut.do || []) { await doStep(st, a); await st.run(a.wait || 400); }
      const upTo = hit + Math.round((cut.from || 0) * FPS);
      if (cut.zoom) await st.page.evaluate(z => { window.__look.zoom = z; }, cut.zoom);
      for (; i < upTo; i++) await st.step(DT, i > upTo - 4);
      await st.still(file); await st.close(); return;
    } catch (e) { lastErr = e; console.error(`${cut.id}: seed ${seed}: ${e.message.split('\n')[0]}`); if (st) await st.close().catch(() => {}); }
  }
  throw lastErr;
}

async function find(st, cut, seed, at) {
  await begin(st, cut, seed); await st.run(300); await doStep(st, { launch: 1 });
  const heard = [];
  for (let i = LAUNCHED; i < FPS * 75; i++) {
    await st.step(DT, false); heard.push(...await st.heard());
    if (MOMENTS[at](heard)) return i + 1;
    if (heard.some(e => e[1] === 'play' && (e[2] === 'win' || e[2] === 'lose'))) break;
  }
  throw new Error(`never reached "${at}"`);
}

async function film(st, cut, seed, out, hit) {
  const n = Math.round(cut.len * FPS), from = hit + Math.round((cut.from || 0) * FPS), file = path.join(out, cut.id), actions = (cut.do || []).map(a => ({ ...a }));
  await begin(st, cut, seed);
  let i = 0;
  if (hit) { if (from < LAUNCHED) throw new Error('that starts before the launch'); await st.run(300); await doStep(st, { launch: 1 }); i = LAUNCHED; }
  const zoom = [].concat(cut.zoom || 1), z = k => zoom.length > 1 ? zoom[0] + (zoom[1] - zoom[0]) * ease(k) : zoom[0];
  await st.page.evaluate(c => {
    document.body.classList.toggle('nohud', !!c.clean); document.body.classList.toggle('nobanner', !!c.nobanner);
    Object.assign(window.__look, { clean: !!c.clean, orbit: c.orbit || 0, zoom: c.zoom });
    const w = document.createElement('div'); w.id = 'cut-words'; w.className = c.words && c.words.at || 'low'; w.innerHTML = c.words ? (c.words.small ? `<small>${c.words.small}</small>` : '') + `<b>${c.words.text}</b>` : '';
    if (c.words && c.words.size) w.style.setProperty('--fs', `calc(var(--fs0,${getComputedStyle(document.documentElement).getPropertyValue('--fs')})*${c.words.size})`);
    const b = document.createElement('div'); b.id = 'cut-black'; const y = document.createElement('div'); y.id = 'cut-say'; y.className = c.tall ? 'top' : ''; document.body.append(b, w, y);
  }, { ...cut, zoom: z(0), tall: st.page.viewportSize().height > st.page.viewportSize().width });
  await st.page.evaluate(on => { window.orbit.settings.subtitles = on; }, !!cut.radio);
  if (cut.bare) await st.page.addStyleTag({ content: '.title-foot,.title-top{visibility:hidden!important}@media(min-width:860px){.title-art{inset:0!important;background-size:112% auto!important;background-position:50% 2%!important}.title-stage::before{background:linear-gradient(180deg,rgba(14,16,16,.15),rgba(14,16,16,.35) 55%,rgba(12,14,14,.85))!important}.title-stage::after{display:none!important}.title-center{position:absolute!important;left:0;right:0;max-width:none!important;top:46%;margin:0!important}.title-word{font-size:128px!important}}' });
  const lead = Math.min(from - i, 45); // let the camera settle at the new zoom before the first frame
  for (; i < from - lead; i++) await st.step(DT, false);
  for (; i < from; i++) await st.step(DT, i > from - 3);
  await st.heard();
  const t0 = await st.now();
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', file + '.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => ff.on('close', c => (c ? no(new Error('ffmpeg ' + c)) : ok())));
  done.catch(() => {}); ff.stdin.on('error', () => {});
  const w = cut.words, [fin, fout] = [cut.fadeIn || 0, cut.fadeOut || 0];
  for (let k = 0; k < n; k++) {
    const t = k / FPS, end = cut.len;
    for (const a of actions) if (!a.done && t >= (a.t || 0)) { a.done = true; await doStep(st, a); }
    const words = w ? Math.min(ease((t - (w.in ?? 0.25)) / 0.35), ease(((w.out ?? end - 0.15) - t) / 0.3)) : 0;
    const black = Math.max(fin ? 1 - ease(t / fin) : 0, fout ? ease((t - (end - fout)) / (fout - 0.04)) : 0);
    // What the hunter says over the cut, in writing.
    const line = (cut.say || []).map(([at, text]) => ({ text, a: Math.min(ease((t - at) / 0.2), ease((at + hunterLine(text).secs + 0.35 - t) / 0.3)) })).find(l => l.a > 0) || { text: '', a: 0 };
    await st.page.evaluate(([o, b, zoom, line]) => { const y = document.getElementById('cut-say'); if (line.text) y.textContent = line.text; y.style.opacity = line.a; document.getElementById('cut-words').style.opacity = o; document.getElementById('cut-black').style.opacity = b; window.__look.zoom = zoom; }, [words, black, z(t / end), line]);
    await st.step(DT);
    const jpg = await st.page.screenshot({ type: 'jpeg', quality: 95, animations: 'allow', caret: 'initial' });
    if (k === Math.floor(n * 0.5)) fs.writeFileSync(file + '.jpg', jpg);
    if (!ff.stdin.write(jpg)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await done;
  const heard = (await st.heard()).map(([t, ...e]) => [+((t - t0) / 1000).toFixed(3), ...e]);
  fs.writeFileSync(file + '.json', JSON.stringify({ id: cut.id, seed, hit, len: cut.len, heard }));
  if (st.errors.length) throw new Error('the page failed: ' + st.errors[0]);
  return { id: cut.id, seed };
}
