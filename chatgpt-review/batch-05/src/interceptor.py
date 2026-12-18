"""OL-1. Run blender -b -t 2 --python src/interceptor.py to build the animated glTF. Pass -- qa to also render stills."""
import bpy as b, numpy as np, sys, math, struct, binascii, zlib, tempfile
from math import sin,cos,pi
from pathlib import Path
from mathutils import Vector as V
root=Path(__file__).resolve().parents[1]
(root/'models').mkdir(exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
S=b.context.scene
S.render.fps=24
S.frame_start=1
S.frame_end=145

def rgb(t):
 return [(int(t[i:i+2],16)/255)**2.2 for i in (0,2,4)]
def mat(name,color,metal=.1,rough=.4,glow=0):
 m=b.data.materials.new(name)
 m.use_nodes=True
 m.use_backface_culling=True
 bs=m.node_tree.nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=rgb(color)+[1]
 bs.inputs['Metallic'].default_value=metal
 bs.inputs['Roughness'].default_value=rough
 if glow:
  bs.inputs['Emission Color'].default_value=rgb(color)+[1]
  bs.inputs['Emission Strength'].default_value=glow
 return m
ceram=mat("Alumina | tiled thermal blanket","ffffff",.15,.48)
enam=mat('Cream','e5d6bb',.16,.42)
beige=mat('Spare tiles','b09c80',.2)
orange=mat('Dayglow','dc4b14',.1)
glass=mat('Sensor glass','16131b',.52,.12)
edge=mat('Edge trim','6e6259',.7,.26)
rubber=mat('Foam','241e1c',.06,.66)
carbon=mat('C-C composite','494040',.45,.42)
cavity=mat('Chamber','0f0a0a',.08,.8)
titan=mat('Exhaust alloy','807069',.63,.34)
nickel=mat('Nickel','c0b8ad',.74,.24)
bronze=mat('Braze','af6a29',.67,.34)
gold=mat('Optical link reflector','ffc130',.64,.18)
sun=mat('Reflector surface','ffd16b',.48,.15,.22)
light=mat('Strobe','ffac20',0,.2,4.)
red=mat('LED','ff2e10',0,.2,4.)
blue=mat('Plasma envelope','208eff',0,.45,2.)
ice=mat('Plasma core','93eaff',0,.1,3.)
# A single tiled decal sheet. Rows group standard tiles, marked tiles, TPS and signage.
def sheet():
 seed=np.random.default_rng(207)
 n=256
 y,x=np.mgrid[:n,:n]
 atlas=np.zeros((4*n,4*n,3),'uint8')
 def rnd(sz=1):
  return seed.normal(size=(n//sz,n//sz)).repeat(sz,0).repeat(sz,1)
 for i in range(16):
  base={1:[220,81,24],2:[53,48,47],5:[212,199,175],9:[174,160,146],10:[62,50,45],11:[193,61,17],13:[112,94,81],14:[142,128,116]}.get(i,[229,217,195])
  color=np.broadcast_to(np.array(base,dtype=float),(n,n,3)).copy()
  tx,ty=[(2,2),(2,2),(4,4),(1,1),(3,1),(2,1),(1,1),(1,1),(2,2),(1,3),(4,1),(1,2),(1,1),(1,1),(1,1),(2,1)][i]
  ex,ey=x*tx%n/tx,y*ty%n/ty
  border=np.minimum.reduce([ex,ey,n/tx-ex,n/ty-ey])
  for xx in range(tx):
   for yy in range(ty):
    color[(x*tx//n==xx)&(y*ty//n==yy)]*=seed.uniform(.89,1.055)
  if i in [3,5,6,7,15]:
   color[:,120:125]*=.72
   color[:,125:127]+=23
   for yy in [11,n-11]:
    for xx in [113,133]:
     color[(x-xx)**2+(y-yy)**2<3.5**2]=[85,65,44]
  if i==6: # OL-1 registration
   glyph=['0111001000000000000100','1000101000000000001100','1000101000000000010100','1000101000001110000100','1000101000000000000100','1000101000000000000100','0111001111100000011111']
   for j,row in enumerate(glyph):
    for k,c in enumerate(row):
     if c=='1':
      color[68+j*17:68+j*17+18,52+k*8:52+k*8+11]=[88,80,77]
  if i==7:
   # Angled fleet insignia is also carried by the TH-3.
   for i0,ink in enumerate(((192,58,18),(226,123,17),(19,87,104))):
    stripe=x+.29*(y-111)-64-45*i0
    color[(stripe>=0)&(stripe<35)&(y>=61)&(y<=171)]=ink
  if i==5:
   color[40:88,79:180]=[102,69,38]
   color[44:84,83:176]=[205,191,157]
   for l in [51,60,69]:color[l:l+4,98:162]=[104,87,76]
   color[193:212,38:115]=[179,60,22]
  if i in [8,15]:
   color[42:79,29:225]=[66,52,40]
   color[45:76,36:220]=[223,146,45]
   for k in range(5):color[49:72,53+35*k:67+35*k]=[47,32,17]
  if i==12:
   color[37:214,42:214]=[111,98,81]
   color[40:211,45:211]=[37,32,30]
   for j in range(8):
    color[45+j*21:50+j*21,49:208]=[177,159,133]
    color[50+j*21:55+j*21,49:208]=[103,87,67]
  if i==13:
   color[8:248,8:248]=[48,37,29]
   for xx in [66,190]:
    for yy in [66,190]:
     r=(x-xx)**2+(y-yy)**2
     color[r<53**2]=[168,131,88]
     color[r<43**2]=[14,12,13]
  if i==14:
   color[14:243,19:236]=[67,56,54]
   color[20:237,24:231]=[93,87,83]
   for j in range(11):color[27+j*19:32+j*19,26:227]=[32,26,20]
  # Soft stains, etched edge highlights and relief around semi-recessed fasteners
  grime=rnd()*4+rnd(2)*2+rnd(4)*1.7+rnd(8)*1.4+rnd(16)*1.2+seed.normal(size=(1,n))*1.7
  grime-=np.exp(-border/12)*(28+rnd(8)*7)
  for _ in range(17):
   ix,iy=seed.integers(0,n,2)
   length=seed.uniform(6,63)
   grime-=np.exp(-((x-ix)/length)**2-((y-iy)/seed.uniform(.6,4))**2)*seed.uniform(6,40)
  seam=2.6 if i not in [2,10] else 1.9
  color[border<seam]*=.26
  color[(ex>=seam)&(ex<seam+1.8)]+=40
  color[(ey>=seam)&(ey<seam+1.8)]+=35
  if i not in [2,10,13,14]:
   for ax in (10,n/tx-10):
    for ay in (11,n/ty-11):
     r2=(ex-ax)**2+(ey-ay)**2
     color[r2<5.1**2]=[131,108,77]
     color[r2<3.8**2]=[193,163,131]
     color[r2<2.6**2]=[57,46,39]
     grime-=np.exp(-((ex-ax)/3.5)**2-((ey-ay)/12)**2)*24
  color+=grime[:,:,None]
  atlas[(i//4)*n:(i//4+1)*n,i%4*n:(i%4+1)*n]=np.clip(color,0,255).astype('uint8')
 return atlas
def png(tile):
 def chunk(n,d):return struct.pack('!I',len(d))+n+d+struct.pack('!I',binascii.crc32(n+d))
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!IIBBBBB',tile.shape[1],tile.shape[0],8,2 if tile.shape[2]==3 else 6,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\0'+row.tobytes() for row in tile),7))+chunk(b'IEND',b'')
with tempfile.TemporaryDirectory() as tmp:
 path=Path(tmp)/'OL-1_Thermal.png';path.write_bytes(png(sheet()))
 img=b.data.images.load(str(path))
 img.pack()
nt=ceram.node_tree
tex=nt.nodes.new('ShaderNodeTexImage');tex.image=img
nt.links.new(tex.outputs['Color'],nt.nodes.get('Principled BSDF').inputs['Base Color'])
# Emission fades towards the jet tip. Keep an opaque hot core inside the blue envelope.
v,u=np.mgrid[:128,:128]/127
shiver=(.96+.04*np.sin(u*2*np.pi*9+np.sin(v*12)))**2
glow=np.empty((128,128,4),dtype=np.uint8)
glow[:,:,:3]=[38,148,255]
glow[:,:,3]=np.clip(np.power(1-v,1.45)*shiver*227,0,255)
glow[:2]=glow[2]
glow[-1]=glow[-2]
with tempfile.TemporaryDirectory() as tmp:
 path=Path(tmp)/'OL-1_Exhaust.png';path.write_bytes(png(glow))
 plume=b.data.images.load(str(path));plume.pack()
nt=blue.node_tree
tex=nt.nodes.new('ShaderNodeTexImage');tex.image=plume
bs=nt.nodes.get('Principled BSDF')
nt.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
nt.links.new(tex.outputs['Alpha'],bs.inputs['Alpha'])
blue.surface_render_method='BLENDED'
scale=1/65
C=V((0,195,0))
# Facets are supplied with outward normal hints. Split at seams for clean hard shading.
class Part:
 def __init__(self,name,pivot=C):
  self.name=name; self.pivot=V(pivot);self.faces=[];self.mat=[];self.uv=[];self.points=[];self.pool={};self.idx=[]
 def face(self,points,m,hint=None,flip=False,uv=None):
  points=[V(p) for p in points]
  if uv==None:uv=[(0,0),(1,0),(1,1),(0,1)][:len(points)] if len(points)<=4 else [(0,0)]*len(points)
  if hint is not None and (points[1]-points[0]).cross(points[2]-points[0]).dot(V(hint))<0:
   points.reverse();uv=uv[::-1]
  if type(m)==int:
   uv=[((m%4+.004+.992*(1-u if flip else u))*.25,1-(m//4+.004+.992*v)*.25)for u,v in uv];m=ceram
  else:uv=[(0.,0.)]*len(points)
  if m not in self.mat:self.mat.append(m)
  ids=[]
  for p in points:
   k=tuple(p)
   if k not in self.pool:self.pool[k]=len(self.points);self.points.append(tuple((p-self.pivot)*scale))
   ids.append(self.pool[k])
  self.faces.append(ids);self.uv.extend(uv);self.idx.append(self.mat.index(m))
 def make(self):
  data=b.data.meshes.new(self.name)
  data.from_pydata(self.points,[],self.faces)
  uv=data.uv_layers.new()
  uv.data.foreach_set('uv',np.array(self.uv,dtype='float32').ravel())
  for m in self.mat:data.materials.append(m)
  data.polygons.foreach_set('material_index',np.array(self.idx,dtype='int32'))
  # Adjacent tube sections can share a cap. Discard coincident faces before export.
  data.validate(clean_customdata=True)
  data.update()
  o=b.data.objects.new(self.name,data);S.collection.objects.link(o)
  o.location=(self.pivot-C)*scale
  return o
h=Part('OL-1 | Interceptor')
def box(p,size,m,t=h):
 x,y,z=[d*.5 for d in size]
 for a in (-1,1):
  for q,r,s,H in [((a*x,0,0),(0,y,0),(0,0,z),(a,0,0)),((0,a*y,0),(x,0,0),(0,0,z),(0,a,0)),((0,0,a*z),(x,0,0),(0,y,0),(0,0,a))]:
   c=V(p)+V(q);u=V(r);v=V(s)
   t.face([c-u+v,c+u+v,c+u-v,c-u-v],m,H)
def rod(a,b,r,m,n=8,r2=None,t=h,caps=True):
 a,b=V(a),V(b)
 w=(b-a).normalized();u=w.orthogonal().normalized();v=u.cross(w)
 d=[u*cos(i*2*pi/n)+v*sin(i*2*pi/n)for i in range(n)]
 A=[a+j*r for j in d];B=[b+j*(r if r2==None else r2) for j in d]
 for i,j in enumerate(d):t.face([A[i-1],A[i],B[i],B[i-1]],m,j)
 if caps:
  t.face(A,m,-w);t.face(B,m,w)
def pipe(points,r,m,n=7,t=h):
 for p,q in zip(points,points[1:]):rod(p,q,r,m,n,t=t,caps=False)
def spindle(x,z,arr,n=32,t=h):
 # Ring profiles about the thrust axis; inner and outer faces can share one continuous lathe.
 for (y1,r1,_),(y2,r2,m) in zip(arr,arr[1:]):
  def pt(i,y,r):
   a=i*2*pi/n
   return (x+r*cos(a),y,z+r*sin(a))
  for i in range(n):
   a=(i+.5)*2*pi/n
   uv=[((i%4)/4,0),(i%4/4,1),((i%4+1)/4,1),((i%4+1)/4,0)]
   t.face([pt(i,y1,r1),pt(i,y2,r2),pt(i+1,y2,r2),pt(i+1,y1,r1)],m,((y2-y1)*cos(a),r1-r2,(y2-y1)*sin(a)),uv=uv)
# Hull stations measured from probe tip. Chine, upper rail, belt, keel.
stations=[(0,1.9,2.5,-2.5),(44,14,10,-8),(64,20,13,-11),(86,27,16,-14),(106,33,19,-17),(131,39,22,-20),(163,47,26,-23),(203,56,30,-26),(223,57,31,-27),(255,53,30,-28),(297,48,28,-28),(327,42,26,-28),(360,37,25,-26)]
def seam(y,w,top,btm):
 return [(0,y,top),(w*.57,y,top),(w*.69,y,top*.9),(w,y,top*.11),(w,y,btm*.57),(w*.79,y,btm),(0,y,btm)]
for s in (-1,1):
 rings=[seam(y,w*s,top,btm) for y,w,top,btm in stations]
 for k,(a,d) in enumerate(zip(rings,rings[1:])):
  for j,hint in enumerate([(0,0,1),(s,0,1),(s,0,1),(s,0,0),(s,0,-1),(0,0,-1)]):
   M=2 if j>=5 else 1 if 1<=k<=2 else (3 if k<=4 else 0)
   if j==2 and k in [5,6]:M=7 if k==5 else 6
   if j==3 and k in [3,9]:M=3 if k==3 else 12
   if j==2 and k==7:M=0
   if j==0 and k==2:M=3
   if j==4 and k>=3:M=10
   if j==1 and k>=3:M=9
   h.face([d[j],a[j],a[j+1],d[j+1]],M,hint,flip=s>0)
 h.face(rings[0],beige,(0,-1,0));h.face(rings[-1],carbon,(0,1,0))
 # Twin longitudinal rails above the antenna tray
 for r,off,m in [(2,0,edge),(1.2,1.05,nickel)]:
  rod((8*s,65,13.5+off),(14*s,136,23+off),r,m)
 rod((8*s,64,14.6),(8*s,66,14.6),1,cavity)
 for y in [79,99,105,111,117]:
  x=8+(y-65)*6/71;z=14.4+(y-65)*9/71
  rod((s*x,y,z),(s*(x+.14),y+1.6,z+.2),1.72,edge)
 box((14*s,126,24.3),(5,7,2),bronze)
 box((14*s,128,23),(5,10,3),beige)
 box((14*s,129,24.6),(3,6,.6),edge)
 # Flush thermal armour flows from nose to tail. There is no raised flight deck.
 # The small reflector drive rides on a ribbed equipment rail separate from the hull.
 for y0,y1,z0,z1 in [(131,163,22.5,26.5),(163,203,26.5,30.5),(203,223,30.5,31.5),(223,255,31.5,30.5)]:
  x1=s*(15.1+.058*(y0-131))
  x2=s*(15.1+.058*(y1-131))
  h.face([(0,y0,z0),(x1,y0,z0),(x2,y1,z1),(0,y1,z1)],9 if y0==203 else 3,(0,0,1))
  rod((x1,y0,z0),(x2,y1,z1),.74,nickel)
  if y0!=131:rod((x1*.74,y0,z0+.6),(x2*.74,y1,z1+.6),.95,bronze)
  for y in [y0+4,y1-5]:
   f=(y-y0)/(y1-y0)
   z=z0+f*(z1-z0)
   box((x1*(1-f)+x2*f,y,z+1),(4,3,1.9),beige)
 # Mirror base. Open truss, four vibration dampers, visible conduits.
 box((s*10,189,31.7),(5,32,5.1),carbon)
 for y in [176,199]:
  rod((s*10,y,33),(s*8,y,44),1.5,titan)
  rod((s*10,y,34),(s*10,y,38),2.3,bronze)
  rod((s*10,y,42),(s*10,y,44),2.15,edge)
 rod((s*10,177,43),(s*10,198,33),1.12,nickel)
 rod((s*10,177,33),(s*10,198,43),1.12,nickel)
 box((s*23,212,31.6),(6,20,3),3)
 pipe([(s*24,241,30),(s*24,206,34),(s*21,201,35),(s*15,201,44)],1.22,edge)
 # Short ceramic covers outboard of the mirror.
 for u in range(4):
  y=146+u*6
  box((s*21,y,25.4+u*.71),(6.7,4.6,2.72),9)
 for y in range(211,239,5):
  box((s*27,y,31),(2.8,2,1.9),bronze)
 # Forward truss and hydraulics
 for i in range(4):
  x=s*(42+i*4)
  z=19+i%2*8
  rod((x,211,z),(x,279,z+2),2.8,[carbon,nickel,rubber,bronze][i])
  for u in [220+i*2,238+2*i,260-i]:
   rod((x,u,z+(u-211)*.03),(x,u+3,z+(u-211)*.03),3.2,bronze if u%2 else titan)
  for u in range(241+2*i,254+2*i,2):
   rod((x,u,z+1.1),(x,u+.75,z+1.1),2.93,edge)
 for y,z in [(211,22),(216,23)]:
  box((s*48,y,z),(17,6,17),3 if y==211 else carbon)
 pipe([(s*40,222,24),(s*29,242,29),(s*27,259,29),(s*40,277,29)],1.4,edge)
 # Ventral RCS blocks
 box((s*24,305,-22),(23,91,16),edge)
 box((s*24,305,-26),(21,92,12),10)
 box((s*24,350,-20),(20,20,21),beige)
 box((s*24,361,-20),(18,2,19),rubber)
 for dx in [-4,4]:
  for dz in [-4,4]:
   rod((s*24+dx,362,-20+dz),(s*24+dx,364,-20+dz),3,bronze,10,3.65)
   rod((s*24+dx,363,-20+dz),(s*24+dx,364.2,-20+dz),2.85,cavity,10)
 box((s*39,291,-10),(13,56,22),9)
 box((s*39,263,-10),(12,3,20),13)
 # Port plumbing, service hatch and shrouded thruster fairing
 box((s*47,291,-10),(21,70,26),edge)
 box((s*48,291,-10),(19,68,23),9)
 box((s*48,256,-10),(19.7,2,23),13)
 box((s*57.8,291,-10),(1.25,49,18),14)
 for yy in [265,285,315]:box((s*58,yy,-9),(2,2.4,22),beige)
 for dz in [-5.4,4.5]:
  for dx in [43.5,52.5]:
   rod((dx*s,254,-10+dz),(dx*s,253,-10+dz),4.2,bronze,14,4.2)
   rod((dx*s,253,-10+dz),(dx*s,252.8,-10+dz),3.45,cavity,14)
 box((s*47,191,-11),(14,8,6),carbon)
 rod((51*s,191,-11),(55*s,191,-11),3,edge,10)
 for y in (218,226,234,242):
  box((s*53,y,-9),(8,5.5,7),edge)
  box((s*57,y,-9),(1.3,4.8,6.5),carbon)
 # Fine hydraulic lines and connector manifold between the guidance package and engines
 for x,z in [(34.6,29),(39,23),(44,15),(54,11),(60,19)]:
  pipe([(s*(x-5),213,z+1),(s*x,224,z),(s*x,252,z),(s*(x-3),265,z+1),(s*(x-6),272,z+2)],1.4,nickel if x<40 else edge)
  for y in [230,248]:rod((x*s,y,z),(x*s,y+3,z),2.1,bronze,9)
 for x in [39,45,51]:
  z=29 if x==45 else 18
  rod((x*s,213,z),(x*s,221,z),3.7,edge,10)
  rod((x*s,219,z),(x*s,223,z),3.2,bronze,10)
 for y in [227,245,262]:
  box((s*53,y,10),(13,3,8),titan)
  box((s*60,y,12),(2,4,10),bronze)
 pipe([(s*58,210,18),(s*61,225,12),(s*61,265,12),(s*57,272,14)],1.6,edge)
 # Sloped armour cap above the engine manifold
 h.face([(s*44,200,31),(s*58,200,25),(s*58,215,26),(s*44,215,33)],5,(s,0,1))
 h.face([(s*44,200,31),(s*58,200,25),(s*58,200,9),(s*44,200,14)],12,(0,-1,0))
 h.face([(s*44,215,33),(s*58,215,26),(s*58,215,9),(s*44,215,14)],carbon,(0,1,0))
 box((s*50,207,19),(17,13,13),5)
 box((s*54,209,16),(13,6,21),beige)
 box((s*60.8,209,19),(.5,5,9),14)
 # Starboard and port gas ports
 h.face([(s*27.4,86,1.5),(s*33.4,106,1.5),(s*33.4,106,-7),(s*27.4,86,-7)],edge,(s,0,0))
 for yy in (90,96,102):
  X=27.75+(yy-86)*.3
  rod((s*(X-1),yy,-3.2),(s*(X+.47),yy,-3.2),2.72,bronze,12)
  rod((s*(X+.47),yy,-3.2),(s*(X+.65),yy,-3.2),2.13,rubber,12)
 rod((s*42,147,-4),(s*45,147,-4),3.7,bronze,12)
 rod((s*44,147,-4),(s*45.3,147,-4),2.93,carbon,12)
 rod((s*44,147,-4),(s*45.5,147,-4),2,glass,12)
 # Wing taper and leading edge. Follow the diagonal sweep into the nacelles.
 wing=[(33,181,343,1,8),(53,214,340,1,7),(74,235,337,0,6),(94,258,334,-1,5),(118,278,332,-2,3.6),(132,289,331,-3,2.5)]
 chord=[0,.042,.33,.66,.84,1]
 for i,(u,v) in enumerate(zip(wing,wing[1:])):
  def waypoint(segment,t,sign):
   x,y1,y2,z,d=segment
   return (s*x,y1*(1-t)+y2*t,z+sign*d*(.3 if t==0 or t==1 else .68 if t>=.84 else 1))
  for j,(p,q) in enumerate(zip(chord,chord[1:])):
   for a in [-1,1]:
    M=10 if a<0 and i==0 else 1 if j==4 or i==4 else 7 if i==2 and j==1 and a>0 else 15 if i==1 and j==1 else 3 if i>2 or j==0 else 0
    h.face([waypoint(u,q,a),waypoint(u,p,a),waypoint(v,p,a),waypoint(v,q,a)],M,(0,0,a),flip=s>0)
   if a>0 and j>0:
     for r in [.07,.93]:
      for f in [.07,.93]:
       p1=V(waypoint(u,p,1)).lerp(V(waypoint(u,q,1)),f)
       p2=V(waypoint(v,p,1)).lerp(V(waypoint(v,q,1)),f)
       pt=p1.lerp(p2,r)
       rod(pt-V((0,0,.1)),pt+V((0,0,.12)),.42,edge,6,.36)
   if i==4:h.face([waypoint(v,p,1),waypoint(v,q,1),waypoint(v,q,-1),waypoint(v,p,-1)],orange,(s,0,0))
  for p in (0,1):
   h.face([waypoint(u,p,1),waypoint(v,p,1),waypoint(v,p,-1),waypoint(u,p,-1)],orange if i==4 or p==1 else beige,(0,p*2-1,0))
 # Exhaust housing
 x=s*41
 z=17
 spindle(x,z,[(269,17,None),(273,20.6,titan),(278,21.5,edge),(280,22,beige),(295,22,3),(296,22.2,nickel),(317,22,8),(327,22,3),(330,22,titan),(333,22,beige),(335,22.4,edge),(339,22,titan),(349,21,3),(352,21.4,beige),(354,21,carbon),(356,19,nickel),(361,19,carbon),(362,20,titan),(366,20,titan),(367,20.8,carbon),(370,21,carbon),(371,21.25,titan),(373,21,edge),(387,20,10),(390,19,titan),(390,17.5,nickel),(386,17,carbon),(365,12,rubber),(362,12,bronze)],32)
 spindle(x,z,[(277,18,None),(272,18,edge),(269,17,nickel),(268,15.5,titan),(266,15,nickel),(266,13,titan),(270,13,cavity),(272,13,bronze),(275,13,edge)],32)
 rod((x,275,z),(x,362,z),17,cavity,32,12)
 # Heat shield ribs and bolted combustion chamber
 for a in range(16):
  v=2*pi*a/16
  X,Z=cos(v),sin(v)
  rod((x+X*10,363,z+Z*10),(x+X*15.7,386,z+Z*15.7),.72,edge,5)
  rod((x+X*20.8,376,z+Z*20.8),(x+X*20.1,387,z+Z*20.1),.42,titan,5)
  rod((x+X*18,270,z+Z*18),(x+X*21,278,z+Z*21),.53,nickel,5)
  rod((x+X*5,270,z+Z*5),(x+X*12,271,z+Z*12),.9,titan,6)
  for y,r in [(270,18),(288,22),(334,22.15),(368,20.6)]:
   rod((x+X*(r-.15),y,z+Z*(r-.15)),(x+X*(r+.39),y,z+Z*(r+.39)),.74,bronze if y==288 else edge,6)
  if a%4==1:
   A=(x+X*22,301,z+Z*22);B=(x+X*22,318,z+Z*22)
   rod(A,B,.63,nickel,6)
 for y,r in [(282,21.85),(296,22.15),(328,22.25),(353,21.37),(377,20.9)]:
  spindle(x,z,[(y-.25,r-.1,None),(y,r+.3,edge),(y+.91,r+.3,titan),(y+1.19,r-.1,edge)],32)
 rod((x,267,z),(x,273,z),6,edge,10)
 rod((x,364,z),(x,383,z),6,titan,16,2.8)
 rod((x,382,z),(x,383.2,z),2.5,cavity,16)
 # Vertical stabilisers
 sections=[(24,252,340,25,3.),(26,265,345,36,2.75),(30,293,354,63,2.32),(32,306,359,79,2.),(32.75,311,362,85,1.7)]
 for i,(u,v) in enumerate(zip(sections,sections[1:])):
  def fin(segment,f,sign):
   x,y1,y2,z,d=segment
   return (s*(x+sign*d*(.32 if f in (0,1) else 1)),y1*(1-f)+y2*f,z)
  for p,q in [(0,.08),(.08,.38),(.38,.76),(.76,1)]:
   for a in [-1,1]:
    M=11 if i==3 or q==1 else 7 if i==2 and q==.38 else 3 if p==0 or i in [0,2] else 0
    h.face([fin(v,q,a),fin(v,p,a),fin(u,p,a),fin(u,q,a)],M,(a*s,0,0),flip=s>0)
   if i==3:h.face([fin(v,p,1),fin(v,q,1),fin(v,q,-1),fin(v,p,-1)],orange,(0,0,1))
  for p in [0,1]:h.face([fin(u,p,1),fin(v,p,1),fin(v,p,-1),fin(u,p,-1)],orange if p==1 or i==3 else beige,(0,p*2-1,0))
 box((s*22,296,26),(10,77,6),9)
 pipe([(s*24,254,28),(s*25,266,37),(s*30,294,64),(s*32,307,79)],.75,beige)
 for yy in (279,304,329):
  box((s*26,yy,35),(7,5,3),edge)
  rod((s*26,yy,35),(s*30,yy,35),1.,titan,8)
 box((s*33,315,81),(4,5,5),bronze)
 # Small independent beacons, using diagonal emissive facets to catch overhead light
 for j,(pos,r,m) in enumerate([((s*131,291,-3),2.4,red if s>0 else light),((s*34,313,82),2.22,light)]):
  blink=Part(f'Lamp {s:+} | {j}',pos)
  d=V(pos)
  rod(d+V((0,-r,0)),d,.47*r,m,8,r,t=blink)
  rod(d,d+V((0,r,0)),r,m,8,.47*r,t=blink)
  lamp=blink.make()
  for f in range(1,146,3):
   a=(f-1+9*j+3*s)%36
   q=1.22 if a<5 else (.81 if j in (1,0) else .28)
   lamp.scale=(q,)*3;lamp.keyframe_insert(data_path='scale',frame=f)
 # Bell glow and short, feathered blue plasma filaments
 burn=Part('Main thrust '+str(s),(x,385,z))
 # Larger translucent shells overlap the hot core to vary the apparent density.
 spindle(x,z,[(384,7,None),(388,9.5,ice),(393,8,ice),(399,4,ice),(403,.15,ice)],24,t=burn)
 for profile in ([(385,14,.05),(395,14.3,.2),(420,9,.65),(455,.15,.991)],[(388,8.2,.06),(408,6,.37),(423,3.4,.64),(442,.05,.99)],[(388,15.5,.52),(399,15,.76),(428,5.5,.99),(446,.08,.996)]):
  for (y0,r0,v0),(y1,r1,v1) in zip(profile,profile[1:]):
   for j in range(32):
    def point(k,Y,R):
     a=k*2*pi/32
     return x+R*cos(a),Y,z+R*sin(a)
    a=(j+.5)*2*pi/32
    u0=j/32;u1=(j+1)/32
    burn.face([point(j,y0,r0),point(j,y1,r1),point(j+1,y1,r1),point(j+1,y0,r0)],blue,(cos(a),0,sin(a)),uv=[(u0,1-v0),(u0,1-v1),(u1,1-v1),(u1,1-v0)])
 flame=burn.make()
 for f in range(1,146):
  t=(f-1)/24
  power=max(0,min(1,(t-2.25)*4,(4.75-t)*3))
  power=power**2*(3-2*power)
  flame.scale=(.04+.96*power,.001+power*(1+.08*sin(t*50+s)+.06*cos(t*38)),.04+.96*power)
  flame.keyframe_insert(data_path='scale',frame=f)
# Aft avionics
box((0,361,0),(33,6,46),edge)
box((0,365,2),(27,2,26),12)
box((0,365,20),(26,2,9),14)
box((0,365,-19),(26,2,10),14)
box((0,236,33),(12,9,5),beige)
box((0,233,36),(9,6,3),bronze)
# Monocular tracking head. The off-axis, cylindrical barrel steps out of its
# bolted mount and exposes only one small, optically coated objective.
iris=mat('STAR 3 | dichroic lens','126376',.5,.18)
x=-8.5
box((x,155,27),(12,16,4.7),edge)
box((x,158,31.5),(12.7,9,7.4),3)
rod((x,160,32.4),(x,147,32.4),5.45,carbon,20)
rod((x,152,32.4),(x,150.5,32.4),5.95,orange,20)
rod((x,147,32.4),(x,144.5,32.4),4.36,nickel,20)
rod((x,144.5,32.4),(x,142.4,32.4),5.23,bronze,24)
rod((x,142.4,32.4),(x,142.15,32.4),4.5,rubber,24)
rod((x,142.15,32.4),(x,141.4,32.4),3.58,iris,24,2.77)
rod((x,141.4,32.4),(x,141.13,32.4),2.4,glass,20)
rod((x+.8,141.13,33.5),(x+.8,141,33.5),.54,nickel,7)
box((7.2,150,26),(12,22,4.9),5)
for i in range(5):box((7.2,144+i*3.2,28.5),(10,1.4,1.4),beige)
# Mirror drive. Nested pitch and tracking axes plus wiring.
box((0,188,45),(19,36,3),carbon)
box((0,188,47),(16,33,2),9)
for s in [-1,1]:
 box((s*9,188,47),(2,32,3),bronze)
 box((s*11,201,47.5),(3,12,7),titan)
 rod((s*8,175,49),(s*8,200,49),1.3,nickel,10)
 pipe([(s*14,215,31),(s*15,199,45),(s*13,187,50),(s*10,178,49)],1.15,bronze)
 for y in range(193,199,2):
  rod((s*14,y,49.75),(s*14.2,y+1,49.75),1.4,edge,7)
rod((0,190,48),(0,190,51),7,titan,16)
g=Part("Optical command | Azimuth",(0,190,51))
rod((0,190,51),(0,190,52.4),7,bronze,16,t=g)
for s in [-1,1]:
 box((s*5,190,56),(3.5,7,11),edge,t=g)
 rod((s*4,190,60),(s*7,190,60),4,titan,16,t=g)
 rod((s*7,190,60),(s*7.6,190,60),3,bronze,16,t=g)
 rod((s*7.6,190,60),(s*7.8,190,60),1.8,nickel,12,t=g)
yaw=g.make()
panel=Part("Optical command | Elevation",(0,190,60))
rod((-5,190,60),(5,190,60),2.6,bronze,12,t=panel)
# Brushed backing, bevelled gold rim and active face
outer=[(-10,-8),(10,-8),(12,-6),(12,6),(10,8),(-10,8),(-12,6),(-12,-6)]
front=[(x,185,z+60) for x,z in outer]
back=[(x*.93,188,z*.93+60) for x,z in outer]
face=[(x*.94,184.8,z*.93+60) for x,z in outer]
panel.face(face,sun,(0,-1,0));panel.face(back,bronze,(0,1,0))
for i in range(8):
 panel.face([front[i-1],front[i],back[i],back[i-1]],gold,(outer[i-1][0]+outer[i][0],0,outer[i-1][1]+outer[i][1]))
 panel.face([front[i-1],face[i-1],face[i],front[i]],gold,(0,-1,0))
rod((0,187.9,60),(0,190,60),4,edge,10,t=panel)
tilt=panel.make()
tilt.parent=yaw
tilt.location=(panel.pivot-g.pivot)*scale
for f,az,el in [(1,14,-37),(18,24,-31),(42,49,-13),(63,35,-31),(71,25,-48),(90,-30,-29),(115,-54,-19),(133,-26,-25),(145,14,-37)]:
 yaw.rotation_euler.z=math.radians(az)
 tilt.rotation_euler.x=math.radians(el)
 for obj in (yaw,tilt):obj.keyframe_insert(data_path='rotation_euler',frame=f)
craft=h.make()
S.frame_set(1)
print('total triangles:',sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in S.objects))
b.ops.export_scene.gltf(filepath=str(root/'models/Interceptor.glb'),export_format='GLB',export_yup=True,export_animation_mode='SCENE',export_anim_scene_split_object=False,export_frame_range=True,export_anim_slide_to_zero=True,export_force_sampling=True,export_optimize_animation_size=True,export_anim_single_armature=False,export_lights=False,export_cameras=False,export_image_format='AUTO',export_skins=False,export_morph=False)
if 'qa' in sys.argv:
 (root/'proof').mkdir(exist_ok=True)
 world=b.data.worlds.new('Studio');S.world=world;world.use_nodes=True
 world.node_tree.nodes.get('Background').inputs[0].default_value=(.34,.31,.29,1)
 def point(o,pos,target=(0,0,0)):
  o.location=pos;o.rotation_euler=(V(target)-V(pos)).to_track_quat('-Z','Y').to_euler()
 for pos,energy,size,color in [((-4,-4,10),1050,6,(1,.86,.72)),((5,1,3),700,4,(.74,.83,1)),((-2,5,7),800,3,(1,.74,.54))]:
  b.ops.object.light_add(type='AREA');L=b.context.object;point(L,pos)
  L.data.energy=energy;L.data.size=size;L.data.color=color
 b.ops.object.camera_add()
 cam=b.context.object;S.camera=cam;cam.data.lens=66
 S.render.engine='CYCLES';S.cycles.samples=9;S.cycles.use_denoising=False
 S.render.resolution_x=1120;S.render.resolution_y=740;S.render.resolution_percentage=100
 for j,(pos,f) in enumerate([((-8.6,-7.35,4.6),125),((-8.8,10.8,6.4),77),((8.4,-7,4.6),43)]):
  S.frame_set(f)
  point(cam,pos,(0,0,.25))
  S.render.filepath=str(root/f'proof/ol{j}.png')
  b.ops.render.render(write_still=True)
