"""Build TH-1. Run blender -b -t 2 --python src/relay.py [-- --proof] in the batch directory.
All stencils, foil, cell patterns, grilles and rig motion are generated here."""
import bpy, numpy as np, random, sys
from pathlib import Path
from mathutils import Vector as V, Matrix
from math import sin,cos,pi,tau
root=Path(__file__).absolute().parent.parent
(root/'models').mkdir(exist_ok=True)
(root/'proof').mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene; scene.name='TH-1   /   Sweep and reacquire'
scene.render.fps=24; scene.frame_start=1;scene.frame_end=145
scene.view_settings.view_transform='Standard'
scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=92
rnd=random.Random(8)
rng=np.random.default_rng(2)
def tex(label,arr):
    h,w=arr.shape[:2]; im=bpy.data.images.new(label,width=w,height=h,alpha=False)
    data=np.ones((h,w,4),dtype=np.float32); data[:,:,:3]=np.clip(arr/255,0.,1.)
    im.pixels.foreach_set(data.ravel()); im.update()
    fn=str(root/'proof'/('th'+label+'.jpg'))
    im.filepath_raw=fn;im.file_format='JPEG';im.save(quality=93)
    actual=bpy.data.images.load(fn);actual.pack();return actual
def space(w,h):
    y,x=np.mgrid[:h,:w]; return x/w,y/h
def grit(w,h):
    x,y=space(w,h)
    return (rng.normal(0,4.0,(h,w))+2*np.sin(9*y+15*x)*np.sin(28*x-y*2)+2*np.sin(60*y+90*x)*np.sin(92*x-y*80)-rng.exponential(4,(h,w)))[:,:,None]
def dishgrid():
    w=1024;x,y=space(w,w);r=np.hypot(x-.5,y-.5)*2; t=np.arctan2(y-.5,x-.5)
    d=((x*172)%1<.25)*.9+((y*172)%1<.25)*.68
    p=(t*20/tau)%1; seam=np.minimum(p,1-p)
    s=1-.306*d-.36*np.exp(-seam*43)-.09*np.exp(-np.abs(r-.705)*100)-.19*np.exp(-np.abs(r-.974)*110)-.18*np.exp(-r*7)
    a=(s[:,:,None]*np.array([229,210,191]))+grit(w,w)
    return tex('Reflector',a)
def panels():
    w,h=768,320; x,y=space(w,h)
    u=(x*13)%1;v=(y*6)%1
    cells=rng.uniform(.68,1.36,(6,13,1))
    a=np.array([24,52,112])*cells[(y*6).astype(int),(x*13).astype(int)]+grit(w,h)
    a[((x*13*7)%1<.13)]+=np.array([17,20,25])
    a[(u<.055)|(v<.044)]=[175,163,146]
    a[(u<.024)|(v<.017)]=[228,200,168]
    a[(u<.12)&(v<.13)]=[154,119,83]
    return tex('Silicon',a)
def exterior():
    w,h=1024,448;x,y=space(w,h)
    a=np.ones((h,w,3))*[229,218,196]
    a[np.abs(x-y*.282-.323)<.071]=[211,70,17]
    def line(x0,y0,x1,y1,c): a[(x>=x0)&(x<x1)&(y>=y0)&(y<y1)]=c
    glyphs=['111111,001100,001100,001100,001100,001100,001100,001100,001100',
           '110011,110011,110011,110011,111111,110011,110011,110011,110011',
           '0000,0000,0000,0000,1111,0000,0000,0000,0000',
           '0011,0111,1011,0011,0011,0011,0011,0011,0011']
    cursor=.698
    for glyph in glyphs:
        for i,row in enumerate(glyph.split(',')):
            for j,k in enumerate(row):
                if k=='1':line(cursor+j*.0109,.813-(i+1)*.034,cursor+(j+1)*.0109,.813-i*.034,[32,32,31])
        cursor+=.0109*(len(row)+1)
    for side in [.02,.218,.36,.495,.632,.77,.98]:
        line(side,.0,side+.002,.99 if side not in [.495,.77] else .421,[116,102,95])
        line(side+.002,.0,side+.005,.99 if side not in [.495,.77] else .421,[249,233,214])
    for side in [.025,.427,.973]:
        line(.02,side,.98,side+.005,[119,96,84])
        line(.02,side+.006,.98,side+.012,[244,231,202])
    for u in [.27,.48,.689,.853]:
        line(u,.05,u+.049,.115,[84,75,70]);line(u+.003,.058,u+.046,.107,[225,212,187])
        for v in [.069,.083,.095]:line(u+.005,v,u+.033,v+.007,[71,62,58])
    for u,v,r in zip(rng.random(580),rng.random(580),rng.uniform(.0005,.003,580)):
        iy=int(h*v); ix=int(w*u); a[iy:iy+int(w*r)+1,ix:ix+int(w*r)+1]*=rnd.uniform(.32,1.)
    a+=grit(w,h)
    for d in [x,1-x,y,1-y]: a-=np.exp(-d*52)[:,:,None]*[54,64,70]
    return tex('Stencilled-ceramic',a)
def material(name,col,metal=.24,rough=.44,texture=None,emit=0):
    m=bpy.data.materials.new(name);m.use_nodes=True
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
face=material('ID','ffffff',.22,.47,exterior())
array=material('Monocrystalline cells','ffffff',.31,.27,panels())
net=material('Woven dish','ffffff',.29,.42,dishgrid())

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
        s.sweep([[a+r*v for v in off],[b+r1*v for v in off]],m,smooth=True)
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

# Octagonal central bus with jacketed equipment bays.
p=Parts(); z0=-.76
def bus(w,d,b,z):
    return [(x,y,z0+z) for x,y in [(-w+b,-d),(w-b,-d),(w,-d+b),(w,d-b),(w-b,d),(-w+b,d),(-w,d-b),(-w,-d+b)]]
p.sweep([bus(.92,.72,.3,-.41),bus(.97,.75,.29,-.365),bus(.97,.75,.29,-.297)],iron)
p.sweep([bus(1.08,.799,.344,-.309),bus(1.08,.80,.344,.302)],dust)
for z in [-.305,.308]:
    p.sweep([bus(1.093,.814,.346,z-.018),bus(1.093,.814,.346,z+.018)],cream)
p.quad((0,-.804,z0),X*.737,Z*.292,face)
for x in [-.704,-.443,-.395,-.219,-.185,.178,.21,.69]:
    for z in [-.259,-.068,-.023,.256]:
        p.disc((x,-.81,z+z0),.011,.014,alloy,6,-Y)
for x in [-.316,.296]:
    p.box((x,-.812,-.899),(.105,.02,.093),alloy)
    p.box((x,-.827,-.899),(.074,.011,.07),black)
    p.disc((x,-.837,-.9),.022,.013,dust,6,-Y)
def vent(x,sign):
    y=sign*.826
    p.box((x,y,z0+.035),(.291,.08,.369),brass,.014)
    p.box((x,y+sign*.043,z0+.035),(.258,.018,.333),black)
    for k in range(5):p.box((x,y+sign*.067,z0-.106+k*.069),(.26,.06,.015),brass,0,Matrix.Rotation(sign*.26,3,'X'))
vent(-.566,-1);vent(-.562,1);vent(.562,1)
p.box((0,.807,z0),(.689,.05,.498),iron,.01)
for i in range(11): p.box((0,.842,z0-.193+.0388*i),(.605,.028,.014),alloy)
for i in range(4):p.box((-.307+i*.205,.858,z0),(.009,.012,.479),brass)
for i in [-1,1]:
    for j in [-1,1]:
        D=V((i,j,0)).normalized(); U=Z.cross(D)
        B=Matrix([U,Z,D]).transposed();mid=V((i*.913,j*.633,z0))
        p.box(mid,(.456,.577,.056),iron,.014,B)
        p.box(mid+.035*D,(.404,.492,.062),brass,.014,B)
        p.box(mid+.072*D,(.351,.44,.074),gold,.023,B)
        # Stitched and crinkled multilayer insulation.
        ln=16
        grid=[]
        for v in range(ln+1):
            row=[]
            for u in range(ln+1):
                a,b=u/ln,v/ln; z=.111+.017*(sin(pi*a)*sin(pi*b))**.25+rnd.uniform(-.008,.008)
                row.append(mid+U*((a-.5)*.346)+Z*((b-.5)*.423)+D*z)
            grid.append(p.add(row))
        for l,h in zip(grid[:-1],grid[1:]):
            for k in range(1,ln+1):p.face([l[k-1],l[k],h[k],h[k-1]],gold)
        for a in [-1,1]:
            p.box(mid+.141*D+.085*a*Z,(.332,.011,.007),brass,0,B)
            p.box(mid+.14*D+.091*a*U,(.012,.409,.009),brass,0,B)
            for b in [-1,1]:p.disc(mid+.04*D+.204*a*U+.248*b*Z,.012,.028,silver,6,D)
        E=V((i*.76,j*.74,-.972)); p.disc(E,.088,.14,iron,16,Y)
        p.rod(E-.139*Z,E-.018*Z,.103,alloy,20,.057);p.disc(E-.135*Z,.106,.015,silver)
        p.disc(E-.147*Z,.086,.012,black);p.disc(E-.032*Z,.068,.013,silver)
        p.disc(E-.069*Z,.081,.01,brass)
# Solar blankets on longitudinal hinges.
for side_sign in [-1,1]:
    i=side_sign
    for x,r,w,m in [(1.088,.225,.074,iron),(1.146,.181,.07,dust),(1.191,.142,.07,brass),(1.281,.071,.163,silver)]:
        p.disc((i*x,0,z0),r,w,m,24,X)
    for j in [-1,1]:
        p.rod((i*1.104,j*.36,z0-.058),(i*1.36,j*.31,z0),.031,alloy)
        p.box((i*1.121,j*.34,z0),(.118,.127,.197),dust,.014)
        p.disc((i*1.182,j*.34,z0),.041,.046,brass,10,X)
    rot=Matrix.Rotation(.365,3,'X')
    centre=V((i*2.213,0,z0)); u=X;v=rot@Y;n=rot@Z
    p.box(centre,(1.765,.736,.045),dust,.01,rot)
    p.quad(centre+n*.024,u*.843,v*.336,array)
    p.quad(centre-n*.024,-u*.843,v*.336,array)
    for k in range(7):
        p.box(centre+(.281*k-.843)*u,(.01,.711,.053),brass,0,rot)
    for j in [-1,1]:
        p.box(centre+j*.361*v,(1.76,.024,.049),cream,0,rot)
        for k in [-1,1]:
            pt=centre+j*.313*v+k*.829*u
            p.box(pt+n*.022,(.081,.081,.015),cream,0,rot)
            p.disc(pt+n*.036,.024,.014,iron,8,n)
for i in [-1,1]:
    for j in [-1,1]:
        p.box((i*.607,j*.564,-.424),(.196,.211,.112),dust,.017)
        p.disc((i*.607,j*.564,-.351),.061,.08,brass)
        p.disc((i*.607,j*.564,-.307),.052,.027,iron)
        p.disc((i*.607,j*.564,-.267),.035,.082,red)
# Thin instrument whips beyond the dish footprint.
for i,(x,y,h) in enumerate([(1.714,.92,1.875),(1.893,.912,1.069)]):
    a=V((x,y,-.584))
    p.rod((1.04,.346,z0),a,.049,iron)
    p.rod((1.166,.054,z0),a,.031,alloy)
    p.disc(a,.117 if i==0 else .059,.228,cream)
    p.disc(a+.095*Z,.123 if not i else .063,.028,alloy)
    p.rod(a+.1*Z,a+h*Z,.021,dust,8,.009)
    for frac in [.237,.601,.697,1.]: p.disc(a+h*frac*Z,.027 if frac<1 else .019,.067,brass,10)
for j in [-1,1]:
    p.box((j*.782,0,-.408),(.246,.246,.068),iron,.02)
    p.box((j*.782,0,-.332),(.213,.219,.14),brass,.015)
    for i in [-1,1]:p.box((j*.782+i*.068,0,-.333),(.015,.238,.162),dust)
for k in range(16):
    d=polar(k*tau/16);p.disc(.534*d-.41*Z,.035,.079,alloy,8)
    p.disc(.534*d-.357*Z,.019,.028,brass,6)
for z,r,h,m in [(-.402,.492,.08,iron),(-.345,.47,.041,silver),(-.318,.432,.043,black),(-.284,.411,.048,brass)]:
    p.disc((0,0,z),r,h,m,46)
# Service seams, cooling lines, harnesses and terminal blocks.
for i in [-1,1]:
    p.box((i*.963,0,z0),(.28,.851,.57),cream,.016)
    for j in [-1,1]:
        for z in [-1.015,-.793,-.547]:
            p.disc((i*1.112,j*.236,z),.017,.018,alloy,6,X)
        p.box((i*.76,j*.445,-.439),(.082,.196,.032),alloy,.007)
        for h in range(3):
            x=i*(.735+h*.032)
            p.tube([(x,j*.434,-.429),(x,j*.368,-.37),(x,j*.214,-.359),(x,j*.105,-.352)],.012,brass if h==1 else iron)
        p.box((i*.216,j*.678,-.421),(.43,.044,.021),dust)
        for q in range(5):
            p.disc((i*(.06+.072*q),j*.678,-.402),.017,.026,alloy,6)
        p.tube([(i*.551,j*.439,-.426),(i*.534,j*.392,-.384),(i*.41,j*.392,-.352),(i*.312,j*.312,-.352)],.018,alloy)
        for q in range(5):
            p.box((i*(.172+.063*q),j*.475,z0-.347),(.041,.517,.091),alloy)
    for h in range(5):
        p.box((i*.824,.822,-.968+.069*h),(.041,.015,.02),dust)
    p.rod((i*.95,0,-1.044),(i*.95,0,-1.177),.076,alloy,16,.114)
    p.disc((i*.95,0,-1.175),.12,.02,silver,18)
    p.disc((i*.95,0,-1.19),.096,.01,black,16)
for x,y in [(1.714,.92),(1.893,.912)]:
    a=V((x,y,-.584))
    p.rod((1.29,.325,z0),a,.015,dust)
    p.rod(a-.098*Z,a-.068*Z,.108,alloy,16)
    p.rod(a-.026*Z,a-.004*Z,.122,brass,16)
    p.tube([(1.161,.244,-.618),(1.273,.491,-.534),(1.586,.84,-.543),a],.012,brass)
    for k in range(8):
        d=polar(k*tau/8);p.disc(a+.116*d+.044*Z,.012,.014,alloy,6,d)
body=p.build('TH-1 • Enceladus relay',None,(0,0,-.293))
for i in [-1,1]:
    p=Parts();p.rod(-.042*Z,.034*Z,.038,flare,12);p.rod(.034*Z,.054*Z,.038,flare,12,.017)
    beacon=p.build('Navigation light',body,(i*.607,-.564,-.242))
    for f in range(1,146):
        ratio=(f+6*i)%24
        sc=.14 if ratio>5 else [.17,.76,1,1,.8,.45][ratio]
        beacon.scale=(sc,sc,sc);beacon.keyframe_insert(data_path='scale',frame=f)
# Elevation trunnions on a separate azimuth carriage.
p=Parts()
p.disc((0,0,.028),.413,.065,iron,42)
p.disc((0,0,.071),.331,.033,alloy,42)
for i in [-1,1]:
    p.rod((i*.22,0,.069),(i*.431,0,.545),.111,iron,8,.147)
    p.rod((i*.26,0,.045),(i*.429,0,.047),.072,iron,8)
    p.box((i*.432,0,.267),(.084,.162,.451),iron,.017)
    for j in [-1,1]:
        p.rod((i*.292,j*.211,.048),(i*.471,j*.04,.509),.043,alloy,8)
        p.disc((i*.438,j*.093,.124),.043,.029,brass,10,Y)
        for k in range(2):
            pts=[(i*(.146+.027*k),j*.264,.064),(i*(.206+.027*k),j*.325,.105),(i*(.334+.027*k),j*.299,.13),(i*(.404+.027*k),j*.20,.281),(i*(.41+.027*k),j*.167,.438),(i*(.419+.027*k),j*.119,.512)]
            p.tube(pts,.013,brass if not k else black)
    p.disc((i*.429,0,.566),.158,.129,iron,28,X)
    p.disc((i*.48,0,.566),.153,.047,dust,28,X)
    p.disc((i*.508,0,.566),.135,.031,alloy,28,X)
    for j in range(8):
        a=tau*j/8
        p.disc((i*.527,.113*cos(a),.566+.113*sin(a)),.01,.011,black,6,X)
carriage=p.build('Azimuth servo',body,(0,0,-.26))
p=Parts()
for i in [-1,1]:
    for x,r,h,m in [(.169,.118,.372,alloy),(.189,.169,.105,iron),(.242,.184,.039,alloy),(.299,.181,.046,brass),(.372,.121,.123,black),(.524,.087,.055,brass),(.553,.074,.027,iron),(.568,.059,.032,brass),(.587,.041,.015,gold)]:
        p.disc((i*x,0,0),r,h,m,28,X)
    for j in range(42):
        a=tau*j/42
        p.box((i*.3,.184*cos(a),.184*sin(a)),(.046,.019,.013),brass,0,Matrix.Rotation(a,3,'X'))
    for j in range(12):
        a=tau*j/12
        p.disc((i*.324,.142*cos(a),.142*sin(a)),.012,.016,iron,6,X)
    for j in [-1,1]:
        p.rod((i*.178,j*.051,.045),(i*.808,j*.443,.322),.027,alloy,8)
        p.tube([(i*.133,j*.119,.079),(i*.216,j*.251,.11),(i*.352,j*.275,.215),(i*.428,j*.247,.243)],.012,brass,8)
p.disc((0,0,.088),.183,.138,iron,20)
p.disc((0,0,.167),.292,.066,brass,32)
p.disc((0,0,.214),.323,.054,alloy,32)
R=1.756
def bowl(r):return .235+.493*(r/R)**2
def project(v):return (.5+v.x/(2.014*R),.5+v.y/(2.014*R))
def fabric(start,end,steps,z):
    return [[polar(a*tau/80)*r+Z*(bowl(r)+z) for a in range(80)] for r in np.linspace(start,end,steps)]
# Two skins to avoid light leaks when backlit.
p.sweep(fabric(R,.19,19,0),net,False,True,project)
p.sweep(fabric(.19,R,18,-.034),net,False,True,project)
for r,thickness,m,z in [(R,.024,cream,-.017),(.705*R,.009,white,.004),(.42*R,.009,cream,.004),(.256,.017,dust,.005),(.699*R,.015,dust,-.044),(.366*R,.023,dust,-.052),(.979*R,.015,alloy,-.045)]:
    p.torus(Z*(bowl(r)+z),r,thickness,m,80,7)
for i in range(20):
    a=i*tau/20;d=polar(a);rot=side(a)
    for u,offset,m in [(.011,.005,dust),(.014,-.046,dust)]:
        p.tube([d*r+Z*(bowl(r)+offset) for r in np.linspace(.231,R,10)],u,m,5)
    for frac in [.419,.705,.98]:
        p.disc(d*(R*frac)+Z*(bowl(R*frac)+.01),.015,.018,brass if frac==.98 else dust,6)
    c=d*R+Z*(bowl(R)-.017)
    p.box(c,(.059,.038,.061),dust,0,rot)
    p.disc(c+d*.03,.011,.011,iron,6,d)
    for f in [.4,.71,1]:
        c=d*R*f+Z*(bowl(R*f)-.054)
        p.box(c,(.053,.046,.056),alloy,0,rot);p.disc(c-Z*.032,.014,.023,brass,6)
    if i%2==0:
        c=d*.34+Z*.15
        p.rod(c,d*(R*.986)+Z*(bowl(R*.986)-.058),.018,cream,7)
        p.rod(c,d*(R*.70)+Z*(bowl(R*.70)-.057),.022,dust,7)
        p.rod(c,d*.253+Z*.119,.031,alloy,8)
        side_anchor=polar(a+tau/10)*.338+Z*.161
        p.rod(side_anchor,d*(R*.7)+Z*(bowl(R*.7)-.071),.01,alloy,7)
        p.disc(c,.038,.12,iron,8)
for z,r,h,m in [(.248,.23,.064,black),(.289,.201,.044,alloy),(.321,.161,.058,brass),(.402,.144,.179,cream),(.357,.15,.016,alloy),(.485,.15,.017,silver),(.503,.138,.022,white)]:
    p.disc((0,0,z),r,h,m,24)
for j in range(12):
    d=polar(tau*j/12)
    p.disc(.203*d+Z*.288,.012,.01,brass,7)
    p.disc(.147*d+Z*.384,.007,.009,iron,6,d)
# Four struts hold the feed just ahead of the focus.
for j in range(4):
    a=tau*(j+.5)/4;d=polar(a);v=d*.827+Z*bowl(.827);u=d*.089+Z*1.611
    p.disc(v,.046,.054,brass,10);p.disc(v+Z*.027,.039,.016,alloy,10)
    p.rod(v,u,.016,dust,8,.013)
    p.rod(u,u.lerp(v,.07),.02,brass,8)
    p.rod(v,v.lerp(u,.045),.022,brass,8)
    p.disc(u,.024,.062,alloy,8)
for z,r,h,m in [(1.589,.081,.039,black),(1.616,.118,.031,brass),(1.651,.107,.046,cream),(1.718,.087,.092,alloy),(1.776,.098,.022,silver),(1.815,.063,.078,white),(1.858,.068,.026,brass),(1.876,.042,.021,black)]:
    p.disc(Z*z,r,h,m,16)
for i in range(8):
    d=polar(tau*i/8);p.disc(.109*d+Z*1.654,.012,.012,iron,6,d)
dish=p.build('Elevation • 3.5 m antenna',carriage,(0,0,.566))
def swing(t,a,b):
    d=max(0.,min(1.,(t-a)/(b-a)))
    return d*d*(3-2*d)
for f in range(1,146):
    t=(f-1)/24
    rate=swing(t,.16,1.96)*(1-swing(t,4.96,5.96))
    yaw=-.926*swing(t,.09,1.62)+2.227*swing(t,1.68,4.79)-1.301*swing(t,4.95,5.93)
    pitch=rate*(.567+.036*cos((t-1.99)*2.95))
    carriage.rotation_euler.z=yaw
    dish.rotation_euler.x=pitch
    for obj in [carriage,dish]:obj.keyframe_insert(data_path='rotation_euler',frame=f)
scene.frame_set(1)
bpy.ops.export_scene.gltf(filepath=str(root/'models'/'Relay.glb'),export_format='GLB',export_yup=True,export_anim_slide_to_zero=True,export_animation_mode='SCENE',export_anim_scene_split_object=False,export_image_format='AUTO',export_optimize_animation_size=True,export_extras=False,export_skins=False,export_morph=False,export_tangents=False)
if '--proof' not in sys.argv:sys.exit(0)
scene.frame_set(71)
scene.render.engine='CYCLES';scene.cycles.samples=6;scene.cycles.use_denoising=False
scene.cycles.max_bounces=3;scene.render.image_settings.file_format='PNG'
scene.render.resolution_x=1152;scene.render.resolution_y=760;scene.render.resolution_percentage=100
world=scene.world=bpy.data.worlds.new('Test backdrop');world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.12,.136,.18,1)
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
def align(o,loc,target=(0,0,0)):
    o.location=loc;o.rotation_euler=(V(target)-V(loc)).to_track_quat('-Z','Y').to_euler()
for loc,e,s,c in [((-4,-5,4),712,3,(1,.891,.762)),((4,-3,1),295,3,(.7,.83,1)),((0,5,3),854,2,(1,.84,.64))]:
    data=bpy.data.lights.new('Lamp','AREA');data.energy=e;data.size=s;data.color=c
    lamp=bpy.data.objects.new('Lamp',data);scene.collection.objects.link(lamp);align(lamp,loc)
cam=bpy.data.objects.new('Camera',bpy.data.cameras.new('Camera'));scene.collection.objects.link(cam);scene.camera=cam
cam.data.lens=83
for loc,f,out in [((3.3,-14,2.3),112,'hero'),((4,-14,3.1),72,'centre'),((-7,12,4),84,'back')]:
    align(cam,loc,(0,0,.034));scene.frame_set(f);scene.render.filepath=str(root/'proof'/('th'+out+'.png'))
    bpy.ops.render.render(write_still=True)
