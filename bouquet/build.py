"""Sew the bouquet and write the web page.

    python build.py

Needs nothing but Python 3.9+. Words live in messages.py, flowers in flowers.py.
The result is ../2027/index.html: one self-contained file, ready for GitHub Pages.
"""
import base64
import json
import pathlib
import re
import struct

import flowers
import messages

HERE = pathlib.Path(__file__).parent
OUT = HERE.parent / "2027"


def pack(hoop, palette):
    """Stitches -> bytes, one column at a time, so the page compresses well on its way to the phone."""
    columns, px, py = [[] for _ in range(10)], 0, 0
    for kind, x1, y1, x2, y2, width, colour, bend, owner, start in hoop.stitches:
        x, y, u, v = (round(c * 16) for c in (x1, y1, x2, y2))
        shade = hoop.palette[colour]
        if shade not in palette:
            palette.append(shade)
        row = (x - px, y - py, u - x, v - y, round(start * 1000), min(255, round(width * 8)), palette.index(shade), round(max(-1, min(1, bend)) * 127), owner, kind)
        px, py = x, y
        for column, value in zip(columns, row):
            column.append(value)
    out = bytearray(struct.pack("<I", len(hoop.stitches)))
    for i, column in enumerate(columns):
        out += bytes(v & 255 for v in column)
        if i < 5:
            out += bytes(v >> 8 & 255 for v in column)
    return base64.b64encode(bytes(out)).decode()


def words():
    m = messages
    return {
        "sewn": m.SEWN, "askBefore": m.ASK_BEFORE, "askAfter": m.ASK_AFTER, "letterOf": m.LETTER_OF, "shut": m.SEWN_SHUT,
        "backLabel": m.BACK_LABEL, "backTitle": m.BACK_TITLE, "backText": m.BACK_TEXT, "backWish": m.BACK_WISH,
        "soundOn": m.SOUND_ON, "soundOff": m.SOUND_OFF, "flowers": m.FLOWERS,
    }


def main():
    front, box, dot = flowers.compose()
    palette = []
    stitches = {"front": pack(front, palette), "back": pack(flowers.reverse_side(front), palette), "bee": pack(flowers.bee(), palette)}
    assert len(palette) <= 256, f"{len(palette)} thread colours, the page can hold 256"

    f = flowers
    hoop = {"rx": f.RX, "ry": f.RY, "name": [round(v, 1) for v in box], "dot": [round(v, 1) for v in dot], "places": [f.PLACES[m] for m in range(1, 13)]}
    time = {"tap": f.TAP, "dot": f.DOT, "thread": f.THREAD_RUNS, "stems": f.STEMS, "first": f.FIRST_NOTE, "beat": f.BEAT, "rhythm": f.RHYTHM,
            "year": f.YEAR, "dawn": [f.bloom(7), f.GREETING + 1.6]}
    script = "\n".join([
        *(f"const {name} = {json.dumps(value, ensure_ascii=False)};" for name, value in
          (("STITCHES", stitches), ("PALETTE", "".join(c[1:] for c in palette)), ("HOOP", hoop), ("TIME", time), ("WORDS", words()))),
        *((HERE / "web" / name).read_text(encoding="utf-8") for name in ("shaders.js", "engine.js", "app.js")),
    ])

    font = lambda name: base64.b64encode((HERE / "fonts" / name).read_bytes()).decode()
    fill = {k: v for k, v in vars(messages).items() if k.isupper() and isinstance(v, str)}
    fill["STYLE"] = (HERE / "web" / "style.css").read_text(encoding="utf-8").replace("{{MARHEY}}", font("marhey.woff2")).replace("{{PLAYPEN}}", font("playpen.woff2"))
    fill["SCRIPT"] = script.replace("</script", "<\\/script")
    page = re.sub(r"\{\{(\w+)\}\}", lambda m: fill[m[1]], (HERE / "web" / "page.html").read_text(encoding="utf-8"))
    OUT.mkdir(exist_ok=True)
    (OUT / "index.html").write_text(page, encoding="utf-8", newline="\n")
    print(f"{len(front.stitches):,} stitches in front, {(OUT / 'index.html').stat().st_size / 1024:.0f} KB -> {OUT / 'index.html'}")


if __name__ == "__main__":
    main()
