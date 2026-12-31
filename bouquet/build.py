"""Tie the bouquet and write the web page.

    python build.py

Needs nothing but Python 3.9+. Words live in messages.py, flowers in flowers.py, the air in inflate.py.
The result is ../2027/index.html: one self-contained file, ready for GitHub Pages.
"""
import base64
import json
import pathlib
import re

import flowers
import messages

HERE = pathlib.Path(__file__).parent
OUT = HERE.parent / "2027"
LITTLE = re.compile(r"(?<!\S)([وف]?(?:لا|لم|لن|ما|من|في|إن|أن|كم|هو|إلى|على|عند)) ")
SCRIPTS = ("shaders.js", "stage.js", "music.js", "party.js", "app.js")


def held(words):
    """Little words hold on to the next one, so no line ends in a lonely لا."""
    if isinstance(words, str):
        return LITTLE.sub("\\1\u00a0", LITTLE.sub("\\1\u00a0", words))
    return {k: held(v) for k, v in words.items()} if isinstance(words, dict) else [held(v) for v in words]


def main():
    baked = json.loads((HERE / "shapes.json").read_text(encoding="utf-8"))
    m = messages
    words = {
        "oldLine": m.OLD_LINE, "oldHow": m.OLD_HOW, "gone": m.OLD_GONE, "newLine": m.NEW_LINE, "newHow": m.NEW_HOW, "more": m.NEW_MORE,
        "play": m.PLAY, "playMore": m.PLAY_MORE, "allRead": m.ALL_READ, "love": m.LOVE, "comeBack": m.COME_BACK, "today": m.TODAY, "daily": m.DAILY, "soundOn": m.SOUND_ON, "soundOff": m.SOUND_OFF,
        "flowers": m.FLOWERS, "hello": m.HELLO,
    }
    script = "\n".join([
        *(f"const {name} = {json.dumps(value, ensure_ascii=False, separators=(',', ':'))};" for name, value in
          (("SHAPES", baked["shapes"]), ("PLACE", baked["place"]), ("PARTY", flowers.party()), ("WORDS", held(words)))),
        *((HERE / "web" / name).read_text(encoding="utf-8") for name in SCRIPTS),
    ])
    font = lambda name: base64.b64encode((HERE / "fonts" / name).read_bytes()).decode()
    fill = {k: v for k, v in vars(messages).items() if k.isupper() and isinstance(v, str)}
    fill["STYLE"] = (HERE / "web" / "style.css").read_text(encoding="utf-8").replace("{{MARHEY}}", font("marhey.woff2")).replace("{{PLAYPEN}}", font("playpen.woff2"))
    fill["SCRIPT"] = script.replace("</script", "<\\/script")
    page = re.sub(r"\{\{(\w+)\}\}", lambda found: fill[found[1]], (HERE / "web" / "page.html").read_text(encoding="utf-8"))
    OUT.mkdir(exist_ok=True)
    (OUT / "index.html").write_text(page, encoding="utf-8", newline="\n")
    balloons = sum(len(f["parts"]) for f in flowers.party()["flowers"])
    print(f"{balloons} balloons in {len(flowers.BOUQUET)} flowers, {(OUT / 'index.html').stat().st_size / 1024:.0f} KB -> {OUT / 'index.html'}")


if __name__ == "__main__":
    main()
