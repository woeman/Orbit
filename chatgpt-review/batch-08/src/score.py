"""ORBIT 08   /   Original stereo score for the strategic atlas demonstration.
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
prng = np.random.default_rng(8001984)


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


# An eight-note orbital figure in two keys. 90 BPM. F sharp pivots
# the score from D to B as the craft leaves the inner system.
beat = 2/3
strings, piano, horns, bass, pulses, skin, engine, radio, impact = [bus() for _ in range(9)]


def strings_note(at, length, note, level, pan, edge):
    # Detune broadens at the top of the voicing. The slow filter opening
    # moves independently on either side of the stereo image.
    for side in (-1, 1):
        t = seconds(length+1.51)
        drift = .001*sin(prng.uniform(.124, .25)*t+prng.random()) + .000035*sin(4.7*t+prng.random())
        pitch = freq(note+side*prng.uniform(.029, .056))
        p = pitch*(t + drift) + prng.random()
        contour = .34+.66*smooth(t/.85)*(.74+.26*sin(.32*t+prng.random()))
        x = sin(p) + .51*sin(2*p+.03)
        x += (.31*sin(3*p)+.17*sin(4*p)+.17*sin(5*p)+.12*sin(6*p))*contour*(.51+edge)
        x += (.13*sin(7*p)+.09*sin(9*p)+.069*sin(11*p)+.055*sin(13*p))*contour**2*edge
        insert(strings, at-.37+prng.uniform(-.062, .062),
               level*x*envelope(t, .75 if at else .51, 1.34), .61*side+.31*pan)


def tine(at, note, hold, level, pan):
    # Two coupled tines, one struck and one free. The upper inharmonic
    # partials die out quickly, leaving just a slowly beating pair.
    t = seconds(hold+1.33)
    p = freq(note)*(t+.00004*sin(4.05*t))
    bell = .26*np.exp(-t/.113)+.036*np.exp(-t/.37)
    x = sin(p+bell*sin(3.014*p)) + .29*sin(1.0028*p+.025)
    x += .18*sin(2.002*p)*np.exp(-t/.7) + .115*sin(5.07*p)*np.exp(-t/.19)
    x *= (.62*np.exp(-t/.43)+.38*np.exp(-t/hold))
    insert(piano, at, x*level*envelope(t, .005, 1.31), pan)


def breath(at, note, length, level, pan, slide):
    t = seconds(length+.49)
    p = np.cumsum(freq(note + .064*sin(4.35*t)*smooth((t-.18)/.36)
                        + slide*np.exp(-t/.067) + .014*sin(1.15*t)))/RATE
    breath_tone = .116+.79*smooth(t/.167)*np.exp(-t/.82)
    x = sin(p+.025*sin(p))+.43*sin(.99814*p+.03)+.36*sin(.5009*p)
    x += breath_tone*(.52*sin(2*p)+.28*sin(3*p)+.176*sin(4*p)+.102*sin(5*p)+.058*sin(7*p))
    x += .019*noise(t, 490, 3810)*np.exp(-t/.145)
    insert(horns, at, level*x*envelope(t, min(.138, length*.28), .508), pan)


def root(at, note, length, level, attack=.137):
    t = seconds(length+.25)
    p = freq(note)*(t+.000304*sin(.42*t)) + .052*(1-np.exp(-t/.037))
    x = sin(p)+.43*sin(2*p)+(.26*sin(3*p)+.16*sin(4*p)+.129*sin(5*p))*(.33+.67*np.exp(-t/.227))
    insert(bass, at, level*np.tanh(x*1.2)*envelope(t, attack, .24))


def sequence(at, note, level, pan):
    t = seconds(.78)
    p = freq(note)*t + .016*(1-np.exp(-t/.014))
    x = sin(p)+.31*sin(2*p)+(.22*sin(3*p)+.151*sin(4*p)+.11*sin(5*p))*np.exp(-t/.081)
    insert(pulses, at, x*level*envelope(t, .012, .46)*np.exp(-t/.149), pan)


# beat, bass, upper strings, sequencer, brightness
harmony = [
    (0, 38, [45, 52, 54, 61, 69], .11, .48),
    (4, 35, [47, 50, 54, 61, 69], .23, .52),
    (8, 31, [47, 50, 57, 61, 66], .32, .39),
    (12, 45, [45, 52, 55, 62, 71], .44, .56),
    (14, 33, [49, 52, 55, 59, 64], .47, .54),
    (16, 38, [45, 50, 54, 61, 64], .51, .44),
    (20, 30, [49, 54, 59, 64, 68], .68, .52),
    (22, 30, [49, 54, 58, 64, 68], .79, .71),
    (24, 35, [47, 54, 58, 63, 73], .83, .83),
    (28, 32, [47, 51, 54, 59, 70], .75, .64),
    (32, 40, [47, 52, 56, 63, 66], .93, .82),
    (36, 42, [49, 54, 59, 63, 68], .91, .85),
    (38, 33, [45, 52, 57, 62, 66], .95, .92),
    (40, 31, [47, 50, 57, 62, 66], .73, .97),
    (42, 33, [49, 52, 57, 59, 67], .8, .87),
    (44, 38, [45, 50, 54, 61, 64], .64, 1.0),
    (48, 38, [47, 50, 55, 62, 69], .34, .77),
    (50, 38, [45, 50, 54, 59, 64], .16, .56),
    (53, 0, [], 0, 0),
]
for i, (pos, low, chord, motion, shine) in enumerate(harmony[:-1]):
    n = harmony[i+1][0]-pos
    for j, note in enumerate(chord):
        strings_note(pos*beat, n*beat, note, [.031, .037, .035, .031, .026][j]*(.81+.37*shine),
                     [.1, -.8, .87, .43, -.37][j], shine)
    if 24 <= pos < 44:
        for k in range(0, n, 2):
            root((pos+k)*beat, low, 1.21*beat, .174, .047)
            root((pos+k+1.33)*beat, low+12, .19*beat, .081, .016)
            root((pos+k+1.67)*beat, low, .26*beat, .119, .033)
    else:
        root(pos*beat, low, n*beat, .156, .071 if pos in (20, 44, 50) else .165)
    for k in range(n*4):
        if k % 2 and not 12 <= pos <= 42:
            continue
        j = [0, 1, 2, 4, 3, 1, 2, 1, 0, 1, 2, 3, 4, 2, 3, 1][k % 16]
        note = chord[j] + (12 if j < 2 else 0)
        sequence((pos+.25*k)*beat+.003*(k % 2), note, motion*[.075, .029, .052, .042][k % 4],
                 .68*sin(k*.087+pos*.095))

# Exposed at first, taken up by a warm analogue lead in the outer system.
motif = [(0, 62, .88), (1.5, 69, .39), (2, 71, 1.13), (3.5, 66, .56),
         (4.5, 64, .56), (5, 62, 1.1), (6.5, 61, .39), (7, 57, .94)]
for k, (pos, note, duration) in enumerate(motif):
    tine(.243+beat*pos, note, beat*duration+.78, .147-.006*k, .24*sin(k*.371))
    breath(16+pos*beat, note-3, duration*beat, .096, .12*sin(k*.277), -.61 if k in (1, 2) else -.19)
    if k < 6:
        tine((44+pos)*beat+.011, note+12, duration*beat+.5, .076, -.21*sin(k*.323))
for pos, note, level in [(8, 59, .107), (9, 66, .092), (10.5, 69, .078), (11, 74, .066),
                         (12, 71, .093), (13.5, 67, .079), (14, 64, .084), (15, 61, .072),
                         (16, 62, .086), (17, 66, .081), (18.5, 69, .078), (19, 76, .068),
                         (20, 73, .082), (21, 71, .071), (22, 70, .076), (23, 68, .068)]:
    tine(pos*beat, note, .951, level, .295*sin(pos*.217))
for pos, note, length, slide in [(32, 59, .81, -.13), (33, 63, .43, -.31), (33.5, 66, 1.21, -.76),
                                 (35, 68, .88, -.2), (36, 71, 1.41, -.81), (37.5, 73, .49, -.26),
                                 (38, 74, 1.41, -.27), (40, 71, .89, .16), (41, 69, .98, .21),
                                 (42, 67, .48, .16), (42.5, 64, .47, .12), (43, 61, .98, .25),
                                 (44, 62, .94, -.13), (45.5, 69, .46, -.79), (46, 71, 1.34, -.21),
                                 (47.5, 66, .51, .16), (48.5, 64, .41, .19), (49, 62, 2.34, .08)]:
    breath(pos*beat, note, length*beat, .104 if pos < 48 else .089, .123*sin(pos*.36), slide)

# Small bright points pass from one side of the room to the other.
for at, notes, step in [(.035, [69, 73, 76, 81, 85, 90], .074),
                        (5.169, [88, 86, 81, 78, 74], .111),
                        (10.521, [66, 69, 73, 76, 81, 85, 88], .091),
                        (16.014, [71, 75, 78, 82, 85, 90], .049),
                        (21.351, [68, 71, 75, 78, 83, 87], .066),
                        (29.333, [62, 66, 69, 73, 76, 81, 85, 88], .069),
                        (33.346, [71, 76, 78, 81, 86], .112)]:
    for j, k in enumerate(notes):
        chime(at+j*step, k, .042-.002*j, .73*sin(j*.117+at*.25), 1.76)
for at, note, pan in [(4.061, 81, -.39), (7.98, 86, .29), (8.185, 81, .1), (8.331, 88, .24),
                      (13.33, 85, -.21), (17.965, 78, .41), (20.645, 83, -.42), (23.333, 87, .31),
                      (25.312, 81, -.27), (27.334, 78, .14)]:
    chime(at, note, .072, pan)

# The low pulse stays muted until the jump. A short gated percussion
# response on the back of each bar supports the rate of expansion.
for pos in [0, 4, 8, 12, 16, 20, 22, 44, 48, 50]:
    low_hit(pos*beat, .141 if pos != 44 else .246, freq(38), .277, 1.37)
for pos in range(24, 44, 4):
    for offset, gain in [(0, .218), (1.5, .102), (3.25, .138)]:
        low_hit((pos+offset)*beat, gain, 52, .143, .76)
    snare((pos+2)*beat+.01, .083)
    for j in range(8):
        t = seconds(.19)
        hiss = .77*noise(t, 5210, 9910)+.19*noise(t, 1450, 5120)
        insert(skin, (pos+j*.5)*beat, hiss*np.exp(-t/.045)*envelope(t, .003, .096)
               *(.023 if j % 2 else .012), .33*sin(j*.26))
for i, note in enumerate([122, 92, 75]):
    low_hit(8+i*.133, .083, note, .117, .56)

# Particle noise, a falling pair of oscillators on the way into Saturn
# and a stack of rising partials that stretches until the crossing.
for side in (-1, 1):
    air(.052, 4.55, 176, 2680, .014, .75*side, .24)
    air(3.38, 4.58, 75, 573, .038, .52*side, .42)
    air(4.55, 2.88, 510, 5360, .012, .74*side, .47)
    t = seconds(3.66)
    p = np.cumsum(263*2**(-.76*t+.031*side)+38)/RATE
    insert(engine, 3.613, (.026*sin(p+.092*sin(2.03*p))+.011*sin(3*p))
           *envelope(t, 1.227, 1.92), side*.59)
    for j in range(5):
        t = seconds(3.925)
        high = 1.07*(t/3.925)**2+.112*t
        pitch = 46.25*2**(high*2+j-1+side*.015)
        p = np.cumsum(pitch)/RATE
        mask = np.exp(-.32*(np.log2(pitch/398))**2)
        insert(engine, 12.065, .023*sin(p)*mask*envelope(t, 2.817, .193),
               side*(.59+.23*sin(.363*t)))
    air(12.26, 3.744, 100, 829, .044, side*.45, .91)
    air(13.18, 2.832, 1040, 7550, .039, side*.82, .912)
    air(16, 3.43, 154, 1800, .057, side*.51, .038)
    air(16, 1.67, 2410, 8760, .034, side*.76, .014)
    air(27.46, 1.86, 341, 6660, .032, side*.57, .87)
    air(29.34, 5.23, 157, 4610, .023, side*.71, .031)
low_hit(15.98, .247, freq(35), .55, 2.171)
for at, direction in [(17.85, .67), (20.46, -.68), (22.957, .59), (25.03, -.71)]:
    t = seconds(1.72)
    u = t/.86-1
    x = .023*noise(t, 143, 2010)+.011*noise(t, 430, 5370)
    x += .026*sin(188*t-42*t*t)
    insert(engine, at, x*envelope(t, .72, .91), u*direction)

strings = eq(strings, [111, 6220], 'bandpass')
strings += .45*plate(strings, 5.89)
piano += memory(piano, .5, .31)
piano += .65*plate(piano, 5.76, .042)
horns += memory(horns, .5, .21)
horns += .55*plate(horns, 4.42)
pulses += memory(pulses, .25, .38)
pulses += .37*plate(pulses, 3.01)
skin += .74*plate(skin, 1.7, .013, 7110, 417)
engine += .41*plate(engine, 3.14, .017)
radio += memory(radio, .375, .212)
radio += .74*plate(radio, 4.58, .04)
for label, track in [('Strings', strings), ('Keys', piano), ('Horn', horns), ('Bass', bass),
                     ('Sequence', pulses), ('Drums', skin+impact), ('Flight', engine), ('Comms', radio)]:
    meter(label, track)
music = strings+piano+horns+bass+pulses+skin
for at, depth, attack, tail in [(4, .15, .346, .86), (8, .17, .22, .613),
                                (15.883, .74, .84, .49), (29.278, .4, .51, .357)]:
    duck(music, at, depth, attack, tail)
master(music+engine+impact+radio, [(0, -.31), (4, -.42), (8, -.86), (12, -1.24),
                                    (15.71, -.58), (16, 1.23), (17, .12), (24, .16),
                                    (28, .37), (29.33, 1.02), (31, .24), (33, -.21), (36, -4)])
