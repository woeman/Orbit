const fs=require('fs')
const {createCanvas,GlobalFonts}=require('@napi-rs/canvas')
process.chdir(require('path').resolve(__dirname,'..'));fs.mkdirSync('proof',{recursive:true})
for(let [f,n] of [['DMMono_400Regular','DMMono'],['DMSans_400Regular','DMSans'],['BarlowCondensed_700Bold','Barlow']])GlobalFonts.registerFromPath('src/'+f+'.woff',n)
const {commandState,advanceTime,command,createChart}=new Function(['galaxy','saturn','strategy','chart'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+';return {commandState,advanceTime,command,createChart}')()
const W=+(process.env.W||1600),H=+(process.env.H||900),canvas=createCanvas(W,H),g=canvas.getContext('2d')
const chart=createChart(createCanvas)
const actions=[[2,'time'],[4,'site:0'],[7.8,'yard'],[9,'speed'],[10,'map'],[11.59,'site:1'],[12.35,'quiet'],[13.32,'send'],[18.25,'site:2'],[19.23,'send'],[22.75,'site:3'],[23.7,'mask'],[24.8,'quiet'],[26.64,'send']]
function state(t){
 let G=commandState(),last=0
 for(let [s,k] of actions){
  if(s>t)break
  advanceTime(G,s-last);command(G,k);last=s
 }
 advanceTime(G,t-last)
 if(!process.env.PLAIN){
  G.film=true;G.yaw=Math.sin(.23*t)*.15
  G.zoom=1+.11*Math.sin(.29*t)**2
  if(t>30.2)G.zoom=1.04-.18*Math.sin(Math.min(1,(t-30.2)/5.8)*Math.PI/2)
 }
 return G
}
function draw(t){
 let G=state(t),S=chart(g,W,H,G)
 if(!process.env.PLAIN){
  for(let [s,k] of actions){
    if(t<s-.49||t>s+.36)continue
    const b=S.buttons.filter(o=>o.key===k).at(-1)
    if(!b)continue
    const q=Math.max(0,(t-s)/.36),x=b.x+b.w*.5,y=b.y+b.h*.5
    g.save();g.scale(S.K,S.K);g.globalAlpha=Math.min(1,(t-s+.49)*4,1-q)
    g.beginPath();g.arc(x,y,12+24*q,0,Math.PI*2);g.strokeStyle='#ffbf72';g.lineWidth=2;g.stroke()
    g.beginPath();g.arc(x,y,6,0,Math.PI*2);g.fillStyle='#fff3df';g.fill();g.strokeStyle='#171b21';g.stroke()
    g.restore()
  }
  const fade=Math.max(0,1-t/.59,(t-35.1)/.9)
  if(fade>0){g.fillStyle='rgba(2,6,13,'+fade+')';g.fillRect(0,0,W,H)}
 }
 return G
}
;(async()=>{
 let args=process.argv.slice(2)
 chart.warm()
 if(args[0]==='all'){
  let start=Date.now()
  for(let i=0;i<864;i++){
   const G=draw(i/24)
   if(!process.stdout.write(Buffer.from(canvas.data())))await new Promise(ok=>process.stdout.once('drain',ok))
   if(i%24===0)console.error(i,((Date.now()-start)/1000).toFixed(2),G.end)
  }
 }else for(let arg of args){
   const G=draw(+arg);fs.writeFileSync('proof/'+(process.env.PREFIX||'frame')+'-'+arg+'.jpg',canvas.toBuffer('image/jpeg',96))
   console.log(arg,Math.floor(G.credits),Math.ceil(G.heat),G.settled,G.flight?.i,G.end)
 }
})().catch(e=>{console.error(e);process.exit(1)})

