"""ORBIT 10   /   Umbra Passage   /   48-second stereo miniature.
Python 3, NumPy and SciPy. Run from any directory.
Writes proof/score.wav or an optional command-line path.
Synthesis and room design adapted from the Orbit 07–09 sessions.
"""
import sys
from pathlib import Path
import numpy as np
from scipy import ndimage, signal
from scipy.io import wavfile

RATE = 48000
SIZE = 48 * RATE
prng = np.random.default_rng(1001985)


def seconds(duration):
    return np.arange(round(duration * RATE), dtype=np.float64) / RATE


def smooth(x):
    x = np.clip(x, 0, 1)
    return x*x*(3-2*x)


def sin(x):
    return np.sin(2 * np.pi * x)


def freq(midi):
    return 440 * 2 ** ((midi-69)/12)


def envelope(t, rise, fall):
    return smooth(t/rise) * smooth((t[-1]-t)/fall)


def bus():
    return np.zeros((SIZE, 2), dtype=np.float32)


def eq(x, cutoff, mode='lowpass', order=2):
    f = signal.butter(order, cutoff, fs=RATE, output='sos', btype=mode)
    return signal.sosfilt(f, x, axis=0).astype(np.float32)


def noise(t, lo, hi):
    x = eq(prng.standard_normal(len(t)), [lo, hi], 'bandpass')
    return x/x.std()


def insert(track, onset, wave, pan=0):
    i = round(RATE*onset)
    a, b = max(0, -i), min(SIZE-i, len(wave))
    if b <= a:
        return
    if np.ndim(pan):
        pan = np.clip(pan[a:b], -1, 1)
    track[i+a:i+b, 0] += np.sqrt(1-pan) * wave[a:b]
    track[i+a:i+b, 1] += np.sqrt(1+pan) * wave[a:b]


def plate(track, rt, predelay=.028, cutoff=6000, low=155):
    wet = bus()
    t = seconds(rt)
    for channel in (0, 1):
        impulse = prng.standard_normal(len(t))*np.exp(-6.9*t/rt)*smooth(t/.035)
        impulse /= np.linalg.norm(impulse)
        for ms, level in [(6, .19), (12, -.118), (25, .094), (52, -.102)]:
            impulse[round(ms * .001 * RATE * prng.uniform(.83, 1.2))] += level
        start = round(RATE * predelay)
        inp = .77*track[:, channel] + .23*track[:, 1-channel]
        wet[start:, channel] = signal.oaconvolve(inp, impulse.astype(np.float32))[:SIZE-start]
    return eq(wet, [low, cutoff], 'bandpass')


def memory(track, lag, feedback):
    wet = bus()
    for n in range(1, 7):
        delay = round(lag * RATE * n)
        wet[delay:] += feedback**n * (track[:-delay, ::-1] if n % 2 else track[:-delay])
    return eq(wet, [330, 4150], 'bandpass')


def meter(label, x):
    rms, peak = 20*np.log10([x.std(), abs(x).max()])
    print(f'{label:12s} RMS {rms:+6.1f} dB  peak {peak:+6.1f} dB', flush=True)


def low_hit(at, level, root=46.25, decay=.21, span=.83):
    t = seconds(span)
    p = root*t + 3*(1-np.exp(-t/.029)) + .48*(1-np.exp(-t/.0037))
    x = np.tanh(1.32*sin(p)+.132*sin(2*p)+.089*sin(3*p))
    x += .1*noise(t, 500, 4700)*np.exp(-t/.017)
    insert(impact, at, x*level*np.exp(-t/decay)*envelope(t, .0029, .16))


def air(at, length, lo, hi, volume, pan, shape=.5):
    t = seconds(length)
    x = noise(t, lo, hi)*envelope(t, length*shape, length*(1-shape))
    insert(engine, at, volume*x, pan)


def duck(track, at, depth, lead, release):
    a = max(0, round((at-lead)*RATE))
    b = min(SIZE, round((at+release)*RATE))
    t = np.arange(a, b)/RATE-at
    track[a:b] *= (1-depth*smooth(1+t/lead)*smooth(1-t/release))[:, None]


def master(mix, curve):
    t = seconds(SIZE/RATE)
    # Keep the bottom octave centred and make some room for the side channels.
    mix = eq(mix, 26, 'highpass')
    side = mix-mix.mean(axis=1, keepdims=True)
    mix += .16*side - .81*eq(side, 122)
    energy = ndimage.uniform_filter1d(np.mean(mix*mix, axis=1), round(.93*RATE))
    mix *= np.clip((.205/np.sqrt(np.maximum(energy, .001)))**.421, .67, 1.23)[:, None]
    mix = np.tanh(mix*1.05)
    gain = np.interp(t, *zip(*curve))
    mix *= (10**(gain/20)*envelope(t, .135, 1.59))[:, None]
    mix *= 10**(-17.47/20)/mix.std()
    # Smooth limiting with lookahead to leave headroom for AAC encoding.
    peaks = ndimage.maximum_filter1d(abs(mix).max(axis=1), round(.036*RATE))
    safe = ndimage.uniform_filter1d(np.minimum(1, .795/np.maximum(.0001, peaks)), round(.027*RATE))
    mix *= safe[:, None]
    meter('Final', mix)
    print('Minimum limiter gain', round(20*np.log10(safe.min()), 3), 'dB')
    print('Correlation', round(np.corrcoef(mix.T)[0, 1], 4))
    assert np.isfinite(mix).all() and abs(mix).max() < .83 and mix.shape == (SIZE, 2)
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]/'proof'/'score.wav'
    out.parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(out, RATE, np.rint(mix*32767).astype('<i2'))


# The charts are in concert pitch. The keyboard and oscillator tables
# deliberately keep the small independent timing errors of each voice.
pad, voices, rhythm, mono, lead, skin, impact, radio, engine, other = [bus() for _ in range(10)]
L = 8192
phase = np.arange(L)/L
tables = []
for partials, tilt in ((5, 1.74), (11, 1.16), (23, .974)):
    w = sum(sin(phase*k) * (.66 if k % 2 == 0 else 1.) *
            (1-(k/(partials+1))**3) / (k**tilt)
            for k in range(1, partials+1))
    tables.append(np.r_[w, w[0]])


def saw(p, table):
    a = p*L
    n = np.floor(a).astype(np.int32)
    ix = n & (L-1)
    wav = tables[table]
    return wav[ix]+(a-n)*(wav[ix+1]-wav[ix])


def choir(at, notes, dur, level):
    # Each side has its own players, but the vowels share a formant curve.
    t = seconds(dur + 1.83)
    for s in (-1, 1):
        x = 0
        for k in notes:
            p = freq(k+.042*s)*(t+.00018*sin((4.23+prng.random())*t+prng.random())
                                 +.00054*sin(.42*t+prng.random()))
            x += saw(p+prng.random(), 2)
        x += .054*noise(t, 1050, 5200)
        f1 = eq(x, [401, 665], 'bandpass')+.89*eq(x, [985, 1210], 'bandpass')
        f2 = eq(x, [698, 938], 'bandpass')+.48*eq(x, [1212, 1535], 'bandpass')
        y = f1+smooth(t/(dur+.25))*(f2-f1)
        y += .21*eq(x, [2210, 3100], 'bandpass')
        insert(voices, at-.646+.03*s, level*y*envelope(t, .938, 1.36), .73*s)


def polysynth(at, note, dur, vol, pan, light):
    t = seconds(dur+1.184)
    for s in (-1, 1):
        drift = .11*sin(.43*t+prng.random())+.005*sin(5.28*t)
        p = freq(note+.063*s)*t+drift+prng.random()
        open_filter = (.21+.79*light)*(.89+.15*sin(.29*t+prng.random()))
        # Mix two stops with a brassier attack, as on a velocity-sensitive keyboard.
        x = saw(p, 0) + .53*open_filter*saw(p-.014, 1)
        x += .22*saw(2.001*p+.31+.024*sin(.69*t), 0)
        env = envelope(t, .515-.275*light, 1.01)
        insert(pad, at-.226+prng.uniform(-.041, .041), x*vol*env, .34*pan+.58*s)


def bass(at, note, dur, vol, accent=.43, glide=0):
    t = seconds(dur+.091)
    p = np.cumsum(freq(note+glide*np.exp(-t/.056)+.021*sin(1.31*t)))/RATE
    phase_mod = .052+.118*accent*np.exp(-t/.138)
    x = sin(p+phase_mod*sin(p*2))+.39*sin(2.004*p-.044)+.146*sin(3*p)
    x += saw(p*1.001-.04, 2)*accent*(.19+.471*np.exp(-t/.114))
    x += .35*sin(1.994*p+.13*sin(3*p)*np.exp(-t/.206))
    x = np.tanh(1.09*x)
    insert(mono, at, x*vol*envelope(t, .009+.031*(1-accent), .111))


def relay(at, note, vol, decay, pan, upper=0):
    t = seconds(min(2, decay*6))
    pos = freq(note)*t+.035*(1-np.exp(-t/.039))
    strike = .192*np.exp(-t/.048)+.011
    x = sin(pos+strike*sin(pos*1.994))
    x += .51*sin(pos*2.004+.069)+.327*sin(3.001*pos-.012)
    x += .194*sin(5.001*pos-.11)*np.exp(-t/.114)
    x += upper*.46*sin(pos*6.98+.077)*np.exp(-t/.084)
    x += .086*noise(t, 2250, 6100)*np.exp(-t/.009)
    insert(rhythm, at, vol*x*envelope(t, .0041, decay*1.3)*np.exp(-t/decay), pan)


def sing(at, note, length, vol, glide=-.24, bright=.43):
    # A continuous bend into a long held fundamental. The faster vibrato
    # appears after the attack. The low register repeats the last note.
    t = seconds(length+.268)
    p = np.cumsum(freq(note + glide*np.exp(-t/.061)
                       + .112*sin(t*4.9)*smooth((t-.159)/.271) - .063*t))/RATE
    bloom = .16+smooth(t/.124)*(.84+.204*sin(.917*t))
    body = .59*sin(p+.098*sin(2*p)*bloom) + .47*sin(p*1.0021+.013)
    body += .279*sin(p*.4988-.03)
    body += bright*bloom*(.741*saw(p*.9966-.019, 1)+.291*sin(2.001*p+.043))
    body += .061*noise(t, 2610, 4860)*np.exp(-t/.127)
    env = envelope(t, .034+.022*length, .271)*(.87+.114*np.exp(-t/.659))
    insert(lead, at, vol*body*env, .089*sin(at*.3))


def bell(at, note, vol, pan, dur=2):
    t = seconds(dur)
    p = freq(note)*(t+.000017*sin(4.31*t))
    x = sum(a*sin(k*p+.051*sin(2*p)*np.exp(-t/.063))*np.exp(-t/(dec*dur))
            for k, a, dec in [(1., 1, .281), (1.003, .32, .212), (2.014, .4, .146),
                              (3.971, .127, .072), (6.83, .08, .036)])
    insert(radio, at, vol*x*envelope(t, .008, .3*dur), pan)


# At 120 bpm a two-second bar divides into 16 pulses. A wide E major ninth
# opens under the melody. Starting at bar nine, the same pitches shade
# into C-sharp minor. The bass descends to a dominant pedal as the picture
# sinks through the plane of the rings. The arks hear their answer at 44 s.
# time, root, upper stops, brightness, arpeggio level
chart = [
    ( 0, 28, [47, 52, 56, 63, 66], .21, .00),
    ( 2, 35, [47, 52, 58, 63, 68], .36, .16),
    ( 4, 37, [44, 52, 59, 63, 68], .28, .31),
    ( 6, 33, [45, 52, 56, 61, 71], .45, .52),
    ( 8, 30, [45, 52, 57, 61, 68], .55, .63),
    (10, 32, [47, 52, 59, 63, 66], .36, .86),
    (12, 33, [45, 52, 56, 61, 64], .45, .88),
    (14, 35, [47, 54, 57, 61, 64], .52, .87),
    (15, 35, [47, 54, 57, 61, 63], .54, .76),
    (16, 37, [44, 52, 56, 59, 63], .79, .44),
    (18, 33, [45, 52, 56, 59, 64], .75, .61),
    (20, 30, [45, 52, 56, 61, 66], .66, .53),
    (21, 35, [47, 54, 59, 63, 66], .44, .45),
    (22, 32, [44, 51, 57, 61, 64], .27, .17),
    (24, 32, [44, 51, 56, 60, 66], .18, .00),
    (26, 32, [44, 51, 57, 60, 66], .24, .21),
    (28, 37, [44, 52, 56, 59, 63], .61, .79),
    (30, 35, [47, 51, 57, 61, 66], .65, .84),
    (32, 33, [45, 52, 56, 59, 64], .76, .83),
    (34, 32, [44, 51, 57, 60, 66], .71, .93),
    (36, 30, [45, 52, 57, 61, 68], .78, .75),
    (38, 33, [45, 52, 56, 63, 68], .79, .88),
    (39, 35, [47, 54, 57, 61, 63], .71, .96),
    (40, 32, [44, 51, 57, 60, 66], .92, .91),
    (41, 32, [44, 51, 56, 60, 66], .95, .63),
    (42, 37, [44, 49, 56, 63, 68], .09, .00),
    (44, 28, [47, 52, 56, 63, 66], .61, .45),
    (46, 28, [47, 52, 56, 61, 66], .34, .15),
    (48,  0, [], 0, 0)
]
for i, (at, low, chord, light, motion) in enumerate(chart[:-1]):
    dur = chart[i+1][0]-at
    fight = 28 <= at < 42
    crossing = 8 <= at < 16
    for j, k in enumerate(chord):
        polysynth(at, k, dur, (.035-.0034*j)*(.68+.4*light), (j-2)*.51, light)
    if fight:
        for m in range(dur):
            bass(at+m+.006, low, .334, .191, 1, -.73)
            bass(at+m+.379, low+12, .106, .096, .71)
            bass(at+m+.502, low, .171, .146, .84)
            bass(at+m+.753, low+(7 if m else 0), .222, .113, .57, .19)
    elif crossing:
        for m in range(dur):
            bass(at+m, low, .526, .174, .51)
            bass(at+m+.627, low+12*(m % 2), .271, .1, .59)
    else:
        bass(at, low, dur, .158 if light>.31 else .129, .26, .66 if i else 0)
    if not motion:
        continue
    for ii in range(dur*8):
        j = ii % 16
        if fight and j not in [0, 2, 3, 5, 6, 8, 10, 11, 12, 14, 15]:
            continue
        if not fight and j not in [0, 3, 6, 8, 11, 14]:
            continue
        key = [0, 1, 1, 2, 3, 3, 4, 3, 3, 1, 0, 2, 1, 1, 4, 3][j]
        vol = (.081 if j in (0, 3, 6, 8, 11, 14) else .041)*motion
        relay(at+ii*.125+.004*(ii % 2), chord[key]+(12 if key<2 else 0),
              vol, .078 if fight else .164, .61*sin(.287*ii+i*.116), .62 if crossing else .15)

for at, notes, dur, gain in [(0, [56, 63, 66], 3.1, .014),
                             (6, [52, 56, 61], 2.9, .014),
                             (16, [52, 59, 63], 1.7, .021),
                             (18, [52, 56, 64], 1.7, .022),
                             (22, [51, 57, 64], 1.5, .015),
                             (32, [52, 56, 64], 1.7, .014),
                             (36, [52, 57, 61], 1.8, .021),
                             (40, [51, 57, 60], 1.33, .02),
                             (43.7, [56, 59, 66], 3.7, .021)]:
    choir(at, notes, dur, gain)

# Five-note call sign, inverted in the descent and reharmonised in the coda.
for start, bend, brightness, notes in [
    (0, -.49, .32, [(.23, 59, .77), (1.12, 68, .56), (1.81, 66, .68),
                    (2.64, 63, .36), (3.06, 64, .92)]),
    (4, -.29, .44, [(.14, 59, .47), (.753, 66, .506), (1.51, 64, .64),
                    (2.63, 61, .82), (3.54, 59, .49)]),
    (8, -.48, .52, [(.137, 57, .719), (1.02, 64, 1.21), (2.36, 63, .549),
                    (3, 59, .98), (4.097, 56, .447), (4.74, 61, .67),
                    (5.51, 63, .39), (6, 64, 1.04), (7.03, 63, .59)]),
    (16, -.918, .93, [(.02, 64, .88), (1, 68, .371), (1.51, 71, .764),
                       (2.51, 68, .332), (3.017, 64, .84), (4.02, 66, .792),
                       (5.13, 63, .743), (6.09, 61, .967), (7.21, 60, .539)]),
    (28, -.82, .89, [(.035, 56, .851), (1.021, 61, .347), (1.501, 64, .57),
                     (2.255, 66, .616), (3.03, 63, .421), (3.515, 59, .41),
                     (4.036, 57, .73), (4.86, 61, .262), (5.28, 64, .649),
                     (6.072, 63, .813), (7.238, 60, .603)]),
    (36, -.71, 1., [(.013, 61, .694), (.91, 66, .371), (1.437, 69, .631),
                    (2.238, 68, .312), (2.682, 64, .257), (3.121, 66, .562),
                    (3.738, 63, .304), (4.117, 60, .768), (5.125, 56, .561)]),
    (44, -.28, .45, [(.03, 59, .678), (.774, 68, .512), (1.44, 66, .449),
                     (2.09, 63, .237), (2.53, 64, .975)])
]:
    for i, (pos, note, dur) in enumerate(notes):
        sing(start+pos, note, dur, (.086-.009*(i%2))*(.97 if note>65 else 1.12),
             bend if i == 0 else .38*bend, brightness)
print('Harmony and melody complete.', flush=True)

# Handmade drum machine, brushed sixteenths, and a descending three-tom
# pickup into the formation. Gated room on the drum bus.
def clap(at, vol):
    t = seconds(.42)
    e = np.exp(-t/.111)
    shell = 161*t + 1.4*(1-np.exp(-t/.022))
    x = (.75*sin(shell)+.28*sin(shell*1.599))*np.exp(-t/.079)
    x += (.48*noise(t, 940, 5650)+.227*noise(t, 3350, 10000))*e
    insert(skin, at, x*vol*envelope(t, .0012, .22), -.128)
    for s in (-1, 1):
        crack = noise(t, 1340, 3630)*np.exp(-t/.032)
        insert(skin, at+.012+.008*s, crack*vol*.33*envelope(t, .002, .2), s*.49)


def tick(at, vol, spread, decay):
    t = seconds(.43)
    x = .5*noise(t, 5040, 11450)+.22*noise(t, 2840, 7720)
    x += .29*sin(5583*t+.65*sin(1411*t))
    insert(skin, at, x*vol*np.exp(-t/decay)*envelope(t, .0019, .297), spread)


for at in (0, 2, 4, 6, 16, 18, 20, 22, 24, 27, 44, 46):
    low_hit(at, .211 if at in (16, 44) else .121, 51.913, .196, 1.145)
for at in [8, 10, 12, 14, 16, 18, 20, 28, 30, 32, 34, 36, 38, 40]:
    full = at >= 28
    for n, strength in [(0, 1.), (3, .42), (6, .78), (10, .61), (11, .54)]:
        if full or n in (0, 6, 11):
            low_hit(at+n*.125, (.281 if full else .206)*strength, 51.913, .128, .551)
    if full:
        clap(at+.506, .142)
        clap(at+1.511, .155)
        if at in (30, 36):
            clap(at+1.88, .062)
    else:
        clap(at+1.009, .109 if at < 16 else .128)
    for n in range(16):
        if not full and n%2:
            continue
        long = n%8 in (3, 6) if full else n%8 == 6
        tick(at+.125*n+.007*(n%2), .061 if long else .028, .427*sin(.144*n), .098 if long else .033)
for at, keys in [(7.5, [50, 47, 42]), (15.25, [54, 51, 47, 42]),
                 (27.25, [48, 47, 44, 39]), (35.25, [51, 48, 44]), (41, [51, 48, 44, 39])]:
    for n, k in enumerate(keys):
        low_hit(at+n*.166666, .172-.009*n, freq(k), .114, .58)

# Electronic foley. Each approach is continuous in pan and pitch.
def pass_by(at, dur, way, hz, vol):
    t = seconds(dur)
    x = (t/dur-.55)*6
    v = x/np.sqrt(1+x*x)
    phase = np.cumsum(hz*(1-.371*v)*(1+.008*sin(7.49*t+.054*sin(13*t))))/RATE
    layer = .41*sin(phase+.217*sin(2.032*phase))
    layer += .16*sin(4.17*phase+.106*sin(3*phase))+.08*sin(5.911*phase)
    layer += .35*noise(t, 81, 456)+.236*noise(t, 383, 2230)+.057*noise(t, 1940, 6120)
    layer *= .887+.113*sin(13.1*t)
    insert(engine, at, vol*layer*envelope(t, .38*dur, .41*dur)/(1+.176*x*x), way*.894*v)


def echo(at, n, bars, pan):
    t = seconds(1.187)
    phase = freq(n)*t + .378*(1-np.exp(-t/.0067))
    x = sin(phase)+.43*sin(1.005*phase)+.32*sin(2.001*phase)*np.exp(-t/.113)
    insert(radio, at, x*.122*envelope(t, .009, .592)*np.exp(-t/.36), pan*.29)
    for j in range(bars):
        bell(at+.317+.137*j, n-12, .068-.01*j, pan*(.76-.21*j), .651)
    air(at-.125, .39, 2280, 6690, .013, pan*.41, .271)
    low_hit(at, .103, 55, .192, .83)


def blast(at, pan, pitch):
    t = seconds(.471)
    phase = pitch*t+83*(1-np.exp(-t/.055))
    x = sin(phase+.213*sin(2.761*phase))+.308*noise(t, 1420, 6450)
    insert(engine, at, .081*x*envelope(t, .002, .24)*np.exp(-t/.086),
           pan*(.82-1.41*smooth(t/.169)))
    air(at+.096, .284, 290, 1560, .051, -.68*pan, .078)
    low_hit(at+.117, .097, 91, .131, .48)


for at, note, vol in [(.196, 83, .049), (1.101, 80, .04), (1.835, 78, .037),
                      (3.049, 76, .033), (5.421, 71, .064), (5.525, 76, .051),
                      (5.643, 80, .041), (7.993, 73, .048), (10.182, 80, .049),
                      (12.58, 85, .041), (15, 78, .037), (16.083, 76, .043),
                      (16.326, 80, .048), (16.59, 83, .039), (19.03, 76, .046),
                      (23.812, 72, .028), (27.271, 75, .044), (27.883, 80, .047)]:
    bell(at, note, vol, .479*sin(at*.6), 1.84 if at < 4 else .979)
for at in [3, 5.411, 9.126, 11.986, 14.218, 16.011, 19.07, 21.079, 27.94]:
    for s in (-1, 1):
        air(at-.626, 1.129, 424, 5570, .017, s*.73, .584)
        air(at, 1.23, 62, 456, .036, s*.4, .127)
low_hit(5.415, .202, 52, .223, 1.154)
for specs in [(2.13, 2.46, -1, 87, .053), (6.041, 2.51, 1, 119, .047),
              (8.728, 2.122, -1, 163, .069), (10.786, 2.11, 1, 109, .073),
              (13.73, 2.04, 1, 153, .078), (16.48, 3.18, -1, 82, .071),
              (18.28, 1.79, 1, 156, .05), (20.71, 3.067, -1, 101, .083),
              (27.785, 1.984, -1, 82, .103), (29.01, 2.327, 1, 187, .082),
              (30.693, 2.156, -1, 117, .063), (32.36, 2.182, 1, 87, .08),
              (34.66, 1.57, -1, 169, .074), (36.224, 2.413, -1, 126, .076),
              (37.932, 1.493, 1, 223, .069), (39.045, 2.292, -1, 153, .051)]:
    pass_by(*specs)
echo(25, 80, 3, 1)
echo(26.25, 75, 2, -1)
# The Interceptor and its smaller escorts follow the real 1.2 s firing clock.
for n in range(9):
    at = 32.7+1.2*n
    blast(at, -.68-.163*sin(.191*n), 226+17*sin(.271*n))
    if n in (0, 1, 2, 4, 5, 7):
        blast(at+.153, -.33, 316+19*sin(.131*n))
for specs in [(33.317, .871, 174), (34.659, .826, 179), (36.994, .77, 171),
              (38.156, .806, 179), (39.389, .82, 161), (40.661, .78, 184)]:
    blast(*specs)
# The Remora breaks up before the final burn.
low_hit(35.5, .241, 64, .24, .96)
for side in (-1, 1):
    air(35.497, .965, 134, 1280, .082, .49*side, .033)
    air(35.521, .61, 1110, 5930, .029, .79*side, .027)
for s in (-1, 1):
    air(.01, 4.3, 304, 2670, .011, .53*s, .29)
    air(15.73, 2.28, 986, 8480, .024, .81*s, .129)
    air(16, 3.33, 120, 580, .022, .66*s, .229)
    air(21.158, 2.217, 183, 2070, .027, .66*s, .461)
    air(27.458, .686, 614, 6610, .044, .78*s, .872)
    air(28, 1.96, 142, 3270, .049, .52*s, .047)
    air(35.863, 1.64, 316, 8100, .027, .74*s, .144)
    for at, dur, hz, vol in [(21.011, 2.928, 151, .041), (23.66, 3.12, 94, .024),
                            (30.43, 3.318, 111, .039), (36.22, 1.819, 128, .031),
                            (38.611, 3.686, 132, .043)]:
        t = seconds(dur)
        u = t/dur
        phase = np.cumsum(hz*(1+.143*sin(.32*t)+.51*u*u+.012*s))/RATE
        x = sin(phase+.387*sin(1.495*phase)+.067*sin(5.381*t))+.194*sin(3.011*phase)
        insert(other, at, vol*x*envelope(t, dur*.59, dur*.213), .61*s)
    t = seconds(2.31)
    phase = np.cumsum(757*2**(-3.567*t/2.31+.013*s))/RATE
    insert(other, 21.642, .031*sin(phase+.115*sin(2.498*phase))*envelope(t, .358, .718), .691*s)
    t = seconds(1.946)
    phase = np.cumsum(131*2**(3.87*(t/1.946)**1.91+.017*s))/RATE
    x = .046*sin(phase+.197*sin(1.417*phase))+.027*noise(t, 760, 6140)
    insert(other, 40.352, x*envelope(t, 1.743, .088), s*.68)
    air(42.296, 2.38, 76, 1210, .114, .49*s, .018)
    air(42.307, 1.49, 1190, 6180, .042, .81*s, .022)
    air(43.097, 3.412, 263, 2450, .027, .678*s, .286)

low_hit(42.3, .381, 42.3, .471, 2.419)
for j, k in enumerate([56, 61, 63, 68, 71, 76, 80, 83, 87]):
    bell(43.196+.109*j, k, .049-.0019*j, .73*sin(.171*j), 1.83)
for j, k in enumerate([52, 59, 64, 68, 71, 78, 80, 85]):
    bell(46.128+.078*j, k, .046-.0021*j, .677*sin(.137*j), 1.94)

pad = eq(pad, [102, 5170], 'bandpass')
pad += .431*plate(pad, 4.49)
voices += .611*plate(voices, 5.714, .066, 4320)
lead = eq(lead, [108, 4810], 'bandpass')
lead += memory(lead, .375, .257)
lead += .59*plate(lead, 3.86, .035)
rhythm += memory(rhythm, .375, .312)
rhythm += .393*plate(rhythm, 2.7)
skin += .644*plate(skin, 1.14, .017, 6760, 414)
radio += memory(radio, .25, .196)
radio += .671*plate(radio, 4.12, .027, 6320, 361)
engine += .286*plate(engine, 2.036, .027)
other += .528*plate(other, 3.174)
for label, track in [('Analogue', pad), ('Vowels', voices), ('Lead', lead), ('Relay', rhythm),
                     ('Bass', mono), ('Drums', impact+skin), ('Engines', engine),
                     ('Bells', radio), ('Parasite', other)]:
    meter(label, track)
music = pad+voices+lead+rhythm+mono+skin
for cue in [(5.403, .191, .164, .493), (16, .157, .155, .47), (25, .442, .352, .915),
            (26.25, .427, .318, .899), (28, .166, .238, .489), (32.70, .149, .096, .42), (35.5, .327, .214, .675),
            (39.90, .139, .097, .43), (42.3, .89, .622, 1.294), (44, .162, .218, .582)]:
    duck(music, *cue)
master(music+impact+radio+engine+other,
       [(0, -.72), (3, -.08), (5.421, -.22), (8, .12), (15.51, .29), (16, .87),
        (20.56, .67), (22.66, -.51), (24, -1.92), (27, -1.04), (28, .417),
        (33, .467), (38, .86), (41.71, .39), (42.3, 1.08), (43.09, -1.89),
        (44, .83), (45.79, .46), (47.1, -.96), (48, -3.24)])
