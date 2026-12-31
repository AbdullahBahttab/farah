"""Turn a line of Arabic type into outlines the embroidery code can sew.

Only needed when the *stitched* words change (everything else lives in messages.py):

    pip install fonttools uharfbuzz skia-pathops
    python lettering.py path/to/Marhey[wght].ttf

Writes lettering.json, which build.py reads. Marhey is licensed under the SIL OFL.
"""
import json
import math
import pathlib
import sys

import pathops
import uharfbuzz as hb

TEXT = "كل عام وأنتِ فرح"
WEIGHT = 640
CURVE_STEPS = 9


def shaped_glyphs(font_path):
    """Yield (character index, x, y, pathops.Path) for every glyph, joined up properly."""
    face = hb.Face(hb.Blob.from_file_path(font_path))
    font = hb.Font(face)
    font.set_variations({"wght": WEIGHT})
    buf = hb.Buffer()
    buf.add_str(TEXT)
    buf.guess_segment_properties()
    hb.shape(font, buf)

    draw = hb.DrawFuncs()
    draw.set_move_to_func(lambda x, y, pen: pen.moveTo((x, y)))
    draw.set_line_to_func(lambda x, y, pen: pen.lineTo((x, y)))
    draw.set_quadratic_to_func(lambda a, b, x, y, pen: pen.qCurveTo((a, b), (x, y)))
    draw.set_cubic_to_func(lambda a, b, c, d, x, y, pen: pen.curveTo((a, b), (c, d), (x, y)))
    draw.set_close_path_func(lambda pen: pen.closePath())

    x = 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        path = pathops.Path()
        font.draw_glyph(info.codepoint, draw, path.getPen())
        path.simplify()  # merge overlapping strokes so the needle sees one clean shape
        yield info.cluster, x + pos.x_offset, pos.y_offset, path
        x += pos.x_advance


def polygons(path, dx, dy):
    """Flatten a path to polygons, y pointing down."""
    result = []
    for contour in path.contours:
        points, pen = [], None
        for verb, args in contour.segments:
            if verb in ("moveTo", "lineTo"):
                points.append(args[0])
            elif verb == "qCurveTo":
                *controls, end = args
                for i, c in enumerate(controls):
                    e = end if i == len(controls) - 1 else tuple((c[k] + controls[i + 1][k]) / 2 for k in (0, 1))
                    for s in range(1, CURVE_STEPS + 1):
                        t = s / CURVE_STEPS
                        points.append(tuple((1 - t) ** 2 * pen[k] + 2 * t * (1 - t) * c[k] + t * t * e[k] for k in (0, 1)))
                    pen = e
            elif verb == "curveTo":
                c, d, e = args
                for s in range(1, CURVE_STEPS + 1):
                    t = s / CURVE_STEPS
                    points.append(tuple((1 - t) ** 3 * pen[k] + 3 * t * (1 - t) ** 2 * c[k] + 3 * t * t * (1 - t) * d[k] + t ** 3 * e[k] for k in (0, 1)))
            if args:
                pen = args[-1]
        result.append([[round(x + dx, 1), round(-(y + dy), 1)] for x, y in points])
    return result


def area(polygon):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(polygon, polygon[1:] + polygon[:1])) / 2


def dots_in(polygon):
    """Centres and radius if this shape is one dot or two touching dots, otherwise nothing."""
    if area(polygon) > 0:  # the eye of a letter is a hole and winds the other way
        return []
    xs, ys = [p[0] for p in polygon], [p[1] for p in polygon]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    x, y = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    if not 150 < h < 220:
        return []
    count = {1: 1, 2: 2}.get(round(w / h), 0)
    r = math.sqrt(-area(polygon) / math.pi / count) if count else 0
    return [[round(x + (i - (count - 1) / 2) * (w - h), 1), round(y, 1), round(r, 1)] for i in range(count)]


def main(font_path):
    letters = []
    for index, dx, dy, path in shaped_glyphs(font_path):
        shapes = polygons(path, dx, dy)
        dots = [d for s in shapes for d in dots_in(s)]
        strokes = [s for s in shapes if not dots_in(s)]
        if not shapes:
            continue
        letters.append({
            "char": TEXT[index],
            "word": TEXT[:index].count(" "),
            "strokes": strokes,
            "dots": dots,
        })
    letters.reverse()  # reading order: right to left
    out = pathlib.Path(__file__).with_name("lettering.json")
    out.write_text(json.dumps({"text": TEXT, "letters": letters}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for l in letters:
        print(l["char"].encode("unicode_escape").decode(), "word", l["word"], "strokes", [(len(s), round(area(s))) for s in l["strokes"]], "dots", l["dots"])


if __name__ == "__main__":
    main(sys.argv[1])
