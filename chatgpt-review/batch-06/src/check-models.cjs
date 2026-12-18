// Run node src/check-models.cjs for the fleet, or append names such as Tick Remora.
'use strict'
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const sharp = require('sharp')
const readAsset = new Function(fs.readFileSync(path.join(__dirname,'reader.js'),'utf8')+'\nreturn readAsset')()
const fleet = ['Interceptor','Relay','Tick','Listener','Freighter','Tanker','Drone','Neural-Swarm','Remora']

async function check(name) {
  const file = /\.glb$/i.test(name) ? name : name+'.glb'
  const source = path.basename(file) === file ? path.join(__dirname,'../models',file) : file
  const bytes = fs.readFileSync(source)
  const meta = JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)))
  assert(meta.buffers.length===1 && !('uri' in meta.buffers[0]), 'Expected one embedded binary buffer')
  const images = meta.images || []
  assert(images.every(im => !('uri' in im) && Number.isInteger(im.bufferView)), 'External image')
  assert((meta.textures || []).every(tex => images[tex.source]), 'Invalid texture source')
  assert(meta.animations?.length===1, 'Expected one clip')
  async function texture(view, mime) {
    const image = sharp(view,{failOn:'warning'})
    const {format,width,height} = await image.metadata()
    assert('image/'+format===mime && width>0 && height>0, 'Invalid image data or MIME type')
    await image.raw().toBuffer()
    return true
  }
  function mesh(attrs,material) {
    const pos = attrs.POSITION
    assert(pos.length>0 && pos.length%9===0, 'Invalid triangle count')
    for (const [key,values] of Object.entries(attrs)) assert(values.every(Number.isFinite),'Invalid '+key)
    if (material.texture) assert(attrs.TEXCOORD_0, 'Missing texture coordinates')
    return {attrs, triangles:pos.length/9}
  }
  const asset = await readAsset(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),texture,mesh)
  assert(Math.abs(asset.duration-6)<1e-5, 'Unexpected duration '+asset.duration)
  const start = []
  let motion=0, seam=0, triangles=0
  for (let f=0; f<=144; f++) {
    let calls=0
    asset.pose(f/24,(part,m,w)=>{
      const i = calls++
      assert(m.length===16 && w.length===3 && m.every(Number.isFinite) && w.every(Number.isFinite),'Invalid transform at frame '+f)
      // Sample three actual vertices after morphing and applying the world matrix.
      const a = part.attrs, points=[]
      for (const j of [0,3*Math.floor(a.POSITION.length/6),a.POSITION.length-3]) {
        const v = [0,1,2].map(k=>w.reduce((x,weight,n)=>x+weight*(a['POSITION_'+n]?.[j+k]??0),a.POSITION[j+k]))
        for(let k=0;k<3;k++) points.push(m[k]*v[0]+m[k+4]*v[1]+m[k+8]*v[2]+m[k+12])
      }
      assert(points.every(Number.isFinite),'Invalid world position')
      if(!f) { start.push({matrix:[...m,...w],points}); triangles+=part.triangles }
      else if(f===144) [...m,...w].forEach((x,k)=>{seam=Math.max(seam,Math.abs(x-start[i].matrix[k]))})
      else points.forEach((x,k)=>{motion=Math.max(motion,Math.abs(x-start[i].points[k]))})
    })
    assert(calls>0 && calls===start.length,'Inconsistent drawable count')
  }
  assert(motion>1e-5,'No vertex movement')
  assert(seam<1e-4,'Loop endpoint mismatch '+seam)
  return {model:path.basename(file),MiB:+(bytes.length/1048576).toFixed(2),images:images.length,
    triangles,draws:start.length,seconds:asset.duration,travel:+motion.toPrecision(4),seam:+seam.toPrecision(3)}
}
;(async()=>{
  const rows=[]
  for(const name of process.argv.length>2?process.argv.slice(2):fleet){
    try { rows.push(await check(name)) }
    catch(error) { console.error(name,error.message); process.exitCode=1 }
  }
  console.table(rows)
})()
