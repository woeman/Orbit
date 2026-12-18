"""ORBIT / Listener. Run with Blender 4.3 in background. Pass -- check for proofs."""
import bpy, numpy as np, sys, random, struct, zlib
from mathutils import Vector
from math import sin,cos,pi,exp,tau
from pathlib import Path
p=Path(__file__).resolve().parents[1]
proof=p/'proof'
proof.mkdir(exist_ok=True)
(p/'models').mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.frame_start=1;sc.frame_end=145;sc.render.fps=24
R=random.Random(87)
rnd=R.uniform
def sat(x):return min(max(x,0.),1.)
def smooth(a,b,x):
    t=sat((x-a)/(b-a))
    return t*t*(3-2*t)
def mat(name,c,metal=.22,rough=.34,em=0):
    m=bpy.data.materials.new(name);m.use_nodes=True
    s=m.node_tree.nodes.get('Principled BSDF')
    s.inputs['Base Color'].default_value=(*c,1)
    s.inputs['Metallic'].default_value=metal
    s.inputs['Roughness'].default_value=rough
    if em>0:
        s.inputs['Emission Color'].default_value=(*c,1)
        s.inputs['Emission Strength'].default_value=em
    return m
def texture():
    # A wrapped, polar tissue atlas. Seeded Voronoi cells with eroded walls, lipid spots,
    # and a gradient in perforation size across the older tissue.
    rng=np.random.default_rng(541)
    w,h=1952,640
    u,y=np.meshgrid(np.arange(w,dtype='f')/w,np.arange(h,dtype='f')/(h-1))
    def noise(nx,ny):
        t=rng.uniform(-1,1,(ny+2,nx)).astype('f')
        a=u*nx;b=y*ny
        ix=a.astype('i');iy=b.astype('i')
        fx=a-ix;fy=b-iy
        fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy)
        return (t[iy,ix]*(1-fx)+t[iy,(ix+1)%nx]*fx)*(1-fy)+(t[iy+1,ix]*(1-fx)+t[iy+1,(ix+1)%nx]*fx)*fy
    cloud=noise(24,6)*.52+noise(57,18)*.33+noise(136,48)*.17+noise(522,146)*.1
    grain=noise(918,338)
    a=u+.003*noise(47,17)+.0016*noise(148,37)+.0009*noise(262,92)+.0004*grain
    b=y+.009*noise(58,13)+.004*noise(160,47)+.002*noise(440,123)
    def vor(ax,ay,nx,ny):
        sx=nx*ax;sy=ny*ay
        ix=np.floor(sx).astype('i');iy=np.floor(sy).astype('i')
        px,py=rng.uniform(.06,.94,(2,ny+5,nx)).astype('f')
        d1=10.;d2=10.
        for x in (-1,0,1):
            for j in (-1,0,1):
                i=ix+x;k=iy+j
                d=(sx-i-px[k+2,i%nx])**2+(sy-k-py[k+2,i%nx])**2
                d2=np.minimum(d2,np.maximum(d1,d))
                d1=np.minimum(d1,d)
        return np.sqrt(d2)-np.sqrt(d1),np.sqrt(d1)
    d,r=vor(a,b,95,21)
    e,q=vor(a,b,36,9)
    spec=np.clip((noise(16,7)-.23)*.78+cloud*.42,0,1)
    def step(s,t,f):return np.clip((f-s)/(t-s),0,1)
    def blend(A,B,t):return A*(1-t[...,None])+B*t[...,None]
    bleed=np.exp(-((y-.28)/.105)**2)
    c=blend(np.array([142,63,71]),np.array([78,57,71]),step(.19,.48,y))
    c=blend(c,np.array([122,129,189]),spec)
    c=blend(c,np.array([186,157,159]),.45*step(.68,1,y))
    c=blend(c,np.array([249,158,136]),.6*bleed)
    phase=a*tau*20
    ridge=np.power(.5+.5*np.cos(phase),7.)
    c=blend(c,np.array([225,173,155]),.38*ridge)
    fog=(.97+.6*cloud+.065*grain+.09*np.cos(phase)+.038*np.sin(phase*6))
    fog*=step(.153,.384,y)*.97+.011
    fog*=1-(.62*np.exp(-d*15)+.78*np.exp(-e*24))*step(.14,.7,y)
    fog+=.09*np.exp(-((d-.105)/.035)**2)*step(.32,.84,y)
    c=c*fog[...,None]
    holes=step(.73,.94,b+.05*cloud-.035*np.cos(phase))
    holes*=step(.08,.27,np.abs(np.sin(phase*.5)))
    threshold=holes*(.36+.23*noise(55,19)+.044*grain)
    delta=np.minimum(r-threshold,q*2-threshold*.7)
    c=blend(c,np.array([238,191,146]),.7*np.exp(-np.abs(delta)*20)*step(.63,.94,y))
    c=blend(c,np.array([252,235,228]),step(.78,.93,grain+.2*cloud)*step(.27,.89,y))
    alpha=255*step(-.035,.035,delta)
    c=np.clip(np.dstack((c,alpha)),0,255).astype('uint8')
    # Quantise quiet regions of the colour field for a compact in-engine texture.
    c[:,:,:3]=c[:,:,:3]//4*4
    # RGBA with PNG Sub filtering. Blender's bundled Python is sufficient.
    def chunk(tag, payload):
        return struct.pack('>I',len(payload))+tag+payload+struct.pack('>I',zlib.crc32(tag+payload))
    path=proof/'ear-tissue.png'
    c[:,1:,:]=c[:,1:,:]-c[:,:-1,:]
    lines=b''.join(bytes([1])+row.tobytes() for row in c[::-1])
    path.write_bytes(bytes.fromhex('89504E470D0A1A0A')
        +chunk(b'IHDR',struct.pack('>IIBBBBB', w,h,8,6,0,0,0))
        +chunk(b'IDAT',zlib.compress(lines,7))+chunk(b'IEND',b''))
    atlas=bpy.data.images.load(str(path));atlas.pack()
    m=mat('Veined choroid',(1.,1.,1.),.21,.35)
    nodes=m.node_tree.nodes;link=m.node_tree.links.new
    tex=nodes.new('ShaderNodeTexImage');tex.image=atlas
    s=nodes.get('Principled BSDF')
    link(tex.outputs['Color'],s.inputs['Base Color'])
    test=nodes.new('ShaderNodeMath');test.operation='GREATER_THAN';test.inputs[1].default_value=.5
    link(tex.outputs['Alpha'],test.inputs[0]);link(test.outputs[0],s.inputs['Alpha'])
    return m
mem=texture()
amber=mat('Horn · calcium',(.36,.19,.112),.34,.27)
horn=mat('Horn · elder',(.19,.087,.052),.39,.28)
red=mat('Mucin',(.234,.062,.058),.27,.25)
black=mat('Atrium',(.003,.001,.002),0,.98)
obs=mat('Pearl · violet',(.046,.022,.038),.54,.19)
aub=mat('Pearl · scar',(.107,.057,.061),.36,.23)
rope=mat('Silk · umber',(.16,.076,.046),.36,.27)
cord=mat('Silk · slate',(.059,.054,.086),.38,.29)
pod=mat('Cyst · smoked amber',(.27,.123,.084),.27,.31)
lamp=mat('Phosphor · pulse',(.13,.43,1.),.13,.17,4.8)
dim=mat('Phosphor · receptor',(.11,.36,.90),.13,.19,2.1)
def bend(t):
    a=smooth(.02,2.68,t)*(1-smooth(4.93,5.98,t))
    return (max(0.,1-1.8*a),min(1.8*a,2.25*(1-a)),max(0.,2.25*a-1.25)*smooth(2.75,3.68,t)*(1-smooth(4.16,4.91,t)))
def swing(t):
    return (.5+.5*cos(t*tau/6),.5+.5*sin(t*tau/6))
class Mesh:
    def __init__(self,name,fn=None):
        self.name=name;self.fn=fn;self.v=[];self.f=[];self.uv=[];self.ms=[];self.mi=[]
    def point(self,xs,uv=None):
        i=len(self.v);self.v.append(xs)
        if uv is not None:self.uv.append(uv)
        return i
    def face(self,v,m):
        if m not in self.ms:self.ms.append(m)
        self.f.append(v);self.mi.append(self.ms.index(m))
    def ring(self,a,b,n,m,flip=False):
        for j in range(n):
            k=(j+1)%n
            f=(a+j,a+k,b+k,b+j)
            self.face(f[::-1] if flip else f,m)
    def finish(self,names=()):
        geo=bpy.data.meshes.new(self.name)
        geo.from_pydata([v[0] for v in self.v],[],self.f)
        obj=bpy.data.objects.new(self.name,geo);sc.collection.objects.link(obj)
        for m in self.ms:geo.materials.append(m)
        for f,i in zip(geo.polygons,self.mi):f.material_index=i;f.use_smooth=True
        if self.uv:
            layer=geo.uv_layers.new(name='Meridians')
            for k,l in enumerate(geo.loops):layer.data[k].uv=self.uv[l.vertex_index]
        geo.update()
        if not self.fn:return obj
        obj.shape_key_add(name='Deployed')
        keys=[]
        for k in range(1,len(self.v[0])):
            b=obj.shape_key_add(name=names[k-1])
            for i,x in enumerate(self.v):b.data[i].co=x[k]
            keys.append(b)
        for f in range(1,146,4):
            vals=self.fn((f-1)/24.)
            for b,v in zip(keys,vals):b.value=v;b.keyframe_insert('value',frame=f)
        geo.shape_keys.animation_data.action.name=self.name+' pulse'
        return obj
def pipe(mesh,paths,width,m,n=6,axis=(0,1,0)):
    # Each path describes a separate pose of the same spine.
    first=len(mesh.v)
    count=len(paths[0]);frames=[]
    for path in paths:
        side=Vector(axis)
        row=[]
        for i,x in enumerate(path):
            normal=(path[min(count-1,i+1)]-path[max(0,i-1)]).normalized()
            up=normal.cross(side)
            if up.length<.001:up=normal.orthogonal()
            up.normalize();side=up.cross(normal).normalized()
            row.append((x,side,up))
        frames.append(row)
    for i in range(count):
        t=i/(count-1)
        w=width(t) if callable(width) else width
        for j in range(n):
            phi=tau*j/n
            mesh.point([x+side*(w*cos(phi))+up*(w*sin(phi)) for x,side,up in [fr[i] for fr in frames]])
        if i:mesh.ring(first+(i-1)*n,first+i*n,n,m(t) if callable(m) else m)
def jewel(mesh,centers,sz,m,n=6,h=4,fade=False,cordate=False):
    dx,dy,dz=sz if isinstance(sz,tuple) else (sz,sz,sz)
    def put(off):
        vs=[c+off for c in centers]
        if fade:vs[-1]=centers[-1]+off*.046
        return mesh.point(vs)
    a=put(Vector((0,0,-dz)))
    for i in range(1,h):
        lat=pi*(i/h-.5)
        for j in range(n):
            phi=tau*j/n
            r=cos(lat)
            if cordate:r*=1.0-.34*sin(lat)+.165*cos(phi*5.)-.11*sin(3*lat)
            put(Vector((r*dx*cos(phi),r*dy*sin(phi),dz*sin(lat))))
        if i>1:mesh.ring(a+1+(i-2)*n,a+1+(i-1)*n,n,m)
    b=put(Vector((0,0,dz)))
    for j in range(n):
        k=(j+1)%n
        mesh.face((a,a+1+k,a+1+j),m)
        mesh.face((b,b-n+j,b-n+k),m)
# A folded spindle, a raised cup and a deployed receptor share the same radial coordinates.
N=20
def locus(u,r,form):
    q=N*u
    crest=(.5+.5*cos(q))**4
    blade=.56*cos(q)+.22*cos(2*q)+.22*crest
    hp=.5*sin(7*u+.63)+.28*sin(13*u-2)+.22*sin(31*u-1)
    ht=.37*sin(u*5+.5)+.31*sin(u*12)+.22*sin(u*3-.7)+.1*sin(u*47)
    age=(.83+.21*hp)
    scallop=(.045*crest+.044*hp+.023*cos(q)+.008*sin(u*59)+.007*sin(u*73))*r**5
    s=r+.014+scallop
    a=u+.46*(1-r)+.58*exp(-6*r)+r*.039*sin(u*4+4*r)+.064*sin(u*3+1)
    xx,yy=sin(a),cos(a)
    crumple=.5*sin(3*q+5*r)+.23*sin(13*u+31*r)+.27*sin(33*u-r*12)
    seam=(.084*blade+.024*crumple)*min(1,5*r)*(.78+r*.22)
    if form==1:
        radius=(.055+.352*sin(pi*r)**1.1+.15*(1-r)**3+.054*blade+.037*ht+.013*crumple)*(.20+.8*smooth(0,.17,r))*(1-.87*smooth(.89,1,r))
        return Vector((.056*sin(5*r)*r+xx*radius,-.28+.42*r+.89*yy*radius,-.149+2.58*r+.21*scallop+.134*r*ht))
    if form==2:
        radius=(.18+1.23*sin(2.07*r)+.10*ht+.064*blade+.017*crumple)*(.13+.87*smooth(0,.17,r))
        return Vector((xx*radius*(1.05+.1*s)+.14*r*r,-.28+.39*r+radius*yy*.81,-.149+2.26*r+.48*r*yy-.38*r*xx*xx+.37*scallop+.15*r*ht+seam))
    # The throat lies deep in a canted horn, with shorter membranes near the ventral notch.
    x=(2.97*xx*(.94+.065*yy))*s+.09*(r**1.6)*sin(3*r)+.046*seam
    y=-.29+.18*r+((1.41+.64*yy)*yy)*s+.054*xx*s+.03*seam
    z=-.135+(.804+.55*yy+.42*xx**2)*(1-exp(-4.95*r))-(1.33*xx**2+.01*((1-yy)*.5)**4)*s**2.73+.12*ht*s
    z+=seam+.037*crumple*r**3-.44*crest*r**20*(.24+.18*age)
    notch=smooth(.54,.921,-yy)
    z-=notch*(.49-.238*r)*(1-exp(-9*r))
    x+=(.131*yy+.069*xx)*exp(-3*r)-.035*((1-yy)*.5)**4
    y+=(.113*yy-.103*xx)*exp(-4*r)+.24*notch*r
    if form==3:
        z+=.095*r**1.6*sin(4*u-4*r)+.12*sin(3*r+.01+u)*r*.35+.036*blade*sin(r*7)
        y+=.075*r**1.4*sin(u*5+7*r)
        x+=.033*r*sin(u*6+1)-.02*r
    return Vector((x,y,z))
def normal(u,r,k):
    a=locus(u+.001,r,k)-locus(u-.001,r,k)
    b=locus(u,min(r+.001,1.),k)-locus(u,max(0,r-.001),k)
    return a.cross(b).normalized()
def at(u,r,k,shell=.0):
    v=locus(u,r,k)
    if shell:v+=shell*normal(u,r,k)
    return v
bkeys=['Spindle','Uncurl','Membrane flutter']
wing=Mesh('Tympanum',bend)
J=300;L=56
for i in range(L+1):
    r=i/L
    for j in range(J+1):
        u=tau*j/J
        b=wing.point([locus(u,r,k) for k in range(4)],(j/J,r))
        if j and i:wing.face((b-J-2,b-J-1,b,b-1),mem)
wing.finish(bkeys)
ribs=Mesh('Sclerites',bend)
for i in range(N):
    u=tau*i/N
    paths=[[at(u,.07+.93*t/38,k,-.004) for t in range(39)] for k in range(4)]
    w=rnd(.016,.026)
    pipe(ribs,paths,lambda t:w*(.27+.97*sin(t*pi)**.54+.32*t)*(1-.92*smooth(.83,1,t)),lambda t:red if t<.26 else amber if t>.56 else horn,n=6,axis=(-cos(u),sin(u),0))
    if i%3!=2:
        # Recurring secondary vessels leave the main spines on alternating sides.
        sg=1 if i%2==0 else -1
        t0=rnd(.36,.66);te=rnd(.87,1.)
        paths=[[at(u+sg*.118*(j/14)**1.55,t0+(te-t0)*j/14,k,.002) for j in range(15)] for k in range(4)]
        pipe(ribs,paths,lambda t:.011*(1-.98*t),horn,n=4,axis=(-cos(u),sin(u),0))
# Minute filaments curl back from the far rim. A smaller cuff protects the aperture.
for i in range(N):
    u=(i+.09)*tau/N
    phase=rnd(-1.7,1.7)
    span=rnd(.065,.21)
    paths=[]
    for k in range(4):
        vv=locus(u,1,k)
        up=(vv-locus(u,.962,k)).normalized()
        side=Vector((cos(u),-sin(u),0))
        paths.append([vv+span*(up*(.84*t)+side*(.24*t*t*phase)+Vector((0,0,(-.6 if k==0 or k==3 else .17)*t*t))) for t in (0,.15,.33,.49,.7,.82,1.)])
    pipe(ribs,paths,lambda t:.0085*(1-.93*t),amber,n=4)
for i in range(N):
    u=tau*(i+.49)/N
    paths=[[at(u,.067+.39*(j/18),k,.001) for j in range(19)] for k in range(4)]
    pipe(ribs,paths,lambda t:.0095*(.15+.95*sin(t*pi)),red,n=4,axis=(-cos(u),sin(u),0))
ribs.finish(bkeys)
def pulse(t,phase):
    strength=smooth(2.58+phase,3.30+phase,t)*(1-smooth(4.02+phase*.51,4.46+phase*.51,t))
    return (*bend(t)[:2],1-(.169+.831*strength))
for j in range(7):
    spark=Mesh('Electroreceptors %02d'%j,lambda t:pulse(t,j*.111))
    for i in range(N):
        if R.random()<.32:continue
        u=tau*i/N
        r=.285+j*.098+rnd(-.033,.032)
        centers=[at(u,r,k,.019) for k in (0,1,2,3)]
        # Match the pulse to the lifted membrane and the recess to its relaxed state.
        centers[0],centers[3]=centers[3],centers[0]
        jewel(spark,centers,rnd(.014,.031),lamp,5,3,True)
    spark.finish(['Spindle','Uncurl','Recess'])
root=Mesh('Labyrinth')
jewel(root,[Vector((0,-.25,-.131))],(.217,.184,.068),black,16,7)
for i in range(39):
    phi=i*2.39996
    v=i/39
    rad=.26*(1-v)**.75
    c=Vector((rad*sin(phi),-.22+rad*cos(phi),-.233-.457*v))
    size=rnd(.079,.162)*(1-.5*v)
    jewel(root,[c],(size,size,.15-.05*v),obs if R.random()>.27 else aub,9,6)
for i in range(5):
    a=tau*i/5
    begin=Vector((.21*sin(a),-.21+.18*cos(a),-.35))
    jewel(root,[begin],(.083,.07,.154),aub,9,6,cordate=True)
root.finish()
def strand(i,t,k):
    phi=2.39996*i
    span,drop,curl,frequency=stems[i]
    x=(.237*(1-t)+span*t**1.62)*sin(phi)+(.049+.05*t)*sin(phi+frequency*t)
    y=-.22+(.175+span*.35*t)*cos(phi)+.024*cos(2*phi+6*t)
    z=-.32-drop*t+.032*sin(frequency*t)
    # A wave of angular displacement increasing towards each suspended tip.
    x+=.14*t*t*curl
    drift=(1 if k==1 else 0)-.5
    lag=(1 if k==2 else 0)-.5
    x+=t**1.3*(.34*drift*sin(t*3.2+phi*.37)+.32*lag*cos(t*3.2+phi*.37))
    y+=t**1.6*(.25*drift*cos(t*3.1+phi*.29)-.19*lag*sin(t*3.1+phi*.29))
    return Vector((x,y,z))
stems=[]
sacs=Mesh('Sensoria',swing)
for i in range(28):
    has=i in (2,4,6,9,18,19)
    length=rnd(.95,1.65) if has else rnd(1.58,2.32) if i%3 else rnd(.64,1.59)
    span=rnd(.5,1.34) if has else rnd(.23,1.16)
    stems.append((span,length,rnd(-1.0,1.0),rnd(5.3,11.5)))
    paths=[[strand(i,t/26,k) for t in range(27)] for k in range(3)]
    wide=rnd(.01,.023) if has or i%2 else rnd(.006,.012)
    pipe(sacs,paths,lambda t:wide*(.17+1.71*exp(-4*t)+.59*(1-t)),cord if i%2 else rope,n=5,axis=(1,0,0))
    if has:
        rad=rnd(.065,.088)
        jewel(sacs,[strand(i,.84,k) for k in range(3)],(rad,rad,rad*2.26),pod,10,8,cordate=True)
        for j in range(4):
            b=tau*j/4
            threads=[[strand(i,.66+.32*t/15,k)+Vector((cos(b)*rad,sin(b)*rad,0))*sin(pi*t/15) for t in range(16)] for k in range(3)]
            pipe(sacs,threads,lambda t:.0058*(.27+sin(t*pi)),amber,n=3,axis=(1,0,0))
    if i%3==1 and not has:
        count=int(length/.11)
        for j in range(count):
            t=.13+.8*j/count+rnd(-.013,.013)
            jewel(sacs,[strand(i,t,k) for k in range(3)],rnd(.012,.021)*(1-t*.39),dim if j%3 else lamp,5,3)
sacs.finish(['Sway','Undertow'])
sc.frame_set(1)
glb=p/'models'/'Listener.glb'
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_animation_mode='SCENE',
    export_anim_single_armature=False,export_anim_scene_split_object=False,export_force_sampling=True,
    export_morph=True,export_morph_normal=True,export_try_sparse_sk=False,export_try_omit_sparse_sk=False,
    export_anim_slide_to_zero=True,export_frame_range=True,export_frame_step=3,export_yup=True)
print(glb.stat().st_size,'bytes')
if 'check' in sys.argv:
    def look(obj,target):
        obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
    def light(pos,power,color,size):
        data=bpy.data.lights.new('key','AREA');data.energy=power;data.color=color;data.shape='DISK';data.size=size
        obj=bpy.data.objects.new('key',data);sc.collection.objects.link(obj);obj.location=pos;look(obj,(0,0,0))
    light((-3,-4,5),420,(1,.83,.68),3.1)
    light((2,3,4),975,(.55,.72,1),2.8)
    light((3,-3,0),220,(.7,.74,1),2)
    light((-3,1,-2),190,(1,.5,.35),2)
    world=bpy.data.worlds.new('VOID');world.color=(.004,.003,.004);sc.world=world
    sc.render.engine='CYCLES';sc.cycles.samples=8;sc.cycles.use_denoising=False
    sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'
    data=bpy.data.cameras.new('Hero');cam=bpy.data.objects.new('Hero',data);sc.collection.objects.link(cam);sc.camera=cam
    for frame,vec,lens,w,h in [(87,(-6,-8,3.4),52,1040,720),(1,(0,-10,1.5),51,540,520),(36,(-3,-10,3.4),53,540,520),(104,(0,-11,4.1),55,870,620)]:
        sc.frame_set(frame)
        data.lens=lens;cam.location=vec;look(cam,(0,0,-.25 if frame>40 else -.06))
        sc.render.resolution_x=w;sc.render.resolution_y=h
        sc.render.filepath=str(proof/f'ear-{frame}.png')
        bpy.ops.render.render(write_still=True)
