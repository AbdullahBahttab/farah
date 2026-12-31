"""The bouquet: twelve flowers, one for every month of 2027, sewn to a tune.

The page plays the opening line of an old New Year song on a music box. After its first
note it has exactly twelve notes before the line resolves, so each month blooms on its own.
"""
import json
import math
import pathlib

from embroidery import Hoop, Path, lens, mixed, spoon

TAU, UP = math.tau, -math.pi / 2
RX, RY = 500, 600                      # inside edge of the wooden hoop
TIE = (0, 186)                         # where the stems are bound
LINE_1, LINE_2 = 376, 486              # the stitched greeting sits on these

# ------------------------------------------------------------------ timing, in seconds
BEAT = .42
NAME_SEWN = 2.3                        # her name is sewn first, all but one dot
TAP = 3.0                              # she adds the last stitch; everything below follows
DOT = TAP + .42
THREAD_RUNS = DOT + .75
BOW = THREAD_RUNS + .95
STEMS = BOW + .1
FIRST_NOTE = STEMS + 1.35
RHYTHM = (0, 1.5, 2, 3, 4, 5.5, 6, 7, 8, 9.5, 10, 11)   # beats, one per month
GREETING = FIRST_NOTE + 12 * BEAT
FIREWORK = GREETING + 4 * BEAT
YEAR = GREETING + 5 * BEAT


def bloom(month):
    return FIRST_NOTE + RHYTHM[month - 1] * BEAT


# ------------------------------------------------------------------ thread box
ALMOND = mixed(["#b93a66", "#e48aac", "#f7ccda", "#fdeaf0", "#ffffff"])
LAVENDER = mixed(["#5a3796", "#7d58c2", "#a17fe0", "#c3a8f2", "#e6d9fc"])
DAISY = mixed(["#bdb5d6", "#e9e5f3", "#ffffff"], 6)
YOLK = ["#c77a06", "#efa813", "#ffc72e", "#ffe071"]
ROSE = mixed(["#7d143d", "#b3285d", "#d94f80", "#ee7fa3", "#f7a8c0", "#fcd0dd"], 13)
ROSE_LIP = mixed(["#f29ab5", "#fbc6d5", "#feeaf0"], 6)
POMEGRANATE = mixed(["#9a1408", "#cb2c0e", "#ee5419", "#ff7a33", "#ffa964"])
JASMINE = mixed(["#b9c391", "#ebe8cf", "#fffdf4", "#ffffff"], 8)
SUNFLOWER = mixed(["#b04c08", "#e07f0a", "#f8a90f", "#ffcb2d", "#ffe57c"], 10)
SEEDS = ["#22100a", "#3d1d0d", "#6a3512", "#9a6a22"]
COTTON = ["#cfc6bc", "#ebe5dc", "#fbf8f3", "#ffffff"]
HUSK = mixed(["#5b3620", "#80502f", "#a87748", "#c69a68"], 6)
DAHLIA = mixed(["#3b061e", "#6c0f30", "#9e1845", "#c93360", "#ee7f9b"], 11)
MARIGOLD = mixed(["#a83203", "#e05a04", "#fb7f0c", "#ffa01f", "#ffc24a"], 10)
SAFFRON = mixed(["#4a2a86", "#7047ba", "#946ddb", "#b998ec", "#dccbf9"], 11)
SAFFRON_VEIN = mixed(["#38196c", "#53309a", "#7b55c4"], 5)
NARCISSUS = mixed(["#d8cb86", "#f3ecc8", "#fffdf4", "#ffffff"], 8)
TRUMPET = mixed(["#d65f08", "#f28711", "#fbab1d", "#ffcb45"], 7)
LEAF_LIGHT = mixed(["#4d7034", "#6f9445", "#9dba62"], 6)
LEAF_DARK = mixed(["#284528", "#3f6433", "#5a8240"], 6)
OLIVE_LIGHT = mixed(["#6d8458", "#93a877", "#c3d0a8"], 5)
OLIVE_DARK = mixed(["#46603f", "#647c54", "#879e71"], 5)
STEM = mixed(["#3a5a2c", "#5c8038", "#8fab58"], 5)
BARK = mixed(["#4a2c1c", "#6d452b", "#94683f"], 5)
RED = mixed(["#8f140e", "#c42718", "#e23c27", "#f3604a", "#ff8a72"], 9)
RED_THREAD = "#d8321f"
GOLD = ["#e0a530", "#f6cd66", "#ffe9a6"]
NAME = mixed(["#e8940f", "#f8ad27", "#ffc54d", "#ffdf8c"], 7)
IVORY = mixed(["#dfd2b7", "#f5ecd9", "#fffbf2"], 5)


# ------------------------------------------------------------------ twelve flowers, each around (0, 0)

def almond(h, r):
    turn = h.rng.uniform(0, TAU)
    for i in range(5):
        h.fan_petal(turn + i * TAU / 5, 2, r * h.rng.uniform(.95, 1.04), .57, ALMOND, 2.5, notch=.13, droop=.3, power=2.3)
    for i in range(12):
        a, d = turn + i * TAU / 12, r * h.rng.uniform(.27, .5)
        tip = (d * math.cos(a), d * math.sin(a))
        h.stitch((0, 0), tip, "#d64f7c", 1.5, .4)
        h.knot(tip, 2.5, YOLK[2 + i % 2])
    h.knot((0, 0), 4, "#a8204d")


def almond_bud(h, turn, size):
    with h.at(turn=turn):
        for a in (-.42, .42, 0):
            h.satin_petal(a, 0, size, size * .27, ALMOND[2:7], 2.4, shape=lambda v: lens(v, .55, .7), depth=.22)
        for a in (-.6, .6, 0):
            h.satin_petal(a, -3, size * .45, size * .12, ["#7c2f3a", "#a14a4d"], 2.2, shape=lambda v: lens(v, .4), depth=0)


def lavender(h, path):
    h.stem(path, 3.4, STEM, 2.2)
    whorls = 10
    for k in range(whorls):
        f = k / (whorls - 1)
        (x, y), (tx, ty) = path.at(.38 + .6 * f)
        size = 24 * (1 - .5 * f)
        h.shadow([(x - size * .5, y), (x + size * .5, y)], 20, .3)
        with h.at(x, y, math.atan2(ty, tx)):
            for a in (-1.2, 1.2, -.64, .64, 0):
                h.satin_petal(a + h.rng.gauss(0, .1), 1, size * h.rng.uniform(.88, 1.1), size * .25, LAVENDER[2 * (f > .6):], 2.3,
                              shape=lambda v: spoon(v, .6), depth=0)


def daisy(h, r):
    turn, count = h.rng.uniform(0, TAU), 19
    for i in range(count):
        h.satin_petal(turn + i * TAU / count + h.rng.gauss(0, .035), r * .2, r * h.rng.uniform(.92, 1.04), r * .125, DAISY, 2.4, depth=.24)
    h.shadow([(-r * .1, 0), (r * .1, 0)], r * .78, .4)
    h.dome(r * .27, 3.7, YOLK, 34)


def rose(h, r):
    rings = ((6, 1.0, .64, ROSE[4:]), (5, .85, .7, ROSE[3:]), (5, .69, .72, ROSE[2:]), (4, .53, .84, ROSE[1:10]), (3, .37, 1.0, ROSE[:8]))
    for k, (count, size, spread, shades) in enumerate(rings):
        for i in range(count):
            h.fan_petal(.35 + k * .62 + i * TAU / count + h.rng.gauss(0, .06), 0, r * size * h.rng.uniform(.95, 1.05), spread, shades, 2.6,
                        rows=4 if k < 2 else 3, droop=.25, power=2.4, swirl=.24, ruffle=.014, cup=.6, lip=ROSE_LIP if k < 3 else ROSE[7:], depth=.44, blur=21)
    h.shadow([(-3, 0), (3, 0)], r * .46, .5)
    for i in range(84):
        t = i / 84
        a, d = t * TAU * 3.1, r * .235 * (1 - t) + 1.2
        h.stitch((d * math.cos(a), d * math.sin(a)), (d * .88 * math.cos(a + .6), d * .88 * math.sin(a + .6)),
                 h.shade(ROSE[1:9], .2 + .75 * (.5 + .5 * math.sin(a * 1.5)) * (1 - .5 * t)), 2.7, .25)


def pomegranate(h, s):
    """Seen from the side: a waxy crown with crumpled petals spilling out."""
    for a in (-1.1, 1.1, -.6, .6, 0):
        with h.at(0, -24 * s):
            h.fan_petal(UP + a * .95, 0, 52 * s * h.rng.uniform(.92, 1.06), .5, POMEGRANATE[2:], 2.4, droop=.3, ruffle=.05, notch=.1, depth=.4)
    for i in range(17):
        a = UP + h.rng.uniform(-1.05, 1.05)
        d = h.rng.uniform(9, 26) * s
        h.stitch((0, -28 * s), (d * math.cos(a), -28 * s + d * math.sin(a)), "#ffb545", 1.4, .3)
        h.knot((d * math.cos(a), -28 * s + d * math.sin(a)), 2.4, YOLK[2 + i % 2])
    h.ribbon(Path([(0, 26 * s), (0, -24 * s)]), lambda v: s * (5 + 15 * math.sin(v * math.pi * .62) ** 1.3 + 4 * v ** 4), POMEGRANATE[:6], 2.5)
    for a in (-1.2, 1.2, -.62, .62, 0):
        with h.at(0, -16 * s):
            h.satin_petal(UP + a * .82, 0, 30 * s, 7.4 * s, POMEGRANATE[2:8], 2.3, shape=lambda v: lens(v, .36), cup=.6, depth=.34)


def jasmine(h, r):
    turn = h.rng.uniform(0, TAU)
    for k, (count, size) in enumerate(((8, 1), (7, .74), (5, .47))):
        for i in range(count):
            h.satin_petal(turn + k * .4 + i * TAU / count, 0, r * size * h.rng.uniform(.95, 1.05), r * size * (.27 if k < 2 else .32), JASMINE, 2.4,
                          shape=lambda v: spoon(v, .64), splits=2 if k < 2 else 1, cup=.7, depth=.34)
    for i in range(3):
        h.knot((2.6 * math.cos(i * TAU / 3), 2.6 * math.sin(i * TAU / 3)), 2.5, ["#dfe08c", "#f3ecab"][i % 2])


def sunflower(h, r):
    for layer, (count, size) in enumerate(((20, 1.0), (20, .87))):
        for i in range(count):
            h.satin_petal(.1 + (i + .5 * layer) * TAU / count + h.rng.gauss(0, .035), r * .34, r * size * h.rng.uniform(.92, 1.05), r * .118,
                          SUNFLOWER, 2.5, shape=lambda v: lens(v, .46, .8), splits=2, cup=.5, bend=h.rng.uniform(-.09, .09), depth=.3)
    h.shadow([(-r * .2, 0), (r * .2, 0)], r * .8, .5)
    h.dome(r * .43, r * .0335, SEEDS, 160)


def cotton(h, r):
    turn = h.rng.uniform(0, TAU)
    for i in range(5):
        h.satin_petal(turn + (i + .5) * TAU / 5, r * .2, r * 1.16, r * .17, HUSK, 2.4, shape=lambda v: lens(v, .38), splits=2, depth=.3)
    for i in range(5):
        a = turn + i * TAU / 5
        with h.at(r * .44 * math.cos(a), r * .44 * math.sin(a)):
            h.shadow([(-2, 0), (2, 0)], r * 1.0, .3)
            h.dome(r * .4, r * .105, COTTON, 28)
    h.dome(r * .22, r * .105, COTTON[1:], 11)


def dahlia(h, r):
    for k, (count, size) in enumerate(((16, 1.0), (16, .87), (14, .74), (12, .61), (10, .48), (8, .35), (6, .23))):
        for i in range(count):
            reach = r * size * h.rng.uniform(.97, 1.03)
            h.satin_petal(.2 * k + (i + .5 * (k % 2)) * TAU / count, reach * (.4 if k < 5 else .1), reach, 2.3 * reach / count, DAHLIA[2:] if k < 5 else DAHLIA[:8], 2.4,
                          shape=lambda v: lens(v, .6, .62), splits=2 if k < 5 else 1, cup=.65, depth=.38)
    h.shadow([(-2, 0), (2, 0)], r * .24, .4)
    h.dome(r * .075, 3.4, DAHLIA[1:6], 9)


def marigold(h, r):
    for k, (count, size) in enumerate(((13, 1.0), (13, .87), (12, .74), (10, .6), (8, .46), (6, .32))):
        for i in range(count):
            h.fan_petal(.37 * k + i * TAU / count + h.rng.gauss(0, .06), r * size * .3, r * size * h.rng.uniform(.94, 1.05), 4.3 / count, MARIGOLD, 2.4,
                        rows=2, droop=.2, power=2.2, ruffle=.035, notch=.07, cup=.7, lip=MARIGOLD[5:], depth=.4, blur=14)
    h.shadow([(-2, 0), (2, 0)], r * .4, .45)
    h.dome(r * .15, 3.5, MARIGOLD[1:7], 17)


def saffron(h, r):
    for layer in (0, 1):
        for i in range(3):
            h.tepal(UP + layer * TAU / 6 + i * TAU / 3, 2, r * (1 - .07 * layer), r * .34, SAFFRON, 2.5, rows=4, veins=SAFFRON_VEIN, depth=.44)
    for i in range(3):
        a = UP + .5 + i * TAU / 3
        h.satin_petal(a, 3, r * .36, 3.6, YOLK[1:], 2.2, depth=.3)
    for i in range(3):  # the three red threads that make saffron
        a = UP + i * TAU / 3 - .12
        path = Path.curve((0, 0), (r * .25 * math.cos(a - .25), r * .25 * math.sin(a - .25)), (r * .45 * math.cos(a + .2), r * .45 * math.sin(a + .2)),
                          (r * .7 * math.cos(a), r * .7 * math.sin(a)))
        h.shadow([path.at(v)[0] for v in (0, .5, 1)], 11, .4)
        h.ribbon(path, lambda v: 1.6 + 2.8 * v ** 2, RED[3:], 2.2, depth=0)


def narcissus(h, r):
    for layer in (0, 1):
        for i in range(3):
            h.tepal(.25 + layer * TAU / 6 + i * TAU / 3, 3, r * (1 - .05 * layer), r * .37, NARCISSUS, 2.6, rows=4, sharp=.68, depth=.38)
    h.shadow([(-4, 0), (4, 0)], r * .98, .42)
    for i in range(70):
        a = i * TAU / 70
        reach = r * .36 * (1 + .05 * math.sin(a * 8))
        h.stitch((r * .11 * math.cos(a), r * .11 * math.sin(a)), (reach * math.cos(a), reach * math.sin(a)), h.shade(TRUMPET[2:], .6), 2.6, .55)
    for i in range(80):
        a = i * TAU / 80
        reach = r * .39 * (1 + .06 * math.sin(a * 8))
        h.stitch((reach * .8 * math.cos(a), reach * .8 * math.sin(a)), (reach * math.cos(a + .04), reach * math.sin(a + .04)), h.shade(TRUMPET[:3], .5), 2.4, -.5)
    h.shadow([(-1, 0), (1, 0)], r * .3, .45)
    for i in range(6):
        a = i * TAU / 6
        h.knot((r * .065 * math.cos(a), r * .065 * math.sin(a)), 2.9, YOLK[3])
    h.knot((0, 0), 3, "#b9c45a")


# ------------------------------------------------------------------ greenery

def olive(h, path, pairs=9, length=62):
    h.stem(path, 3, BARK, 2.2)
    for k in range(pairs):
        f = k / (pairs - 1)
        (x, y), (tx, ty) = path.at(.2 + .76 * f)
        for side in (-1, 1):
            size = length * (1 - .45 * f) * h.rng.uniform(.88, 1.1)
            with h.at(x, y, math.atan2(ty, tx) + side * (.74 - .22 * f) + h.rng.gauss(0, .07)):
                blade = Path.curve((0, 0), (size * .3, side * 3), (size * .7, side * 4), (size, 0))
                h.leaf(blade, size * .155, OLIVE_LIGHT, OLIVE_DARK, 2.4, belly=.5, slant=.12, depth=.22)
    (x, y), (tx, ty) = path.at(1)
    with h.at(x, y, math.atan2(ty, tx)):
        h.leaf(Path([(0, 0), (length * .28, 0), (length * .56, 0)]), length * .09, OLIVE_LIGHT, OLIVE_DARK, 2.4, belly=.5, slant=.12, depth=.2)


def leaf(h, x, y, turn, size, sway=.12):
    with h.at(x, y, turn):
        h.leaf(Path.curve((0, 0), (size * .3, size * sway), (size * .7, size * sway), (size, 0)), size * .25, LEAF_LIGHT, LEAF_DARK, rib="#b5c97c")


def gypsophila(h, path, tips=9):
    h.stem(path, 1.8, STEM[1:], 1.8)
    for k in range(tips):
        v = .3 + .7 * k / (tips - 1)
        (x, y), (tx, ty) = path.at(v)
        a = math.atan2(ty, tx) + (-1) ** k * h.rng.uniform(.4, .95)
        d = h.rng.uniform(16, 34)
        tip = (x + d * math.cos(a), y + d * math.sin(a))
        h.stitch((x, y), tip, STEM[2], 1.6)
        h.shadow([(tip[0] - 1, tip[1]), (tip[0] + 1, tip[1])], 20, .24)
        for j in range(5):
            b = j * TAU / 5
            h.knot((tip[0] + 4.6 * math.cos(b), tip[1] + 4.6 * math.sin(b)), 3.3, COTTON[1 + j % 3])
        h.knot(tip, 2.7, YOLK[3])


# ------------------------------------------------------------------ the whole hoop

# month: (x, y, how far a finger may be from it)
PLACES = {
    1: (106, -456, 88), 2: (-206, -440, 84), 3: (-338, -8, 84), 4: (-2, -58, 112), 5: (322, 34, 84), 6: (134, 80, 70),
    7: (-196, -182, 122), 8: (284, -336, 86), 9: (198, -124, 116), 10: (106, -290, 80), 11: (-154, 66, 80), 12: (-52, -300, 86),
}


def greeting(h):
    """Sew the words. Returns the box around her name and where its missing dot belongs."""
    data = json.loads(pathlib.Path(__file__).with_name("lettering.json").read_text(encoding="utf-8"))
    words = {}
    for letter in data["letters"]:
        words.setdefault(letter["word"], []).append(letter)
    name, box, dot = max(words), None, None

    def extent(word):
        xs = [p[0] for l in words[word] for s in l["strokes"] for p in s]
        return min(xs), max(xs)

    for line, scale, baseline, gap in (([w for w in sorted(words) if w != name], .084, LINE_1, 25), ([name], .15, LINE_2, 0)):
        right = (sum((extent(w)[1] - extent(w)[0]) * scale for w in line) + gap * (len(line) - 1)) / 2
        for w in line:
            low, high = extent(w)
            left = right - (high - low) * scale
            place = lambda x, y: (left + (x - low) * scale, baseline + y * scale)
            shades = NAME if w == name else IVORY
            with h.sewing(.25 if w == name else GREETING + w * BEAT * 1.15, NAME_SEWN - .25 if w == name else BEAT * 1.6):
                for l in words[w]:
                    strokes = [[place(*p) for p in shape] for shape in l["strokes"]]
                    for shape in strokes:
                        h.shadow([shape[i] for i in range(0, len(shape), 9)] + [shape[0]], 11 if w == name else 8, .17)
                    h.lettering(strokes, shades, shades[1], 2.4 if w == name else 2.2, 260 * scale)
                    for x, y, r in l["dots"]:
                        if w == name:
                            dot = (*place(x, y), r * scale * 1.1)
                        else:
                            h.knot(place(x, y), r * scale * 1.05, shades[3])
            if w == name:
                ys = [baseline + p[1] * scale for l in words[w] for shape in l["strokes"] for p in shape]
                box = (left, min(ys), right, max(ys))
            right = left - gap
    with h.sewing(DOT, .1):
        h.shadow([(dot[0] - 1, dot[1]), (dot[0] + 1, dot[1])], dot[2] * 2.9, .5)
        h.knot(dot[:2], dot[2], RED_THREAD)
    return box, dot


def year(h, box):
    """٢٠ and ٢٧ in cross stitch, with her name in the heart of the year."""
    two, zero, seven = ("#..#", "#..#", "####", "#...", "#...", "#..."), ("...", "...", ".#.", "###", ".#.", "..."), ("#...#", "#...#", ".#.#.", ".#.#.", "..#..", "..#..")
    cell, y = 8.4, LINE_2 - 46
    for charts, x, start in (((two, zero), box[0] - 26 - 8.1 * cell, 0), ((two, seven), box[2] + 26, 1.5)):
        with h.sewing(YEAR + start * BEAT, BEAT * 1.5):
            for chart in charts:
                h.cross_stitch(chart, x, y, cell, {"#": IVORY[3]}, 2.7)
                x += (len(chart[0]) + 1.1) * cell


def firework(h):
    """Gold running stitch bursting out from behind the flowers."""
    rays = 58
    for i in range(rays):
        a = i * TAU / rays + .03
        c, s = math.cos(a), math.sin(a)
        if s > .42:
            continue
        rim = 1 / math.hypot(c / (RX - 30), s / (RY - 30))
        ray = Path([(0, 0), (rim * c, rim * s)])
        long = i % 2
        with h.sewing(FIREWORK + .12 * long, .7, ease=lambda f: f ** .7):
            h.running(ray, GOLD[1], 3, 12, 7, .74 if long else .84, .955)
            h.shadow([ray.at(.985)[0], ray.at(.99)[0]], 12, .3)
            h.knot(ray.at(.985)[0], 5 if long else 4, GOLD[2])


def bow(h, dot):
    x, y = TIE
    end = (x + 58, y + 88)
    # her thread: from the dot she sewed, up between the words, to the bow that ties everything together
    thread = Path.through([dot[:2], (dot[0] + 25, dot[1] - 12), (106, LINE_1 - 30), (106, LINE_1 - 66), (128, y + 100), (158, y + 76), (146, y + 44), (112, y + 54),
                           (102, y + 86), (80, y + 100), end])
    with h.sewing(THREAD_RUNS, .95, ease=lambda f: f ** 1.25):
        h.running(thread, RED_THREAD, 3, 9.5, 5, dot[2] / thread.length)
    back, front = RED[:6], RED[2:]
    with h.sewing(BOW, .75):
        h.ribbon(Path.through([end, (x + 44, y + 58), (x + 26, y + 32), (x, y)]), lambda v: 1.6 + 8.5 * min(1, v * 2.2), front, 2.5, .01)
        h.ribbon(Path.through([(x - 50, y + 104), (x - 46, y + 66), (x - 26, y + 34), (x, y)]), lambda v: 11 - 3.5 * v, front, 2.5, .03)
        for side in (-1, 1):
            h.ribbon(Path.through([(x, y - 2), (x + side * 40, y - 40), (x + side * 88, y - 44), (x + side * 114, y - 12)]), lambda v: 5 + 9 * math.sin(math.pi * v * .8), back, 2.5, .0)
            h.ribbon(Path.through([(x + side * 115, y - 16), (x + side * 98, y + 14), (x + side * 52, y + 18), (x, y + 2)]), lambda v: 5 + 11 * math.sin(math.pi * (v * .86 + .06)) ** .8, front, 2.5, .0)
        h.ribbon(Path([(x - 15, y - 1), (x + 15, y + 1)]), lambda v: 13 + 3 * math.sin(math.pi * v), front, 2.5)


def compose(seed=2027):
    h = Hoop(seed)
    at, rng = PLACES, h.rng

    def stem_to(x, y, thick=6):
        up = Path.curve(TIE, (TIE[0] + x * .1, TIE[1] - 90), (x * .72, y + 130), (x, y))
        down = Path.curve(TIE, (TIE[0] - x * .05, TIE[1] + 30), (-x * .2, TIE[1] + 56), (-x * .24, TIE[1] + 88 + rng.uniform(-9, 9)))
        with h.sewing(STEMS + rng.uniform(0, .25), 1.0):
            h.stem(up, thick, STEM)
        with h.sewing(STEMS, .55):
            h.stem(down, thick, STEM)

    # behind everything
    firework(h)
    for path, delay in ((Path.curve((-120, -200), (-230, -300), (-330, -330), (-392, -286)), .9), (Path.curve((160, -220), (240, -330), (340, -330), (404, -246)), 1.1),
                        (Path.curve((-20, -290), (-30, -400), (-34, -480), (-8, -548)), 1.0), (Path.curve((-120, 60), (-240, 90), (-330, 130), (-372, 196)), .7),
                        (Path.curve((130, 90), (230, 110), (320, 140), (366, 206)), .75)):
        with h.sewing(STEMS + delay, 1.5):
            gypsophila(h, path)
    for path, delay in ((Path.curve((-60, 100), (-190, 150), (-320, 150), (-430, 84)), .5), (Path.curve((60, 100), (200, 176), (330, 170), (432, 110)), .6),
                        (Path.curve((-180, -130), (-290, -190), (-370, -180), (-446, -104)), .8), (Path.curve((210, -160), (310, -210), (390, -190), (450, -96)), .9)):
        with h.sewing(STEMS + delay, 1.5):
            olive(h, path)
    for month in (7, 9, 4, 3, 5, 11, 6):
        stem_to(at[month][0], at[month][1])
    for args, delay in (((-230, -90, 2.85, 134), .8), ((-280, -220, 3.55, 122), .95), ((-240, -270, 4.0, 112), 1.0), ((-30, -340, -1.85, 122), 1.1), ((34, -340, -1.25, 124), 1.15),
                        ((180, -240, -.75, 134), 1.05), ((290, -170, -.32, 124), 1.0), ((284, -70, .3, 128), .9), ((-190, 10, 2.95, 128), .75), ((-70, 70, 2.45, 136), .6),
                        ((-34, 110, 2.0, 100), .55), ((60, 60, .55, 140), .65), ((36, 110, 1.05, 100), .6), ((210, 30, .5, 118), .8)):
        with h.sewing(STEMS + delay, .7):
            leaf(h, *args)

    # 2 February: khuzama
    for k, (tx, ty) in enumerate(((-304, -404), (-256, -462), (-150, -522), (-98, -494), (-204, -500))):
        with h.sewing(bloom(2) + .09 * k, 1.05, 2):
            lavender(h, Path.curve((-112, -210), (-130, -290), (tx * .84, ty + 150), (tx, ty)))

    # 1 January: almond branch
    with h.sewing(bloom(1), 1.45, 1):
        h.stem(Path.through([(30, -270), (62, -350), (96, -420), (140, -486), (166, -540)]), 7, BARK, 2.4)
        h.stem(Path.through([(88, -404), (52, -452), (40, -504)]), 4.5, BARK, 2.3)
        for bx, by, turn, size in ((168, -544, -1.0, 21), (38, -510, -1.8, 20), (192, -470, -.3, 19)):
            with h.at(bx, by):
                almond_bud(h, turn, size)
        for bx, by, r, turn, squash in ((62, -466, 42, .4, .88), (154, -494, 42, -.5, .86), (152, -424, 47, .2, .95), (88, -408, 50, 0, 1)):
            with h.at(bx, by, turn, 1, squash):
                almond(h, r)

    # 8 August: cotton
    with h.sewing(bloom(8), 1.3, 8):
        h.stem(Path.through([(160, -200), (226, -262), (270, -320), (310, -376)]), 6, BARK, 2.4)
        for bx, by, r in ((316, -384, 40), (232, -376, 43), (306, -290, 49)):
            with h.at(bx, by):
                cotton(h, r)

    # 5 May: pomegranate blossom
    with h.sewing(bloom(5), 1.25, 5):
        for bx, by, turn, s in ((346, -26, .95, 1.02), (314, 84, 1.7, 1.14)):
            with h.at(bx, by, turn):
                pomegranate(h, s)

    # 3 March: desert daisies
    with h.sewing(bloom(3), 1.25, 3):
        for bx, by, r, turn, squash in ((-372, -74, 50, .7, .82), (-384, 46, 46, -.3, .86), (-306, 0, 62, 0, .96)):
            with h.at(bx, by, turn, 1, squash):
                daisy(h, r)

    for month, sew, r, turn, squash in ((12, narcissus, 94, .3, .94), (10, marigold, 84, 0, 1), (7, sunflower, 134, .5, .96), (9, dahlia, 124, -.4, .96)):
        with h.sewing(bloom(month), 1.35, month), h.at(at[month][0], at[month][1], turn, 1, squash):
            sew(h, r)

    # breath between the big flowers
    for path, delay in ((Path.curve((-20, -120), (-10, -170), (0, -190), (14, -206)), 1.2), (Path.curve((-110, -40), (-130, -20), (-190, -10), (-236, -26)), 1.25),
                        (Path.curve((100, -10), (150, 0), (210, 10), (262, -8)), 1.3)):
        with h.sewing(STEMS + delay, 1.2):
            gypsophila(h, path, 7)

    # 6 June: jasmine, and 11 November: saffron
    with h.sewing(bloom(6), 1.3, 6):
        for bx, by, r in ((198, 54, 43), (88, 112, 41), (144, 84, 50)):
            with h.at(bx, by):
                jasmine(h, r)
    with h.sewing(bloom(11), 1.2, 11), h.at(at[11][0], at[11][1], -.35, 1, .95):
        saffron(h, 94)

    with h.sewing(bloom(4), 1.7, 4), h.at(at[4][0], at[4][1]):
        rose(h, 128)

    box, dot = greeting(h)
    bow(h, dot)
    year(h, box)
    return h, box, dot


# ------------------------------------------------------------------ the bee, and the side nobody sees

WINGS = 201                            # stitches owned by the wings may flap


def bee():
    """A little guide, facing right. It lands on the flower of the current month."""
    h = Hoop(7)
    h.shadow([(-20, 0), (18, 0)], 34, .34)
    with h.sewing(0, 0, WINGS):
        for side in (-1, 1):
            h.satin_petal(side * 2.05, 3, 33, 8.5, ["#c5d8e6", "#e9f3f9", "#ffffff"], 2.1, shape=lambda v: spoon(v, .66), cup=.5, depth=.2)
            h.satin_petal(side * 1.45, 3, 38, 9.5, ["#d5e4ee", "#f3f9fc", "#ffffff"], 2.1, shape=lambda v: spoon(v, .66), cup=.5, depth=.2)
    for i in range(26):
        x = -27 + i * 1.28
        half = 10.5 * math.sin(math.pi * min(.97, .06 + .94 * (i + 1) / 34)) ** .62
        h.stitch((x, -half), (x, half), ("#2b1a12", "#f6b01e")[(i // 5) % 2], 2.2)
    for i in range(13):
        r, a = 6.6 * math.sqrt((i + .5) / 13), i * 2.4
        h.knot((10 + r * math.cos(a), r * math.sin(a)), 3, ["#e39a14", "#ffc93f"][i % 2])
    h.knot((19.5, 0), 5.4, "#2b1a12")
    for side in (-1, 1):
        h.stitch((22, side * 2), (31, side * 8), "#2b1a12", 1.5)
        h.knot((31, side * 8), 1.7, "#2b1a12")
    return h


def reverse_side(front):
    """The back of the same cloth: skipped stitches, long jumps, knots and loose ends."""
    h = Hoop(1)
    rng, sewn = h.rng, [s for s in front.stitches if s[0] in (0, 3, 4)]
    for s in front.stitches:
        if s[0] == 2 and rng.random() < .22:
            h.shadow([(s[1], s[2]), (s[3], s[4])], s[5], .26)
    picked = [s for s in sewn if rng.random() < (.62 if s[2] > 290 else .24)]
    for kind, x1, y1, x2, y2, width, colour, *_ in picked:
        wild = 2.2 if y1 > 290 else 6
        grow = rng.uniform(-.05, .5) if y1 < 290 else .06
        dx, dy = (x2 - x1) * grow, (y2 - y1) * grow
        h.stitch((x1 - dx + rng.gauss(0, wild), y1 - dy + rng.gauss(0, wild)), (x2 + dx + rng.gauss(0, wild), y2 + dy + rng.gauss(0, wild)),
                 front.palette[colour], max(2.3, width * .85))

    def loose(a, b, colour, slack, width=2.7):
        middle = ((a[0] + b[0]) / 2 + rng.gauss(0, slack), (a[1] + b[1]) / 2 + rng.gauss(0, slack))
        line = Path.through([a, middle, b], 9)
        h.shadow([line.at(k / 5)[0] for k in range(6)], 9, .34)
        for p, q in zip(line.points, line.points[1:]):
            h.stitch(p, q, colour, width)

    colours = {1: ALMOND[2], 2: LAVENDER[4], 3: DAISY[4], 4: ROSE[8], 5: POMEGRANATE[5], 6: JASMINE[5], 7: SUNFLOWER[6], 8: COTTON[2], 9: DAHLIA[6], 10: MARIGOLD[5],
               11: SAFFRON[4], 12: NARCISSUS[4]}
    for month, (x, y, r) in PLACES.items():
        near = lambda k: (x + r * k * math.cos(t), y + r * k * math.sin(t))
        for _ in range(7):
            t = rng.uniform(0, TAU)
            a = near(rng.uniform(.4, 1))
            t += rng.uniform(1.8, 4.4)
            loose(a, near(rng.uniform(.4, 1)), colours[month], 9)
        for _ in range(2):  # a knot, and the tail nobody trimmed
            t = rng.uniform(0, TAU)
            a = near(rng.uniform(.2, .8))
            loose(a, (a[0] + rng.gauss(0, 34), a[1] + rng.uniform(26, 62)), colours[month], 13)
            h.shadow([a, (a[0] + 1, a[1])], 17, .4)
            h.knot(a, 5.6, colours[month])
    tour = [4, 7, 12, 10, 9, 6, 11, 3, 2, 1, 8, 5]
    for a, b in zip(tour, tour[1:]):
        loose(PLACES[a][:2], PLACES[b][:2], rng.choice([colours[a], STEM[2], LEAF_LIGHT[3]]), 26)
    loose((96, LINE_2 - 40), (168, LINE_2 - 20), IVORY[2], 5)
    loose((-96, LINE_2 - 30), (-150, LINE_2 - 22), IVORY[2], 5)
    loose((0, TIE[1] + 6), (74, 400), RED_THREAD, 16, 3)
    h.knot((74, 400), 8, RED_THREAD)
    loose((74, 400), (108, 452), RED_THREAD, 10, 3)
    return h
