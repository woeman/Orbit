const {sin,cos,tan,atan2,hypot,min,max,PI,abs,exp}=Math;
const sat=x=>min(1,max(0,x)),lerp=(a,b,q)=>a+(b-a)*q,ease=(a,b,x)=>{let q=sat((x-a)/(b-a));return q*q*(3-2*q)};
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),scale=(a,s)=>a.map(x=>x*s),norm=a=>scale(a,1/(hypot(...a)||1)),cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const M=(...a)=>new Float32Array(a)
function mm(a,b){let c=new Float32Array(16);for(let j=0;j<16;j+=4)for(let i=0;i<4;i++)c[j+i]=a[i]*b[j]+a[i+4]*b[j+1]+a[i+8]*b[j+2]+a[i+12]*b[j+3];return c}
function tr(m,[x,y,z]){let v=[0,1,2,3].map(i=>m[i]*x+m[4+i]*y+m[8+i]*z+m[12+i]);return v.slice(0,3).map(t=>t/v[3])}
function model([x,y,z],s=1,az=0,el=0,roll=0){
 let f=[sin(az)*cos(el),sin(el),cos(az)*cos(el)],r=[cos(az),0,-sin(az)],u=cross(f,r)
 return M(...scale(add(scale(r,cos(roll)),scale(u,sin(roll))),s),0,...scale(sub(scale(u,cos(roll)),scale(r,sin(roll))),s),0,...scale(f,s),0,x,y,z,1)
}
function view(eye,p){
 const z=norm(sub(eye,p)),x=norm(cross([0,1,0],z)),y=cross(z,x);
 return M(x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1)
}
function camera(dir,target,dist,aspect,dX=0,dY=0,fov=.50){
 const eye=add(scale(norm(dir),dist),target),n=.5,f=100,v=1/tan(fov*.5)
 return {eye,vp:mm(M(v/aspect,0,0,0,0,v,0,0,-dX,-dY,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0),view(eye,target))}
}
const models=['Freighter','Tanker','Outrider','Neural-Swarm','Remora','Interceptor','Relay','Tick','Listener','Kestrel'];
const isAlien=i=>[4,7,8].includes(i);
const zero=[0,0,0],tau=2*PI,eyeDir=(a,b)=>[sin(a)*cos(b),sin(b),cos(a)*cos(b)];
const arc=(a,b,q,lift)=>add(mix(a,b,q),[0,lift*sin(q*PI),0]);
// Two equirectangular moon surfaces shared by the WebGL and preview renderers.
// The light is fixed in world space. Computing the lit terrain once avoids a
// multi-octave noise pass on every phone frame. The limb stays view dependent.
function moonSurface(leg){
 const w=768,h=w/2,rgba=new Uint8Array(w*h*4)
 const titan=leg===2, rim=titan?[.55,.35,.145]:[.125,.43,.43]
 // Sample 3D value noise on the unit sphere so both sides of the seam meet.
 const field=new Float32Array(65536)
 let seed=317*leg
 for(let i=0;i<field.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   field[i]=seed/2147483648-1
 }
 function row(i,t){
   return lerp(field[i&65535],field[(i+1)&65535],t)
 }
 function noise(x,y,z,k){
   x*=k;y*=k;z*=k
   const i=Math.floor(x),j=Math.floor(y),l=Math.floor(z)
   const q=i+71*j+1399*l
   x-=i;y-=j;z-=l
   x*=x*(3-2*x);y*=y*(3-2*y);z*=z*(3-2*z)
   return lerp(lerp(row(q,x),row(q+71,x),y),lerp(row(q+1399,x),row(q+1470,x),y),z)
 }
 const l=norm([-.96,.72,-.28])
 for(let j=0;j<h;j++){
   const lat=((j+.5)/h-.5)*PI,y=sin(lat),r=cos(lat)
   for(let i=0;i<w;i++){
     const lon=(i+.5)*tau/w,x=r*sin(lon),z=r*cos(lon)
     const sun=x*l[0]+y*l[1]+z*l[2],lit=ease(-.16,.23,sun)
     const lam=Math.sqrt(max(0,.06+.94*sun))
     const a=noise(x,y,z,3.9),b=noise(x,y,z,9.7),grit=noise(x,y,z,121)
     let R,G,B
     if(titan){
       // Wind shears small cloud structures along the tilted equator.
       const axis=.958*y-.24*x+.144*z
       const t=axis+.063*a+.022*b+.01*noise(x,y,z,25)
       const vapour=noise(x,t*6,z,6)+.47*noise(x,t*5,z,16)+.21*noise(x,t*3,z,36)
       const band=.62*sin(t*14+1.4*a)+.28*sin(t*45+.94*b)+.10*sin(t*126)
       const haze=sat(.52+.204*band+.135*vapour+.062*b+.031*grit)
       const strength=.11+.22*lit+.72*lam
       const cap=ease(.67,.98,abs(axis+.04*b))*.48
       R=(.78+.26*haze)*strength
       G=(.31+.46*haze+.20*cap)*strength+.011
       B=(.085+.36*haze+.33*cap)*strength+.039
     }else{
       // Fractured blue ice crossed by long, parallel wisps of fresh frost.
       const fine=noise(x,y,z,41),grain=grit+.48*noise(x,y,z,178)
       const d=.56*x+.79*y+.25*z+.073*a+.029*b+.01*fine
       const fault=abs(sin(d*11.2+.03*grain))
       const cracks=abs(noise(x+.045*b,y+.011*fine,z,5.8)+.154*fine)
       const rift=exp(-11*fault)*(.59+.34*b)+exp(-20*cracks)*(.42+.32*a)
       const lip=exp(-15*abs(fault-.22))
       const rock=sat(.54+.25*a+.12*b+.16*fine+.092*grain+.18*lip-.19*rift)
       const jade=rift*(.59-.26*lit)
       const strength=.12+.13*lit+.84*lam
       R=(.25+.46*rock)*strength+.04*jade
       G=(.42+.48*rock)*strength+.84*jade+.015
       B=(.63+.35*rock)*strength+.65*jade+.034
     }
     const q=4*(j*w+i)
     rgba[q]=Math.round(255*sat(R));rgba[q+1]=Math.round(255*sat(G))
     rgba[q+2]=Math.round(255*sat(B));rgba[q+3]=255
   }
 }
 return {w,h,rgba,rim}
}
function makeGraphics(gl){
 const G=gl,T=gl.TEXTURE_2D,FB=G.FRAMEBUFFER;
 function program(v,f){
  const p=G.createProgram(),vars={};
  for(let [type,src] of [[G.VERTEX_SHADER,v],[G.FRAGMENT_SHADER,f]]){
   const sh=G.createShader(type);G.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+src);G.compileShader(sh);
   if(!G.getShaderParameter(sh,G.COMPILE_STATUS))throw Error(G.getShaderInfoLog(sh));G.attachShader(p,sh)
  }
  G.linkProgram(p);if(!G.getProgramParameter(p,G.LINK_STATUS))throw Error(G.getProgramInfoLog(p));
  let get=k=>vars[k]??(vars[k]=G.getUniformLocation(p,k))
  return {use:()=>G.useProgram(p),m:(k,v)=>G.uniformMatrix4fv(get(k),false,v),f:(k,...a)=>G['uniform'+a.length+'f'](get(k),...a),i:(k,v)=>G.uniform1i(get(k),v)}
 }
 function tex(width,height,bytes=null,dep=false,mip=true){
  const t=G.createTexture();G.bindTexture(T,t);
  G.texParameteri(T,G.TEXTURE_MAG_FILTER,dep?G.NEAREST:G.LINEAR);G.texParameteri(T,G.TEXTURE_MIN_FILTER,mip?G.LINEAR_MIPMAP_LINEAR:dep?G.NEAREST:G.LINEAR);
  for(let k of [G.TEXTURE_WRAP_S,G.TEXTURE_WRAP_T])G.texParameteri(T,k,mip?G.REPEAT:G.CLAMP_TO_EDGE);
  G.texImage2D(T,0,dep?G.DEPTH_COMPONENT24:G.RGBA8,width,height,0,dep?G.DEPTH_COMPONENT:G.RGBA,dep?G.UNSIGNED_INT:G.UNSIGNED_BYTE,bytes);
  if(mip)G.generateMipmap(T);
  return t
 }
 function target(w,h){
  const fb=G.createFramebuffer();G.bindFramebuffer(FB,fb)
  const color=tex(w,h,null,false,false),z=tex(w,h,null,true,false);
  G.framebufferTexture2D(FB,G.COLOR_ATTACHMENT0,T,color,0);G.framebufferTexture2D(FB,G.DEPTH_ATTACHMENT,T,z,0)
  if(G.checkFramebufferStatus(FB)!==G.FRAMEBUFFER_COMPLETE)throw Error("Incomplete render target")
  G.bindFramebuffer(FB,null)
  return {fb,color,z,w,h}
 }
 const bind=(slot,id)=>{G.activeTexture(G.TEXTURE0+slot);G.bindTexture(T,id)};
 function mesh(A,mat){
   let n=A.POSITION.length/3, attrs=['POSITION','NORMAL','TEXCOORD_0','COLOR_0','POSITION_0','POSITION_1','POSITION_2','NORMAL_0','NORMAL_1','NORMAL_2'];
   let buffers=attrs.map((key,i)=>{if(!A[key])return null;let b=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,b);G.bufferData(G.ARRAY_BUFFER,A[key],G.STATIC_DRAW);return b})
   // WebGL 2 records each mesh once. The native export path binds attributes directly.
   const vao=G.createVertexArray?.();
   if(vao){G.bindVertexArray(vao);bindStreams(buffers);G.bindVertexArray(null)}
   return {mat,n,buffers,vao}
 }
 function bindStreams(buffers){
   for(let j=0;j<buffers.length;j++){
     let buf=buffers[j];
     if(!buf){G.disableVertexAttribArray(j);continue}
     G.bindBuffer(G.ARRAY_BUFFER,buf);
     G.vertexAttribPointer(j,j===3?4:j===2?2:3,G.FLOAT,false,0,0);
     G.enableVertexAttribArray(j)
   }
 }
 const tri=`out vec2 tc;
 void main(){tc=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(tc*2.-1.,0.,1.);}`;
 const vs=`
 layout(location=0)in vec3 P;layout(location=1)in vec3 N;layout(location=2)in vec2 T;layout(location=3)in vec4 C;
 layout(location=4)in vec3 P0;layout(location=5)in vec3 P1;layout(location=6)in vec3 P2;
 layout(location=7)in vec3 N0;layout(location=8)in vec3 N1;layout(location=9)in vec3 N2;
 uniform mat4 V,M,L;uniform vec3 W;
 out vec2 uv;out vec3 normal,pos,sunvec;out vec4 vc;
 void main(){
   vec3 v=P+W.x*P0+W.y*P1+W.z*P2;
   vec3 n=N+W.x*N0+W.y*N1+W.z*N2;
   vec4 wp=M*vec4(v,1.);normal=transpose(inverse(mat3(M)))*n;
   pos=wp.xyz;sunvec=(L*wp).xyz*.5+.5;uv=T;vc=C;gl_Position=V*wp;
 }`
 const sh=program(vs,`in vec2 uv;uniform sampler2D skin;uniform float cutoff;out vec4 outcol;
 void main(){if(cutoff>0. && texture(skin,uv).a<cutoff)discard;outcol=vec4(1.);}`)
 const surface=program(vs,`
 in vec3 normal,pos,sunvec;in vec2 uv;in vec4 vc;
 uniform vec3 eye,light,emit;uniform vec4 paint,props;
 uniform sampler2D skin;uniform highp sampler2D shade;
 uniform float cutoff,alien,board;
 out vec4 outcol;
 float gg(vec3 a, vec3 b,float k){return pow(max(0.,dot(a,b)),k);}
 void main(){
   vec4 sample0=texture(skin,uv);
   vec4 base=paint*mix(vec4(1.),vc,props.b);
   base.rgb*=pow(sample0.rgb,vec3(2.2));
   base.a*=sample0.a;
   if(base.a<cutoff)discard;
   float metal=props.r,r=clamp(props.g,.14,.99);
   vec3 n=normalize(normal)*(gl_FrontFacing?1.:-1.),v=normalize(eye-pos),l=light,h=normalize(l+v);
   float lam=max(dot(n,l),0.),nv=clamp(dot(n,v),0.,1.);
   float pen=0.;float bias=mix(.0018,.00033,lam)+board*.00035;
   for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    float samp=texture(shade,sunvec.xy+.00069*vec2(x,y)).r;
    pen+=smoothstep(-bias*.32,bias*.32,samp-sunvec.z+bias);
   }
   pen/=9.;
   vec3 key=vec3(1.0,.81,.62),fill=vec3(.38,.61,1.);
   vec3 edge=normalize(vec3(.66,.44,-.65)),bott=normalize(vec3(-.5,-.67,-.3));
   vec3 amb=vec3(.145,.175,.24)*(.73+.33*n.y)+vec3(.10,.055,.029)*max(-n.y,0.);
   float back=max(dot(edge,n),0.);
   vec3 diff=amb+key*lam*pen*1.52+fill*back*.68+vec3(.39,.19,.12)*max(dot(bott,n),0.);
   vec3 rgb=base.rgb*diff*(1.-metal*.54);
   float fres=pow(1.-nv,3.0),s=2.1/(r*r)-1.5;
   vec3 spec=mix(vec3(.037),base.rgb,metal);
   rgb+=spec*(key*gg(h,n,s)*(s*.08+1.1)*lam*pen+fill*gg(normalize(v+edge),n,s*.66)*(2.+s*.065));
   vec3 rf=reflect(-v,n);
   float line=exp(-abs(rf.y-.33)*(9.-5.*r))+.6*exp(-abs(rf.y+.32)*17.);
   rgb+=spec*(vec3(.35,.5,.7)*(.19+.33*max(rf.y,0.))+line*vec3(1.,.92,.77)*(.96-.55*r));
   rgb+=fres*(fill*back*1.4+key*pen*lam*.46+vec3(.11,.14,.19))*(.84+alien*.56);
   rgb*=mix(.74,1.03,board)*(1.-alien*.29);
   rgb+=emit;
   rgb=(rgb*(2.3*rgb+.15))/(rgb*(2.2*rgb+.72)+.23);
   outcol=vec4(pow(max(vec3(0.),rgb),vec3(.4545)),base.a*(props.a>.5?.63:1.));
 }`)
 const bg=program(tri,`uniform sampler2D sky;uniform vec4 param;uniform float orbit;in vec2 tc;out vec4 c;
 float hash(vec2 p){vec3 t=fract(vec3(p.xyx)*.1031);t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
 void main(){
  vec2 p=vec2(tc.x,1.-tc.y);
  float a=param.x,t=param.y,b=param.z;
  vec2 ar=vec2(min(a/1.777,1.),min(1.777/a,1.));
  vec2 uv=(p-.5)*ar*(b>.5?.912:.69)+vec2(.5-.027*sin(.08*t+param.w),b>.5?.475:.632);
  // Reframe Saturn for the orbital camera so the painted moon stays offscreen.
  if(orbit>.5)uv=(p-.5)*ar*.704+vec2(.384-.018*sin(.08*t+param.w),.422);
  if(orbit<.5&&b<.5&&a<1.1)uv=(p-.5)*ar*.91+vec2(.36-.03*sin(.11*t+param.w),.50);
  vec3 col=texture(sky,uv).rgb;
  float f=length((p-vec2(.62,.44))*vec2(a,1.));
  vec2 st=uv*vec2(276.,154.);
  vec2 cell=floor(st);
  float j=hash(cell);
  float stars=step(.972,j)*pow(max(0.,1.-length(fract(st)-.5)*5.6),2.)*(.4+.32*sin(440.*j+t*.8));
  vec3 haze=mix(vec3(.017,.048,.078),vec3(.12,.051,.025),smoothstep(.06,.75,param.w-2.)*(1.-b))*exp(-2.*f*f);
  if(orbit<.5&&b<.5&&a<1.1)haze=haze.bgr*.61;
  float rays=exp(-pow(abs((p.y-.27)+.28*(p.x-.5)),1.27)*11.);
  col+=rays*vec3(.043,.045,.074)+vec3(.25,.11,.056)*exp(-4.*length((p-vec2(.0,.36))*vec2(a,1.)));
  col=col*(.76-.29*(1.-b))+.018*vec3(.71,1.,1.48)+haze+stars;
  c=vec4(col*(1.-.30*smoothstep(.3,1.25,f)),1.);
 }`)
 // The board is a fan of triangles per cell. Each spoke bounds two edges.
 // World-space edge distance makes the grid follow the perspective camera.
 const deck=program(`
 layout(location=0)in vec3 P;
 layout(location=1)in vec2 uv;
 layout(location=2)in vec4 cell;
 uniform mat4 V;
 out vec3 edge;
 flat out vec4 data;
 void main(){
   gl_Position=V*vec4(P,1.);
   edge=vec3(uv,P.x+.22*P.z);
   data=cell;
 }
 `,`
 in vec3 edge;
 flat in vec4 data;
 uniform float clockTime;
 out vec4 color;
 void main(){
   // Distance to the closest segment in screen pixels, independent of tilt.
   float w=clamp(length(vec2(dFdx(edge.x),dFdy(edge.x))),.0001,.55);
   float d=edge.x/w;
   float endcap=1.-smoothstep(.021,.084,1.-abs(edge.y));
   float major=data.x, home=data.y, hot=data.z, opacity=data.w;
   float focus=smoothstep(.64,1.,opacity);
   vec3 ink=mix(vec3(.25,.60,.81),vec3(.27,.93,.94),.48+.46*home);
   ink=mix(ink,vec3(.96,.64,.28),hot);
   float outline=1.-smoothstep(-.13,1.20,d);
   // A soft halo and short bright calibration marks on the perimeter.
   float trim=(1.-smoothstep(1.12,2.16,d))*smoothstep(-.11,.84,d);
   float stroke=mix(.4*outline,.625*trim,major);
   float glow=(.032+.059*major)*exp(-.29*d);
   float joints=endcap*(1.-smoothstep(.7,2.65,d))*(.22+major*.11);
   float tick=(1.-smoothstep(.003,.053,abs(edge.y)))*(1.-smoothstep(1.92,4.6,d));
   float sweep=1.-smoothstep(.0,1.28,abs(edge.z-mod(clockTime*1.45,23.)+11.5));
   float power=stroke+glow+joints+.28*tick*major;
   float wash=.011+.015*focus+.021*max(home,0.)*focus;
   float lit=.13+.13*exp(-4.8*edge.x)+.021*sin(clockTime*4.8);
   float plate=wash+power+focus*sweep*(.015+power*.28)+hot*lit;
   color=vec4(ink*opacity*plate,0.);
 }
 `);
 const deckBuffer=G.createBuffer();
 // Quantise centres to absorb floating point noise from the hex spacing.
 const site=(x,z)=>Math.round(x*1000)*65536+Math.round(z*1000);
 const profiles=[false,true].map(hex=>{
   const sides=hex?6:4, ap=hex?1.23*Math.sqrt(3)/2:1.10;
   const half=hex ? .615 : 1.1;
   return Array.from({length:sides},(_,j)=>{
     const a=j*tau/sides,x=ap*cos(a),z=ap*sin(a),u=-half*sin(a),v=half*cos(a);
     return [x,z,x-u,z-v,x+u,z+v]
   })
 });
 let vertices=new Float32Array(4*29*6*3*9);
 function drawDecks(S){
   let p=0;
   const sides=profiles[S.hex?1:0], ap=sides[0][0];
   const total=S.decks.reduce((a,b)=>a+b.cells.length,0)*sides.length*3*9;
   if(vertices.length<total)vertices=new Float32Array(total);
   for(const {y,cells,opacity} of S.decks){
     if(!(opacity>0))continue;
     const sites=new Set(cells.map(c=>site(c.x,c.z)));
     for(const cell of cells){
       const {x,z}=cell, side=cell.kind==='home'?1:cell.kind==='away'?-1:0;
       for(const [nx,nz,x0,z0,x1,z1] of sides){
         const rim=sites.has(site(x+2*nx,z+2*nz))?0:1;
         for(let k=0;k<3;k++){
           vertices[p++]=x+(k===0?0:k===1?x0:x1);
           vertices[p++]=y;
           vertices[p++]=z+(k===0?0:k===1?z0:z1);
           vertices[p++]=k===0?ap:0;
           vertices[p++]=k===0?0:k===1?-1:1;
           vertices[p++]=rim;
           vertices[p++]=side;
           vertices[p++]=cell.hot?1:0;
           vertices[p++]=opacity;
         }
       }
     }
   }
   if(!p)return;
   G.disable(G.CULL_FACE);G.blendFunc(G.ONE,G.ONE);
   deck.use();deck.m('V',S.cam.vp);deck.f('clockTime',S.t);
   G.bindBuffer(G.ARRAY_BUFFER,deckBuffer);
   G.bufferData(G.ARRAY_BUFFER,vertices.subarray(0,p),G.STREAM_DRAW);
   G.vertexAttribPointer(0,3,G.FLOAT,false,36,0);
   G.vertexAttribPointer(1,2,G.FLOAT,false,36,12);
   G.vertexAttribPointer(2,4,G.FLOAT,false,36,20);
   for(let j=0;j<3;j++)G.enableVertexAttribArray(j);
   G.drawArrays(G.TRIANGLES,0,p/9);
   for(let j=0;j<3;j++)G.disableVertexAttribArray(j)
 }
 // All four instrument shells and the solid moon share one cached unit sphere.
 // UV coordinates are continuous cell indices with the seam on meridian zero.
 // The pole caps belong to the moon only. No playable cell crosses a pole.
 let sphere;
 function globe(){
   const k=14,n=12*k,m=6*k,strip=n*6;
   const a=new Float32Array(m*strip*5);
   let i=0;
   function point(x,y){
     const lon=x/k*PI/6,lat=(y/k-3)*PI/6,r=cos(lat);
     a[i++]=r*sin(lon);a[i++]=sin(lat);a[i++]=r*cos(lon);
     a[i++]=x/k;a[i++]=y/k-1;
   }
   for(let y=0;y<m;y++)for(let x=0;x<n;x++){
     point(x,y);point(x+1,y);point(x+1,y+1);
     point(x,y);point(x+1,y+1);point(x,y+1)
   }
   const buffer=G.createBuffer();
   G.bindBuffer(G.ARRAY_BUFFER,buffer);
   G.bufferData(G.ARRAY_BUFFER,a,G.STATIC_DRAW);
   const vertex=`
     layout(location=0) in vec3 P;
     layout(location=1) in vec2 indices;
     uniform mat4 V;
     uniform float radius;
     out vec3 q;out vec2 uv;
     void main(){
       q=P;uv=indices;
       gl_Position=V*vec4(radius*P,1.);
     }`;
   const ice=program(vertex,`
     in vec3 q;uniform vec3 eye,light;
     out vec4 c;
     vec3 hash3(vec3 p){
       p=fract(p*vec3(.1031,.103,.0973));
       p+=dot(p,p.yxz+33.33);
       return fract((p.xxy+p.yxx)*p.zyx);
     }
     float iceNoise(vec3 p){
       vec3 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
       float u=dot(i,vec3(1.,59.,131.));
       vec4 x=u+vec4(0.,1.,59.,60.);
       vec4 b=fract(x*.1031),d=fract((x+131.)*.1031);
       b*=b+33.33;d*=d+33.33;
       vec4 v=mix(fract(b*(b+b)),fract(d*(d+d)),a.z);
       vec2 f=mix(v.xz,v.yw,a.x);
       return mix(f.x,f.y,a.y)-.5;
     }
     // Separation of nearest pressure plates. Evaluated on the 3D surface,
     // so the fractures remain fixed during orbit with no polar distortion.
     float breaks(vec3 p){
       vec3 i=floor(p),f=fract(p);
       float a=8.,b=8.;
       for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
         vec3 k=vec3(x,y,z);
         vec3 u=k+.1+.8*hash3(i+k)-f;
         float d=dot(u,u);
         b=min(b,max(a,d));a=min(a,d);
       }
       return b-a;
     }
     vec3 icefield(vec3 n){
       vec3 warp=vec3(iceNoise(n*4.1),iceNoise(n*4.1+42.),iceNoise(n*4.1-14.));
       vec3 p=n+.143*warp;
       float frost=iceNoise(p*18.)+.52*iceNoise(p*42.)+.27*iceNoise(p*96.);
       float pits=iceNoise(p*81.)+.53*iceNoise(p*179.);
       p+=.020*frost;
       float seam=breaks(p*3.1);
       float trench=exp(-31.*seam)*(.7+.54*warp.x);
       float lip=exp(-12.*abs(seam-.104));
       float faults=abs(iceNoise(p*10.)+.15*frost);
       float rifts=exp(-27.*faults);
       float bands=abs(fract(dot(p,vec3(2.18,3.6,-2.7))+.33*warp.y+.085*frost)-.5);
       float ridges=exp(-18.*bands)*smoothstep(-.35,.49,warp.z);
       float h=.22*warp.x+.11*frost+.024*pits+.028*lip-.058*trench-.038*rifts-.09*ridges;
       float base=clamp(.50+.54*warp.z+.43*frost+.15*pits,0.,1.);
       return vec3(h,base-.38*trench-.22*rifts-.48*ridges+.14*lip,ridges+.66*trench);
     }
     void main(){
       vec3 n=normalize(q),v=normalize(eye-2.22*n);
       vec3 e=vec3(.0,1.,.0);
       vec3 u=normalize(cross(abs(n.y)<.99?e:e.yxz,n)),w=cross(n,u);
       float stepSize=clamp(.56*length(fwidth(n)),.0028,.018);
       vec3 field=icefield(n);
       float a=icefield(n+stepSize*u).x-field.x;
       float b=icefield(n+stepSize*w).x-field.x;
       vec3 rock=normalize(n-.061*(a*u+b*w)/stepSize);
       float sun=dot(n,light),lit=smoothstep(-.13,.13,sun);
       float lambert=clamp(dot(rock,light),0.,1.);
       float face=clamp(dot(n,v),.0,1.);
       float edge=pow(1.-face,3.);
       vec3 albedo=mix(vec3(.45,.555,.635),vec3(.94,.957,.966),field.y);
       vec3 col=albedo*(vec3(.042,.098,.176)+lit*(.11+.78*sqrt(lambert)));
       col+=vec3(.049,.36,.51)*field.z*(.17+.41*(1.-lit));
       col+=vec3(.19,.38,.56)*edge*(.54+.45*lit);
       c=vec4(col,1.);
     }`);
   const worlds=new Map()
   const globeSkin=program(vertex,`
     in vec3 q;in vec2 uv;
     uniform vec3 eye,rim;
     uniform sampler2D terrain;
     out vec4 c;
     void main(){
       vec3 n=normalize(q),v=normalize(eye-2.22*n);
       vec2 tc=vec2(uv.x/12.,clamp((uv.y+1.)/6.,.003,.997));
       vec3 color=texture(terrain,tc).rgb;
       c=vec4(color+rim*pow(1.-clamp(dot(n,v),0.,1.),3.),1.);
     }`);
   const grid=program(vertex,`
     in vec3 q;in vec2 uv;
     uniform float opacity,radius;
     uniform vec3 eye;
     out vec4 c;
     void main(){
       vec3 n=normalize(q);
       float side=dot(n,normalize(eye-radius*n));
       vec2 a=abs(fract(uv+.5)-.5);
       vec2 pitch=max(vec2(.00001),sqrt(dFdx(uv)*dFdx(uv)+dFdy(uv)*dFdy(uv)));
       vec2 d=a/pitch;
       float nearLine=min(d.x,d.y);
       if(abs(uv.y-2.)>2.+min(.065,2.*pitch.y))discard;
       float front=smoothstep(-.1,.12,side);
       float bold=smoothstep(.45,.95,opacity);
       float rim=step(1.7,abs(uv.y-2.));
       float equator=1.-step(.35,abs(uv.y-2.));
       float border=max(rim,equator);
       float core=1.-smoothstep(.03,1.12+.23*bold,nearLine);
       float stroke=(1.-smoothstep(.16,1.84,d.y))*border;
       float glow=exp(-.36*nearLine);
       float junction=1.-smoothstep(1.35,2.7,length(d));
       float ticks=abs(fract(uv.x*6.+.5)-.5)/(6.*pitch.x);
       float mark=(1.-smoothstep(.13,1.,ticks))*(1.-smoothstep(2.75,4.4,d.y))*border;
       float face=abs(side);
       float gentle=1.-smoothstep(.004,.18,face);
       float wash=.007+.043*gentle;
       vec3 ink=mix(vec3(.28,.58,.74),vec3(.20,.91,.97),bold);
       vec3 paper=mix(ink,vec3(.63,.995,1.),.58*bold);
       float focus=(.62+.38*smoothstep(.0,.37,face))*mix(.24,1.,front);
       vec3 color=ink*(wash+.094*glow+.51*core);
       color+=paper*(.21*stroke+bold*(.54*junction+.37*mark));
       c=vec4(color*pow(opacity,.91)*focus,0.);
     }`);
   function bindGlobe(p,cam){
     p.use();p.m('V',cam.vp);p.f('eye',...cam.eye);
     G.bindBuffer(G.ARRAY_BUFFER,buffer);
     G.vertexAttribPointer(0,3,G.FLOAT,false,20,0);
     G.vertexAttribPointer(1,2,G.FLOAT,false,20,12);
     G.enableVertexAttribArray(0);G.enableVertexAttribArray(1)
   }
   function release(){
     G.disableVertexAttribArray(0);G.disableVertexAttribArray(1)
   }
   return {
     moon(cam,light,leg){
       G.enable(G.CULL_FACE);
       if(leg===2||leg===3){
         if(!worlds.has(leg)){
           const {w,h,rgba,rim}=moonSurface(leg)
           worlds.set(leg,{map:tex(w,h,rgba),rim})
         }
         const {map,rim}=worlds.get(leg)
         bindGlobe(globeSkin,cam);bind(0,map)
         globeSkin.f('radius',2.22);globeSkin.i('terrain',0);globeSkin.f('rim',...rim)
       }else{
         bindGlobe(ice,cam);ice.f('light',...light);ice.f('radius',2.22);
       }
       G.drawArrays(G.TRIANGLES,0,m*strip);release();
       G.disable(G.CULL_FACE)
     },
     grids(S){
       G.disable(G.CULL_FACE);G.blendFunc(G.ONE,G.ONE);
       bindGlobe(grid,S.cam);
       for(let {level,opacity} of S.decks)if(opacity>0){
         grid.f('opacity',opacity);grid.f('radius',3.35+level*1.6);
         G.drawArrays(G.TRIANGLES,(k-1)*strip,(4*k+2)*strip)
       }
       release()
     }
   }
 }
 const post=program(tri,`
 in vec2 tc;uniform sampler2D pixels;uniform highp sampler2D depth;uniform vec2 px;uniform float t;
 out vec4 c;
 float lum(vec3 q){return dot(q,vec3(.28,.58,.14));}
 vec3 samp(vec2 x){return texture(pixels,tc+x*px).rgb;}
 float dist(vec2 q){return .5/(1.-texture(depth,q).r*.995);}
 void main(){
   vec3 col=samp(vec2(0)),n=samp(vec2(0,1)),s=samp(vec2(0,-1)),e=samp(vec2(1,0)),w=samp(vec2(-1,0));
   float Y=lum(col),Z=dist(tc);
   vec2 grad=vec2(lum(n)-lum(s),lum(w)-lum(e));
   float b=length(grad);
   if(b>.045){
    vec2 dir=grad*.52/b;
    vec3 aa=(samp(dir)+samp(-dir))*.5;
    col=mix(col,aa,.69);
   }
   if(Z<90.||Y>.13){
     float ao=0.;vec3 glow=vec3(0.);
     vec2 dir=vec2(.672,.741);
     for(int i=0;i<10;i++){
      vec2 u=dir*(1.6+float(i)*1.31);
      float a=Z-dist(tc+px*u);
      ao+=smoothstep(.01*Z,.032*Z,a)*(1.-smoothstep(.04*Z,.13*Z,a));
      vec3 k=samp(u);
      glow+=k*smoothstep(.64,.95,max(k.r,max(k.g,k.b)));
      dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
     }
     col=col*(1.-.056*ao)+glow*.014;
   }
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+t*.00059));
   c=vec4(col+(grain-.5)*.015,1.);
 }`)
const white=tex(1,1,new Uint8Array([255,255,255,255])),sun=target(1280,1280);
 let fbuf;
 function frame(S,assets,dawn){
   let {w,h,i,t,cam,ships}=S,board=S.board,light=norm(S.shell?[-.96,.72,-.28]:i===4?[-.83,.33,.86]:[-.86,1,.51])
   if(!fbuf||fbuf.w!==w||fbuf.h!==h){
    if(fbuf){G.deleteTexture(fbuf.color);G.deleteTexture(fbuf.z);G.deleteFramebuffer?.(fbuf.fb)}
    fbuf=target(w,h)
   }
   let sc=board?1/9:1/4.9;
   let L=mm(M(sc,0,0,0,0,sc,0,0,0,0,-.07,0,0,0,-1.12,1),view(scale(light,16),[0,0,0]));
   let opaque=[],transparent=[];S.dots=new Map();
   for(let item of ships)assets[item.id].pose(item.time,(mesh,mat,weights,node)=>{
     let world=mm(item.mat,mat)
     if(item.podOffset&&/Breakaway capsule|Safety latch/i.test(node)){
       if(item.detach)return
       for(let j=0;j<3;j++)world[12+j]+=item.podOffset[j]
     }
     if(item.id===3&&node&&S.dots&&/eye|lens|core|signal/i.test(mesh.mat.name)){
       S.dots.set(node,tr(world,[0,.05,1.48]))
     }
     ;(mesh.mat.blend?transparent:opaque).push({mesh,world,weights,alien:isAlien(item.id)?1:0})
   });
   function paint(list,p){
    for(let {mesh,world,weights,alien} of list){
     const m=mesh.mat;
     p.m("M",world);p.f("W",...weights);p.f('cutoff',m.cutoff||0);bind(0,m.texture||white)
     if(p===surface){
       p.f("paint",...m.color);p.f("props",m.metal,m.rough,mesh.buffers[3]?1:0,m.blend?1:0);p.f('emit',...m.emission);p.f('alien',alien)
     }
     if(m.double)G.disable(G.CULL_FACE);else G.enable(G.CULL_FACE);
     if(mesh.vao)G.bindVertexArray(mesh.vao);else bindStreams(mesh.buffers)
     G.drawArrays(G.TRIANGLES,0,mesh.n)
    }
    G.bindVertexArray?.(null)
   }
   function pass(buf){
    G.bindFramebuffer(FB,buf?buf.fb:null);G.viewport(0,0,buf?buf.w:w,buf?buf.h:h);G.depthMask(true);G.disable(G.BLEND);G.disable(G.CULL_FACE);
    G.clearColor(0,0,0,1);G.clear(G.COLOR_BUFFER_BIT|G.DEPTH_BUFFER_BIT)
   }
   pass(sun);G.enable(G.DEPTH_TEST);sh.use();sh.m('V',L);sh.i('skin',0);paint(opaque,sh)
   pass(fbuf);G.disable(G.DEPTH_TEST);bg.use();bind(0,dawn);bg.i('sky',0);bg.f('orbit',S.shell?1:0);bg.f('param',S.aspect,t,board?1:0,S.yaw*.35+i*.7);G.drawArrays(G.TRIANGLES,0,3)
   G.enable(G.DEPTH_TEST);
   if(S.shell)(sphere??=globe()).moon(cam,light,S.leg);
   surface.use();surface.m('L',L);surface.m('V',cam.vp);surface.f("eye",...cam.eye);surface.f("light",...light);surface.f("board",board?1:0)
   bind(1,sun.z);surface.i('shade',1);surface.i('skin',0)
   paint(opaque,surface);G.depthMask(false);G.enable(G.BLEND);G.blendFunc(G.SRC_ALPHA,G.ONE_MINUS_SRC_ALPHA);paint(transparent,surface)
   if(board&&S.decks?.length){if(S.shell)sphere.grids(S);else drawDecks(S)}
   pass(null);G.disable(G.DEPTH_TEST);post.use();bind(0,fbuf.color);bind(1,fbuf.z);post.i("pixels",0);post.i("depth",1);post.f("px",1/w,1/h);post.f("t",t);G.drawArrays(G.TRIANGLES,0,3);G.activeTexture(G.TEXTURE0)
 }
 return {tex,mesh,frame}
}



