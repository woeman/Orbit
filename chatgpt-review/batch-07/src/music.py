"""ORBIT 07  /  Enceladus Feint
Original 40-second stereo score and synchronised effects for the board demonstration.
Python 3, NumPy and SciPy. Use an optional WAV path to change the output location.
"""
import sys
from pathlib import Path
import numpy as np
from scipy import ndimage, signal
from scipy.io import wavfile

RATE = 48000
SIZE = 40 * RATE
prng = np.random.default_rng(7001983)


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


time = seconds(40)
strings, theme, sequencer, bass, kit, skin, engine, radio, impact = [bus() for _ in range(9)]

# F sharp minor. The sonar holds the fifth under the moving upper pair.
# The final map keeps the same four-note signal, changing the mode.
# time / bass / keyboard voicing / pulse level / edge
chart = [
    (0,   30, [49, 54, 57, 64, 68], .26, .38),
    (2,   38, [49, 54, 57, 64, 68], .44, .47),
    (4,   33, [47, 52, 57, 61, 68], .52, .55),
    (6,   40, [47, 52, 56, 61, 66], .44, .4),
    (7,   37, [49, 52, 56, 62, 66], .06, .1),
    (9.5, 37, [49, 53, 56, 62, 68], .08, .15),
    (11,  37, [49, 53, 56, 59, 65], .38, .35),
    (12,  30, [49, 54, 57, 64, 68], .89, .72),
    (14,  38, [45, 50, 54, 61, 64], .92, .62),
    (16,  33, [49, 52, 57, 61, 71], .85, .67),
    (18,  40, [47, 52, 57, 61, 66], .84, .68),
    (19,  37, [49, 53, 56, 59, 68], .8, .48),
    (20,  30, [49, 54, 57, 64, 68], .98, .8),
    (22,  35, [47, 54, 57, 62, 66], .88, .79),
    (24,  38, [45, 50, 54, 61, 64], 1., .8),
    (26,  37, [49, 54, 56, 59, 63], .92, .7),
    (27,  37, [49, 53, 56, 59, 62], 1., .83),
    (28,  37, [49, 53, 56, 62, 65], .39, .29),
    (29,  30, [49, 54, 58, 61, 68], 0., .43),
    (31,  35, [47, 54, 58, 63, 73], .53, .65),
    (33,  37, [49, 54, 56, 61, 66], .61, .55),
    (35,  39, [46, 51, 54, 61, 66], .48, .48),
    (37,  30, [49, 54, 58, 61, 68], .15, .38),
    (40,  30, [], 0., 0.),
]


def keys(at, length, note, level, edge, pan):
    # Two analogue ranks with independent slow drift and brightness.
    for side in (-1, 1):
        t = seconds(length+1.38)
        voice = freq(note+side*.043)
        drift = .00066*sin(prng.uniform(.16, .34)*t + prng.random())
        p = voice*(t + drift + .000021*sin(4.56*t+prng.random())) + prng.random()
        cutoff = (.31+.71*edge)*(.83+.17*sin(.37*t+prng.random()))
        x = sin(p)
        for i, b in [(2, .56), (3, .37), (4, .185), (5, .21), (6, .14),
                     (7, .114), (8, .067), (9, .061), (10, .047), (11, .031)]:
            x += b * sin(i*p + .019*i) * cutoff
        rise = .48 if at in (0, 12, 29, 31, 37) else prng.uniform(.62, .97)
        insert(strings, at-.265+prng.uniform(-.048, .048), x*level*envelope(t, rise, 1.18),
               .56*side+.29*pan)


def step(at, note, velocity, pan, width):
    t = seconds(width*4.2)
    p = freq(note)*t + .028*(1-np.exp(-t/.014))
    bright = np.exp(-t/.056)
    x = sin(p+.071*sin(p*2.02)*bright)+.38*sin(2*p)+.25*bright*sin(3*p)
    x += .148*bright*sin(5*p) + .098*bright*sin(6*p) + .083*bright*sin(7*p)
    insert(sequencer, at, velocity*x*np.exp(-t/width)*envelope(t, .0048, width*1.1), pan)


def pedal(at, note, length, volume, attack):
    t = seconds(length+.145)
    p = freq(note)*(t+.0003*sin(.59*t))+.076*(1-np.exp(-t/.027))
    e = .55+.45*np.exp(-t/.122)
    x = sin(p)+.45*sin(p*2+.04)+.24*e*sin(p*3)+.14*e*sin(p*4)+.14*e*sin(p*5)
    x *= envelope(t, attack, .15)
    insert(bass, at, volume*np.tanh(1.15*x))


for row, (at, note, chord, strength, edge) in enumerate(chart[:-1]):
    duration = chart[row+1][0]-at
    for j, k in enumerate(chord):
        keys(at, duration, k, [.032, .03, .030, .027, .023][j]*(.73+.46*edge), edge,
             [.24, -.76, .9, .2, -.6][j])
    if 12 <= at < 28 or 31 <= at < 37:
        for i in range(round(duration)):
            pedal(at+i, note, .48, .145, .028)
            pedal(at+i+.5, note+12, .17, .073, .012)
            pedal(at+i+.75, note, .185, .107, .024)
    else:
        pedal(at, note, duration, .11 if 7 <= at < 12 else .145, .17 if at < 12 else .041)
    # A 3 + 3 + 2 pattern against the even bass.
    for n in range(int(duration*8)):
        if n % 8 not in (0, 3, 6) and not (n % 8 == 4 and strength > .7):
            continue
        idx = [1, 0, 1, 3, 2, 0, 4, 1, 0, 1, 2, 3, 1, 0, 2, 3][n % 16]
        k = chord[idx] + (12 if idx < 3 else 0)
        g = [.094, 0, 0, .061, .048, 0, .079, 0][n % 8]
        step(at+n*.125+.004*(n % 2), k, strength*g, .43*sin(n*.34+row*.23),
             .099 if n % 8 in (0, 6) else .072)


def ribbon(at, note, length, level, pan=0, bend=0, body=.7):
    # A gently overblown electronic horn. Vibrato only enters on held notes.
    t = seconds(length+.34)
    wet = .19 + .72*smooth(t/.113)*np.exp(-t/.54)+.13*body
    pitch = note + bend*np.exp(-t/.049) + .073*sin(4.67*t)*smooth((t-.1)/.58)
    p = np.cumsum(freq(pitch))/RATE
    x = sin(p+.018*sin(2*p)) + .31*sin(p*1.0021-.027)
    x += wet*(.39*sin(2*p)+.184*sin(3*p)+.134*sin(4*p)+.086*sin(5*p))
    x += body*(.36*sin(p*.4996+.02)+.119*sin(p*1.4988+.03))
    insert(theme, at, x*level*envelope(t, .052, .375)*(.79+.21*np.exp(-t/.24)), pan)


for at, note, hold, g, pan, bend in [
    (.28, 66, .43, .086, -.18, -.64), (1.02, 68, .38, .072, .1, -.18),
    (1.52, 73, .66, .079, .17, -.64), (2.57, 69, 1., .082, -.09, .31),
    (4.02, 64, .62, .078, -.2, -.33), (4.78, 61, .4, .071, .12, .12),
    (5.5, 59, .51, .059, -.12, .1), (6.06, 61, .7, .061, .19, -.58),
    (12., 54, 1.15, .103, -.11, -.89), (13.52, 61, .42, .085, .12, -.42),
    (14.04, 62, .82, .086, .19, -.21), (15., 64, .39, .073, .03, -.26),
    (15.56, 66, .48, .081, -.18, -.37), (16., 69, .94, .076, .13, -.73),
    (17.51, 68, .41, .073, .19, .13), (18.02, 66, .83, .071, -.08, .14),
    (19.13, 65, .52, .063, .02, .21), (20., 66, .72, .086, -.19, -.73),
    (21., 68, .39, .081, -.09, -.2), (21.5, 73, .72, .089, .1, -.82),
    (22.52, 69, 1.1, .079, .16, .38), (24.04, 69, .67, .084, -.16, -.22),
    (24.87, 71, .46, .081, -.08, -.16), (25.52, 73, .53, .084, .13, -.43),
    (26., 75, .67, .078, .02, -.1), (27., 74, .86, .082, -.12, .32),
    (29.05, 61, 1.22, .063, -.07, -.24),
    (31.02, 66, .48, .083, -.16, -.45), (31.75, 68, .38, .072, .11, -.12),
    (32.25, 73, .67, .08, .16, -.45), (33.21, 70, .95, .078, -.05, .28),
    (34.52, 68, .38, .069, -.17, .11), (35.01, 66, .86, .068, .08, .16),
    (36.01, 63, .48, .059, .13, .22), (36.65, 61, .3, .051, -.18, .06),
    (37., 66, 1.47, .074, .04, -.19),
]:
    ribbon(at, note, hold, g, pan, bend)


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


for bar in range(12, 28, 2):
    for offset, vol in [(0, .245), (.745, .13), (1.25, .11)]:
        low_hit(bar+offset, vol, 54, .114, .57)
    snare(bar+1, .117)
    for j in range(8):
        t = seconds(.137)
        hi = noise(t, 5410, 10800)+.26*noise(t, 2110, 6400)
        insert(kit, bar+j*.25+.002*(j % 2), hi*envelope(t, .003, .054)*np.exp(-t/.033) *
               (.024 if j % 2 else .014), .34*sin(.216*j))

for at, gain in [(0, .20), (2, .121), (4, .12), (6, .096), (7, .167),
                 (11.51, .13), (28.98, .252), (31, .22), (33, .121), (35, .09), (37, .157)]:
    low_hit(at, gain)
for at, root, side in [(11.25, 155, -.21), (11.51, 123, .32), (11.749, 93, .15),
                       (27.37, 139, .31), (27.65, 110, .12), (27.86, 92, -.17)]:
    low_hit(at, .11, root, .176, .55)


# Board movement, console contacts and the downward cloak sweep.
def air(at, length, lo, hi, volume, pan, shape=.5):
    t = seconds(length)
    x = noise(t, lo, hi)*envelope(t, length*shape, length*(1-shape))
    insert(engine, at, volume*x, pan)


def chime(at, note, volume, pan, length=.68):
    t = seconds(length)
    p = freq(note)*t+.013*sin(4.28*t)
    x = sin(p+.14*np.exp(-t/.038)*sin(2.71*p))+.35*sin(2.007*p)+.161*sin(4.12*p)
    insert(radio, at, x*volume*np.exp(-t/(length*.237))*envelope(t, .0039, length*.36), pan)


for at, note, pan in [(.134, 85, -.3), (1.845, 90, .31), (2.005, 85, .2), (3.93, 76, -.34),
                      (5.78, 83, .22), (6.96, 78, -.26), (11.75, 73, -.13), (12, 78, .12),
                      (31.15, 83, .31), (32.01, 85, -.33), (34, 78, -.22), (36, 80, .31)]:
    chime(at, note, .064, pan)
air(.08, 3.13, 74, 393, .039, -.39, .37)
air(1.78, 1.62, 254, 3440, .019, .33, .65)
air(3.41, 2.63, 180, 1050, .021, -.27)
air(6.40, 1.24, 580, 6730, .025, .13, .47)
t = seconds(1.56)
for side in (-1, 1):
    p = np.cumsum(1820*2**(-4.7*t+side*.021)+64)/RATE
    insert(engine, 6.94, .042*sin(p+.11*sin(1.51*p))*envelope(t, .105, .72), side*.52)


def sonar(at, note, side):
    t = seconds(2.19)
    p = freq(note)*t+1.73*(1-np.exp(-t/.031))+.092*sin(1.75*t)
    x = sin(p)+.45*sin(p*1.004)+.22*sin(2.006*p)*np.exp(-t/.217)
    insert(radio, at, .151*x*envelope(t, .009, .95)*np.exp(-t/.57), side*.16)
    low_hit(at, .124, freq(37), .223)
    # First contact glides under the ping, then its distant image returns.
    for j, vol in enumerate((.079, .047, .024)):
        p = freq(note-12)*t+.178*sin(2.16*t) + .64*(1-np.exp(-t/.042))
        tap = (sin(p+.11*sin(p*1.49))+.24*sin(3.002*p))*np.exp(-t/.361)
        insert(radio, at+.414+.215*j, tap*vol*envelope(t, .013, .53), side*(.66-.24*j))
    air(at-.19, .63, 1700, 9400, .018, -.29*side, .31)


sonar(8, 85, 1)
sonar(10.5, 80, -1)


# Through the ambush the movement of the engines is wider than the keyboard image.
def passby(at, duration, side, base, intensity):
    t = seconds(duration)
    u = (t/duration-.5)*4.5
    pan = side*.91*u/np.sqrt(1+u*u)
    p = np.cumsum(base*(1-.255*u/np.sqrt(1+u*u))*(1+.012*sin(7.1*t)))/RATE
    x = .52*noise(t, 96, 491)+.21*noise(t, 463, 2430)+.054*noise(t, 2200, 5900)
    x += .46*sin(p+.11*sin(p*2))+.165*sin(p*3.018)+.097*sin(p*5.01)
    x *= .83+.17*sin(13.9*t)
    insert(engine, at, x*intensity*envelope(t, duration*.32, duration*.37)/(1+.21*u*u), pan)


for at, dur, side, pitch, level in [(11.28, 2.87, 1, 83, .112), (13.54, 1.28, -1, 157, .057),
                                    (15.01, 2.36, -1, 112, .082), (18.1, 1.27, 1, 272, .047),
                                    (20.54, 1.54, -1, 175, .061), (23.25, 1.98, 1, 119, .073),
                                    (26.21, 1.74, -1, 226, .065), (31.09, 3.51, 1, 61, .048)]:
    passby(at, dur, side, pitch, level)


def arc(at, side, pitch):
    t = seconds(.63)
    p = pitch*t + 122*(1-np.exp(-t/.074))
    x = sin(p+.092*sin(3.14*p)) + .27*noise(t, 1100, 6300)
    insert(engine, at, x*.062*envelope(t, .0038, .29)*np.exp(-t/.083), side*(.47-1.03*smooth(t/.21)))
    air(at+.093, .38, 172, 890, .056, -side*.32, .087)
    low_hit(at+.131, .134, 71, .128, .45)


for at, direction, pitch in [(14.39, -.85, 235), (16.93, .94, 257), (17.16, .8, 175), (19.31, -.7, 191),
                             (21.82, -.74, 241), (22.12, -.89, 179), (23.72, .88, 261), (25.91, -.7, 183),
                             (26.13, -.72, 247), (27.32, .91, 302)]:
    arc(at, direction, pitch)

# The Listener sings in closely spaced partials. A reversed swell cuts off at 28.8 s.
for side in (-1, 1):
    t = seconds(4.92)
    p = np.cumsum(116.54*(1.0+.23*sin(.25*t)+.36*(t/4.92)**3+.017*side))/RATE
    x = sin(p+.3*sin(1.506*p)+.11*sin(3.84*t))+.24*sin(3.01*p)
    insert(engine, 23.88, .053*x*envelope(t, 2.6, .39), .55*side)
    t = seconds(1.84)
    p = np.cumsum(177 * 2**(3.61*(t/1.84)**1.84+.023*side))/RATE
    x = .062*sin(p+.13*sin(1.49*p))+.024*noise(t, 670, 6220)
    insert(engine, 26.96, x*envelope(t, 1.62, .13), .72*side)
    air(28.77, 2.36, 90, 1650, .102, side*.46, .033)
    air(28.82, 1.54, 1175, 7530, .05, side*.71, .024)
    air(30.22, 2.79, 280, 3750, .026, .74*side, .315)
    air(33.28, 5.94, 473, 2320, .011, .59*side, .703)
low_hit(28.79, .356, 39, .49, 2.59)
for j, k in enumerate([59, 66, 70, 73, 75, 78, 82, 85, 87, 90]):
    chime(30.981+.058*j, k, .044, .61*sin(j*.139), 1.45)
for j, k in enumerate([61, 66, 70, 73, 78]):
    chime(37+.153*j, k, .065, .55*sin(j*.29), 1.92)


# Effects sends and mix bus.
strings = eq(strings, [105, 5130], 'bandpass')
strings += .4*plate(strings, 4.6)
theme += memory(theme, .375, .29)
theme += .6*plate(theme, 3.8, .052)
sequencer += memory(sequencer, .1875, .36)
sequencer += .34*plate(sequencer, 2.23)
skin += .75*plate(skin, 1.34, .012, 6500, 530)
radio += memory(radio, .375, .24)
radio += .72*plate(radio, 3.77, .036, 6580, 320)
engine += .278*plate(engine, 2.04, .019)
for label, track in [('Strings', strings), ('Horn', theme), ('Clock', sequencer), ('Bass', bass),
                     ('Percussion', kit + skin), ('Spacecraft', engine), ('Signals', radio), ('Hits', impact)]:
    meter(label, track)

music = strings + .95*theme + sequencer + .96*bass + kit + skin
# Yield some room to the scan returns, arrival burn, ignition and final impact.
for at, depth, lead, release in [(7, .21, .32, .65), (8, .31, .32, .88), (10.5, .3, .29, .81),
                                  (12, .16, .127, .412), (16.95, .11, .084, .497),
                                  (21.84, .107, .064, .36), (28.8, .66, .76, .69), (31, .17, .14, .4)]:
    a = max(0, round((at-lead)*RATE))
    b = min(SIZE, round((at+release)*RATE))
    t = time[a:b]-at
    music[a:b] *= (1-depth*smooth(1+t/lead)*smooth(1-t/release))[:, None]

mix = eq(music + engine + radio + impact, 27, 'highpass')
mix += .19*(mix-mix.mean(axis=1, keepdims=True))
level = ndimage.uniform_filter1d(np.mean(mix*mix, axis=1), round(.52*RATE))
mix *= np.clip((.215/np.sqrt(np.maximum(level, .001)))**.45, .679, 1.225)[:, None]
mix = np.tanh(mix*1.095)
gain = np.interp(time, [0, 2, 6, 7, 8, 10.5, 12, 14, 20, 24, 28, 28.84, 29.95, 31, 34, 37, 40],
                 [-1, -.3, -.5, -1.33, -.73, -.62, .62, .05, .28, .61, -.45, .99, -1.5, .76, .4, -.31, -5])
mix *= (10**(gain/20)*envelope(time, .156, 1.57))[:, None]
mix *= 10**(-17.58/20)/mix.std()
peaks = ndimage.maximum_filter1d(abs(mix).max(axis=1), round(.034*RATE))
safe = ndimage.uniform_filter1d(np.minimum(1, .802/np.maximum(.0001, peaks)), round(.026*RATE))
mix *= safe[:, None]
meter('Final', mix)
print('Minimum limiter gain', round(20*np.log10(safe.min()), 3), 'dB')
print('Correlation', round(np.corrcoef(mix.T)[0, 1], 4))
assert np.isfinite(mix).all() and abs(mix).max() < .83 and mix.shape == (SIZE, 2)
out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]/'proof'/'score.wav'
out.parent.mkdir(parents=True, exist_ok=True)
wavfile.write(out, RATE, np.rint(mix*32767).astype('<i2'))
