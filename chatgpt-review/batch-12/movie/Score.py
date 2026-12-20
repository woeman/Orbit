"""Original Orbit 12 stereo cue. Python 3 and NumPy, no samples."""
from pathlib import Path
import sys, wave
import numpy as np

RATE = 48000
T = float(sys.argv[1])
OUT = Path(sys.argv[2])
fight = float(sys.argv[3]) if len(sys.argv)>3 else .50*T
end = float(sys.argv[4]) if len(sys.argv)>4 else .88*T
assert 0 < fight < end < T
N = round(RATE*T)
rng = np.random.default_rng(121443)
score = np.zeros((N,2),np.float32)
motifs = np.zeros_like(score)
def t0(d):
    return np.arange(max(1,round(d*RATE)),dtype=np.float32) / RATE
def tone(v):
    return np.sin(v*(2*np.pi))
def f(p):
    return 440 * 2**((p-69)/12)
def ramp(v):
    x = np.clip(v,0,1)
    return x*x*(3-2*x)
def env(t,a,b):
    return ramp(t/a)*ramp((t[-1]-t)/b)
def add(track,on,x,p=0):
    start = round(on*RATE)
    l,r = max(0,-start),min(len(x),N-start)
    if r<=l:return
    track[start+l:start+r] += x[l:r,None] * np.sqrt([1-p,1+p]).astype(np.float32)
def cloud(on,pitches,length,amp=.055):
    # Each reed has a slow, independent beating pattern.
    for i,n in enumerate(pitches):
        t=t0(length)
        phase = rng.random()
        p = t*f(n)+phase+.053*tone(rng.uniform(.11,.26)*t+phase)
        w = (.68*tone(p)+.31*tone(p*1.0021 +.3)+.19*tone(2*p+.15*tone(.22*t))+.06*tone(3*p))
        w *= (1+.08*tone(.23*t+.4*i))*env(t,.91,1.5)
        add(score,on+.047*i,amp*w,[-.54,.24,-.28,.57,-.14][i])
def ping(on,n,gain,p,decay=.59):
    t=t0(decay*4.5)
    ph=f(n)*t
    x=tone(ph+.17*np.exp(-t*16)*tone(ph*1.998))
    x+=.39*tone(ph*2.001)*np.exp(-t*3.8)+.096*tone(ph*3.007)*np.exp(-t*7.2)
    x+=.12*tone(ph*.9992)
    add(motifs,on,x*gain*env(t,.007,.21)*np.exp(-t/decay),p)
def bass(on,n,length,level,swell=.09):
    t=t0(length)
    p=f(n)*t
    x=np.tanh(.98*tone(p)+.29*tone(2*p)+.13*tone(3*p))
    add(score,on,level*x*env(t,swell,min(.55,length*.42)))
def beat(on,gain):
    t=t0(.78)
    ph=47*t+2.25*(1-np.exp(-t*32))
    thud = tone(ph)+.15*tone(ph*2)
    add(score,on,gain*thud*np.exp(-t*7)*env(t,.005,.09))
def spray(on,d,gain,pan,div=15,front=.67):
    # Low air crossing the field, or a bright propulsive hiss.
    t=t0(d)
    ii=np.arange(len(t))/div
    x=np.interp(ii,np.arange(int(ii[-1])+2),rng.normal(size=int(ii[-1])+2))
    x=x-.78*np.roll(x,div)
    add(score,on,x*gain*env(t,front*d,(1-front)*d),pan)
def warp(on,gain):
    spray(on-1.05,1.58,gain*.17,-.45,29)
    spray(on-.7,1.12,gain*.12,.45,16)
    t=t0(2.08)
    x=tone(40*t+5*(1-np.exp(-10*t)))*np.exp(-t*2.5)
    add(score,on,x*env(t,.004,.4)*gain)
# Two rising calls over D minor. The second figure inverts the first.
harmony=[(38,[50,57,60,64,65],[69,72,76,74,69,64]),
         (34,[53,57,60,62,65],[65,69,74,72,69,65]),
         (33,[48,53,57,60,64],[69,72,77,76,72,69]),
         (36,[48,55,58,62,65],[67,70,74,72,70,67])]
intro=max(1,round(fight/3.55))
game=max(1,round((end-fight)/3.06))
warp(1.5,.19)
warp(6.5,.15)
warp(18.86,.19)
warp(23.88,.21)
warp(27.1,.18)
for k in range(intro+game):
    live=k>=intro
    bar=(end-fight)/game if live else fight/intro
    on=(fight+(k-intro)*bar) if live else k*bar
    idx=(k-intro if live else k)%4
    root,notes,lead=harmony[idx]
    cloud(on-.46,notes,bar+1.56,.048 if live else .06)
    if live and not (18.8 < on < 24.2):
        for b in [0,3,4,6]:
            bass(on+b*bar/8,root,bar/8*(1.7 if b==0 else .82),.114,.019)
        for b in [0,4]:
            beat(on+b*bar/8,.207 if b==0 else .14)
        for b in [1,3,5,7]:
            spray(on+b*bar/8,.106,.011,.32 if b in [1,5] else -.41,4,.09)
        for b,q in enumerate([0,1,4,3,1,2,3,5]):
            ping(on+b*bar/8,lead[q]-12,.087 if b%4==0 else .051,.38-.17*(b%5),.16)
        if k%2==0:
            for b,q in [(0,2),(2,1),(6,0)]:
                ping(on+b*bar/8,lead[q],.092,-.27,.74)
    else:
        bass(on,root,bar+.35,.118)
        for b,q in [(0,0),(3,1),(4,2),(7,3)]:
            if b==7 and k==intro-1:continue
            ping(on+.04+b*bar/8,lead[q],.125 if b==0 else .081,(-1)**k*.22,.65)
        if k>0:
            for b,q in [(1,3),(5,1)]:
                ping(on+b*bar/8,lead[q]-12,.079,-.52 if k%2 else .52,.3)
        if k>0 or intro==1:beat(on,.12)
warp(fight,.26)
warp(end,.22)
tail=T-end
cloud(end-.36,[50,57,62,64,65],tail+1.1,.061)
bass(end,38,tail+.3,.128)
for b,n in enumerate([62,69,76,77,81]):
    ping(end+b*min(.147,tail/9),n,.108 if b<3 else .058,.17*b-.33,1.13)
score+=motifs
for dt,factor in [(.241,.21),(.472,.129),(.707,.09),(.963,.058),(1.44,.032)]:
    d=round(dt*RATE)
    score[d:]+=factor*motifs[:-d,::-1]
# Stereo reflections with slightly different left and right delays.
for c in (0,1):
    for lag,level in [(.031,.084),(.057,.077),(.109,-.062),(.158,.048),(.204,.03)]:
        d=round((lag+.006*c)*RATE)
        score[d:,c]+=level*score[:-d,1-c]
score *= env(t0(T),.09,min(1.2,T*.14))[:,None]
rms=max(.001,float(np.sqrt(np.mean(score**2))))
score=.91*np.tanh(score*(.177/rms))
print('Score 48 kHz stereo  {:.2f}s  fight {:.2f}s  resolve {:.2f}s  RMS {:.1f} dBFS  peak {:.1f} dBFS'.format(T,fight,end,20*np.log10(score.std()),20*np.log10(np.abs(score).max())))
with wave.open(str(OUT),'wb') as out:
    out.setparams((2,2,RATE,0,'NONE',''))
    out.writeframes(np.round(32767*score).astype('<i2').tobytes())
