/* Canvas renderer: procedural ice, uncrewed hardware, sensor-limited contacts. */
(function(){
'use strict';
const M=OrbitLab.math,{add,sub,mul,dot,norm,len,sph,angles,clamp,dist}=M;
class OrbitalView {
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.yaw=0;this.pitch=.27;this.zoom=1;this.activeDeck=0;this.selected=0;this.links=false;this.hits=[];this.stars=[];this.moonCache=null;
    const rand=M.random(3812);for(let i=0;i<220;i++)this.stars.push([rand(),rand(),rand(),rand()]);this.texture=this.makeIce();
    this.resize();
  }
  resize(){const r=this.canvas.getBoundingClientRect();this.w=r.width;this.h=r.height;this.dpr=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.max(1,Math.round(this.w*this.dpr));this.canvas.height=Math.max(1,Math.round(this.h*this.dpr));this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0);this.moonCache=null;}
  camera(){return this.inv([0,0,145]);}
  rot(p){const c=Math.cos(this.yaw),s=Math.sin(this.yaw),a=Math.cos(this.pitch),b=Math.sin(this.pitch);const x=c*p[0]-s*p[2],z=s*p[0]+c*p[2];return [x,a*p[1]-b*z,b*p[1]+a*z];}
  inv(p){const c=Math.cos(this.yaw),s=Math.sin(this.yaw),a=Math.cos(this.pitch),b=Math.sin(this.pitch);const y=a*p[1]+b*p[2],z=-b*p[1]+a*p[2];return [c*p[0]+s*z,y,-s*p[0]+c*z];}
  project(p){const r=this.rot(p),f=145/(145-r[2]),scale=this.scale*f;return {x:this.w/2+r[0]*scale,y:this.h*.51-r[1]*scale,z:r[2],scale};}
  unproject(x,y,r){const dx=(x-this.w/2)/this.scale,dy=-(y-this.h*.51)/this.scale,origin=[0,0,145],dir=norm([dx,dy,-145]);const b=dot(origin,dir),d=b*b-dot(origin,origin)+r*r;if(d<0)return null;const p=add(origin,mul(dir,-b-Math.sqrt(d)));return this.inv(p);}
  visible(p){return M.clear(this.camera(),p);}
  makeIce(){
    const w=768,h=384,data=new Float32Array(w*h),rng=M.random(9217);
    for(let y=0;y<h;y++){const lat=(y/h-.5)*Math.PI;for(let x=0;x<w;x++){const lo=x/w*Math.PI*2;const a=Math.cos(lat)*Math.sin(lo),b=Math.sin(lat),c=Math.cos(lat)*Math.cos(lo);const n=.58+.1*Math.sin(a*18+Math.sin(c*13))*Math.sin(b*25+c*3)+.07*Math.sin(c*57+b*9)*Math.sin(a*41+b*15)+.035*Math.sin(b*145+a*17)*Math.sin(c*132+a*7);const crack=Math.abs(Math.sin(a*54+c*19+Math.sin(b*16)*5+Math.sin(c*39)*.8));data[y*w+x]=n-(crack<.045?.12:0)+(rng()-.5)*.055;}}
    for(let i=0;i<150;i++){const cx=rng()*w,cy=rng()*h,rr=2+Math.pow(rng(),3)*18;for(let yy=Math.max(0,Math.floor(cy-rr*1.5));yy<Math.min(h,cy+rr*1.5);yy++)for(let xx=Math.floor(cx-rr*1.5);xx<cx+rr*1.5;xx++){const dx=(xx-cx),dy=(yy-cy),d=Math.sqrt(dx*dx+dy*dy)/rr;if(d<1.4){const ix=((xx%w)+w)%w;data[yy*w+ix]+=.12*Math.exp(-Math.pow((d-1)*7,2))-.12*Math.exp(-d*d*2)+.025*(dx-dy)/rr*Math.exp(-d*d);}}}
    return {w,h,data};
  }
  moon(){
    const R=10.5*this.scale,key=[Math.round(R),Math.round(this.yaw*30),Math.round(this.pitch*30)].join(':');
    if(this.moonCache?.key===key)return this.moonCache.canvas;
    const size=Math.min(512,Math.max(120,Math.round(R*2*this.dpr))),c=document.createElement('canvas');c.width=c.height=size;
    const ctx=c.getContext('2d'),im=ctx.createImageData(size,size),t=this.texture,sun=norm([-.85,.45,.55]);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){const nx=(x+.5-size/2)/(size/2),ny=(size/2-y-.5)/(size/2),rr=nx*nx+ny*ny;if(rr>1)continue;const z=Math.sqrt(1-rr),n=this.inv([nx,ny,z]);const u=((Math.atan2(n[0],n[2])/(2*Math.PI)+1)%1)*t.w,v=(Math.asin(clamp(n[1],-1,1))/Math.PI+.5)*t.h;const tx=Math.floor(u)%t.w,ty=clamp(Math.floor(v),0,t.h-1),h=t.data[ty*t.w+tx];const bump=(h-t.data[ty*t.w+(tx+1)%t.w])*1.5;const light=Math.max(0,dot(n,sun)+bump);let val=(.035+Math.pow(light,.75)*.92)*(.66+h*.52);const k=(y*size+x)*4;im.data[k]=clamp(226*val+5,0,245);im.data[k+1]=clamp(232*val+8,0,245);im.data[k+2]=clamp(226*val+10,0,245);im.data[k+3]=Math.min(255,(1-rr)*size*120);}
    ctx.putImageData(im,0,0);this.moonCache={key,canvas:c};return c;
  }
  line(points,color,width=1,dash=[],occlude=true){if(points.length===2){const [a,b]=points;points=Array.from({length:25},(_,i)=>add(a,mul(sub(b,a),i/24)));}const c=this.ctx;c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);let open=false;for(const v of points){if(occlude&&!this.visible(v)){open=false;continue;}const p=this.project(v);if(open)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);open=true;}c.stroke();c.setLineDash([]);}
  circle3(r,lat,color){const points=[];for(let lon=-180;lon<=180;lon+=4)points.push(sph(lon,lat,r));this.line(points,color,.7);}
  background(){const c=this.ctx,w=this.w,h=this.h;c.fillStyle='#10191f';c.fillRect(0,0,w,h);const g=c.createRadialGradient(w*.7,h*.03,0,w*.5,h*.4,w*.9);g.addColorStop(0,'#263135');g.addColorStop(.5,'#121c23');g.addColorStop(1,'#0b151d');c.fillStyle=g;c.fillRect(0,0,w,h);
    // Distant ring plane, deliberately subordinate to the battlefield.
    c.save();c.translate(w*.7,h*.02);c.rotate(-.23);for(let i=0;i<42;i++){c.strokeStyle=`rgba(143,130,105,${.008+(i%5===0?.015:0)})`;c.lineWidth=i%7===0?2:.5;c.beginPath();c.moveTo(-w,i*2.8-68);c.lineTo(w,i*2.8-45);c.stroke();}c.restore();
    for(const [x,y,s,a]of this.stars){c.fillStyle=`rgba(214,218,206,${.15+a*.45})`;c.fillRect(x*w,y*h,s>.94?1.5:.8,s>.94?1.5:.8);}
  }
  craft(u,enemy=false){const c=this.ctx,p=this.project(u.p),size=clamp(p.scale*.5,4.7,11),vel=u.v||[0,0,0];let angle=enemy?Math.PI:0;if(len(vel)>.5){const q=this.project(add(u.p,mul(norm(vel),2)));angle=Math.atan2(q.y-p.y,q.x-p.x);}c.save();c.translate(p.x,p.y);c.rotate(angle);c.scale(size,size);
    if(enemy){c.strokeStyle='#c1a1af';c.lineWidth=.15;c.fillStyle='#27232d';c.beginPath();c.moveTo(2.1,0);c.lineTo(.1,-.42);c.lineTo(-1.4,-.2);c.lineTo(-1.8,.12);c.lineTo(0,.48);c.closePath();c.fill();c.stroke();for(const v of [-1,1])for(let i=0;i<3;i++){c.beginPath();c.moveTo(.65-i*.7,v*.15);c.lineTo(.4-i*.9,v*(1+i*.25));c.lineTo(-.8-i*.7,v*(.8+i*.2));c.stroke();}c.fillStyle='#a181a5';c.fillRect(.7,-.12,.3,.24);
    }else{
      const heavy=u.type==='bastion',long=u.type==='lance',scale=heavy?1.25:1;c.scale(scale,scale);
      c.fillStyle='#16242e';c.strokeStyle='#77868a';c.lineWidth=.1;
      for(const y of [-1,1]){c.fillRect(-.8,y*.7-(y<0?.65:0),1.6,.65);c.strokeRect(-.8,y*.7-(y<0?.65:0),1.6,.65);c.strokeStyle='#465e67';for(let j=0;j<5;j++){c.beginPath();c.moveTo(-.7+j*.3,y*.7);c.lineTo(-.7+j*.3,y*1.35);c.stroke();}}
      c.fillStyle='#858b83';for(const y of [-.45,.45]){c.beginPath();c.ellipse(-.25,y,.95,.22,0,0,Math.PI*2);c.fill();}
      const g=c.createLinearGradient(-1,-.4,.8,.4);g.addColorStop(0,'#bda471');g.addColorStop(.3,'#594d37');g.addColorStop(.55,'#c3b183');g.addColorStop(1,'#6b6856');c.fillStyle=g;c.strokeStyle='#d1c5a3';c.lineWidth=.07;c.fillRect(-.65,-.36,1.3,.72);c.strokeRect(-.65,-.36,1.3,.72);c.strokeStyle='#74664b';c.beginPath();c.moveTo(-.5,-.3);c.lineTo(.2,.3);c.lineTo(.55,-.25);c.stroke();
      c.fillStyle='#bac3be';c.fillRect(.65,-.12,long?1.7:.6,.24);c.fillStyle='#395c65';c.beginPath();c.arc(.95,0,.16,0,Math.PI*2);c.fill();
      if(u.type==='relay'||u.fit==='dish'){c.strokeStyle='#b3b9ad';c.lineWidth=.1;c.beginPath();c.moveTo(.1,-.35);c.lineTo(.3,-1.4);c.stroke();c.beginPath();c.ellipse(.3,-1.45,.6,.18,-.25,0,Math.PI*2);c.stroke();}
      if(u.fit==='barrel'){c.fillStyle='#9caaa9';c.fillRect(.5,.22,2,.14);}
      if(u.fit==='armour'){c.strokeStyle='#a4b6b3';c.lineWidth=.2;c.strokeRect(-.9,-.55,1.7,1.1);}
      if(u.fit==='shroud'){c.fillStyle='#454c48';c.fillRect(-.8,-.42,1.3,.15);}
      if(len(vel)>.6){c.strokeStyle='#d2ab70';c.lineWidth=.17;c.beginPath();c.moveTo(-1.2,0);c.lineTo(-1.8-Math.min(1,len(vel)/8),0);c.stroke();}
    }c.restore();
    c.font=`${this.w<600?9:10}px ui-monospace,monospace`;c.textAlign='center';c.fillStyle=enemy?'#c8a3b0':'#bbd1cc';c.fillText(enemy?'C'+(u.slot+1):u.label,p.x,p.y+size*2+8);
    const hp=u.hp/(u.maxHp||1);c.fillStyle='#334347';c.fillRect(p.x-14,p.y+size*2+12,28,2);c.fillStyle=enemy?'#b589a5':'#84b8af';c.fillRect(p.x-14,p.y+size*2+12,28*hp,2);
    if(!enemy&&!u.linked){c.fillStyle='#dcb77c';c.font='9px ui-monospace,monospace';c.fillText('NO LINK',p.x,p.y-size*1.8-3);}
    if(!enemy&&u.slot===this.selected){c.strokeStyle='#dcb77c';c.lineWidth=1;c.beginPath();c.arc(p.x,p.y,size*2.2+5,0,Math.PI*2);c.stroke();}
    this.hits.push({x:p.x,y:p.y,slot:u.slot,enemy,r:Math.max(22,size*2.4)});
  }
  render(state){if(!this.w||!this.h)return;this.scale=Math.min(this.w/98,this.h/88)*this.zoom;const c=this.ctx;this.hits=[];this.background();
    // Only one selected shell is drawn as a scaffold, not four opaque cages.
    const r=OrbitLab.DECKS[this.activeDeck];
    for(const lat of [-60,-30,0,30,60])this.circle3(r,lat,'rgba(125,165,164,.20)');
    for(let lon=0;lon<360;lon+=45){const pts=[];for(let lat=-90;lat<=90;lat+=4)pts.push(sph(lon,lat,r));this.line(pts,'rgba(125,165,164,.16)',.65);}
    const moon=this.moon(),centre=this.project([0,0,0]),R=10.5*this.scale;c.drawImage(moon,centre.x-R,centre.y-R,2*R,2*R);
    // Pole markers are navigational cues, not flat-board lanes.
    for(const lat of [-90,90]){const p=this.project(sph(0,lat,r));c.strokeStyle='#71918f';c.lineWidth=.8;c.beginPath();c.moveTo(p.x-4,p.y);c.lineTo(p.x+4,p.y);c.moveTo(p.x,p.y-4);c.lineTo(p.x,p.y+4);c.stroke();c.font='9px ui-monospace,monospace';c.fillStyle='#8da5a3';c.textAlign='left';c.fillText(lat>0?'N':'S',p.x+8,p.y+3);}
    const selected=state.own.find(u=>u.slot===this.selected);
    if(this.links)for(let i=0;i<state.own.length;i++)for(let j=i+1;j<state.own.length;j++){const a=state.own[i],b=state.own[j];if(a.alive&&b.alive&&dist(a.p,b.p)<=(a.comms+b.comms)/2&&M.clear(a.p,b.p))this.line([a.p,b.p],a.linked&&b.linked?'rgba(132,188,180,.25)':'rgba(207,176,121,.25)',.8,[3,5]);}
    if(selected?.alive&&selected.path.length)this.line([selected.p,...selected.path],'rgba(219,181,121,.52)',1,[4,5]);
    if(!state.started){for(let lat=-60;lat<=60;lat+=30)for(let lon=-180;lon<=0;lon+=45){const v=sph(lon,lat,r);if(this.visible(v)&&this.rot(v)[2]>-r*.45){const p=this.project(v);c.fillStyle='rgba(157,184,178,.38)';c.beginPath();c.arc(p.x,p.y,1.5,0,Math.PI*2);c.fill();}}}
    const all=[...state.own.filter(u=>u.alive).map(u=>({...u,enemy:false})),...state.contacts.filter(u=>u.current&&!u.destroyed).map(u=>({...u,enemy:true}))];
    let behind=0;
    all.sort((a,b)=>this.rot(a.p)[2]-this.rot(b.p)[2]);
    for(const u of all){if(!this.visible(u.p)){if(!u.enemy)behind++;continue;}this.craft(u,u.enemy);}
    for(const e of state.contacts)if(!e.current&&!e.destroyed&&this.visible(e.p)){const p=this.project(e.p);c.strokeStyle='rgba(195,153,165,.55)';c.lineWidth=1;c.setLineDash([3,4]);c.beginPath();c.arc(p.x,p.y,9+e.age*1.3,0,Math.PI*2);c.stroke();c.setLineDash([]);c.fillStyle='#b093a0';c.font='8px ui-monospace,monospace';c.textAlign='center';c.fillText(`LAST FIX ${e.age.toFixed(1)}s`,p.x,p.y+22+e.age);}
    for(const s of state.shots){const a=this.project(s.from),b=this.project(s.to),life=clamp(1-(state.tick-s.tick)/12,0,1);const colour=s.screen?`rgba(220,183,124,${life})`:s.team===0?`rgba(190,217,209,${life})`:`rgba(204,159,180,${life})`;this.line([s.from,s.to],colour,s.screen?1.8:1);if(this.visible(s.to)){c.fillStyle=s.screen?'#e5be80':'#dbd9ca';c.globalAlpha=life;c.beginPath();c.arc(b.x,b.y,s.screen?4:2,0,Math.PI*2);c.fill();c.globalAlpha=1;}}
    c.font='9px ui-monospace,monospace';c.fillStyle='#7f959a';c.textAlign='left';if(this.w>600)c.fillText(`${behind} OWN HULLS BEHIND MOON  /  DRAG TO ORBIT`,22,this.h-12);
    if(selected?.alive&&!this.visible(selected.p)){const p=this.project(selected.p);c.strokeStyle='#dcb77c';c.setLineDash([2,4]);c.beginPath();c.arc(p.x,p.y,10,0,Math.PI*2);c.stroke();c.setLineDash([]);c.fillStyle='#dcb77c';c.font='9px ui-monospace,monospace';c.textAlign='center';c.fillText(`${selected.label} / BEHIND MOON`,p.x,p.y+24);}
  }
}
window.OrbitalView=OrbitalView;
})();
