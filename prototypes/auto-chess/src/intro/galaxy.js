// STUB
import * as THREE from 'three';
export class Galaxy {
  constructor(view) { this.view = view; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(50, 1, 0.01, 2000); }
  start() {} update() {} end() {}
  draw(renderer) { renderer.render(this.scene, this.camera); }
}
