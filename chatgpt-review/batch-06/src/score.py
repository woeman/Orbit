"""ORBIT 06  /  Cast Off
Original electronic score and effects, 62 seconds, 120 BPM, D minor to D major.
Run with Python 3, NumPy and SciPy. No sample library is required.
Pass an optional output WAV path. By default this writes proof/score.wav.
"""
import sys
from pathlib import Path
import numpy as np
from scipy import signal as sp, ndimage as nd
from scipy.io import wavfile

R = 48000
N = 62*R
rng = np.random.default_rng(198606)
def clock(d): return np.arange(round(d*R),dtype=np.float64)/R
def osc(t): return np.sin(2*np.pi*t)
def glide(f): return np.cumsum(f)/R
def hz(k): return 440.*2**((k-69)/12)
def db(a): return 10.**(np.asarray(a)*.05)
def ease(a):
    z = np.clip(a,0,1)
    return z*z*(3-2*z)
def env(t,a,b): return ease(t/a)*ease((t[-1]-t)/b)
def bus(): return np.zeros((N,2),np.float32)
def play(b,x,y,pan=0):
    j=round(x*R)
    v=max(0,-j)
    w=min(len(y),N-j)
    if w<=v:return
    if np.ndim(pan): pan=np.clip(pan[v:w],-.99,.99)
    b[j+v:j+w,0]+=y[v:w]*np.sqrt(1-pan)
    b[j+v:j+w,1]+=y[v:w]*np.sqrt(1+pan)
def filt(x,f,kind='lowpass',n=2):
    sos=sp.butter(n,f,btype=kind,fs=R,output='sos')
    return sp.sosfilt(sos,x,axis=0).astype(np.float32)
def band(x,a,b):return filt(x,[a,b],'bandpass')
def noise(t,a,b):
    v=band(rng.standard_normal(len(t)),a,b)
    return v/np.std(v)
def void(x,rt,d=.022,lo=175,hi=6200):
    # Decorrelated plate with a small first-reflection cluster.
    out=bus()
    t=clock(rt*1.14)
    for k in range(2):
        h=rng.standard_normal(len(t))*np.exp(-6.91*t/rt)*ease(t/.038)
        h/=np.linalg.norm(h)
        for j,g in [(.006,.17),(.013,-.22),(.023,.112),(.039,-.105),(.051,.075)]:
            h[round(R*j*rng.uniform(.85,1.18))]+=g
        a=round(R*d)
        out[a:,k]=sp.oaconvolve(x[:,k]*.8+x[:,1-k]*.2,h.astype(np.float32))[:N-a]
    return band(out,lo,hi)
def echo(x,dt=.375,fb=.34):
    out=bus()
    for j in range(1,6):
        a=round(j*R*dt)
        out[a:]+=fb**j*(x[:-a,::-1] if j%2 else x[:-a])
    return band(out,385,4560)
def meter(name,x):
    rms=20*np.log10(x.std())
    peak=20*np.log10(abs(x).max())
    print(f'{name:14s} rms {rms:6.2f} dB    peak {peak:6.2f} dB',flush=True)

T=clock(62)
cloud,lead,arp,bass,drum,gate,fx,sig,low=[bus() for _ in range(9)]
# Each row contains the attack time, bass, string voicing and sequencer strength.
chords=[
  (0,38,[50,57,60,65,76],.23),      # Dm9
  (2,33,[50,57,60,65,72],.49),
  (4,34,[50,53,57,60,69],.69),
  (6,31,[46,50,53,57,62],.7),
  (8,33,[48,53,57,64,72],.69),
  (10,33,[45,52,55,62,64],.8),
  (11,33,[45,52,55,61,64],.57),
  (12,38,[50,57,60,65,76],.84),
  (14,36,[48,53,57,64,69],.85),
  (16,31,[46,50,53,57,62],.92),
  (18,33,[45,52,55,62,64],1.),
  (19,33,[45,52,55,61,64],.93),
  (20,34,[50,53,57,62,72],.92),
  (22,38,[45,50,53,58,63],0),      # the pad freezes
  (24,38,[46,51,54,62,69],0),
  (26,33,[45,52,55,58,64],.17),
  (27,33,[45,52,55,61,70],.34),
  (28,38,[50,57,60,65,76],1.0),
  (30,36,[48,53,57,64,69],.96),
  (32,34,[50,53,57,60,69],.98),
  (34,31,[46,50,53,57,62],1.02),
  (36,29,[45,50,57,60,64],1.07),
  (38,40,[46,50,55,62,65],.93),
  (39,33,[45,52,55,61,70],.36),
  (40,38,[45,50,53,57,63],.19),
  (42,38,[46,50,53,61,64],0),
  (42.5,27,[46,51,54,62,65],0),
  (45,33,[45,52,55,62,64],.65),
  (46,34,[50,53,57,60,69],.82),
  (48,36,[48,52,55,62,69],.98),
  (50,31,[46,50,53,57,62],1.04),
  (52,33,[45,52,55,62,64],1.09),
  (54,33,[45,52,55,61,64],1.15),
  (55,38,[50,57,61,66,76],0),      # major third, first light
  (57,31,[47,50,54,57,62],.51),
  (59,38,[50,57,62,66,76],.21),
  (62,0,[],0)]
def ribbon(a,d,k,g,p,det):
    t=clock(d+1.37)
    f=hz(k+det)
    z=f*(t+.00055*osc(t*rng.uniform(.19,.42)+rng.random())+.000034*osc(t*4.32+rng.random()))+rng.random()
    open_=.59+.28*osc(t*.218+rng.random())+.09*ease(t/.4)
    y=osc(z)
    for j,b in [(2,.65),(3,.384),(4,.29),(5,.23),(6,.18),(7,.129),(8,.095),(9,.065),(10,.048),(12,.03)]:
        y+=b*osc(j*z-.032)*open_
    play(cloud,a-.295+rng.uniform(-.07,.07),g*y*env(t,.52 if a in (28,55) else rng.uniform(.65,1.05),1.22),p)
def pluck(a,k,g,p):
    t=clock(.427)
    z=hz(k)*t+.022*(1-np.exp(-t/.0062))
    b=np.exp(-t/.041)
    y=osc(z+.088*b*osc(z*2.01))+.32*osc(2*z+.05)+.185*osc(3*z)*b+.18*osc(4*z)*b+.083*osc(6*z)*b
    play(arp,a,y*g*np.exp(-t/.091)*env(t,.0038,.18),p)
def bounce(a,k,g,h):
    t=clock(h+.119)
    z=t*hz(k)+.1*(1-np.exp(-t/.012))
    b=np.exp(-t/.065)
    y=osc(z)+.46*osc(z*2-.03)+.24*osc(z*3-.04)+.13*osc(4*z)
    y+=b*(.2*osc(z*5)+.157*osc(z*6)+.128*osc(z*7)+.09*osc(z*8))
    play(bass,a,g*np.tanh(y*1.03)*env(t,.006,.12)*(.43+.57*np.exp(-t/.136)))
for j,(a,root,voicing,strength) in enumerate(chords[:-1]):
    d=chords[j+1][0]-a
    black=(22<=a<28 or 39<=a<45)
    for m,k in enumerate(voicing):
        p=(-1)**m*rng.uniform(.38,.77)
        g=.046*(.68 if m==4 else 1.)*(.66 if black else 1.11 if a>=55 else .94)
        for l,r in [(.114,p),(-.09,-p),(0.,.35*p)]:ribbon(a,d,k,g,r,l)
    t=clock(d+.465)
    z=t*hz(root)+.026*osc(t*.508)
    y=osc(z)+.327*osc(2*z)+.12*osc(3*z)+.051*osc(5*z)
    play(bass,a,y*env(t,.041,.36)*(.226 if black or a>=55 else .139))
    if a in (22,24,40,42,42.5,55):continue
    steps=round(8*d)
    pattern=[0,2,3,5,1,4,3,2,1,3,5,4,0,2,4,6]
    voices=[root+12]+voicing[:4]+[voicing[1]+12,voicing[2]+12]
    for beat in range(steps):
        if a in (54,38,11,27) and beat>=6:break
        if a==59 and beat>=7:break
        if a<16 and beat%2==1 and beat!=11:continue
        if a in (26,27,39,57,59) and beat%2:continue
        tone=voices[pattern[beat%16]]
        vol=[.91,.47,.76,.55,.63,.98,.41,.61][beat%8]
        pluck(a+beat*.125+(beat%2)*.005,tone,vol*.123*strength,.48*osc(.153*beat+j*.19))
    if 2<=a<55 and a not in (26,27,39):
        for b,up,hold,g in [(0,0,.23,1),(3,12,.087,.77),(4,0,.1,.86),(6,0,.19,.75),(8,0,.24,1),(11,7,.094,.68),(12,0,.142,.85),(14,12,.083,.7),(15,0,.08,.6)]:
            if b>=steps or (a in (54,38,11) and b>=6):continue
            bounce(a+b*.125,root+up,g*.236*min(strength+.3,1.),hold)
# The keyboard bends upwards into a bright fifth while a slower voice rolls under it.
def solo(a,k,d,g,p=.0,brass=False,scoop=0.):
    t=clock(d+.69)
    f=hz(k)
    z=f*(t+.00018*osc(.59*t)+.000087*osc(4.96*t)*ease(t/.26)-scoop*.0018*(1-np.exp(-t/.038)))
    bloom=.44+.52*ease(t/.115) if brass else .19+.81*np.exp(-t/.095)
    y=osc(z+.07*np.exp(-t/.084)*osc(2*z))+.44*osc(z*.996-.038)
    y+=bloom*(.44*osc(2*z-.093)+.246*osc(3.004*z)+.138*osc(4*z)+.096*osc(5*z)+.077*osc(6*z))
    gain=env(t,.048 if brass else .009,.67)*(.35+.65*np.exp(-t/(1.22 if brass else .57)))
    play(lead,a,.151*g*y*gain,p)
    if brass:
        y=osc(z*.501+.085)+.126*osc(z*1.501)
        play(lead,a+.009,.095*g*y*gain,-p-.09)
hook=[(0,69,.24,.83),(.38,74,.54,1.0),(1.13,76,.24,.82),(1.5,77,.37,.92),
      (2.24,76,.3,.86),(2.62,72,.44,.8),(3.37,69,.32,.74),(4.0,65,.5,1),(4.75,69,.4,.88),(5.38,72,.36,.79)]
for a,amp in [(0,.75),(12,.86),(28,1.)]:
    for j,(off,k,h,g) in enumerate(hook):
        if a==12 and off>=4:k=[67,70,74][j-7]
        solo(a+off+.04,k,h,g*amp,.12*(-1)**j,a==28,.83 if j in (1,3,5,8) else .08)
for a,k,d,g in [(6.03,70,.43,.81),(6.77,74,.84,.89),(7.74,69,.29,.67),(8.38,72,.54,.77),(9.12,65,.54,.72),(10.02,64,.71,.87),(11.13,61,.33,.69),
                (18.03,76,.71,.88),(19.11,73,.54,.79),(20.,74,1.36,.92),(21.4,69,.26,.52),
                (23.04,63,1.12,.34),(25.22,62,.94,.32),(27.11,61,.4,.56),
                (34,74,.51,.98),(34.76,70,.39,.91),(35.38,69,.33,.77),(36,65,.46,1),(36.74,69,.39,.93),(37.38,72,.34,.89),
                (38.,70,.37,.86),(38.39,67,.36,.83),(39.11,64,.85,.61),(40.38,62,.54,.36),(41.38,63,.57,.36),
                (45.11,64,.28,.61),(45.49,69,.31,.72),(46.02,74,.64,.83),(47.13,77,.28,.86),(47.52,76,.29,.75),(48.24,72,.39,.83),
                (48.74,76,.41,.91),(49.37,79,.26,.86),(50.,77,.51,.99),(50.76,74,.42,.96),(51.38,70,.28,.79),
                (52.,69,.31,.94),(52.39,74,.48,1.06),(53.13,76,.26,.92),(53.48,79,.42,.8),(54.09,73,.39,.95),
                (55.04,74,1.46,1.06),(55.8,78,.73,.72),(56.45,81,.76,.72),(57.47,79,.47,.72),(58.14,74,.54,.72),(59.13,69,.6,.49)]:
    solo(a,k,d,g,-.103,34<=a<39 or 46<=a<59, .79)
for a,k in [(.44,86),(2.28,88),(5.42,84),(12.44,86),(15.39,81),(18,88),(20.01,86),(28.47,86),(32.8,81),(40.4,74),(47.14,89),(51.4,82),(55.79,90),(56.46,93),(59.1,81)]:
    solo(a,k,.65,.192,rng.uniform(-.45,.45))
for j,k in enumerate([50,57,61,66,69,74,78,81,86]):
    pluck(55+j*.111,k,.182*(1-.048*j),.52*osc(j*.174))
print('Harmony and voices ready',flush=True)

# Twin-headed electronic drum voices and a gated plate.
def kick(a,g):
    t=clock(.68)
    z=t*49.5+1.92*(1-np.exp(-t/.022))+.57*(1-np.exp(-t/.124))
    y=osc(z)+.19*osc(2*z)*np.exp(-t/.056)+.12*noise(t,1120,4360)*np.exp(-t/.007)
    play(drum,a,y*g*np.exp(-t/.129)*env(t,.0019,.2))
def snare(a,g):
    t=clock(.51)
    z=178*t+1.47*(1-np.exp(-t/.027))
    v=(.89*osc(z)+.38*osc(1.55*z))*np.exp(-t/.063)
    v+=.63*noise(t,1470,8120)*np.exp(-t/.081)+.45*noise(t,420,2670)*np.exp(-t/.124)
    for o in (0.,.011,.016):
        y=clock(.11)
        play(gate,a+o,g*.295*noise(y,1300,4510)*np.exp(-y/.019)*env(y,.001,.034),rng.uniform(-.26,.26))
    play(gate,a,g*v*env(t,.002,.198))
def tom(a,hz,g,p):
    t=clock(.69)
    z=t*hz+4.1*(1-np.exp(-t/.044))
    v=osc(z)+.52*osc(1.012*z+.04)+.27*osc(2.008*z)*np.exp(-t/.091)
    v+=.29*noise(t,380,2320)*np.exp(-t/.015)
    play(gate,a,v*g*np.exp(-t/.157)*env(t,.003,.17),p)
def hat(a,g,p,d=.028):
    t=clock(.34)
    y=.63*noise(t,7500,12900)+.37*osc(7421*t)*osc(2448*t)+.22*osc(10810*t)*osc(1583*t)
    play(drum,a,y*g*np.exp(-t/d)*env(t,.0016,.105),p)
for a in [0,2,4,6,8,10,12,14,16,18,20,22,24,26,27,28,30,32,34,36,38,39,40,42.5,45,46,48,50,52,54,55,57,59]:
    energy=np.interp(a,[0,6,12,16,22,24,28,34,39,40,42.5,45,50,55,57,59],[.52,.68,.77,.81,.64,.39,1.,1.07,.68,.42,.64,.74,.98,1.02,.54,.3])
    kick(a,.57*energy)
    if a in (22,24,26,27,39,40,42.5,55,57,59):continue
    duration=1 if a in (38,45,54) else 2
    if a>=4:
        for j in range(duration*4):
            if a==54 and j>=2:break
            p=.24*(-1)**(j//2)
            hat(a+.25*j+.004*(j%2),energy*(.057 if j%2 else .027),p,.069 if j%4==3 else .028)
    if a>=8 and duration>1:
        kick(a+(.997 if a>=28 else .748),.52*energy)
        if a in (28,32,36,48,52):kick(a+.753,.308*energy)
        if a in (16,30,34,50):kick(a+1.757,.39*energy)
    if a in (8,10,12,14,16,18,20):snare(a+1.01,.125*energy)
    if a>=28:
        for k in range(duration):
            if a==54:break
            snare(a+.512+.996*k,.255*energy)
    if a in (28,30,32,34,36,48,50,52):
        for j in (1,5,13,15):hat(a+.125*j+.004,.032,.46*(-1)**j,.018)
for a,k,p,g in [(5.26,156,-.42,.16),(5.5,125,.03,.13),(5.77,98,.45,.19),
                (15.27,148,-.28,.18),(15.63,116,.19,.19),(15.76,97,.34,.23),
                (27.26,175,-.5,.23),(27.49,163,-.26,.18),(27.63,126,.06,.19),(27.76,98,.39,.25),
                (33.29,138,-.29,.225),(33.7,98,.25,.25),(37.26,157,-.19,.19),(37.62,121,.12,.21),(37.78,98,.39,.22),
                (49.25,151,-.43,.21),(49.51,123,.1,.19),(49.75,98,.53,.28),
                (54.13,165,-.27,.2),(54.25,130,.09,.231),(54.38,107,.42,.21)]:
    tom(a,k,g,p)

# The effects are composed against the poses of the craft.
def thud(a,f,g,h=.64,p=0):
    t=clock(4*h)
    z=t*f+1.84*(1-np.exp(-t/.084))
    y=osc(z)+.28*osc(2*z)+.142*noise(t,45,190)*np.exp(-t/.2)
    play(low,a,g*y*np.exp(-t/h)*env(t,.009,h),p)
def air(a,d,g,l,h,p=0,s=.69):
    t=clock(d)
    y=noise(t,l,h)*env(t,d*s,d*(1.-s))**1.52
    play(fx,a-s*d,g*y,p)
def bolt(a,g,ratio=1,p=0):
    t=clock(.42)
    y=.62*noise(t,1370,6440)*np.exp(-t/.0075)+.56*noise(t,432,2500)*np.exp(-t/.024)
    for f,gain,h in [(148,.69,.069),(402,.57,.047),(517,.46,.038),(1381,.31,.034),(2112,.32,.026),(3626,.25,.018)]:
        y+=gain*osc(f*ratio*t)*np.exp(-t/h)
    play(fx,a,g*y*env(t,.0009,.126),p)
def motor(a,d,k,g,p):
    t=clock(d)
    speed=env(t,.23,.35)
    z=glide(k*(.64+.37*speed+.021*osc(t*6.4)+.003*osc(t*55.7)))
    y=.63*osc(z)+.41*osc(2.03*z+.04)+.13*osc(4.68*z)+.58*noise(t,497,3314)
    y*=1+.19*osc(14*t)+.136*osc(34*t)
    play(fx,a,g*y*env(t,.12,.21),p)
    for j in range(round(d*15)):bolt(a+j/15,g*.29,1.61,p)
    bolt(a,.091,.72,p)
    bolt(a+d-.035,.159,.65,p)
    bolt(a+d+.016,.094,1.23,-p)
def ping(a,k,g,p,bend=0):
    t=clock(1.69)
    z=hz(k)*t+bend*t*t+.137*(1-np.exp(-t/.003))
    y=osc(z)+.23*osc(z*2.007)*np.exp(-t/.14)+.105*osc(z*3.045)*np.exp(-t/.091)
    play(sig,a,y*g*env(t,.006,.63)*np.exp(-t/.269),p)
for a,hz0,g in [(0,36.7,.26),(6,49,.166),(12,36.7,.19),(16,49,.22),(22,36.7,.31),(28,36.7,.33),(34,49,.22),
                (39,55,.26),(42.51,38.89,.42),(45,55,.21),(50,49,.22),(55,36.7,.41),(57,49,.164)]:
    thud(a,hz0,g)
    for s in (-1,1):
        air(a,1.72,.019,620,6610,s*.71)
        air(a,.62,.057,119,1010,s*.52)
        t=clock(2.15)
        play(fx,a,.017*noise(t,3800,11300)*env(t,.041,.6)*np.exp(-t/.43),s*.64)
# Freighter's centre cassette and its later emergency release.
for a,ratio in [(.91,1.),(46.,1.28)]:
    for o,r,p in [(0,1.,-.45),(.052,.82,.37),(.302,.74,-.28),(.357,.91,.28)]:
        bolt(a+o,ratio*.21,r,p)
    air(a+.54,.63,.029*ratio,2700,9100,.25,.24)
    thud(a+.32,62,.159*ratio,.23)
motor(1.8,1.65,191,.041,-.25)
motor(4.36,.97,168,.036,.19)
motor(6.66,1.36,269,.045,-.22)
motor(8.04,1.51,382,.046,.26)
air(9.63,.74,.037,1770,9900,.29,.19)
motor(10.59,1.24,248,.032,.17)
for a,n,g,p in [(9.69,81,.094,.26),(12.19,81,.171,-.13),(12.343,86,.126,.37),(12.63,93,.059,.1),
                (14.56,88,.079,-.18),(16.27,81,.083,.44),(20.,86,.097,.17),
                (31.,81,.17,-.57),(31.16,84,.126,.03),(31.34,88,.102,.56),
                (45.17,76,.114,-.34),(45.36,76,.087,.27),(48.57,84,.073,.28),(50.31,86,.068,-.15),
                (54.03,81,.079,.38),(54.26,88,.086,-.18),(54.37,93,.052,.06),(55.27,86,.093,-.28),(57.18,78,.058,.03)]:
    ping(a,n,g,p)
# Short Doppler runs distributed around the listener to suggest passing flight.
def flight(a,d,p0,p1,g,n):
    t=clock(d)
    u=t/d
    f=hz(n)*(1.+.12*np.tanh((.4-u)*10)+.02*osc(t*9+.1))
    z=glide(f)
    arc=env(t,d*.45,d*.61)
    y=(.6*osc(z)+.18*osc(1.994*z)+.75*noise(t,960,4710)+.56*noise(t,320,2040))
    play(fx,a,g*y*arc**1.74,p0+(p1-p0)*ease(u))
for a,d in [(15.97,5.95),(49.61,5.28)]:
    for j in range(36):
        u=j/36.
        s=(-1)**j
        k=[69,74,81,86,62,76][j%6]
        if j>21:k-=2
        flight(a+u*(d-.84)+rng.uniform(-.077,.077),rng.uniform(.64,1.45),-.88*s,.83*s,.018+.013*u,k)
        if j%4==0:ping(a+.23+u*(d-.84),k+12,.032,.61*s,-76)
    for s in (-1,1):
        air(a+d*.29,1.68,.038,550,2440,s*.63)
        air(a+d*.73,1.35,.038,1120,7800,s*.74)
# Parasite shell, wet feeding pad, closing barbs and contact transients.
def pad(a,k,g,p):
    t=clock(2.91)
    z=glide(k*(1-.44*ease(t/1.55)+.057*osc(t*4.1)+.028*osc(t*16.4)))
    y=np.tanh(1.18*osc(z+.44*osc(.52*z))+.55*osc(z*3.15)+.62*noise(t,106,575))
    y+=.29*noise(t,418,1560)+.088*noise(t,2100,5400)
    play(fx,a,g*y*env(t,.52,1.14)*(.7+.19*osc(t*2.76)+.104*osc(6.4*t)),p)
def click(a,g,p):
    t=clock(.114)
    ff=rng.uniform(460,1530)
    z=t*ff+.052*osc(23*t)
    y=.28*osc(z)+.52*osc(1.96*z-1700*t*t)+.72*noise(t,840,6110)
    play(fx,a,y*g*np.exp(-t/.018)*env(t,.001,.042),p)
def wet(a,g,p):
    t=clock(.84)
    z=glide(92+115*np.exp(-t/.024)+12*osc(1.9*t))
    y=(.73*osc(z)+.57*noise(t,120,860)+.29*noise(t,1540,7310))*np.exp(-t/.111)
    play(fx,a,g*y*env(t,.0019,.42),p)
    for j in range(83):
        t=clock(rng.uniform(.029,.127))
        v=rng.uniform(315,1563)
        z=glide(v*(.684+.96*ease(t/.044))+.15*v*osc(26*t))
        y=osc(z+.17*osc(z*1.29))+.29*noise(t,1130,2960)
        play(fx,a+rng.uniform(-.023,.57)**2*1.74,g*rng.uniform(.07,.26)*y*env(t,.003,.051)*np.exp(-t/.043),p+rng.uniform(-.33,.33))
for a,p in [(22.01,-.27),(24.32,.21),(39.61,.43),(42.2,-.21)]:pad(a,123,.139,p)
for a,p,jmax in [(22.47,-.32,4),(23.12,.34,7),(23.91,-.31,9),(24.63,.19,4),(26.49,-.33,10),
                 (34.18,.4,6),(34.67,.19,8),(39.42,.52,6),(40.87,.07,11),(42.19,-.11,6),(43.37,.23,8),(44.31,-.42,3)]:
    for j in range(jmax):click(a+j*.033+rng.uniform(-.01,.01),rng.uniform(.076,.147),p+.077*osc(j*.39))
    air(a+.13,.45,.021,1730,6400,p)
wet(24.82,.236,.075)
wet(42.5,.425,-.077)
wet(43.37,.139,.19)
for a in (24.84,42.51):bolt(a,.143,.471,-.21)
# The engine burn, hull contact and ejection.
def burn(a,d,g,pan):
    t=clock(d)
    u=t/d
    p=pan*1.2*(ease(u)-.5)
    wave=osc(glide(126+89*ease(t/.94)-114*ease((t-.97)/1.3)+6*osc(t*4.18)))
    for s in (-1,1):
        y=.144*np.tanh(.83*noise(t,62,326)+.64*noise(t,217,1820))+.034*noise(t,1940,7230)+.032*wave
        play(fx,a,g*y*env(t,d*.267,d*.376)*(1+.22*osc(5.4*t+s*.34)+.084*osc(10.7*t)),p+s*.22)
    air(a+.13,.42,.066*g,211,3550,-.47*pan)
    air(a+d-.53,1.03,.063*g,170,1590,.47*pan)
burn(34.9,2.76,1.22,1)
flight(38.97,1.9,.79,-.34,.083,61)
air(42.43,1.32,.068,115,1040,.21,.931)
burn(46.81,1.63,.95,-1)
thud(47.04,49,.234,.46)
bolt(47.01,.28,.534,-.21)
air(47.23,1.72,.05,1350,8700,-.41,.23)
# Encirclement charge, flash, then a signal coming back out of the dark.
for s in (-1,1):
    t=clock(2.37)
    z=glide(146.83*2**(2.8*(t/2.37)**1.51+s*.014))
    play(fx,52.62,(.047*osc(z+.083*osc(z*2))+.029*noise(t,1320,5950))*env(t,2.11,.074),s*.61)
    air(54.91,1.65,.051,300,5190,s*.62,.94)
    air(55.03,1.18,.097,166,2140,s*.53,.16)
    air(55.13,1.34,.043,2610,9700,s*.68,.13)
t=clock(1.54)
z=57*t+59*(1-np.exp(-t/.068))
play(fx,54.995,.246*osc(z+.17*osc(1.5*z))*np.exp(-t/.22)*env(t,.0024,.39),.0)
for a,g,p in [(59.43,.093,.64),(59.84,.068,.04),(60.34,.081,-.51)]:
    t=clock(1.42)
    z=146.83*t+31*(1-np.exp(-t/.17))
    y=osc(z+.18*osc(1.499*z))+.47*osc(z*3.022)+.114*noise(t,320,1990)
    play(sig,a,g*y*env(t,.019,.62)*np.exp(-t/.385),p)
    ping(a+.051,81,.047,-p,-38)
    ping(a+.17,75,.029,p,14)
for s in (-1,1):play(fx,0,.00212*noise(T,1750,10140),s*.88)
print('Effects ready',flush=True)

# Mix, tape compression and true-stereo ambience.
cloud=band(cloud,111,5770)
cloud+=.39*void(cloud,4.05)
lead=filt(lead,152,'highpass')
lead+=echo(lead,.375,.324)
lead+=.49*void(lead,3.19,.044)
arp+=echo(arp,.1875,.34)
arp+=.279*void(arp,2.32)
sig+=echo(sig,.375,.29)
sig+=.701*void(sig,3.97)
gate+=.79*void(gate,1.12,.008,447,6660)
fx+=.209*void(fx,1.77)
for desc,x in [('Strings',cloud),('Melody',lead),('Sequencer',arp),('Sub',bass),('Drums',drum+gate),('Signals',sig),('Foley',fx),('Impact',low)]:
    meter(desc,x)
music=cloud*.91+lead*.94+arp*1.03
music*=1.-.099*(np.exp(-np.mod(T,.5)/.109)*ease((T-10)/2)*ease((55-T)/.125))[:,None]
music+=.93*filt(bass,1520)+.9*drum+.93*gate
# Brief score dips leave air around the docking and breakaway transients.
for a,g,att,rel in [(1,.19,.12,.38),(12.2,.14,.14,.37),(22,.17,.13,.69),(31,.18,.13,.57),(35,.18,.13,.7),
                    (42.5,.44,.31,.87),(46,.24,.12,.66),(47,.19,.11,.59),(55,.16,.32,.38),(59.42,.29,.37,1.37)]:
    lo=max(0,round((a-att)*R))
    hi=min(N,round((a+rel)*R))
    q=T[lo:hi]-a
    music[lo:hi]*=(1.-g*ease(1+q/att)*ease(1-q/rel))[:,None]
mix=filt(music+fx+sig+.95*low,26,'highpass')
mix+=.135*(mix-mix.mean(axis=1,keepdims=True))
power=nd.uniform_filter1d(np.mean(mix**2,axis=1),round(.46*R))
mix*=np.clip((.234/np.maximum(.012,np.sqrt(power)))**.48,.68,1.23)[:,None]
mix=np.tanh(mix*1.037)
contour=np.interp(T,[0,2,5,9,12,16,20,22,24,26,27.74,28,32,35,38,39,41,42.24,42.5,43.51,44.6,45,46,50,53,54.62,55,56.6,57,59,60.6,62],
                  [-1.4,-1.04,-1.,-.89,-.71,-.51,-.55,-.82,-1.52,-1.76,-1.37,.39,.56,.92,.72,-.75,-1.1,-1.4,1.03,-.93,-1.25,-.91,-.54,.64,.93,-.32,1.46,.44,-.36,-1.45,-3.6,-5.8])
mix*=(db(contour)*env(T,.106,1.49))[:,None]
mix*=db(-18.05)/mix.std()
peak=nd.maximum_filter1d(abs(mix).max(axis=1),round(.03*R))
limiter=nd.uniform_filter1d(np.minimum(1,.81/np.maximum(.001,peak)),round(.022*R))
mix*=limiter[:,None]
meter('Final stereo',mix)
print('Worst limiter gain',round(20*np.log10(limiter.min()),2),'dB',flush=True)
print('Stereo correlation',round(np.corrcoef(mix.T)[0,1],3),flush=True)
assert mix.shape==(62*R,2) and abs(mix).max()<.83 and np.isfinite(mix).all()
dest=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'proof'/'score.wav'
dest.parent.mkdir(exist_ok=True,parents=True)
wavfile.write(dest,R,np.rint(np.clip(mix,-1,1)*32767).astype('<i2'))
