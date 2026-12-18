"""ORBIT 06 • NS-1. blender -b -t 2 --python src/swarm.py [-- proof]
Build the independently animated inspection unit and a linked formation of 48 units."""
import bpy, sys, random, math, json, struct
from math import cos,sin,pi,tau,sqrt,exp,atan2
import numpy as np
from mathutils import Vector as V
from pathlib import Path
root=Path(__file__).absolute().parents[1]
proof=root/'proof'
proof.mkdir(exist_ok=True)
(root/'models').mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.frame_start=1;sc.frame_end=145;sc.render.fps=24
sc.view_settings.view_transform='Standard';sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=95
rng=np.random.default_rng(741)
rnd=random.Random(331)
FACTOR=.0145
def sheet():
    w,h=1680,960
    y,x=np.mgrid[:h,:w].astype(np.float32)/4
    y-=120;x-=210
    X=abs(x)
    face=np.zeros((h,w,3),np.float32)
    face[:]=[229,216,194]
    face[X>160]=[217,67,16]
    def box(x0,y0,x1,y1,tone):
        face[int((120+y0)*4):int((120+y1)*4),int((210+x0)*4):int((210+x1)*4)]=tone
    def circle(dx,dy,R,tone):
        xx,yy=int((dx+210)*4),int((dy+120)*4)
        r=max(1,int(4*R+.5))
        dat=face[yy-r:yy+r+1,xx-r:xx+r+1]
        cy,cx=np.ogrid[-r:r+1,-r:r+1]
        if len(dat)==2*r+1 and dat.shape[1]==2*r+1: dat[cy*cy+cx*cx<=r*r]=tone
    # The main ceramic panels have laid edges and shadows from grease on the latches.
    for x0,y0,x1,y1,brightness in [(0,-120,33,-50,.935),(33,-120,66,-19,.988),(65,22,120,92,1.04),(66,-30,110,-2,.96),(110,0,145,19,.94),(81,0,134,12,.96),(80,-18,111,0,1.02),(143,33,160,69,.94)]:
        face[(X>=x0)&(X<=x1)&(y>=y0)&(y<=y1)]*=brightness
    rear=np.maximum(0,110-(X-65)*.456)
    front=-88+np.maximum(0,(X-31)*.717)
    face[(rear-y>=0)&(rear-y<13)]*=.946
    face-=np.exp(-np.abs(y-front)*.20)[:,:,None]*[28,28,23]
    face-=np.exp(-np.abs(y-rear)*.17)[:,:,None]*[31,28,21]
    for ax,ay,bx,by,wide in [
            (0,-44,29,-47,.77),(31,-92,31,25,1.03),(64,-66,64,36,.65),
            (65,34,65,112,.8),(0,20,83,20,.68),(105,20,203,20,.57),
            (25,-77,179,32,.55),(31,0,86,0,.52),(70,0,162,0,.6),
            (91,20,91,57,.41),(113,0,113,41,.54),(116,58,116,91,.75),
            (144,3,144,74,.81),(158,-11,158,72,.9),(160,17,160,75,.4),
            (66,74,160,31,.63),(65,93,201,31,.55),(12,20,68,82,.72),
            (25,6,44,6,.47),(31,-32,48,-32,.55),(103,37,103,44,.47),
            (160,29,201,29,.63),(1,-94,1,-52,.65)]:
        dx=bx-ax;dy=by-ay
        r=np.clip(((X-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1)
        d=np.hypot(X-ax-r*dx,y-ay-r*dy)
        face-=np.exp(-d*1.4)[:,:,None]*[23,25,25]
        face[d<wide*.5]*=.37
        face[(d>wide*.5)&(d<wide*.92)&(((y-ay)*dx-(X-ax)*dy)<0)]+=28
    # Large brushed stencils, safety instructions and a tiny instrument bar.
    def stencil(text,origin,dx,dy,color):
        x0,y0=origin
        for letter in text:
            rows={'N':'1100011 1110011 1110011 1111011 1101111 1100111 1100111 1100011 1100011',
                  'S':'0111110 1111111 1100000 1100000 0111110 0000011 0000011 1111111 0111110',
                  '1':'0110 1110 1110 0110 0110 0110 0110 0110 1111',
                  '-':'0000 0000 0000 0000 1111 1111 0000 0000 0000'}[letter].split()
            for iy,row in enumerate(rows):
                for ix,bit in enumerate(row):
                    if int(bit):box(x0+dx*ix,y0+(8-iy)*dy,x0+(ix+1)*dx+.1,y0+(9-iy)*dy+.1,color)
            x0+=(len(row)+1.2)*dx
    stencil('NS-1',(33,-25.25),1.98,2.29,[69,64,60])
    for s in [-1,1]:
        for xo,yo in [(35,-63),(31,-30),(36,15),(91,-15),(123,22),(65,80),(132,47),(155,30),(180,26),(156,10),(40,36),(10,-48),(66,36),(142,11),(111,40),(148,44),(174,34)]:
            circle(xo*s,yo,1.75,[163,123,83]);circle(xo*s,yo,1.1,[70,51,30])
            circle(xo*s+.2,yo-.2,.65,[187,149,112])
        for xv,yv in [(35,-31),(92,38),(171,35),(77,62)]:
            ax=xv*s
            box(ax-4,yv-1.3,ax+4,yv+1.1,[124,86,54])
            box(ax-3.4,yv-1,ax+3.4,yv+.8,[221,179,93])
            for i in range(9):box(ax-2.9+i*.7,yv-.65,ax-2.55+i*.7,yv+.4,[75,53,35])
    for i in range(3):
        x0=-63+i*5
        box(x0,-19,x0+3.9,-9,[[230,134,28],[190,61,19],[34,102,107]][i])
    for i in range(6):box(-46,-10-i*1.7,-34-(i%3)*2.7,-9.15-i*1.7,[91,75,55])
    for amplitude,n in [(7,1),(3,2),(2,8),(1.7,16)]:
        face+=rng.normal(size=(h//n,w//n,1)).repeat(n,0).repeat(n,1)*amplitude
    face+=np.sin(x*2+y*1.1)[:,:,None]*1.7
    for j in range(2140):
        xx=rnd.uniform(-202,202);yy=rnd.uniform(-108,111)
        if j%4==0:
            xx=rnd.choice([-1,1])*rnd.choice([32,66,114,144,159])+rnd.gauss(0,1.5)
        r0=rnd.uniform(.1,.77)
        circle(xx,yy,r0,[162,132,93] if j%3 else [252,228,205])
        if r0>.54:circle(xx+.10,yy+.14,r0*.48,[124,96,61])
    # Two recessed foil windows serve as flat detail on distant copies.
    for s in (-1,1):
        ax=s*88
        box(ax-20,.5,ax+20,19.8,[98,67,39]);box(ax-18,2,ax+18,18,[222,147,41])
    im=bpy.data.images.new('NS-1 | ceramic',width=w,height=h,alpha=False)
    rgba=np.ones((h,w,4),np.float32);rgba[:,:,:3]=np.clip(face/255,0,1)
    im.pixels.foreach_set(rgba.ravel());im.update()
    fn=str(proof/'swCeramic.jpg')
    im.filepath_raw=fn;im.file_format='JPEG';im.save(quality=96)
    a=bpy.data.images.load(fn);a.pack();return a

def mat(label,col,metal=.1,r=.4,emit=0,img=None):
    m=bpy.data.materials.new(label);m.use_nodes=True;m.use_backface_culling=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    c=[(k/255)**2.2 for k in bytes.fromhex(col)]+[1]
    bs.inputs['Base Color'].default_value=c
    bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=r
    if emit:bs.inputs['Emission Color'].default_value=c;bs.inputs['Emission Strength'].default_value=emit
    if img:
        t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=img
        m.node_tree.links.new(t.outputs['Color'],bs.inputs['Base Color'])
    return m
alu=mat('Articulated tiles','ffffff',.14,.44,img=sheet())
cream=mat('Enamel','ded0b4',.14,.39)
tps=mat('Graphite','38302c',.24,.55)
slate=mat('Weather strip','746553',.4,.49)
amber=mat('Keel paint','c44c1c',.15,.38)
brass=mat('Safety bronze','b87c3c',.74,.28)
ti=mat('Niobium','b7ab9b',.7,.24)
gold=mat('Thermal blanket','ffc954',.8,.24)
dark=mat('Nozzle cavity','140f10',.33,.54)
obsidian=mat('Coated glass','081915',.74,.10)
bead=mat('Jade aperture','085234',.38,.14,.38)
aqua=mat('Telemetry','46ffbb',.1,.15,3.)
corona=mat('Iris','19b37e',.24,.16,.57)
spark=mat('Reflected star','cffff1',.1,.1,2.6)
cadet=mat('Formation lens','0fa566',.14,.23,.63)
class Hull:
    def __init__(self,name,pivot=(0,0,0)):
        self.name=name;self.p=V(pivot);self.idx={};self.verts=[];self.faces=[];self.mats=[];self.midx=[];self.uvs=[]
    def face(self,points,m,n,uv=None):
        pts=[V(p) for p in points]
        if not uv:uv=[((p.x+210)/420,(p.y+120)/240) for p in pts] if m==alu else [(0.,0.)]*len(pts)
        if (pts[1]-pts[0]).cross(pts[2]-pts[0]).dot(V(n))<0:
            pts.reverse();uv.reverse()
        ids=[]
        for p in pts:
            key=tuple(round(a,6) for a in p)
            if key not in self.idx:
                self.idx[key]=len(self.verts);self.verts.append(tuple((p-self.p)*FACTOR))
            ids.append(self.idx[key])
        if len(set(ids))!=len(ids):return
        self.faces.append(ids);self.uvs.extend(uv)
        if m not in self.mats:self.mats.append(m)
        self.midx.append(self.mats.index(m))
    def mesh(self):
        d=bpy.data.meshes.new(self.name)
        d.from_pydata(self.verts,[],self.faces)
        uv=d.uv_layers.new()
        uv.data.foreach_set('uv',np.array(self.uvs,'f').ravel())
        for m in self.mats:d.materials.append(m)
        d.polygons.foreach_set('material_index',np.array(self.midx,'i'))
        d.validate();d.update()
        return d
    def mount(self):
        o=create(self.name,self.mesh());o.location=self.p*FACTOR
        return o
    def tube(self,a,b,r,m,n=12,r1=None,caps=True):
        a=V(a);b=V(b);d=(b-a).normalized();u=d.orthogonal().normalized();v=d.cross(u)
        ring=[u*cos(i*tau/n)+v*sin(i*tau/n) for i in range(n)]
        aa=[a+r*p for p in ring];bb=[b+(r1 if r1 else r)*p for p in ring]
        for i,q in enumerate(ring):self.face([aa[i-1],aa[i],bb[i],bb[i-1]],m,q)
        if caps:self.face(aa,m,-d);self.face(bb,m,d)
    def lathe(self,x,z,path,n=36):
        for (a,r,_),(b,r1,m) in zip(path,path[1:]):
            for j in range(n):
                p=lambda u,d,s:(x+s*cos(u*tau/n),d,z+s*sin(u*tau/n))
                k=(j+.5)*tau/n
                self.face([p(j,a,r),p(j,b,r1),p(j+1,b,r1),p(j+1,a,r)],m,((b-a)*cos(k),r-r1,(b-a)*sin(k)))
def create(name,data):
    o=bpy.data.objects.new(name,data);sc.collection.objects.link(o);return o
def deck(x,y):return 26.2-.115*abs(x)+.008*(y-90)
def prow(x):return -88+.717*max(0,x-31)
def aft(x):return 27 if x<5 else (27+(x-5)*83/60 if x<65 else 110-.456*(x-65))
def belly(x,y):return -9.2-.0115*y+.012*abs(x)
def craft(fine):
    h=Hull('NS-1 | Flight article' if fine else 'NS-1 | Flock unit')
    sections=[0,5,31,45,65,68,108,113,144,160,184,198,200] if fine else [0,5,31,65,160,200]
    for sign in [-1,1]:
        P=lambda x,y,z=deck:(sign*x,y,z(x,y))
        def edge(x,y,X,Y,hint,c):
            # Sliver of polished metal on every leading edge
            def vertex(a,b,p):
                z=deck(a,b)*(1-p)+belly(a,b)*p
                out=V((sign*a,b,z))
                if p not in (0,1) and fine:out+=V(hint).normalized()*.52
                return out
            if fine:
                rings=[(0,cream),(.083,c),(.65,c),(.72,slate),(.934,tps),(1,slate)]
            else:rings=[(0,None),(1,tps if x<160 else alu)]
            for (p,_),(q,matl) in zip(rings,rings[1:]):
                h.face([vertex(x,y,p),vertex(X,Y,p),vertex(X,Y,q),vertex(x,y,q)],matl,hint)
        for x,X in zip(sections,sections[1:]):
            a,b,c,d=prow(x),prow(X),aft(x),aft(X)
            q=[P(x,a),P(X,b),P(X,d),P(x,c)]
            if x==68 and fine:
                for y0,y1,yy0,yy1 in [(a,0,b,0),(20,c,20,d)]:
                    h.face([P(x,y0),P(X,yy0),P(X,yy1),P(x,y1)],alu,(0,0,1))
            else:h.face(q,alu,(0,0,1))
            h.face([P(x,a,belly),P(X,b,belly),P(X,d,belly),P(x,c,belly)],tps,(0,0,-1))
            cmat=amber if x>=160 else cream
            edge(x,a,X,b,(sign*(b-a)/(X-x),-1,0),cmat)
            edge(x,c,X,d,(sign*(c-d)/(X-x),1,0),cmat)
        edge(200,prow(200),200,aft(200),(sign,0,0),amber)
        # The ventral carbon belly thickens towards the thrusters.
        for u,v in zip([0,24,65,84],[24,65,84,119]):
            def keel(x):
                y0=prow(max(30,x))+3
                y1=min(54,86-(x-65)*.49)
                B=lambda y:belly(x,y)
                return [(sign*x,y0,B(y0)+1),(sign*x,y0,B(y0)-max(.7,7-x*.06)),
                        (sign*x,y1,B(y1)-max(.7,22-.18*x)),(sign*x,y1,B(y1)+1)]
            q,w=keel(u),keel(v)
            for j,hint in enumerate([(sign,-1,-.2),(0,0,-1),(0,1,0)]):
                h.face([q[j],w[j],w[j+1],q[j+1]],tps if not fine or j==1 else slate,hint)
            if v==119:h.face(w,tps,(sign,0,0))
        # Clustered twin thrusters, with radial ablative grooves.
        x=37*sign
        if fine:
            h.lathe(x,-.8,[(35,18,None),(44,20,tps),(51,21,brass),(58,21,slate),(58.5,23,ti),(63,23,ti),(64,22,tps),(73,22,brass),(74,22.8,dark),(77,23,tps),(78,24.1,ti),(89,24.1,ti),(89.4,23.7,dark),(90.7,23.7,dark),(91,24.2,ti),(98,24.2,ti),(99,23.8,slate),(99,23.1,brass),(101,23.1,ti),(102,22.3,ti),(102,21.2,ti),(99,20.2,slate),(81,14,dark),(75,10.8,brass),(72,10.2,tps)],44)
            h.tube((x,70,-.8),(x,73,-.8),10.32,dark,32)
            h.tube((x,73,-.8),(x,75,-.8),5.3,brass,24,4.6)
            h.tube((x,75,-.8),(x,75.2,-.8),3.9,dark,24)
            for j in range(48):
                a=j*tau/48
                point=lambda r,y:(x+r*cos(a),y,-.8+r*sin(a))
                h.tube(point(13.6,81),point(20,98),.29,slate,4,caps=False)
                if j%4==0:h.tube(point(23.6,78.4),point(23.6,98),.56,tps,5,caps=False)
                if j%2==0:h.tube(point(22.0,67),point(22.0,73),.61,dark,5,caps=False)
        else:
            h.lathe(x,0,[(35,17,None),(67,22,tps),(73,23,tps),(97,24,ti),(102,22,ti),(102,19,tps),(80,10,tps)],10)
            h.tube((x,77,0),(x,80,0),10,tps,8)
        if fine:
            # Foil-lined instrument recess with a folded thermal blanket and a cast rim
            for d0,d1,down0,down1,metal in [(0,1.2,0,1,ti),(1.2,2,1,.2,brass),(2,2,.2,4.7,tps)]:
                def corner(d,depth):return [(sign*a,b,deck(a,b)-depth) for a,b in [(68+d,d),(108-d,d),(108-d,20-d),(68+d,20-d)]]
                outer=corner(d0,down0);inner=corner(d1,down1)
                for i in range(4):
                    direction=[(-sign,0,1),(0,1,1),(-sign,0,1),(0,-1,1)][i]
                    if i==0:direction=(sign,0,1)
                    h.face([outer[i-1],outer[i],inner[i],inner[i-1]],metal,direction)
            foil={}
            for ix in range(19):
                for iy in range(10):
                    xx=70+ix*2;yy=2+16*iy/9
                    foil[ix,iy]=(sign*xx,yy,deck(xx,yy)-rnd.uniform(2.6,4.7))
                    if ix*iy:
                        for tri in [[(ix-1,iy),(ix,iy),(ix,iy-1)],[(ix-1,iy),(ix-1,iy-1),(ix,iy-1)]]:
                            h.face([foil[a] for a in tri],gold,(0,0,1))
            # Mechanical fasteners and ceramic access plates
            for px,py,r in [(28,-51,2.8),(34,-57,1.8),(34,16,2.6),(28,16,1.6),(64,77,2.5),(86,36,1.9),(122,76,2.3),(114,-18,2.3),(159,30,1.4),(180,32,1.25),(169,15,1.7),(60,-19,1.9),(26,4,1.7),(142,17,1.5),(136,49,1.2)]:
                z=deck(px,py)
                def pin(d):return (sign*(px+d*.115),py,z+d)
                h.tube(pin(-.2),pin(.28),r,slate,12,r*.85)
                h.tube(pin(.28),pin(.47),r*.78,ti,12)
                h.tube(pin(.47),pin(.52),r*.49,dark,6)
                h.tube(pin(.53),pin(.6),r*.20,brass,6)
            for u,v in [(34,59),(64,82),(83,110),(111,141),(145,158),(161,192)]:
                for frac in (.12,.88):
                    a=u+(v-u)*frac
                    p1,p2=(sign*(a+.2),prow(a)-1.3,deck(a,prow(a))*.48),(sign*a,prow(a)+1.7,deck(a,prow(a))*.48)
                    h.tube(p2,p1,1.0,tps,8)
            for a in (33,65,83,113,144,158,184):
                def joint(p):return (sign*(a+.45),prow(a)-.61,deck(a,prow(a))*(1-p)+belly(a,prow(a))*p)
                h.tube(joint(.055),joint(.66),.35,slate,5,caps=False)
            for x0,y0 in [(42,-40),(63,-12),(95,13),(31,-59)]:
                h.tube((sign*x0,y0,belly(x0,y0)),(sign*x0,y0,belly(x0,y0)-6),1.2,slate,6)
            # Gold-banded running light sockets at the shoulder
            lx=sign*136;ly=41;lz=deck(lx,ly)
            h.tube((lx,ly,lz-1),(lx,ly,lz+.8),5,slate,20,4.8)
            h.tube((lx,ly,lz+.8),(lx,ly,lz+1.5),4.9,brass,20,4.1)
            h.tube((lx,ly,lz+1.5),(lx,ly,lz+1.9),3.9,bead,20,3.7)
    # Ceramic nose flange, optical retaining collar and two inspection bolts
    if fine:
        h.lathe(0,0,[(-98,20,None),(-98,23.7,brass),(-97.2,24.8,ti),(-95.7,25.9,cream),(-86,25.9,cream),(-84.8,25,tps),(-70,25,cream)],64)
        h.lathe(0,0,[(-96,25,None),(-95.4,26.1,cream),(-89,26.1,cream),(-88.6,26.3,slate),(-87,26.3,ti)],64)
        h.lathe(0,0,[(-98,22,None),(-100,21,slate),(-100,20.3,ti),(-99,19.9,brass),(-99,19.4,dark),(-94,18,tps)],64)
        for n in range(16):
            ax=23.12*cos(n*tau/16);az=23.12*sin(n*tau/16)
            h.tube((ax,-97.5,az),(ax,-98.3,az),.88,tps,8)
            h.tube((ax,-98.3,az),(ax,-98.55,az),.6,ti,6)
        for s in [-1,1]:
            h.tube((27*s,-81,0),(27*s,-89,0),4.75,cream,16)
            h.tube((27*s,-89,0),(27*s,-89.7,0),3.5,ti,16)
            h.tube((27*s,-89.7,0),(27*s,-90.2,0),2.6,dark,12)
            h.tube((27*s,-90.2,0),(27*s,-90.6,0),1.3,brass,6)
            h.tube((18*s,-39,23),(21*s,-44,24),1.2,slate,8)
    else:
        h.lathe(0,0,[(-101,20,None),(-99,24,tps),(-91,26,ti),(-80,25,ti)],12)
        h.lathe(0,0,[(-101,20,None),(-110,14,cadet),(-114,.3,cadet)],12)
    return h

def eye():
    # Painted, stepped lens with physical concentric arcs. The inner assembly nods in its housing.
    e=Hull('NS-1 | Optical seeker',(0,-89,0))
    profile=[(-94,19.8,None),(-99,19.2,obsidian),(-102,18.75,bead),(-105,17.37,obsidian),(-108.7,14.8,obsidian),(-109.4,14.45,bead),(-111.6,11.2,obsidian),(-112.5,9.3,bead),(-113.1,8.3,bead),(-113.6,7.1,corona),(-113.8,6.7,obsidian),(-114.6,4,obsidian),(-114.9,.01,obsidian)]
    e.lathe(0,0,profile,56)
    def glint(r):
        for (y,a,_),(y2,b,_) in zip(profile,profile[1:]):
            if b<=r<=a:return y+(y2-y)*(r-a)/(b-a)-.16
        return profile[-1][0]
    # Refraction catches the aperture at the low edge.
    for theta,angle,zlo,zhi,surface in [(4.58,.47,16.3,16.9,corona),(4.43,.34,15.7,16.3,bead),(4.6,.18,16.1,16.6,aqua),(2.54,.57,12,12.45,corona)]:
        def pt(i,r):
            a=theta+(i/12-1)*angle
            return (r*cos(a),glint(r),r*sin(a))
        for i in range(24):e.face([pt(i,zlo),pt(i+1,zlo),pt(i+1,zhi),pt(i,zhi)],surface,(0,-1,0))
    for x,z,r,m in [(-5.2,8,2.78,aqua),(-4.9,8.6,2.0,spark),(-7.7,5.3,1.2,corona),(1,-15,1.18,spark),(3.4,-15.5,.7,aqua)]:
        y=glint(sqrt(x*x+z*z))
        e.tube((x,y+2.6,z),(x,y-.09,z),r,m,18,r*.86)
    lens=e.mount();lens.location.y+=1.47*FACTOR
    for f in range(1,146,2):
        t=(f-1)/24
        lens.rotation_euler=(.088*sin(t*tau/3.0),0,.110*sin(t*tau/2+.14)*(.6+.4*cos(t*tau/3)))
        lens.keyframe_insert('rotation_euler',frame=f)
    return lens

def optic_lights():
    for s in (-1,1):
        x=136*s;y=41;z=deck(x,y)+1.76
        h=Hull('NS-1 | running light '+str(s),(x,y,z))
        h.tube((x,y,z),(x,y,z+1.18),3.55,aqua,20,3.22)
        h.tube((x,y,z+1.18),(x,y,z+2.86),3.22,aqua,20,2.0)
        h.tube((x,y,z+2.85),(x,y,z+3.26),2.05,spark,20,.8)
        o=h.mount()
        for f in range(1,146):
            t=(f-1)/24
            p=max(0,cos(t*tau/1.5+s*.4))**9
            o.scale=(.71+.42*p,.71+.42*p,.32+.85*p)
            o.keyframe_insert('scale',frame=f)

def clamp(t):return max(0,min(1,t))
def step(a,b,t):
    x=clamp((t-a)/(b-a));return x*x*(3-2*x)
def mix(a,b,t):return a+(b-a)*t
def formation(s,j,i,t):
    # Rank 0 leads. As the shoal divides, the inner and outer files diverge in altitude.
    k=i/11
    B=step(1.19+.2*k,2.58+.12*k,t)*(1-step(4.79,5.98,t))
    C=step(2.52+.14*k,3.77+.08*k,t)*(1-step(4.73,5.85,t))
    u=(.5-k)*4.96
    w=1.04-.11*k
    X=s*(.303+.591*j)*w + .53*sin(4.83*k+1.3+t*pi/3)
    Y=-u+.04*sin(i*.86+t*pi/3)+.024*j
    Z=.245*sin(5.3*k+t*pi/3)+.076*sin(2*tau*k+s*2+j*1.7+t*pi/3)
    sx=s*(.61+1.68*(1-k)+.59*j)
    sy=-u+.085*j
    sz=.20*cos(t*tau/3+i*.21)+s*.23+(j-.5)*.28
    # The leading half files diverge. The tails stay well separated.
    a=(i+.5+.05*(1-2*j))*pi/12
    radius=2.27+j*.534
    theta=a*s+.26*(t-4.19)
    rx=radius*sin(theta);ry=-radius*cos(theta)
    rz=.10*sin(t*tau/3+i*.39+s*.26)+(j-.5)*.32
    x=mix(mix(X,sx,B),rx,C);y=mix(mix(Y,sy,B),ry,C);z=mix(mix(Z,sz,B),rz,C)
    # Both lines turn towards the captured target. The yaw is continuous on each side.
    # Pairs briefly step over and under their neighbours as the turn tightens.
    z+=(-1 if i%2 else 1)*(.239*sin(pi*C) + .064*sin(pi*B))
    z+=(j-.5)*.146*sin(pi*C)
    h0=.37*cos(4.83*k+1.3+t*pi/3)*-1
    yaw=mix(mix(h0,s*.36,B),theta-s*pi,C)
    bank=.1*sin(k*5+.4*s+t*pi/3)+.30*s*sin(B*pi)-.34*s*sin(C*pi)+.07*s*C
    pitch=.066*sin(t*tau/3+i*.46+j)
    return (x,y,z),(pitch,bank,yaw)
def flock():
    base=craft(False).mesh()
    # Every light is a shared low-poly geometry on a separate transform. The flash travels down the ranks.
    h=Hull('NS-1 | synchronisation pulse')
    beacon=mat('Coded light','02e77d',.11,.18,3.3)
    h.tube((0,0,-2),(0,0,7),12,beacon,9,11)
    h.tube((0,0,7),(0,0,11),11,beacon,9,3)
    flash=h.mesh()
    for s in (-1,1):
        for j in range(2):
            for i in range(12):
                label=('P' if s<0 else 'S')+str(j)+'%02d'%i
                u=create('NS-1 | '+label,base)
                u.scale=(.069,)*3
                z=create('NS-1 | pulse '+label,flash)
                z.parent=u;z.location=(0,.058,.351)
                for f in range(1,146,2):
                    t=(f-1)/24
                    pos,rot=formation(s,j,i,t)
                    u.location=pos;u.rotation_euler=rot
                    u.keyframe_insert('location',frame=f)
                    u.keyframe_insert('rotation_euler',frame=f)
                    pct=max(0,cos(t*tau/1.5-i*.39-s*.23-j*.18))**7
                    z.scale=(.40+2.37*pct,.4+2.37*pct,.38+2.4*pct)
                    z.keyframe_insert('scale',frame=f)

def export(label):
    sc.frame_set(1)
    dest=root/('models/'+label+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',export_yup=True,
        export_animations=True,export_animation_mode='SCENE',export_anim_scene_split_object=False,
        export_anim_slide_to_zero=True,export_frame_range=True,export_frame_step=2,
        export_force_sampling=True,export_skins=False,export_morph=False,export_lights=False,
        export_cameras=False,export_optimize_animation_size=True,export_image_format='AUTO')
    raw=dest.read_bytes();data=json.loads(raw[20:20+int.from_bytes(raw[12:16],'little')])
    def tri(m):return sum(data['accessors'][a['indices']]['count']//3 for a in m['primitives'])
    print('exported',label,len(raw),'bytes',len(data['animations']),'clip',len(data['nodes']),'nodes',
          len(data['meshes']),'meshes',sum(tri(data['meshes'][n['mesh']]) for n in data['nodes'] if 'mesh' in n),'triangles',flush=True)
def aim(o,loc):
    o.location=loc;o.rotation_euler=(-V(loc)).to_track_quat('-Z','Y').to_euler()
def renders(shots):
    if 'proof' not in sys.argv:return
    world=bpy.data.worlds.new('ORBIT inspection booth')
    world.use_nodes=True;sc.world=world;world.node_tree.nodes.get('Background').inputs[0].default_value=(.048,.057,.075,1)
    for pos,energy,size,col in [((-5,-5,8),1140,6,(1,.85,.71)),((4,1,5),590,5,(.69,.78,1)),((-3,5,2),420,3,(1,.68,.46)),((0,-4,-4),220,4,(.7,.75,1))]:
        bpy.ops.object.light_add(type='AREA');l=bpy.context.object;aim(l,pos);l.data.energy=energy;l.data.size=size;l.data.color=col
    bpy.ops.object.camera_add();cam=bpy.context.object;sc.camera=cam;cam.data.lens=63
    sc.render.engine='CYCLES';sc.cycles.samples=6;sc.cycles.use_denoising=False
    sc.render.resolution_x=1020;sc.render.resolution_y=670;sc.render.resolution_percentage=100
    for name,t,loc in shots:
        sc.frame_set(1+round(t*24));aim(cam,loc);sc.render.filepath=str(proof/('sw'+name+'.jpg'))
        bpy.ops.render.render(write_still=True)

hero=craft(True).mount()
eye()
optic_lights()
export('Drone')
renders([('A',1.4,(-6.1,-8.35,5.9)),('B',2.5,(4.0,10,5.1)),('C',.12,(0,-10.8,3.6))])
for obj in list(sc.objects):bpy.data.objects.remove(obj,do_unlink=True)
flock()
export('Neural-Swarm')
renders([('D',.35,(7.8,-8,8.5)),('E',2.61,(.2,-8,14)),('F',4.1,(1.4,-7,15.8))])
