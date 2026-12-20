'use strict';
const fs=require('node:fs'),p=require('node:path');
let html=fs.readFileSync(p.join(__dirname,'index.html'),'utf8');
for(const f of ['sim.js','render.js','app.js']){
 const id=f==='sim.js'?' id="simulation"':'';
 html=html.replace(`<script${id} src="${f}"></script>`,()=>`<script${id}>${fs.readFileSync(p.join(__dirname,f),'utf8')}</script>`);
}
fs.writeFileSync(p.join(__dirname,'standalone.html'),html);
console.log('Built offline standalone.html');
