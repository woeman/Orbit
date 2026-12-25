// Opens the real game in headless Chrome with the clock in our hands, so any
// moment can be filmed frame by frame and comes out the same every time.
//   const st = await openStage({ w: 443, h: 960, dpr: 2 });
//   await st.scene({ seed: 3, level: 'standard', round: 5 });  // a bot plays up to round 5
//   await st.run(2000); await st.still('a.png');
// PAGE=/path/to/other.html films another build (default: the built page in prototypes/).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
export const GAME = path.resolve(process.env.PAGE || path.join(here, '../../prototypes/orbit-auto-chess.html'));

// How long each recorded voice lasts, by its size in the voice file.
const voiceIndex = path.join(here, '../../prototypes/auto-chess/src/voice/index.json');
const VOICES = fs.existsSync(voiceIndex) ? Object.fromEntries(Object.values(JSON.parse(fs.readFileSync(voiceIndex))).map(([, size, ms]) => [size, ms / 1000])) : {};

// Runs in the page before the game does. Time only moves when __step is called.
function takeTheClock({ settings, voices }) {
  let now = 0, id = 1, rand = 20261225;
  const timers = new Map(), frames = new Map(), realTimeout = window.setTimeout.bind(window), realNow = performance.now.bind(performance);
  Math.random = () => ((rand = (rand * 16807) % 2147483647) - 1) / 2147483646;
  performance.now = () => now;
  const RealDate = Date, epoch = 1798182000000;
  window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(epoch + now); } static now() { return epoch + now; } };
  window.setTimeout = (fn, ms = 0, ...a) => { timers.set(id, { at: now + Math.max(0, +ms || 0), fn: () => fn(...a) }); return id++; };
  window.clearTimeout = window.clearInterval = i => { timers.delete(i); };
  window.setInterval = (fn, ms, ...a) => { const me = id++; const arm = at => timers.set(me, { at, fn: () => { arm(now + ms); fn(...a); } }); arm(now + ms); return me; };
  window.requestAnimationFrame = fn => { frames.set(id, fn); return id++; };
  window.cancelAnimationFrame = i => { frames.delete(i); };
  const breathe = () => new Promise(r => realTimeout(r, 0));
  const css = dt => {
    for (const a of document.getAnimations()) {
      try {
        if (a.playState === 'finished') continue;
        if (a.playState !== 'paused') { a.pause(); if (a.currentTime == null) a.currentTime = 0; }
        const end = a.effect ? a.effect.getComputedTiming().endTime : 0, t = (a.currentTime || 0) + dt;
        if (Number.isFinite(end) && t >= end) a.finish(); else a.currentTime = t;
      } catch { /* an animation that went away */ }
    }
  };
  // One frame of dt milliseconds: timers that are due, then the game's own loop.
  window.__step = async (dt, draw = true) => {
    now += dt;
    for (const [i, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (t.at <= now && timers.has(i)) { timers.delete(i); t.fn(); }
    await breathe();
    if (window.orbit) window.orbit.view.renderless = !draw;
    const due = [...frames.values()]; frames.clear();
    for (const fn of due) fn(now);
    css(dt);
  };
  window.__now = () => now; window.__realNow = realNow;
  // While the art loads, time runs by itself.
  window.__ready = async () => {
    const t0 = realNow();
    while (!(window.orbit && window.orbit.view.loaded)) { if (realNow() - t0 > 240000) throw new Error('the game never finished loading'); await window.__step(16, false); }
    await window.__step(16, false);
  };
  // No sound card here. The stub writes down what the game asked for, and
  // score.mjs plays it back through the game's own synth.
  delete window.AudioContext; delete window.webkitAudioContext;
  window.__heard = [];
  const note = (kind, ...a) => { window.__heard.push([now, kind, ...a]); };
  const text = buf => { let t = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); };
  window.__ears = { ctx: { state: 'running', get currentTime() { return now / 1000; }, resume: async () => {}, suspend: async () => {}, decodeAudioData: async buf => ({ duration: voices[buf.byteLength] || 2, mp3: text(buf) }) },
    // A spoken line is written down with its recording, so score.mjs can say it again.
    speech: { volume() {}, play(bufs, how = {}) { const secs = bufs.reduce((a, b) => a + b.duration, 0) / ((how.rate || 1) * (how.hunter ? 0.95 : 1)); note('say', bufs.map(b => b.mp3), how, secs); return { start: now / 1000, end: now / 1000 + secs, stop() {} }; } },
    setMoon(id) { note('moon', id); }, start() {}, tick() {}, setVolumes() {},
    play: (n, o = {}) => note('play', n, o), setMood: (m, d) => note('mood', m, d), setBoss: (i, w, d) => note('boss', i, w, d), cue: c => note('cue', c), setDanger() {}, setHeat() {} };
  try {
    localStorage.setItem('orbit-ac-settings', JSON.stringify({ quality: 'high', level: 'standard', ...settings }));
    localStorage.setItem('orbit-ac-taught', '["done","prologue"]');
  } catch { /* fine */ }
}

export async function openStage({ w, h, dpr = 2, settings = {}, css = '' }) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'] });
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true })).newPage();
  page.setDefaultTimeout(600000);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error('page error:', e.message); });
  await page.addInitScript(takeTheClock, { settings, voices: VOICES });
  await page.goto(pathToFileURL(GAME).href, { waitUntil: 'load' });
  await page.evaluate(() => window.__ready());
  if (css) await page.addStyleTag({ content: css });
  await page.evaluate(d => {
    const { sound, view } = window.orbit;
    sound.s = window.__ears;
    // For the trailer's wide shots: hide the bars over the ships, and lean the camera in or out.
    window.__look = { clean: false, zoom: 1, orbit: 0 };
    const draw = view.draw.bind(view), cam = view.updateCamera.bind(view);
    view.draw = () => {
      if (!window.__look.clean) return draw();
      const off = []; for (const e of view.ships.values()) for (const o of [e.bg, e.fill, e.badge, e.sel]) if (o && o.visible) { o.visible = false; off.push(o); }
      draw(); for (const o of off) o.visible = true;
    };
    view.updateCamera = dt => { const c = view.cam, was = c.dist; c.dist *= window.__look.zoom; c.tYaw += window.__look.orbit * dt; cam(dt); c.dist = was + (c.tDist - was) * (1 - Math.exp(-dt * 8)); };
    if (d > 2) { view.pr = d; view.resize(); } // the game stops at 2; a 3x store picture should be sharp
  }, dpr);

  const st = {
    page, errors, browser,
    step: (dt, draw = true) => page.evaluate(([dt, draw]) => window.__step(dt, draw), [dt, draw]),
    // Lets ms go by. Only the last frame is drawn.
    run: (ms, dt = 1000 / 30) => page.evaluate(async ([ms, dt]) => { const n = Math.max(1, Math.round(ms / dt)); for (let i = 0; i < n; i++) await window.__step(dt, i > n - 3); }, [ms, dt]),
    still: (file, o = {}) => page.screenshot({ path: file, type: /\.png$/.test(file) ? 'png' : 'jpeg', ...(/\.png$/.test(file) ? {} : { quality: 93 }), animations: 'allow', caret: 'initial', ...o }),
    now: () => page.evaluate(() => window.__now()),
    // Puts the game at the start of a round. The page's own careful bot plays the
    // rounds before it, so the fleet, refits and damage are all from a real run.
    //   camp: a war's number, to film the campaign on Iapetus. path: the sites to choose, where there is a choice.
    //   route: stop on the map of sites after that round, before the way on is chosen.
    //   prep: leave the bot's shopping for this round undone. x: replay extras, e.g. { b: 1, boss: 'choir' }.
    scene: ({ seed = 1, level = 'standard', round = 1, x = null, prep = true, camp = 0, path = [], route = false }) => page.evaluate(async ({ seed, level, round, x, prep, camp, route, sites }) => {
      const { G, Bot, step, startRun, app } = window.orbit, s = G.newRun(seed, level, camp ? { moon: 'iapetus', war: { mods: [], fleet: [], exposure: 0, flags: {}, out: [] }, ...x } : x);
      while (s.phase !== 'over' && (s.round < round || (route && s.phase !== 'route'))) {
        if (s.phase === 'route') { if (!sites.some(id => G.takeRoute(s, id).ok)) throw new Error('no way on across the moon'); continue; }
        if (s.sector && !s.sector.pick) s.sector.pick = s.sector.options[0];
        Bot.smartPrep(s); const b = G.startFight(s).battle; while (!b.over) step(b);
        G.resolveFight(s, b); if (s.phase === 'salvage') G.pickSalvage(s, Bot.smartSalvageIndex(s));
        if (!route && s.phase === 'route' && s.round === round - 1 && !sites.some(id => G.takeRoute(s, id).ok)) throw new Error('no way on across the moon');
      }
      if (s.phase === 'over') throw new Error(`seed ${seed} ends before round ${round}`);
      if (prep && s.phase === 'prep') Bot.smartPrep(s);
      s.fieldTold = s.round; // the notice about a hazard has been read
      s.bossTold = true;
      window.orbit.settings.story = false;
      startRun('play', seed, level, s, s.x);
      for (const end = window.__realNow() + 60000; app.s !== s && window.__realNow() < end;) await window.__step(16, false); // another moon's pictures are being unpacked
      if (app.s !== s) throw new Error('the run never opened');
      const m = document.getElementById('modal'); m.classList.remove('open');
      app.tab = 'fleet'; window.orbit.refresh(); window.orbit.insets();
      return { round: s.round, fleet: s.fleet.map(f => f.name), wave: s.wave.ships.map(w => w.name) };
    }, { seed, level, round, x, prep, camp, route, sites: [...path, 'plain', 'depot', 'wreck', 'shelf', 'yard', 'dish', 'gap', 'farm', 'lamp', 'berth'] }),
    launch: () => page.evaluate(() => window.orbit.launch()),
    heard: () => page.evaluate(() => window.__heard.splice(0)),
    close: () => browser.close(),
  };
  return st;
}
