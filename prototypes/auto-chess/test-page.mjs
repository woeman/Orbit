// Checks on the hull shrinker, no browser needed: node test-page.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import { shrinkGlb } from './tools/shrink-glb.mjs';
const open = b => { const n = b.readUInt32LE(12), doc = JSON.parse(b.subarray(20, 20 + n)); return { doc, bin: b.subarray(28 + n), total: b.readUInt32LE(8) }; };
const view = (g, i) => { const v = g.doc.bufferViews[i]; return g.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); };
const dir = new URL('./art/hulls/', import.meta.url).pathname;
await Promise.all(fs.readdirSync(dir).filter(f => f.endsWith('.glb')).map(async f => {
  const raw = fs.readFileSync(dir + f), small = await shrinkGlb(raw), a = open(raw), b = open(small);
  assert.equal(b.total, small.length, f);
  assert.ok(small.length <= raw.length, f + ' grew');
  assert.deepEqual(b.doc.nodes, a.doc.nodes, f + ' hardpoints'); assert.deepEqual(b.doc.meshes, a.doc.meshes, f);
  for (const m of a.doc.meshes) for (const p of m.primitives) {
    for (const i of [p.attributes.POSITION, p.indices, p.attributes.COLOR_0]) if (i != null) assert.ok(view(a, a.doc.accessors[i].bufferView).equals(view(b, b.doc.accessors[i].bufferView)), f + ' shape changed');
    const i = p.attributes.NORMAL, A = a.doc.accessors[i], B = b.doc.accessors[i];
    if (A.componentType === 5126 && B.componentType === 5122) { const x = view(a, A.bufferView), y = view(b, B.bufferView); for (let k = 0; k < A.count; k++) for (let c = 0; c < 3; c++) assert.ok(Math.abs(x.readFloatLE((k * 3 + c) * 4) - y.readInt16LE(k * 8 + c * 2) / 32767) < 1e-3, f + ' normals'); }
  }
  for (const [k, im] of (a.doc.images || []).entries()) { const p = await sharp(view(a, im.bufferView)).metadata(), q = await sharp(view(b, b.doc.images[k].bufferView)).metadata(); assert.deepEqual([q.width, q.height], [p.width, p.height], f + ' texture size'); }
  console.log('ok   ' + f + ' ' + (raw.length >> 10) + ' to ' + (small.length >> 10) + ' KiB');
}));
