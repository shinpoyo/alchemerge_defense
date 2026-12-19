"""Material and instrument sounds. Offline synthesis, no samples."""
import numpy as np


class Sound:
    def __init__(self, sr, duration, seed):
        self.sr = sr
        self.rng = np.random.default_rng(seed)
        self.audio = np.zeros((2, int(sr * duration)))

    def mix(self, at, signal, gain, pan=0):
        offset = int(at * self.sr)
        dst = self.audio[:, offset:offset + len(signal)]
        angle = (pan + 1) * np.pi / 4
        dst[0] += signal[:dst.shape[1]] * (gain * np.cos(angle))
        dst[1] += signal[:dst.shape[1]] * (gain * np.sin(angle))

    def time(self, duration):
        return np.arange(int(duration * self.sr)) / self.sr

    def texture(self, t, low, high, flutter=0):
        """A smoothly band-limited noise bed, with random fluctuations in pressure."""
        # Round the transform up so the numerous very short grains stay cheap.
        n = 1 << len(t).bit_length()
        f = np.fft.rfftfreq(n, 1 / self.sr)
        shape = 1 / np.sqrt(1 + (f / high)**8)
        shape *= 1 / np.sqrt(1 + (low / np.maximum(f, 1))**8)
        shape[0] = 0
        y = np.fft.irfft(np.fft.rfft(self.rng.standard_normal(n)) * shape)[:len(t)]
        y /= np.sqrt(np.mean(y*y) + 1e-12)
        if flutter:
            steps = np.arange(0, t[-1] + 1 / flutter, 1 / flutter)
            y *= np.interp(t, steps, self.rng.uniform(.25, 1.5, len(steps)))
        return y

    def grain(self, at, gain, low, high, decay, pan=0, rise=.0003):
        t = self.time(5 * decay + rise)
        env = np.minimum(1, t / rise) * np.exp(-np.maximum(0, t - rise) / decay)
        self.mix(at, self.texture(t, low, high) * env, gain, pan)

    def ring(self, at, freq, decay, gain, pan, modes):
        """Inharmonic resonances. Smaller fragments ring higher and die sooner."""
        t = self.time(decay * 5)
        y = np.zeros_like(t)
        for ratio, strength in modes:
            f = freq * ratio
            if f > .42 * self.sr:
                continue
            y += strength * np.sin(2*np.pi*f*t) * np.exp(-t * np.sqrt(ratio) / decay)
        self.mix(at, y * np.minimum(1, t / .00045), gain, pan)


def ignition(s, large=False):
    # One pressure pulse as the fuel catches. The larger flame swells outwards
    # before the air column cools and the resonances drop.
    t = s.time(.84 if large else .4)
    if large:
        env = np.interp(t, [0, .007, .036, .106, .173, .31, .53, .84],
                        [0, .18, .51, 1, .93, .55, .146, 0])
        centre = np.interp(t, [0, .052, .135, .32, .84], [248, 392, 465, 214, 105])
    else:
        env = np.interp(t, [0, .004, .018, .058, .117, .18, .4],
                        [0, .51, 1, .91, .46, .18, 0])
        centre = np.interp(t, [0, .014, .071, .17, .4], [530, 465, 308, 167, 114])
    # Turbulence through two moving resonances gives a rounded, open vowel.
    phase = 2*np.pi*np.cumsum(centre)/s.sr
    for ratio, width, gain in [(1, 86, .42), (1.98, 155, .23)]:
        jet = s.texture(t, 5, width)*np.sin(phase*ratio)
        jet += s.texture(t, 5, width)*np.cos(phase*ratio)
        s.mix(0, np.tanh(jet)*env, gain)
    s.mix(0, env*s.texture(t, 72, 260, 24), .28)
    for pan in [-.6, .6]:
        s.mix(0, env*s.texture(t, 650, 3400, 42), .126, pan)
    s.grain(0, .15, 320, 1950, .015, rise=.004)
    s.grain(.003, .135, 1700, 6700, .113 if large else .049, rise=.044 if large else .012)
    for _ in range(9 if large else 4):
        at = s.rng.uniform(.14, .44) if large else s.rng.uniform(.067, .174)
        s.grain(at, .17, 1850, 6300, .002, s.rng.uniform(-.5, .5))
    # Voiced low end for the initial "b", with a harmonic for small speakers.
    p = 2*np.pi*(90*t + 4.3*(1-np.exp(-t/.026)))
    thump = np.minimum(t/.003, 1)*np.exp(-t/.053)
    s.mix(0, thump*(np.sin(p)+.34*np.sin(2*p)), .15 if large else .34)


def ice(s):
    # Two close, solid ticks. The second exposes a sustained, almost pure
    # ringing tone, with no debris or bouncing shards.
    for at, f, pan in [(0, 1350, -.22), (.097, 1480, .22)]:
        s.grain(at, .48, 1600, 8200, .0038, pan)
        s.grain(at+.002, .16, 560, 2500, .006, pan)
        s.ring(at, f, .012, .39, pan, [(1, 1), (2.38, .53), (3.91, .27)])
        s.ring(at+.014, f*2.13, .009, .22, pan, [(1, 1), (2.1, .32)])
    t = s.time(1.14)
    env = (1-np.exp(-t/.032))*np.exp(-t/.275)
    phase = 2*np.pi*(1975*t - 4.8*(1-np.exp(-t/.026)))
    for pan in [-.52, .52]:
        s.mix(.098, env*np.sin(phase+pan*2*np.pi*3*t), .162, pan)
    s.grain(.073, .047, 3500, 7600, .097, rise=.05)


def blaze(s):
    # A jet of fuel catches, then burns with an uneven low roar and hot upper hiss.
    r = s.rng
    t = s.time(1.85)
    pressure = np.interp(t, [0, .012, .068, .12, .21, .34, .55, .82, 1.5, 1.85],
                         [0, .21, 1, .95, .64, .76, .38, .22, .085, 0])
    s.grain(.001, .16, 900, 5100, .021, rise=.004)
    s.grain(.016, .24, 125, 540, .069, rise=.025)
    s.grain(.009, .135, 1350, 5700, .115, rise=.039)
    for low, high, gain, flutter in [(51, 158, .29, 11), (155, 455, .23, 19),
                                      (415, 1250, .135, 34), (1100, 5800, .056, 64)]:
        layer = s.texture(t, low, high, flutter)
        s.mix(0, np.tanh(layer * .88) * pressure, gain * 1.6)
    for pan in (-.72, .72):
        s.mix(0, s.texture(t, 300, 2200, 27) * pressure, .074, pan)
    # Embers pop in small, irregular clusters rather than a continuous noise wash.
    for _ in range(71):
        u = r.random()
        at = .048 + 1.58 * u**1.4
        amp = r.uniform(.12, .59) * (1 - .69*u)
        pan = r.uniform(-.8, .8)
        s.grain(at, amp, 1300, 8700, r.uniform(.0008, .0024), pan, .00012)
        s.grain(at + .0004, amp*.8, 410, 1650, .007, pan)
        if r.random() < .55:
            s.grain(at + r.uniform(.009, .034), amp*.5, 2100, 6600, .0024, pan)


def glass(s):
    r = s.rng
    # Tension propagates along the sheet before it snaps in two.
    for start, f, end, gain in [(0, 860, 2850, .095), (.033, 1430, 4550, .06)]:
        t = s.time(.085)
        phase = np.cumsum(np.geomspace(f, end, len(t))) * (2*np.pi / s.sr)
        s.mix(start, np.sin(phase) * np.sin(np.pi*t/.085)**2, gain)
    for i in range(15):
        s.grain(.001 + i*.005, r.uniform(.075, .32), 1200, 6100, .002, i/12-.6)
    s.grain(.071, .56, 380, 2600, .037, rise=.0005)
    s.grain(.074, .37, 2300, 9500, .044, rise=.001)
    s.grain(.093, .23, 230, 990, .068)
    modes = [(1, 1), (1.57, .42), (2.68, .35), (4.06, .14)]
    s.ring(.072, 741, .088, .22, -.22, modes)
    s.ring(.083, 1184, .162, .21, .27, modes)
    # Each shard has its own size, position and gradually shortening bounces.
    for i in range(49):
        u = r.random()**2
        at = .085 + u*.81
        f = r.uniform(1050, 3900)
        gain = r.uniform(.043, .154) * (1-.55*u) * (1800/f)**.55
        pan = r.uniform(-.82, .82)
        bounce = r.uniform(.045, .19)
        for _ in range(3):
            s.ring(at, f, .045 * (1700/f)**.6, gain, pan, modes)
            s.grain(at, gain*.47, 2800, 8200, .004, pan)
            at += bounce
            gain *= .46
            bounce *= .54
    # A faint, cold resonance after the pieces fall.
    for i, f in enumerate((1478, 2217, 2954)):
        s.ring(.12+.077*i, f, .31, .107/(1+i), (i-1)*.56, modes)


def lightning(s):
    r = s.rng
    # Stepped leader, closely spaced return strokes, then distant thunder.
    for i in range(25):
        at = .001 + i*.0046
        s.grain(at, .19+.013*i, 2450, 11100, .0016, (-1)**i*.44, .00005)
    for at, gain, pan in [(.004, .77, -.36), (.037, .59, .4), (.083, .69, -.2),
                          (.117, 1, .08), (.164, .76, .28), (.24, .54, -.37)]:
        t = s.time(.076)
        f = 240 + r.uniform(1760, 3200) * np.exp(-t/.012)
        phase = np.cumsum(f + r.normal(0, 125, len(t))) * (2*np.pi / s.sr)
        spark = np.tanh(4*np.sin(phase)) * np.exp(-t/.018)
        s.mix(at, spark, gain*.61, pan)
        s.grain(at, gain*.49, 1350, 8100, .013, pan, .00008)
        s.grain(at+.001, gain*.57, 310, 2400, .026, pan)
    # Successive sections of the channel are heard at different distances.
    for i in range(40):
        u = r.random()**1.5
        at = .121 + u*.45
        s.grain(at, .175*(1-u*.81), 80, 1800/(1+u*5), r.uniform(.012, .041),
                r.uniform(-.64, .64), .0015)
    t = s.time(2.32)
    env = np.interp(t, [0, .13, .158, .24, .28, .39, .55, .68, .83, 1.18, 1.45, 1.94, 2.32],
                    [0, .07, 1, .62, .42, .29, .39, .22, .24, .082, .12, .031, 0])
    s.mix(0, s.texture(t, 36, 114, 14)*env, .50)
    for pan in (-.6, .6):
        s.mix(0, s.texture(t, 88, 350, 23)*env, .25, pan)
        s.mix(0, s.texture(t, 310, 970, 12)*env**1.32, .16, pan)


def earth(s):
    r = s.rng
    modes = [(1, 1), (1.36, .65), (2.32, .51), (3.64, .38), (5.2, .24)]
    # A slab heaves, splits, and lands with two uneven stone-on-stone impacts.
    s.grain(0, .23, 106, 850, .041, rise=.013)
    for at, f, gain, pan in [(.027, 96, 1, -.05), (.102, 134, .72, .19),
                              (.226, 118, .57, -.28), (.382, 157, .31, .29)]:
        s.ring(at, f, .051, .58*gain, pan, modes)
        s.grain(at, .47*gain, 85, 544, .061, pan, .0013)
        s.grain(at, .34*gain, 650, 2300, .016, pan)
        s.grain(at+.004, .28*gain, 44, 115, .09, pan, .005)
    t = s.time(1.47)
    env = np.interp(t, [0, .08, .16, .32, .39, .65, 1.47], [0, .7, 1, .44, .58, .16, 0])
    s.mix(0, s.texture(t, 74, 291, 21)*env, .19)
    s.mix(0, s.texture(t, 670, 4500, 58)*env, .054)
    # Loose gravel spreads out and slows as it settles.
    for _ in range(82):
        u = r.random()
        at = .047 + 1.16 * u**1.75
        freq = r.uniform(255, 1250) * (.76 + .59*u)
        gain = r.uniform(.057, .29) * (1 - .8*u)
        pan = r.uniform(-.77, .77)
        s.ring(at, freq, r.uniform(.006, .022), gain, pan, modes)
        s.grain(at, gain*.72, freq, freq*3.8, .009, pan)
        s.grain(at+r.uniform(.012, .072), gain*.4, 510, 3820, .005, pan)


def bubbles(s, thick=False):
    # Tiny entrained air pockets ping higher as they collapse. In sludge the
    # pockets are larger, further apart and release with a little hiss.
    r = s.rng
    if thick:
        s.grain(.018, .12, 3100, 7200, .27, rise=.065)
        drops = [(0, 172), (.071, 317), (.168, 134), (.29, 226), (.55, 147), (.76, 298)]
    else:
        s.grain(0, .34, 170, 1150, .062, rise=.008)
        s.grain(.024, .15, 1300, 7500, .135, rise=.034)
        drops = [(0, 432), (.058, 680), (.13, 1150), (.26, 575)]
        drops += [(r.exponential(.23), r.uniform(780, 3700)) for _ in range(55)]
    for i, (at, f) in enumerate(drops):
        t = s.time(.16)
        k = .035 if thick else .016
        a = .53 if i < 4 else .1
        pan = r.uniform(-.53, .53)
        y = np.sin(2*np.pi*f*t*(1+.38*t/k)) * np.exp(-t/k)
        s.mix(at, y*np.minimum(t/.002, 1), a, pan)
        s.grain(at+.009, .36*a, f, f*3, .012, pan)


def surf(s):
    # A breaker folds over, followed by two receding bands of foam.
    t = s.time(1.68)
    for lo, hi, gain, crest, end in [(58, 330, .34, .092, .86), (250, 1800, .26, .137, 1.21),
                                      (1350, 8300, .15, .194, 1.68)]:
        env = np.interp(t, [0, crest*.5, crest, crest+.18, end], [0, .28, 1, .56, 0])
        for pan in [-.72, .72]:
            s.mix(.021*(pan+1), env*s.texture(t, lo, hi, 17), gain, pan)
    for i in range(75):
        f = s.rng.uniform(600, 3900)
        s.ring(s.rng.uniform(.126, .65), f, .009, .104, s.rng.uniform(-.8, .8), [(1, 1)])


def rain(s):
    s.grain(0, .074, 1750, 8700, .48, rise=.01)
    for at in s.rng.uniform(0, 1.18, 184):
        f = s.rng.uniform(470, 2680)
        pan = s.rng.uniform(-.83, .83)
        a = s.rng.uniform(.08, .28)*(1-at*.67)
        s.grain(at, a, f, f*3.2, .004, pan)
        s.ring(at, f, .009, a, pan, [(1, 1), (2.3, .2)])


def rush(s, steam=False):
    # Air through a moving aperture. Keep steam high, wind hollow and pitched.
    t = s.time(1.15)
    f = np.interp(t, [0, .115, .31, .72, 1.15], [290, 830, 440, 300, 240])
    env = np.interp(t, [0, .019, .11, .24, .5, 1.15], [0, .37, 1, .53, .26, 0])
    for pan in [-.55, .55]:
        y = s.texture(t, 2800 if steam else 170, 9900 if steam else 920, 35)
        s.mix(.025*(1+pan), y*env, .19, pan)
    if steam:
        s.grain(0, .27, 1300, 5500, .08, rise=.007)
    else:
        phase = 2*np.pi*np.cumsum(f)/s.sr
        s.mix(0, np.sin(phase)*s.texture(t, 10, 68)*env, .28)
        s.grain(.036, .17, 1400, 4700, .068, rise=.055)


def debris(s, wood=False):
    r = s.rng
    if wood:
        # Tension releases in two snaps. A hollow knock, then rustling leaves.
        for at, f in [(0, 370), (.036, 232), (.079, 625)]:
            s.ring(at, f, .043, .8, -.21, [(1, 1), (2.63, .47), (5.1, .18)])
            s.grain(at, .33, 600, 6400, .009, .16)
    for i in range(100 if wood else 330):
        at = r.exponential(.18 if wood else .24)
        f = r.uniform(900, 6700)
        s.grain(at, r.uniform(.03, .17), f*.3, f, r.uniform(.001, .008), r.uniform(-.8, .8))


def steel(s):
    s.grain(0, .52, 420, 6300, .017)
    s.grain(.052, .22, 140, 750, .036)
    for at, f, pan in [(0, 364, -.25), (.043, 231, .25)]:
        s.ring(at, f, .22, .45, pan, [(1, 1), (1.52, .6), (3.17, .46), (5.65, .5), (9.32, .3)])


def shadow(s):
    # A reverse breath closes in on a short sub hit. The airy part carries
    # the downward sweep on small speakers that cannot reproduce the bass.
    t = s.time(1.34)
    env = np.interp(t, [0, .028, .152, .19, .32, 1.34], [0, .21, 1, .15, .3, 0])
    phase = 2*np.pi*np.cumsum(145+590*np.exp(-t/.126))/s.sr
    for pan in [-.58, .58]:
        air = s.texture(t, 19, 108, 21)*np.cos(phase)
        s.mix(0, env*(air+.22*s.texture(t, 660, 2600)), .24, pan)
    s.grain(.14, .44, 58, 176, .152, rise=.015)
    s.ring(.154, 73, .26, .5, 0, [(1, 1), (2.03, .52), (3.17, .32), (4.7, .14)])


def dragon(s):
    t = s.time(1.25)
    f = np.interp(t, [0, .048, .15, .4, 1.25], [85, 132, 99, 75, 42])
    f *= 1 + .09*s.texture(t, 12, 43)
    phase = 2*np.pi*np.cumsum(f)/s.sr
    env = np.minimum(t/.034, 1)*np.exp(-t/.32)
    for n in range(1, 28):
        # Shape the buzz around throat and mouth resonances.
        weight = .65/n + np.exp(-((n*f-680)/168)**2)*.31
        weight += .12*np.exp(-((n*f-1560)/290)**2)
        s.mix(0, np.sin(n*phase)*weight*env, .38)
    s.mix(0, s.texture(t, 110, 2600, 28)*env, .29)


def shimmer(s, spirit=False):
    t = s.time(1.35)
    for i, f in enumerate([293.66, 440, 587.33] if spirit else [880, 1318.5, 1760, 2217.46]):
        pan = (-1)**i*.36
        env = np.minimum(1, t/.061)*np.exp(-t/.29)
        phase = 2*np.pi*f*(t + (.009 if spirit else -.001)*np.exp(-t/.1))
        y = np.sin(phase) + .55*np.sin(phase*1.004) + .22*np.sin(phase*2.01)
        if spirit:
            y += .39*np.sin(phase*3.003) + .25*np.sin(phase*4.01)
            y *= .65+.29*s.texture(t, 2, 14)
        s.mix(.047*i, env*y, .29/(1+i*.32), pan)
    s.grain(0, .17, 750 if spirit else 3200, 8100, .14, rise=.025)


def flute(s):
    t = s.time(.88)
    bend = np.interp(t, [0, .03, .109, .123, .88], [.82, 1, 1, 1.125, 1.11])
    phase = 2*np.pi*784*np.cumsum(bend)/s.sr + .86*np.sin(2*np.pi*6*t)
    breath = s.texture(t, 1250, 5300, 52)
    env = np.minimum(1, t/.026)*np.exp(-t/.21)
    s.mix(0, env*(np.sin(phase)+.18*np.sin(phase*2)+.12*breath), .46)
    s.grain(0, .13, 1200, 4600, .028)


def strings(s):
    for i, f in enumerate([293.66, 440, 659.26]):
        at = .053*i
        s.grain(at, .22, 1400, 6700, .007)
        s.ring(at, f, .27, .42, (i-1)*.45,
               [(n*(1+.00016*n*n), np.sin(n*.78)/n**.72) for n in range(1, 15)])


def taiko(s):
    s.grain(0, .47, 360, 3200, .014)
    s.grain(.015, .32, 80, 620, .066)
    s.ring(.003, 108, .16, .86, 0, [(1, 1), (1.57, .66), (2.14, .38), (3.21, .24)])


def fireworks(s):
    s.grain(0, .62, 85, 510, .1, rise=.004)
    s.grain(.003, .45, 470, 4300, .033)
    for at in s.rng.uniform(.09, .83, 68):
        s.grain(at, .36*(1-at), 1400, 7700, .004, s.rng.uniform(-1, 1))


# Long audition sound, in-game tail length, independent seed.
ELEMENTS = {
    "fire": (ignition, .40, .28, 442),
    "flame": (lambda s: ignition(s, large=True), .84, .64, 120),
    "ice": (ice, 1.25, .76, 937),
    "blaze": (blaze, 1.90, .65, 703),
    "glass": (glass, 1.70, .72, 235),
    "arc": (lightning, 2.35, .80, 180),
    "earth": (earth, 1.50, .69, 317),
    "water": (bubbles, 1.1, .56, 325),
    "surf": (surf, 1.74, .81, 798),
    "rain": (rain, 1.28, .71, 68),
    "poison": (lambda s: bubbles(s, thick=True), 1.1, .64, 513),
    "wind": (rush, 1.2, .53, 100),
    "steam": (lambda s: rush(s, steam=True), 1.2, .55, 531),
    "wood": (lambda s: debris(s, wood=True), 1.1, .53, 712),
    "sand": (debris, 1.2, .59, 15),
    "steel": (steel, 1.1, .56, 167),
    "dark": (shadow, 1.34, .69, 333),
    "dragon": (dragon, 1.25, .78, 900),
    "spirit": (lambda s: shimmer(s, spirit=True), 1.52, .74, 653),
    "light": (shimmer, 1.52, .64, 887),
    "flute": (flute, .9, .52, 225),
    "strings": (strings, 1.45, .71, 639),
    "taiko": (taiko, .9, .58, 311),
    "fireworks": (fireworks, 1.15, .81, 683),
}


def render(name, sr, short=False):
    synth, duration, tail, seed = ELEMENTS[name]
    s = Sound(sr, duration, seed)
    synth(s)
    if not short:
        return s.audio
    # Preserve the initial gesture at normal pitch and leave space for the next cast.
    n = int(sr * tail)
    fade = np.interp(np.arange(n)/n, [0, .35, .69, 1], [1, 1, .58, 0])
    return s.audio[:, :n] * fade
