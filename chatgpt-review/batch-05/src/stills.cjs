const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('fs');
(async()=>{let c=createCanvas(2900,1640),g=c.getContext('2d');g.fillStyle='#191e24';g.fillRect(0,0,c.width,c.height)
for(let [j,t] of ['1.03','10.62','15.06','21.70'].entries()){
 let img=await loadImage('proof/frame-'+t+'.jpg');g.drawImage(img,(j%2)*1460,Math.floor(j/2)*830)
}
fs.writeFileSync('dist/Orbit-First-Contact.jpg',c.toBuffer('image/jpeg',95))
})()
