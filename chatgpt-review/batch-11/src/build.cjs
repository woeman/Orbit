const fs=require('fs'),zlib=require('zlib'),path=require('path')
process.chdir(path.join(__dirname,'..'))
const read=f=>fs.readFileSync('src/'+f,'utf8')
const abc=Array.from({length:94},(_,k)=>String.fromCharCode(k+33)).filter(c=>![34,39,60,62,92,96,38,36,47].includes(c.charCodeAt(0))).join('')
function pack(f){
 let b=zlib.gzipSync(fs.readFileSync(f),{level:9}),n=b.length
 b=Buffer.concat([b,Buffer.alloc((4-n%4)%4)])
 const encoded=Buffer.alloc(b.length/4*5)
 for(let i=0,j=0;i<b.length;i+=4,j+=5){
  let x=b.readUInt32BE(i)
  for(let k=4;k>=0;k--){encoded[j+k]=abc.charCodeAt(x%85);x=Math.floor(x/85)}
 }
 return [n,encoded.toString('ascii')]
}
const faces=[['DMMono','DMMono_400Regular'],['DMSans','DMSans_400Regular'],['Barlow','BarlowCondensed_700Bold']]
const fonts=faces.map(([name,file],j)=>'@font-face{font-family:'+name+';font-weight:'+(j===2?700:400)+';src:url(data:font/woff;base64,'+fs.readFileSync('src/'+file+'.woff').toString('base64')+') format("woff")}').join('\n')+'\n/*'+read('Font-licences.txt')+'*/'
const models=new Function(read('graphics.js')+';return models')()
const files=['src/dawn.jpg','src/fleet.png',...models.map(f=>'models/'+f+'.glb')]
function build(standalone){
const payload=standalone?files.map(f=>f?pack(f):null):files
const js='const abc='+JSON.stringify(abc)+',payload='+JSON.stringify(payload)+';\n'+['reader','graphics','combat','rival','game','scene','vectors','panel','galaxy','saturn','strategy','chart','mission','dock','audio','app'].map(f=>read(f+'.js')).join('\n')
if(abc.length!==85||/<\/script/i.test(js))throw Error('Unsafe script')
new Function(js)
const html=read('frame.html').replace('@@FONT',()=>fonts).replace('@@JS',()=>js)
const dest=(standalone?'dist/':'')+'Orbit-Black-Wake.html'
fs.writeFileSync(dest,html);console.log(dest,Buffer.byteLength(html))
}
fs.mkdirSync('dist',{recursive:true});build(false);build(true)
