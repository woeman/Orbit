'use strict';
// Raster fallback ships, rendered from the same current GLB assets as WebGL.
// Alpha comes from the renderer's depth attachment, not chroma keying.
// Rows: Freighter, Interceptor, Relay, Tick, Enceladus; eight equally spaced camera azimuths.
const fs=require('fs'),path=require('path'),cp=require('child_process'),os=require('os');
const root=path.resolve(__dirname,'../../..'),base=path.join(root,'chatgpt-review/batch-10');
const mods=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const C=mods?require(path.join(mods,'@napi-rs/canvas')):require('@napi-rs/canvas');
const {createCanvas,ImageData,loadImage}=C;
const binary=path.join(os.tmpdir(),'orbit-polar-egl.node');
if(!fs.existsSync(binary))cp.execFileSync('g++',['-std=c++17','-O3','-fPIC','-shared',path.join(base,'src/egl.cpp'),'-o',binary,'-l:libEGL.so.1','-l:libGLESv2.so.2']);
const mod={exports:{}};new Function('require','module','exports',fs.readFileSync(path.join(base,'src/egl.cjs'),'utf8'))(id=>require(id==='./egl.node'?binary:id),mod,mod.exports);
const size=192,gl=mod.exports(size,size),source=fs.readFileSync(path.join(__dirname,'../src/render.js'),'utf8');
let core=source.slice(source.indexOf('async function readAsset'),source.indexOf('const UNIT='));
core=core.replace('c=vec4(col+(grain-.5)*.015,1.);','c=vec4(col+(grain-.5)*.015,1.-step(.99999,texture(depth,tc).r));');
const {readAsset,makeGraphics,model,camera,tr}=new Function(core+';return {readAsset,makeGraphics,model,camera,tr};')();
const R=makeGraphics(gl),atlas=createCanvas(size*8,size*5),ctx=atlas.getContext('2d'),frame=createCanvas(size,size),fg=frame.getContext('2d');
async function texture(bytes){const img=await loadImage(Buffer.from(bytes)),c=createCanvas(img.width,img.height),g=c.getContext('2d');g.drawImage(img,0,0);return R.tex(img.width,img.height,g.getImageData(0,0,img.width,img.height).data);}
(async()=>{const A=[],names=['Freighter','Interceptor','Relay','Tick'],idxs=[0,5,6,7],white=R.tex(1,1,new Uint8Array([10,12,17,0]));
 for(let row=0;row<names.length;row++){
  const b=fs.readFileSync(path.join(base,'models',names[row]+'.glb')),idx=idxs[row];A[idx]=await readAsset(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),texture,R.mesh);
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];A[idx].pose(0,(m,mat)=>{for(const x of m.bounds.map(b=>b[0]))for(const y of m.bounds.map(b=>b[1]))for(const z of m.bounds.map(b=>b[2])){const p=tr(mat,[x,y,z]);for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j]);}}});
  const scale=3.6/Math.max(...hi.map((v,j)=>v-lo[j])),center=lo.map((v,j)=>(v+hi[j])*.5),pos=center.map(v=>-v*scale);
  for(let angle=0;angle<8;angle++){
   const yaw=angle*Math.PI/4,dir=[Math.sin(yaw)*Math.cos(.44),Math.sin(.44),Math.cos(yaw)*Math.cos(.44)],cam=camera(dir,[0,0,0],9,1,0,0,.53);
   const S={w:size,h:size,aspect:1,i:idx,t:0,cam,ships:[{id:idx,pos,sc:scale,time:0,mat:model(pos,scale,0,0,0)}],board:false,shell:false,decks:[],yaw};R.frame(S,A,white);
   const raw=gl.read();fg.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset,raw.length),size,size),0,0);ctx.drawImage(frame,angle*size,row*size);
  }
  console.error('Rendered',names[row]);
 }
 for(let angle=0;angle<8;angle++){const yaw=angle*Math.PI/4,dir=[Math.sin(yaw)*Math.cos(.44),Math.sin(.44),Math.cos(yaw)*Math.cos(.44)],cam=camera(dir,[0,0,0],10.8,1,0,0,.53);R.frame({w:size,h:size,aspect:1,i:9,t:0,cam,ships:[],board:true,shell:true,decks:[],yaw},A,white);const raw=gl.read();fg.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset,raw.length),size,size),0,0);ctx.drawImage(frame,angle*size,4*size);}
 const out=path.join(__dirname,'../src/fleet-fallback.png');const png=atlas.toBuffer('image/png');fs.writeFileSync(out,png);fs.writeFileSync(out.replace(/\.png$/,'.json'),JSON.stringify({mime:'image/png',tile:192,columns:8,rows:['Freighter','Interceptor','Relay','Tick','Enceladus'],data:png.toString('base64')})+'\n');console.error(out);
})().catch(e=>{console.error(e);process.exitCode=1});
