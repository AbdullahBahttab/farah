"""Blow up flat shapes, the way a foil balloon fills with air.

A balloon starts as two flat sheets joined along a seam. Air pushes the skin out until its pull balances the
pressure, and that is an equation: -(u_xx + u_yy) = 1 inside, u = 0 along the seam. Solve it for any outline,
a petal, a heart, a letter, and the square root of u is how far the skin bulges at every point.

Only needed when a shape changes (words live in messages.py):

    pip install numpy scipy fonttools uharfbuzz skia-pathops
    python inflate.py path/to/Marhey[wght].ttf

Writes shapes.json, which build.py reads. Marhey is licensed under the SIL OFL.
"""
import base64
import json
import pathlib
import sys

import numpy as np
import pathops
import uharfbuzz as hb
from scipy.spatial import Delaunay

WEIGHT, FAT = 700, 24                     # letters are drawn this much fatter all round, like real foil letters


# ---------------------------------------------------------------- flat outlines

def curve(a, b, c, d, steps=22):
    t = np.linspace(0, 1, steps + 1)[1:, None]
    a, b, c, d = (np.array(p, float) for p in (a, b, c, d))
    return (1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * c + t ** 3 * d


def mirrored(start, *curves):
    """An outline drawn up its right side, then mirrored: petals, leaves, hearts."""
    side, pen = [np.array([start], float)], start
    for b, c, d in curves:
        side.append(curve(pen, b, c, d))
        pen = d
    side = np.concatenate(side)
    left = side[::-1] * [-1, 1]
    return np.concatenate([side, left[1:-1]])


def circle(r=1.0, steps=72):
    t = np.linspace(0, 2 * np.pi, steps, endpoint=False)
    return np.stack([np.cos(t), np.sin(t)], 1) * r


def ribbon_tail():
    side = np.concatenate([[[.1, 0]], curve((.1, 0), (.12, .3), (.2, .6), (.25, 1.02))])
    return np.concatenate([side, [[0, .86]], (side[::-1] * [-1, 1])])


OUTLINES = {   # petals stand on their base and are one unit tall
    "round": (mirrored((0, 0), ((.18, 0), (.47, .34), (.47, .63)), ((.47, .88), (.25, 1), (0, 1))), .115),
    "long": (mirrored((0, 0), ((.08, .01), (.2, .34), (.205, .72)), ((.205, .91), (.12, 1), (0, 1))), .08),
    "point": (mirrored((0, 0), ((.11, .04), (.27, .3), (.25, .56)), ((.225, .77), (.07, .93), (0, 1.04))), .09),
    "tulip": (mirrored((0, 0), ((.26, 0), (.47, .2), (.455, .5)), ((.44, .76), (.15, .93), (0, 1.06))), .085),
    "wide": (mirrored((0, 0), ((.24, .02), (.66, .3), (.63, .68)), ((.6, .97), (.2, 1.05), (0, .97))), .125),
    "sweet": (mirrored((0, 0), ((.12, .12), (.53, .45), (.53, .73)), ((.53, 1), (.13, 1.09), (0, .85))), .1),
    "leaf": (mirrored((0, 0), ((.15, .1), (.3, .4), (.25, .62)), ((.2, .82), (.06, .94), (0, 1.05))), .09),
    "loop": (mirrored((0, 0), ((.13, .08), (.5, .34), (.49, .7)), ((.48, 1.0), (.17, 1.08), (0, 1.06))), .085),
    "tail": (ribbon_tail(), .07),
    "disc": (circle(), .21),
    "heart": (mirrored((0, -1), ((.3, -.72), (1.12, -.2), (1.1, .38)), ((1.08, .92), (.32, 1.06), (0, .52))), .115),
}


# ---------------------------------------------------------------- letters and numbers

def glyphs(font_path, text):
    """Every glyph of a line of Arabic, joined up properly: (letter index, outline path)."""
    font = hb.Font(hb.Face(hb.Blob.from_file_path(font_path)))
    font.set_variations({"wght": WEIGHT})
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf)
    draw = hb.DrawFuncs()
    draw.set_move_to_func(lambda x, y, pen: pen.moveTo((x, y)))
    draw.set_line_to_func(lambda x, y, pen: pen.lineTo((x, y)))
    draw.set_quadratic_to_func(lambda a, b, x, y, pen: pen.qCurveTo((a, b), (x, y)))
    draw.set_cubic_to_func(lambda a, b, c, d, x, y, pen: pen.curveTo((a, b), (c, d), (x, y)))
    draw.set_close_path_func(lambda pen: pen.closePath())
    x, out = 0, []
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        raw, moved = pathops.Path(), pathops.Path()
        font.draw_glyph(info.codepoint, draw, raw.getPen())
        dx, dy = x + pos.x_offset, pos.y_offset
        pen = moved.getPen()
        for contour in raw.contours:
            for verb, args in contour.segments:
                getattr(pen, verb)(*[(px + dx, py + dy) for px, py in args])
        out.append((info.cluster, moved))
        x += pos.x_advance
    return out


def rings(paths):
    """Merge overlapping strokes and flatten them: a list of closed outlines, holes included."""
    merged = pathops.Path()
    pathops.union([c for p in paths for c in p.contours], merged.getPen())
    out = []
    for contour in merged.contours:
        points, pen = [], None
        for verb, args in contour.segments:
            if verb in ("moveTo", "lineTo"):
                points.append(np.array([args[0]], float))
            elif verb == "qCurveTo":
                *controls, end = args
                for i, c in enumerate(controls):
                    e = end if i == len(controls) - 1 else tuple((c[k] + controls[i + 1][k]) / 2 for k in (0, 1))
                    t = np.linspace(0, 1, 11)[1:, None]
                    points.append((1 - t) ** 2 * np.array(pen) + 2 * t * (1 - t) * np.array(c) + t * t * np.array(e))
                    pen = e
            elif verb == "curveTo":
                points.append(curve(pen, *args, steps=12))
            if args:
                pen = args[-1]
        out.append(np.concatenate(points))
    return out


def fatter(loops, by):
    """The same outlines, `by` wider all round and with soft corners: foil letters are never thin or sharp."""
    line, solid = pathops.Path(), pathops.Path()
    for path in (line, solid):
        pen = path.getPen()
        for loop in loops:
            pen.moveTo(tuple(loop[0]))
            for p in loop[1:]:
                pen.lineTo(tuple(p))
            pen.closePath()
    line.stroke(by * 2, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
    line.convertConicsToQuads()
    return rings([solid, line])


def area(ring):
    x, y = ring.T
    return float(np.sum(x * np.roll(y, -1) - y * np.roll(x, -1)) / 2)


# ---------------------------------------------------------------- air

def walk(ring, step):
    """The same closed outline with evenly spaced points."""
    closed = np.concatenate([ring, ring[:1]])
    gaps = np.linalg.norm(np.diff(closed, axis=0), axis=1)
    keep = np.concatenate([[True], gaps > 1e-9])
    closed, marks = closed[keep], np.concatenate([[0], np.cumsum(gaps[gaps > 1e-9])])
    at = np.linspace(0, marks[-1], max(8, round(marks[-1] / step)), endpoint=False)
    return np.stack([np.interp(at, marks, closed[:, k]) for k in (0, 1)], 1)


def seam_distance(points, loops):
    """How far each point is from the seam; negative outside."""
    a = np.concatenate(loops)
    b = np.concatenate([np.roll(l, -1, 0) for l in loops])
    d = b - a
    t = np.clip(np.einsum("pek,ek->pe", points[:, None] - a, d) / np.maximum(np.sum(d * d, 1), 1e-12), 0, 1)
    far = np.linalg.norm(points[:, None] - (a + t[..., None] * d), axis=2).min(1)
    up = (a[:, 1] <= points[:, None, 1]) != (b[:, 1] <= points[:, None, 1])
    with np.errstate(divide="ignore", invalid="ignore"):
        x = a[:, 0] + (points[:, None, 1] - a[:, 1]) / (b[:, 1] - a[:, 1]) * d[:, 0]
    return np.where(np.sum(up & (points[:, None, 0] < x), 1) % 2 == 1, far, -far)


def inflate(loops, cell):
    """Fill an outline with triangles, let the air in, and report the skin: points, u, slope of u, triangles."""
    loops = [walk(l, cell * .7) for l in loops]
    seam = np.concatenate(loops)
    low, high = seam.min(0), seam.max(0)
    rows = []
    for j, y in enumerate(np.arange(low[1], high[1], cell * .866)):
        xs = np.arange(low[0] + (j % 2) * cell / 2, high[0], cell)
        rows.append(np.stack([xs, np.full_like(xs, y)], 1))
    inner = np.concatenate(rows)
    inner = inner[seam_distance(inner, loops) > cell * .55]
    points = np.concatenate([seam, inner])
    triangles = Delaunay(points).simplices
    triangles = triangles[seam_distance(points[triangles].mean(1), loops) > 0]
    p = points[triangles]
    twice = (p[:, 1, 0] - p[:, 0, 0]) * (p[:, 2, 1] - p[:, 0, 1]) - (p[:, 2, 0] - p[:, 0, 0]) * (p[:, 1, 1] - p[:, 0, 1])
    triangles[twice < 0] = triangles[twice < 0][:, ::-1]
    triangles, p, twice = triangles[abs(twice) > 1e-9], points[triangles][abs(twice) > 1e-9], abs(twice[abs(twice) > 1e-9])
    p = points[triangles]
    row = np.floor((p[:, :, 1].mean(1) - low[1]) / (cell * .866))              # row by row: neighbours share corners, and graphics cards love that
    order = np.lexsort((p[:, :, 0].mean(1), row))
    triangles, p, twice = triangles[order], p[order], twice[order]
    slope = np.stack([np.stack([p[:, (i + 1) % 3, 1] - p[:, (i + 2) % 3, 1], p[:, (i + 2) % 3, 0] - p[:, (i + 1) % 3, 0]], 1) for i in range(3)], 1) / twice[:, None, None]
    n = len(points)
    pull, push = np.zeros((n, n)), np.zeros(n)
    local = np.einsum("tik,tjk->tij", slope, slope) * (twice / 2)[:, None, None]
    np.add.at(pull, (triangles[:, :, None].repeat(3, 2), triangles[:, None, :].repeat(3, 1)), local)
    np.add.at(push, triangles, (twice / 6)[:, None].repeat(3, 1))
    free = np.arange(len(seam), n)
    free = free[np.diag(pull)[free] > 0]
    u = np.zeros(n)
    u[free] = np.linalg.solve(pull[np.ix_(free, free)], push[free])
    tilt = np.einsum("tik,ti->tk", slope, u[triangles])
    total, weight = np.zeros((n, 2)), np.zeros(n)
    np.add.at(total, triangles, (tilt * twice[:, None])[:, None].repeat(3, 1))
    np.add.at(weight, triangles, twice[:, None].repeat(3, 1))
    return points, u, total / np.maximum(weight, 1e-12)[:, None], triangles


def packed(loops, cell):
    points, u, slope, triangles = inflate(loops, cell)
    size, air, lean = abs(points).max(), u.max(), abs(slope).max()
    skin = np.concatenate([np.round(points / size * 32767), np.round(slope / lean * 32767)], 1).astype("<i2")
    text = lambda a: base64.b64encode(a.tobytes()).decode()
    return {"n": len(points), "t": len(triangles), "size": round(float(size), 5), "air": round(float(air), 6), "lean": round(float(lean), 5),
            "skin": text(skin), "u": text(np.round(u / air * 65535).astype("<u2")), "tri": text(triangles.astype("<u2"))}


# ---------------------------------------------------------------- everything the party needs

def letters(font_path):
    """Letters come as separate balloons. Returns outlines in a common scale and where each one hangs."""
    out, place = {}, {}

    def add(name, loops, unit, cell):
        ring = np.concatenate(loops)
        middle = (ring.min(0) + ring.max(0)) / 2
        out[name] = ([(l - middle) / unit for l in loops], cell)
        return [round(float(v), 4) for v in middle / unit]

    def outer_first(loops):
        """Separate balloons: each outline with the holes inside it, largest first."""
        inside = lambda a, b: seam_distance(a[:1], [b])[0] > 0
        whole = [l for l in loops if not any(inside(l, o) for o in loops if o is not l)]
        whole.sort(key=lambda l: -abs(area(l)))
        return [[l, *(h for h in loops if h is not l and inside(h, l))] for l in whole]

    for digit, name in zip("٢٦٧", ("two", "six", "seven")):              # the Arabic zero is a dot: a round balloon will do
        loops = fatter(rings([p for _, p in glyphs(font_path, digit)]), FAT)
        add(name, loops, max(np.ptp(np.concatenate(loops), axis=0)) / 2, .055)

    unit, name = 420.0, glyphs(font_path, "فرح")
    joined = outer_first(rings([p for i, p in name if i in (0, 1)]))       # the first two letters hold hands
    place["dot"] = [round(float(v), 4) for v in joined[1][0].mean(0) / unit]    # and their dot becomes a heart
    place["fr"] = add("fr", fatter(joined[0], FAT), unit, .06)
    place["h"] = add("h", fatter(rings([p for i, p in name if i == 2]), FAT), unit, .06)

    unit = 560.0
    place["love"] = []
    for k, loops in enumerate(outer_first(rings([p for _, p in glyphs(font_path, "أحبكِ")]))):
        loops = fatter(loops, FAT * (.7 if k < 2 else .5))
        place["love"].append(["love%d" % k, *add("love%d" % k, loops, unit, .055 if k < 2 else .032)])
    return out, place


def main(font_path):
    shapes, place = letters(font_path)
    shapes = {**{k: ([o], c) for k, (o, c) in OUTLINES.items()}, **shapes}
    data = {name: packed(loops, cell) for name, (loops, cell) in shapes.items()}
    out = pathlib.Path(__file__).with_name("shapes.json")
    out.write_text(json.dumps({"place": place, "shapes": data}, separators=(",", ":")), encoding="utf-8")
    for name, d in data.items():
        print(f"{name:7} {d['n']:5} points {d['t']:5} triangles   bulge {d['air'] ** .5:.3f}")
    print("place", place)
    print(f"{out.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main(sys.argv[1])
