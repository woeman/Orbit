"""ORBIT TH-2. Run blender -b -t 2 --python src/tanker.py [-- --proof].
Cryogenic tug with quilted blankets and a two-stage refuelling boom. All assets are procedural."""
import bpy, numpy as np, random, sys
from pathlib import Path
from mathutils import Vector as V, Matrix
from math import sin,cos,pi,tau
root=Path(__file__).absolute().parent.parent
(root/'models').mkdir(exist_ok=True)
(root/'proof').mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene; scene.name='TH-2   /   Cryogenic transfer'
scene.render.fps=24; scene.frame_start=1;scene.frame_end=145
scene.view_settings.view_transform='Standard'
scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=92
rnd=random.Random(8)
rng=np.random.default_rng(2)
def tex(label,arr):
    h,w=arr.shape[:2]; im=bpy.data.images.new(label,width=w,height=h,alpha=False)
    data=np.ones((h,w,4),dtype=np.float32); data[:,:,:3]=np.clip(arr/255,0.,1.)
    im.pixels.foreach_set(data.ravel()); im.update()
    fn=str(root/'proof'/('tank'+label+'.jpg'))
    im.filepath_raw=fn;im.file_format='JPEG';im.save(quality=93)
    actual=bpy.data.images.load(fn);actual.pack();return actual
def space(w,h):
    y,x=np.mgrid[:h,:w]; return x/w,y/h
def grit(w,h):
    x,y=space(w,h)
    return (rng.normal(0,4.0,(h,w))+2*np.sin(9*y+15*x)*np.sin(28*x-y*2)+2*np.sin(60*y+90*x)*np.sin(92*x-y*80)-rng.exponential(4,(h,w)))[:,:,None]
def material(name,col,metal=.24,rough=.44,texture=None,emit=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.use_backface_culling=True
    b=m.node_tree.nodes.get('Principled BSDF');h=bytes.fromhex(col)
    c=tuple((x/255)**2.2 for x in h)+(1.0,)
    b.inputs['Base Color'].default_value=c
    b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit:
        b.inputs['Emission Color'].default_value=c;b.inputs['Emission Strength'].default_value=emit
    if texture:
        t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=texture
        m.node_tree.links.new(t.outputs['Color'],b.inputs['Base Color'])
    return m
cream=material('Ivory enamel','e6d5be',.26)
white=material('Silica','f8e9d0',.17)
dust=material('Sand','b6a693',.42)
alloy=material('Anodised titanium','817468',.65,.31)
iron=material('Gimbal iron','493f3a',.58,.39)
black=material('Carbon','1e1a1a',.3)
gold=material('Wrinkled MLI','ed9b36',.74,.29)
brass=material('Drive gear','df9643',.67,.29)
silver=material('Machined aluminium','d9d0c5',.72,.22)
orange=material('Safety stripe','d34611',.15)
red=material('Ruby','8c2416',.3,.15)
flare=material('Acquisition pulse','ff3810',0,.24,emit=4)
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
def basis(d):
    n=V(d).normalized();s=X if abs(n.x)<.8 else Y;u=(s-s.dot(n)*n).normalized()
    return Matrix([u,n.cross(u),n]).transposed()
def polar(a):return cos(a)*X+sin(a)*Y
def side(a):return Matrix([polar(a),polar(a+pi/2),Z]).transposed()
class Parts:
    def __init__(s):s.verts=[];s.faces=[];s.mat=[];s.uv=[];s.smooth=[]
    def add(s,pts):
        a=len(s.verts);s.verts.extend(pts);return list(range(a,len(s.verts)))
    def face(s,f,m,uv=None,smooth=False):
        s.faces.append(f);s.mat.append(m);s.uv.append(uv);s.smooth.append(smooth)
    def sweep(s,rings,m,caps=True,smooth=False,proj=None):
        loops=[s.add(r) for r in rings]
        if caps:s.face(loops[0][::-1],m)
        for i in range(1,len(rings)):
            low,high=loops[i-1:i+1]
            for k in range(len(low)):
                f=[low[k-1],low[k],high[k],high[k-1]]
                s.face(f,m,[proj(s.verts[j]) for j in f] if proj else None,smooth)
        if caps:s.face(loops[-1],m)
    def box(s,o,size,m,r=0,rot=None):
        o=V(o);x,y,z=V(size)/2
        if rot is None:rot=Matrix.Identity(3)
        def ring(x,y,h,b):
            pts=[(-x,-y),(x,-y),(x,y),(-x,y)] if not b else [(-x+b,-y),(x-b,-y),(x,-y+b),(x,y-b),(x-b,y),(-x+b,y),(-x,y-b),(-x,-y+b)]
            return [o+rot@V((u,v,h)) for u,v in pts]
        r=min(r,x*.7,y*.7,z*.7)
        if r:s.sweep([ring(x-r*.65,y-r*.65,-z,.35*r),ring(x,y,-z+r,r),ring(x,y,z-r,r),ring(x-r*.65,y-r*.65,z,.35*r)],m)
        else:s.sweep([ring(x,y,-z,0),ring(x,y,z,0)],m)
    def rod(s,a,b,r,m,n=10,end=None):
        a,b=V(a),V(b);p=basis(b-a)
        r1=end if end is not None else r
        off=[p@polar(j*tau/n) for j in range(n)]
        s.sweep([[a+r*v for v in off],[b+r1*v for v in off]],m,smooth=n>8)
    def disc(s,o,r,h,m,n=20,axis=Z):
        s.rod(V(o)-axis*h*.5,V(o)+axis*h*.5,r,m,n)
    def tube(s,pts,r,m,n=8):
        vs=list(map(V,pts)); up=Z
        rings=[]
        for i,p in enumerate(vs):
            d=(vs[min(i+1,len(vs)-1)]-vs[max(i-1,0)]).normalized()
            if abs(up.dot(d))>.96: up=X if abs(d.x)<.7 else Y
            up=(up-d*up.dot(d)).normalized()
            rings.append([p+r*(cos(a*tau/n)*up+sin(a*tau/n)*d.cross(up)) for a in range(n)])
        s.sweep(rings,m,True,True)
    def torus(s,o,R,r,m,n=60,k=6):
        o=V(o);s.sweep([[o+polar(tau*i/n)*(R+r*cos(tau*j/k))-Z*r*sin(tau*j/k) for j in range(k)] for i in range(n+1)],m,False,True)
    def quad(s,o,u,v,m):
        s.face(s.add([V(o)-u-v,V(o)+u-v,V(o)+u+v,V(o)-u+v]),m,[(0,0),(1,0),(1,1),(0,1)])
    def build(s,name,parent=None,o=(0,0,0)):
        mesh=bpy.data.meshes.new(name);mesh.from_pydata(s.verts,[],s.faces);mesh.update()
        obj=bpy.data.objects.new(name,mesh);scene.collection.objects.link(obj);obj.parent=parent;obj.location=o
        lookup={}
        for m in s.mat:
            if m not in lookup: lookup[m]=len(lookup);mesh.materials.append(m)
        uv=mesh.uv_layers.new(name='UVMap') if any(s.uv) else None
        for i,f in enumerate(mesh.polygons):
            f.material_index=lookup[s.mat[i]];f.use_smooth=s.smooth[i]
            if s.uv[i]:
                for j,coords in zip(f.loop_indices,s.uv[i]):uv.data[j].uv=coords
        return obj

# Cloth repeats and ID marks share the same UV coordinates on both tanks.
def stencil(a,x,y,xc,yc,w,h):
    gx=(x-xc)/w+.5
    gy=(yc-y)/h+.5
    u=(gx*24).astype('float32')
    v=(gy*8).astype('float32')
    def rect(x1,y1,x2,y2):return (u>=x1)&(u<x2)&(v>=y1)&(v<y2)
    ink=(rect(0,0,6.05,1.52)|rect(2.14,0,3.94,8)|
         rect(7.24,0,9.04,8)|rect(11.61,0,13.41,8)|rect(8.8,3.24,11.9,4.72)|rect(14.81,3.6,17.63,4.79))
    # Octagonal stencil two with a sloping descender.
    x2=u-18.88
    ink|=(rect(18.88,0,24,2.35)&(x2+v>.96)&(x2-v<4.28)&((v<1.48)|(x2<1.62)|(x2>=3.55)))
    ink|=rect(22.43,1.05,24,3.51)|rect(18.88,6.51,24,8)
    ink|=rect(18.88,2.25,24,7.02)&((x2+v*1.1)>6.01)&((x2+v*1.1)<8.73)
    a[ink]=[53,45,43]
def waves(w,h,x,y,s):
    def smooth(size):
        t=rng.normal(size=((h//size)+2,(w//size)+2))
        i=x*w/size;j=y*h/size
        j0=j.astype(int);i0=i.astype(int);i-=i0;j-=j0
        return ((1-j)*(t[j0,i0]*(1-i)+t[j0,i0+1]*i)+j*(t[j0+1,i0]*(1-i)+t[j0+1,i0+1]*i))
    warp=.002*smooth(44)+.0008*smooth(7)
    u=x+warp*.27;v=y+warp*.55
    # Tension creases and stitched seams with grime in the troughs.
    d=(smooth(32)*5.9+smooth(7)*3.8+smooth(2)*2.3+smooth(81)*5.1+
       rng.normal(0,4,(h,w))-rng.exponential(3,(h,w)))
    for q,period in ((u,s),(v,16)):
        edge=((q*period+.5)%1)-.5
        d+=-22*np.exp(-np.abs(edge)*10)+31*np.exp(-((edge-.029)*58)**2)-52*np.exp(-(edge*64)**2)
        d+=-9*np.exp(-((edge+.017)*83)**2)
        d+=np.exp(-np.abs(edge)*6)*(smooth(11)*5+smooth(3)*3)
    return d
def quilt():
    w,h=1536,1280;x,y=space(w,h)
    a=np.ones((h,w,3))*[221,204,183]
    mask=np.abs(x-.5)>5/12
    a[mask]=[205,74,20]
    p=np.abs(x-.5);d=waves(w,h,x,y,24)
    for v in [0,5/12,.5]:
        d-=34*np.exp(-np.abs(p-v)*108)
    d-=15*np.exp(-np.abs(y-.5-.112)*125)
    d-=15*np.exp(-np.abs(y-.5+.112)*125)
    for j in [0,1]:
        for k in range(1,23):
            y0=rnd.uniform(.018,.982)
            xx=.03+j*.94; yy=y0
            d-=np.exp(-((y-yy)*280)**2-((x-xx)*16)**2)*rnd.uniform(9,36)
    # Double petrol-blue flash on the side and the top.
    for y0 in [.533,.734]:
        l=x-(y-y0)*.32-.825
        a[(np.abs(y-y0)<.039)&(np.abs(np.abs(l)-.019)<.014)]=[18,86,104]
    stencil(a,x,y,.649,.532,.168,.069)
    # Clasp patches on the lower edge of the blanket.
    for x0 in [.183,.442,.724,.83]:
        for r,col in [(.009,[126,109,91]),(.007,[208,190,167]),(.003,[100,86,76])]:
            a[(np.abs(x-x0)<r)&(np.abs(y-.436)<r)]=col
        d-=36*np.exp(-np.hypot(x-x0,y-.436)*73)
    # Fine longitudinal tension marks pulled into the foil at each weld.
    for x0 in [1/12,.5,11/12]:
        for j in range(110):
            y0=rnd.uniform(.03,.97)
            ww=rnd.uniform(.0008,.0023);ll=rnd.uniform(.01,.065)
            ix=int(w*x0);iy=int(h*y0)
            sl=np.s_[iy-34:iy+35,ix-98:ix+99]
            dx=x[sl]-x0;dy=y[sl]-y0
            q=(dy+dx*rnd.uniform(-.21,.22)-.0008*np.sin(dx*180))/ww
            d[sl]+=np.exp(-(dx/ll)**2)*(np.exp(-q*q)-np.exp(-(q+.95)**2))*rnd.uniform(12,44)
    for j in range(2000):
        iy=rnd.randrange(h);ix=rnd.randrange(w)
        d[iy:iy+rnd.randint(1,3),ix:ix+rnd.randint(1,4)]-=rnd.uniform(5,61)
    for q in [x*24,y*16]:
        ids=np.clip(q.astype(int),0,23)
        d+=rng.normal(0,2.4,(24,))[ids]
    return tex('Quadquilt',a+d[:,:,None])
def dome():
    w,h=768,352;x,y=space(w,h)
    a=np.ones((h,w,3))*[223,206,185]
    d=waves(w,h,x,y*.185,16)
    d-=14*(.5+.5*np.cos(x*16*tau))
    q=np.abs(((x+.5/16)*16)%1-.5)
    d+=17*np.exp(-((q-.024)*41)**2)-58*np.exp(-q*51)
    d-=31*np.exp(-np.minimum(y,1-y)*56)
    d+=np.cos(y*11+x*28)*4
    return tex('Gores',a+d[:,:,None])
def badge():
    w,h=384,260;x,y=space(w,h)
    a=np.ones((h,w,3))*[232,219,198]
    stencil(a,x,y,.52,.53,.79,.39)
    a+=grit(w,h)
    a-=np.exp(-np.minimum.reduce([x,1-x,y,1-y])*22)[:,:,None]*[72,76,81]
    for i in range(60):
        iy,ix=rnd.randrange(h),rnd.randrange(w)
        a[iy:iy+2,ix:ix+3]*=.635
    return tex('Badge',a)
blanket=material('Insulation • stamped quilted beta cloth','ffffff',.057,.79,quilt())
parachute=material('Insulation • cap gores','ffffff',.063,.71,dome())
register=material('TH-2 | plaque','ffffff',.21,.49,badge())
carbon=material('Carbon ceramic','292328',.43,.57)
ebony=material('Inner baffle','120f12',.1,.93)
fuel=material('Deuterium service hose','2b2421',.05,.66)
char=material('Flamed titanium','62535c',.7,.32)
rim=material('Bell lip','776461',.68,.4)
alum=material('Silver edge tape','b9ab96',.56,.37)
paint=material('Stripped topcoat','99866f',.46,.58)
bolt=material('Steel pin','c9c1aa',.53,.34)
frost=material('Condensate','f3f3ec',.02,.93)
yellow=material('Coupling ID','ffad19',.18,.51)
bronze=material('Brazed copper','b0763d',.66,.36)
jasper=material('Running lights','ff3011',0,.39,emit=6.5)
hot=material('Hot mark','ffeebc',.06,.19,emit=1.85)

# Silver rings around cylinders lie in XZ planes.
def theta(a): return X*cos(a)+Z*sin(a)
def flange(p,o,r,w,m,n=48,axis=Y):p.disc(o,r,w,m,n,axis)
def sleeve(p,o,d,a,b,r,m,n=24,r1=None):
    p.rod(o+a*d,o+b*d,r,m,n,r1)
def strut(p,a,b,w,m,h=None):
    a,b=V(a),V(b)
    p.box((a+b)*.5,(w,h or w,(a-b).length),m,rot=basis(b-a))
def ring(p,o,d,R,r,m,n=32,k=5):
    rot=basis(d)
    p.sweep([[o+rot@(polar(tau*i/n)*(R+r*cos(tau*j/k))-Z*r*sin(tau*j/k)) for j in range(k)] for i in range(n+1)],m,False,True)
def braid(p,pts,r,m,n=7):
    path=list(map(V,pts))
    smooth=[path[0]]
    for a,b,c in zip(path,path[1:],path[2:]):
        s=b.lerp(a,.29);e=b.lerp(c,.29)
        smooth.extend([s, .25*(s+e)+.5*b,e])
    smooth.append(path[-1])
    p.tube(smooth,r,m,n)
p=Parts()
# Pressure vessels. Cylindrical blanket spans 24 by 16 padded cells.
R=.522
centreY=-.132
baseZ=-.134
axial=1.78
for s in [-1,1]:
    o=V((s*.884,centreY,baseZ))
    nv=72;na=48
    table=[]
    for j in range(nv+1):
        y0=o+Y*axial*(2*j/nv-1)
        def dr(k):
            return R+(.0075 if j%3 else 0)+(.0041 if k%3 else 0)+rnd.uniform(-.0019,.0019)
        table.append(p.add([y0+dr(k)*theta(pi+k*tau/na) for k in range(na)]))
    for j in range(nv):
        for k in range(na):
            kw=(k+1)%na
            f=[table[j][k],table[j+1][k],table[j+1][kw],table[j][kw]]
            uv=[(.5+s*(a/nv-.5),.5+s*(b/na-.5)-(.5 if s<0 else 0)) for a,b in [(j,k),(j+1,k),(j+1,k+1),(j,k+1)]]
            p.face(f,blanket,uv,True)
    for sign in [-1,1]:
        q=o+sign*Y*axial;d=sign*Y
        rows=[]
        for j in range(12):
            a=1.342*j/11
            rows.append(p.add([q+R*sin(a)*d+theta(k*tau/48)*cos(a)*(R+.006*sin((k%3)*pi/3)+rnd.uniform(-.0011,.0011)) for k in range(48)]))
        for j in range(11):
            for k in range(48):
                nxt=(k+1)%48
                f=[rows[j][k],rows[j+1][k],rows[j+1][nxt],rows[j][nxt]]
                uv=[(k/48,j/11),(k/48,(j+1)/11),((k+1)/48,(j+1)/11),((k+1)/48,j/11)]
                p.face(f[::sign],parachute,uv[::sign],True)
        sleeve(p,q,d,.505,.511,.125,paint,24,.126)
        sleeve(p,q,d,.511,.527,.122,cream,24,.077)
        sleeve(p,q,d,.527,.531,.077,cream,24,.046)
    for f in [-1,-5/6,0,5/6,1]:
        q=o+Y*axial*f
        w=.042 if not f else .026
        flange(p,q,.536,w,paint)
        flange(p,q,.538,w*.66,alum)
        if abs(f)<1:
            for k in range(24 if f==0 else 16):
                a=tau*k/(24 if f==0 else 16);n=theta(a)
                p.disc(q+.541*n,.012 if f==0 else .009,.012,bolt,6,n)
                if k%4==0:
                    p.box(q+.54*n,(.009,w+.007,.065),alloy,0,Matrix.Rotation(-a,3,'Y'))
    for a in [.698,-.698,pi-.698,pi+.698]:
        n=theta(a);rot=Matrix.Rotation(-a,3,'Y')
        p.box(o+n*.531,(.012,axial*5/3,.029),alum,rot=rot)
        p.box(o+n*.537,(.003,axial*5/3,.006),paint,rot=rot)
        for j in range(-10,11,2):
            q=o+Y*axial*j/12+n*.54
            p.box(q,(.008,.032,.036),dust,rot=rot)
            p.disc(q+n*.005,.009,.006,iron,6,n)
# Eight-bay space frame joining the load rings to the engine bulkhead.
frameX=.289
frameZ=.203
for s in [-1,1]:
    for u in [-1,1]:
        x,z=s*frameX,u*frameZ
        p.box((x,-.098,z),(.052,4.78,.056),alum)
        p.box((x,-.109,z+.027*u),(.065,4.762,.011),dust)
        p.box((x,-.098,z-.028*u),(.047,4.762,.011),alloy)
        for y in [-2.38,-1.78,-1.19,-.58,0,.58,1.14,1.745,2.15]:
            q=V((x,y,z))
            p.box(q,(.083,.115,.101),paint)
            p.disc(q+.051*u*Z,.019,.011,iron,6,Z)
            p.disc(q+.061*u*Z,.012,.017,silver,6,Z)
            if u>0:
                p.box((x,y,0),(.046,.045,frameZ*2),alloy)
            if s<0:p.box((0,y,z),(.56,.058,.044),alloy)
        for j in range(8):
            y=-2.38+.57*j
            u0=frameZ*(-1)**j
            if u==1:strut(p,(x,y,u0),(x,y+.57,-u0),.033,paint)
            q=V((x,y,z));b=V((-x,y+.57,z))
            if u==1 and s==(-1)**j:strut(p,q,b,.032,paint)
            elif u==-1 and s!=(-1)**j:strut(p,q,b,.029,iron)
    for y in [-1.62,-.132,1.35]:
        p.box((s*.34,y,-.11),(.168,.143,.255),iron,.01)
        p.box((s*.346,y,-.1),(.177,.106,.207),dust,.008)
        p.disc((s*.337,y,.02),.048,.049,brass,10,Z)
    a=frameX*s
    for j in range(3):
        x=s*(.078+.062*j)
        p.rod((x,-2.571,-.063),(x,2.122,-.063),.028,[bronze,fuel,silver][j])
        for y in [-2.12,-.893,-.283,.764,1.37]:
            p.disc((x,y,-.063),.036,.046,alloy,8,Y)
    braid(p,[(a,-2.47,.21),(a,-2.21,.28),(a,-.65,.26),(a,.58,.26),(a,.74,.32),(a,.781,.4)],.022,iron)
    braid(p,[(a,-2.45,.18),(a,-1.36,.15),(a,-1.22,.12),(a,.99,.12),(a,1.25,.19),(a,2.18,.19)],.023,bronze)
    # Twin service manifolds. Black flexible braided lines arch over silver pressure valves.
    q=V((s*.291,.824,.27))
    flange(p,q,.121,.095,iron,12,Z)
    flange(p,q+.058*Z,.103,.055,brass,12,Z)
    flange(p,q+.121*Z,.079,.16,bronze,12,Z)
    flange(p,q+.186*Z,.093,.053,brass,8,Z)
    flange(p,q+.213*Z,.064,.023,iron,12,Z)
    flange(p,q+.228*Z,.052,.021,dust,12,Z)
    c=V((s*.591,1.085,.256))
    n=V((-s*.695,0,.719)).normalized()
    for k,r,m in [(0,.136,alloy),(.056,.112,alum),(.1,.104,iron),(.13,.099,brass),(.15,.093,alloy)]:
        p.disc(c+n*k,r,.057,m,12,n)
    pts=[c+n*.141,c+n*.22,(s*.396,1.063,.493),(s*.305,1.016,.491),(s*.29,.925,.432),(s*.29,.86,.416)]
    braid(p,pts,.052,fuel,11)
    for k in [.14,.179,.195]:
        p.disc(c+n*k,.071,.015,bronze if k==.179 else alloy,12,n)
    for y,r,l,m in [(.747,.07,.049,alloy),(.697,.062,.077,brass),(.664,.055,.013,iron)]:
        p.disc((s*.291,y,.413),r,l,m,12,Y)
    braid(p,[(s*.291,.706,.413),(s*.288,.56,.415),(s*.245,.421,.322),(s*.234,.246,.298),(s*.231,-.084,.298),(s*.216,-.257,.222)],.042,carbon,11)
    braid(p,[(s*.252,.83,.396),(s*.179,.825,.397),(s*.17,.723,.362),(s*.16,.632,.212),(s*.165,.479,.105)],.027,bronze,9)
    for y in [-1.784,-1.021,.432,1.336]:
        p.disc((a,y,.261),.039,.052,alloy,12,Y)
        p.disc((a,y-.034,.262),.033,.01,bronze,10,Y)
    # Fine frost runs along the upper hose connections.
    for j in range(72):
        q0=rnd.choice([V((a,-1.784,.297)),V((a,.824,.509)),c+n*.121+.091*Z,V((a,.735,.47))])
        q0+=V((rnd.uniform(-.038,.038),rnd.uniform(-.054,.054),rnd.uniform(-.016,.006)))
        r=rnd.uniform(.004,.013)
        p.box(q0,(r,r*1.25,r*.91),frost,0,Matrix.Rotation(rnd.uniform(-.5,.5),3,'Y'))
# Twin nozzles with dark carbon throats, heat-oxidised skirts and thrust spiders.
p.box((0,2.194,-.04),(1.527,.288,.784),alloy,.115)
p.box((0,2.061,-.04),(1.446,.062,.724),iron,.027)
p.box((0,2.321,-.04),(1.47,.065,.708),char,.027)
for i in [-1,1]:
    for j in [-1,1]:
        q=V((.467*i,2.19,.346*j-.04))
        p.box(q,(.34,.284,.054),rim,.014)
        p.box(q+Z*.032*j,(.26,.251,.039),paint,.01)
        for v in [-1,1]:
            p.disc(q+X*.094*v+.063*j*Z,.024,.03,iron,6,Z)
    strut(p,(i*.325,2.139,.385),(i*.742,2.139,.168),.075,paint)
    p.box((i*.714,2.18,0),(.088,.291,.366),iron,.013)
    p.box((i*.124,2.201,.352),(.196,.269,.044),char,.018)
    for k in [-1,1]:
        strut(p,(i*.288,1.727,k*.215),(i*.601,2.088,k*.274),.048,alloy)
        p.disc((i*.66,2.343,k*.217),.031,.024,brass,6,Y)
    o=V((i*.377,2.296,-.036))
    for y,r,l,m in [(.039,.296,.11,iron),(.093,.275,.04,bronze),(.141,.238,.123,carbon),(.17,.209,.076,brass),(.199,.222,.024,alloy)]:
        p.disc(o+y*Y,r,l,m,20,Y)
    for k in range(12):
        delta=theta(k*tau/12)
        q=o+.234*delta
        p.rod(q+Y*.093,q+Y*.19,.014,bronze if k%3 else gold,7)
        p.disc(q+Y*.103,.017,.023,alum,6,Y)
    # Each side of the flared bell is an open annulus, so its hollow remains visible.
    def wall(profile,m):
        p.sweep([[o+Y*y+r*theta(-tau*j/40) for j in range(40)] for y,r in profile],m,False,True)
    wall([(.182,.194),(.236,.206),(.349,.249),(.412,.271)],char)
    wall([(.412,.271),(.544,.311),(.64,.336),(.704,.347)],rim)
    for y,r,m in [(.252,.216,bronze),(.319,.242,iron),(.413,.274,alloy),(.611,.332,iron),(.691,.35,char)]:
        wall([(y-.007,r),(y+.007,r+.004)],m)
    wall([(.704,.347),(.71,.346),(.71,.336),(.704,.332)],bronze)
    wall([(.704,.332),(.539,.289),(.408,.252),(.329,.226),(.249,.185)],carbon)
    wall([(.249,.185),(.215,.176)],ebony)
    p.disc(o+Y*.24,.182,.011,ebony,24,Y)
    for k in range(6):
        y=.439+k*.045;r=.265+.27*(y-.439)
        wall([(y+.003,r),(y-.002,r-.001)],iron)
# Forward thermal navigation block.
p.box((0,-2.476,.004),(.352,.255,.286),iron,.038)
for i in [1,-1]:
    for j in [1,-1]:
        strut(p,(i*.31,-2.35,.197*j),(i*.145,-2.593,.118*j),.052,alum)
        p.disc((i*.169,-2.584,.166*j),.027,.028,alloy,6,Z)
p.box((0,-2.772,.018),(.371,.473,.381),dust,.032)
p.box((0,-2.78,.018),(.396,.466,.355),cream,.014)
p.box((0,-3.002,.018),(.337,.044,.311),iron,.009)
for j in [-1,1]:
    p.box((0,-3.026,.018+j*.065),(.299,.01,.105),ebony)
    p.box((0,-3.033,.018+j*.12),(.311,.022,.015),dust)
    if j==1:p.box((0,-3.033,.018),(.311,.022,.016),cream)
    p.quad((.2*j,-2.789,.012),.189*j*Y,.139*Z,register)
    for y in [-2.619,-2.924]:
        for z in [-.111,.141]:
            p.disc((j*.201,y,z),.013,.016,alloy,6,X)
    p.box((j*.092,-2.932,.194*j+.019),(.088,.089,.023),iron,.007)
    p.disc((j*.092,-2.932,.208*j+.019),.035,.018,red,12,Z)
    for v in [-1,1]:
        p.disc((j*.16,-3.022,v*.131+.018),.009,.009,bolt,6,Y)
        p.box((j*.151,-2.743,v*.179+.019),(.012,.352,.031),alloy)
    q=V((j*.162,-2.634,.197))
    p.box(q,(.049,.095,.021),paint)
    p.disc(q+Z*.014,.013,.017,iron,6,Z)
    for k in range(3):
        p.box((j*.047,-2.586-k*.026,.21),(.06,.012,.007),iron)
    # Longitudinal coolant lines and wrapping bands, fixed to truss crossmembers.
    for h in [0,.043]:
        x=j*(.348+h)
        braid(p,[(j*.109,-2.565,.109),(x,-2.302,.107),(x,-2.133,.082),
                 (x,-1.813,.087),(x,-1.625,.172),(x,-.324,.173),
                 (x,.461,.117),(j*.337,.586,.152)],.015,bronze if h else black,6)
        for y in [-1.59,-1.206,-.814,-.456]:
            p.disc((x,y,.172),.022,.019,silver,7,Y)
    for u in [-1,1]:
        strut(p,(j*.31,1.68,.22*u),(j*.393,2.095,.318*u),.036,paint)
        q=V((j*.293,-.583,u*.234))
        p.box(q,(.105,.117,.027),dust)
        p.disc(q+Z*.023*u,.022,.017,char,6,Z)
        for k in [1,2]:
            p.disc((j*.291,1.728-.033*k,u*.244),.013,.009,bronze,6,Z)
    for k in range(5):
        q=V((j*.36,2.129+.034*k,.359))
        p.box(q,(.132,.019,.041),alloy)
        p.box((j*.146,2.15+.034*k,.356),(.131,.018,.031),iron)
body=p.build('TH-2   •   Heavy cryogenic support')
for i in [-1,1]:
    p=Parts()
    p.disc((0,0,.014*i),.034,.032,jasper,12,Z)
    p.disc((0,0,.032*i),.021,.013,hot,12,Z)
    nav=p.build('TH-2   •   Navigation beacon',body,(i*.092,-2.932,i*.209+.019))
    for f in range(1,146):
        u=((f+4*i)-1)%24
        factor=1 if u<5 else .39
        nav.scale=(factor,)*3;nav.keyframe_insert(data_path='scale',frame=f)
# Socket trunnion. Local axis is forward, negative Y in Blender.
p=Parts()
pivot=V((0,.04,.646))
F=-Y
for h,w,l,z,m in [(.274,.735,.703,.054,paint),(.304,.669,.689,.045,iron),(.331,.616,.562,.049,alloy),(.358,.527,.611,.031,alum)]:
    p.box((0,.04,h),(w,l,z),m,.013)
for s in [-1,1]:
    for k in [-1,1]:
        q=V((s*.273,.04+k*.251,.346))
        p.box(q,(.107,.113,.026),alloy)
        p.disc(q+.023*Z,.037,.026,silver,6,Z)
        p.disc(q+.041*Z,.024,.02,iron,6,Z)
        u=pivot+X*s*.144
        strut(p,u,u-.252*Z+Y*(k*.22),.072,paint,.085)
        strut(p,u+X*s*.029,u-.252*Z+Y*(k*.221)+X*s*.029,.02,alum,.049)
    for x,h,r,m in [(.15,.071,.104,alloy),(.188,.044,.084,iron),(.209,.017,.079,brass),(.222,.026,.049,alum),(.239,.013,.031,iron)]:
        p.disc(pivot+s*x*X,r,h,m,20,X)
    for j in range(6):
        n=V((0,cos(j*tau/6),sin(j*tau/6)))
        p.disc(pivot+s*.219*X+n*.062,.009,.014,silver,6,X)
    braid(p,[(s*.264,.585,.25),(s*.252,.277,.324),(s*.205,.198,.43),(s*.201,.153,.55),(s*.211,.094,.619)],.019,carbon,10)
base=p.build('Manual lockouts',body)

p=Parts()
p.disc((0,0,0),.126,.249,iron,26,X)
p.box((0,-.089,0),(.221,.181,.185),paint,.029)
sleeve(p,V(),F,.114,.218,.103,alloy,20)
sleeve(p,V(),F,.197,.264,.116,char,24)
sleeve(p,V(),F,.255,.95,.095,bronze,24,.083)
for y,r,l,m in [(.172,.109,.041,brass),(.247,.121,.019,silver),(.289,.1,.024,iron),(.512,.097,.029,dust),(.728,.092,.027,alloy),(.91,.096,.087,dust),(.951,.099,.047,alum),(.977,.089,.029,iron)]:
    p.disc(y*F,r,l,m,24,F)
for s in [-1,1]:
    p.rod(.229*F+Z*.079+X*.074*s,.815*F+Z*.073+X*.062*s,.012,iron,7)
    for y in [.229,.792]:
        p.box(y*F+Z*.073+X*.066*s,(.036,.043,.041),bronze)
p.rod(.241*F+Z*.115,.771*F+Z*.108,.015,brass,8)
p.box((0,-.825,.089),(.062,.177,.057),alum,.012)
hinge=p.build('Boom   •   Elevation bearing',body,pivot)
# Each translating section reveals only the length beyond its gland.
p=Parts()
sleeve(p,V(),F,.115,1.025,.069,alum,22)
for y,r,l,m in [(.958,.073,.044,rim),(.994,.077,.031,bronze),(1.029,.082,.038,alloy),(1.054,.079,.022,iron)]:
    p.disc(y*F,r,l,m,18,F)
second=p.build('Boom   •   Stage 1',hinge)
p=Parts()
sleeve(p,V(),F,.19,1.19,.053,silver,22)
for y,r,l,m in [(1.096,.064,.045,iron),(1.131,.073,.041,alum),(1.16,.07,.019,bronze)]:
    p.disc(y*F,r,l,m,18,F)
third=p.build('Boom   •   Stage 2',second)
p=Parts()
sleeve(p,V(),F,.266,1.23,.046,silver,20)
for y,r,l,m in [(1.192,.054,.082,iron),(1.245,.067,.059,bronze)]:
    p.disc(y*F,r,l,m,18,F)
for k in range(7):
    sleeve(p,V(),F,1.27+.102*k,1.270+.102*(k+1),.069,yellow if k%2 else carbon,20)
for y,r,l,m in [(1.288,.072,.021,brass),(1.936,.073,.023,dust),(1.987,.081,.035,bronze),(2.004,.079,.026,iron),(2.054,.054,.122,silver),(2.109,.061,.05,carbon)]:
    p.disc(y*F,r,l,m,20,F)
# Recessed brass coupling, castellated collar and warning tabs on the bell mouth.
for y,r,l,m in [(2.136,.081,.036,alloy),(2.154,.088,.032,brass),(2.172,.089,.022,bronze),(2.191,.083,.027,iron)]:
    p.disc(y*F,r,l,m,26,F)
for k in range(28):
    n=theta(tau*k/28)
    p.rod(n*.088+2.144*F,n*.088+2.171*F,.005,brass,5)
for k in range(36):
    n=theta(tau*k/36);n1=theta(tau*(k+1)/36)
    def shell(segments):
        for (a,r,m),(b,r1,_) in zip(segments,segments[1:]):
            p.face(p.add([F*a+n*r,F*a+n1*r,F*b+n1*r1,F*b+n*r1]),m,smooth=True)
    shell([(2.18,.071,alloy),(2.218,.081,alum),(2.372,.156,alum),(2.405,.174,brass),(2.42,.176,yellow if k%4 else carbon),(2.42,.158,bronze if k%4 else iron),(2.34,.125,char),(2.239,.066,ebony),(2.198,.064,ebony)])
    if k%6==0:
        p.rod(F*2.211+n*.078,F*2.406+n*.174,.004,alloy,5)
p.disc(2.202*F,.068,.008,ebony,24,F)
for k in range(4):
    u=theta(tau*k/4)
    p.box(F*2.166+u*.09,(.027,.036,.019),paint)
for k in range(78):
    a=pi/2+rnd.uniform(-.76,.76)
    q=F*rnd.uniform(2.128,2.185)+theta(a)*rnd.uniform(.086,.094)
    r=rnd.uniform(.002,.008)
    p.box(q,(r,r,r),frost,rot=Matrix.Rotation(-a,3,'Y'))
tip=p.build('Boom   •   Striped transfer head',third)
def gate(a,b,t):
    x=min(1,max(0,(t-a)/(b-a)))
    return x*x*(3-2*x)
for f in range(1,146):
    t=(f-1)/24
    # Small overtravel before the arm settles on the receiving port.
    angle=.323*gate(.65,2.,t)-.085*gate(2.,3.6,t)+.042*gate(4.5,5.23,t)-.28*gate(5.23,5.93,t)
    hinge.rotation_euler.x=-angle
    hinge.keyframe_insert(data_path='rotation_euler',frame=f)
    for j,(section,stroke) in enumerate([(second,.685),(third,.655),(tip,.72)]):
        extension=stroke*gate(2+j*.28,3.04+j*.28,t)*(1-gate(4.5+(2-j)*.101,5.18+(2-j)*.101,t))
        section.location=extension*F
        section.keyframe_insert(data_path='location',frame=f)
scene.frame_set(97);bpy.context.view_layer.update()
print('Bow mating socket full extension in Blender axes',tip.matrix_world @ (F*2.42))
scene.frame_set(1)
bpy.ops.export_scene.gltf(filepath=str(root/'models'/'Tanker.glb'),export_format='GLB',export_yup=True,export_anim_slide_to_zero=True,export_animation_mode='SCENE',export_anim_scene_split_object=False,export_frame_range=True,export_force_sampling=True,export_image_format='AUTO',export_optimize_animation_size=True,export_extras=False,export_skins=False,export_morph=False,export_tangents=False)
if '--proof' not in sys.argv:sys.exit(0)
scene.frame_set(71)
scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.use_denoising=False
scene.cycles.max_bounces=3;scene.render.image_settings.file_format='PNG'
scene.render.resolution_x=1180;scene.render.resolution_y=778;scene.render.resolution_percentage=100
world=scene.world=bpy.data.worlds.new('Test backdrop');world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.12,.136,.18,1)
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
def align(o,loc,target=(0,0,0)):
    o.location=loc;o.rotation_euler=(V(target)-V(loc)).to_track_quat('-Z','Y').to_euler()
for loc,e,s,c in [((-4,-5,4),712,3,(1,.891,.762)),((4,-3,1),295,3,(.7,.83,1)),((0,5,3),854,2,(1,.84,.64))]:
    data=bpy.data.lights.new('Lamp','AREA');data.energy=e;data.size=s;data.color=c
    lamp=bpy.data.objects.new('Lamp',data);scene.collection.objects.link(lamp);align(lamp,loc)
cam=bpy.data.objects.new('Camera',bpy.data.cameras.new('Camera'));scene.collection.objects.link(cam);scene.camera=cam
cam.data.lens=76
for loc,f,target,out in [((-11,-8,6.21),6,(0,0,0),'hero'),((-12.94,-10.3,6.55),98,(0,-.91,.47),'service'),((-6.84,10.42,4.23),1,(0,0,0),'back'),((10.24,-9.81,5.06),46,(0,-.1,0),'side')]:
    align(cam,loc,target);scene.frame_set(f);scene.render.filepath=str(root/'proof'/('tank'+out+'.png'))
    bpy.ops.render.render(write_still=True)
