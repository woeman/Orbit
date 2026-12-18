"""TH-3. Run blender -b -t 2 --python src/freighter.py [-- qa] for animation and optional proofs. Engine lathe and fastener routines shared with OL-1."""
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
edge=mat('Hatch trim','6e6259',.7,.26)
rubber=mat('Foam','241e1c',.06,.66)
carbon=mat('C-C composite','494040',.45,.42)
cavity=mat('Chamber','0f0c0d',.08,.8)
titan=mat("Heat blued titanium","736766",.7,.38)
nickel=mat('Nickel','c8bba8',.74,.27)
bronze=mat('Braze','ae6932',.69,.34)
brass=mat('Couplers','e4a343',.73,.37)
gold=mat('Latch enamel','ffb20d',.23,.4)
light=mat('Navigation','ffaf32',0,.2,5.)
red=mat('Obstruction lamps','ff2707',0,.2,4.5)
blue=mat('Nozzle radiance','41afff',.1,.42,1.2)
ice=mat('Arc chamber','93ddff',.2,.24,2.1)
frost=mat('Plasma diffuser','28435c',.54,.41,.19)
def sheet():
 rng=np.random.default_rng(93423)
 n=256
 y,x=np.mgrid[:n,:n]
 atlas=np.zeros((n*4,n*8,3),'uint8')
 def rnd(sz=1):
  return rng.normal(size=(n//sz,n//sz)).repeat(sz,0).repeat(sz,1)
 for i in range(16):
  col={1:(221,78,19),2:(72,63,58),3:(225,213,195),4:(168,154,139),5:(88,81,78),7:(255,178,10),8:(219,204,179),9:(209,70,11),10:(255,176,12),11:(180,167,140),12:(178,161,137),13:(80,73,66),14:(127,117,100),15:(223,209,191)}.get(i,(227,213,191))
  a=np.broadcast_to(np.array(col,dtype=float),(n,n,3)).copy()
  nx,ny=[(2,2),(2,2),(1,1),(1,1),(2,1),(2,3),(1,1),(1,1),(1,2),(2,1),(1,1),(2,2),(1,1),(1,3),(2,1),(2,1)][i]
  tx,ty=n/nx,n/ny
  u,v=x%tx,y%ty
  bd=np.minimum.reduce([u,v,tx-u,ty-v])
  for k in range(nx):
   for j in range(ny):
    a[(x//tx==k)&(y//ty==j)]*=rng.uniform(.916,1.054)
  if i in (7,10):
   if i==7:a[(x+y*2)%209<83]=(40,33,28)
   a[bd<16]=(237,161,14)
   a[(bd>13)&(bd<16)]=(161,79,22)
  if i==12:
   a[38:219,32:224]=(43,35,34)
   for h0 in range(45,209,22):
    a[h0:h0+8,42:214]=(149,138,123)
    a[h0:h0+2,42:214]=(196,186,163)
  if i==6:
   a[124:126]*=.72
   a[126:128]+=18
   # Painted lettering and historic three-stripe registration
   gg=['111111010001000000011110','001100010001000000100011','001100010001000000000011','001100011111011110001110','001100010001000000000011','001100010001000000100011','001100010001000000011110']
   for j,row in enumerate(gg):
    for k,bit in enumerate(row):
     if bit=='1':
      m=83+6*k
      line=x+.06*(y-45)
      a[(line>=m)&(line<m+8)&(y>=46+j*10)&(y<46+j*10+11)]=(70,61,54)
   for j,vv in enumerate([(178,56,17),(220,118,18),(29,98,117)]):
    q=x+.32*(y-145)-54-31*j
    a[(q>0)&(q<25)&(y>=135)&(y<215)]=vv
  if i==13:
   for j in range(3):
    for k in (22,51):
     a[(y>k+j*84)&(y<k+14+j*84)&(x>67)&(x<188)]=(47,39,36)
   a[(x>88)&(x<170)&(y>30)&(y<46)]=(224,166,84)
  if i==8:
   for j in range(6):a[(x>33)&(x<93)&(y>=31+j*5)&(y<33+j*5)]=(70,56,44)
   a[31:62,98:114]=(160,50,18)
  if i in [0,1,3,6,8,9,15]:
   # Crumples around stitching imitate shuttle blanket covers
   a+=(np.sin(.11*x+.24*y+np.sin(y*.1)*1.7)*2+np.cos((x-y)*.31)*2)[:,:,None]*np.exp(-bd/35)[:,:,None]
  stain=rnd()*4.8+rnd(2)*2.9+rnd(4)*2+rnd(8)*2+rnd(16)*1.6+np.sin(y*.5)*.7
  stain-=(25+6.2*rnd(8))*np.exp(-bd/10)
  for k in range(22):
   ix,iy=rng.integers(0,n,2)
   w=rng.uniform(.38,2.8)
   stain-=np.exp(-((x-ix)/w)**2-((y-iy)/rng.uniform(4,23))**2)*rng.uniform(4,44)
  # Burnished gasket, raised rims, recessed pins
  a[bd<2.3]*=.24
  a[(bd>=2.3)&(bd<=4.5)]+=35
  for ix in [10,tx-10]:
   for iy in [10,ty-10]:
    r=(u-ix)**2+(v-iy)**2
    a[r<24]=(117,98,81)
    a[r<14]=(186,159,130)
    a[r<7]=(59,42,33)
    stain-=np.exp(-((u-ix)/4)**2-((v-iy)/16)**2)*25
  a+=stain[:,:,None]
  chips=rng.uniform(size=(n,n))<(0.002+np.exp(-bd/10)*.08)
  a[chips]=a[chips]*.18+np.clip(rng.normal(105,42,(chips.sum(),1)),42,214)
  atlas[n*(i//4):n*(i//4+1),n*(i%4):n*(i%4+1)]=np.clip(a,0,255).astype('uint8')
 # One large skin per cargo face preserves high-frequency detail even at grazing angles.
 n=512
 y,x=np.mgrid[:n,:n]
 for k in range(4):
  roof=k>=2
  a=np.full((n,n,3),[225.,213.,193.])
  if k%2:a[:,127:385]=[219,77,18]
  tx,ty=128,128 if roof else n/3
  u=x%tx;v=y%ty
  dist=np.minimum.reduce([u,v,tx-u,ty-v])
  for i in range(4):
   for l in range(4 if roof else 3):
    a[(x//tx==i)&(y//ty==l)]*=rng.uniform(.928,1.037)
  # Quilt stitching, shadow at panel seams, scuffed corners
  grain=4*rnd()+3.2*rnd(2)+2.7*rnd(4)+2*rnd(8)+rnd(16)*2.5+rnd(32)*1.5
  folds=np.sin(.1*x+.126*y+np.sin(.064*x+.024*y)*1.72+np.cos(.033*y-.074*x)*2.1)*np.cos(.042*x-.019*y)+np.sin((y-x)*.28)*.25
  grain+=folds*(7+rnd(8))*np.exp(-dist/38)
  edge=np.minimum.reduce([x,y,511-x,511-y])
  grain-=np.exp(-dist/10)*(15+10*rnd(16))+np.exp(-edge/19)*(32+7*rnd(16))
  for j in range(53):
   xi,yi=rng.uniform(0,512,2)
   l=rng.uniform(.6,3)
   a0=rng.normal()*.058
   grain-=np.exp(-((x-xi+(y-yi)*a0)/l)**2-((y-yi)/rng.uniform(3,36))**2)*rng.uniform(12,47)
  a[dist<1.2]*=.25
  a[(dist>=1.2)&(dist<3.0)]+=37
  a[edge<=2]*=.4
  for xi in (9,tx-9):
   for yi in (10,ty-10):
    r=(u-xi)**2+(.90 if roof else .59)*(v-yi)**2
    a[r<15]=[150,125,101]
    a[r<10]=[182,166,150]
    a[r<5]=[61,42,30]
    grain-=np.exp(-((u-xi)/3)**2-((v-yi)/10)**2)*29
  for xx in (29,461):
   for y0 in (37,440):
    a[y0:y0+18,xx:xx+2]=[147,54,23]
    for j in range(3):a[y0+j*4:y0+j*4+2,xx+5:xx+20]=[90,78,68]
  a+=grain[:,:,None]
  chips=rng.uniform(size=(n,n))<(.003+.075*np.exp(-dist/6))
  a[chips]=np.clip(rng.normal(97,33,(chips.sum(),1)),26,211)
  atlas[k//2*n:(k//2+1)*n,1024+k%2*n:1024+(k%2+1)*n]=np.clip(a,0,255).astype('uint8')
 return atlas
def png(tile):
 def chunk(n,d):return struct.pack('!I',len(d))+n+d+struct.pack('!I',binascii.crc32(n+d))
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!IIBBBBB',tile.shape[1],tile.shape[0],8,2 if tile.shape[2]==3 else 6,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\0'+row.tobytes() for row in tile),7))+chunk(b'IEND',b'')
with tempfile.TemporaryDirectory() as tmp:
 path=Path(tmp)/'TH-3_Blankets.png';path.write_bytes(png(sheet()))
 img=b.data.images.load(str(path))
 img.pixels[0]
 img.filepath_raw=str(Path(tmp)/'TH-3_Blankets.jpg')
 img.file_format='JPEG'
 img.save(quality=95)
 img=b.data.images.load(str(Path(tmp)/'TH-3_Blankets.jpg'))
 img.pack()
nt=ceram.node_tree
tex=nt.nodes.new('ShaderNodeTexImage');tex.image=img
nt.links.new(tex.outputs['Color'],nt.nodes.get('Principled BSDF').inputs['Base Color'])
scale=.01
C=V((0,0,0))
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
   if m<16:
    uv=[((m%4+.004+.992*(1-u if flip else u))*.125,1-(m//4+.004+.992*v)*.25)for u,v in uv]
   else:
    m-=16
    uv=[(.5+(m%2+.003+.994*(1-u if flip else u))*.25,1-(m//2+.003+.994*v)*.5) for u,v in uv]
   m=ceram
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
h=Part('TH-3 | Navigation bus and keel')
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
# Distances in local centimetres. Forward is negative Y.
def smooth(x):
 x=max(0,min(1,x));return x*x*(3.-2.*x)
def drive(start,end,t):return smooth((t-start)/(end-start))
def moveobj(obj,driver):
 for f in range(1,146):
  offset,angle=driver((f-1)/24.)
  obj.location.z=offset
  obj.rotation_euler.y=angle
  obj.keyframe_insert(data_path="location",frame=f)
  obj.keyframe_insert(data_path="rotation_euler",frame=f)
def pulse(pos,tint,r,phase):
 x,y,z=pos
 node=Part("TH-3 | Approach lamp",pos)
 rod((x,y,z-r),(x,y,z-.6*r),.71*r,tint,10,r,node)
 rod((x,y,z-.6*r),(x,y,z+.7*r),r,tint,10,r,node)
 rod((x,y,z+.7*r),(x,y,z+r),r,tint,10,r*.65,node)
 o=node.make()
 for f in range(1,146,2):
  t=((f-1)+phase)%48
  o.scale=(1.1 if t<8 or 15<t<21 else .43,)*3
  o.keyframe_insert(data_path="scale",frame=f)
def rim(width,base,top,lo,hi,y):
 return [(-width+hi,y,top),(width-hi,y,top),(width,y,top-hi),(width,y,base+lo),(width-lo,y,base),(-width+lo,y,base),(-width,y,base+lo),(-width,y,top-hi)]
def barrel(a,d,ms,t=h):
 for j,hint in enumerate([(0,0,1),(1,0,1),(1,0,0),(1,0,-1),(0,0,-1),(-1,0,-1),(-1,0,0),(-1,0,1)]):
  if isinstance(ms,list) and ms[j]==None:continue
  t.face([d[j],a[j],a[(j+1)%8],d[(j+1)%8]],ms[j] if isinstance(ms,list) else ms,hint,flip=j<4,uv=[(0,1),(1,1),(1,0),(0,0)] if j==6 else None)
def stub(x,y,z,s,r,m,t=h):
 rod((x,y,z),(x+.9*s,y,z),r,m,6,t=t)
def square(x,y,z,dx,dy,dz,m,t=h):
 box((x,y,z),(dx,dy,dz),m,t)
def clip_axis(s,y,z,w,t):
 # Flanged horizontal hinge seated in a recessed catch
 square(s*69.5,y,z,3,17,14,rubber,t)
 square(s*71.4,y,z,1.6,16.2,12.8,titan,t)
 square(s*72.3,y,z,.7,12.8,9.7,cavity,t)
 for dy in (-7,7):
  square(s*73,y+dy,z,5.7,2.5,9.3,gold,t)
  stub(s*75.9,y+dy,z,s,1.45,bronze,t)
 rod((s*74,y-7.8,z),(s*74,y+7.8,z),3.1,edge,12,t=t)
 rod((s*74,y-5.7,z),(s*74,y+5.7,z),3.4,gold if w<0 else bronze,12,t=t)
def latch(t,s,y,z,d,openable):
 if not openable:clip_axis(s,y,z,d,t)
 p=Part('TH-3 | Safety latch',(s*74,y,z)) if openable else t
 square(s*75.4,y,z+5.3*d,4.4,10.7,11,gold,p)
 square(s*77.75,y,z+5.7*d,.45,9.1,9.7,7,p)
 square(s*73.3,y,z+10.5*d,5.7,10.7,2.3,gold,p)
 for dy in (-3.6,3.6):stub(s*77.9,y+dy,z+9.2*d,s,.67,carbon,p)
 if openable:
  o=p.make()
  o.parent=pod
  moveobj(o,lambda u:(z*.01,s*d*1.51*(drive(.69+(.12 if d<0 else 0),1.47,u)-drive(5.31,5.91,u))))
def cargo(y0,active):
 global pod
 group=Part("TH-3 | Breakaway capsule") if active else h
 C=[-51,-25.7,0,25.7,51]
 a=rim(69,-40,54,7,13,y0-51);b0=rim(69,-40,54,7,13,y0+51)
 barrel(a,b0,[18+int(active),None,16+int(active),None,None,None,16+int(active),None],group)
 for j,(u,v) in enumerate(zip(C,C[1:])):
  stripe=active and j in [1,2]
  bevel=9 if stripe else 3
  a=rim(69,-40,54,7,13,y0+u);b0=rim(69,-40,54,7,13,y0+v)
  barrel(a,b0,[None,bevel,None,bevel,2,bevel,None,bevel],group)
 # Interlocking end-caps and lid rim, visible after release
 for side in [-1,1]:
  y=y0+side*51
  ring=rim(69,-40,54,7,13,y)
  ring2=rim(68,-39,53,7,13,y+side*1)
  barrel(ring if side>0 else ring2,ring2 if side>0 else ring,nickel,group)
  group.face(ring2,edge,(0,side,0))
  y+=side*1.2
  cover=rim(65,-36.5,51,7,13,y)
  group.face(cover,enam,(0,side,0))
  for idx in range(8):
   rod(cover[idx-1],cover[idx],1.1,beige,6,t=group)
  for X in (-29,29):
   square(X,y+.27*side,6,57.6,.88,77,0,group)
  for X in (-51,51):
   for Z in (-28,40):square(X,y+side*.72,Z,8,1.1,7,5,group)
  square(0,y+.91*side,-30,27,.55,7,14,group)
  for v in (-1,1):
   square(v*62,y0+side*49,3,11,3.5,71,edge,group)
   # Flush inspection recesses on roof
   if not active:
    square(v*32,y0+side*27,54.8,14,20,1.6,edge,group)
    square(v*32,y0+side*27,55.6,11,17,1.1,14,group)
    square(v*32,y0+side*27,56.25,6,12,.65,carbon,group)
   for aZ in (-22,32):
    stub(v*69.1,y0+side*47,aZ,v,1.5,edge,group)
   for d in (-1,1):
    if not active and d>0:
     rod((v*45,y0+side*43,54),(v*45,y0+side*43,54.6),2,edge,8,t=group)
   square(v*56,y0+side*45,-40.8,10,7,1.7,edge,group)
  square(side*47,y0,-40.8,10,78,1.8,13,group)
  # Duct channels under the capsule
  for xo in [25,31]:
   rod((xo*side,y0-44,-41),(xo*side,y0+44,-41),1.05,beige,7,t=group)
 if active:
  for s in (-1,1):
   clip_axis(s,y0,39,-1,group);clip_axis(s,y0,-29,1,group)
  pod=group.make()
  moveobj(pod,lambda u:(1.48*drive(1.8,3.45,u)*(1-drive(4.3,5.28,u)),0))
 # Latches have their own local hinge axis on the moving pod.
 for s in (-1,1):
  latch(h,s,y0,39,-1,active)
  latch(h,s,y0,-29,1,active)

for y0 in (-110,0,110):
 cargo(y0,y0==0)
# Steel cradle. Five closely spaced beams form a continuous keel.
square(0,0,-54,87,353,19,carbon)
square(0,0,-64,62,341,5,2)
for x in (-51,-37,0,37,51):
 square(x,0,-46,6,337,7,edge)
for x in (-61,61):
 square(x,-6,-44,12,354,4,titan)
 square(x,0,-60.5,12,351,4,titan)
 square(x,0,-53,4.5,346,16,rubber)
for s in (-1,1):
 for j in range(3):
  y=110*(j-1)
  for k in range(5):
   a=-46+k*18
   rod((s*64,y+a,-58+13*(k%2)),(s*64,y+a+19,-58+13*((k+1)%2)),1.73,edge,5)
  square(66*s,y,-56,4,18,8,2)
  stub(68*s,y,-56,s,3.3,edge);stub(69*s,y,-56,s,2,red)
  square(45*s,y,-65,18,83,6,13)
  square(s*17,y,-67.2,19,94,2.7,12)
  square(s*11,y,-43,11,89,2.3,14)
 for i in range(2):
  x=s*(22+i*7)
  rod((x,-160,-43),(x,158,-43),2.2,nickel if i else bronze,8)
 for y in (-166,-55,55,166):
  square(s*65,y,-51,14,24,22,carbon)
  square(s*72,y,-51,1.8,22,19,2)
  for dy in [-8,8]:
   for z in [-57,-45]:stub(s*73,y+dy,z,s,1.19,bronze)
  square(s*69.5,y,-35,7,7.4,34,titan)
  square(s*73,y,-35,1.5,4,30,edge)
  stub(s*74,y,-23,s,2.9,bronze)
  stub(s*74.9,y,-23,s,1.9,nickel)
  # The four tall release arms rotate away from the pod to clear the rails.
  if abs(y)==55:
   p=Part("TH-3 | Freight davit",(s*72,y,-23))
   square(s*71.7,y,2,6,5.1,51,edge,p)
   square(s*75,y,1,1.65,4,42,10,p)
   square(s*71.7,y,31,6.7,5.23,17,gold,p)
   square(s*74.9,y,31,1,5.23,15,7,p)
   rod((s*72,y-3.21,38),(s*72,y+3.21,38),4,titan,9,t=p)
   for v in (-1,1):
    rod((s*72,y+3*v,38),(s*72,y+3.6*v,38),2.6,bronze,9,t=p)
   o=p.make()
   moveobj(o,lambda u:(-.23,s*.96*(drive(.84,1.6,u)-drive(5.32,5.88,u))))
  for x in (15,35):
   square(s*x,y,-47,15,6,7,carbon)
# Sensor cab: a band of camera lenses, not windows. The armada has no crew.
cab=[
 (-294,51,-34,-4,7,5),(-278,56,-40,18,8,8),
 (-259,61,-42,37,10,10),(-243,64,-42,49,11,12),(-170,65,-42,49,11,12)]
for k,((y1,width1,zlo1,zhi1,lo1,hi1),(y2,width2,zlo2,zhi2,lo2,hi2)) in enumerate(zip(cab,cab[1:])):
 a=rim(width1,zlo1,zhi1,lo1,hi1,y1);d=rim(width2,zlo2,zhi2,lo2,hi2,y2)
 barrel(a,d,[15,3,6 if k==3 else 3,11,2,11,6 if k==3 else 3,3])
 if k==0:
  h.face(a,beige,(0,-1,0))
 if k==3:h.face(d,carbon,(0,1,0))
# Broad sensor strip spans upper nose chine
for s in [-1,1]:
 cheek=[(s*46,-295,-6),(s*51.4,-294,-6),(s*56,-278,15.5),(s*50,-278,18)]
 h.face(cheek,3,(s,0,0))
 h.face([cheek[0],cheek[3],(s*47,-295,17),(s*45,-296,-5)],edge,(-s,0,0))
 h.face([cheek[2],cheek[1],(s*53,-294,16)],beige,(s,0,.15))
 h.face([(s*56,-278,15.5),(s*53,-294,16),(s*51,-294,19),(s*50,-278,18)],nickel,(s,0,1))
 h.face([(s*51,-294,19),(s*50,-278,18),(s*48,-259,37),(s*52,-278,33)],3,(s,0,1))
 h.face([(s*53,-294,16),(s*51,-294,19),(s*46,-294,18),(s*45,-294,-5)],3,(0,-1,0))
 # Horizontal shoulder guards
 for j in (-1,1):
  x=s*(31+12*j)
  rod((x,-293,19),(x,-260,36.2),.92,beige,6)
 square(s*52,-175,-43,11,21,17,titan)
 square(s*45,-210,-48,16,93,11,5)
 rod((s*45,-269,-47),(s*45,-180,-47),4,edge,10)
 for y in (-187,-221,-249,-266):
  rod((s*45,y,-47),(s*45,y+5,-47),4.5,nickel,10)
 square(s*34,-269,-44,20,30,9,2)
 square(s*42,-298,-19,14,4,17,beige)
 for yy in [-238,-175]:
  for z in [-26,33]:
   stub(s*(65 if yy==-175 else 64.2),yy,z,s,1.7,edge)
 # Tapered ceramic fairing over antenna feed
 square(s*45,-196,50,12,45,8,4)
 square(s*45,-198,55,11,37,3,11)
 square(s*45,-199,56.58,5.4,26,.32,5)
 for y in (-214,-185):
  rod((s*45,y,55),(s*45,y,57.5),1.4,edge,8)
 square(s*26,-182,51,17,18,5,titan)
 square(s*26,-182,57,14,15,10,3)
 rod((s*26,-182,62),(s*26,-182,75),4.8,titan,10,4.3)
 rod((s*26,-182,75),(s*26,-182,85),3,nickel,10,2.7)
 rod((s*26,-182,85),(s*26,-182,104),1.5,edge,10)
 for z in (69,74,84,87,101):
  rod((s*26,-182,z),(s*26,-182,z+1.55),4.9 if z<80 else 3.5 if z<90 else 2.2,bronze if z==87 else carbon,10)
 pulse((s*26,-182,105),red,2.55,0 if s==1 else 19)
 # Removable side skirt and nose-mounted access plates
 p1=[(s*65.21,-170,-30),(s*64.22,-243,-30),(s*61.14,-259,-31),(s*56.14,-278,-31)]
 p2=[(s*65.21,-170,-26),(s*64.22,-243,-26),(s*61.14,-259,-26),(s*56.14,-278,-26)]
 for j in range(3):
  pipe([p1[j],p1[j+1]],.44,edge,6)
  if j!=0:h.face([p1[j],p1[j+1],p2[j+1],p2[j]],11,(s,0,0))
 for yy in (-267,-274):
  x=(61-5*(-yy-259)/19)
  stub(x*s,yy,-17,s,1.23,edge)
 # Forward amber running-lamp sockets
 square((s*34),-296,-19,23,6,17,edge)
 square(s*34,-298.73,-19,20,.64,13,carbon)
 square(s*34,-299.26,-19,16,.71,10,bronze)
 for x in (30.7,37.3):
  square(s*x,-299.8,-19,5.5,.42,7,light)
# Black anti-reflective recessed pocket
square(0,-291,6,93,8,21,rubber)
square(0,-294,6,91,3,19,cavity)
square(0,-295,-5,94,3,2.3,beige)
for x in range(-34,35,17):
 square(x,-295.6,6,15.2,.9,16,carbon)
 square(x,-296.2,6,13.8,.55,14.6,glass)
 rod((x,-296.26,6),(x,-297,6),5.4,titan,12)
 rod((x,-296.98,6),(x,-298,6),4.9,bronze,12,4.35)
 rod((x,-297.95,6),(x,-298.6,6),3.74,glass,12)
 rod((x,-298.4,6),(x,-298.84,6),1.55 if x%34==0 else 1.19,light if x!=0 else nickel,10)
 rod((x-.79,-298.45,7.4),(x-.79,-298.8,7.4),.67,nickel,6)
square(0,-297,-19,41,5,24,15)
for s in (-1,1):
 square(s*14,-271,-41,20,37,6,edge)
 rod((s*14,-295,-42),(s*14,-267,-42),3.65,carbon,8)
 square(s*17,-171,51,9,9,6,beige)
 square(s*5,-182,53,9,21,8,5)
 for y in range(-190,-171,3):
  square(s*5,y,57,9.6,1.2,2,nickel)
 # Delineate windshield panes
 for x in (0,24):
  X=x*s
  rod((X,-294,19.5),(X,-259,38.3),.66,edge,6)
  rod((X,-259,38.3),(X,-243,49),.68,titan,6)
h.face([(-50,-294,19),(50,-294,19),(48,-259,37.7),(-48,-259,37.7)],15,(0,-1,1))
rod((-50,-294,19.3),(50,-294,19.3),1.39,nickel,9)
rod((-49,-259,37.3),(49,-259,37.3),.9,edge,8)
rod((-52,-243,49.5),(52,-243,49.5),.77,beige,8)
# Compact nose-to-cradle coupling
square(0,-165,1,117,8,80,rubber)
square(0,-171,-50,89,15,19,2)
square(0,-213,-50,63,81,14,14)
square(0,-219,-57,34,48,4,12)
# Propulsion rack, pipes and four ablative bell engines
square(0,167,0,125,10,88,carbon)
square(0,176,-8,105,13,78,5)
square(0,188,-8,88,13,63,cavity)
square(0,176,-51,105,18,12,4)
square(0,182,39,52,25,19,5)
square(0,160,48,58,31,12,4)
square(0,152,60,52,18,13,3)
square(0,152,67.7,22,7,3,edge)
for s in [-1,1]:
 x=s*34
 square(s*57,171,-3,12,15,63,2)
 square(s*60,174,28,15,10,13,11)
 for v in (-1,1):
  square(s*63,182,16*v,8,19,9,5)
  stub(s*67,182,16*v,s,2.76,nickel)
  square(s*58,169,v*33,12,14,8,edge)
  square(s*59,172,v*33,13,6,6,bronze)
  z=28*v
  # Concentric machined rings, coiled injector tubes, flared nozzle lip, oxides and a cold arc
  spindle(x,z,[(178,24,None),(187,24,edge),(189,22,nickel),(196,22,carbon),(199,20,edge),(202,18,nickel),(206,19,bronze),(221,18,titan),(224,20,nickel),(227,20,bronze),(229,17,edge),(238,16,carbon),(241,17,nickel),(246,18,titan),(249,22,titan),(251,23,carbon),(256,23,edge),(258,25,titan),(264,25,titan),(266,24.4,edge),(293,25,carbon),(295,25,titan),(296,25,bronze),(300,25,edge),(300,23,nickel),(294,23,titan),(263,14,frost),(261,11,blue),(258,8,ice)],24)
  rod((x,253,z),(x,258,z),8,ice,24)
  # Burnished ribs
  for n in range(16):
   a=2*pi*n/16
   X,Z=cos(a),sin(a)
   rod((x+X*24.5,265,z+Z*24.5),(x+X*25,295,z+Z*25),.56,titan,5,caps=False)
   rod((x+X*13,263,z+Z*13),(x+X*23,294,z+Z*23),.61,titan,5,caps=False)
   rod((x+X*17,200,z+Z*17),(x+X*16,239,z+Z*16),1.4,edge,6,caps=False)
   if n%2==0:
    rod((x+X*20,247,z+Z*20),(x+X*23.8,250,z+Z*23.8),1.88,bronze,6)
  for u,r,m in [(208,19,titan),(212,19,nickel),(216,19,titan),(240,17.3,edge),(252,23.7,nickel),(275,25.5,edge),(294,25.6,titan)]:
   spindle(x,z,[(u-.32,r-1,None),(u,r,m),(u+1.12,r,m),(u+1.65,r-1,m)],24)
  # Paired gold strain-relief feed lines, bosses on hot side and cold side
  for j in (-1,1):
   Xj=x+7*j
   H=z+v*(21 if j==1 else 24)
   pipe([(Xj,173,z+v*12),(Xj,181,H),(Xj,194,H+2*v),(Xj,215,H+2*v),(Xj,224,H-4*v),(Xj,228,z+v*14)],3.24,brass if j==v else nickel,8)
   for yy in [182,188,193,200,205,210,218]:
    rod((Xj,yy,H+1.6*v),(Xj,yy+1.8,H+1.6*v),4.1,bronze if yy<190 or yy>216 else brass,8)
  for d in (0,1):
   Xj=x+s*(22+d*3)
   H=z+(5 if d else -6)
   pipe([(x+15*s,172,H),(Xj,181,H),(Xj,217,H),(Xj-5*s,232,H),(x+11*s,239,H)],3.3,bronze if d else edge,8)
   for yy in (181,204,215):
    rod((Xj,yy,H),(Xj,yy+3,H),4.15,brass if d else nickel,8)
  # The split truss passes between the two thruster rows
  rod((s*45,180,33*v),(s*42,234,22*v),2,nickel)
  rod((s*64,177,28*v),(s*46,232,5*v),1.5,titan)
 square(s*54,187,0,12,26,10,4)
 rod((s*52,197,0),(s*52,248,0),4.21,edge)
 for k in [205,216,228,242]:rod((s*52,k,0),(s*52,k+3,0),4.6,nickel)
 square(s*61,198,0,9,17,12,5)
 stub(65*s,198,0,s,2.72,nickel)
 for v in [-1,1]:
  rod((s*62,202,0),(s*63,202,v*28),3.4,brass,10)
  for zf in [8,13,24]:
   rod((s*62.4,202,v*zf),(s*62.5,202,v*(zf+2)),4.4,bronze,10)
 # Dorsal avionics with silver spacers
 square(s*22,151,67,8,9,5,11)
 square(s*20,145,60,7,7,8,5)
 rod((s*11,171,51),(s*7,202,43),2.,bronze,8)
for v in [-1,1]:
 rod((0,183,v*32),(0,242,v*36),5,brass,10)
 for j in range(189,232,6):
  rod((0,j,v*(32+(j-183)/15)),(0,j+2,v*(32+(j-183)/15)),5.6,bronze,10)
rod((0,241,-36),(0,241,36),5.2,bronze,12)
for z in (-35,-32,-18,-11,0,11,18,32,35):
 rod((0,241,z),(0,241,z+2),6.2,brass,12)
h.make()
S.frame_set(1)
print('total triangles:',sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in S.objects))
b.ops.export_scene.gltf(filepath=str(root/'models/Freighter.glb'),export_format='GLB',export_yup=True,export_animation_mode='SCENE',export_anim_scene_split_object=False,export_frame_range=True,export_anim_slide_to_zero=True,export_force_sampling=True,export_optimize_animation_size=True,export_anim_single_armature=False,export_lights=False,export_cameras=False,export_image_format='AUTO',export_skins=False,export_morph=False)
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
 S.render.engine='CYCLES';S.cycles.samples=6;S.cycles.use_denoising=False
 S.render.resolution_x=1120;S.render.resolution_y=740;S.render.resolution_percentage=100
 for j,(pos,f) in enumerate([((-9.4,-8.3,4.8),1),((-8.8,10.8,5.1),88),((10,-7,5),88)]):
  S.frame_set(f)
  point(cam,pos,(0,0,.66 if f==88 else .14))
  S.render.filepath=str(root/f'proof/freight{j}.png')
  b.ops.render.render(write_still=True)
