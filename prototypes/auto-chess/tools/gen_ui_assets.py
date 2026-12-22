#!/usr/bin/env python3
"""Generate Stage 2 UI visual assets into prototypes/auto-chess/art/ui/:
  1. title-bg.jpg: optimized background derived from docs/art/concepts/title-screen-entity.png
     with baked text/button strips softly suppressed so live HTML title & buttons sit cleanly over it.
  2. thumbs/{hull}-{side}.jpg (10 files, 320x180): crisp 3/4 studio portraits rendered
     directly from the actual Three.js GLB ship models in prototypes/orbit-auto-chess.html.
"""

import base64
import io
import json
import subprocess
import time
import urllib.request
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
import websocket

REPO = Path("/Users/willt/Documents/orbit-gemini")
PAGE = f"file://{REPO}/prototypes/orbit-auto-chess.html"
UI_DIR = REPO / "prototypes/auto-chess/art/ui"
THUMB_DIR = UI_DIR / "thumbs"
UI_DIR.mkdir(parents=True, exist_ok=True)
THUMB_DIR.mkdir(parents=True, exist_ok=True)
PORT = 9241


def build_title_bg():
    src = REPO / "docs/art/concepts/title-screen-entity.png"
    img = Image.open(src).convert("RGB")
    W, H = 900, 1600
    img = img.resize((W, H), Image.Resampling.LANCZOS)
    arr = np.asarray(img, dtype=np.float32)

    blur = np.asarray(img.filter(ImageFilter.GaussianBlur(radius=30)), dtype=np.float32) * 0.44
    dark_void = np.array([15.0, 17.0, 17.0], dtype=np.float32)

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    yn = yy / H
    xn = xx / W

    def soft_rect(x0, x1, y0, y1, fx=0.06, fy=0.025):
        mx = np.clip((xn - x0) / fx, 0, 1) * np.clip((x1 - xn) / fx, 0, 1)
        my = np.clip((yn - y0) / fy, 0, 1) * np.clip((y1 - yn) / fy, 0, 1)
        m = mx * my
        return m * m * (3.0 - 2.0 * m)

    # Suppress baked title/subtitle strip & bottom button stack cleanly, keeping Entity, galaxies, Saturn, ships & waveform!
    m_title = soft_rect(0.11, 0.89, 0.258, 0.402, fx=0.09, fy=0.032)
    m_btns = soft_rect(0.16, 0.84, 0.785, 0.946, fx=0.08, fy=0.025)

    arr = arr * (1.0 - m_title[..., None]) + (blur * 0.42 + dark_void * 0.58) * m_title[..., None]
    arr = arr * (1.0 - m_btns[..., None]) + (blur * 0.16 + dark_void * 0.84) * m_btns[..., None]

    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    out_path = UI_DIR / "title-bg.jpg"
    out.save(out_path, quality=84, optimize=True)
    print(f"Saved {out_path.name} ({out_path.stat().st_size // 1024} KiB)", flush=True)


def render_hull_thumbs():
    cmd = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "--headless=new",
        "--no-sandbox",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--use-gl=angle",
        "--use-angle=metal",
        f"--remote-debugging-port={PORT}",
        "--user-data-dir=/tmp/orbit_chrome_thumbs",
        "--window-size=640,360",
        "--hide-scrollbars",
        "about:blank",
    ]
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    ws_url = None
    for _ in range(40):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json", timeout=1) as r:
                for t in json.loads(r.read().decode()):
                    if t.get("type") == "page":
                        ws_url = t["webSocketDebuggerUrl"]
                        break
            if ws_url:
                break
        except Exception:
            if proc.poll() is not None:
                break
            time.sleep(0.25)
    if not ws_url:
        proc.kill()
        _, err = proc.communicate(timeout=3)
        raise RuntimeError(f"Chrome CDP failed:\n{err.decode(errors='replace')}")

    ws = websocket.create_connection(ws_url, timeout=30)
    cid = 0

    def send(method, params=None):
        nonlocal cid
        cid += 1
        ws.send(json.dumps({"id": cid, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(ws.recv())
            if msg.get("id") == cid:
                if "error" in msg:
                    raise RuntimeError(str(msg["error"]))
                return msg.get("result", {})

    def ev(expr, await_promise=False):
        res = send("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": await_promise})
        if "exceptionDetails" in res:
            raise RuntimeError(str(res["exceptionDetails"]))
        return res.get("result", {}).get("value")

    try:
        send("Page.enable")
        send("Runtime.enable")
        send("Emulation.setDeviceMetricsOverride", {"width": 640, "height": 360, "deviceScaleFactor": 1, "mobile": False})
        send("Page.navigate", {"url": PAGE})
        for _ in range(60):
            if ev("Boolean(window.orbit && window.orbit.view && window.orbit.view.ready)"):
                break
            time.sleep(0.2)
        ev("window.orbit.view.ready", await_promise=True)

        # Hide HUD & world meshes, configure studio lighting from the existing scene lights
        ev("""(() => {
          document.querySelectorAll('.hud, #modal, #sheet, #feed, #caption, #toast').forEach(el => el.style.display = 'none');
          const v = window.orbit.view;
          // Freeze main render loop updates so our studio camera stays locked
          v.frame = () => {};
          for (const ch of [...v.scene.children]) {
            if (!ch.isLight) ch.visible = false;
          }
          // Tune existing scene lights for dramatic high-readability studio portraits
          const lights = v.scene.children.filter(c => c.isLight);
          for (const l of lights) {
            if (l.isHemisphereLight) { l.color.setHex(0xb8d0d8); l.groundColor.setHex(0x2c221d); l.intensity = 0.85; }
            else if (l.isDirectionalLight) {
              if (!v._keySet) {
                l.color.setHex(0xfff1dc); l.intensity = 3.2; l.position.set(4, 5, 7); v._keySet = true;
              } else {
                l.color.setHex(0x7ac2cc); l.intensity = 1.45; l.position.set(-6, -2, -5);
              }
            }
          }
          v.scene.background.setHex(0x131717);
          v.renderer.setSize(640, 360, false);
          v.camera.fov = 26;
          v.camera.aspect = 640 / 360;
          v.camera.updateProjectionMatrix();
        })()""")

        hulls = ["corvette", "destroyer", "cruiser", "battleship", "titan"]
        sides = [(0, "armada"), (1, "hunter")]

        for hull in hulls:
            for side_num, side_name in sides:
                b64_png = ev(f"""(() => {{
                  const v = window.orbit.view;
                  v.syncShips([{{
                    key: 'thumb',
                    spec: {{ hull: '{hull}', roles: ['picket'], refits: [] }},
                    side: {side_num},
                    pos: [0, 10, 0],
                    face: [1.0, 10, 0.32],
                    hp: 100, maxHp: 100, cloaked: false, visible: true, alive: true,
                    selected: false, snap: true, bars: false, showHp: false,
                  }}]);
                  v.updateShips(1.0);
                  const e = v.ships.get('thumb');
                  e.badge.visible = e.bg.visible = e.fill.visible = e.sel.visible = e.echo.visible = false;
                  e.obj.visible = true;
                  e.obj.position.set(0, 10, 0);
                  // Keep engine plumes crisp and subtle
                  e.obj.traverse(o => {{
                    if (o.isMesh && o.material) {{
                      const ms = Array.isArray(o.material) ? o.material : [o.material];
                      for (const mt of ms) if ('envMapIntensity' in mt) mt.envMapIntensity = 1.85;
                    }}
                  }});
                  e.obj.updateMatrixWorld(true);
                  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
                  e.obj.traverse(o => {{
                    if (o.isMesh && o.geometry) {{
                      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
                      const bb = o.geometry.boundingBox;
                      for (const x of [bb.min.x, bb.max.x])
                        for (const y of [bb.min.y, bb.max.y])
                          for (const z of [bb.min.z, bb.max.z]) {{
                            const vec = e.pos.clone().set(x, y, z).applyMatrix4(o.matrixWorld);
                            if (vec.x < min[0]) min[0] = vec.x; if (vec.x > max[0]) max[0] = vec.x;
                            if (vec.y < min[1]) min[1] = vec.y; if (vec.y > max[1]) max[1] = vec.y;
                            if (vec.z < min[2]) min[2] = vec.z; if (vec.z > max[2]) max[2] = vec.z;
                          }}
                    }}
                  }});
                  const cx = (min[0] + max[0]) * 0.5;
                  const cy = (min[1] + max[1]) * 0.5;
                  const cz = (min[2] + max[2]) * 0.5;
                  const sx = max[0] - min[0], sy = max[1] - min[1], sz = max[2] - min[2];
                  // Fit tightly inside 16:9 viewport with generous ship presence!
                  const fovRad = v.camera.fov * Math.PI / 180;
                  const distV = (sy * 1.48) / (2 * Math.tan(fovRad / 2));
                  const distH = (Math.max(sx, sz) * 1.24) / (2 * Math.tan(fovRad / 2) * v.camera.aspect);
                  const dist = Math.max(distV, distH) * 1.05;
                  v.camera.position.set(cx + dist * 0.16, cy + dist * 0.34, cz + dist * 0.94);
                  v.camera.lookAt(cx, cy, cz);
                  v.renderer.render(v.scene, v.camera);
                  return v.canvas.toDataURL('image/png');
                }})()""")
                raw = base64.b64decode(b64_png.split(",", 1)[1])
                img = Image.open(io.BytesIO(raw)).convert("RGB")
                # Subtle dark charcoal-teal vignette + downsample cleanly to 320x180
                img = img.resize((320, 180), Image.Resampling.LANCZOS)
                arr = np.asarray(img, dtype=np.float32)
                yy, xx = np.mgrid[0:180, 0:320].astype(np.float32)
                r2 = ((xx - 160.0) / 170.0) ** 2 + ((yy - 90.0) / 96.0) ** 2
                vig = np.clip(1.0 - 0.24 * r2, 0.72, 1.0)[..., None]
                arr = np.clip(arr * vig, 0, 255).astype(np.uint8)
                out_p = THUMB_DIR / f"{hull}-{side_name}.jpg"
                Image.fromarray(arr).save(out_p, quality=88, optimize=True)
                print(f"  {out_p.name:24s} {out_p.stat().st_size / 1024:5.1f} KiB", flush=True)
    finally:
        ws.close()
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


if __name__ == "__main__":
    build_title_bg()
    render_hull_thumbs()
