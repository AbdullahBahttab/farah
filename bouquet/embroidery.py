"""A small embroidery machine.

Nothing here draws a picture. Every function lays real stitches, one thread at a time and
in sewing order, exactly the way they would go into the fabric. The web page then sews
them again, in the same order, in front of whoever opens it.
"""
import math
import random
from contextlib import contextmanager

THREAD, KNOT, SHADOW, BLEND, EDGE = 0, 1, 2, 3, 4   # BLEND thins out at both ends, EDGE only at its second end
GOLDEN_ANGLE = math.pi * (3 - math.sqrt(5))


def mixed(shades, count=9):
    """More thread colours between the given ones, for soft shading."""
    rgb = [[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in shades]
    out = []
    for k in range(count):
        t = k / (count - 1) * (len(rgb) - 1)
        i = min(int(t), len(rgb) - 2)
        out.append("#" + "".join(f"{round(a + (b - a) * (t - i)):02x}" for a, b in zip(rgb[i], rgb[i + 1])))
    return out


# ---------------------------------------------------------------- outlines and paths

def lens(v, belly=.5, sharp=1.0):
    """Pointed at both ends, widest at `belly`."""
    return max(0.0, math.sin(math.pi * v ** (math.log(.5) / math.log(belly)))) ** sharp


def spoon(v, belly=.68):
    """Narrow base, round tip."""
    if v < belly:
        return math.sin(math.pi / 2 * v / belly) ** .85
    return math.sqrt(max(0.0, 1 - ((v - belly) / (1 - belly)) ** 2))


class Path:
    """A line you can walk along by distance: 0 is the start, 1 is the end."""

    def __init__(self, points):
        self.points = points
        self.marks = [0.0]
        for a, b in zip(points, points[1:]):
            self.marks.append(self.marks[-1] + math.dist(a, b))
        self.length = self.marks[-1]

    @classmethod
    def curve(cls, a, b, c, d, steps=48):
        def point(t):
            s = 1 - t
            return tuple(s**3 * a[k] + 3*s*s*t * b[k] + 3*s*t*t * c[k] + t**3 * d[k] for k in (0, 1))
        return cls([point(i / steps) for i in range(steps + 1)])

    @classmethod
    def through(cls, points, steps=14):
        """Smooth line through every given point."""
        p = [points[0], *points, points[-1]]
        out = [points[0]]
        for i in range(1, len(p) - 2):
            for s in range(1, steps + 1):
                t = s / steps
                out.append(tuple(.5 * (2*p[i][k] + (p[i+1][k] - p[i-1][k]) * t
                                       + (2*p[i-1][k] - 5*p[i][k] + 4*p[i+1][k] - p[i+2][k]) * t*t
                                       + (3*p[i][k] - p[i-1][k] - 3*p[i+1][k] + p[i+2][k]) * t**3) for k in (0, 1)))
        return cls(out)

    def at(self, v):
        d = min(max(v, 0), 1) * self.length
        lo, hi = 0, len(self.marks) - 1
        while hi - lo > 1:
            mid = (lo + hi) // 2
            lo, hi = (mid, hi) if self.marks[mid] <= d else (lo, mid)
        a, b = self.points[lo], self.points[hi]
        span = self.marks[hi] - self.marks[lo] or 1
        t = (d - self.marks[lo]) / span
        return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), ((b[0] - a[0]) / span, (b[1] - a[1]) / span)

    def beside(self, v, offset):
        (x, y), (tx, ty) = self.at(v)
        return x - ty * offset, y + tx * offset


# ---------------------------------------------------------------- the machine

class Hoop:
    def __init__(self, seed=2027):
        self.rng = random.Random(seed)
        self.stitches = []   # [kind, x1, y1, x2, y2, width, colour, bend, owner, start]
        self.palette = []
        self._matrix = (1, 0, 0, 1, 0, 0)
        self._owner = 0

    @contextmanager
    def at(self, x=0, y=0, turn=0, sx=1, sy=None):
        """Work around another centre, turned and squashed (a squashed flower looks sideways)."""
        old = a, b, c, d, e, f = self._matrix
        sy = sx if sy is None else sy
        ca, sa = math.cos(turn), math.sin(turn)
        self._matrix = (a*ca*sx + c*sa*sx, b*ca*sx + d*sa*sx, -a*sa*sy + c*ca*sy, -b*sa*sy + d*ca*sy, a*x + c*y + e, b*x + d*y + f)
        yield
        self._matrix = old

    @contextmanager
    def sewing(self, start, seconds, owner=0, ease=lambda f: f):
        """Everything stitched inside is spread over `seconds`, beginning at `start`."""
        first, before = len(self.stitches), self._owner
        self._owner = owner or before
        yield
        self._owner = before
        count = len(self.stitches) - first
        for i in range(count):
            self.stitches[first + i][9] = start + seconds * ease(i / count)

    # -- single stitches

    def _put(self, kind, p, q, width, colour, bend):
        a, b, c, d, e, f = self._matrix
        if colour not in self.palette:
            self.palette.append(colour)
        self.stitches.append([kind, a*p[0] + c*p[1] + e, b*p[0] + d*p[1] + f, a*q[0] + c*q[1] + e, b*q[0] + d*q[1] + f,
                              width, self.palette.index(colour), bend, self._owner, 0.0])

    def stitch(self, p, q, colour, width=2.7, bend=0.0, kind=THREAD):
        self._put(kind, p, q, width, colour, bend)

    def knot(self, p, r, colour):
        self._put(KNOT, p, p, r * 2, colour, 0)

    def shadow(self, points, blur=15, depth=.32):
        for p, q in zip(points, points[1:]) if depth else ():
            self._put(SHADOW, p, q, blur, "#0b1220", depth)

    def shade(self, shades, v, spread=.1):
        """Pick a thread for position v (0 = first shade, 1 = last) with a little human wobble."""
        i = (v + self.rng.gauss(0, spread)) * (len(shades) - 1)
        return shades[min(max(round(i), 0), len(shades) - 1)]

    # -- petals

    def satin_petal(self, angle, r0, r1, half, shades, width=2.6, shape=spoon, cup=.45, splits=1, bend=0.0, depth=.32):
        """Narrow petal: threads lie side by side along it, trimmed to the outline."""
        ca, sa, length, rng = math.cos(angle), math.sin(angle), r1 - r0, self.rng

        def place(v, s):
            r, s = r0 + length * v, s + bend * length * v * v
            return r * ca - s * sa, r * sa + s * ca

        table = [(i / 40, half * shape(i / 40)) for i in range(41)]
        self.shadow([place(v, -half * shape(v)) for v in (.3, .7, .93)] + [place(1, 0)]
                    + [place(v, half * shape(v)) for v in (.93, .7, .3)], 13, depth)
        count = max(3, round(2 * half / (width * .78)))
        for i in range(count):
            s = half * (2 * (i + .5) / count - 1)
            inside = [v for v, h in table if h >= abs(s)]
            if not inside:
                continue
            low, high = inside[0], inside[-1]
            cuts = [high] + [high + (low - high) * (k + rng.uniform(-.22, .22)) / splits for k in range(1, splits)] + [low]
            for k in range(splits):
                a, b = cuts[k], cuts[k + 1]
                self.stitch(place(min(1, a + (.05 if k else 0)), s), place(b, s * (.55 + .45 * b)),
                            self.shade(shades, (a + b) / 2 if splits > 1 else .5 + .5 * (1 - abs(s) / half)), width, cup * (a + b - 1),
                            THREAD if splits == 1 else BLEND if k else EDGE)

    def fan_petal(self, angle, r0, r1, spread, shades, width=2.8, rows=3, droop=.36, power=2.6, notch=0.0, ruffle=0.0,
                  swirl=0.0, cup=.55, lip=None, depth=.34, blur=17, density=.76):
        """Wide petal in long-and-short stitch: rows of uneven stitches that melt one shade into the next."""
        rng, phase = self.rng, self.rng.uniform(0, 6)

        def edge(u):
            r = r1 * (1 - droop * abs(u) ** power)
            r *= 1 - notch * math.exp(-(u / .2) ** 2)
            return r * (1 + ruffle * math.sin(u * 8 + phase))

        def place(u, v):
            r = r0 + (edge(u) - r0) * v
            a = angle + u * spread * (1 - .12 * v) + swirl * v
            return r * math.cos(a), r * math.sin(a)

        self.shadow([place(-1, .4), place(-1, .8), place(-.86, 1), place(-.45, 1), place(0, 1), place(.45, 1), place(.86, 1), place(1, .8), place(1, .4)], blur, depth)
        self._padding(place, 2 * spread * (r0 + (r1 - r0) * .6), shades)
        bounds = {1: [(1, 0)], 2: [(1, .42), (.6, 0)], 3: [(1, .56), (.74, .28), (.42, 0)], 4: [(1, .64), (.8, .42), (.56, .2), (.32, 0)]}[rows]
        for k, (outer, inner) in enumerate(bounds):
            middle = (outer + inner) / 2
            count = max(3, int(2 * spread * (r0 + (r1 - r0) * middle) / (width * density)))
            for i in range(count):
                u = 2 * (i + .5) / count - 1
                a = outer + (rng.uniform(-.1, .1) if k else rng.uniform(-.015, .015))
                b = max(0, inner + rng.uniform(-.1, .1))
                tone = middle - .3 * abs(u) ** 3
                self.stitch(place(u, a), place(u, b), self.shade(shades, tone), width, cup * (a + b - 1), BLEND if k else EDGE)
        if lip:  # the rolled edge of a rose petal: short stitches crossing the rim
            count = int(2 * spread * r1 * .8 / (width * .7))
            for i in range(count):
                u = (2 * (i + .5) / count - 1) * .84
                t = (1 - (u / .84) ** 2) ** .6
                self.stitch(place(u - .07, 1.02), place(u + .07, 1 - .015 - .075 * t), self.shade(lip, t), width * .92, .5)

    def _padding(self, place, across, shades):
        """A few thick threads laid first, so no cloth shows between the fine ones."""
        count = max(3, round(across / 3.6))
        for i in range(count):
            u = 1.9 * (i + .5) / count - .95
            for a, b in ((.955, .5), (.56, .06)):
                self.stitch(place(u, a), place(u, b), self.shade(shades, (a + b) / 2 - .06, .04), 4.8, 0)

    def tepal(self, angle, r0, r1, half, shades, width=2.8, rows=3, belly=.52, sharp=.75, cup=.5, veins=None, depth=.34):
        """Broad pointed petal (narcissus, crocus): long-and-short rows that gather at the tip."""
        rng, ca, sa, length = self.rng, math.cos(angle), math.sin(angle), r1 - r0

        def place(u, v):
            r, s = r0 + length * v, u * half * lens(v, belly, sharp)
            return r * ca - s * sa, r * sa + s * ca

        self.shadow([place(-1, v) for v in (.15, .45, .75, .95)] + [place(1, v) for v in (.95, .75, .45, .15)], 16, depth)
        self._padding(place, 2 * half, shades)
        for k in range(rows):
            outer, inner = 1 - k / rows, 1 - (k + 1.3) / rows
            count = max(3, int(2 * half * lens((outer + max(0, inner)) / 2, belly, sharp) / (width * .74)))
            for i in range(count):
                u = 2 * (i + .5) / count - 1
                a = min(.995, outer + (rng.uniform(-.09, .09) if k else 0))
                b = max(0, inner + rng.uniform(-.09, .09))
                vein = veins and (abs(u) < .09 or (abs(abs(u) - .42) < .06 and a < .9))
                self.stitch(place(u, a), place(u, b), self.shade(veins if vein else shades, (a + b) / 2 - .25 * abs(u) ** 3), width, cup * (a + b - 1), BLEND if k else EDGE)

    def dome(self, radius, size, shades, count):
        """French knots packed the way a sunflower packs its seeds."""
        for i in reversed(range(count)):
            f = (i + .5) / count
            r, a = radius * math.sqrt(f), i * GOLDEN_ANGLE
            self.knot((r * math.cos(a), r * math.sin(a)), size * self.rng.uniform(.9, 1.1), self.shade(shades, 1 - f, .16))

    # -- greenery

    def leaf(self, path, half, light, dark, width=2.6, belly=.42, slant=.17, rib=None, depth=.32):
        """Fishbone stitch: two halves leaning on a middle vein, so each catches the light differently."""
        self.shadow([path.beside(v, half * lens(v, belly)) for v in (.12, .4, .7, 1)], 14, depth)
        self.shadow([path.beside(v, -half * lens(v, belly)) for v in (.12, .4, .7, 1)], 14, depth)
        count = int(path.length / (width * .84))
        for i in range(count + 1):
            v = 1 - i / count
            for side, shades in ((1, light), (-1, dark)):
                h = half * lens(v, belly) if v > 0 else 0
                self.stitch(path.beside(v, side * h), path.at(max(0, v - slant - .03))[0], self.shade(shades, v), width, .3)
        if rib:
            self.stem(Path([path.at(k / 12)[0] for k in range(12)]), 2, [rib], width * .8)

    def stem(self, path, thick, shades, width=2.5):
        """Stem stitch: short, overlapping, slightly slanted, like a rope."""
        rows, count = max(1, round(thick / (width * .8))), max(2, int(path.length / 9))
        for i in range(count):
            for r in range(rows):
                off, k = (r - (rows - 1) / 2) * width * .8, i + (r * .37) % 1
                self.stitch(path.beside(min(1, k / count), off - width * .22), path.beside(min(1, (k + 1.8) / count), off + width * .22),
                            self.shade(shades, (r + .5) / rows, .14), width, .1)

    def ribbon(self, path, half, shades, width=2.6, slant=.0, start=0.0, end=1.0, depth=.36):
        """Satin stitch across a band; `half` is a function of the position along it."""
        self.shadow([path.beside(start + (end - start) * k / 9, 0) for k in range(10)], half(.5) * 2 + 16, depth)
        count = int(path.length * (end - start) / (width * .74))
        for i in range(count + 1):
            v = start + (end - start) * i / count
            h = half(v)
            self.stitch(path.beside(min(1, v + slant), h), path.beside(max(0, v - slant), -h), self.shade(shades, v), width, 0)

    def running(self, path, colour, width=2.6, dash=9, gap=6, begin=0.0, end=1.0):
        d, stop = begin * path.length, end * path.length
        while d < stop:
            self.stitch(path.at(d / path.length)[0], path.at(min(stop, d + dash) / path.length)[0], colour, width, 0)
            d += dash + gap

    # -- letters

    def lettering(self, shapes, shades, base, width=2.5, limit=20.0):
        """Fill letter strokes with satin stitch that turns with the pen.

        From every point on the outline a thread crosses straight over to the other side.
        A flat underlay goes in first, the way it does under real satin lettering."""
        edges = [(a, b) for shape in shapes for a, b in zip(shape, shape[1:] + shape[:1]) if a != b]

        lean = (math.cos(.62), math.sin(.62))
        across = [x * -lean[1] + y * lean[0] for shape in shapes for x, y in shape]
        at = min(across) + .8
        while at < max(across):
            hits = []
            for (x1, y1), (x2, y2) in edges:
                d1, d2 = x1 * -lean[1] + y1 * lean[0] - at, x2 * -lean[1] + y2 * lean[0] - at
                if (d1 < 0) != (d2 < 0):
                    t = d1 / (d1 - d2)
                    hits.append((x1 + (x2 - x1) * t) * lean[0] + (y1 + (y2 - y1) * t) * lean[1])
            hits.sort()
            for s, e in zip(hits[::2], hits[1::2]):
                s, e = s + .7, e - .7
                pieces = max(1, round((e - s) / 14))
                for k in range(pieces):
                    a, b = (s + (e - s) * (k + j) / pieces for j in (0, 1))
                    if b - a > .5:
                        self.stitch((a * lean[0] - at * lean[1], a * lean[1] + at * lean[0]), (b * lean[0] - at * lean[1], b * lean[1] + at * lean[0]), base, width, 0)
            at += width * .8

        for shape in shapes:
            ring = Path(shape + shape[:1])
            count = max(8, int(ring.length / (width * .62)))
            points = [ring.at(i / count)[0] for i in range(count)]
            normals = []
            for i in range(count):
                (ax, ay), (bx, by) = points[(i - 3) % count], points[(i + 3) % count]
                d = math.hypot(bx - ax, by - ay) or 1
                normals.append(((by - ay) / d, -(bx - ax) / d))
            for i, (x, y) in enumerate(points):
                nx, ny = (sum(normals[(i + k) % count][j] for k in range(-3, 4)) for j in (0, 1))
                d = math.hypot(nx, ny) or 1
                nx, ny = nx / d, ny / d
                reach = limit * 3
                for (x1, y1), (x2, y2) in edges:
                    ex, ey = x2 - x1, y2 - y1
                    det = nx * -ey + ny * ex
                    if abs(det) < 1e-9:
                        continue
                    t = ((x1 - x) * -ey + (y1 - y) * ex) / det
                    u = (nx * (y1 - y) - ny * (x1 - x)) / det
                    if 1.2 < t < reach and 0 <= u <= 1:
                        reach = t
                if reach <= limit:
                    self.stitch((x - nx * .4, y - ny * .4), (x + nx * (reach + .4), y + ny * (reach + .4)), self.shade(shades, .45, .22), width, 0)

    def cross_stitch(self, rows, x, y, cell, colours, width=2.4):
        """Counted cross stitch from a little chart of characters."""
        for j, row in enumerate(rows):
            for i, mark in enumerate(row):
                if mark in colours:
                    a, b, c, d = x + i * cell, y + j * cell, x + (i + .92) * cell, y + (j + .92) * cell
                    self.stitch((a, d), (c, b), colours[mark], width, 0)
                    self.stitch((a, b), (c, d), colours[mark], width, 0)
