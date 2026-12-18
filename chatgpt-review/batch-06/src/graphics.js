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
const models=['Freighter','Tanker','Drone','Neural-Swarm','Remora','Interceptor','Relay','Tick','Listener'];
const names=[...models.map(s=>s.replace('-',' ')),'Cast Off'];
const calls=['TH–3','TH–2','NS–1','NS–1','X–02','OL–1','TH–1','X–01','X–03','E–04'];
const roles=['Breakaway cargo pod','Cryogenic fuel transfer','Optical guidance','Coordinated pursuit','Hull parasite','Optical pursuit','Command link','Reconnaissance','Long-range transmission','Orbital escort'];
const actions=[['Locked','Unlatch','Release'],['Stow','Pivot','Extend'],['Idle','Focus','Signal'],['Muster','Split','Encircle'],['Seek','Latch','Feed'],['Coast','Roll','Burn'],['Stow','Elevate','Track'],['Drift','Watch','Flee'],['Fold','Listen','Transmit'],['Convoy','Decoy','Approach','Latch','Release','Contain','Escape']];
const cues=[[.3,1.45,3.72],[.35,1.73,4.05],[.32,2.08,4.1],[.55,2.2,4.32],[.88,2.78,3.94],[1,2.25,3.85],[.25,1.6,4.2],[.3,3.3,5.4],[.14,2.67,3.89],[2.65,8.27,12.85,16.8,20.65,25.9,30.5]];
const moments=[[0,.7,1.81],[0,.65,2.05],[0,1.55,3.59],[0,1.27,2.87],[0,1.84,3.2],[0,1.4,2.55],[0,.75,2.5],[0,1.5,4.75],[0,1.35,3.2],[0,6,11,14.5,17.55,22,28.3]];
const titles=['The convoy leaves Enceladus.','The Tick draws the escort away.','A Remora slips under the escort.','It’s feeding on the centre pod.','Cast off the infected pod.','The swarm surrounds the parasite.','Two pods saved. The convoy escapes.'];
const alternate=['Keep the cargo aboard.','The swarm can’t fire through the hull.','The Listener has our coordinates.'];
const isAlien=i=>[4,7,8].includes(i);
const zero=[0,0,0],tau=2*PI,eyeDir=(a,b)=>[sin(a)*cos(b),sin(b),cos(a)*cos(b)];
const arc=(a,b,q,lift)=>add(mix(a,b,q),[0,lift*sin(q*PI),0]);
function arrange(w,h,i,t,yaw=0,pitch=0,zoom=1,mode='orbit',interactive=false,hold=false){
 const aspect=w/h,narrow=aspect<1.12,board=i===9;
 let S={w,h,t,i,narrow,board,aspect,hold,yaw,pitch,mode,zoom,interactive,ships:[],focus:moments[i].filter(a=>t>=a).length-1};
 const part=(id,at,pos,sc,ang=0,el=0,roll=0)=>{
  let o={id,time:Math.max(0,Math.min(6,at)),pos,sc,mat:model(pos,sc,ang,el,roll)};
  S.ships.push(o);return o
 };
 let d,a,b,x=0,y=.018,tar=zero;
 if(!board){
  const k=ease(0,6,t),q=sin(PI*t/3),r=.5-.5*cos(t*PI/3),lift=ease(1.8,3.45,t)*(1-ease(4.3,5.28,t)),boom=ease(.65,3.6,t)*(1-ease(4.5,5.95,t));
  a=[-.70-1.58*k,-2.27+1.61*k,-.92+1.7*k,.50-.67*k,-.87-1.14*k,-.82-1.5*k,-.9+1.3*k,-.8+1.1*k,.64-1.16*k][i]
  b=[.39+.15*r,.38+.19*r,.54-.23*k,.70+.48*r,-.52+1.00*ease(1.07,4.38,t),.36,.21,.43-.46*r,.23][i]
  if(interactive){
   a=[-1.11+.40*q,-1.31+.43*q,-.37-.65*q,.21+.24*q,-1.09+.37*q,-.86-1.39*r,-.28-.34*q,-.34-.51*q,-.24+.36*q][i]
   b=[.37+.15*r,.37+.11*r,.32+.17*q,.81+.38*r,-.52+.89*r,.39+.07*q,.22+.11*q,.15+.23*q,.28-.09*q][i]
  }
  d=[10.85+.60*lift,11.1+1.97*boom,9.93+.5*r,14.25+1.62*r,10.7+1.70*ease(1.5,3.0,t),11.9,11,10.12,13.65-2.6*r][i]
  tar=[0,[.04+.61*lift,.1+.43*boom,0,0,.18,.26,.06,-.27,-.33*r][i],i===1?.75*boom:i===4?.34*(1-ease(1.35,3.4,t)):0]
  x=narrow?0:.125;y=narrow?.06:.015
  part(i,t,[0,.046*q,0],1,0,0,[-.025*q,.032*q,-.21*q,0,.10*q,-.048+.36*r,.025*q,-.09*q,.055*q][i])
  d*=max(1,(narrow?1.37:1.55)/aspect)
 }else{
  const E=(l,r)=>ease(l,r,t),q=E(6.0,10.46),chase=E(6.72,11.4),slip=E(9.9,14.6),lock=E(14.04,14.7);
  const eject=hold?0:E(18.89,20.54),drift=hold?0:E(20.5,24.9),escape=hold?0:E(24.15,33.87),burst=hold?0:E(26.93,27.33);
  const tx=hold?E(17.6,25.4):E(29.5,33.8);
  const tanker=[-4.5+1.4*escape,-.77,-2.9],relay=[-4.5+2.6*escape,-2.99,3.05],ear=[-.28,3.71,-1.6];
  const jet=arc([-1.62,.68,-2.9],[3.02,2.44,-2.85],q,.35),tick=arc([4.45,1.44,-2.85],[5.25,3.66,-3.36],chase,.28);
  const cargo=[-1.50+3.98*escape,-.77-.5*escape,3.04],az=1.41;
  const swStart=[1.5,-2.94,-1.06];
  const shipScale=.55,parasiteScale=.274;
  const pod0=add(cargo,[0,.54*shipScale,0]);
  const pod=add([-1.5,-.77+.54*shipScale,3.04],[1.95*drift,1.48*shipScale*eject+1.32*drift,-.69*drift]);
  const approach=E(11.45,14.68),style=E(11.2,14.3),curl=E(16,20.5)
  const pad=[0,-.58,1.87],remAngle=-1.31-.10*drift;
  const remAt=sub(pod,tr(model(zero,parasiteScale,remAngle),pad));
  const rem=arc([4.49,-.65,3.02],remAt,slip,.82);
  part(1,4.07-4.07*E(1.28,4.85),tanker,.45,PI/2,.27*(1-E(3.85,5.65)))
  part(6,.20+4.12*E(.6,4.2),relay,.40,1.10)
  part(8,tx*4.5,ear,.43,-.25,0,.09*sin(t))
  part(5,1.84+3.75*E(4.25,11.6),jet,.36,1.57-.51*chase,.43*sin(q*PI),-.61*sin(q*PI))
  part(7,.05+5.5*E(0,10.28),tick,.35,-1.16+2.55*chase,.29*sin(chase*PI),.43*sin(chase*PI))
  const cargoTime=hold?0:min(3.86,max(0,t-17.09))
  let freighter=part(0,cargoTime,cargo,shipScale,az);
  freighter.podOffset=add(sub(pod,pod0),[0,-1.48*shipScale*eject,0])
  freighter.detach=hold?false:burst>.86
  if(burst<.86)part(4,1.0+1.86*approach+1.73*E(14.68,26.7),rem,parasiteScale*(1-.89*burst),remAngle,.03*sin(PI*approach),-.36*(1-style))
  const surround=E(20.82,25.65),settle=E(27.4,32.1);
  let swarmCentre=hold?[1.29,.05,2.0]:add(pod,[.08,-.04,0])
  let swarm=arc(swStart,swarmCentre,surround,.21);
  swarm=arc(swarm,[4.3,-2.74,1.7],settle,.2)
  const st=.25+.76*E(0,20.2)+3.21*E(21.4,25.8)+1.73*settle;
  let flock=part(3,st,swarm,.43+.126*surround,-.39+.61*surround,.16*sin(PI*surround),.10*sin(t*.57));
  Object.assign(S,{jet,relay,tanker,ear,cargo,pod,pod0,rem,swarm,tick,flock,titles:hold&&S.focus>3?alternate[S.focus-4]:titles[S.focus],drift,slip,burst,lock,chase,escape,tx,eject,az,focusLevel:t<5?1:t<10.3?2:t<20?1:t<28?2:1})
  const tight=E(10.9,14.73)*(1-E(19.9,24.82)),ring=hold?0:E(19.9,24.82)*(1-E(27.64,30.65))
  let close=tight+ring-.50*tight*ring;
  if(mode!=='orbit'||(interactive&&abs(pitch)+abs(yaw)>.001)){close=0}
  S.close=close;
  let wide=.28-.35*E(0,10.8)+.37*E(20,34)
  a=lerp(wide,-.43+.72*E(12,21)+.04*ring,close)
  b=lerp(.31-.13*E(0,5)+.22*E(5.4,10.7)-.11*E(27,34),.30+.21*E(15,22)+.3*ring,close)
  const farTarget=[.04,.02,.27]
  tar=mix(farTarget,add(mix(cargo,pod,hold?.21:.31+.64*ring),[.23,.22,0]),close)
  d=lerp(29.66+.96*cos(t*.32),6.25+.77*ring+.78*eject,close)*max(1,(narrow?1.29:1.5)/aspect)
  x=narrow?0:-.03*close;y=.012
 }
 if(mode==='top'){a=0;b=1.553;d*=1.08}
 if(mode==='side'){a=board?.01:-PI/2;b=board?.052:.015}
 a+=yaw;b=min(1.568,max(-1.568,b+pitch));
 S.cam=camera(eyeDir(a,b),tar,d/zoom,aspect,x,y)
 S.project=p=>{let [u,v]=tr(S.cam.vp,p);return [(u+1)*w/2,(1-v)*h/2]}
 return S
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
   return {mat,n,buffers}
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
 const bg=program(tri,`uniform sampler2D sky;uniform vec4 param;in vec2 tc;out vec4 c;
 float hash(vec2 p){vec3 t=fract(vec3(p.xyx)*.1031);t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
 void main(){
  vec2 p=vec2(tc.x,1.-tc.y);
  float a=param.x,t=param.y,b=param.z;
  vec2 ar=vec2(min(a/1.777,1.),min(1.777/a,1.));
  vec2 uv=(p-.5)*ar*(b>.5?.912:.69)+vec2(.5-.027*sin(.08*t+param.w),b>.5?.475:.632);
  vec3 col=texture(sky,uv).rgb;
  float f=length((p-vec2(.62,.44))*vec2(a,1.));
  vec2 st=uv*vec2(276.,154.);
  vec2 cell=floor(st);
  float j=hash(cell);
  float stars=step(.972,j)*pow(max(0.,1.-length(fract(st)-.5)*5.6),2.)*(.4+.32*sin(440.*j+t*.8));
  vec3 haze=mix(vec3(.017,.048,.078),vec3(.12,.051,.025),smoothstep(.06,.75,param.w-2.)*(1.-b))*exp(-2.*f*f);
  float rays=exp(-pow(abs((p.y-.27)+.28*(p.x-.5)),1.27)*11.);
  col+=rays*vec3(.043,.045,.074)+vec3(.25,.11,.056)*exp(-4.*length((p-vec2(.0,.36))*vec2(a,1.)));
  col=col*(.76-.29*(1.-b))+.018*vec3(.71,1.,1.48)+haze+stars;
  c=vec4(col*(1.-.30*smoothstep(.3,1.25,f)),1.);
 }`)
 const deck=program(`
 uniform mat4 V;uniform float level;
 out vec2 coord;
 void main(){vec2 a=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 coord=(a-.5)*vec2(12.2,9.2);gl_Position=V*vec4(coord.x,level,coord.y,1.);}
 `,`in vec2 coord;uniform vec4 info;uniform vec2 hot;out vec4 c;
 void main(){
  vec2 edge=vec2(6.,4.5)-abs(coord);
  vec2 wid=min(vec2(.45),max(fwidth(coord),vec2(.01)));
  vec2 g=abs(fract((coord+vec2(0.,1.5))/3.+.5)-.5)*3./wid;
  vec2 d=edge/wid;
  float e=min(d.x,d.y);if(e<-1.)discard;
  float grid=1.-smoothstep(.12,1.,min(g.x,g.y));
  float rim=1.-smoothstep(.25,1.4,abs(e));
  float crossp=1.-smoothstep(.15,1.3,max(g.x,g.y));
  float pulse=exp(-abs(coord.x+6.-mod(info.y*1.8,16.))*2.);
  vec2 R=abs(coord-hot);
  float fill=1.-smoothstep(1.43,1.54,max(R.x,R.y));
  vec3 hue=mix(vec3(.18,.63,.73),vec3(.98,.53,.20),info.w);
  float alpha=.025+grid*.36+rim*.42+crossp*.26+pulse*.044;
  vec3 ink=hue*alpha+fill*info.z*vec3(.99,.44,.12)*(.24+grid*.42);
  c=vec4(ink*info.x,0.);
 }`)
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
   let {w,h,i,t,cam,ships}=S,board=S.board,light=norm(i===4?[-.83,.33,.86]:[-.86,1,.51])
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
     for(let j=0;j<mesh.buffers.length;j++){
      let buf=mesh.buffers[j];
      if(!buf){G.disableVertexAttribArray(j);continue}
      G.bindBuffer(G.ARRAY_BUFFER,buf);G.vertexAttribPointer(j,j===3?4:j===2?2:3,G.FLOAT,false,0,0);G.enableVertexAttribArray(j)
     }
     G.drawArrays(G.TRIANGLES,0,mesh.n)
    }
   }
   function pass(buf){
    G.bindFramebuffer(FB,buf?buf.fb:null);G.viewport(0,0,buf?buf.w:w,buf?buf.h:h);G.depthMask(true);G.disable(G.BLEND);G.disable(G.CULL_FACE);
    G.clearColor(0,0,0,1);G.clear(G.COLOR_BUFFER_BIT|G.DEPTH_BUFFER_BIT)
   }
   pass(sun);G.enable(G.DEPTH_TEST);sh.use();sh.m('V',L);sh.i('skin',0);paint(opaque,sh)
   pass(fbuf);G.disable(G.DEPTH_TEST);bg.use();bind(0,dawn);bg.i('sky',0);bg.f('param',S.aspect,t,board?1:0,S.yaw*.35+i*.7);G.drawArrays(G.TRIANGLES,0,3)
   G.enable(G.DEPTH_TEST);
   surface.use();surface.m('L',L);surface.m('V',cam.vp);surface.f("eye",...cam.eye);surface.f("light",...light);surface.f("board",board?1:0)
   bind(1,sun.z);surface.i('shade',1);surface.i('skin',0)
   paint(opaque,surface);G.depthMask(false);G.enable(G.BLEND);G.blendFunc(G.SRC_ALPHA,G.ONE_MINUS_SRC_ALPHA);paint(transparent,surface)
   if(board && S.close<.99){
     G.disable(G.CULL_FACE);G.blendFunc(G.ONE,G.ONE);deck.use();deck.m('V',cam.vp)
     for(let j=0;j<4;j++){
      const y=(j-1.5)*2.2,active=j===S.focusLevel;
      let mark=t<5?S.cargo:t<10.3?S.jet:t<20?S.cargo:t<28?S.pod:S.cargo;
      deck.f("level",y);deck.f("info",(.68+.09*sin(t+j))*(1-S.close),t,.84*(active?1:0),0);deck.f('hot',mark[0],mark[2])
      G.drawArrays(G.TRIANGLES,0,3)
     }
   }
   pass(null);G.disable(G.DEPTH_TEST);post.use();bind(0,fbuf.color);bind(1,fbuf.z);post.i("pixels",0);post.i("depth",1);post.f("px",1/w,1/h);post.f("t",t);G.drawArrays(G.TRIANGLES,0,3);G.activeTexture(G.TEXTURE0)
 }
 return {tex,mesh,frame}
}

