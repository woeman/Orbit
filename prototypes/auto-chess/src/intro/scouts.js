// STUB
export class Scouts {
  constructor(view, play) { this.view = view; this.play = play; }
  start(o) { this.o = o; } update() {} end() {}
  aim(camera, shot, t, len) { const k = Math.min(1, t / len), d = shot === 'arrive' ? 40 - 33 * k : 7; camera.position.set(0, 1, d); camera.lookAt(0, 0, 0); }
}
