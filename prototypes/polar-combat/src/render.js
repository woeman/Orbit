/* ORBIT: Polar Combat. GLB/lighting core adapted from Orbit batch 10. */
(function(root){
"use strict";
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

const {sin,cos,tan,atan2,hypot,min,max,PI,abs,exp}=Math;
const sat=x=>min(1,max(0,x)),lerp=(a,b,q)=>a+(b-a)*q,ease=(a,b,x)=>{let q=sat((x-a)/(b-a));return q*q*(3-2*q)};
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),scale=(a,s)=>a.map(x=>x*s),norm=a=>scale(a,1/(hypot(...a)||1)),cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const M=(...a)=>new Float32Array(a)
function mm(a,b){let c=new Float32Array(16);for(let j=0;j<16;j+=4)for(let i=0;i<4;i++)c[j+i]=a[i]*b[j]+a[i+4]*b[j+1]+a[i+8]*b[j+2]+a[i+12]*b[j+3];return c}
function tr(m,[x,y,z]){let v=[0,1,2,3].map(i=>m[i]*x+m[4+i]*y+m[8+i]*z+m[12+i]);return v.slice(0,3).map(t=>t/v[3])}
function model([x,y,z],s=1,az=0,el=0,roll=0){
 let f=[sin(az)*cos(el),sin(el),cos(az)*cos(el)],r=[cos(az),0,-sin(az)],u=cross(f,r)
 return M(...scale(add(scale(r,cos(roll)),scale(u,sin(roll))),s),0,...scale(sub(scale(u,cos(roll)),scale(r,sin(roll))),s),0,...scale(f,s),0,x,y,z,1)
}
function view(eye,p){
 const z=norm(sub(eye,p)),x=norm(cross([0,1,0],z)),y=cross(z,x);
 return M(x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1)
}
function camera(dir,target,dist,aspect,dX=0,dY=0,fov=.50){
 const eye=add(scale(norm(dir),dist),target),n=.5,f=1000,v=1/tan(fov*.5)
 return {eye,vp:mm(M(v/aspect,0,0,0,0,v,0,0,-dX,-dY,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0),view(eye,target))}
}
const models=['Freighter','Tanker','Outrider','Neural-Swarm','Remora','Interceptor','Relay','Tick','Listener'];
const isAlien=i=>[4,7,8].includes(i);
const zero=[0,0,0],tau=2*PI,eyeDir=(a,b)=>[sin(a)*cos(b),sin(b),cos(a)*cos(b)];
const arc=(a,b,q,lift)=>add(mix(a,b,q),[0,lift*sin(q*PI),0]);
function makeGraphics(gl){
 const G=gl,T=gl.TEXTURE_2D,FB=G.FRAMEBUFFER;
 function program(v,f){
  const p=G.createProgram(),vars={};
  for(let [type,src] of [[G.VERTEX_SHADER,v],[G.FRAGMENT_SHADER,f]]){
   const sh=G.createShader(type);G.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+src);G.compileShader(sh);
   if(!G.getShaderParameter(sh,G.COMPILE_STATUS))throw Error(G.getShaderInfoLog(sh));G.attachShader(p,sh)
  }
  G.linkProgram(p);if(!G.getProgramParameter(p,G.LINK_STATUS))throw Error(G.getProgramInfoLog(p));
  let get=k=>vars[k]??(vars[k]=G.getUniformLocation(p,k))
  return {use:()=>G.useProgram(p),m:(k,v)=>G.uniformMatrix4fv(get(k),false,v),f:(k,...a)=>G['uniform'+a.length+'f'](get(k),...a),i:(k,v)=>G.uniform1i(get(k),v)}
 }
 function tex(width,height,bytes=null,dep=false,mip=true){
  const t=G.createTexture();G.bindTexture(T,t);
  G.texParameteri(T,G.TEXTURE_MAG_FILTER,dep?G.NEAREST:G.LINEAR);G.texParameteri(T,G.TEXTURE_MIN_FILTER,mip?G.LINEAR_MIPMAP_LINEAR:dep?G.NEAREST:G.LINEAR);
  for(let k of [G.TEXTURE_WRAP_S,G.TEXTURE_WRAP_T])G.texParameteri(T,k,mip?G.REPEAT:G.CLAMP_TO_EDGE);
  G.texImage2D(T,0,dep?G.DEPTH_COMPONENT24:G.RGBA8,width,height,0,dep?G.DEPTH_COMPONENT:G.RGBA,dep?G.UNSIGNED_INT:G.UNSIGNED_BYTE,bytes);
  if(mip)G.generateMipmap(T);
  return t
 }
 function target(w,h){
  const fb=G.createFramebuffer();G.bindFramebuffer(FB,fb)
  const color=tex(w,h,null,false,false),z=tex(w,h,null,true,false);
  G.framebufferTexture2D(FB,G.COLOR_ATTACHMENT0,T,color,0);G.framebufferTexture2D(FB,G.DEPTH_ATTACHMENT,T,z,0)
  if(G.checkFramebufferStatus(FB)!==G.FRAMEBUFFER_COMPLETE)throw Error("Incomplete render target")
  G.bindFramebuffer(FB,null)
  return {fb,color,z,w,h}
 }
 const bind=(slot,id)=>{G.activeTexture(G.TEXTURE0+slot);G.bindTexture(T,id)};
 function mesh(A,mat){
   let n=A.POSITION.length/3, attrs=['POSITION','NORMAL','TEXCOORD_0','COLOR_0','POSITION_0','POSITION_1','POSITION_2','NORMAL_0','NORMAL_1','NORMAL_2'];
   let buffers=attrs.map((key,i)=>{if(!A[key])return null;let b=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,b);G.bufferData(G.ARRAY_BUFFER,A[key],G.STATIC_DRAW);return b})
   // WebGL 2 records each mesh once. The native export path binds attributes directly.
   const vao=G.createVertexArray?.();
   if(vao){G.bindVertexArray(vao);bindStreams(buffers);G.bindVertexArray(null)}
   const bounds=[ [Infinity,Infinity,Infinity], [-Infinity,-Infinity,-Infinity] ];
   for(let j=0;j<A.POSITION.length;j++){let k=j%3;bounds[0][k]=Math.min(bounds[0][k],A.POSITION[j]);bounds[1][k]=Math.max(bounds[1][k],A.POSITION[j]);}
   return {mat,n,buffers,vao,bounds}
 }
 function bindStreams(buffers){
   for(let j=0;j<buffers.length;j++){
     let buf=buffers[j];
     if(!buf){G.disableVertexAttribArray(j);continue}
     G.bindBuffer(G.ARRAY_BUFFER,buf);
     G.vertexAttribPointer(j,j===3?4:j===2?2:3,G.FLOAT,false,0,0);
     G.enableVertexAttribArray(j)
   }
 }
 const tri=`out vec2 tc;
 void main(){tc=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(tc*2.-1.,0.,1.);}`;
 const vs=`
 layout(location=0)in vec3 P;layout(location=1)in vec3 N;layout(location=2)in vec2 T;layout(location=3)in vec4 C;
 layout(location=4)in vec3 P0;layout(location=5)in vec3 P1;layout(location=6)in vec3 P2;
 layout(location=7)in vec3 N0;layout(location=8)in vec3 N1;layout(location=9)in vec3 N2;
 uniform mat4 V,M,L;uniform vec3 W;
 out vec2 uv;out vec3 normal,pos,sunvec;out vec4 vc;
 void main(){
   vec3 v=P+W.x*P0+W.y*P1+W.z*P2;
   vec3 n=N+W.x*N0+W.y*N1+W.z*N2;
   vec4 wp=M*vec4(v,1.);normal=transpose(inverse(mat3(M)))*n;
   pos=wp.xyz;sunvec=(L*wp).xyz*.5+.5;uv=T;vc=C;gl_Position=V*wp;
 }`
 const sh=program(vs,`in vec2 uv;uniform sampler2D skin;uniform float cutoff;out vec4 outcol;
 void main(){if(cutoff>0. && texture(skin,uv).a<cutoff)discard;outcol=vec4(1.);}`)
 const surface=program(vs,`
 in vec3 normal,pos,sunvec;in vec2 uv;in vec4 vc;
 uniform vec3 eye,light,emit;uniform vec4 paint,props;
 uniform sampler2D skin;uniform highp sampler2D shade;
 uniform float cutoff,alien,board;
 out vec4 outcol;
 float gg(vec3 a, vec3 b,float k){return pow(max(0.,dot(a,b)),k);}
 void main(){
   vec4 sample0=texture(skin,uv);
   vec4 base=paint*mix(vec4(1.),vc,props.b);
   base.rgb*=pow(sample0.rgb,vec3(2.2));
   base.a*=sample0.a;
   if(base.a<cutoff)discard;
   float metal=props.r,r=clamp(props.g,.14,.99);
   vec3 n=normalize(normal)*(gl_FrontFacing?1.:-1.),v=normalize(eye-pos),l=light,h=normalize(l+v);
   float lam=max(dot(n,l),0.),nv=clamp(dot(n,v),0.,1.);
   float pen=0.;float bias=mix(.0018,.00033,lam)+board*.00035;
   for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    float samp=texture(shade,sunvec.xy+.00069*vec2(x,y)).r;
    pen+=smoothstep(-bias*.32,bias*.32,samp-sunvec.z+bias);
   }
   pen/=9.;
   vec3 key=vec3(1.0,.81,.62),fill=vec3(.38,.61,1.);
   vec3 edge=normalize(vec3(.66,.44,-.65)),bott=normalize(vec3(-.5,-.67,-.3));
   vec3 amb=vec3(.145,.175,.24)*(.73+.33*n.y)+vec3(.10,.055,.029)*max(-n.y,0.);
   float back=max(dot(edge,n),0.);
   vec3 diff=amb+key*lam*pen*1.52+fill*back*.68+vec3(.39,.19,.12)*max(dot(bott,n),0.);
   vec3 rgb=base.rgb*diff*(1.-metal*.54);
   float fres=pow(1.-nv,3.0),s=2.1/(r*r)-1.5;
   vec3 spec=mix(vec3(.037),base.rgb,metal);
   rgb+=spec*(key*gg(h,n,s)*(s*.08+1.1)*lam*pen+fill*gg(normalize(v+edge),n,s*.66)*(2.+s*.065));
   vec3 rf=reflect(-v,n);
   float line=exp(-abs(rf.y-.33)*(9.-5.*r))+.6*exp(-abs(rf.y+.32)*17.);
   rgb+=spec*(vec3(.35,.5,.7)*(.19+.33*max(rf.y,0.))+line*vec3(1.,.92,.77)*(.96-.55*r));
   rgb+=fres*(fill*back*1.4+key*pen*lam*.46+vec3(.11,.14,.19))*(.84+alien*.56);
   rgb*=mix(.74,1.03,board)*(1.-alien*.29);
   rgb+=emit;
   rgb=(rgb*(2.3*rgb+.15))/(rgb*(2.2*rgb+.72)+.23);
   outcol=vec4(pow(max(vec3(0.),rgb),vec3(.4545)),base.a*(props.a>.5?.63:1.));
 }`)
 const bg=program(tri,`uniform sampler2D sky;uniform vec4 param;uniform float orbit;in vec2 tc;out vec4 c;
 float hash(vec2 p){vec3 t=fract(vec3(p.xyx)*.1031);t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
 void main(){
  vec2 p=vec2(tc.x,1.-tc.y);
  float a=param.x,t=param.y,b=param.z;
  vec2 ar=vec2(min(a/1.777,1.),min(1.777/a,1.));
  vec2 uv=(p-.5)*ar*(b>.5?.912:.69)+vec2(.5-.027*sin(.08*t+param.w),b>.5?.475:.632);
  // Reframe Saturn for the orbital camera so the painted moon stays offscreen.
  if(orbit>.5)uv=(p-.5)*ar*.704+vec2(.384-.018*sin(.08*t+param.w),.422);
  if(orbit<.5&&b<.5&&a<1.1)uv=(p-.5)*ar*.91+vec2(.36-.03*sin(.11*t+param.w),.50);
  vec3 col=texture(sky,uv).rgb;
  float f=length((p-vec2(.62,.44))*vec2(a,1.));
  vec2 st=uv*vec2(276.,154.);
  vec2 cell=floor(st);
  float j=hash(cell);
  float stars=step(.972,j)*pow(max(0.,1.-length(fract(st)-.5)*5.6),2.)*(.4+.32*sin(440.*j+t*.8));
  vec3 haze=mix(vec3(.017,.048,.078),vec3(.12,.051,.025),smoothstep(.06,.75,param.w-2.)*(1.-b))*exp(-2.*f*f);
  if(orbit<.5&&b<.5&&a<1.1)haze=haze.bgr*.61;
  float rays=exp(-pow(abs((p.y-.27)+.28*(p.x-.5)),1.27)*11.);
  col+=rays*vec3(.043,.045,.074)+vec3(.25,.11,.056)*exp(-4.*length((p-vec2(.0,.36))*vec2(a,1.)));
  col=col*(.76-.29*(1.-b))+.018*vec3(.71,1.,1.48)+haze+stars;
  c=vec4(col*(1.-.30*smoothstep(.3,1.25,f)),1.);
 }`)
 // The board is a fan of triangles per cell. Each spoke bounds two edges.
 // World-space edge distance makes the grid follow the perspective camera.
 const deck=program(`
 layout(location=0)in vec3 P;
 layout(location=1)in vec2 uv;
 layout(location=2)in vec4 cell;
 uniform mat4 V;
 out vec3 edge;
 flat out vec4 data;
 void main(){
   gl_Position=V*vec4(P,1.);
   edge=vec3(uv,P.x+.22*P.z);
   data=cell;
 }
 `,`
 in vec3 edge;
 flat in vec4 data;
 uniform float clockTime;
 out vec4 color;
 void main(){
   // Distance to the closest segment in screen pixels, independent of tilt.
   float w=clamp(length(vec2(dFdx(edge.x),dFdy(edge.x))),.0001,.55);
   float d=edge.x/w;
   float endcap=1.-smoothstep(.021,.084,1.-abs(edge.y));
   float major=data.x, home=data.y, hot=data.z, opacity=data.w;
   float focus=smoothstep(.64,1.,opacity);
   vec3 ink=mix(vec3(.25,.60,.81),vec3(.27,.93,.94),.48+.46*home);
   ink=mix(ink,vec3(.96,.64,.28),hot);
   float outline=1.-smoothstep(-.13,1.20,d);
   // A soft halo and short bright calibration marks on the perimeter.
   float trim=(1.-smoothstep(1.12,2.16,d))*smoothstep(-.11,.84,d);
   float stroke=mix(.4*outline,.625*trim,major);
   float glow=(.032+.059*major)*exp(-.29*d);
   float joints=endcap*(1.-smoothstep(.7,2.65,d))*(.22+major*.11);
   float tick=(1.-smoothstep(.003,.053,abs(edge.y)))*(1.-smoothstep(1.92,4.6,d));
   float sweep=1.-smoothstep(.0,1.28,abs(edge.z-mod(clockTime*1.45,23.)+11.5));
   float power=stroke+glow+joints+.28*tick*major;
   float wash=.011+.015*focus+.021*max(home,0.)*focus;
   float lit=.13+.13*exp(-4.8*edge.x)+.021*sin(clockTime*4.8);
   float plate=wash+power+focus*sweep*(.015+power*.28)+hot*lit;
   color=vec4(ink*opacity*plate,0.);
 }
 `);
 const deckBuffer=G.createBuffer();
 // Quantise centres to absorb floating point noise from the hex spacing.
 const site=(x,z)=>Math.round(x*1000)*65536+Math.round(z*1000);
 const profiles=[false,true].map(hex=>{
   const sides=hex?6:4, ap=hex?1.23*Math.sqrt(3)/2:1.10;
   const half=hex ? .615 : 1.1;
   return Array.from({length:sides},(_,j)=>{
     const a=j*tau/sides,x=ap*cos(a),z=ap*sin(a),u=-half*sin(a),v=half*cos(a);
     return [x,z,x-u,z-v,x+u,z+v]
   })
 });
 let vertices=new Float32Array(4*29*6*3*9);
 function drawDecks(S){
   let p=0;
   const sides=profiles[S.hex?1:0], ap=sides[0][0];
   const total=S.decks.reduce((a,b)=>a+b.cells.length,0)*sides.length*3*9;
   if(vertices.length<total)vertices=new Float32Array(total);
   for(const {y,cells,opacity} of S.decks){
     if(!(opacity>0))continue;
     const sites=new Set(cells.map(c=>site(c.x,c.z)));
     for(const cell of cells){
       const {x,z}=cell, side=cell.kind==='home'?1:cell.kind==='away'?-1:0;
       for(const [nx,nz,x0,z0,x1,z1] of sides){
         const rim=sites.has(site(x+2*nx,z+2*nz))?0:1;
         for(let k=0;k<3;k++){
           vertices[p++]=x+(k===0?0:k===1?x0:x1);
           vertices[p++]=y;
           vertices[p++]=z+(k===0?0:k===1?z0:z1);
           vertices[p++]=k===0?ap:0;
           vertices[p++]=k===0?0:k===1?-1:1;
           vertices[p++]=rim;
           vertices[p++]=side;
           vertices[p++]=cell.hot?1:0;
           vertices[p++]=opacity;
         }
       }
     }
   }
   if(!p)return;
   G.disable(G.CULL_FACE);G.blendFunc(G.ONE,G.ONE);
   deck.use();deck.m('V',S.cam.vp);deck.f('clockTime',S.t);
   G.bindBuffer(G.ARRAY_BUFFER,deckBuffer);
   G.bufferData(G.ARRAY_BUFFER,vertices.subarray(0,p),G.STREAM_DRAW);
   G.vertexAttribPointer(0,3,G.FLOAT,false,36,0);
   G.vertexAttribPointer(1,2,G.FLOAT,false,36,12);
   G.vertexAttribPointer(2,4,G.FLOAT,false,36,20);
   for(let j=0;j<3;j++)G.enableVertexAttribArray(j);
   G.drawArrays(G.TRIANGLES,0,p/9);
   for(let j=0;j<3;j++)G.disableVertexAttribArray(j)
 }
 // Cached sphere for the moon. The legacy shell-grid shader remains private
 // and is unused by Polar Combat: the adapter draws the exact 8×5 lattice
 // and both unique octagonal polar crowns in the shared 2D overlay.
 let sphere;
 function globe(){
   const k=14,n=12*k,m=6*k,strip=n*6;
   const a=new Float32Array(m*strip*5);
   let i=0;
   function point(x,y){
     const lon=x/k*PI/6,lat=(y/k-3)*PI/6,r=cos(lat);
     a[i++]=r*sin(lon);a[i++]=sin(lat);a[i++]=r*cos(lon);
     a[i++]=x/k;a[i++]=y/k-1;
   }
   for(let y=0;y<m;y++)for(let x=0;x<n;x++){
     point(x,y);point(x+1,y);point(x+1,y+1);
     point(x,y);point(x+1,y+1);point(x,y+1)
   }
   const buffer=G.createBuffer();
   G.bindBuffer(G.ARRAY_BUFFER,buffer);
   G.bufferData(G.ARRAY_BUFFER,a,G.STATIC_DRAW);
   const vertex=`
     layout(location=0) in vec3 P;
     layout(location=1) in vec2 indices;
     uniform mat4 V;
     uniform float radius;
     out vec3 q;out vec2 uv;
     void main(){
       q=P;uv=indices;
       gl_Position=V*vec4(radius*P,1.);
     }`;
   const ice=program(vertex,`
     in vec3 q;uniform vec3 eye,light;
     out vec4 c;
     vec3 hash3(vec3 p){
       p=fract(p*vec3(.1031,.103,.0973));
       p+=dot(p,p.yxz+33.33);
       return fract((p.xxy+p.yxx)*p.zyx);
     }
     float iceNoise(vec3 p){
       vec3 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
       float u=dot(i,vec3(1.,59.,131.));
       vec4 x=u+vec4(0.,1.,59.,60.);
       vec4 b=fract(x*.1031),d=fract((x+131.)*.1031);
       b*=b+33.33;d*=d+33.33;
       vec4 v=mix(fract(b*(b+b)),fract(d*(d+d)),a.z);
       vec2 f=mix(v.xz,v.yw,a.x);
       return mix(f.x,f.y,a.y)-.5;
     }
     // Separation of nearest pressure plates. Evaluated on the 3D surface,
     // so the fractures remain fixed during orbit with no polar distortion.
     float breaks(vec3 p){
       vec3 i=floor(p),f=fract(p);
       float a=8.,b=8.;
       for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
         vec3 k=vec3(x,y,z);
         vec3 u=k+.1+.8*hash3(i+k)-f;
         float d=dot(u,u);
         b=min(b,max(a,d));a=min(a,d);
       }
       return b-a;
     }
     vec3 icefield(vec3 n){
       vec3 warp=vec3(iceNoise(n*4.1),iceNoise(n*4.1+42.),iceNoise(n*4.1-14.));
       vec3 p=n+.143*warp;
       float frost=iceNoise(p*18.)+.52*iceNoise(p*42.)+.27*iceNoise(p*96.);
       float pits=iceNoise(p*81.)+.53*iceNoise(p*179.);
       p+=.020*frost;
       float seam=breaks(p*3.1);
       float trench=exp(-31.*seam)*(.7+.54*warp.x);
       float lip=exp(-12.*abs(seam-.104));
       float faults=abs(iceNoise(p*10.)+.15*frost);
       float rifts=exp(-27.*faults);
       float bands=abs(fract(dot(p,vec3(2.18,3.6,-2.7))+.33*warp.y+.085*frost)-.5);
       float ridges=exp(-18.*bands)*smoothstep(-.35,.49,warp.z);
       float h=.22*warp.x+.11*frost+.024*pits+.028*lip-.058*trench-.038*rifts-.09*ridges;
       float base=clamp(.50+.54*warp.z+.43*frost+.15*pits,0.,1.);
       return vec3(h,base-.38*trench-.22*rifts-.48*ridges+.14*lip,ridges+.66*trench);
     }
     void main(){
       vec3 n=normalize(q),v=normalize(eye-2.22*n);
       vec3 e=vec3(.0,1.,.0);
       vec3 u=normalize(cross(abs(n.y)<.99?e:e.yxz,n)),w=cross(n,u);
       float stepSize=clamp(.56*length(fwidth(n)),.0028,.018);
       vec3 field=icefield(n);
       float a=icefield(n+stepSize*u).x-field.x;
       float b=icefield(n+stepSize*w).x-field.x;
       vec3 rock=normalize(n-.061*(a*u+b*w)/stepSize);
       float sun=dot(n,light),lit=smoothstep(-.13,.13,sun);
       float lambert=clamp(dot(rock,light),0.,1.);
       float face=clamp(dot(n,v),.0,1.);
       float edge=pow(1.-face,3.);
       vec3 albedo=mix(vec3(.45,.555,.635),vec3(.94,.957,.966),field.y);
       vec3 col=albedo*(vec3(.042,.098,.176)+lit*(.11+.78*sqrt(lambert)));
       col+=vec3(.049,.36,.51)*field.z*(.17+.41*(1.-lit));
       col+=vec3(.19,.38,.56)*edge*(.54+.45*lit);
       c=vec4(col,1.);
     }`);
   const grid=program(vertex,`
     in vec3 q;in vec2 uv;
     uniform float opacity,radius;
     uniform vec3 eye;
     out vec4 c;
     void main(){
       vec3 n=normalize(q);
       float side=dot(n,normalize(eye-radius*n));
       vec2 a=abs(fract(uv+.5)-.5);
       vec2 pitch=max(vec2(.00001),sqrt(dFdx(uv)*dFdx(uv)+dFdy(uv)*dFdy(uv)));
       vec2 d=a/pitch;
       float nearLine=min(d.x,d.y);
       if(abs(uv.y-2.)>2.+min(.065,2.*pitch.y))discard;
       float front=smoothstep(-.1,.12,side);
       float bold=smoothstep(.45,.95,opacity);
       float rim=step(1.7,abs(uv.y-2.));
       float equator=1.-step(.35,abs(uv.y-2.));
       float border=max(rim,equator);
       float core=1.-smoothstep(.03,1.12+.23*bold,nearLine);
       float stroke=(1.-smoothstep(.16,1.84,d.y))*border;
       float glow=exp(-.36*nearLine);
       float junction=1.-smoothstep(1.35,2.7,length(d));
       float ticks=abs(fract(uv.x*6.+.5)-.5)/(6.*pitch.x);
       float mark=(1.-smoothstep(.13,1.,ticks))*(1.-smoothstep(2.75,4.4,d.y))*border;
       float face=abs(side);
       float gentle=1.-smoothstep(.004,.18,face);
       float wash=.007+.043*gentle;
       vec3 ink=mix(vec3(.28,.58,.74),vec3(.20,.91,.97),bold);
       vec3 paper=mix(ink,vec3(.63,.995,1.),.58*bold);
       float focus=(.62+.38*smoothstep(.0,.37,face))*mix(.24,1.,front);
       vec3 color=ink*(wash+.094*glow+.51*core);
       color+=paper*(.21*stroke+bold*(.54*junction+.37*mark));
       c=vec4(color*pow(opacity,.91)*focus,0.);
     }`);
   function bindGlobe(p,cam){
     p.use();p.m('V',cam.vp);p.f('eye',...cam.eye);
     G.bindBuffer(G.ARRAY_BUFFER,buffer);
     G.vertexAttribPointer(0,3,G.FLOAT,false,20,0);
     G.vertexAttribPointer(1,2,G.FLOAT,false,20,12);
     G.enableVertexAttribArray(0);G.enableVertexAttribArray(1)
   }
   function release(){
     G.disableVertexAttribArray(0);G.disableVertexAttribArray(1)
   }
   return {
     moon(cam,light){
       G.enable(G.CULL_FACE);
       bindGlobe(ice,cam);ice.f('light',...light);ice.f('radius',2.22);
       G.drawArrays(G.TRIANGLES,0,m*strip);release();
       G.disable(G.CULL_FACE)
     },
     grids(S){
       G.disable(G.CULL_FACE);G.blendFunc(G.ONE,G.ONE);
       bindGlobe(grid,S.cam);
       for(let {level,opacity} of S.decks)if(opacity>0){
         grid.f('opacity',opacity);grid.f('radius',3.35+level*1.6);
         G.drawArrays(G.TRIANGLES,(k-1)*strip,(4*k+2)*strip)
       }
       release()
     }
   }
 }
 const post=program(tri,`
 in vec2 tc;uniform sampler2D pixels;uniform highp sampler2D depth;uniform vec2 px;uniform float t;
 out vec4 c;
 float lum(vec3 q){return dot(q,vec3(.28,.58,.14));}
 vec3 samp(vec2 x){return texture(pixels,tc+x*px).rgb;}
 float dist(vec2 q){return .5/(1.-texture(depth,q).r*.995);}
 void main(){
   vec3 col=samp(vec2(0)),n=samp(vec2(0,1)),s=samp(vec2(0,-1)),e=samp(vec2(1,0)),w=samp(vec2(-1,0));
   float Y=lum(col),Z=dist(tc);
   vec2 grad=vec2(lum(n)-lum(s),lum(w)-lum(e));
   float b=length(grad);
   if(b>.045){
    vec2 dir=grad*.52/b;
    vec3 aa=(samp(dir)+samp(-dir))*.5;
    col=mix(col,aa,.69);
   }
   if(Z<90.||Y>.13){
     float ao=0.;vec3 glow=vec3(0.);
     vec2 dir=vec2(.672,.741);
     for(int i=0;i<10;i++){
      vec2 u=dir*(1.6+float(i)*1.31);
      float a=Z-dist(tc+px*u);
      ao+=smoothstep(.01*Z,.032*Z,a)*(1.-smoothstep(.04*Z,.13*Z,a));
      vec3 k=samp(u);
      glow+=k*smoothstep(.64,.95,max(k.r,max(k.g,k.b)));
      dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
     }
     col=col*(1.-.056*ao)+glow*.014;
   }
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+t*.00059));
   c=vec4(col+(grain-.5)*.015,1.);
 }`)
const white=tex(1,1,new Uint8Array([255,255,255,255])),sun=target(768,768);
 let fbuf;
 function frame(S,assets,dawn){
   let {w,h,i,t,cam,ships}=S,board=S.board,light=norm(S.shell?[-.96,.72,-.28]:i===4?[-.83,.33,.86]:[-.86,1,.51])
   if(!fbuf||fbuf.w!==w||fbuf.h!==h){
    if(fbuf){G.deleteTexture(fbuf.color);G.deleteTexture(fbuf.z);G.deleteFramebuffer?.(fbuf.fb)}
    fbuf=target(w,h)
   }
   let sc=board?1/9:1/4.9;
   let L=mm(M(sc,0,0,0,0,sc,0,0,0,0,-.07,0,0,0,-1.12,1),view(scale(light,16),[0,0,0]));
   let opaque=[],transparent=[];S.dots=new Map();
   for(let item of ships)assets[item.id].pose(item.time,(mesh,mat,weights,node)=>{
     let world=mm(item.mat,mat)
     if(item.podOffset&&/Breakaway capsule|Safety latch/i.test(node)){
       if(item.detach)return
       for(let j=0;j<3;j++)world[12+j]+=item.podOffset[j]
     }
     if(item.id===3&&node&&S.dots&&/eye|lens|core|signal/i.test(mesh.mat.name)){
       S.dots.set(node,tr(world,[0,.05,1.48]))
     }
     ;(mesh.mat.blend?transparent:opaque).push({mesh,world,weights,alien:isAlien(item.id)?1:0})
   });
   function paint(list,p){
    for(let {mesh,world,weights,alien} of list){
     const m=mesh.mat;
     p.m("M",world);p.f("W",...weights);p.f('cutoff',m.cutoff||0);bind(0,m.texture||white)
     if(p===surface){
       p.f("paint",...m.color);p.f("props",m.metal,m.rough,mesh.buffers[3]?1:0,m.blend?1:0);p.f('emit',...m.emission);p.f('alien',alien)
     }
     if(m.double)G.disable(G.CULL_FACE);else G.enable(G.CULL_FACE);
     if(mesh.vao)G.bindVertexArray(mesh.vao);else bindStreams(mesh.buffers)
     G.drawArrays(G.TRIANGLES,0,mesh.n)
    }
    G.bindVertexArray?.(null)
   }
   function pass(buf){
    G.bindFramebuffer(FB,buf?buf.fb:null);G.viewport(0,0,buf?buf.w:w,buf?buf.h:h);G.depthMask(true);G.disable(G.BLEND);G.disable(G.CULL_FACE);
    G.clearColor(0,0,0,1);G.clear(G.COLOR_BUFFER_BIT|G.DEPTH_BUFFER_BIT)
   }
   pass(sun);G.enable(G.DEPTH_TEST);sh.use();sh.m('V',L);sh.i('skin',0);paint(opaque,sh)
   pass(fbuf);G.disable(G.DEPTH_TEST);bg.use();bind(0,dawn);bg.i('sky',0);bg.f('orbit',S.shell?1:0);bg.f('param',S.aspect,t,board?1:0,S.yaw*.35+i*.7);G.drawArrays(G.TRIANGLES,0,3)
   G.enable(G.DEPTH_TEST);
   if(S.shell)(sphere??=globe()).moon(cam,light);
   surface.use();surface.m('L',L);surface.m('V',cam.vp);surface.f("eye",...cam.eye);surface.f("light",...light);surface.f("board",board?1:0)
   bind(1,sun.z);surface.i('shade',1);surface.i('skin',0)
   paint(opaque,surface);G.depthMask(false);G.enable(G.BLEND);G.blendFunc(G.SRC_ALPHA,G.ONE_MINUS_SRC_ALPHA);paint(transparent,surface)
   if(board&&S.decks?.length){if(S.shell)sphere.grids(S);else drawDecks(S)}
   pass(null);G.disable(G.DEPTH_TEST);post.use();bind(0,fbuf.color);bind(1,fbuf.z);post.i("pixels",0);post.i("depth",1);post.f("px",1/w,1/h);post.f("t",t);G.drawArrays(G.TRIANGLES,0,3);G.activeTexture(G.TEXTURE0)
 }
 return {tex,mesh,frame}
}





const UNIT=.222; // the material renderer's 2.22 moon is the simulation's radius 10
const RADII=[16,24,34,48], NAMES=['Sub','Ecliptic','High','Far'];
const INK={paper:'#eadec6',amber:'#e5aa56',teal:'#63b4ae',dim:'#709394',magenta:'#be89ff',red:'#d45252',ochre:'#cf743a'};
const asVec=p=>Array.isArray(p)?p:[p?.x||0,p?.y||0,p?.z||0];
const toGL=p=>asVec(p).map(a=>a*UNIT);
function sphStation(lon,lat,r){if(lat===90)return [0,r,0];if(lat===-90)return[0,-r,0];const c=Math.cos(lat*Math.PI/180);return[r*c*Math.cos(lon*Math.PI/180),r*Math.sin(lat*Math.PI/180),r*c*Math.sin(lon*Math.PI/180)];}
function crosses(a,b,r){const d=sub(b,a),dd=dot(d,d),u=Math.max(0,Math.min(1,-dot(a,d)/(dd||1)));return hypot(...add(a,scale(d,u)))<r;}
function ownStations(d){const out=[];for(let lat=-60;lat<=60;lat+=30)for(let lon=0;lon<360;lon+=45)out.push({id:`d${d}:${lon}:${lat}`,lon,lat,deck:d,pos:sphStation(lon,lat,RADII[d])});for(let lat of [-90,90])out.push({id:`d${d}:0:${lat}`,lon:0,lat,deck:d,pos:sphStation(0,lat,RADII[d])});return out;}
function bytes(input){if(input instanceof ArrayBuffer)return new Uint8Array(input);if(ArrayBuffer.isView(input))return new Uint8Array(input.buffer,input.byteOffset,input.byteLength);if(typeof input==='string'){const b=atob(input.includes(',')?input.split(',').pop():input),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;}throw new Error('A model asset is missing');}
function arrayBuffer(input){const b=bytes(input);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}
async function imageSource(input,mime){if(input instanceof HTMLImageElement||input instanceof HTMLCanvasElement||typeof ImageBitmap!=='undefined'&&input instanceof ImageBitmap)return input;const blob=new Blob([bytes(input)],{type:mime||'image/jpeg'});if(typeof createImageBitmap==='function')return await createImageBitmap(blob);return new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(blob);img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=reject;img.src=url;});}
function dim(a){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];a.pose(0,(m,mat)=>{for(let x of m.bounds.map(b=>b[0]))for(let y of m.bounds.map(b=>b[1]))for(let z of m.bounds.map(b=>b[2])){const v=tr(mat,[x,y,z]);for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i]);}}});return Math.max(...hi.map((v,i)=>v-lo[i]))||1;}
function stationSet(d){return (root.OrbitPolarSim?.stations?.(d)||ownStations(d)).map(s=>({...s,pos:s.pos||s.position||sphStation(s.lon,s.lat,RADII[d])}));}
function deckNumber(d){return typeof d==='number'?Math.max(0,Math.min(3,d)):Math.max(0,NAMES.indexOf(d));}

async function create(output,source={}){
 const ctx=output.getContext('2d',{alpha:false});
 if(!ctx)throw new Error('A two-dimensional canvas is required for the output surface.');
 const stage=document.createElement('canvas');
 let gl,engine,assets=[],sky,scales={},mode='webgl',error=null,cssW=1,cssH=1,DPR=1,disposed=false,fallbackAtlas=null,fallbackSky=null;
 try{gl=stage.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});if(!gl)throw new Error('WebGL 2 is unavailable.');engine=makeGraphics(gl);
   const uploadImage=async(b,mime)=>{const img=await imageSource(b,mime);const tmp=document.createElement('canvas');tmp.width=img.width;tmp.height=img.height;const c=tmp.getContext('2d');c.drawImage(img,0,0);return engine.tex(tmp.width,tmp.height,c.getImageData(0,0,tmp.width,tmp.height).data);};
   for(const [index,name] of [[0,'Freighter'],[5,'Interceptor'],[6,'Relay'],[7,'Tick']]){if(!source[name])continue;assets[index]=await readAsset(arrayBuffer(source[name]),uploadImage,engine.mesh);scales[index]=dim(assets[index]);}
   if(!assets[0]||!assets[5]||!assets[7])throw new Error('Freighter, Interceptor and Tick model data are required.');
   if(source.sky)sky=await uploadImage(source.sky,'image/jpeg');else sky=engine.tex(1,1,new Uint8Array([13,17,24,255]));
 }catch(e){mode='canvas';error=e.message;gl=null;engine=null;}
 // A device without WebGL uses freshly rendered versions of these exact GLBs.
 // Decode outside the WebGL try block so an unavailable context cannot skip them.
 if(mode==='canvas'){
   const images=await Promise.allSettled([source.fallback?imageSource(source.fallback,'image/png'):Promise.resolve(null),source.sky?imageSource(source.sky,'image/jpeg'):Promise.resolve(null)]);
   if(images[0].status==='fulfilled')fallbackAtlas=images[0].value;
   if(images[1].status==='fulfilled')fallbackSky=images[1].value;
 }
 let lastCam=null;
 const stationsByDeck=RADII.map((_,i)=>stationSet(i));
 const gridCache=RADII.map(r=>{
   const lines=[];
   // Cell edges: six latitude boundaries and eight meridian boundaries.
   for(let lat of [-45,-15,15,45]){const p=[];for(let lon=0;lon<=360;lon+=3)p.push(sphStation(lon,lat,r));lines.push({p,cap:Math.abs(lat)===75});}
   for(let lon=22.5;lon<360;lon+=45){const p=[];for(let lat=-75;lat<=75;lat+=3)p.push(sphStation(lon,lat,r));lines.push({p});}
   // Each polar cap is one octagonal station, never eight overlapping stations.
   for(let sign of [-1,1]){const p=[];for(let lon=22.5;lon<=382.5;lon+=45)p.push(sphStation(lon,sign*75,r));lines.push({p,cap:true});}
   return lines;
 });
 function resize(w,h,dpr){cssW=Math.max(1,Math.round(w));cssH=Math.max(1,Math.round(h));DPR=Math.max(1,Math.min(dpr||root.devicePixelRatio||1,1.5));output.width=Math.round(cssW*DPR);output.height=Math.round(cssH*DPR);output.style.width=cssW+'px';output.style.height=cssH+'px';stage.width=output.width;stage.height=output.height;}
 function cameraFor(c){
   const d=deckNumber(c.deck),zoom=Math.max(.7,Math.min(2.2,c.zoom||1)),aspect=cssW/cssH;
   const radius=c.overview?53:RADII[d]*1.15+2;
   const shortPortrait=aspect<1.05&&cssH<500,topMargin=shortPortrait?90:28,bottomMargin=shortPortrait?38:28;
   const direction=eyeDir(c.yaw??.75,c.pitch??.32),fov=.54,fit=Math.min(cssW-38,cssH-topMargin-bottomMargin);
   const shiftY=(bottomMargin-topMargin)/cssH;
   const fl=cssH/(2*Math.tan(fov/2));
   const dist=Math.hypot(radius*UNIT,2*radius*UNIT*fl/Math.max(90,fit))/zoom;
   const result=camera(direction,[0,0,0],dist,aspect,0,shiftY,fov);
   result.realEye=result.eye.map(v=>v/UNIT);
   result.focal=fl;
   return result;
 }
 function render(v,c={}){
  if(disposed)return {stations:[],ships:[]};
  if(cssW===1&&cssH===1)resize(output.clientWidth||390,output.clientHeight||500);
  const cam=cameraFor(c),d=deckNumber(c.deck),time=v.time??(v.tick||0)/20;
  const project=p=>{const q=tr(cam.vp,toGL(p));return{x:(q[0]+1)*cssW*.5,y:(1-q[1])*cssH*.5,depth:q[2]};};
  const visible=p=>!crosses(cam.realEye,asVec(p),10.03);
  const front=p=>dot(asVec(p),sub(cam.realEye,asVec(p)))>0;
  const onscreen=p=>{let a=project(p);return a.x>5&&a.x<cssW-5&&a.y>5&&a.y<cssH-5&&a.depth<1;};
  const shipPicks=[],stationPicks=[];
  const allShips=(v.ships||[]).filter(s=>s.hp>0&&!s.dead),enemies=(v.enemies||[]).filter(e=>e.visibility==='contact'||e.visibility==='echo');
  const selected=allShips.find(s=>s.id===c.selected);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  ctx.clearRect(0,0,cssW,cssH);
  if(engine){
   const items=[];
   const pushModel=(s,idx,physicalSize)=>{
     if(!assets[idx])idx=0;
     const vel=asVec(s.vel),vl=hypot(...vel),radial=norm(asVec(s.pos));
     const f=vl>.1?norm(vel):norm(cross([0,1,0],radial));
     const az=Math.atan2(f[0],f[2]),el=Math.asin(Math.max(-1,Math.min(1,f[1])));
     const sc=physicalSize*UNIT/scales[idx],p=toGL(s.pos);
     items.push({id:idx,pos:p,sc,time:time%(assets[idx].duration||5),mat:model(p,sc,az,el,.05*Math.sin(time*.6+idx)),hp:s.hp});
   };
   allShips.forEach((s,i)=>pushModel(s,s.cls==='OpticalLink'?5:i===0&&assets[6]?6:0,s.cls==='OpticalLink'?6:7.5));
   enemies.filter(e=>e.visibility==='contact').forEach(e=>pushModel(e,7,6.2));
   const S={w:output.width,h:output.height,aspect:cssW/cssH,i:9,t:time,cam,ships:items,board:true,shell:true,decks:[],yaw:c.yaw||0};
   engine.frame(S,assets,sky);ctx.drawImage(stage,0,0,cssW,cssH);
  }else drawFallback(v,c,cam,project,visible,allShips,enemies);
  // Quiet vignette keeps telemetry readable without obscuring the lattice.
  const shade=ctx.createRadialGradient(cssW/2,cssH/2,Math.min(cssW,cssH)*.28,cssW/2,cssH/2,Math.max(cssW,cssH)*.68);shade.addColorStop(0,'rgba(9,12,18,0)');shade.addColorStop(1,'rgba(9,12,18,.35)');ctx.fillStyle=shade;ctx.fillRect(0,0,cssW,cssH);
  function line3(points,colour,width=1,dash=[],alpha=1){
   ctx.save();ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.globalAlpha=alpha;ctx.setLineDash(dash);ctx.beginPath();let active=false;
   // Samples are always surface arcs, so occlusion can be checked per short segment.
   for(const p of points){const q=project(p),ok=visible(p)&&q.depth<1;if(ok){if(active)ctx.lineTo(q.x,q.y);else ctx.moveTo(q.x,q.y);active=true;}else active=false;}
   ctx.stroke();ctx.restore();
  }
  function sampled(a,b,n=32){return Array.from({length:n+1},(_,i)=>mix(asVec(a),asVec(b),i/n));}
  // In isolation, other shells are removed; overview shows them as subordinate guides.
  for(let di=0;di<4;di++){
   if(di!==d&&!c.overview)continue;
   const intensity=di===d?1:.23;
   for(const edge of gridCache[di]){
    // Render the receding hemisphere at lower opacity, without selecting through it.
    const near=[],far=[];for(let j=1;j<edge.p.length;j++){const a=edge.p[j-1],b=edge.p[j],mid=mix(a,b,.5);(front(mid)?near:far).push([a,b]);}
    for(const [segments,alpha] of [[far,.17*intensity],[near,.47*intensity]]){
     ctx.save();ctx.strokeStyle=di===d?'#8baba7':'#587b89';ctx.globalAlpha=alpha;ctx.lineWidth=edge.cap?1.15:.8;ctx.beginPath();
     for(const [a,b]of segments){if(!visible(a)||!visible(b))continue;const aa=project(a),bb=project(b);ctx.moveTo(aa.x,aa.y);ctx.lineTo(bb.x,bb.y);}ctx.stroke();ctx.restore();
    }
   }
  }
  // A very faint equator and polar axes explain the body, not a separate flat board.
  const eq=[];for(let L=0;L<=360;L+=4)eq.push(sphStation(L,0,RADII[d]));line3(eq,INK.teal,.8,[],.33);
  const occupied=new Map(allShips.map(s=>[s.station?.id,s.id]));
  for(const st of stationsByDeck[d]){
   const p=st.pos,q=project(p),near=front(p),vis=visible(p)&&near&&onscreen(p);
   const crown=Math.abs(st.lat)===90;
   stationPicks.push({...st,x:q.x,y:q.y,p,visible:vis,radius:24,occupied:occupied.get(st.id)||null});
   if(!visible(p)||!onscreen(p))continue;
   ctx.save();ctx.globalAlpha=near?.8:.2;ctx.strokeStyle=crown?INK.amber:INK.teal;ctx.lineWidth=crown?1.4:1;
   if(crown){
    ctx.beginPath();for(let k=0;k<=8;k++){const a=k*Math.PI/4-Math.PI/8,x=q.x+Math.cos(a)*7,y=q.y+Math.sin(a)*7;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();
    ctx.fillStyle=INK.amber;ctx.beginPath();ctx.arc(q.x,q.y,1.8,0,tau);ctx.fill();
    // Cap callouts are displaced toward the screen edge, never into the solid moon.
    const sgn=st.lat>0?-1:1,label=st.lat>0?'NORTH CROWN':'SOUTH CROWN';
    ctx.font='9px "DM Mono",monospace';ctx.textAlign='center';ctx.fillStyle=INK.paper;const ly=Math.max(14,Math.min(cssH-14,q.y+sgn*19));ctx.fillText(label,q.x,ly);
   }else if(near){ctx.beginPath();ctx.moveTo(q.x-2.3,q.y);ctx.lineTo(q.x+2.3,q.y);ctx.moveTo(q.x,q.y-2.3);ctx.lineTo(q.x,q.y+2.3);ctx.stroke();}
   if(c.hoverStation===st.id||c.targetStation===st.id){ctx.strokeStyle=INK.amber;ctx.fillStyle='rgba(229,170,86,.08)';ctx.beginPath();ctx.arc(q.x,q.y,21,0,tau);ctx.fill();ctx.stroke();}
   ctx.restore();
  }
  if(selected?.path?.length){const path=[selected.pos,...selected.path.map(p=>p.pos||p)];for(let j=1;j<path.length;j++)line3(sampled(path[j-1],path[j],14),INK.amber,1.6,[5,5],.9);const end=project(path.at(-1));if(visible(path.at(-1))){ctx.strokeStyle=INK.amber;ctx.lineWidth=1;ctx.beginPath();ctx.arc(end.x,end.y,6,0,tau);ctx.stroke();}}
  const relay=allShips.find(s=>s.id===v.relayId)||allShips.find(s=>s.cls==='TapeHull')||allShips[0];
  if(c.showLinks!==false&&relay){
   for(const s of allShips.filter(s=>s.cls==='OpticalLink')){
    const linked=s.linked!==false,segments=sampled(relay.pos,s.pos,40);
    line3(segments,linked?INK.teal:INK.red,linked?1.2:1,linked?[]:[4,5],linked?.48:.63);
    if(!linked&&(s.id===c.selected||!c.selected)){
     const mid=mix(relay.pos,s.pos,.5);if(visible(mid)){const q=project(mid);ctx.strokeStyle=INK.red;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(q.x-4,q.y-4);ctx.lineTo(q.x+4,q.y+4);ctx.moveTo(q.x+4,q.y-4);ctx.lineTo(q.x-4,q.y+4);ctx.stroke();}
    }
   }
  }
  // Public contacts and uncertain echoes are rendered differently. No enemy truth enters here.
  for(const e of enemies){
   if(!visible(e.pos))continue;const q=project(e.pos);if(q.depth>=1)continue;
   ctx.save();ctx.strokeStyle=INK.magenta;ctx.fillStyle=INK.magenta;
   if(e.visibility==='echo'){
    const radius=Math.max(14,Math.min(48,(e.radius||7)*UNIT*cam.focal/hypot(...sub(toGL(e.pos),cam.eye))));
    ctx.globalAlpha=.62;ctx.setLineDash([2,5]);ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(q.x,q.y,radius,radius*.76,-.25,0,tau);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=.55;ctx.font='9px "DM Mono",monospace';ctx.textAlign='center';ctx.fillText('ECHO',q.x,q.y+radius*.76+12);
   }else{
    ctx.globalAlpha=.82;const r=13;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(q.x-r,q.y-7);ctx.lineTo(q.x-r,q.y-r);ctx.lineTo(q.x-7,q.y-r);ctx.moveTo(q.x+7,q.y+r);ctx.lineTo(q.x+r,q.y+r);ctx.lineTo(q.x+r,q.y+7);ctx.stroke();
    ctx.font='9px "DM Mono",monospace';ctx.textAlign='center';ctx.fillText(e.id||'CONTACT',q.x,q.y+25);
   }
   ctx.restore();
  }
  for(const s of allShips){
   if(!visible(s.pos))continue;const p=project(s.pos);if(p.depth>=1||p.x<0||p.x>cssW||p.y<0||p.y>cssH)continue;
   const chosen=s.id===c.selected;shipPicks.push({id:s.id,x:p.x,y:p.y,radius:27,p:s.pos});
   ctx.save();ctx.strokeStyle=chosen?INK.amber:INK.teal;ctx.globalAlpha=chosen?1:.85;ctx.lineWidth=chosen?1.7:1;
   if(chosen){ctx.beginPath();ctx.arc(p.x,p.y,19,-.35,2.22);ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,19,2.79,5.36);ctx.stroke();}
   else{ctx.beginPath();ctx.arc(p.x,p.y,13,-.4,.6);ctx.stroke();}
   const full=s.maxHp||(s.cls==='OpticalLink'?4:6),hp=Math.max(0,Math.min(1,s.hp/full));
   ctx.fillStyle='rgba(10,17,22,.8)';ctx.fillRect(p.x-14,p.y+18,28,2);ctx.fillStyle=hp>.4?INK.teal:INK.ochre;ctx.fillRect(p.x-14,p.y+18,28*hp,2);
   ctx.font=(chosen?'500 ':'')+'10px "DM Mono",monospace';ctx.textAlign='center';ctx.fillStyle=chosen?INK.paper:INK.teal;ctx.fillText(s.id,p.x,p.y+32);
   if(s.linked===false){ctx.fillStyle=INK.red;ctx.beginPath();ctx.arc(p.x+17,p.y-14,2.5,0,tau);ctx.fill();}
   ctx.restore();
  }
  for(const shot of v.shots||[]){const age=shot.age??(time-(shot.time??shot.t??time));if(age>.45||age<0)continue;line3(sampled(shot.a||shot.from,shot.b||shot.to,40),shot.hit===false?INK.ochre:INK.paper,shot.hit===false?1:1.8,[],1-age/.45);}
  for(const fx of v.effects||[]){const age=fx.age??(time-(fx.time??time));if(age>1.1||!visible(fx.pos))continue;const p=project(fx.pos);ctx.save();ctx.globalAlpha=Math.max(0,1-age/1.1);ctx.strokeStyle=fx.type==='flank'?INK.amber:INK.ochre;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x,p.y,4+age*31,0,tau);ctx.stroke();for(let k=0;k<8;k++){const a=k*tau/8+age*.8,r=7+age*32;ctx.beginPath();ctx.moveTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r);ctx.lineTo(p.x+Math.cos(a)*(r+6),p.y+Math.sin(a)*(r+6));ctx.stroke();}ctx.restore();}
  lastCam={cam,project,visible,front,view:v,camera:c};
  return {stations:stationPicks,ships:shipPicks,project:p=>{const q=project(p);return {...q,visible:visible(p)};},visible,mode,deckRadius:RADII[d],cameraEye:cam.realEye};
 }
 function drawFallback(v,c,cam,project,visible,ships,enemies){
   ctx.fillStyle='#11131d';ctx.fillRect(0,0,cssW,cssH);let grad=ctx.createRadialGradient(cssW*.65,cssH*.4,0,cssW*.5,cssH*.5,cssW);grad.addColorStop(0,'#232631');grad.addColorStop(1,'#11131d');ctx.fillStyle=grad;ctx.fillRect(0,0,cssW,cssH);
   if(fallbackSky){const a=cssW/cssH,sw=Math.min(a/1.777,1)*.704*fallbackSky.width,sh=Math.min(1.777/a,1)*.704*fallbackSky.height;ctx.drawImage(fallbackSky,.384*fallbackSky.width-sw/2,.422*fallbackSky.height-sh/2,sw,sh,0,0,cssW,cssH);ctx.fillStyle='rgba(10,16,24,.2)';ctx.fillRect(0,0,cssW,cssH);}
   for(let i=0;i<96;i++){const x=((i*197.53)%997)/997*cssW,y=((i*314.17)%991)/991*cssH;ctx.globalAlpha=.15+(i%7)*.06;ctx.fillStyle=i%9?'#eadec6':'#cf743a';ctx.fillRect(x,y,i%6?1:1.5,i%6?1:1.5);}ctx.globalAlpha=1;
   const centre=project([0,0,0]),right=norm(cross([0,1,0],cam.realEye)),edge=project(scale(right,10)),radius=Math.hypot(edge.x-centre.x,edge.y-centre.y);
   if(fallbackAtlas){const col=((Math.round((c.yaw||0)/(Math.PI/4))%8)+8)%8,diam=radius*2/.785;ctx.drawImage(fallbackAtlas,col*192,4*192,192,192,centre.x-diam/2,centre.y-diam/2,diam,diam);}
   else{
   ctx.save();ctx.beginPath();ctx.arc(centre.x,centre.y,radius,0,tau);ctx.clip();const moon=ctx.createRadialGradient(centre.x-radius*.5,centre.y-radius*.5,1,centre.x,centre.y,radius*1.18);moon.addColorStop(0,'#c3c2b8');moon.addColorStop(.4,'#929e9e');moon.addColorStop(.72,'#4b636d');moon.addColorStop(1,'#15222c');ctx.fillStyle=moon;ctx.fillRect(centre.x-radius,centre.y-radius,2*radius,2*radius);
   ctx.strokeStyle='rgba(37,62,77,.26)';ctx.lineWidth=.8;for(let j=0;j<45;j++){let y=centre.y-radius+2*radius*j/44;ctx.beginPath();for(let k=0;k<48;k++){let x=centre.x-radius+2*radius*k/47,yy=y+Math.sin(k*.6+j)*radius*.035+Math.cos(k*.3-j*.8)*radius*.07;k?ctx.lineTo(x,yy):ctx.moveTo(x,yy);}ctx.stroke();}ctx.restore();
   }
   const ordered=[...ships.map(s=>({...s,alien:false})),...enemies.filter(e=>e.visibility==='contact').map(e=>({...e,alien:true}))].sort((a,b)=>project(b.pos).depth-project(a.pos).depth);
   for(const s of ordered){if(!visible(s.pos))continue;const p=project(s.pos);
    if(fallbackAtlas){const vel=asVec(s.vel),forward=hypot(...vel)>.1?norm(vel):norm(cross([0,1,0],norm(s.pos))),az=Math.atan2(forward[0],forward[2]);const col=((Math.round(((c.yaw||0)-az)/(Math.PI/4))%8)+8)%8,row=s.alien?3:s.cls==='OpticalLink'?1:s.id===(v.relayId||ships[0]?.id)?2:0;const physical=s.alien?6.2:s.cls==='OpticalLink'?6:7.5,box=Math.max(21,Math.min(72,physical*UNIT*cam.focal/hypot(...sub(toGL(s.pos),cam.eye))/.8));ctx.drawImage(fallbackAtlas,col*192,row*192,192,192,p.x-box/2,p.y-box/2,box,box);continue;}
    const f=project(add(s.pos,s.vel||[0,0,1])),ang=Math.atan2(f.y-p.y,f.x-p.x)+Math.PI/2;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(ang);ctx.strokeStyle=s.alien?'#be89ff':'#a8b9af';ctx.fillStyle=s.alien?'#302137':'#6d807c';ctx.lineWidth=1;
    if(s.alien){ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(5,2);ctx.lineTo(1,11);ctx.lineTo(-4,2);ctx.closePath();ctx.fill();ctx.stroke();for(let a of [-1,1]){ctx.beginPath();ctx.moveTo(a*3,-4);ctx.lineTo(a*11,-9);ctx.lineTo(a*14,1);ctx.moveTo(a*2,4);ctx.lineTo(a*9,12);ctx.stroke();}}
    else{ctx.fillStyle='#d6c9aa';ctx.beginPath();ctx.ellipse(0,0,3.6,12,0,0,tau);ctx.fill();ctx.stroke();ctx.fillStyle='#2f7274';ctx.fillRect(-9,-4,6,12);ctx.fillRect(3,-4,6,12);ctx.strokeRect(-9,-4,6,12);ctx.strokeRect(3,-4,6,12);ctx.fillStyle='#cf743a';ctx.fillRect(-3,5,6,2);ctx.fillStyle='#e5aa56';ctx.beginPath();ctx.arc(0,-9,1.5,0,tau);ctx.fill();}ctx.restore();}
 }
 function pickStation(x,y,picks,maxDistance=30){let best=null,bd=maxDistance;for(const st of picks?.stations||[]){if(!st.visible)continue;const d=Math.hypot(x-st.x,y-st.y);if(d<bd){bd=d;best=st;}}return best;}
 function pickShip(x,y,picks,maxDistance=29){let best=null,bd=maxDistance;for(const s of picks?.ships||[]){const d=Math.hypot(x-s.x,y-s.y);if(d<bd){bd=d;best=s;}}return best;}
 function dispose(){disposed=true;if(gl){const ext=gl.getExtension('WEBGL_lose_context');ext?.loseContext();}assets=[];}
 return {render,resize,pickStation,pickShip,dispose,mode,error,fallback:fallbackAtlas?'raster':'vector',stationCount:168};
}
root.OrbitPolarRender={create};
})(typeof window!=='undefined'?window:globalThis);
