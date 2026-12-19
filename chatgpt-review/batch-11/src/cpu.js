// CPU fallback for the film. Reuse the full animated GLB triangle streams,
// depth-test in camera space and light them independently of device WebGL.
function cpuGraphics(w,h,g,background){
 const depth=new Float32Array(w*h),table=new Uint8Array(4096)
 for(let i=0;i<table.length;i++){
   const r=i/530
   table[i]=min(255,255*Math.pow(r*(2.3*r+.15)/(r*(2.2*r+.72)+.23),.4545))
 }
 const geom={mesh:(a,m)=>({a,m}),tex:(w,h,data)=>({w,h,data}),frame}
 function backdrop(S){
   const a=w/h,cu=S.shell?.38:.49,cv=S.shell?.42:.62
   const su=min(a/1.777,1)*.69,sv=min(1.777/a,1)*.69
   const img=background,X=img.width,Y=img.height
   g.drawImage(img,(cu-su/2)*X,(cv-sv/2)*Y,su*X,sv*Y,0,0,w,h)
   g.fillStyle='#02081866';g.fillRect(0,0,w,h)
   for(let i=1;i<860;i++){
     g.fillStyle='rgba(221,235,248,'+(.12+.36*(sin(i*321+S.t*.7)**2))+')'
     g.fillRect(w*(.68279035*i%1),h*(.34383548*i*i%1),i%21?1:1.6,i%21?1:1.6)
   }
   if(!S.shell)return
   const [x,y]=S.project(zero).map(n=>n*S.K),r=S.zoomUnit(zero)*2.22*S.K
   if(Number.isFinite(x)&&abs(x)+abs(y)<w*5){
    const c=g.createRadialGradient(x-r*.68,y-r*.63,.05*r,x-r*.49,y-r*.52,1.64*r)
    for(let [f,v] of [[0,'#cedadd'],[.2,'#748da3'],[.43,'#2c4763'],[.64,'#102034'],[1,'#060d19']])c.addColorStop(f,v)
    g.save();g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.shadowColor='#76d8ec';g.shadowBlur=21;g.fill();g.shadowBlur=0;g.clip()
    for(let i=0;i<2300;i++){
     const a=i*2.39996,b=Math.sqrt(.5+.5*sin(354.482*i))
     g.fillStyle=i%2?'#b9e3f613':'#0a122113'
     g.fillRect(x+cos(a)*r*b,y+sin(a)*r*b,.8+(i%4)*r*.008,.6+(i%9)*.14)
    }
    g.restore()
   }
   g.save();g.scale(S.K,S.K)
   for(let d of S.decks)if(d.opacity>.1){
    g.lineWidth=.85;g.strokeStyle='rgba(100,219,229,'+.36*d.opacity+')';g.beginPath()
    for(let i=0;i<17;i++){
     let last=false
     for(let k=0;k<=72;k++){
      const p=i<12?orbital(i*30,-60+120*k/72,d.level):orbital(-180+5*k,-60+30*(i-12),d.level)
      if(S.occult(p)||!S.near(p)){last=false;continue}
      let [u,v]=S.project(p)
      if(last)g.lineTo(u,v);else g.moveTo(u,v)
      last=true
     }
    }
    g.stroke()
   }
   g.restore()
 }
 const px=new Float64Array(3),py=new Float64Array(3),pz=new Float64Array(3)
 function frame(S,A){
   backdrop(S)
   S.dots=new Map()
   const picture=g.getImageData(0,0,w,h),rgba=picture.data
   depth.fill(2)
   for(let item of S.ships){
    const hidden=S.shell&&S.occult(item.pos)
    A[item.id].pose(item.time,(mesh,mat,weights,node)=>{
     let world=mm(item.mat,mat)
     if(item.id===3&&node&&/eye|lens|core|signal/i.test(mesh.m.name)) S.dots.set(node,tr(world,[0,.05,1.48]))
     if(hidden)return
     const P=mm(S.cam.vp,world),m=mesh.m,a=mesh.a,p=a.POSITION,normal=a.NORMAL,uv=a.TEXCOORD_0,vc=a.COLOR_0
     const l=norm([-.7,.82,.42]),v=norm(sub(S.cam.eye,item.pos)),half=norm(add(l,v))
     const tex=m.texture
     const rough=max(.15,m.rough),shine=2+2/(rough*rough)
     const wr=world,al=m.color,light=m.emission
     const alien=isAlien(item.id)
     for(let j=0;j<p.length;j+=9){
      let X=0,Y=0,Z=0
      for(let k=0;k<3;k++){
       let q=j+k*3,x=p[q],y=p[q+1],z=p[q+2]
       if(a.POSITION_0)for(let u=0;u<3;u++){
        const d=u===0?a.POSITION_0:u===1?a.POSITION_1:a.POSITION_2
        if(!d)break
        x+=weights[u]*d[q];y+=weights[u]*d[q+1];z+=weights[u]*d[q+2]
       }
       const f=1/(P[3]*x+P[7]*y+P[11]*z+P[15])
       px[k]=w*.5*(1+(P[0]*x+P[4]*y+P[8]*z+P[12])*f)
       py[k]=h*.5*(1-(P[1]*x+P[5]*y+P[9]*z+P[13])*f)
       pz[k]=(P[2]*x+P[6]*y+P[10]*z+P[14])*f
       if(normal){X+=normal[q];Y+=normal[q+1];Z+=normal[q+2]}
      }
      let x0=px[0],y0=py[0],ax=px[1]-x0,ay=py[1]-y0,bx=px[2]-x0,by=py[2]-y0
      let det=ax*by-bx*ay
      if((!m.double&&det>=0)||abs(det)<.002)continue
      let x1=max(0,Math.ceil(min(x0,px[1],px[2]))),x2=min(w-1,Math.floor(max(x0,px[1],px[2])))
      let y1=max(0,Math.ceil(min(y0,py[1],py[2]))),y2=min(h-1,Math.floor(max(y0,py[1],py[2])))
      if(x2<x1||y2<y1)continue
      let nx=wr[0]*X+wr[4]*Y+wr[8]*Z,ny=wr[1]*X+wr[5]*Y+wr[9]*Z,nz=wr[2]*X+wr[6]*Y+wr[10]*Z
      let inv=(det>0?-1:1)/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
      nx*=inv;ny*=inv;nz*=inv
      const lam=max(0,l[0]*nx+l[1]*ny+l[2]*nz),facing=max(0,v[0]*nx+v[1]*ny+v[2]*nz)
      const spec=Math.pow(max(0,half[0]*nx+half[1]*ny+half[2]*nz),shine)
      const edge=(1-facing)**3*(.13+.78*max(0,.66*nx+.44*ny-.65*nz))
      const shine0=spec*(m.metal*.43+.12)+.009
      const r0=.19+lam*1.15,g0=.23+lam*.96,b0=.31+lam*.77
      const idx=j/3*4,tx=j/3*2
      const cr=r0*al[0]*(vc?vc[idx]:1),cg=g0*al[1]*(vc?vc[idx+1]:1),cb=b0*al[2]*(vc?vc[idx+2]:1)
      const ar=light[0]+shine0+edge*(alien?.61:.29),ag=light[1]+.89*shine0+.45*edge,ab=light[2]+.84*shine0+edge*.74
      for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
       const u=((x-x0)*by-(y-y0)*bx)/det,tt=((y-y0)*ax-(x-x0)*ay)/det
       if(u<0||tt<0||u+tt>1)continue
       let z=pz[0]+u*(pz[1]-pz[0])+tt*(pz[2]-pz[0]),d=y*w+x
       if(z<0||z>=1||depth[d]<=z)continue
       let r=1,green=1,b=1
       if(tex&&uv){
        let U=uv[tx]*(1-u-tt)+u*uv[tx+2]+tt*uv[tx+4],V=uv[tx+1]*(1-u-tt)+u*uv[tx+3]+tt*uv[tx+5]
        let at=4*(Math.floor((U-Math.floor(U))*tex.w)+tex.w*Math.floor((V-Math.floor(V))*tex.h))
        if(tex.data[at+3]/255<m.cutoff)continue
        r=tex.data[at]**2/65025;green=tex.data[at+1]**2/65025;b=tex.data[at+2]**2/65025
       }
       let i=d*4,blend=m.blend?al[3]*.64:1
       if(!m.blend)depth[d]=z
       rgba[i]=rgba[i]*(1-blend)+blend*table[min(4095,530*(ar+cr*r)|0)]
       rgba[i+1]=rgba[i+1]*(1-blend)+blend*table[min(4095,530*(ag+cg*green)|0)]
       rgba[i+2]=rgba[i+2]*(1-blend)+blend*table[min(4095,530*(ab+cb*b)|0)]
      }
     }
    })
   }
   g.putImageData(picture,0,0)
 }
 return geom
}
