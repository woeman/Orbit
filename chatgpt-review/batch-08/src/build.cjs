const fs=require('fs'),zlib=require('zlib'),path=require('path')
process.chdir(path.join(__dirname,'..'))
const read=f=>fs.readFileSync('src/'+f,'utf8')
const faces=[['DMMono','DMMono_400Regular'],['DMSans','DMSans_400Regular'],['Barlow','BarlowCondensed_700Bold']]
const fonts=faces.map(([name,file],j)=>'@font-face{font-family:'+name+';font-weight:'+(j===2?700:400)+';src:url(data:font/woff;base64,'+fs.readFileSync('src/'+file+'.woff').toString('base64')+') format("woff")}').join('\n')+'\n/*'+read('Font-licences.txt')+'*/'
let modules=['galaxy','saturn','strategy','chart','audio','app'].map(f=>read(f+'.js')).join('\n')
if(/<\/script/i.test(modules))throw Error('Unsafe script')
function build(path,child,hosted=false){
 const body=hosted?modules.replace('frame.srcdoc=childPage','frame.src=childPage'):modules
 const script='const childPage='+JSON.stringify(child).replace(/</g,'\\u003c')+';\n'+body
 new Function(script)
 const html=read('frame.html').replace('@@FONT',()=>fonts).replace('@@JS',()=>script)
 fs.writeFileSync(path,html);console.log(path,Buffer.byteLength(html))
}
fs.mkdirSync('dist',{recursive:true})
build('Orbit-Saturn-Veil.html','')
fs.copyFileSync('Orbit-Saturn-Veil.html','dist/Orbit-Saturn-Veil.html')
if(process.argv[2])build('dist/Orbit-Saturn-to-Umbra.html',fs.readFileSync(process.argv[2],'utf8'))

build('Orbit-Saturn-to-Umbra.html','../batch-09/Orbit-Umbra-Circuit.html',true)
