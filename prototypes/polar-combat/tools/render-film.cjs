'use strict';
// Deterministic native capture of the SAME public simulation and battlefield renderer.
// The small Canvas HUD mirrors the playable DOM; it is not a browser screen recording.
// No sim state injection: this script uses only create, command, advance and view.
// Requires @napi-rs/canvas, FFmpeg, Mesa EGL/GLES, and g++.
// Usage: node tools/render-film.cjs [output.mp4] [--still=seconds] [--fps=24]
// It compiles the existing batch10 offline EGL helper into OS temp, never into Assets.
const fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),vm=require('vm');
const ROOT=path.resolve(__dirname,'../../..'),BASE=path.join(ROOT,'chatgpt-review/batch-10');
const libs=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const C=libs?require(path.join(libs,'@napi-rs/canvas')):require('@napi-rs/canvas');
const {createCanvas,ImageData,Image,Canvas,GlobalFonts,loadImage}=C;
const Sim=require('../src/sim.js');
const CSSW=390,CSSH=844,VIEW_H=536,SCALE=540/390,W=540,H=1168;
const FW=Math.round(CSSW*SCALE),FH=Math.round(VIEW_H*SCALE);
const binary=path.join(os.tmpdir(),'orbit-polar-egl.node');
if(!fs.existsSync(binary))cp.execFileSync('g++',['-std=c++17','-O3','-fPIC','-shared',path.join(BASE,'src/egl.cpp'),'-o',binary,'-l:libEGL.so.1','-l:libGLESv2.so.2']);
const mod={exports:{}};new Function('require','module','exports',fs.readFileSync(path.join(BASE,'src/egl.cjs'),'utf8'))(id=>require(id==='./egl.node'?binary:id),mod,mod.exports);const egl=mod.exports;
for(const [name,font]of [['DM','DMSans_400Regular'],['Barlow','BarlowCondensed_700Bold'],['Mono','DMMono_400Regular'],['DM Mono','DMMono_400Regular']])GlobalFonts.registerFromPath(path.join(BASE,'src',font+'.woff'),name);
const glSurfaces=new WeakMap();
function nativeCanvas(w=FW,h=FH){const c=createCanvas(w,h);c.style={};const get=c.getContext.bind(c);let cached;
 c.getContext=function(type,opts){if(type==='webgl2'){if(process.argv.includes('--force-canvas'))return null;if(!cached){cached=egl(FW,FH);glSurfaces.set(c,cached);}return cached;}const g=get(type,opts);if(type==='2d'&&!g.__orbitDraw){const draw=g.drawImage.bind(g);g.drawImage=function(img,...args){const gl=glSurfaces.get(img);if(gl){const raw=gl.read(),sg=getFor(img);sg.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset,raw.length),FW,FH),0,0);}return draw(img,...args);};g.__orbitDraw=true;}return g;};
 c.__rawContext=get;return c;}
function getFor(c){return c.__rawContext('2d');}
global.window=global;global.HTMLImageElement=Image;global.HTMLCanvasElement=Canvas;global.ImageBitmap=Image;global.Image=Image;
global.document={createElement:tag=>{if(tag!=='canvas')throw Error('Unexpected DOM element '+tag);return nativeCanvas();}};
global.createImageBitmap=async blob=>loadImage(Buffer.from(await blob.arrayBuffer()));
vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../src/render.js'),'utf8'),{filename:'render.js'});
const ink={paper:'#eadec6',muted:'#a29b91',amber:'#e5aa56',teal:'#63b4ae',red:'#d45252',line:'#514b45',panel:'#1d1d22'};
const output=path.resolve(process.argv.find(x=>x.endsWith('.mp4'))||path.join(__dirname,'../proof/Orbit-Polar-Silence.mp4'));
const fps=+(process.argv.find(x=>x.startsWith('--fps='))?.split('=')[1]||24),still=process.argv.find(x=>x.startsWith('--still='));
const stages=[
 {at:.8,kind:'place',text:'MOON BLOCKS THE OPTICAL LINK'},
 {at:2.7,kind:'undo',text:'RESTORE THE LINK'},
 {at:3,kind:'formation',value:'pincer',text:'POLAR PINCER'},
 {at:4,kind:'deck',value:3,text:'42 STATIONS / FOUR DECKS'},
 {at:6,kind:'resume',text:'NORTH CROWN → FAR'},
 {at:12,kind:'pause',text:'PAUSED / THE CLOCK HOLDS'},
 {at:17,kind:'resume',text:'THE FLANK COSTS TIME'},
 {at:30,kind:'reset',text:'SAME SEED / EQUATOR PICKET'},
 {at:32,kind:'resume',text:'FORMATION CHANGES THE OUTCOME'},
 ];
function makeRun(){const sim=Sim.create(2240);return{sim,at:0,stage:0,deck:1,selected:'OL-1',overview:false};}
function apply(run,a){if(a.kind==='place'){run.sim.command('place',{shipId:'OL-1',stationId:'d0:180:0'});run.deck=0;}if(a.kind==='undo'){run.sim.command('undo');run.deck=1;}if(a.kind==='formation')run.sim.command('formation',{name:a.value});if(a.kind==='deck')run.deck=a.value;if(a.kind==='resume'){run.sim.command('resume');run.sim.command('speed',{value:2});}if(a.kind==='pause')run.sim.command('pause');if(a.kind==='reset'){run.sim.reset({seed:2240,formation:'picket'});run.deck=1;run.sim.command('speed',{value:2});}}
function advance(run,t){while(run.at<t-1e-8){const next=Math.min(t,run.at+1/120,stages[run.stage]?.at??Infinity);if(next>run.at)run.sim.advance(next-run.at);run.at=next;if(stages[run.stage]&&run.at>=stages[run.stage].at-1e-8)apply(run,stages[run.stage++]);}}
function camAt(t,run){let yaw=.9,pitch=.32,overview=false,deck=run.deck,zoom=.94;
 if(t<6){yaw=.9+.17*Math.sin(t*.3);pitch=.32+.12*Math.sin(t*.5);if(t>=.8&&t<2.7){yaw=4.2;pitch=.25;}}
 else if(t<12){yaw=1.04-(t-6)*.022;pitch=.5;}
 else if(t<17){yaw=.91+(t-12)*.66;pitch=.5-.22*Math.sin((t-12)*Math.PI/5);overview=true;zoom=.96;}
 else if(t<25){yaw=.91+5*.66-(t-17)*.22;pitch=.42;}
 else if(t<30){yaw=2.45+(t-25)*.12;pitch=.49;overview=true;}
 else{yaw=.9+.06*(t-30);pitch=.28;zoom=.9;}
 return {yaw,pitch,overview,deck,zoom,selected:run.selected,showLinks:true};}
function rounded(g,x,y,w,h,r,fill,stroke){g.beginPath();g.roundRect(x,y,w,h,r);if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke();}}
function text(g,str,x,y,size=11,color=ink.paper,font='Mono',align='left'){g.font=`${size}px "${font}"`;g.fillStyle=color;g.textAlign=align;g.fillText(str,x,y);}
function hud(g,v,cam,t){g.save();g.scale(SCALE,SCALE);g.fillStyle='#16121b';g.fillRect(0,0,CSSW,115);g.fillStyle='#1e1d24';g.fillRect(0,651,CSSW,193);g.strokeStyle=ink.line;g.lineWidth=1;g.beginPath();g.moveTo(0,60);g.lineTo(390,60);g.moveTo(0,115);g.lineTo(390,115);g.moveTo(0,651);g.lineTo(390,651);g.stroke();
 text(g,'ORBIT',13,39,31,ink.paper,'Barlow');text(g,'POLAR SILENCE',102,34,9,ink.paper);
 text(g,String(Math.floor(v.time/60)).padStart(2,'0')+':'+String(Math.floor(v.time%60)).padStart(2,'0'),247,34,11,ink.amber,'Mono','right');
 rounded(g,262,8,114,44,4,v.paused?ink.amber:'#242129',v.paused?ink.amber:'#977246');text(g,v.paused?'Play  Resume':'II  Pause',319,35,12,v.paused?'#241e1a':ink.amber,'DM','center');
 const widths=[70,87,72,72];let x=11;for(let i=0;i<4;i++){rounded(g,x,65,widths[i],44,4,cam.deck===i?'#3b3228':'#24242a',cam.deck===i?'#a17b4a':'#38363a');text(g,Sim.DECKS[i].name,x+widths[i]/2-7,91,10,cam.deck===i?ink.amber:ink.paper,'DM','center');text(g,String(Sim.DECKS[i].radius),x+widths[i]-6,91,8,ink.muted,'Mono','right');x+=widths[i]+5;}rounded(g,335,65,44,44,4,cam.overview?'#3b3228':'#24242a','#514b45');g.strokeStyle=cam.overview?ink.amber:ink.paper;g.lineWidth=1.2;for(const r of [5,11]){g.beginPath();g.arc(357,87,r,0,Math.PI*2);g.stroke();}
 text(g,'KEEP THE DOCK UNSEEN',16,140,8,ink.muted);text(g,'STOP THE SCOUTS',16,164,22,ink.paper,'Barlow');text(g,`${v.metrics.kills} / 3 intercepted`,16,183,9,ink.teal);text(g,`${v.metrics.escapes} escaped`,144,183,9,ink.muted);text(g,v.result?v.result.toUpperCase():v.paused?'PAUSED':'LIVE',373,141,9,ink.amber,'Mono','right');text(g,v.started?'Orders available':'Formation editable',373,158,8,ink.muted,'Mono','right');
 text(g,`${Sim.DECKS[cam.deck].name.toUpperCase()} / 42 STATIONS`,16,628,8,ink.muted);text(g,'DRAG TO ORBIT · PINCH TO ZOOM',16,641,8,ink.muted);
 const latest=stages.filter(s=>s.at<=t).at(-1);let msg=latest?.text||'SELECT A HULL. TAP A STATION.';if(v.result)msg=v.result==='won'?'SIGNAL STOPPED / THREE INTERCEPTED':'SIGNAL LOST / A SCOUT ESCAPED';
 rounded(g,72,599,246,22,3,'#211f27e8','#625343');text(g,msg,195,613,8,ink.paper,'Mono','center');
 let sx=11;for(const s of v.ships){rounded(g,sx,661,69.6,47,4,s.id===cam.selected?'#38312a':'#202127',s.id===cam.selected?'#a17b4a':'#38363a');text(g,s.id,sx+34.8,678,10,s.id===cam.selected?ink.amber:ink.paper,'Mono','center');text(g,s.hp<=0?'LOST':s.cls==='OpticalLink'?'INTERCEPTOR':'TAPE HULL',sx+34.8,693,7,ink.muted,'Mono','center');g.fillStyle='#414247';g.fillRect(sx+5,702,59.6,2);g.fillStyle=ink.teal;g.fillRect(sx+5,702,59.6*s.hp/s.maxHp,2);sx+=74.6;}
 const selected=v.ships.find(s=>s.id===cam.selected);text(g,cam.selected,13,727,10,ink.amber);text(g,selected?.linked===false?'LINK BLOCKED':'OPTICAL LINK',377,727,9,selected?.linked===false?ink.red:ink.teal,'Mono','right');
 sx=11;const orders=[['◇','Hold','Hold'],['↗','North','FlankNorth'],['↘','South','FlankSouth'],['⌖','Hunt','Intercept']];for(const [symbol,label,order]of orders){rounded(g,sx,739,88.25,44,4,selected?.order===order?'#3b3228':'#24242a',selected?.order===order?'#a17b4a':'#38363a');text(g,symbol+' '+label,sx+44.1,766,11,selected?.order===order?ink.amber:ink.paper,'DM','center');sx+=93.25;}
 const buts=[['Formation',11,131],[(v.speed||1)+'×',147,44],['Reset',196,81],['♪',282,44],['?',331,44]];for(const [label,x,w]of buts){rounded(g,x,791,w,44,4,'#24242a','#38363a');text(g,label,x+w/2,818,10,ink.paper,'Mono','center');}
 if(v.result&&t<30){rounded(g,58,279,274,174,5,'#28262dec','#8c7356');text(g,'ENCOUNTER COMPLETE',78,309,9,ink.muted);text(g,v.result==='won'?'Signal stopped.':'Signal lost.',78,345,31,ink.paper,'Barlow');text(g,`${v.metrics.kills} INTERCEPTED    ${v.metrics.escapes} ESCAPED`,78,377,10,ink.teal);text(g,'SAME SEED. ANOTHER FORMATION.',78,411,9,ink.muted);}
 g.restore();}
(async()=>{const stage=nativeCanvas(FW,FH),final=nativeCanvas(W,H),g=final.getContext('2d');const source={};for(const name of ['Freighter','Interceptor','Relay','Tick'])source[name]=fs.readFileSync(path.join(BASE,'models',name+'.glb'));source.sky=fs.readFileSync(path.join(BASE,'src/dawn.jpg'));source.fallback=JSON.parse(fs.readFileSync(path.join(__dirname,'../src/fleet-fallback.json'),'utf8')).data;const renderer=await OrbitPolarRender.create(stage,source);if(renderer.mode!=='webgl'&&!process.argv.includes('--force-canvas'))throw Error('WebGL renderer unavailable: '+renderer.error);renderer.resize(CSSW,VIEW_H,SCALE);console.error('Native renderer:',renderer.mode,FW,FH);
 fs.mkdirSync(path.dirname(output),{recursive:true});const run=makeRun();
 function renderAt(t){advance(run,t);const v=run.sim.view(),cam=camAt(t,run);renderer.render(v,cam);g.setTransform(1,0,0,1,0,0);g.fillStyle='#16121b';g.fillRect(0,0,W,H);g.drawImage(stage,0,Math.round(115*SCALE),FW,FH);hud(g,v,cam,t);return{v,cam};}
 if(still){const t=+still.split('=')[1];const data=renderAt(t);const out=output.replace(/\.mp4$/,'.png');fs.writeFileSync(out,final.toBuffer('image/png'));fs.writeFileSync(out.replace('.png','.json'),JSON.stringify({capture:'native public simulation + battlefield renderer; canvas HUD replica',time:t,...data},null,2));console.error(out);return;}
 const ff=cp.spawn('ffmpeg',['-loglevel','error','-nostats','-y','-f','rawvideo','-pixel_format','rgba','-video_size',`${W}x${H}`,'-framerate',String(fps),'-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',output],{stdio:['pipe','ignore','inherit']});
 const duration=44;let last;
 for(let i=0;i<duration*fps;i++){last=renderAt(i/fps);const data=g.getImageData(0,0,W,H).data;if(!ff.stdin.write(Buffer.from(data.buffer,data.byteOffset,data.byteLength)))await new Promise(resolve=>ff.stdin.once('drain',resolve));if(i%(fps*5)===0)console.error('Frame',i,'wall',i/fps,'sim',last.v.time,last.v.metrics);}
 ff.stdin.end();await new Promise((resolve,reject)=>{ff.on('close',n=>n?reject(Error('ffmpeg exit '+n)):resolve());ff.on('error',reject);});
 fs.writeFileSync(output.replace(/\.mp4$/,'.json'),JSON.stringify({capture:'native public simulation + battlefield renderer; canvas HUD replica',seed:2240,duration,fps,stages,finalView:last.v,commandLog:run.sim.commandLog()},null,2));console.error('Saved',output);
})().catch(e=>{console.error(e);process.exitCode=1});
