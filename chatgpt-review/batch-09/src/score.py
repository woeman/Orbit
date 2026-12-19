"""ORBIT 09   /   Original stereo score for the orbital combat demonstration.
Python 3, NumPy and SciPy. Run from any directory.
Writes proof/score.wav or an optional command-line path.
Synthesis and room design adapted from the Orbit 07 session.
"""
import sys
from pathlib import Path
import numpy as np
from scipy import ndimage, signal
from scipy.io import wavfile

RATE = 48000
SIZE = 36 * RATE
prng = np.random.default_rng(9001984)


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


def snare(at, volume):
    t = seconds(.41)
    p = 183*t+2.8*(1-np.exp(-t/.019))
    x = .53*noise(t, 1300, 7350)*np.exp(-t/.097)
    x += (.81*sin(p)+.28*sin(p*1.68)+.29*noise(t, 280, 1730))*np.exp(-t/.064)
    insert(skin, at, x*volume*envelope(t, .0012, .2), -.09)


def air(at, length, lo, hi, volume, pan, shape=.5):
    t = seconds(length)
    x = noise(t, lo, hi)*envelope(t, length*shape, length*(1-shape))
    insert(engine, at, volume*x, pan)


def chime(at, note, volume, pan, length=.68):
    t = seconds(length)
    p = freq(note)*t+.013*sin(4.28*t)
    x = sin(p+.14*np.exp(-t/.038)*sin(2.71*p))+.35*sin(2.007*p)+.161*sin(4.12*p)
    insert(radio, at, x*volume*np.exp(-t/(length*.237))*envelope(t, .0039, length*.36), pan)



def duck(track, at, depth, lead, release):
    a = max(0, round((at-lead)*RATE))
    b = min(SIZE, round((at+release)*RATE))
    t = np.arange(a, b)/RATE-at
    track[a:b] *= (1-depth*smooth(1+t/lead)*smooth(1-t/release))[:, None]


def master(mix, curve):
    t = seconds(36)
    # Keep the bottom octave centred and make some room for the side channels.
    mix = eq(mix, 26, 'highpass')
    side = mix-mix.mean(axis=1, keepdims=True)
    mix += .16*side - .81*eq(side, 122)
    energy = ndimage.uniform_filter1d(np.mean(mix*mix, axis=1), round(.93*RATE))
    mix *= np.clip((.205/np.sqrt(np.maximum(energy, .001)))**.421, .67, 1.23)[:, None]
    mix = np.tanh(mix*1.05)
    gain = np.interp(t, *zip(*curve))
    mix *= (10**(gain/20)*envelope(t, .1, 1.76))[:, None]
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


# Bars of four at 160 BPM, with a half-speed backbeat. D Phrygian in
# the blind sector, then a major third in the clear at the end.
beat = .375
bow, pulse, bass, horn, skin, kit, impact, radio, engine, alien = [bus() for _ in range(10)]


def strings(at, note, length, level, velocity, pan):
    t = seconds(length+.91)
    for side in (-1, 1):
        p = freq(note+side*.049)*(t+.00047*sin(.47*t+prng.random())+.000051*sin(5.27*t+prng.random()))
        p += prng.random()
        edge = .34+velocity*(.61+.29*sin(.41*t+prng.random()))
        x = sin(p)+.57*sin(2*p)
        x += edge*(.35*sin(3*p)+.27*sin(4*p)+.21*sin(5*p)+.176*sin(6*p))
        x += edge**2*(.153*sin(7*p)+.086*sin(8*p)+.098*sin(9*p)+.076*sin(11*p))
        x += .059*noise(t, 590, 4650)*edge*velocity
        insert(bow, at-.218+prng.uniform(-.053, .053), x*level*envelope(t, .441, .89),
               .59*side+.32*pan)


def mallet(at, note, volume, width, pan):
    # Hard pick, moving resonant undertone, fast low-pass decay.
    t = seconds(.69)
    p = freq(note)*t+.074*(1-np.exp(-t/.023))
    e = np.exp(-t/.048)
    x = sin(p+.15*e*sin(p*2.01))+.49*sin(2*p+.052)
    x += e*(.29*sin(3*p)+.196*sin(4*p)+.173*sin(5*p)+.11*sin(7*p))
    x += .086*noise(t, 2100, 6230)*np.exp(-t/.016)
    insert(pulse, at, volume*x*envelope(t, .005, .28)*np.exp(-t/width), pan)


def chug(at, note, length, level, pick):
    t = seconds(length+.112)
    p = freq(note)*(t+.00023*sin(.46*t))+.176*(1-np.exp(-t/.044))*pick
    edge = .25+pick*(.51+.56*np.exp(-t/.034))
    x = sin(p)+.37*sin(2*p-.048)
    x += edge*(.25*sin(3*p)+.22*sin(4*p)+.195*sin(5*p)+.096*sin(7*p)+.079*sin(8*p))
    x = np.tanh(1.36*x)+.081*pick*noise(t, 340, 2280)*np.exp(-t/.024)
    insert(bass, at, level*x*envelope(t, .009+.045*(1-pick), .132))


def call(at, note, length, volume, bend, pan):
    t = seconds(length+.28)
    p = np.cumsum(freq(note+bend*np.exp(-t/.065)+.096*sin(4.28*t)*smooth((t-.087)/.39)))/RATE
    opening = .23+smooth(t/.069)*(.53+.39*np.exp(-t/.332))
    x = sin(p)+.36*sin(p*1.003+.06)+.43*sin(.4995*p-.016)
    x += opening*(.46*sin(2*p)+.23*sin(3*p)+.19*sin(4*p)+.121*sin(5*p)+.086*sin(7*p))
    insert(horn, at, volume*x*envelope(t, .049, .303), pan)


# time, root, sustained harmony, sixteenth note accents, string brightness
chart = [
    (0, 38, [45, 50, 57, 63, 69], .27, .24),
    (1.5, 38, [45, 50, 58, 62, 67], .36, .26),
    (3, 38, [45, 50, 57, 62, 65], .17, .1),
    (4.5, 39, [46, 51, 58, 62, 67], .21, .21),
    (6, 33, [45, 52, 58, 61, 67], .34, .39),
    (6.75, 33, [45, 52, 57, 61, 64], .03, .06),
    (8.25, 33, [45, 52, 58, 61, 64], .71, .49),
    (9, 38, [45, 50, 57, 62, 65], .89, .83),
    (10.5, 39, [46, 51, 55, 62, 67], .92, .73),
    (12, 34, [46, 53, 57, 62, 65], .93, .76),
    (13.5, 33, [45, 52, 58, 61, 67], .94, .91),
    (15, 38, [45, 50, 57, 62, 65], 1., .81),
    (16.5, 41, [48, 53, 57, 60, 67], .99, .73),
    (18, 31, [46, 50, 55, 62, 65], .9, .81),
    (19.5, 33, [45, 52, 57, 62, 64], .93, .73),
    (20.25, 33, [45, 52, 58, 61, 67], .94, .83),
    (21, 34, [46, 53, 57, 62, 65], .99, .91),
    (22.5, 36, [48, 52, 55, 60, 67], 1., .78),
    (24, 38, [45, 50, 53, 60, 65], .89, .86),
    (25.5, 39, [46, 51, 55, 62, 67], .98, .97),
    (26.25, 33, [45, 52, 58, 61, 64], 1., .92),
    (27, 33, [45, 52, 58, 61, 67], .48, .71),
    (27.75, 38, [45, 50, 57, 62, 69], .0, .1),
    (29.25, 38, [45, 50, 54, 61, 64], .38, .69),
    (30.75, 31, [47, 50, 57, 62, 66], .43, .64),
    (32.25, 33, [45, 52, 57, 62, 64], .33, .47),
    (33.75, 38, [45, 50, 54, 59, 64], .09, .26),
    (35.25, 0, [], 0, 0)
]
for i, (at, low, chord, force, edge) in enumerate(chart[:-1]):
    length = chart[i+1][0]-at
    combat = 9 <= at < 27.75
    for j, k in enumerate(chord):
        strings(at, k, length, [.033, .029, .027, .025, .019][j]*(.76+.33*edge), edge,
                [.17, -.87, .42, .89, -.34][j])
    if combat:
        for k in range(round(length/.75)):
            chug(at+.75*k, low, .267, .173, .87)
            chug(at+.75*k+.375, low+12, .124, .089, .97)
            chug(at+.75*k+.563, low, .155, .126, .73)
    else:
        chug(at, low, length, .115 if at < 9 else .139, .18)
    for k in range(round(length*4/beat)):
        if combat:
            if k % 8 not in [0, 3, 4, 6, 7]:
                continue
        elif k % 8 not in [0, 3, 6]:
            continue
        j = [0, 1, 0, 2, 1, 2, 3, 1, 0, 1, 0, 2, 1, 2, 4, 1][k]
        note = chord[j]+(12 if j == 0 else 0)
        strength = [.103, 0, 0, .077, .047, 0, .089, .042][k % 8]
        mallet(at+k*beat/4+.003*(k % 2), note, strength*force, .091 if combat else .137,
               .56*sin(.38*i+k*.139))

# The lead uses a half step in the opening, then turns it into a
# whole step in the coda. The final notes answer the first map.
for at, note, duration, vol, slide in [
    (.13, 50, .73, .078, -.72), (1.15, 51, .34, .059, -.17), (1.52, 50, .84, .067, .23),
    (9, 50, .98, .091, -1.01), (10.13, 57, .36, .079, -.68), (10.5, 58, .72, .084, -.23),
    (11.25, 55, .7, .068, .13), (12, 53, 1.03, .077, .19), (13.12, 50, .362, .069, .13),
    (13.5, 49, 1.08, .078, .24), (14.64, 52, .331, .061, -.38),
    (15, 62, .717, .091, -.84), (16.13, 63, .342, .067, -.2), (16.5, 65, .65, .075, -.18),
    (17.248, 69, .692, .077, -.53), (18, 70, .819, .074, -.19), (19.126, 67, .341, .065, .25),
    (19.5, 64, .681, .072, .22), (20.25, 61, .62, .069, .18), (21, 62, .331, .078, -.26),
    (21.565, 65, .45, .071, -.46), (22.125, 69, .331, .073, -.36), (22.5, 67, .72, .075, .21),
    (23.25, 64, .657, .074, .17), (24, 62, .59, .079, .14), (24.75, 65, .67, .078, -.38),
    (25.5, 70, .645, .081, -.55), (26.25, 69, .366, .079, .16), (26.625, 67, .324, .073, .21),
    (27, 61, .552, .068, .37), (29.25, 62, .697, .078, -.42), (30.375, 64, .327, .067, -.2),
    (30.75, 66, .949, .071, -.26), (31.875, 69, .337, .061, -.42), (32.25, 71, .668, .072, -.23),
    (33, 66, .334, .059, .14), (33.375, 64, .344, .063, .16), (33.75, 62, 1.17, .067, .16),
]:
    call(at, note, duration, vol, slide, .14*sin(.271*at))

# Drum-machine patterns, a snap of gated ambience and tom fills.
for i in range(12):
    at = 9+i*1.5
    for j, vol in [(0, .26), (3, .149), (6 if i % 2 else 5, .123)]:
        low_hit(at+j*.1875, vol, 52, .106, .55)
    snare(at+.751, .138)
    if i % 4 == 2:
        snare(at+1.323, .063)
    for j in range(8):
        t = seconds(.21)
        hi = .77*noise(t, 5310, 11000)+.29*noise(t, 2110, 6320)
        cutoff = .063 if j in (3, 7) else .028
        insert(kit, at+j*.1875+.004*(j % 2), hi*envelope(t, .002, .083)*np.exp(-t/cutoff)
               *(.032 if j % 2 else .017), .42*sin(j*.218))
for at in [8.25, 14.25, 20.25, 26.25]:
    for i, note in enumerate([52, 48, 45, 40]):
        low_hit(at+i*.1875, [.14, .108, .135, .161][i], freq(note), .104, .483)
for at, level in [(0, .217), (1.5, .139), (2.65, .115), (6, .141), (6.75, .149),
                  (27, .228), (29.25, .229), (30.75, .143), (32.25, .122), (33.75, .155)]:
    low_hit(at, level, 49, .242, .99)

# Active returns have three then two narrow reflections.
def ping(at, note, count, side):
    t = seconds(1.54)
    p = freq(note)*t + .771*(1-np.exp(-t/.013))+.023*sin(4.37*t)
    x = sin(p)+.37*sin(1.004*p)+.21*sin(2.014*p)*np.exp(-t/.128)
    insert(radio, at, .157*x*envelope(t, .009, .62)*np.exp(-t/.442), .21*side)
    low_hit(at, .131, 48, .197, .913)
    for j in range(count):
        q = p*.5 + .071*sin(3.69*t)
        echo = sin(q+.083*sin(1.512*q))+.21*sin(2.997*q)
        insert(radio, at+.385+.171*j, (.071-.014*j)*echo*np.exp(-t/.18)*envelope(t, .009, .65),
               side*(.78-.29*j))
    air(at-.15, .58, 1320, 7770, .021, -.29*side, .34)


ping(3, 81, 3, 1)
ping(4.5, 79, 2, -1)
for at, note, side in [(.431, 81, -.31), (1.39, 74, .22), (2.241, 81, .4), (5.825, 79, -.29),
                       (6.481, 76, -.35), (8.83, 73, .23), (9.013, 74, .14), (28.918, 74, -.14)]:
    chime(at, note, .057, side, .661)
for side in (-1, 1):
    air(.1, 3.38, 87, 493, .027, .57*side, .33)
    air(1.31, 2.44, 480, 2710, .017, .63*side, .37)
    air(6.313, .611, 780, 6260, .029, .64*side, .78)
    t = seconds(1.57)
    p = np.cumsum(1478*2**(-4.19*t+side*.025)+52)/RATE
    x = sin(p+.13*sin(1.513*p))+.27*sin(2.01*p)
    insert(engine, 6.754, .047*x*envelope(t, .041, .745), side*.64)
    air(8.027, .981, 430, 8230, .036, .79*side, .89)
    air(9, 1.67, 89, 2080, .053, .51*side, .039)

# A narrow flyby moves past the listener. Pan and pitch are driven by
# the same radial velocity, with a slight tremor on the thrusters.
def flyby(at, duration, direction, pitch, vol):
    t = seconds(duration)
    u = (t/duration-.5)*5.67
    velocity = u/np.sqrt(1+u*u)
    p = np.cumsum(pitch*(1-.32*velocity)*(1+.011*sin(9.13*t)))/RATE
    x = .49*noise(t, 91, 555)+.21*noise(t, 411, 2640)+.077*noise(t, 1780, 5920)
    x += .46*sin(p+.114*sin(2*p))+.177*sin(2.994*p)+.1*sin(4.986*p)
    x *= .88+.12*sin(19.53*t)
    insert(engine, at, x*vol*envelope(t, duration*.32, duration*.37)/(1+.18*u*u), .88*direction*velocity)


for route in [(8.55, 2.62, 1, 77, .111), (10.63, 1.61, -1, 159, .08),
              (12.12, 2.79, -1, 112, .083), (14.36, 1.47, 1, 217, .065),
              (16.58, 1.86, 1, 131, .079), (18.03, 2.11, -1, 93, .082),
              (20.52, 1.41, 1, 221, .061), (23.19, 1.93, -1, 175, .071),
              (25.38, 1.52, 1, 251, .065), (30.73, 3.41, 1, 74, .043)]:
    flyby(*route)


def bolt(at, side, pitch):
    t = seconds(.63)
    p = pitch*t + 99*(1-np.exp(-t/.057))
    x = sin(p+.132*sin(2.471*p)) + .253*noise(t, 910, 6170)
    insert(engine, at, x*.079*envelope(t, .0027, .32)*np.exp(-t/.078),
           side*(.58-1.14*smooth(t/.158)))
    air(at+.092, .358, 172, 1330, .067, -side*.43, .081)
    low_hit(at+.114, .139, 77, .123, .42)


for strike in [(14.94, -.84, 189), (15.158, -.79, 211), (16.738, .79, 268), (17.963, -.71, 221),
               (18.257, -.84, 167), (19.69, .84, 285), (20.669, .77, 176), (21.498, -.76, 208),
               (21.714, -.78, 239), (22.84, .83, 283), (24.139, -.82, 194), (24.413, -.86, 236),
               (25.247, .71, 279), (26.121, -.77, 193), (26.325, -.86, 249)]:
    bolt(*strike)

# The parasite's warning starts as a faint beating chord. Its last
# upward call is clipped by the break-up of the transmission.
for side in (-1, 1):
    for at, dur, pitch, gain in [(3.46, 2.77, 93, .025), (12.89, 1.76, 137, .027),
                                 (18.08, 2.19, 126, .033), (23.184, 4.572, 111, .047)]:
        t = seconds(dur)
        p = np.cumsum(pitch*(1+.147*sin(.38*t)+.42*(t/dur)**2+.013*side))/RATE
        x = sin(p+.291*sin(1.49*p)+.078*sin(4.63*t))+.28*sin(3.026*p)+.074*sin(7.013*p)
        insert(alien, at, gain*x*envelope(t, dur*.57, dur*.19), side*.59)
    t = seconds(1.56)
    p = np.cumsum(188*2**(3.611*(t/1.56)**1.91+.021*side))/RATE
    x = .059*sin(p+.166*sin(1.472*p))+.024*noise(t, 570, 6110)
    insert(alien, 26.19, x*envelope(t, 1.361, .112), .71*side)
    air(27.733, 2.136, 75, 1410, .113, side*.42, .028)
    air(27.765, 1.445, 1330, 7170, .047, side*.84, .017)
    air(29.277, 3.199, 277, 3270, .019, side*.71, .269)
    air(32.18, 3.82, 303, 3430, .013, side*.66, .572)
low_hit(27.745, .372, 42, .487, 2.52)
for j, note in enumerate([54, 62, 66, 69, 73, 76, 81, 85, 88, 90]):
    chime(29.232+.068*j, note, .052-.0015*j, .69*sin(.14*j), 1.55)
for j, note in enumerate([66, 69, 74, 78, 81, 86]):
    chime(33.73+.112*j, note, .051, .61*sin(.26*j), 1.92)

bow = eq(bow, [111, 5420], 'bandpass')
bow += .411*plate(bow, 4.12)
horn += memory(horn, .28125, .251)
horn += .535*plate(horn, 3.67, .047)
pulse += memory(pulse, .28125, .319)
pulse += .424*plate(pulse, 2.56)
skin += .761*plate(skin, 1.18, .011, 6850, 448)
radio += memory(radio, .375, .238)
radio += .726*plate(radio, 3.71, .032, 6500, 310)
engine += .269*plate(engine, 2.06, .017)
alien += .477*plate(alien, 2.76)
for label, track in [('Strings', bow), ('Horn', horn), ('Pulse', pulse), ('Bass', bass),
                     ('Beats', kit+skin+impact), ('Engines', engine), ('Contacts', radio), ('Warning', alien)]:
    meter(label, track)
music = bow+horn+pulse+bass+kit+skin
for cue in [(3, .33, .273, .867), (4.5, .32, .264, .791), (6.75, .38, .477, .849),
            (9, .179, .228, .41), (14.94, .116, .086, .412), (21.498, .116, .085, .417),
            (27.75, .81, .716, .871), (29.25, .22, .209, .351)]:
    duck(music, *cue)
master(music+engine+impact+radio+alien, [(0, -.13), (3, -.37), (4.5, -.44), (6.75, -1.29),
                                        (8.25, -.76), (9, .82), (10.5, .07), (15, .33),
                                        (21, .54), (26, .55), (27.3, -.89), (27.82, .94),
                                        (29.12, -1.55), (29.35, .32), (33, -.32), (36, -4)])
