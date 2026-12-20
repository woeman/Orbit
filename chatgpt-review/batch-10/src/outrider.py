"""Generate the autonomous Outrider wing drone for ORBIT, using NumPy and Pillow.
Local +Z is forward. Model dimensions are in board model space before scale.
The only embedded texture is a procedurally shaded nine-tile thermal blanket.
"""
import io,json,math,struct
from pathlib import Path
import numpy as np
from PIL import Image

BODY='Outrider | sealed bus'
OPTIC='OR-2 | tracking lens'
units={BODY:{},OPTIC:{}}
mounts={BODY:[0,0,0],OPTIC:[0,.18,.46]}
mats=[]
def material(name,col,metal=.2,rough=.5,emission=None,tile=False):
    p=dict(baseColorFactor=[*col,1.],metallicFactor=metal,roughnessFactor=rough)
    if tile:p['baseColorTexture']={'index':0}
    m=dict(name=name,pbrMetallicRoughness=p)
    if emission:m['emissiveFactor']=emission
    mats.append(m)
    return len(mats)-1
cer=material('Alumina white | quilt',[.94,.902,.836],.09,.63,tile=True)
heat=material('Thermal band | vermilion',[1.,.078,.014],.14,.5,tile=True)
seal=material('White enamel',[.844,.795,.727],.17,.42)
paint=material('Vermilion enamel',[.93,.063,.009],.09,.53)
foil=material('Folded gold blanket',[.916,.432,.09],.69,.39)
bronze=material('Anodized bronze',[.56,.267,.051],.84,.31)
alloy=material('Titanium ribs',[.427,.464,.505],.76,.36)
dark=material('Ferrite',[.068,.078,.115],.73,.42)
black=material('Nozzle ceramic',[.016,.017,.022],.16,.55)
glass=material('Blue silicon heat sink',[.038,.073,.126],.52,.37)
teal=material('Teal enamel',[.008,.305,.364],.1,.43)
lens=material('Thin-film detector',[.016,.078,.152],.6,.13,[.002,.087,.129])
ion=material('Ion emitter',[.067,.21,.77],.27,.33,[.024,.52,1.])
active=BODY
def face(coords,m,front=None):
    P=np.asarray(coords,dtype=float)
    n=np.cross(P[1]-P[0],P[2]-P[0]);ll=np.linalg.norm(n)
    assert ll>1e-9
    n/=ll
    if front is not None and np.dot(n,front)<0:
        P=P[::-1];n=-n
    pos=np.argmax(abs(n));a,b=[i for i in (0,1,2) if i!=pos]
    uv=(P[:,[a,b]]+(.097,.063))/.665
    rows=units[active].setdefault(m,[])
    for i in range(1,len(P)-1):
        for k in (0,i,i+1):
            rows.append((*P[k],*n,*uv[k]))
def loft(rings,m,cap=True):
    # Cross-sections are counterclockwise seen from the forward end.
    for first,last in zip(rings,rings[1:]):
        for i in range(len(first)):
            face([first[i-1],first[i],last[i],last[i-1]],m)
    if cap:
        face(rings[0][::-1],m);face(rings[-1],m)
def rect(x,y,z,w,h,q=0):
    a,b=w*.5,h*.5
    if q:
        c=min(q,a*.85,b*.85)
        ps=[(-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)]
    else:ps=[(-a,-b),(a,-b),(a,b),(-a,b)]
    return [(x+i,y+j,z) for i,j in ps]
def box(x,y,z,w,h,d,m,q=0):
    loft([rect(x,y,z+h2,w,h,q) for h2 in (-d/2,d/2)],m)
def trunk(x,y,stations,m):
    loft([rect(x,y,z,w,h,q) for z,w,h,q in stations],m)
def lathe(x,y,stations,m,N=14,cap=True):
    loft([[(x+r*math.cos(2*math.pi*k/N),y+r*math.sin(2*math.pi*k/N),z) for k in range(N)] for z,r in stations],m,cap)
def rod(a,b,r,m,N=6):
    a,b=np.array(a),np.array(b);v=b-a;v=v/np.linalg.norm(v)
    u=np.cross(v,[0,1,0] if abs(v[1])<.92 else [1,0,0]);u/=np.linalg.norm(u)
    t=np.cross(v,u)
    loft([[p+r*(u*math.cos(k*math.tau/N)+t*math.sin(k*math.tau/N)) for k in range(N)] for p in (a,b)],m)
def decal(x,y,z,w,d,m,tilt=0):
    face([(x+j*w/2+k*tilt/2,y,z+k*d/2) for j,k in ((-1,-1),(-1,1),(1,1),(1,-1))],m)
def patch(x,y,z,s):
    for i,m in enumerate([paint,bronze,teal]):decal(x+s*(i-1)*.063,y,z,.047,.122,m,s*.035)

# Plug-in thermal blanket, instrumentation spine and the drive suspension.
trunk(0,0,[(-1.34,1.05,.6,.145),(-1.22,1.36,.77,.2),(-.44,1.36,.77,.2),(-.16,1.21,.69,.13)],cer)
trunk(0,0,[(-1.247,1.312,.754,.187),(-1.22,1.374,.781,.2),(-1.072,1.374,.781,.2)],heat)
trunk(0,0,[(-.489,1.37,.779,.2),(-.44,1.37,.779,.2)],dark)
trunk(0,0,[(-.185,1.22,.697,.15),(.37,1.13,.575,.1),(.56,.81,.415,.077)],black)
box(0,.38,-.763,.58,.065,.523,dark,.018)
box(0,.415,-.763,.536,.018,.492,alloy)
for i in range(7):
    box(0,.432,-.939+i*.062,.448,.021,.035,black)
for s in [-1,1]:
    box(s*.377,.38,-.747,.107,.066,.433,seal)
    box(s*.373,.413,-.747,.039,.013,.34,bronze)
    box(s*.405,.286,-.016,.18,.148,.638,foil,.045)
    box(s*.476,.323,.034,.107,.091,.621,dark,.033)
    box(s*.4,-.298,.058,.22,.117,.434,foil,.033)
    for x in [.338,.426]:
        rod((s*x,.373,-.426),(s*x,.276,.405),.024,alloy)
    for a in [-.114,.175]:
        box(s*.419,.336,a,.199,.066,.043,alloy)
    box(s*.625,-.038,-.155,.35,.43,.347,alloy,.054)
    box(s*.633,-.024,-.154,.38,.317,.252,black)
    for i in range(5):box(s*.816,-.14+i*.057,-.154,.038,.021,.222,alloy)
box(0,.294,.022,.553,.106,.611,cer,.051)
box(0,.342,-.075,.48,.033,.29,seal)
patch(0,.359,-.125,1)
# Registration stencil. These flat appliqués share the aft white data panel.
for i,glyph in enumerate(("111101101101111","110101110101101","000000111000000","111001111100111")):
    for index,pixel in enumerate(glyph):
        if pixel=='1':
            j,k=divmod(index,3)
            decal(-.127+i*.078+k*.018,.36,.012+j*.019,.018,.019,dark)
for s in (-1,1):
    for z in (-.517,-.487,-.457):
        box(s*.118,.38,z,.184,.022,.031,bronze)
box(0,-.351,-.028,.43,.082,.52,dark,.038)
for j in range(5):box(0,-.393,-.21+.085*j,.338,.04,.052,alloy)

# Open cooling vanes. The hinges let the drone shed heat independently.
for side in [-1,1]:
    x=side*.691
    rod((x,0,-1.148),(x,0,-.394),.115,dark,10)
    for z in [-1.08,-.519]:rod((x,0,z-.055),(x,0,z+.055),.13,foil,10)
    active='Radiator '+('L' if side<0 else 'R')
    units[active]={}
    mounts[active]=[x,0,-.4]
    def skin(a,b,lead,trail,y,m):
        def section(u,k):
            z=.306-.889*u
            return [u*side,y,z-k*(1.117-.365*u)]
        face([section(u,k) for u,k in ((a,lead),(a,trail),(b,trail),(b,lead))],m,[0,1,0] if y>=0 else [0,-1,0])
    points=[(.03,.28),(.95,-.53),(.973,-1.282),(.017,-.84)]
    for a in [-1,1]:
        y=a*.055
        face([(side*u,y,z) for u,z in points],dark,[0,a,0])
        skin(.04,.906,.085,.94,a*.057,glass)
        skin(.037,.93,.031,.194,a*.06,cer)
        skin(.788,.93,.032,.963,a*.063,heat)
        skin(.736,.778,.194,.975,a*.062,seal)
        skin(.067,.736,.908,.967,a*.062,alloy)
        for i in range(1,7):
            k=.195+i*.102
            skin(.047,.737,k,k+.014,a*.061,alloy)
        for u in [.063,.293,.524]:skin(u,u+.011,.195,.934,a*.062,bronze)
    for i,(u,z) in enumerate(points):
        v,k=points[i-1]
        face([(side*xx,yy,zz) for xx,yy,zz in [(u,.055,z),(v,.055,k),(v,-.055,k),(u,-.055,z)]],
             paint if i==2 else alloy,[side*((u+v)*.5-.45),0,(z+k)*.5+.535])
    rod((.037*side,0,.292),(.937*side,0,-.487),.056,seal)
    rod((.897*side,0,-.516),(.912*side,0,-1.259),.075,paint)
    active=BODY

# Paired long split rails with refractory tips. The energy beams leave at z = +2.
for s in [-1,1]:
    x=s*.47
    trunk(x,0,[(-.051,.451,.463,.081),(.316,.511,.55,.117),(.624,.511,.55,.117),(.737,.455,.486,.09)],cer)
    trunk(x,0,[(.409,.518,.561,.12),(.492,.518,.561,.12)],heat)
    trunk(x,0,[(.703,.474,.499,.091),(.777,.423,.45,.077)],alloy)
    trunk(x,0,[(.772,.397,.437,.084),(.91,.397,.428,.084),(1.44,.305,.336,.067),(1.685,.268,.271,.052)],cer)
    trunk(x,0,[(1.301,.345,.37,.078),(1.469,.314,.336,.064)],heat)
    trunk(x,0,[(1.671,.276,.276,.047),(1.719,.275,.276,.049),(1.76,.209,.223,.048)],dark)
    lathe(x,0,[(1.73,.107),(1.864,.109),(1.878,.085)],alloy,10)
    lathe(x,0,[(1.811,.116),(1.846,.116)],bronze,10)
    lathe(x,0,[(1.861,.092),(1.992,.091),(2.,.074),(2.,.051),(1.965,.036)],black,10,False)
    lathe(x,0,[(1.951,.044),(1.971,.048)],lens,10)
    rod((x+s*.213,.11,.814),(x+s*.138,.086,1.645),.021,dark)
    box(x+s*.223,.103,.888,.069,.084,.085,bronze)
    box(x,.251,.24,.227,.075,.386,dark,.024)
    for i in range(5):box(x,.288,.085+.064*i,.197,.037,.032,alloy)
    for j in [-1,1]:
        edge=.095*j
        rod((x+edge,.234,.74),(x+edge,.181,1.372),.017,alloy)
        rod((x+edge,-.234,.74),(x+edge,-.181,1.372),.017,alloy)
    for i in range(3):
        decal(x,.22-i*.0054,.943+i*.056,.115,.023,black)
    box(x,-.242,.335,.206,.1,.251,black,.032)
    for i in (0,1,2):box(x,-.29,.281+i*.063,.158,.03,.032,bronze)
    rod((x+s*.243,.046,.409),(x+s*.295,.046,.409),.079,black,8)
    rod((x+s*.289,.046,.409),(x+s*.305,.046,.409),.057,bronze,8)

# Robot vision gimbal. The lens remains smaller than the collar around it.
rod((0,.117,.444),(0,.248,.444),.205,alloy,12)
active=OPTIC
box(0,-.035,.079,.375,.279,.261,black,.06)
lathe(0,0,[(-.077,.133),(-.012,.192),(.12,.192)],seal,16)
lathe(0,0,[(.066,.198),(.116,.198)],paint,16)
lathe(0,0,[(.119,.178),(.221,.164),(.25,.15)],dark,18)
lathe(0,0,[(.182,.169),(.221,.169)],foil,18)
lathe(0,0,[(.24,.137),(.272,.128),(.272,.109),(.254,.101)],black,18,False)
lathe(0,0,[(.247,.105),(.257,.1),(.264,.064)],lens,16)
lathe(0,0,[(.26,.075),(.266,.057)],teal,14)
lathe(0,0,[(.265,.053),(.271,.042)],black,14)
lathe(0,0,[(.269,.04),(.272,.026)],lens,14)
lathe(-.033,.033,[(.268,.007),(.273,.009)],alloy,7)
for s in (-1,1):rod((.169*s,0,.055),(.204*s,0,.055),.083,bronze,10)
active=BODY

# A single recessed annular drive with ceramic petals and pump conduits.
lathe(0,0,[(-1.704,.339),(-1.612,.37),(-1.338,.366),(-1.298,.407)],dark,20)
lathe(0,0,[(-1.574,.386),(-1.395,.394)],foil,20)
lathe(0,0,[(-1.623,.407),(-1.572,.409)],alloy,20)
lathe(0,0,[(-1.414,.407),(-1.361,.413)],alloy,20)
for j in range(14):
    a=math.tau*j/14;dx,dy=math.cos(a),math.sin(a)
    def pt(r,z):return (dx*r,dy*r,z)
    rod(pt(.402,-1.616),pt(.42,-1.378),.027,dark,5)
    rod(pt(.415,-1.389),pt(.362,-1.272),.032,alloy,5)
lathe(0,0,[(-2.,.447),(-1.927,.447),(-1.727,.353),(-1.654,.351)],alloy,28,False)
lathe(0,0,[(-1.934,.454),(-1.894,.443)],black,28,False)
lathe(0,0,[(-1.987,.403),(-2.,.447)],dark,28,False)
lathe(0,0,[(-1.719,.267),(-1.969,.379),(-1.987,.403)],black,28,False)
lathe(0,0,[(-1.819,.304),(-1.747,.268)],ion,28)
lathe(0,0,[(-1.886,.136),(-1.783,.209)],dark,20)

def tile_texture():
    rng=np.random.default_rng(1029)
    y,x=np.mgrid[:384,:384];du,dv=abs(x%128-63.5),abs(y%128-63.5)
    edge=np.maximum(du,dv)
    darkness=120*np.exp(-((edge-64)/1.48)**2)+16*np.exp(-((edge-64)/8)**2)
    shade=243+np.repeat(np.repeat(rng.normal(0,5,(3,3)),128,axis=0),128,axis=1)-darkness
    shade+=rng.normal(0,4,shade.shape)+18*np.exp(-((edge-60)/.95)**2)
    shade-=58*np.exp(-((du-56)**2+(dv-56)**2)/5)
    data=io.BytesIO()
    Image.fromarray(np.uint8(np.clip(shade,0,255))).save(data,format='PNG')
    return data.getvalue()
def export():
    data=bytearray()
    gl=dict(asset=dict(version='2.0',generator='ORBIT | OR-2'),scenes=[dict(nodes=[0])],scene=0,nodes=[],meshes=[],
            materials=mats,accessors=[],bufferViews=[],textures=[dict(source=0)])
    def view(content):
        while len(data)%4:data.append(0)
        gl['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=len(content)))
        data.extend(content)
        return len(gl['bufferViews'])-1
    gl['images']=[dict(bufferView=view(tile_texture()),mimeType='image/png')]
    def acc(arr):
        val=np.asarray(arr,dtype='<f4')
        assert np.isfinite(val).all()
        dims=['','SCALAR','VEC2','VEC3','VEC4'][val.shape[1]]
        gl['accessors'].append(dict(bufferView=view(val.tobytes()),type=dims,componentType=5126,count=len(val),min=val.min(0).tolist(),max=val.max(0).tolist()))
        return len(gl['accessors'])-1
    triangles=0
    clip=dict(name='Acquisition',channels=[],samplers=[])
    gl['animations']=[clip]
    t=np.linspace(0,6,25)
    axis=acc(t[:,None])
    for node,(name,parts) in enumerate(units.items()):
        gl['nodes'].append(dict(mesh=node,name=name,translation=mounts[name]))
        primitives=[]
        gl['meshes'].append(dict(name=name,primitives=primitives))
        for idx,rows in parts.items():
            arr=np.asarray(rows);triangles+=len(arr)//3
            attrs=dict(POSITION=acc(arr[:,:3]),NORMAL=acc(arr[:,3:6]))
            if 'baseColorTexture' in mats[idx]['pbrMetallicRoughness']:attrs['TEXCOORD_0']=acc(arr[:,6:])
            primitives.append(dict(attributes=attrs,material=idx))
        if node==0:
            gl['nodes'][0]['children']=list(range(1,len(units)))
            continue
        ang=t*math.pi/3;z=np.zeros_like(ang)
        if name==OPTIC:
            a=.22*np.sin(ang)*np.cos(ang*2)
            q=np.column_stack((z,np.sin(a/2),z,np.cos(a/2)))
        else:
            a=(.68+.153*np.cos(ang))*(1 if name.endswith('R') else -1)
            q=np.column_stack((z,z,np.sin(a/2),np.cos(a/2)))
        gl['nodes'][node]['rotation']=q[0].tolist()
        clip['channels'].append(dict(sampler=node-1,target=dict(node=node,path='rotation')))
        clip['samplers'].append(dict(input=axis,output=acc(q),interpolation='LINEAR'))
    gl['buffers']=[dict(byteLength=len(data))]
    metadata=json.dumps(gl,separators=(',',':')).encode()
    metadata+=b' '*((-len(metadata))%4)
    out=struct.pack('<4s4I',b'glTF',2,len(metadata)+len(data)+28,len(metadata),0x4e4f534a)+metadata+struct.pack('<2I',len(data),0x004e4942)+data
    assert triangles<6000
    print(triangles,'triangles,',len(out),'bytes')
    assert len(out)<1000000
    folder=Path(__file__).resolve().parent.parent/'models'
    folder.mkdir(exist_ok=True)
    (folder/'Outrider.glb').write_bytes(out)

if __name__=='__main__':export()
