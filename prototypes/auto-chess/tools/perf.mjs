// Five watch runs in headless Chrome at 390x844 with 4x CPU slowdown.
// Usage: node tools/perf.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const html = readFileSync(new URL('../../orbit-auto-chess.html', import.meta.url));
const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const debugPort = 9333;
const chrome = spawn('/opt/google/chrome/chrome', [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--user-data-dir=/tmp/orbit-perf-profile',
  `--remote-debugging-port=${debugPort}`, '--window-size=390,844',
  'about:blank',
], { stdio: 'ignore' });

async function cdp() {
  for (let i = 0; i < 40; i++) {
    try {
      const tabs = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(r => r.json());
      const page = tabs.find(t => t.type === 'page') || tabs[0];
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error('Chrome did not open a debug port');
}

const wsUrl = await cdp();
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const pending = new Map();
ws.onmessage = ev => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) rej(new Error(msg.error.message));
    else res(msg.result);
  }
};
function send(method, params = {}) {
  const n = ++id;
  ws.send(JSON.stringify({ id: n, method, params }));
  return new Promise((res, rej) => pending.set(n, { res, rej }));
}
async function evalJs(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || 'eval failed');
  return r.result?.value;
}

await send('Emulation.setCPUThrottlingRate', { rate: 4 });
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send('Page.enable');
await send('Runtime.enable');

const runs = [];
for (let n = 1; n <= 5; n++) {
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/?run=${n}&seed=${n}#seed-${n}-watch` });
  await sleep(1500);
  for (let i = 0; i < 20; i++) {
    const ready = await evalJs(`!!(window.orbit && window.orbit.app && window.orbit.app.s && window.orbit.app.mode === 'watch')`);
    if (ready) break;
    await sleep(250);
  }
  await evalJs(`window.__fps = []; window.__mem = [];
    (() => {
      let last = performance.now(), frames = 0;
      const tick = now => {
        frames++;
        if (now - last >= 1000) {
          window.__fps.push(frames * 1000 / (now - last));
          frames = 0; last = now;
          if (performance.memory) window.__mem.push(performance.memory.usedJSHeapSize);
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })();`);
  const started = Date.now();
  let over = false;
  while (Date.now() - started < 420000) {
    over = await evalJs(`!!(window.orbit && window.orbit.app && window.orbit.app.s && window.orbit.app.s.phase === 'over')`);
    if (over) break;
    await sleep(1000);
  }
  const fps = await evalJs('window.__fps || []');
  const mem = await evalJs('window.__mem || []');
  const avg = fps.length ? fps.reduce((a, b) => a + b, 0) / fps.length : 0;
  const min = fps.length ? Math.min(...fps) : 0;
  const memStart = mem[0] || 0;
  const memEnd = mem[mem.length - 1] || 0;
  const memPeak = mem.length ? Math.max(...mem) : 0;
  runs.push({ n, over, avg, min, samples: fps.length, memStart, memEnd, memPeak, ms: Date.now() - started });
  console.log(`run ${n}`, over ? 'finished' : 'timeout', 'fps', avg.toFixed(1), 'min', min.toFixed(1),
    'heapMB', (memStart / 1e6).toFixed(1), '->', (memEnd / 1e6).toFixed(1), 'peak', (memPeak / 1e6).toFixed(1));
}
const avgFps = runs.reduce((t, r) => t + r.avg, 0) / runs.length;
console.log('average fps', avgFps.toFixed(1));
ws.close();
chrome.kill();
server.close();
if (runs.some(r => !r.over)) process.exit(1);
