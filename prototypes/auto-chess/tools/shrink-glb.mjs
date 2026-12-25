// Makes a hull smaller for the page without changing its shape: PNG textures
// become WebP, and normals and texture coordinates use small whole numbers.
// Positions stay exact, because the ship shader draws its wear from them.
// The files in art/hulls are never touched; build.mjs runs this on the way in.
import sharp from 'sharp';

const FLOAT = 5126, USHORT = 5123, SHORT = 5122;
const pad4 = b => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b);

export async function shrinkGlb(glb, { quality = 92 } = {}) {
  const jsonLen = glb.readUInt32LE(12), doc = JSON.parse(glb.subarray(20, 20 + jsonLen)), bin = glb.subarray(28 + jsonLen);
  const views = doc.bufferViews.map(v => ({ ...v, data: Buffer.from(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)) }));

  for (const img of doc.images || []) {
    if (img.mimeType !== 'image/png' || img.bufferView == null) continue;
    const webp = await sharp(views[img.bufferView].data).webp({ quality, smartSubsample: true, effort: 5 }).toBuffer();
    if (webp.length < views[img.bufferView].data.length) { views[img.bufferView].data = webp; img.mimeType = 'image/webp'; }
  }

  // Only tightly packed views that serve one accessor are safe to rewrite.
  const users = new Map();
  for (const a of doc.accessors) users.set(a.bufferView, (users.get(a.bufferView) || 0) + 1);
  const roles = new Map();
  for (const m of doc.meshes) for (const p of m.primitives) for (const [name, i] of Object.entries(p.attributes)) roles.set(i, name);
  let packed = false;
  for (const [i, role] of roles) {
    const a = doc.accessors[i], v = views[a.bufferView], n = role === 'NORMAL' ? 3 : role === 'TEXCOORD_0' ? 2 : 0;
    if (!n || !v || a.componentType !== FLOAT || a.sparse || a.byteOffset || v.byteStride || users.get(a.bufferView) !== 1) continue;
    const src = new Float32Array(a.count * n);
    for (let k = 0; k < src.length; k++) src[k] = v.data.readFloatLE(k * 4);
    const lo = n === 3 ? -1.001 : 0;
    if (src.some(x => !(x >= lo && x <= 1.001))) continue; // repeating texture: leave it alone
    const stride = n === 3 ? 8 : 4, out = Buffer.alloc(a.count * stride);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
      const x = src[k * n + c];
      if (n === 3) out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), k * stride + c * 2);
      else out.writeUInt16LE(Math.round(Math.min(1, x) * 65535), k * stride + c * 2);
    }
    v.data = out; if (n === 3) v.byteStride = stride;
    a.componentType = n === 3 ? SHORT : USHORT; a.normalized = true; delete a.min; delete a.max;
    packed = true;
  }
  if (packed) for (const k of ['extensionsUsed', 'extensionsRequired']) doc[k] = [...new Set([...(doc[k] || []), 'KHR_mesh_quantization'])];

  let at = 0; const parts = [];
  doc.bufferViews = views.map(({ data, ...v }) => { const out = { ...v, byteOffset: at, byteLength: data.length }; const p = pad4(data); parts.push(p); at += p.length; return out; });
  doc.buffers = [{ byteLength: at }];
  let json = Buffer.from(JSON.stringify(doc)); while (json.length % 4) json = Buffer.concat([json, Buffer.from(' ')]);
  const body = Buffer.concat(parts), head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + body.length, 8); head.writeUInt32LE(json.length, 12); head.write('JSON', 16);
  mid.writeUInt32LE(body.length, 0); mid.write('BIN\0', 4);
  return Buffer.concat([head, json, mid, body]);
}
