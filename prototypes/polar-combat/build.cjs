const fs=require('fs'),path=require('path');
const here=__dirname,root=path.resolve(here,'../..'),assets=path.join(root,'chatgpt-review/batch-10');
const text=p=>fs.readFileSync(p,'utf8'),b64=p=>fs.readFileSync(p).toString('base64');
const template=text(path.join(here,'src/frame.html'));
const fonts=[['BARLOW','BarlowCondensed_700Bold'],['DM','DMSans_400Regular'],['MONO','DMMono_400Regular']];
let html=template,hosted=template;
for(const [token,name] of fonts){html=html.replace('/*'+token+'_FONT*/',b64(path.join(assets,'src',name+'.woff')));hosted=hosted.replace('data:font/woff;base64,/*'+token+'_FONT*/','../../chatgpt-review/batch-10/src/'+name+'.woff');}
const models={};for(const name of ['Freighter','Interceptor','Relay','Tick'])models[name]=b64(path.join(assets,'models',name+'.glb'));
models.sky=b64(path.join(assets,'src/dawn.jpg'));models.fallback=JSON.parse(text(path.join(here,'src/fleet-fallback.json'))).data;
html=html.replace('/*ASSETS*/',()=> 'const ORBIT_ASSETS='+JSON.stringify(models)+';');
hosted=hosted.replace('/*ASSETS*/',()=>`const ORBIT_ASSETS=(async()=>{const root='../../chatgpt-review/batch-10/';const out={};const fallback=await fetch('src/fleet-fallback.json');if(fallback.ok)out.fallback=(await fallback.json()).data;await Promise.all(['Freighter','Interceptor','Relay','Tick'].map(async n=>{const r=await fetch(root+'models/'+n+'.glb');if(!r.ok)throw Error('Model load failed');out[n]=await r.arrayBuffer();}));const sky=await fetch(root+'src/dawn.jpg');if(!sky.ok)throw Error('Sky load failed');out.sky=new Uint8Array(await sky.arrayBuffer());return out;})();`);
for(const [token,name] of [['SIM','sim'],['RENDER','render'],['APP','app']]){html=html.replace('/*'+token+'*/',()=>text(path.join(here,'src',name+'.js')).replace(/<\/script/gi,'<\\/script'));hosted=hosted.replace('<script>/*'+token+'*/</script>','<script src="src/'+name+'.js"></script>');}
if(/\/\*(?:BARLOW_FONT|DM_FONT|MONO_FONT|ASSETS|SIM|RENDER|APP)\*\//.test(html+hosted))throw Error('Unresolved build token');
fs.writeFileSync(path.join(here,'Orbit-Polar-Silence.html'),html);fs.writeFileSync(path.join(here,'index.html'),hosted);
console.log('Built standalone '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB + hosted '+(Buffer.byteLength(hosted)/1024).toFixed(1)+' KiB.');
