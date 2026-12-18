"""Alternate cue, 41 to 62 seconds. Common contact sound, then a failed interception."""
import numpy as np
from scipy.io import wavfile
from scipy import signal, ndimage
r,original = wavfile.read('proof/score.wav')
assert r == 48000
rng=np.random.default_rng(8086)
t=np.arange(21*r)/r
def ease(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)
def sin(f):
    return np.sin(2*np.pi*f)
def osc(f):
    return sin(np.cumsum(f)/r)
def env(a,d,start,end):
    return ease((t-a)/start)*ease((a+d-t)/end)
def noise(a,b):
    y=signal.sosfilt(signal.butter(3,[a,b],btype='bandpass',fs=r,output='sos'),rng.normal(size=len(t)))
    return y/y.std()
mix=original[41*r:].astype(float)/32768*env(0,4.38,.32,1.25)[:,None]
def add(y,p=0):
    mix[:,0]+=y*np.sqrt((1-p)*.5)
    mix[:,1]+=y*np.sqrt((1+p)*.5)
# D pedal with a beating minor ninth in the upper strings.
for s in (-1,1):
    for n,f in enumerate([36.708,73.416,109.998,146.83,155.562,220,293.66,466.164]):
        phase=np.cumsum(f*(1+.0017*s+.0009*sin(.21*t+s*.14+n)))/r
        wave=sin(phase+.07*sin(phase*2))+.17*sin(phase*3)
        add([.14,.10,.06,.052,.041,.046,.04,.019][n]*wave*env(2.64+n*.41,18.15-n*.41,1.4+n*.72,3.1)*(.78+.22*sin(.16*t+.24*s+n)),.66*s)
    add(.025*noise(128,1020)*env(3,17,4,5)*(.52+.47*sin(t*.41+s*.073)),s*.8)
# Feeding rasp against the hull, out of phase with the guidance pips.
rough=noise(182,760)
click=noise(1600,7200)
for j in range(11):
    a=4.52+j*2*np.pi/7
    u=np.maximum(0,t-a)
    pulse=sin(51*u+4*(1-np.exp(-u/.036))+.06*sin(30*u))
    add((.24*pulse+.045*rough)*np.exp(-5.8*u)*env(a,.66,.012,.14),.21*sin(j*.31))
    for k in range(3):
        add(.063*click*env(a+.075*k,.044,.003,.037),.44*sin(j*.22+k*.08))
# Each carrier leaves the hull and arrives at the Listener. Three replies.
for j in range(7):
    a=9.18+j/.82
    u=np.maximum(0,t-a)
    y=sin(293.66*u+33*u*u+.17*sin(441*u))
    add(.069*y*env(a,1.04,.14,.43),-.38+.76*ease(u/.93))
for j in range(3):
    a=14.38+.46*j
    u=np.maximum(0,t-a)
    v=146.83*u+44*(1-np.exp(-u/.32))
    add((.24*sin(v+.28*sin(v*1.498))+.12*sin(v*.5)+.044*sin(v*3.014))*env(a,4.35,.054,2.32)*np.exp(-u*.96),.64*(1-j))
    add(.14*sin(36.708*u)*env(a,3.21,.031,2.77),0)
    add(.019*noise(611,3520)*env(a,2,.41,1.38),.51*(j-1))
for delay,gain in [(.37,.19),(.742,.11),(1.22,.061)]:
    k=round(r*delay)
    mix[k:]+=mix[:-k,::-1]*gain
mix*=env(0,21,.16,1.23)[:,None]
mix*=.118/mix.std()
peak=ndimage.maximum_filter1d(abs(mix).max(axis=1),round(.035*r))
mix*=ndimage.uniform_filter1d(np.minimum(1,.81/np.maximum(peak,.01)),round(.025*r))[:,None]
assert np.isfinite(mix).all() and np.max(abs(mix))<.82
print('Keep cargo WAV',mix.shape,mix.std(),abs(mix).max())
wavfile.write('proof/hold.wav',r,np.rint(mix*32767).astype('<i2'))
