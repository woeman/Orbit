"""ORBIT • A Second Signal    /    40 seconds    /    120 bpm

An original synthesizer cue in D minor. The A-D-F-E figure from A Signal
Through the Ice returns in a shorter metre. Runs with NumPy and SciPy.
Run 'python3 src/score.py' from b5, or give a destination WAV path.
"""
import sys
from pathlib import Path
import numpy as np
import scipy.ndimage as nd
import scipy.signal as sp
from scipy.io import wavfile

R = 48000
N = 40 * R
rng = np.random.default_rng(198205)
def time(d): return np.arange(round(R*d))/R
T = time(40)
def bus(): return np.zeros((N,2), dtype=np.float32)
def sine(x): return np.sin(2*np.pi*x)
def note(n): return 440.*2**((n-69)/12)
def ease(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)
def arc(t,a,r):
    return ease(t/a)*ease((t[-1]-t)/r)
def low(x,f): return sp.sosfilt(sp.butter(2,f,fs=R,output='sos'),x,axis=0)
def high(x,f): return sp.sosfilt(sp.butter(2,f,fs=R,output='sos',btype='highpass'),x,axis=0)
def band(x,f,F): return low(high(x,f),F)
def colour(t,f,F):
    n=band(rng.standard_normal(len(t)),f,F)
    return n/np.std(n)
def send(bus,start,source,pan=0.0):
    pos=round(R*start)
    l=max(-pos,0)
    u=min(N-pos,len(source))
    if l>=u:return
    sel=slice(pos+l,pos+u)
    if np.ndim(pan)>0:pan=np.clip(pan[l:u],-.99,.99)
    bus[sel,0]+=np.sqrt(1-pan)*source[l:u]
    bus[sel,1]+=np.sqrt(1+pan)*source[l:u]
def db(x): return np.power(10.,np.asarray(x)/20.)
def space(x,rt,pre=0.023,lf=205,hf=5900):
    # Diffuse two-channel plate with four early reflections.
    out=bus()
    t=time(rt*1.16)
    for i in range(2):
        h=rng.standard_normal(len(t))*np.exp(-6.9*t/rt)*ease(t/.045)
        h/=np.linalg.norm(h)
        for a,g in [(.008,.17),(.017,-.14),(.035,.18),(.059,.16)]:
            h[round(R*a*rng.uniform(.94,1.16))]+=g
        j=round(pre*R)
        out[j:,i]=sp.oaconvolve(x[:,i]*.82+x[:,1-i]*.18,h.astype(np.float32))[:N-j]
    return band(out,lf,hf)
def delay(x,d=.375,g=.35):
    out=bus()
    for k in range(1,6):
        j=round(k*d*R)
        out[j:]+=g**k*(x[:-j,::-1] if k%2 else x[:-j,:])
    return band(out,310,4400)
def report(title,x):
    print(f'{title:18s}   RMS {20*np.log10(np.std(x)):5.1f} dB   peak {20*np.log10(np.max(np.abs(x))):5.1f} dB',flush=True)

pad,bass,keys,seq,perc,gate,fx,glass,sub=[bus() for i in range(9)]
# Root, voicing and sequence. The harmony accelerates as the crossing starts.
harmony=[
 (0,38,[50,57,60,65,76],[50,57,62,64,65,69,72,76]),
 (2,34,[50,53,57,60,69],[46,53,57,60,62,65,69,72]),
 (4,33,[48,53,57,64,72],[45,53,57,60,64,65,69,72]),
 (6,31,[46,50,53,57,62],[43,50,55,57,58,62,65,69]),
 (8,29,[48,50,57,62,64],[41,48,53,57,60,62,64,69]),
 (10,33,[45,52,55,62,64],[45,52,55,57,62,64,67,69]),
 (11,33,[45,52,55,61,64],[45,52,55,57,61,64,67,69]),
 (12,38,[45,50,53,57,64],[38,45,50,52,53,57,60,64]),
 (14,38,[46,51,55,57,62],[38,46,51,55,57,58,62,63]),
 (16,38,[45,50,53,61,62],[38,45,50,53,57,61,62,65]),
 (18,31,[46,50,53,57,61],[43,46,50,53,57,58,61,65]),
 (20,33,[46,52,55,61,64],[45,46,52,55,58,61,64,69]),
 (22,33,[45,52,55,62,64],[45,52,55,57,62,64,67,69]),
 (23,33,[45,52,55,61,64],[45,52,55,57,61,64,67,69]),
 (24,34,[50,53,57,60,65],[46,53,57,60,62,65,69,74]),
 (26,36,[48,55,60,62,64],[48,55,60,62,64,67,72,74]),
 (28,38,[50,53,57,60,64],[50,57,60,62,64,65,69,74]),
 (30,33,[48,53,57,64,67],[45,53,57,60,64,67,69,72]),
 (32,31,[46,50,53,57,62],[43,50,55,57,58,62,65,69]),
 (34,33,[45,52,55,62,64],[45,52,55,57,62,64,67,69]),
 (35,33,[45,52,55,61,64],[45,52,55,57,61,64,67,69]),
 (36.5,38,[50,53,57,64,69],[50,57,62,65,69,76,81,86]),
 (40,None,[],[])]
# A slow string machine. Oscillators have independent phase offsets and flutter.
def strings(at,d,n,g,pan):
    t=time(d+1.27)
    w=note(n)*(t+.00066*sine(t*rng.uniform(.14,.39)+rng.random())+.000037*sine(t*4.18+rng.random()))+rng.random()
    airy=(.43+.2*sine(.119*t+rng.random())+.235*ease(t/1.43))
    y=sine(w)
    for k,fac in [(2,.58),(3,.42),(4,.31),(5,.223),(6,.16),(7,.125),(8,.081),(9,.06),(11,.044)]:
        y+=airy*fac*sine(w*k+.05)
    send(pad,at-.29+rng.uniform(-.08,.08),g*y*arc(t,rng.uniform(.48,.99),1.15),pan)
def arp(at,n,g,pan,hold=.09):
    t=time(.48)
    p=t*note(n)+.035*(1-np.exp(-t/.008))
    w=sine(p)+.28*sine(2*p+.08)+(.39*sine(3*p)+.15*sine(4*p)+.21*sine(5*p))*np.exp(-t/.039)
    send(seq,at,g*w*arc(t,.006,.145)*np.exp(-t/hold),pan)
for k,(start,root,voices,notes) in enumerate(harmony[:-1]):
    d=harmony[k+1][0]-start
    dark=12<=start<24
    run=24<=start<36.5
    power=.75 if dark else (1.07 if run else .935)
    for j,n in enumerate(voices):
        pan=(-1)**j*rng.uniform(.33,.81)
        v=.048*power*(1 if j<4 else .68)
        for offset,p in [(-.095,pan),(.11,-pan),(.0,pan*.22)]:
            strings(start,d,n+offset,v,p)
    t=time(d+.32)
    p=t*note(root)+.052*sine(t*.31)
    w=sine(p)+.32*sine(2*p)+(.099+.085*np.exp(-t/.28))*sine(3*p)+.053*sine(5*p)
    send(bass,start,w*arc(t,.049,.45)*(.202 if run else .23))
    if dark and start<22:
        # The parasite reverses the arpeggiator and interrupts its timing.
        for j in (0,1,2,6):
            arp(start+j*.227,notes[[5,2,1,6,1,2,0][j]],.054,.39*(-1)**j,.071)
    elif start!=36.5:
        step=.125 if start>=22 else .25
        pat=[0,3,2,4,1,5,3,4,0,2,4,1,6,5,3,4]
        for j in range(round(d/step)):
            if start==0 and j in [0,2,4,6]:continue
            if start==35 and j>9:continue
            vol=np.interp(start+j*step,[0,5,10,12,22,24,27,32,35,36.5],[.057,.083,.106,.085,.085,.148,.135,.155,.175,.18])
            arp(start+j*step,notes[pat[j%16]],vol*[1,.62,.76,.69][j%4],sine(j*.155+k*.24)*.43,.066 if step<.2 else .105)
        if run:
            for j in range(round(d*4)):
                if start==35 and j>4:continue
                t=time(.35)
                p=t*note(root+[0,12,0,0,12,0,7,0][j%8])
                y=sine(p)+.39*sine(2*p)+.18*sine(3*p)+.087*sine(4*p)
                send(bass,start+j*.25,y*arc(t,.006,.18)*.155*np.exp(-t/.15))
    else:
        for j,n in enumerate(notes):
            arp(start+.08+j*.161,n,.23*(1-.055*j),sine(.14*j)*.49,.18)
# The answering keyboard has a short-lived FM edge and a soft, wandering centre.
def chime(at,n,h,g=1,p=0,reed=False):
    t=time(h+1.55)
    z=note(n)*t+.02*sine(t*4.8)*ease(t/.66)+.00013*note(n)*sine(t*.71)
    bell=.134*np.exp(-t/.063)+.049*np.exp(-t/.57)
    if reed:bell*=.47
    y=sine(z+bell*sine(2.003*z))+.38*sine(.9973*z-.112)
    y+=.225*sine(2*z+.09)*np.exp(-t/1.28)+.116*sine(z*3.011)*np.exp(-t/.38)
    if reed:y+=.18*sine(2.004*z)+.108*sine(3.002*z)+.056*sine(5.012*z)
    e=arc(t,.063 if reed else .011,1.55)*(.235+.765*np.exp(-t/(1.6 if reed else 1.02)))
    send(keys,at,g*.145*y*e,p)
for start,sc in [(0,1),(24,1.08)]:
    for j,(a,n,d,g) in enumerate([(.19,69,.33,.79),(.69,74,.88,1.07),(1.44,77,.35,.84),(1.94,76,.48,.96),(2.94,72,.69,.84),(3.69,69,.69,.73)]):
        chime(start+a,n,d,g*sc,(-1)**j*.092,start==24)
for a,n,h,g in [(4.52,65,.38,.69),(5.02,69,.41,.81),(5.76,72,.24,.66),(6.18,74,1,.94),(7.29,70,.45,.72),(8.25,69,.33,.51),(8.72,65,.44,.71),(9.25,62,.45,.61),(10.23,64,1.28,.8),(11.71,73,.23,.46),(12.21,74,.38,.52),(13.19,69,.39,.42),(14.62,63,.56,.4),(16.28,62,.83,.56),(18.19,61,1.16,.36),(19.73,62,.51,.33),(21.67,64,.65,.47),(23.48,69,.43,.54)]:
    chime(a,n,h,g,-.134)
for a,n,h,g in [(28,74,.88,1),(29.01,69,.6,.78),(29.76,72,.25,.67),(30.12,76,.72,.94),(31.14,79,.31,.76),(31.58,81,.45,.8),(32.19,77,.39,.89),(32.72,74,.78,.87),(33.7,70,.33,.78),(34.2,69,.48,.82),(34.77,74,.33,.75),(35.25,76,.51,.78),(35.86,73,.39,.67),(36.5,74,1.85,1.11)]:
    chime(a,n,h,g,-.05,True)
for at,n in [(.72,86),(5.08,81),(8.71,77),(10.83,76),(25.46,89),(29.79,84),(31.61,93),(35.3,88),(36.51,81),(37.79,86)]:
    chime(at,n,.76,.21,rng.uniform(-.58,.58))
print('Voices ready',flush=True)
# Electronic percussion
def kick(at,g):
    t=time(.86)
    p=49*t+1.48*(1-np.exp(-t/.023))+.51*(1-np.exp(-t/.11))
    x=np.exp(-t/.15)*(sine(p)+.22*sine(2*p)*np.exp(-t/.1))
    send(perc,at,g*arc(t,.0025,.14)*(x+.09*colour(t,940,3200)*np.exp(-t/.009)))
def snare(at,g):
    t=time(.57)
    p=t*173+.45*(1-np.exp(-t/.042))
    y=.86*sine(p)*np.exp(-t/.078)+.35*sine(1.54*p)*np.exp(-t/.062)
    y+=.63*colour(t,1100,7200)*np.exp(-t/.083)+.35*colour(t,270,3300)*np.exp(-t/.185)
    send(gate,at,y*g*arc(t,.002,.22))
def hat(at,g,pan,o=.024):
    t=time(.28)
    x=.7*colour(t,6600,11100)+.26*sine(t*8234)*sine(1631*t)
    send(perc,at,g*x*arc(t,.002,.1)*np.exp(-t/o),pan)
for start in [0,2,4,6,8,10,12,16,18,20,22,23]:
    kick(start,.355 if start!=12 else .468)
    if 2<=start<12:
        for j in (1,3,5,7):hat(start+j*.25,.023,.27*(-1)**(j//2))
for j in range(25):
    at=24+j*.5
    if j%4 in (0,2) or j in (7,15,19,23):kick(at,.64)
    if j in (4,10,18,22):kick(at+.252,.33)
    if j%2==1:snare(at+.012,.255)
    hat(at,.032,-.32)
    if j<24:hat(at+.25,.055,(-1)**j*.38,.04 if j%4==3 else .023)
kick(36.5,.61)
# Sound design follows the change of scale. High-mid transients get room.
def impact(at,g,root):
    t=time(2.75)
    p=t*root+1.04*(1-np.exp(-t/.123))
    y=(sine(p)+.29*sine(2*p)+.085*colour(t,45,240))*np.exp(-t/.58)
    send(sub,at,g*y*arc(t,.018,.86))
def swish(at,d,g,f,F,reverse=False):
    t=time(d)
    for p in (-.64,.64):
        y=colour(t,f,F)*arc(t,d*.69,d*.35)**2
        send(fx,at-d*.67,g*y[::-1] if reverse else g*y,p)
for at,hz,gain in [(0,36.7,.204),(6,49,.174),(12,36.7,.24),(18,49,.25),(24,58.3,.265),(28,36.7,.185),(36.5,36.7,.322)]:
    impact(at,gain,hz)
    swish(at,2.23,.022,417,8100)
    swish(at,.88,.046,100,855)
    t=time(2.25)
    for p in (-.7,.7):send(fx,at,.021*colour(t,4400,12500)*np.exp(-t/.49)*arc(t,.054,.96),p)
def vent(at,d,g,dir):
    t=time(d)
    drift=dir*.73*sine((t/d-.5)*.44)
    env=arc(t,d*.306,d*.352)
    turbine=sine(118*t+38*t**2/d+.061*sine(t*2.97))
    for side in (-1,1):
        body=np.tanh(.85*colour(t,61,320)+.47*colour(t,186,1640))
        hiss=colour(t,1900,7200)
        flutter=1+.061*sine(18.7*t)+.153*sine(6.87*t+side*.13)
        y=(.144*body+.027*hiss+.039*turbine)*env*flutter
        send(fx,at,g*y,drift+side*.19)
    swish(at+.21,.48,.064,530,3800)
    swish(at+d-.39,.96,.045,130,1150)
vent(2.39,2.34,.93,-1)
vent(30.91,3.37,1.05,1)
def latch(at,rate,g,pan):
    t=time(.2)
    y=.48*colour(t,1590,6140)*np.exp(-t/.008)+.35*colour(t,405,2905)*np.exp(-t/.032)
    for k,f in enumerate([1350,4310,2230,685,474]):
        y+=.42*sine(t*f*rate)*np.exp(-t/(.014+k*.006))
    send(fx,at,g*y*arc(t,.0009,.07),pan)
# Fold-out screw drive with a ratcheting gear and optical acquisition.
for a,d,r,p in [(6.26,1.63,1,-.21),(8.48,1.34,.79,.39),(10.84,.96,1.23,-.25)]:
    t=time(d)
    env=arc(t,.125,.225)
    f=r*(245+180*arc(t,.192,.417)+10.4*sine(5.18*t))
    z=np.cumsum(f)/R
    y=.03*sine(z)+.019*sine(z*2.88)+.024*colour(t,584,3240)
    send(fx,a,y*env*(.79+.21*sine(t*17)),p)
    for j in range(int(d/.079)):
        latch(a+j*.079,1.6,.021,p)
    latch(a,.61,.135,p)
    latch(a+d-.083,.56,.163,p)
    latch(a+d-.034,.82,.074,-p)
def beacon(at,n,g,pan,warp=0):
    t=time(1.34)
    p=note(n)*t+warp*t*t+.18*(1-np.exp(-t/.0023))
    y=(sine(p)+.37*sine(1.998*p+.02)+.14*sine(3.011*p))*np.exp(-t/.31)
    send(glass,at,y*g*arc(t,.006,.59),pan)
for a,n,g,p in [(8.03,86,.091,.2),(8.13,93,.053,-.18),(9.97,88,.065,.3),(10.13,81,.061,-.21),(27.97,81,.135,-.55),(28.11,86,.108,.53),(28.24,93,.053,.1)]:
    beacon(a,n,g,p)
# The Tick moves in uneven clusters. A light scrape precedes each pincer.
for a,p,k in [(12.28,-.45,3),(12.93,.22,5),(13.81,-.35,2),(14.51,.53,7),(15.69,-.09,4),(16.56,-.58,6),(17.01,.5,10)]:
    for j in range(k):
        o=j*.039+rng.uniform(-.011,.011)
        t=time(.086)
        f=rng.uniform(590,1530)
        y=np.exp(-t/.019)*(.12*sine(f*t+27*sine(2*t))+.45*sine(f*2.19*t-3120*t*t)+.62*colour(t,1160,4850))
        send(fx,a+o,rng.uniform(.073,.133)*y*arc(t,.001,.045),p+.11*sine(j*.3))
    swish(a+.122,.495,.021,2600,9700)
    latch(a+.011,.315,.121,p)
swish(17.42,.85,.078,280,2200)
# A vast membrane opens. The sliding resonances separate and resolve into a signal.
t=time(5.86)
for s in (-1,1):
    freq=110*(1+.04*s*ease(t/2.44)*ease((5.7-t)/2.1)+.29*ease(t/2.51))
    phase=np.cumsum(freq)/R
    buzz=.055*sine(phase+.25*sine(2*phase))+.037*sine(phase*3.027+.022*sine(t*19.2))
    friction=.039*colour(t,129,873)+.019*colour(t,1720,4850)
    y=(buzz+friction)*arc(t,2.72,3.15)*(1+.17*sine(2.44*t)+.053*sine(20.8*t))
    send(fx,17.94,y,s*.68)
for at,g in [(20.99,.88),(21.74,.93),(22.49,.81),(34.05,.87),(34.79,.93),(35.53,1)]:
    t=time(.84)
    p=220*t+44*(1-np.exp(-t/.13))
    y=.118*sine(p+.24*sine(1.49*p))+.049*sine(p*3.01)+.022*colour(t,510,2100)
    send(glass,at,y*g*arc(t,.027,.39)*np.exp(-t/.225),.58*sine(t*1.2-.18))
    beacon(at+.1,88,.067*g,.34,17.0)
    beacon(at+.21,81,.047*g,-.53,-5)
    impact(at,.156*g,55)
for a in [25.,26.,27.]:latch(a,.72,.051,sine(.3*a)*.4)
# A faint, warm noise floor follows the board.
for p in (-.82,.82):
    send(fx,0,.0032*colour(T,1900,9950),p)
print('Effects ready',flush=True)
pad=band(pad,109,5250)
pad+=.48*space(pad,4.1)
keys=high(keys,152)
keys+=delay(keys,g=.334)
keys+=.53*space(keys,3.53,.036)
seq+=delay(seq,g=.359)
seq+=.28*space(seq,2.46)
glass+=delay(glass,d=.1875,g=.29)
glass+=.69*space(glass,4.2)
fx+=.24*space(fx,1.97)
gate+=.79*space(gate,.96,.014,470,6300)
for tag,b in [('Strings',pad),('Keyboard',keys),('Sequence',seq),('Bass',bass),('Percussion',perc+gate),('Foley',fx),('Signals',glass),('Sub',sub)]:
    report(tag,b)
mix=.83*pad+.96*keys+seq+.92*gate
mix*=(1-.106*np.exp(-np.mod(T,.5)/.126)*ease((T-23.5)/.55)*ease((36.58-T)/.1))[:,None]
mix+=perc*.835+low(bass,1750)*.92+fx*.89+glass*.96+sub
mix=high(mix,26)
# A restrained stereo widening, gentle programme compressor and tape softening.
mix+=.167*(mix-mix.mean(axis=1,keepdims=True))
energy=nd.uniform_filter1d(np.mean(mix**2,axis=1),round(.52*R))
mix*=np.clip((.235/np.maximum(.013,np.sqrt(energy)))**.44,.67,1.18)[:,None]
mix=np.tanh(mix*1.033)
mix*=arc(T,.123,2.32)[:,None]
# Broad dynamics, with the release on the final D major second allowed to decay.
contour=np.interp(T,[0,2,4,7,10,11.7,12,14,16,17.4,18,20,22,23.5,24,27,28.5,31,34,35.9,36.5,39.5],
                  [-1.1,-1,-.6,-1.05,-1.1,-1.48,-1.3,-1.9,-1.9,-.5,-1.45,-1.52,-.67,-.24,.35,.5,.5,.91,.76,.37,1.0,.1])
mix*=db(contour)[:,None]
mix*=db(-17.98)/np.std(mix)
peak=nd.maximum_filter1d(np.max(np.abs(mix),axis=1),round(.029*R))
gain=nd.uniform_filter1d(np.minimum(1,.83/np.maximum(peak,.001)),round(.021*R))
mix*=gain[:,None]
report('Stereo master',mix)
print('Worst limiter gain',round(20*np.log10(gain.min()),2),'dB')
print('L/R correlation',np.corrcoef(mix.T)[0,1])
assert mix.shape==(40*R,2) and np.isfinite(mix).all() and np.max(abs(mix))<.89
dest=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'proof'/'score.wav'
dest.parent.mkdir(parents=True,exist_ok=True)
wavfile.write(dest,R,np.rint(mix*32767).astype('<i2'))
