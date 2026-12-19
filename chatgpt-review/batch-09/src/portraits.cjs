// Generate the manifest portraits from the same meshes and materials as the board.
const fs=require('fs'),sharp=require('sharp'),egl=require('./egl.cjs')
const {ImageData,createCanvas}=require('@napi-rs/canvas')
process.chdir(require('path').resolve(__dirname,'..'))
let code=['reader','graphics'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')
code=code.replace(/c=vec4\(col\+\(grain-.+?;/,'c=vec4(col,texture(depth,tc).r<.99997?1.:0.);')
const {models,makeGraphics,model,readAsset,camera,eyeDir}=new Function(code+';return {models,makeGraphics,model,readAsset,camera,eyeDir}')()
;(async()=>{
let w=576,h=336,c=createCanvas(w,h*8),g=c.getContext('2d'),gl=egl(w,h),R=makeGraphics(gl),A=[]
async function texture(bytes){let {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});return R.tex(info.width,info.height,new Uint8Array(data))}
let dawn=await texture('src/dawn.jpg')
for(let [j,id] of [0,1,6,5,3,4,7,8].entries()){
 let b=fs.readFileSync('models/'+models[id]+'.glb')
 A[id]=await readAsset(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),texture,R.mesh)
 let mat=model([0,0,0],1,j>4?-1.0:1.06,j===2?.12:0,j===3?-.32:0)
 let cam=camera(eyeDir(0,[.44,.46,.22,.56,.82,.22,.49,.4][j]),[0,[0,0,-.16,-.06,0,.22,-.24,-.36][j],0],[8.8,8.3,9.4,9.9,11.9,8.75,8.05,11.2][j],w/h)
 R.frame({w,h,cam,aspect:w/h,t:1,yaw:0,board:false,i:id,ships:[{id,mat,time:[.1,.2,3.9,3.3,3.8,2.4,3.5,3.7][j]}]},A,dawn)
 let raw=gl.read()
 g.putImageData(new ImageData(new Uint8ClampedArray(raw.buffer,raw.byteOffset,raw.length),w,h),0,j*h)
}
await sharp(c.toBuffer('image/png')).resize(192,896).png().toFile('src/fleet.png')
})().catch(e=>{console.error(e);process.exit(1)})
