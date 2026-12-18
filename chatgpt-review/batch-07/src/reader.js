// Orbit's self-contained GLB 2 reader. Geometry and images go to the renderer once.
// pose(t, draw) reuses the per-node transform and weight arrays between frames.
async function readAsset(arrayBuffer, decodeImage, upload) {
  const header = new DataView(arrayBuffer);
  const u32 = i => header.getUint32(i, true);
  if (u32(0) !== 0x46546c67 || u32(4) !== 2 || u32(8) !== arrayBuffer.byteLength ||
      u32(16) !== 0x4e4f534a) throw Error('Expected a GLB 2.0 model');
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(arrayBuffer, 20, u32(12))));
  const begin = 20 + u32(12);
  if (u32(begin + 4) !== 0x004e4942 || begin + 8 + u32(begin) > arrayBuffer.byteLength)
    throw Error('Missing binary chunk');
  const bin = begin + 8;
  const images = await Promise.all((meta.images || []).map(img => {
    const view = meta.bufferViews[img.bufferView];
    if (!view) throw Error('Expected embedded texture');
    return decodeImage(new Uint8Array(arrayBuffer, bin + (view.byteOffset || 0), view.byteLength), img.mimeType);
  }));

  const components = {SCALAR:1, VEC2:2, VEC3:3, VEC4:4};
  const storage = {5120:Int8Array, 5121:Uint8Array, 5122:Int16Array, 5123:Uint16Array,
                   5125:Uint32Array, 5126:Float32Array};
  const ranges = {5120:127, 5121:255, 5122:32767, 5123:65535, 5125:4294967295};
  const cache = new Map();
  function raw(desc, componentType, width, count, normalize = false) {
    const view = meta.bufferViews[desc.bufferView], Type = storage[componentType];
    const start = desc.byteOffset || 0, size = Type.BYTES_PER_ELEMENT;
    const stride = view.byteStride ? view.byteStride / size : width;
    const length = (count - 1) * stride + width;
    if (start + length * size > view.byteLength) throw Error('Accessor exceeds buffer view');
    const values = new Type(arrayBuffer, bin + (view.byteOffset || 0) + start, length);
    const range = normalize && ranges[componentType];
    if (stride === width && !range) return values;
    const result = new Float32Array(width * count);
    for (let i=0, j=0; i<count; i++) {
      for (let k=0; k<width; k++) {
        const value = values[i*stride + k];
        result[j++] = range ? Math.max(-1, value/range) : value;
      }
    }
    return result;
  }
  function access(index) {
    if (cache.has(index)) return cache.get(index);
    const a = meta.accessors[index], width = components[a.type];
    let values = a.bufferView == null ? new Float32Array(width * a.count)
      : raw(a, a.componentType, width, a.count, a.normalized);
    if (a.sparse) {
      const s = a.sparse;
      const rows = raw(s.indices, s.indices.componentType, 1, s.count);
      const vals = raw(s.values, a.componentType, width, s.count, a.normalized);
      if (a.bufferView != null) values = values.slice();
      for (let i=0; i<s.count; i++) {
        const at = rows[i] * width;
        for (let j=0; j<width; j++) values[at + j] = vals[i*width + j];
      }
    }
    cache.set(index, values);
    return values;
  }

  function material(index) {
    const m = meta.materials?.[index] || {};
    const p = m.pbrMetallicRoughness || {};
    const tex = p.baseColorTexture && meta.textures[p.baseColorTexture.index];
    const strength = m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
    return {name:m.name || '', color:p.baseColorFactor || [1,1,1,1],
      metal:p.metallicFactor ?? 1, rough:p.roughnessFactor ?? 1,
      emission:(m.emissiveFactor || [0,0,0]).map(v => v * strength),
      texture:tex ? images[tex.source] : null,
      cutoff:m.alphaMode === 'MASK' ? (m.alphaCutoff ?? 0.5) : 0, double:!!m.doubleSided, blend:m.alphaMode === 'BLEND'};
  }
  function prepare(p) {
    if ((p.mode ?? 4) !== 4) throw Error('Expected triangle mesh');
    const indices = p.indices == null ? null : access(p.indices);
    const count = indices ? indices.length : meta.accessors[p.attributes.POSITION].count;
    const attrs = {};
    function attribute(name, id) {
      if (id == null) return;
      const input = access(id), width = components[meta.accessors[id].type];
      const expand = name === 'COLOR_0' && width === 3;
      const out = new Float32Array(count * (expand ? 4 : width));
      for (let i=0, j=0; i<count; i++) {
        const at = (indices ? indices[i] : i) * width;
        for (let k=0; k<width; k++) out[j++] = input[at + k];
        if (expand) out[j++] = 1;
      }
      attrs[name] = out;
    }
    for (const name of ['POSITION','NORMAL','TEXCOORD_0','COLOR_0']) attribute(name,p.attributes[name]);
    (p.targets || []).slice(0,3).forEach((target,i) => {
      attribute('POSITION_'+i,target.POSITION);
      attribute('NORMAL_'+i,target.NORMAL);
    });
    return upload(attrs,material(p.material));
  }
  const meshes = (meta.meshes || []).map(m => m.primitives.map(prepare));
  const nodes = meta.nodes.map(n => {
    const mesh = meta.meshes?.[n.mesh];
    const w = n.weights || mesh?.weights || [];
    return {children:n.children || [], parts:meshes[n.mesh] || [],
      translation:new Float32Array(n.translation || [0,0,0]),
      rotation:new Float32Array(n.rotation || [0,0,0,1]),
      scale:new Float32Array(n.scale || [1,1,1]),
      weights:new Float32Array([w[0] || 0,w[1] || 0,w[2] || 0]),
      fixed:!!n.matrix, local:new Float32Array(n.matrix || 16), world:new Float32Array(16)};
  });
  const roots = meta.scenes[meta.scene ?? 0].nodes || [];
  const clip = meta.animations?.[0];
  let first = Infinity, last = 0;
  const tracks = (clip?.channels || []).map(channel => {
    const sampler = clip.samplers[channel.sampler], times = access(sampler.input);
    const values = access(sampler.output), path = channel.target.path;
    const dest = nodes[channel.target.node][path];
    if (!dest) throw Error('Unsupported animation path '+path);
    const mode = sampler.interpolation || 'LINEAR';
    const cubic = mode === 'CUBICSPLINE';
    const width = values.length / times.length / (cubic ? 3 : 1);
    first = Math.min(first, times[0]);
    last = Math.max(last, times[times.length-1]);
    return {times,values,dest,mode,cubic,width,quat:path === 'rotation'};
  });
  cache.clear();
  // Map the start of the first clip to viewer time zero, including Blender frame 1 exports.
  if (!tracks.length) first = 0;
  const duration = Math.round((last - first)*1e6)/1e6;
  function sample(track, t) {
    const {times,values:v,dest,mode,cubic,width,quat} = track;
    let i=0, end=times.length;
    while (i+1 < end) {
      const mid=(i+end) >> 1;
      if (times[mid] <= t) i=mid;
      else end=mid;
    }
    const stride = width * (cubic ? 3 : 1);
    const l = i*stride + (cubic ? width : 0), r = l+stride;
    const n = Math.min(dest.length,width);
    if (mode === 'STEP' || i===times.length-1 || t<=times[i]) {
      for (let k=0; k<n; k++) dest[k]=v[l+k];
      return;
    }
    const dt=times[i+1]-times[i], u=(t-times[i])/dt;
    if (cubic) {
      const b = u*u*(3-2*u), c = dt*u*(1-u);
      for (let k=0; k<n; k++)
        dest[k] = (1-b)*v[l+k]+b*v[r+k]+c*((1-u)*v[l+width+k]-u*v[r-width+k]);
    } else {
      let a=1-u,b=u;
      if (quat) {
        let dot=0;
        for (let k=0; k<4; k++) dot+=v[l+k]*v[r+k];
        if (Math.abs(dot)<0.9995) {
          const angle=Math.acos(Math.abs(dot)), inv=1/Math.sin(angle);
          a=Math.sin((1-u)*angle)*inv;
          b=Math.sin(u*angle)*inv;
        }
        if (dot<0) b=-b;
      }
      for (let k=0; k<n; k++) dest[k]=a*v[l+k]+b*v[r+k];
    }
    if (quat) {
      const inv = 1/(Math.hypot(dest[0],dest[1],dest[2],dest[3]) || 1);
      for (let k=0; k<4; k++) dest[k]*=inv;
    }
  }
  function compose(node) {
    const m=node.local,q=node.rotation,s=node.scale,t=node.translation;
    const x=q[0],y=q[1],z=q[2],w=q[3];
    m[0]=(1-2*(y*y+z*z))*s[0]; m[1]=2*(x*y+w*z)*s[0]; m[2]=2*(x*z-w*y)*s[0];
    m[4]=2*(x*y-w*z)*s[1]; m[5]=(1-2*(x*x+z*z))*s[1]; m[6]=2*(y*z+w*x)*s[1];
    m[8]=2*(x*z+w*y)*s[2]; m[9]=2*(y*z-w*x)*s[2]; m[10]=(1-2*(x*x+y*y))*s[2];
    m[12]=t[0]; m[13]=t[1]; m[14]=t[2]; m[15]=1;
  }
  function visit(id, parent, draw) {
    const n=nodes[id], a=parent, b=n.local, m=n.world;
    if (!n.fixed) compose(n);
    if (a) {
      for (let j=0; j<16; j+=4) {
        for (let i=0; i<4; i++)
          m[j+i]=a[i]*b[j]+a[i+4]*b[j+1]+a[i+8]*b[j+2]+a[i+12]*b[j+3];
      }
    } else m.set(b);
    for (const part of n.parts) draw(part,m,n.weights,meta.nodes[id].name || "");
    for (const child of n.children) visit(child,m,draw);
  }
  function pose(seconds,draw) {
    const time = seconds <= 0 ? first : seconds >= duration ? last : first+seconds;
    for (const track of tracks) sample(track,time);
    for (const root of roots) visit(root,null,draw);
  }
  return {pose,duration,name:clip?.name || ''};
}
