"""ORBIT 05  /  Tick. Blender 4.3, no add-ons or input assets.
blender --background --threads 2 --python src/tick.py [-- --proof]
Axis -Y faces the prey. All movement uses transform channels on rigid parts.
"""
from pathlib import Path
import math, random, sys
from math import cos,sin,sqrt,pi,tau,atan2,exp
from mathutils import Vector as V
import bpy,numpy as np

root=Path(__file__).resolve().parents[1]
(root/'models').mkdir(exist_ok=True)
(root/'proof').mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.frame_start=1; sc.frame_end=145; sc.render.fps=24
rng=random.Random(189)
R=rng.random
npr=np.random.default_rng(301)
def rgb(hexstr):
 return tuple(((int(hexstr[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))

def field(n,sx,sy):
 x=(np.arange(n)/n*sx)[None,:]; y=(np.arange(n)/n*sy)[:,None]
 a=x.astype(int); b=y.astype(int)
 w=x-a; h=y-b
 t=npr.standard_normal((sy+1,sx+1))
 return (t[b,a]*(1-w)+t[b,a+1]*w)*(1-h)+(t[b+1,a]*(1-w)+t[b+1,a+1]*w)*h
def nacre():
 n=512
 v,u=np.mgrid[0:n,0:n]/n
 # Lines follow the crescents of each growing plate
 f=field(n,7,3)*.7+field(n,22,7)*.36+field(n,94,26)*.25
 r=npr.standard_normal((n,n))
 stria=(np.maximum(0,field(n,240,13)-.92)+np.maximum(0,field(n,365,45)-1.2)*.9)
 t1=(f*.48+field(n,48,30)*.2+.68+stria*.39+r*.206)
 c=np.array([.098,.061,.081])+t1[:,:,None]*np.array([.118,.092,.118])
 c+=field(n,12,2)[:,:,None]*np.array([.039,.019,-.007])
 # Veins, weathering, scratches and a coppery raised rim at the margin
 p=(v+.069*np.sin(u*6.27)+f*.008)
 c+=(np.maximum(0,np.sin(p*110)-.76)**2*stria)[:,:,None]*1.95
 c+=((np.maximum(0,r-2.12)*.93)+(stria+.3)*np.exp(-11*v)*.33+np.exp(-55*v)*.18)[:,:,None]*np.array([1,.73,.47])
 return c
def iris():
 n=256
 y,x=(np.mgrid[0:n,0:n]/(n-1)-.5)*2
 r=np.sqrt(y*y+x*x)
 a=(np.arctan2(y,x)+pi)/tau
 fire=(.62+np.sin(911*a+r*.6)*.11+npr.uniform(.0,.39,512)[(a*511).astype(int)]+.08*field(n,46,49))
 grad=np.sqrt(np.clip((r-.206)*3.6,0,1))*(.485-.58*y)*fire*np.clip((1.02-r)*5,.1,1)
 return np.array([.08,.008,.012])+grad[:,:,None]*np.array([.77,.218,.016])+np.exp(-((r-.83)*24)**2)[:,:,None]*np.array([.22,.08,.05])
def mat(title,color,metal=.08,rough=.34,glow=None,pixels=None):
 m=bpy.data.materials.new(title); m.use_nodes=True
 nt=m.node_tree; bs=nt.nodes['Principled BSDF']; ip=bs.inputs
 ip['Base Color'].default_value=(*rgb(color),1); ip['Metallic'].default_value=metal; ip['Roughness'].default_value=rough
 if glow:
  ip['Emission Color'].default_value=(*glow,1); ip['Emission Strength'].default_value=1
 if pixels is not None:
  n=pixels.shape[0]
  img=bpy.data.images.new(title+' flecks',n,n,alpha=False)
  arr=np.ones((n,n,4),np.float32); arr[:,:,:3]=np.clip(pixels,0.,1.)
  img.pixels.foreach_set(arr.ravel()); img.update(); img.pack()
  node=nt.nodes.new('ShaderNodeTexImage'); node.image=img; nt.links.new(node.outputs['Color'],ip['Base Color'])
 return m
plate=mat("Manganese nacre","362435",.37,.245,pixels=nacre())
rim=mat("Copper growth edge","815542",.39,.275)
under=mat("Sulcus","26151F",.19,.42)
fold=mat("Tendon","77463D",.15,.32)
shell=mat("Spur","503539",.24,.3)
cilium=mat("Sensilla","AB745C",.24,.29)
lobe=mat("Wet scutum","692C2A",.08,.21)
rim2=mat("Collagen","A86551",.18,.31)
orb=mat("Ocellus","761611",.20,.126,(.027,.0007,.0001),iris())
spark=mat("Orange glint","FF9942",.04,.21,(1,.077,.009))
hot=mat("Cornea","FFF4AE",.00,.2,(1,.61,.32))
ember=mat("Deep amber","AA330C",.30,.13,(.33,.025,.003))

X=V((1,0,0));Y=V((0,1,0));Z=V((0,0,1))
def mix(a,b,t):return a+(b-a)*t
def bez(a,b,c,d,n):
 a,b,c,d=map(V,(a,b,c,d))
 return [a*(1-t)**3+b*(3*t*(1-t)**2)+c*(3*t*t*(1-t))+d*t**3 for t in (i/n for i in range(n+1))]
def ramp(t,a,b):
 u=min(1.,max(0.,(t-a)/(b-a)));return u*u*(3-2*u)
def vigilance(t):return ramp(t,.55,2.28)*(1-ramp(t,4.67,5.31))
class Unit:
 def __init__(self,name,pos=(0,0,0),parent=None):
  self.name=name; self.pos=V(pos); self.parent=parent; self.p=[];self.f=[];self.uv=[];self.materials=[];self.mats=[]
 def v(self,p,uv=(0,0)):
  self.p.append(V(p)-self.pos);self.uv.append(uv);return len(self.p)-1
 def face(self,m,f,rev=False):
  if m not in self.materials:self.materials.append(m)
  self.f.append(tuple(reversed(f)) if rev else tuple(f)); self.mats.append(self.materials.index(m))
 def grid(self,m,n,k,fun,rev=False,wrap=False,texture=None):
  ring=n if wrap else n+1
  rows=[]
  for j in range(k+1):
   row=[]
   for i in range(ring):
    u=i/n;v=j/k
    row.append(self.v(fun(u,v),texture(u,v) if texture else (u,v)))
   rows.append(row)
  for j in range(k):
   for i in range(n):
    l=(i+1)%ring
    self.face(m,(rows[j][i],rows[j][l],rows[j+1][l],rows[j+1][i]),rev)
 def tube(self,m,path,rad,n=6):
  ps=list(map(V,path)); nr=len(ps)
  if callable(rad):rad=[rad(i/(nr-1)) for i in range(nr)]
  if isinstance(rad,(float,int)):rad=[rad]*nr
  rings=[];a=None
  for i,p in enumerate(ps):
   h=(ps[min(nr-1,i+1)]-ps[max(0,i-1)]).normalized()
   if a is None:a=h.orthogonal().normalized()
   b=h.cross(a).normalized();a=b.cross(h).normalized()
   rings.append([self.v(p+(a*cos(tau*j/n)+b*sin(tau*j/n))*rad[i]) for j in range(n)])
  for i in range(nr-1):
   for j in range(n):
    l=(j+1)%n
    self.face(m,[rings[i][j],rings[i][l],rings[i+1][l],rings[i+1][j]])
  self.face(m,rings[0],True);self.face(m,rings[-1])
 def ball(self,m,o,r,n=8,k=5):
  o=V(o); r=V((r,r,r) if type(r) in (int,float) else r)
  def point(u,v):
   th=(v-.5)*(pi-.04);ph=tau*u
   return o+V((cos(th)*cos(ph)*r.x,cos(th)*sin(ph)*r.y,sin(th)*r.z))
  self.grid(m,n,k,point,wrap=True)
 def build(self,anim=None):
  mesh=bpy.data.meshes.new(self.name); mesh.from_pydata(self.p,[],self.f); mesh.update()
  for m in self.materials:mesh.materials.append(m)
  mesh.polygons.foreach_set('material_index',self.mats)
  mesh.polygons.foreach_set('use_smooth',[True]*len(self.mats))
  if plate in self.materials or orb in self.materials:
   uv=mesh.uv_layers.new(name='Folia')
   uv.data.foreach_set('uv',[val for l in mesh.loops for val in self.uv[l.vertex_index]])
  ob=self.obj=bpy.data.objects.new(self.name,mesh);sc.collection.objects.link(ob)
  if self.parent:ob.parent=self.parent.obj
  ob.location=self.pos-(self.parent.pos if self.parent else V((0,0,0)))
  rest=ob.location.copy()
  if anim:
   for fr in range(1,146,2):
    t=(fr-1)/24; w=vigilance(t); a=t*tau/6
    rot,scl,offset=anim(t,w,a)
    if rot:ob.rotation_euler=rot;ob.keyframe_insert(data_path='rotation_euler',frame=fr)
    if scl:ob.scale=scl;ob.keyframe_insert(data_path='scale',frame=fr)
    if offset:ob.location=rest+V(offset);ob.keyframe_insert(data_path='location',frame=fr)
  return self

# The underbody carries the hinged thoracic shield and two tendons for each leg.
base=Unit('Ventral keel')
def abdomen(u,v):
 q=sin(pi*v)**.48
 return (cos(u*tau)*q*(1.21-.67*v),-1.19+2.49*v,sin(u*tau)*q*.391-.067-.10*(v-.4)**2)
base.grid(under,36,23,abdomen,True,True)
for i in range(8):
 y=-.58+.226*i
 q=.292-.015*i**1.3
 center=V((0,y,-.430+.214*(i/8)**2))
 base.ball(shell,center,(q,.22,q*.72),14,9)
 for s in [-1,1]:
  base.tube(fold,bez(center+V((0,-.16,-q*.72)),center+V((s*q,-.12,-q*.62)),center+V((s*q,.05,-q*.37)),center+V((s*q*.83,.09,.1)),6),lambda u:.011+.018*sin(u*pi))
  for j in range(3):
   p=center+V((s*q*(.56+.12*j),.077*(j-1),-q*.52))
   base.tube(cilium,[p,p+V((s*.037,.045,-.062)),p+V((s*.058,.101,-.115-R()*.042))],[.009,.004,.0007],4)
for s in (-1,1):
 for j in range(5):
  y=-.81+j*.233
  x=.464+.106*j
  p=V((s*x,y,-.203+.053*j))
  base.ball(shell,p,(.251,.332,.192),11,7)
  for k in range(3):
   t=p+V((s*(.148-.033*k),-.034*k,-.144-.017*k))
   base.tube(fold,bez(t,t+V((s*.153,0,-.04)),t+V((s*.38,.07,-.067)),t+V((s*.361,.193,-.159)),6),lambda v:.004+.040*(1-v)**1.39,5)
  head=V((s*.23,y+.235,-.495+.057*j))
  base.tube(fold,bez(head,head+V((s*.36,-.083,-.068)),p+V((s*.39,.087,-.315)),p+V((s*.377,.17,-.246)),7),lambda u:.011+.038*(1-u),6)
base.build()

# Dorsal plates. Scallops on the leading lip reveal the stacked structure from above.
def dome(i,u,v):
 x=2*u-1; r=abs(x)
 widths=[1.33,1.22,1.08,.95,.81,.66,.54,.36]
 back=[.97,.99,.88,.80,.70,.56,.34,.035]
 start=[-1.405,-.96,-.57,-.18,.16,.48,.76,1.01]
 length=[.75,.73,.72,.67,.59,.49,.42,.40]
 width=mix(widths[i],back[i],v)
 xx=x*width
 yy=start[i]+v*length[i]+(.46 if i==0 else .189)*(r**2)*width-(.035+.005*i)*cos(3*pi*x)**2*(1-v)
 zz=[.33,.581,.754,.79,.73,.606,.445,.249][i]+[.217,.146,.022,-.056,-.12,-.155,-.183,-.27][i]*v
 zz+=.088*sin(v*pi)**.67-.046*v
 if i>0:zz+=.053-[0,.07,.073,.133,.211,.249,.263,.127][i]*min(1,v*1.55)-.017*exp(-((v-.124)/.071)**2)
 else: zz-=.041*v+.046*r**2
 zz-=(.207 if i==0 else .373)*r**1.8*width+.15*(i/8)*r**4
 zz+=.049*exp(-((x/.125)**2))-.041*(cos(2.55*pi*x+v*.5)**8)*r
 zz+=.009*sin(x*9+v*3+i*3)+.009*sin(x*32+i+v*5)*sin(v*8+x)+.004*sin(x*78-i*4+v*16)
 return V((xx,yy,zz))
lid=Unit('Rostral veil',(0,-.64,.39),base)
thorax=Unit('Black nacre',parent=base)
for i in range(8):
 unit=lid if i==0 else thorax
 def f(u,v):return dome(i,u,v)
 unit.grid(plate,36,11,f,texture=lambda u,v:(u if i%2 else 1-u,v*(.73+i*.031)))
 edge=[f(j/36,0) for j in range(37)]
 unit.tube(rim,edge,lambda t:.009+.0054*sin(pi*t),6)
 for u in (0,1):
  unit.tube(shell,[f(u,t/10) for t in range(11)],.025,6)
 def return_lip(u,v):
  p=f(u,0)
  return p+V((0,.17*v,-.086*sqrt(v)-.042*v))
 unit.grid(under,36,3,return_lip,True)
 if i>0:
  def arch(u,v):
   leading=f(u,0)
   inner=dome(i-1,u,.425)
   return leading.lerp(inner,v)+V((0,.055*sin(v*pi),-.047*sin(pi*v)))
  unit.grid(under,36,3,arch,True)
 if i>0:
  for s in (-1,1):
   p=f(int(s==1),.05)
   unit.tube(shell,[p,p+V((s*.042,.145,-.032)),p+V((s*.123,.271,-.094))],[.058,.029,.001])
lid.build(lambda t,w,a:((.338*(1-w)-.042*w+.026*sin(3*a),0,0),None,None))
thorax.build()

# Swept paired fins. Their trailing margins are lined with sensory hairs.
for s in [-1,1]:
 wing=Unit('Port ray' if s<0 else 'Starboard ray',(s*.78,-.27,.18),base)
 def ray(u,v):
  x=.426+2.67*u
  front=-.91+2.015*u**1.62
  aft=mix(.951,1.115,u)-.603*sin(pi*u)**.693+.345*exp(-((u-.266)*19)**2)
  y=mix(front,aft,v)
  z=.047-.588*u**2.8+.214*sin(u*pi)+.144*sin(pi*v)**.84*(1-u)-.157*exp(-10*u)
  z-=.185*v**2*(1-u)**.56+.057*sin(13*(v+.1*u))**2*(1-u)*v
  z+=.019*sin(v*7+u*13)*sin(u*pi)+.006*cos(29*u+35*v)
  z-=.112*(1-u)*abs(2*v-1)**4
  return V((s*x,y,z))
 wing.grid(plate,44,21,ray,s<0)
 # The concave girdle joins each ray to the thorax.
 def mantle(u,v):
  a=ray(.095+.499*u,v)
  b=V((s*(.739+1.23*u),mix(-1.05+.885*u**1.9,.616-.193*u+.201*cos(7*u),v),.135+.24*sin(v*pi)-.225*v-.042*cos(u*9+v*5)))
  p=a.lerp(b,(1-u)**.42)
  p.z+=.038+.028*sin(pi*u)+sin(v*pi)*.017*sin(25*u+2*v)
  p.z-=.132*(1-u)**5+.072*(1-u)**.46
  return p
 wing.grid(plate,23,11,mantle,s<0,texture=lambda u,v:(1-u,v))
 for v in [0,1]:
  wing.tube(rim,[mantle(j/23,v) for j in range(24)],lambda t:.013+.003*sin(t*pi),6)
 for j in range(5):
  p=mantle(.17*j,0)
  wing.tube(fold,bez(p,p+V((s*.032,0,-.12)),V((s*(.75+.094*j),-.662+.089*j,-.21)),V((s*(.68+.074*j),-.412+.061*j,-.28)),6),lambda u:.009+.024*(1-u),5)
 for end in (0,1):
  wing.tube(rim,[ray(j/44,end) for j in range(45)],lambda u:.003+.018*(1-u)**.78,6)
 # Trailing spicules and the lower tensile web
 for j in range(54):
  u=(j+.28+.37*R())/54
  p=ray(u,1)
  h=(.03+R()*.17)*(1-u**4)
  wing.tube(cilium,[p,p+V((s*h*.28,h*.29,-h*.38)),p+V((s*h*.52,h*.8,-h))],[.007,.0037,.00075],4)
 for j in range(6):
  h=.21+j*.126
  wing.tube(fold,[ray(h*(.68+.32*k/12),k/12)-Z*.022 for k in range(13)],lambda t:.012+.023*(1-t)*(1-h),6)
 for h in [.12,.57,.82]:
  wing.tube(shell,[ray(k/27,h+.086*sin(k/27*pi))-Z*.004 for k in range(28)],lambda t:.004+.017*(1-t)**.75,6)
 def flutter(t,w,a):
  bolt=ramp(t,4.67,5.4)*(1-ramp(t,5.4,6))
  return ((-.002-.044*sin(2*a),s*(-.011+.041*w+.047*cos(3*a)+.086*bolt),s*(-.042+.13*(1-w)+.16*bolt+.039*sin(2*a))),None,None)
 wing.build(flutter)

# The eye band retracts behind the lip. Each tier dilates at its own tempo.
mask=Unit('Cephalic lamina',(0,-.71,.157),base)
def bridge(x): return V((x,-1.277+.373*x*x,.091-.135*x*x))
def brow(u,v):
 x=1.38*(u*2-1)
 h=1-(abs(x)/1.46)**1.5
 return bridge(x)+V((0,-.055+.132*(v*2-1)**2+.016*sin(x*28),(.59*h+.059)*(v-.5)))
mask.grid(lobe,58,14,brow)
for h in [0,.08,.9]:
 mask.tube(rim2,[brow(i/56,h) for i in range(57)],lambda t:.006+.009*sin(t*pi))
# Paired hooked mandibles.
for s in (-1,1):
 for j in range(3):
  p=V((s*(.09+.112*j),-1.177+.045*j,-.163))
  mask.tube(fold,bez(p,p+V((s*.05,-.122,-.095)),p+V((-s*.04,-.08,-.25)),p+V((-s*.081,-.032,-.49+.067*j)),9),lambda t:.004+.105*(1-t)**.72,9)
  mask.tube(cilium,bez(p+.025*V((s,-2,0)),p+V((s*.049,-.199,-.13)),p+V((-s*.055,-.14,-.37)),p+V((-s*.099,-.044,-.516+.067*j)),8),lambda t:.001+.014*(1-t)**.84)
for i in range(28):
 x=(i-13.5)/10.5
 p=brow(.5+x/2.76,.035)
 h=(.03+.082*R())*(1.085-abs(x)/1.4)**.63
 mask.tube(rim2,[p,p+V((.0,.015,-h*.49)),p+V((x*.012,.033,-h))],[.036,.015,.002],6)
def maskanim(t,w,a):
 return ((.25*(1-w)-.024*w+.016*sin(a*3),0,0),(1,.81+.19*w,.48+.52*w),(0,.113*(1-w),-.029*(1-w)))
mask.build(maskanim)
def eye(unit,pos,h,side,m,grade):
 normal=V((side,-1,-.039)).normalized()
 tangent=Z.cross(normal).normalized()
 vertical=normal.cross(tangent)
 def irisball(u,v):
  co,si=cos(u*tau),sin(u*tau)
  ang=.009+v*(pi-.03)
  return pos+h*(normal*cos(ang)+(tangent*co+vertical*si)*sin(ang))
 def lens(u,v):
  d=.496*sin(v*3.135)
  return (.5+d*cos(u*tau),.5+d*sin(u*tau))
 n,k=[(8,5),(13,9),(21,14)][grade]
 unit.grid(m,n,k,irisball,True,True,texture=lens)
 # Mineralised sockets beneath the wet lenses
 def circle(u,rs,off):return pos+h*(rs*(tangent*cos(u*tau)+vertical*sin(u*tau))+normal*off)
 unit.tube(lobe,[circle(u/n,1.005,.124) for u in range(n+1)],h*.143,6 if grade else 4)
 if grade:
  unit.tube(rim2,[circle(.497+.467*u/n,.969,.3) for u in range(n+1)],h*.036,5)
  for i in range(7):
   p=circle(.538+.428*i/6,.827,.6)
   unit.tube(ember,[p,circle(.538+.428*i/6,.602,.811)],[h*.018,h*.003],4)
 p=pos+h*(normal*.921+tangent*.287+vertical*.273)
 unit.ball(spark,p,h*(.089 if grade else .15),6,4)
 if grade:
  unit.ball(hot,p+.072*h*normal,h*.046,6,4)
  unit.ball(spark,pos+h*(normal*.90+tangent*.132+vertical*.428),h*.044,5,3)
for s in (-1,1):
 for j,(x,r) in enumerate([(.178,.168),(.467,.112),(.687,.088),(.863,.069),(1.013,.056),(1.15,.045),(1.29,.039)]):
  p=bridge(s*x)+V((0,-.058,.012))
  unit=Unit('Ocelli  %s %d'%('L' if s<0 else 'R',j),p,mask)
  eye(unit,p,r,s*.623*x,orb,2 if j<2 else 1)
  for k in range(2):
   xx=x+r*(.44+.76*k)
   pp=bridge(s*xx)+V((0,-.078,-r*.97-.028+.007*k))
   eye(unit,pp,r*(.277+.088*k),s*.623*xx,orb,0)
  def track(t,w,a):
   dilate=ramp(t,.85+j*.109,1.421+j*.109)*(1-ramp(t,4.86-j*.053,5.13-j*.047))
   blink=exp(-(((t-(3.01+j*.065))/.086)**2))
   focus=.14+.86*dilate-.314*blink
   return ((.105*sin(3*a+.34*j),0,s*(.118*cos(4*a)+.03*sin(14*a+j))),(.49+.51*focus,.14+.86*focus,focus),(0,.048*(1-focus),0))
  unit.build(track)

# Cilia and sensory legs. Hinges sweep in sequence down the body.
for s in (-1,1):
 for i in range(5):
  x=.253+.129*i
  p=V((s*x,-.912+.182*i,-.195-.042*i))
  unit=Unit('Raptorial leg %s %d'%('L' if s<0 else 'R',i),p,base)
  reach=.517+.044*i
  joint=V((s*(x+reach*.52),p.y-.262-.037*i,-.451-.067*cos(i)))
  elbow=V((s*(x+reach*.798),p.y-.486-.044*i,-.703+.037*i))
  claw=V((s*(x+reach*.96),p.y-.593-.035*i,-.915+.063*i))
  core=bez(p,p+V((s*.223,-.183,-.059)),joint+V((s*.053,.125,.086)),joint,8)
  unit.tube(shell,core,lambda t:.053+.032*sin(t*pi)**.59,9)
  unit.ball(fold,joint,.071,8,5)
  fore=bez(joint,joint+V((s*.078,-.092,.04)),elbow+V((s*.01,.073,.092)),elbow,9)
  unit.tube(fold,fore,lambda t:.034+.025*(1-t)+.033*sin(pi*t),9)
  unit.tube(cilium,[p+V((.0,-.062,.025)) for p in fore[:6]],lambda t:.003+.011*(1-t),5)
  unit.tube(rim,bez(elbow,elbow+V((s*.037,-.046,-.044)),claw+V((s*.02,-.036,.072)),claw,6),lambda t:.002+.043*(1-t),7)
  for j in range(5):
   g=fore[j+1]
   unit.tube(rim,[g+.053*s*X-Z*.038,g+.046*s*X-Y*.026-Z*.052,g+.010*s*X-Y*.055-Z*.039],[.011,.009,.007],4)
  # Fine barbs line the forward tarsus
  for j in range(13):
   which=fore if j<7 else core
   q=which[j%7+1]
   h=.092+R()*.121
   v=V((s*(-.94 if j%2==0 else .9),.34*R()-.65,-.94))*h
   unit.tube(cilium,[q-.047*Y,q+.59*v-.024*Y,q+v-.04*Z],[.014,.006,.0009],4)
  tip=V((s*(-.17+R()*.759+.117*i),-.481-R()*.764+.218*i,-.339-R()*.357+.074*i))
  path=bez(elbow,elbow+V((s*.136,-.12,-.16)),elbow+tip+V((s*-.376,-.067,.16)),elbow+tip,17)
  unit.tube(fold,path,lambda t:.0011+.015*(1-t)**1.49,5)
  unit.tube(cilium,path[8:],lambda t:.0007+.006*(1-t)**1.24,4)
  def leg(t,w,a):
   bend=ramp(t,.479+i*.182,1.52+i*.171)*(1-ramp(t,4.64+.039*i,5.012+.04*i))
   twitch=(.096*sin(8*a+i)+.021*cos(21*a+i)+.051*sin(5*a-i))*bend
   return ((2.093*(1-bend)+.183*bend+.21*sin(2*a+i)*bend+twitch,s*(-.089-.002*i)*bend,s*(.15*cos(i*.64+a)-.072*i+twitch)*bend),(.227+.773*bend,)*3,None)
  unit.build(leg)

sc.frame_set(1)
print('Faces',sum(len(p.vertices)-2 for o in sc.objects for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=str(root/'models/Tick.glb'),export_format='GLB',export_yup=True,export_animations=True,export_animation_mode='SCENE',export_force_sampling=True,export_anim_slide_to_zero=True,export_frame_step=2,export_anim_scene_split_object=False,export_optimize_animation_size=True,export_materials='EXPORT',export_image_format='AUTO')
if '--proof' in sys.argv:
 sc.render.engine='CYCLES'; sc.cycles.use_denoising=False; sc.cycles.samples=8
 sc.render.resolution_x=936; sc.render.resolution_y=624; sc.render.resolution_percentage=100
 sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=96
 sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
 sc.world=bpy.data.worlds.new("Saturn")
 sc.world.use_nodes=True
 w=sc.world.node_tree; bg=w.nodes['Background']; lightpath=w.nodes.new('ShaderNodeLightPath'); shade=w.nodes.new('ShaderNodeMixRGB')
 shade.inputs[1].default_value=(.18,.15,.23,1);shade.inputs[2].default_value=(.009,.005,.006,1)
 w.links.new(lightpath.outputs['Is Camera Ray'],shade.inputs[0]);w.links.new(shade.outputs[0],bg.inputs['Color'])
 def face(o,at=(0,0,0)):
  o.rotation_euler=(V(at)-o.location).to_track_quat('-Z','Y').to_euler()
 def area(loc,power,color,size):
  bpy.ops.object.light_add(type='AREA',location=loc)
  o=bpy.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=color;face(o)
 area((-3,-4,6),560,(.75,.81,1.),2.5)
 area((1,-4,-2),142,(1.,.65,.44),2)
 area((3,4,3),775,(1,.83,.69),2)
 area((-6,6,.3),379,(.62,.76,1),3)
 bpy.ops.object.camera_add();sc.camera=cam=bpy.context.object;cam.data.lens=69
 for f,d in [(69,(-.677,-1,.431)),(84,(.01,-1,-.065)),(10,(.58,-1,.52)),(129,(-.52,-1,.24)),(34,(-.457,-1,.072)),(74,(.001,.01,1)),(67,(.1,-.56,-.9))]:
  sc.frame_set(f)
  cam.location=V(d).normalized()*(14.0 if abs(d[0])>.4 else 14.2)
  face(cam,(0,-.05,-.23 if f<120 else 0))
  sc.render.filepath=str(root/('proof/tick%03d.jpg'%f));bpy.ops.render.render(write_still=True)
