// Render the two contact sheets and comparison directly from the flight scene.
const {createCanvas,loadImage} = require('@napi-rs/canvas')
const fs=require('node:fs'), {execFileSync}=require('node:child_process')
process.chdir(require('node:path').join(__dirname,'..'))
const W=1440,H=810,gap=16
const plates=[3.66,9.94,20.07,23.22], board=[32.25,44.45,48.83,54.72],end=59.5
for(const d of ['proof','dist'])fs.mkdirSync(d,{recursive:true})
for (const hold of [false,true]) {
  const times=hold?[end]:[...plates,...board,end]
  execFileSync(process.execPath,['src/film.cjs',...times.map(String)],{env:{...process.env,W,H,HOLD:hold?'1':'',CLEAN:''},stdio:'inherit'})
}
async function printSheet(name,times,columns=2) {
  const rows=Math.ceil(times.length/columns)
  let c=createCanvas(columns*(W+gap)-gap,rows*(H+gap)-gap),g=c.getContext('2d')
  g.fillStyle='#191e24';g.fillRect(0,0,c.width,c.height)
  for (let [j,t] of times.entries()) {
    let file='proof/'+(t<0?'hold':'frame')+'-'+Math.abs(t)+'.jpg'
    g.drawImage(await loadImage(file),(j%columns)*(W+gap),Math.floor(j/columns)*(H+gap))
  }
  fs.writeFileSync('dist/Orbit-'+name+'.jpg',c.toBuffer('image/jpeg',95))
}
;(async()=>{
  await printSheet('Cast-Off',plates)
  await printSheet('Convoy',board)
  await printSheet('Outcomes',[end,-end],1)
})().catch(e=>{console.error(e);process.exit(1)})
