"""ORBIT · Remora. Build via blender -b -t 2 --python src/remora.py. Pass -- check to produce lighting studies."""
from pathlib import Path
from math import sin,cos,atan2,pi,tau,exp,sqrt
import bpy,sys,random,numpy as np
from mathutils import Vector as V
root=Path(__file__).resolve().parents[1]
proof=root/'proof'
proof.mkdir(exist_ok=True)
(root/'models').mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.frame_start=1;sc.frame_end=145;sc.render.fps=24
R=random.Random(611)
rnd=R.uniform
def sat(t):return min(1.,max(0.,t))
def step(a,b,t):
    t=sat((t-a)/(b-a));return t*t*(3-2*t)
def mix(a,b,q):return a+(b-a)*q
def srgb(s):return tuple(((int(s[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))
def mat(name,c,rough=.28,metal=.15,emit=None,img=None):
    m=bpy.data.materials.new(name);m.use_nodes=True
    nt=m.node_tree;ip=nt.nodes['Principled BSDF'].inputs
    ip['Base Color'].default_value=(*srgb(c),1)
    ip['Roughness'].default_value=rough;ip['Metallic'].default_value=metal
    if emit is not None:
        ip['Emission Color'].default_value=(*emit,1.);ip['Emission Strength'].default_value=1.
    if img is not None:
        n=img.shape[0]
        im=bpy.data.images.new(name+' grain',n,n,alpha=False)
        arr=np.ones((n,n,4),np.float32);arr[:,:,:3]=np.clip(img,0,1)
        im.pixels.foreach_set(arr.ravel());im.update()
        im.filepath_raw=str(proof/('rem-'+name+'.jpg'));im.file_format='JPEG';im.save(quality=95)
        im=bpy.data.images.load(im.filepath_raw);im.pack()
        tx=nt.nodes.new('ShaderNodeTexImage');tx.image=im;nt.links.new(tx.outputs['Color'],ip['Base Color'])
    return m
def tissue(n,style):
    rng=np.random.default_rng(614+style)
    u,v=np.meshgrid(np.arange(n)/n,np.arange(n)/n)
    def noise(x,y):
        M=rng.normal(0,1,size=(y,x))
        a=u*x;b=v*y;ix=a.astype(int);iy=b.astype(int)
        i=(ix+1)%x;j=(iy+1)%y
        h=a-ix;h=h*h*(3-2*h);k=b-iy;k=k*k*(3-2*k)
        return mix(mix(M[iy,ix],M[iy,i],h),mix(M[j,ix],M[j,i],h),k)
    f=.55*noise(7,9)+.34*noise(18,16)+.19*noise(43,38)+.13*noise(116,99)
    sub=noise(41,23)*.52+noise(111,53)*.38+noise(224,91)*.20
    streak=noise(125,13)*.42+noise(339,39)*.33+noise(391,132)*.24
    r=noise(n,n)
    if style==1:
        fleck=np.maximum(0,r-2.18)*.34+np.maximum(0,streak-1.13)*.19
        wear=np.sin(v*96+np.sin(u*24)+sub+2*f)
        p=.195+.058*f+.036*sub+.029*r+.035*streak+.027*wear
        p+=.1*np.exp(-18*(1.-v))-.106*np.exp(-8*v)
        c=p[:,:,None]*np.array([1.06,.74,1.04])+fleck[:,:,None]*np.array([1.,.8,.53])
        c+=np.clip(noise(7,3)+sub*.61,0,1)[:,:,None]*np.array([.035,.047,.13])
        c+=np.clip((f+.3)*.7,0,1)[:,:,None]*np.array([.08,.024,-.02])
    else:
        tendon=np.cos(v*163+np.sin(u*13)+1.5*f+.43*sub)
        p=.355+.067*f+.035*r+.033*sub+.03*tendon+.023*streak
        c=p[:,:,None]*np.array([.99,.54,.49])+np.clip(f,0.,1.)[:,:,None]*np.array([.04,.045,.09])
    return c
shell=mat('Scute','432737',.236,.32,img=tissue(640,1))
skin=mat('Tegument','682e2c',.29,.12,img=tissue(384,2))
muc=mat('Viscera','702832',.225,.083)
veil=mat('Undercut','2a1521',.315,.21)
edge=mat('Oxide rim','8c5443',.245,.31)
purple=mat('Dorsal ridge','4f3037',.255,.34)
red=mat('Tendon','884942',.23,.12)
rootred=mat('Labrum','5a1721',.248,.08)
palm=mat('Galley','210914',.25,.09)
teeth=mat('Ivory','d3a07f',.20,.24)
basal=mat('Dentine','a9654e',.215,.19)
tip=mat('Calcium','f1c597',.25,.11)
nerve=mat('Sensilla','d98467',.215,.14,(.062,.009,.003))
tack=mat('Cilia','ce6a4b',.30,.11,(.195,.033,.007))
light=mat('Spore','ffc671',.21,.09,(1.0,.305,.047))
spot=mat('Spot','b95329',.29,.23,(.44,.075,.008))
blood=mat('Root','6b302c',.173,.17)
# Surface map in neutral coordinates x, distance nose-to-tail, height. Arclength is preserved
# along the notochord. Only the creeping leg grip reaches down to the pad plane z=-0.58.
forms=[0,.59,1.,0.]
def profile(k,s):
    a=forms[k]
    return a*(-.455+.22*step(.45,1.6,s)-2.98*(.42*sat((s-1.5)/3.56)+.58*step(1.53,5.34,s))+.26*step(5.74,6.54,s))
grid=np.arange(-.25,7.1,.002)
def spine(k):
    u=np.array([profile(k,x) for x in grid])
    y=np.cumsum(np.cos(u))*.002;z=np.cumsum(np.sin(u))*.002
    f=forms[k]
    y+=-1.87+1.21*f-np.interp(1.13,grid,y)
    z+=1.14*f-.07*(k==1)-np.interp(1.13,grid,z)
    return list(zip(y.tolist(),z.tolist(),np.sin(u).tolist(),np.cos(u).tolist()))
spines=[spine(k) for k in range(4)]
def tr(x,s,z,k):
    idx=(s+.25)*500;i=max(0,min(len(grid)-2,int(idx)));t=idx-i
    a,b,st,ct=spines[k][i];l,m,r,q=spines[k][i+1]
    y=a+(l-a)*t-z*(st+(r-st)*t);h=b+(m-b)*t+z*(ct+(q-ct)*t)
    x+=sin((s-2)*1.83)*.34*step(1.65,5.9,s)*forms[k]
    if k==3:
        x+=step(2.6,6.4,s)*(.37*sin(1.95*s)+.07)+x*.046*exp(-((s-2.75)*.84)**2)
        h+=.078*step(2.2,3.8,s)*sin(3.56*s-.26)+.047*exp(-((s-1.2)*1.2)**2)*step(-.52,.22,z)
    if k in (0,3):h=max(-.58,h)
    return (x,y,h)
def values(t):
    drive=step(1.25,2.83,t)*(1-step(4.67,5.99,t))
    curl=1.-drive
    c1=min(1.,curl/.59,(1.-curl)/.41)
    c2=max(0.,(curl-.59)/.41)
    c1+=.111*(1-drive)*(1-cos(t*tau/1.5))*.5*step(.58,.95,curl)
    c1=min(c1,1.);c2=min(c2,1-c1)
    pump=(.49+.49*sin((t-2.93)*tau/.7))*step(2.77,2.97,t)*(1-step(4.47,4.74,t))
    return c1,c2,min(1.-c1-c2,pump)
class Skin:
    def __init__(self,name):
        self.name=name;self.v=[];self.f=[];self.uv=[];self.mats=[];self.mi=[]
    def point(self,p,uv=(.5,.5)):
        v=len(self.v)
        if callable(p):self.v.append([tr(*p(k),k) for k in range(4)])
        else:self.v.append([tr(*p,k) for k in range(4)])
        self.uv.append(uv);return v
    def face(self,q,m,rev=False):
        if m not in self.mats:self.mats.append(m)
        self.mi.append(self.mats.index(m));self.f.append(q[::-1] if rev else q)
    def patch(self,nrow,ncol,f,m,uv=None,flip=False):
        prev=[]
        for i in range(nrow+1):
            v=i/nrow;row=[]
            for j in range(ncol+1):
                u=j/ncol
                row.append(self.point(f(u,v),uv(u,v) if uv else (u,v)))
                if i and j:
                    self.face((prev[j-1],prev[j],row[j],row[j-1]),m(u,v) if callable(m) else m,flip)
            prev=row
    def tube(self,path,rad,n,m,axis=(1,0,0),depth=1.):
        first=len(self.v);length=len(path)
        poses=[]
        for k in range(4):
            points=[V(p(k) if callable(p) else p) for p in path]
            side=V(axis);pose=[]
            for i,p in enumerate(points):
                d=(points[min(i+1,length-1)]-points[max(i-1,0)]).normalized()
                vert=d.cross(side)
                if vert.length<1e-4:vert=d.orthogonal()
                vert.normalize();side=vert.cross(d).normalized()
                pose.append((p,side,vert))
            poses.append(pose)
        for i in range(length):
            t=i/(length-1);r=rad(t) if callable(rad) else rad
            for j in range(n):
                a=tau*j/n
                def calc(k):
                    p,s,v=poses[k][i];return p+s*(r*cos(a))+v*(r*depth*sin(a))
                self.point(calc,(j/n,t))
            if i:
                a=first+(i-1)*n
                for j in range(n):
                    h=(j+1)%n
                    self.face((a+j,a+h,a+h+n,a+j+n),m(t) if callable(m) else m)
        self.face(tuple(reversed(range(first,first+n))),m(0) if callable(m) else m)
        j=first+(length-1)*n
        self.face(tuple(range(j,j+n)),m(1) if callable(m) else m)
    def bead(self,p,r,m,n=5,l=3):
        rx,ry,rz=r if type(r)==tuple else (r,r,r)
        def pt(u):
            def grab(k):return V(p(k) if callable(p) else p)+V(u)
            return self.point(grab)
        start=pt((0,0,-rz))
        for i in range(1,l):
            a=pi*i/l;z=-rz*cos(a)
            for j in range(n):
                b=tau*j/n
                pt((rx*cos(b)*sin(a),ry*sin(b)*sin(a),z))
            if i>1:
                a=start+1+(i-2)*n
                for j in range(n):
                    h=(j+1)%n
                    self.face((a+j,a+h,a+h+n,a+j+n),m)
        end=pt((0,0,rz))
        for j in range(n):
            h=(j+1)%n
            self.face((start,start+1+h,start+1+j),m);self.face((end,end-n+j,end-n+h),m)
    def finish(self):
        geo=bpy.data.meshes.new(self.name)
        geo.from_pydata([p[0] for p in self.v],[],self.f)
        o=bpy.data.objects.new(self.name,geo);sc.collection.objects.link(o)
        for m in self.mats:geo.materials.append(m)
        for f,i in zip(geo.polygons,self.mi):f.material_index=i;f.use_smooth=True
        if skin in self.mats or shell in self.mats:
            layer=geo.uv_layers.new(name='Sclerite fibres')
            for i,l in enumerate(geo.loops):layer.data[i].uv=self.uv[l.vertex_index]
        geo.update();o.shape_key_add(name='Sealed');keys=[]
        for j,word in enumerate(('Reach','Coil','Ingest')):
            key=o.shape_key_add(name=word)
            key.data.foreach_set('co',np.asarray([p[j+1] for p in self.v],dtype=np.float32).ravel());keys.append(key)
        for f in range(1,146,2):
            for key,v in zip(keys,values((f-1)/24)):
                key.value=v;key.keyframe_insert('value',frame=f)
        geo.shape_keys.animation_data.action.name=self.name+' | Haunt'
        print('MODEL',self.name,len(self.v),sum(len(f)-2 for f in self.f))
def w(s):
    return .914*sqrt(max(.0006,1-((1.31-s)/1.321)**2)) if s<1.31 else .908*(max(.004,(5.83-s)/4.52)**.98)+.006
def mid(s):
    return .096*step(1.3,2.04,s)+.047*step(2.04,2.86,s)-.36*step(2.95,5.99,s)
def h(s):
    return w(s)*.672
# Bands of folded collagen between overlapping plates.
def trunk(u,t):
    s=.023+5.693*t;phi=tau*u
    fold=.037*step(1.62,2.38,s)*(.83*cos(32*s+cos(phi)*1.7)+.43*cos(62*s+cos(phi)*2.3))
    x=w(s)*sin(phi)*(.922+fold);z=cos(phi)*h(s)*(.91+fold)
    if z<0:z*=.22+.72*step(1.87,2.68,s)
    return (x,s,z+mid(s)+.026*sin(11*s))
body=Skin('Thoracic folds')
body.patch(108,26,trunk,skin,lambda u,v:(u,v*1.7))
body.finish()
# Shingled exoskeleton, raised keel, faceted cutting margins and luminous spore groups.
def plate(a,b,t,u,j):
    s=mix(a,b,t)
    bend=(.041+.139*sin(3.56*abs(u))**2)*(1.-.61*step(4.,5.,s))
    s-=min(bend,(s-.023)*.43)*(1-.36*abs(u)**1.1)
    s+=.034*sin(6*u+1.2*j)*t**4
    phi=u*(1.37+.29*t+.085*cos(4*t)+.053*sin(5*j)+.087*(1.-step(.56,2.1,s)))
    ridge=.058*exp(-abs(u)*16)+.009*sin(27*u+3*t)+.008*sin(38*u+2*t)
    shellR=1.006+.21*t+.048*sin(pi*t)+ridge
    shellR+=.028*sin(4*t+13*u)*cos(5*t-7*u)+.01*cos(28*t-22*u)+.051*t**2
    radius=w(s)*shellR
    return (radius*sin(phi),s,mid(s)+h(s)*shellR*(cos(phi)+ridge)+.052*step(3.8,5.3,s)-.053*(1.-step(.31,1.63,s)))
plates=Skin('Twelve dorsal scutes')
glow=Skin('Amber vesicles')
bounds=[.03,.69,1.48,2.15,2.74,3.25,3.72,4.14,4.53,4.87,5.17,5.41,5.56]
for j,(a,b0) in enumerate(zip(bounds,bounds[1:])):
    b=b0+.19-.111*step(2.7,5.6,b0)
    n=40 if j<6 else 22
    sample=lambda u,v:plate(a,b,v,2*u-1,j)
    nr=16 if j<6 else 10
    plates.patch(nr,n,sample,shell,lambda u,v:(u,.023+.946*v))
    rim=[plate(a,b,1,2*f/n-1,j) for f in range(n+1)]
    def skirt(u,v):
        p=V(sample(u,1.))
        return (p.x*(1.-.093*v),p.y-.041*v,mix(p.z,mid(p.y),.139*v))
    plates.patch(1,n,skirt,purple)
    span=.0155*max(.36,w(b))
    plates.tube(rim,span,5,edge,axis=(0,0,1))
    for sign in (-1,1):
        def lip(u,v):
            p=V(plate(a,b,u,sign,j))
            return (p.x*(1-.14*v),p.y,p.z-.135*v*w(p.y))
        plates.patch(1,9,lip,veil,flip=sign>0)
        for f in range(max(3,13-j)):
            t=round(nr*rnd(.3,.94))/nr;k=round(.5*n*rnd(.1,.91))/(.5*n)
            p=V(plate(a,b,t,k*sign,j))
            rad=rnd(.009,.029)*(1-.48*step(1,5.,a))
            glow.bead(p,rad,light if R.random()<.41 else spot)
            if j<7:
                glow.bead(p+V((sign*.015,.025,-.007)),rad*.54,spot)
plates.finish();glow.finish()
# Deep oral recess, ridged shutter and fleshy frill.
def pad(u,r,z,k):
    x=sin(u)*(.86-.045*cos(u))*r
    s=1.13-1.136*cos(u)*r
    y=z+.034*cos(14*u+r*4)*step(-.57,-.24,z)+.007*sin(64*u)-.003
    if k==3:
        x*=1+.046*sin(s*4+.6)*step(-.57,-.28,z)
        y+=.035*sin(2*u+6*r)*step(-.55,-.29,z)
    if k==2:
        x*=1+.094*step(-.08,-.42,z)
        y+=.056*sin(2*u-1)*step(-.18,-.49,z)
    return (x,s,y)
frill=Skin('Suction rim')
def ringPatch(rows,m,n=80):
    def point(u,v):
        r,z=rows[round(v*(len(rows)-1))]
        return lambda k:pad(tau*u,r,z,k)
    frill.patch(len(rows)-1,n,point,m,lambda u,v:(2*u,.14+v*.34))
ringPatch([(.015,-.164),(.42,-.186),(.66,-.221),(.73,-.247),(.81,-.326)],palm)
ringPatch([(.79,-.315),(.82,-.39),(.84,-.507),(.875,-.571),(.913,-.575),(.964,-.53),(.991,-.45)],rootred,112)
ringPatch([(.964,-.533),(.999,-.448),(1.024,-.403),(1.018,-.37),(1.004,-.356),(1.045,-.31),(1.023,-.250),(1.045,-.217),(1.038,-.156),(1.03,-.048),(.973,.055),(.907,.111)],skin,112)
for i in range(82):
    u=tau*i/82;size=rnd(.020,.052)
    def gum(k):return pad(u,.882,-.556,k)
    frill.bead(gum,(size,rnd(.016,.043),.015),muc if i%2 else rootred)
# Oblique pleats tense as the sucker flattens.
for i in range(52):
    u=tau*i/52
    def rib(t):
        def get(k):
            return pad(u+.139*sin(u*2+.55)*t+.023*sin(u*13+4*t),
                       1.015+.025*sin(pi*t),-.34+.314*t,k)
        return get
    frill.tube([rib(t/8) for t in range(9)],lambda t:.022*(.46+sin(pi*t)),6,
               blood if i%5 else red,axis=(1,0,0),depth=.79)
    if i%3==0:
        frill.bead(rib(.37),(.030,.029,.039),blood,6,4)
        frill.bead(lambda k:pad(u+.038*sin(u*2+.55),1.071,-.224,k),.011,spot)
frill.finish()
# Two ranked combs. Lamellae emerge broad, then turn inward and half twist at the root.
comb=Skin('Ventral feeding combs')
tendrils=Skin('Haustorial fibres')
def curve(a,b,c,d,t):
    return a*(1-t)**3+b*3*t*(1-t)**2+c*3*t*t*(1-t)+d*t**3
for sign in (-1,1):
    for i in range(27):
        length=rnd(.92,1.04)
        h0=1.133+(i-13)*.0695+rnd(-.005,.005)
        th=sign*np.arccos((1.13-h0)/.968)
        phase=(i+sign)*1.36
        def tooth(t,k):
            a=V(pad(th,.842,-.345,k))
            taper=(1-abs(i-13)/17)
            h=h0+.115*taper-.033*cos(phase)
            action=(.076*sin(h*5.6+sign)) if k==3 else 0
            b=V((a.x*.78,h0+.1,-.39+action))
            c=V((a.x*.23,h+.044,-.575+.051*cos(phase)*taper+action*.26))
            d=V((sign*(.043+.04*length+.01*sin(phase)),h-.019,-.408+.042*sin(phase)-.06*(k==3)))
            v=curve(a,b,c,d,t)
            v.x+=sign*.011*sin(pi*t*3+phase)*t
            return v
        def arc(t):
            return lambda k:tooth(t,k)
        path=[arc(j/11) for j in range(12)]
        def radius(t):
            return (.041+.012*sin(t*pi))*(1.-.94*t**1.96)*length
        comb.tube(path,radius,8,lambda t:rootred if t<.16 else basal if t<.31 else teeth if t<.76 else tip,axis=(0,1,0),depth=.78)
        # Thin pearl vein on the convex edge of each tooth, under the folded tip.
        if i%2:
            def ridge(t):
                return lambda k:tooth(t,k)-V((0.,0.,radius(t)*.79))
            comb.tube([ridge(j/10) for j in range(2,10)],lambda t:.006*(1-.7*t),4,tip,axis=(0,1,0))
        # Nerves descend from the moving combs, then press into the panel seam.
        stretch=rnd(.11,.63)
        across=rnd(-.28,.32)
        wander=rnd(-.56,.24)
        def feeler(t):
            def get(k):
                a=tooth(.951,k)
                e=forms[k]
                dx=(.13*sign+across)*t+.052*sin(6.9*t+phase)*t
                dy=t*(wander+.09*cos(4.8*t+phase))
                z=mix(-.563+.013*sin(6*t+phase),-.47-stretch*e,t*t*e)
                if k==3:dx+=.132*sin(t*5.7+phase)*t;dy-=.065*t
                return (a.x+dx,a.y+dy,mix(a.z,z,step(0,.68,t)))
            return get
        tendrils.tube([feeler(j/12) for j in range(13)],lambda t:.0101*(1-.71*t),4,nerve if i%3 else tack)
        if i%3==0:tendrils.bead(feeler(1),rnd(.007,.015),tack if i%2 else basal)
        if i%2:
            def cord(t):
                return lambda k:(sign*(.06+.04*sin(8*t+phase)),h0+.45*t,-.396-.078*sin(3.14*t))
            tendrils.tube([cord(j/10) for j in range(11)],.0071,4,nerve)
    for j in range(13):
        th=sign*(.11+j*.232)
        length=rnd(.18,.43)
        phase=rnd(0,6.28)
        def thin(t):
            def at(k):
                a=V(pad(th,.934,-.478,k))
                return (a.x+.044*sin(t*4+phase)+t*t*sign*(.04+.11*sin(phase)),a.y+t*.145*cos(phase+3*t),mix(a.z,-.555-forms[k]*length,t))
            return at
        tendrils.tube([thin(j/8) for j in range(9)],lambda t:.0087*(1-.78*t),4,nerve)
        tendrils.bead(thin(1),rnd(.008,.014),basal)
comb.finish();tendrils.finish()
# Paired anchor limbs. A ridged coxa collapses against the thorax, leaving the claws exposed.
legs=Skin('Prehensile claws')
for side in (-1,1):
    for i,s in enumerate((1.95,2.44,2.94,3.43,3.87,4.28,4.66)):
        size=(1.0,.96,.83,.61,.47,.34,.25)[i]
        rootX=w(s)*.859
        def shaft(t,k):
            open_=forms[k];pull=.045*sin(i+side) if k==3 else 0.
            a=V((rootX*.86,s+.16*size,mid(s)-.07))
            b=V((rootX+.24*size,s+.048,mid(s)+.014))
            c=V((rootX+.31*size,s-.052,-.18+(.33*open_-.166)*size))
            d=V((rootX+(.30+.088*open_)*size+pull,s-.10*size,-.35+.126*i/6+.175*open_))
            v=curve(a,b,c,d,t);v.x*=side
            return v
        def segment(t):
            return lambda k:shaft(t,k)
        def radius(t):
            return size*(.181+.037*sin(pi*t)-.092*t**2)*(.96+.065*cos(33*t)+.043*sin(48*t))
        legs.tube([segment(j/20) for j in range(21)],radius,11,lambda t:blood if t<.39 or .68<t<.78 else red,axis=(0,1,0),depth=1.08)
        def claw(t):
            def at(k):
                p=shaft(.961,k);e=forms[k]
                grasp=.042*cos(i) if k==3 else 0.
                a=p+V((side*(.16+.20*e)*size,-.066*size,-.04))
                b=p+V((side*(.176+.22*e)*size,-.196*size,-.203-.177*e*size))
                c=V((p.x+side*(grasp-.124*size+.046*e*size),p.y-(.321-.185*e)*size,-.58-.152*e*size+.22*step(3,6,i)))
                return curve(p,a,b,c,t)
            return at
        legs.tube([claw(j/11) for j in range(12)],lambda t:.098*size*(1-t**1.16*.97),9,lambda t:basal if t<.3 else teeth if t<.8 else tip,axis=(0,1,0))
        for slot in (.23,.55,.77):
            def rib(t):
                return lambda k:shaft(t,k)+V((side*radius(t)*cos(slot*pi*.77),radius(t)*sin(slot*pi*.77),.068*size))
            legs.tube([rib(t/10) for t in range(2,9)],lambda t:.011*size*(1-.67*t),4,basal)
legs.finish()
# Opposed extensions of the caudal fin.
fins=Skin('Forked caudal rays')
for sg in (-1,1):
    def fin(u,v):
        width=.219*sin(pi*v)**.74+.087*(1-v)**1.43
        s=5.161+v*(1.33-.18*(sg>0))
        x=sg*(.09+.39*v**1.63+.09*sin(4.44*v)*(sg>0)+width*(u*2-1))
        z=-.176-.164*v+.08*sin(v*6.1)*sg+.09*(u-.5)*v+.013*sin((13*u+v)*pi)*sin(pi*v)
        return x,s,z
    fins.patch(25,17,fin,shell,lambda u,v:(.24+.28*u,.86*v))
    for k in range(7):
        t=k/6
        fins.tube([fin(t,j/20) for j in range(21)],lambda v:(.008 if k in (0,6) else .005)*(1-.83*v),4,edge if k in (0,6) else purple,axis=(1,0,0))
fins.finish()
sc.frame_set(1)
glb=root/'models'/'Remora.glb'
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_animation_mode='SCENE',
    export_anim_single_armature=False,export_anim_scene_split_object=False,export_force_sampling=True,
    export_morph=True,export_morph_normal=True,export_try_sparse_sk=False,export_try_omit_sparse_sk=False,
    export_anim_slide_to_zero=True,export_frame_range=True,export_frame_step=2,export_yup=True)
print('GLB',glb.stat().st_size)
if 'check' in sys.argv:
    def look(obj,target):
        obj.rotation_euler=(V(target)-obj.location).to_track_quat('-Z','Y').to_euler()
    def light(pos,power,color,size):
        data=bpy.data.lights.new('key','AREA');data.energy=power;data.color=color;data.shape='DISK';data.size=size
        obj=bpy.data.objects.new('key',data);sc.collection.objects.link(obj);obj.location=pos;look(obj,(0,0,0))
    light((-3,-4,5),525,(1,.83,.68),3.1)
    light((2,3,4),1250,(.55,.72,1),2.8)
    light((3,-3,-1),240,(.7,.74,1),2)
    light((-3,1,-3),280,(1,.5,.35),2)
    world=bpy.data.worlds.new('VOID');world.color=(.004,.003,.004);sc.world=world
    sc.render.engine='CYCLES';sc.cycles.samples=6;sc.cycles.use_denoising=False
    sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94
    data=bpy.data.cameras.new('Hero');cam=bpy.data.objects.new('Hero',data);sc.collection.objects.link(cam);sc.camera=cam
    for frame,vec,lens,wid,hei in [(1,(-7.87,-4.5,-2.98),49,980,720),(85,(-8,-6,4.4),53,870,620),(83,(0,-2,-12),58,610,710),(47,(-8,-2,-2),37,650,440),(75,(-10,-.4,.2),48,780,520),(84,(0,0,11.5),53,650,761)]:
        sc.frame_set(frame)
        center={1:(0,-.36,.32),47:(0,-.4,-.7)}.get(frame,(0.,0.,0.))
        data.lens=lens;cam.location=V(vec)+V(center);look(cam,center);sc.render.resolution_x=wid;sc.render.resolution_y=hei
        sc.render.filepath=str(proof/f'rem-{frame}.jpg')
        bpy.ops.render.render(write_still=True)
