"""Kestrel — autonomous close escort. Rebuild with Python 3 and NumPy.
Coordinates use +Y up and +Z forward. The vanes hinge about local Z.
All surfaces and markings are modelled. No external meshes or textures.
"""
import json
from math import sin,cos,tau,sqrt
from pathlib import Path
import struct
from collections import defaultdict
import numpy as np

materials=[]
def coat(name,tint,metal=.05,rough=.48,glow=None):
    rgb=[(int(tint[i:i+2],16)/255)**2.2 for i in [0,2,4]]
    m=dict(name=name,pbrMetallicRoughness=dict(baseColorFactor=rgb+[1],metallicFactor=metal,roughnessFactor=rough))
    if glow:m.update(emissiveFactor=glow)
    materials.append(m)
    return len(materials)-1

white=coat('Ceramic · frost','F4EBDA')
sand=coat('Ceramic · linen','CABBA9')
orange=coat('Safety vermilion','F3430C',.12)
clay=coat('Baked oxide','8B2F14',.15)
carbon=coat('Porous carbon','111521',.11)
steel=coat('Oxidised titanium','394052',.72,.32)
alloy=coat('Satin aluminium','A6A5A0',.79,.32)
gold=coat('Vapour deposit','FFAC37',.78,.33)
copper=coat('Brazed copper','CF6319',.65,.38)
brass=coat('Radiator foil','ED8D23',.72,.33)
darkCu=coat('Annealed copper','7B3B13',.67,.38)
cyan=coat('Plasma','14D6DE',.14,.14,[.015,.78,.91])
pale=coat('Lens glint','DCEFE6',.07,.12,[.42,.97,1])
glass=coat('Optical filter','052839',.47,.13,[.001,.05,.07])
red=coat('Nav diode','FF471A',.16,.19,[1,.048,.006])
graph=coat('Grid','332821',.52)
groups=[defaultdict(list) for i in range(3)]
node=0
def face(m,p):
    a,b,c=map(np.array,p[:3])
    norm=np.cross(b-a,c-a)
    mag=np.linalg.norm(norm)
    if mag<1e-10:return
    groups[node][m].append((p,norm/mag))

def shell(m,rings,caps=True):
    # Stations are CCW around the direction of travel.
    if caps:face(m,rings[0][::-1])
    for a,b in zip(rings,rings[1:]):
        for i in range(len(a)):face(m,[a[i-1],a[i],b[i],b[i-1]])
    if caps:face(m,rings[-1])

def rod(m,a,b,r,t=None,n=8,caps=True):
    a,b=np.array(a),np.array(b)
    f=b-a
    f=f/np.linalg.norm(f)
    u=np.cross(f,[1,0,0] if abs(f[1])>.93 else [0,1,0])
    u=u/np.linalg.norm(u)
    v=np.cross(f,u)
    d=np.array([u*cos(i*tau/n)+v*sin(i*tau/n) for i in range(n)])
    shell(m,[a+r*d,b+(r if t is None else t)*d],caps)
def zrod(m,x,y,z0,z1,r,t=None,n=12,caps=True):
    rod(m,(x,y,z0),(x,y,z1),r,t,n,caps)
def section(x,y,z,w,h,c):
    c=min(w*.8,h*.8,c)
    r=[(-w+c,-h),(w-c,-h),(w,-h+c),(w,h-c),(w-c,h),(-w+c,h),(-w,h-c),(-w,-h+c)] if c else [(-w,-h),(w,-h),(w,h),(-w,h)]
    return [(x+a,y+b,z) for a,b in r]
def block(m,x,y,z,w,h,d,c=0):
    shell(m,[section(x,y,t,w/2,h/2,c) for t in (z-d/2,z+d/2)])
def hull(m,x,y,rings):
    shell(m,[section(x,y,*station) for station in rings])
def panel(m,pts,y,h):
    # Prism in the XZ plane, extruded vertically.
    if sum(p[0]*q[1]-p[1]*q[0] for p,q in zip(pts,pts[1:]+pts[:1]))>0:pts=pts[::-1]
    shell(m,[[(x,dy,z) for x,z in pts] for dy in [y-h/2,y+h/2]])
def washer(m,x,y,z,a,b,n=16,reverse=False):
    def ring(r):return [(x+r*cos(i*tau/n),y+r*sin(i*tau/n),z) for i in range(n)]
    shell(m,[ring(b),ring(a)] if reverse else [ring(a),ring(b)],False)

# Structural keel and removable ceramic sections.
hull(carbon,0,0,[(-1.33,.31,.22,.1),(-.89,.40,.27,.10),(.24,.38,.28,.1),(.70,.32,.27,.09),(1.49,.235,.21,.08)])
for lo,hi,w,v,h,k,col in [
 (-1.27,-.82,.32,.393,.246,.285,sand),
 (-.797,-.315,.398,.408,.287,.303,white),
 (-.29,.244,.409,.396,.306,.307,white),
 (.265,.56,.392,.36,.302,.292,orange),
 (.575,1.27,.36,.298,.29,.259,white),
 (1.286,1.40,.298,.273,.258,.246,orange),
 (1.416,1.54,.271,.235,.246,.215,sand)]:
    hull(col,0,0,[(lo,w,h,.093),(hi,v,k,.093)])
for s in (-1,1):
    def x(a):return s*a
    # Underbelly service rails.
    block(steel,x(.173),-.284,-.206,.094,.086,1.41,.017)
    zrod(alloy,x(.173),-.328,-.842,.461,.019,n=6)
    for j in range(5):block(sand,x(.173),-.34,-.766+j*.284,.078,.021,.054)
    block(steel,x(.145),-.258,.866,.074,.056,.556,.011)
    # Chevrons and fasteners.
    for z in (.18,-.016):
        panel(orange,[(0,z),(x(.294),z-.168),(x(.294),z-.277),(0,z-.109)],.309,.007)
    for z in (.631,1.199):
        w=.282-(z-.58)*.045
        y=.289-(z-.58)*.044
        rod(steel,(x(w-.061),y-.004,z),(x(w-.061),y+.005,z),.011,n=6)
    # Instrument housings on the forward section and coaxial rangefinder pods.
    hull(steel,x(.316),.001,[(.411,.125,.155,.04),(.668,.122,.156,.04),(1.226,.067,.106,.032)])
    hull(sand,x(.337),.012,[(.551,.12,.122,.034),(.91,.087,.108,.029)])
    zrod(carbon,x(.336),.005,.97,1.38,.074,.065,12)
    zrod(alloy,x(.336),.005,1.36,1.414,.074,n=12)
    zrod(carbon,x(.336),.005,1.414,1.42,.053,n=12)
    zrod(cyan,x(.336),.005,1.42,1.424,.031,n=10)
    for j in range(5):
        block(steel,x(.444-.004*j),.038,.602+.048*j,.024,.086,.018)
    for j in range(2):
        rod(copper if j else alloy,(x(.395),.113-.191*j,.25),(x(.425),.122-.19*j,.72),.014,n=6)
    # Heavy centre hinge and retractable actuator rails.
    zrod(steel,x(.488),.015,-.635,.504,.125,n=12)
    for j in range(7):
        z=-.619+j*.165
        zrod(white if j%2 else alloy,x(.488),.015,z,z+.134,.141,n=12)
    block(carbon,x(.448),.155,-.08,.074,.085,.856,.022)
    zrod(gold,x(.447),.193,-.492,.341,.018,n=6)
    # Pairs of cylindrical engine nacelles anchored to a rectangular rib.
    block(steel,x(.384),-.005,-.916,.562,.336,.558,.06)
    zrod(steel,x(.484),-.005,-1.404,-.411,.248,.194,16)
    for lo,hi,r,t,c in [(-1.325,-1.235,.274,.267,orange),(-1.217,-.846,.267,.247,white),(-.83,-.69,.243,.231,sand),(-.661,-.595,.232,.224,orange),(-.569,-.475,.221,.201,white),(-.45,-.366,.199,.155,steel)]:
        zrod(c,x(.484),-.005,lo,hi,r,t,16)
    for j in range(4):
        zrod(carbon,x(.484),-.005,-.974+j*.042,-.957+j*.042,.26,n=16,caps=False)
    zrod(orange,x(.484),-.005,-.365,-.337,.112,n=12)
    zrod(carbon,x(.484),-.005,-.336,-.329,.082,n=12)
    # Pump feed on the nacelle crown.
    block(carbon,x(.484),.243,-1.079,.136,.08,.553,.018)
    block(sand,x(.484),.286,-1.063,.113,.018,.407)
    for dx in [-.023,.023]:
        zrod(copper,x(.484)+dx,.304,-1.236,-.921,.011,n=6)
    # Concentric, flared ion exhaust bells.
    for z0,z1,a,b,m in [(-1.674,-1.413,.232,.154,steel),(-1.444,-1.312,.19,.26,carbon),(-1.484,-1.45,.184,.175,copper),(-1.698,-1.643,.239,.23,alloy),(-1.715,-1.698,.239,.239,carbon)]:
        zrod(m,x(.484),-.005,z0,z1,a,b,20,False)
    for i in range(12):
        a=i*tau/12;u,v=cos(a),sin(a)
        rod(steel if i%2 else alloy,(x(.484)+u*.225,-.005+v*.225,-1.641),(x(.484)+u*.157,-.005+v*.157,-1.47),.014,.009,5)
    washer(steel,x(.484),-.005,-1.715,.239,.201,20,True)
    zrod(glass,x(.484),-.005,-1.715,-1.568,.201,.156,20,False)
    zrod(cyan,x(.484),-.005,-1.639,-1.634,.173,n=20)
    zrod(glass,x(.484),-.005,-1.645,-1.64,.139,n=20)
    zrod(pale,x(.484),-.005,-1.65,-1.645,.089,n=16)
    # Thermal saddle and upper steering vane.
    hull(sand,x(.205),.236,[(-1.254,.084,.071,.021),(-.905,.086,.097,.02),(-.694,.074,.067,.02)])
    block(steel,x(.197),.342,-.976,.112,.045,.373,.012)
    rod(steel,(x(.196),.343,-.872),(x(.245),.502,-1.296),.034,.025,n=6)
    rod(orange,(x(.245),.502,-1.296),(x(.255),.532,-1.381),.027,.025,n=6)
    rod(alloy,(x(.255),.532,-1.381),(x(.278),.571,-1.621),.01,n=6)
    # Dorsal fasteners and asymmetric colour-coded umbilicals.
    for i in range(6):
        z=-.709+i*.155
        rod(steel,(x(.274),.29,z),(x(.274),.312,z),.013,n=6)
    block(steel,x(.236),.293,-.564,.037,.03,.367)
    block(copper,x(.237),.312,-.56,.023,.014,.281)
# Louver pack.
block(carbon,0,.313,-.576,.356,.038,.472,.013)
for j in range(8):
    block(alloy if j%3 else copper,0,.337,-.759+j*.054,.302,.024,.027,.005)
block(steel,0,.266,-1.107,.235,.102,.55,.023)
for i in range(3):
    block(gold,0,.325,-1.275+i*.133,.174,.021,.094)
# Aperture shutter, concentric barrel and convex recessed ranging lens.
for lo,hi,a,b,m in [(1.497,1.582,.217,.218,steel),(1.582,1.60,.225,.225,alloy),(1.60,1.664,.220,.203,carbon),(1.664,1.684,.206,.206,copper),(1.684,1.748,.195,.189,steel)]:
    zrod(m,0,0,lo,hi,a,b,24,False)
washer(alloy,0,0,1.748,.189,.162,24)
zrod(carbon,0,0,1.709,1.748,.146,.162,24,False)
zrod(cyan,0,0,1.704,1.721,.151,n=24)
zrod(glass,0,0,1.721,1.729,.126,.093,24)
zrod(cyan,0,0,1.73,1.735,.078,.062,20)
zrod(pale,0,0,1.735,1.742,.034,n=16)
for i in range(12):
    u,v=cos(tau*i/12),sin(tau*i/12)
    rod(alloy,(u*.217,v*.217,1.601),(u*.204,v*.204,1.656),.009,n=5)
# Dorsal access plate. Offset baffles, grounding patch and side latches.
block(sand,0,.28,.793,.334,.022,.362,.006)
block(white,0,.292,.789,.286,.016,.334,.005)
block(orange,0,.304,.69,.158,.004,.061)
for j in range(4):
    block(steel,-.064,.303,.777+j*.036,.074,.007,.015)
block(carbon,.067,.305,.842,.065,.017,.129)
block(cyan,.067,.315,.818,.042,.007,.054)
# Swept radiators. The leading edge is load-bearing while four independent
# heat pipes sweep aft into their own arrays, leaving the tips separated.
for node,s in [(1,-1),(2,1)]:
    def x(a):return a*s
    def strip(m,corners,y,h):
        panel(m,[(x(a),b) for a,b in corners],.015+y,h)
    strip(steel,[(.556,.431),(2.259,-.566),(2.303,-.772),(.56,-.124)],0,.092)
    strip(carbon,[(.56,-.062),(1.611,-.526),(1.204,-.964),(.56,-.677)],-.015,.064)
    strip(orange,[(.597,.45),(.873,.29),(.916,-.139),(.565,.006)],0,.151)
    strip(white,[(.864,.302),(1.719,-.195),(1.754,-.391),(.898,-.083)],0,.122)
    strip(orange,[(1.715,-.195),(1.894,-.292),(1.929,-.456),(1.751,-.39)],0,.12)
    strip(white,[(1.907,-.308),(2.291,-.537),(2.319,-.688),(1.933,-.465)],0,.109)
    rod(alloy,(x(.585),.012,.459),(x(2.29),.012,-.533),.028,.012,n=7)
    for j in range(6):
        xx=.623+j*.28
        rod(steel,(x(xx),.073,.754-xx*.58),(x(xx),.095,.754-xx*.58),.012,n=6)
    # Rudder trim and diode at each tip.
    block(steel,x(2.278),.015,-.725,.08,.104,.375,.012)
    block(orange,x(2.278),.015,-.892,.082,.105,.063,.012)
    block(cyan if s==1 else red,x(2.278),.02,-.527,.064,.078,.033,.008)
    for j in range(4):
        xa=.614+.394*j
        xb=xa+.375
        ta=-.015-.382*(xa-.61)
        tb=-.015-.382*(xb-.61)
        ba=-1.035-j*.128
        bb=ba-.068
        sweep=.257-j*.031
        # Bilinear coordinate system on an individual swept feather.
        def pos(u,v):
            return (xa+(xb-xa)*u+(sweep-.08*u)*v,(ta*(1-u)+tb*u)*(1-v)+(ba*(1-u)+bb*u)*v)
        def patch(m,u,v,du,dv,y,h):
            strip(m,[pos(u,v),pos(u+du,v),pos(u+du,v+dv),pos(u,v+dv)],y,h)
        y=.006-j*.002
        patch(steel,0,0,1,1,y,.055)
        patch(graph,.038,.034,.924,.946,y,.063)
        for k in range(8):
            v=.056+.104*k
            patch([brass,copper,brass,gold,brass,copper,brass,brass][(k+j)%8],.078,v,.842,.092,y,.073)
        for col in (.041,.473,.938):
            patch(gold if col!=.473 else darkCu,col,.041,.024,.868,y,.083)
        patch(orange if j%2 else white,.025,.914,.953,.068,y,.092)
        for a in (.129,.795):
            patch(carbon,a,.922,.073,.054,y,.095)
        # Each panel has a segmented pivot.
        for k in range(3):
            a,b=pos(.03+k*.33,.032),pos(.30+k*.33,.032)
            rod(alloy if k%2 else steel,(x(a[0]),.022,a[1]),(x(b[0]),.022,b[1]),.062,n=8)
    # Panel seam and the high-pressure feed pipe.
    for j in range(2):
        rod(copper if j else steel,(x(.624),.078+j*.01,.007+j*.068),(x(2.213),.074+j*.009,-.60+j*.051),.019,.011,6)
    for j in range(3):
        xx=1.117+j*.066
        strip(steel,[(xx,.787-xx*.58),(xx+.036,.766-xx*.58),(xx+.01,.64-xx*.58),(xx-.026,.661-xx*.58)],.064,.008)

# Emit indexed, flat-shaded glTF primitives grouped by material.
meta=dict(asset=dict(version='2.0',generator='Orbit · Kestrel'),scene=0,
          nodes=[],meshes=[],scenes=[dict(nodes=[0])],materials=materials,
          accessors=[],bufferViews=[],buffers=[])
buf=bytearray()
def accessor(values,dtype='<f4',bound=False):
    x=np.asarray(values,dtype=dtype)
    descriptor=dict(bufferView=len(meta['bufferViews']),componentType=5123 if dtype=='<u2' else 5126,
                    count=len(x),type='SCALAR' if x.ndim==1 else 'VEC'+str(x.shape[1]))
    if bound:
        descriptor.update(min=np.min(x.reshape(len(x),-1),axis=0).tolist(),max=np.max(x.reshape(len(x),-1),axis=0).tolist())
    meta['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=x.nbytes))
    meta['accessors'].append(descriptor)
    buf.extend(x.tobytes())
    buf.extend(bytes(-len(buf)%4))
    return len(meta['accessors'])-1
count=0
for i,parts in enumerate(groups):
    org=np.array([[0,0,0],[-.525,.015,0],[.525,.015,0]][i])
    nd=dict(name=['Kestrel · guidance','Kestrel · port','Kestrel · starboard'][i],mesh=i,translation=org.tolist())
    if i==0:nd.update(children=[1,2])
    meta['nodes'].append(nd)
    primitives=[]
    for m,surfaces in parts.items():
        p,n,idx=[],[],[]
        for vertices,normal in surfaces:
            first=len(p)
            p.extend(np.array(vertices)-org)
            n.extend([normal]*len(vertices))
            for j in range(1,len(vertices)-1):
                idx.extend([first,first+j,first+j+1])
                count+=1
        assert len(p)<65536
        primitives.append(dict(material=m,attributes=dict(POSITION=accessor(p,bound=True),NORMAL=accessor(n)),indices=accessor(idx,'<u2')))
    meta['meshes'].append(dict(name=nd['name'],primitives=primitives))

beats=np.linspace(0,6,49)
times=accessor(beats,bound=True)
anim=dict(name='Thermal trim',channels=[],samplers=[])
for n,s in [(1,-1),(2,1)]:
    def turn(t):
        a=s*(.158+.086*sin(t*tau/6)+.021*cos(t*tau/3))*.5
        return [0,0,sin(a),cos(a)]
    meta['nodes'][n]['rotation']=turn(0)
    anim['channels'].append(dict(sampler=n-1,target=dict(node=n,path='rotation')))
    anim['samplers'].append(dict(input=times,output=accessor([turn(t) for t in beats]),interpolation='LINEAR'))
meta['animations']=[anim]
meta['buffers']=[dict(byteLength=len(buf))]
js=json.dumps(meta,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
result=struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(buf),len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf
out=Path(__file__).resolve().parents[1]/'models'/'Kestrel.glb'
out.parent.mkdir(exist_ok=True)
out.write_bytes(result)
print(count,'triangles,',len(result),'bytes')

