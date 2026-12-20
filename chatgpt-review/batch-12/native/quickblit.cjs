const create=require('./blit.cjs')
module.exports=(w,h)=>{
 const gl=create(w,h)
 const original=gl.shaderSource
 gl.shaderSource=(shader,src)=>{
  if(src.includes('vec3 icefield(')){
   src=src.slice(0,src.indexOf('     float breaks('))+`
     vec3 icefield(vec3 n){
       float a=iceNoise(n*7.);
       float b=iceNoise(n*39.+a*.9);
       float c=abs(iceNoise(n*13.+a*.8));
       float d=1.-smoothstep(.0,.069,c);
       float e=1.-smoothstep(.01,.08,abs(fract(dot(n,vec3(2.18,3.6,-2.7))+.25*a+.085*b)-.5));
       return vec3(.08*a+.034*b-.021*d,.52+.43*b+.41*a-.24*d-.31*e,d*.57+e*.81);
     }
     void main(){
       vec3 n=normalize(q),v=normalize(eye-2.22*n);
       vec3 field=icefield(n);
       vec3 rock=normalize(n-.021*dFdx(field.x)*normalize(dFdx(n))/.01-.021*dFdy(field.x)*normalize(dFdy(n))/.01);
`+src.slice(src.indexOf('       float sun=dot(n,light)'))
  }else if(src.includes('float lum(vec3 q)')){
    src=src.slice(0,src.indexOf(' float lum(vec3 q)'))+`
      void main(){c=vec4(texture(pixels,tc).rgb,1.);}
`
  }else if(src.includes('uniform sampler2D sky;')){
    src=src.slice(0,src.indexOf('  vec2 st=uv*'))+`
      c=vec4(col*(.76-.29*(1.-b))+.018*vec3(.71,1.,1.48)+vec3(.018,.026,.04)*max(0.,1.-f),1.);
`+'}'
  }else if(src.includes('float side=dot(n,normalize(eye-radius*n))')){
    src=src.slice(0,src.indexOf('       float front=smoothstep'))+`
     float bold=smoothstep(.45,.95,opacity);
     float core=1.-smoothstep(.1,1.23,nearLine);
     float glow=max(0.,1.-nearLine*.18);
     float junction=1.-smoothstep(1.3,2.7,length(d));
     float focus=(.62+.38*smoothstep(.0,.37,abs(side)))*mix(.24,1.,smoothstep(-.1,.12,side));
     vec3 ink=mix(vec3(.28,.58,.74),vec3(.20,.91,.97),bold);
     c=vec4(ink*(.012+.084*glow+.48*core+bold*.47*junction)*opacity*focus,0.);
     }`
  }
  return original(shader,src)
 }
 return gl
}
