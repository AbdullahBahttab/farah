"""Twelve balloon flowers and one big heart, and where each of them sits in the bouquet.

Every flower is a list of balloons. A balloon is: which flat shape, its angle around the middle of the flower, how far
out it starts, how high it sits, how much it leans towards you, how wide / long / plump it is, and its two colours.
"""
LATEX, FOIL, FACE, FACE_ON_DARK, LEAF = 0, 1, 2, 3, 4
TURN = 6.283185307


def balloon(shape, angle, out, up, lean, wide, long, plump, colours, kind=LATEX, curl=(0, 0), shade=.5):
    return [shape, round(angle, 4), out, up, lean, wide, long, plump, *colours, kind, *curl, shade]


def ring(shape, count, out, up, lean, long, colours, wide=1.0, plump=1.35, start=0.0, curl=(-.1, -.12), shade=.55):
    """Petals all the way round. Neighbours sit a hair higher and lower, so they overlap instead of colliding."""
    return [balloon(shape, TURN * (k + start) / count, out, up + (.05 if k % 2 else 0), lean, long * wide, long, plump * long, colours, LATEX, curl, shade) for k in range(count)]


def middle(size, colours, up=.12, kind=FACE, plump=1.0):
    return [balloon("disc", 0, 0, up, 0, size, size, plump * size, colours, kind)]


FLOWERS = {
    "sunflower": ring("point", 13, .36, 0, -.06, .82, ("#ff9d00", "#ffd90f"), 1.05, start=.5) + ring("point", 13, .34, .1, .16, .68, ("#ffab00", "#ffe838"), 1.05)
                 + middle(.52, ("#8a3d12", "#5a230b"), .2, FACE_ON_DARK),
    "daisy": ring("long", 13, .26, 0, -.04, .86, ("#f3dcf2", "#ffffff"), 1.18, 1.5, start=.5) + ring("long", 13, .24, .09, .14, .74, ("#ffeef6", "#ffffff"), 1.18, 1.5)
             + middle(.4, ("#ffc400", "#ffb100"), .2),
    "rose": ring("wide", 6, .12, -.1, -.02, .95, ("#e0105c", "#ff5f98"), start=.5, curl=(-.16, -.25)) + ring("wide", 5, .1, .06, .36, .8, ("#e81a66", "#ff78aa"), curl=(.1, .1))
            + ring("wide", 4, .08, .2, .72, .64, ("#f02a74", "#ff92bb"), start=.4, curl=(.3, .2)) + ring("wide", 3, .05, .32, 1.02, .5, ("#f53b81", "#ffabca"), curl=(.4, .2))
            + [balloon("disc", 0, 0, .56, 0, .15, .15, .15, ("#ff6aa3", "#ff9cc2"))],
    "tulip": [balloon("tulip", .42, .0, -.22, -.1, 1.35, 1.5, 1.5, ("#ff3b2f", "#ff9a3d"), shade=.6), balloon("tulip", -.42, .0, -.2, -.1, 1.35, 1.5, 1.5, ("#ff3b2f", "#ff9a3d"), shade=.6),
              balloon("tulip", .26, .0, .06, -.02, 1.3, 1.36, 1.5, ("#ff4a33", "#ffae45"), shade=.45), balloon("tulip", -.26, .0, .12, -.02, 1.3, 1.36, 1.5, ("#ff4a33", "#ffae45"), shade=.45),
              balloon("tulip", 0, .0, .34, 0, 1.3, 1.26, 1.5, ("#ff5a38", "#ffc454"), shade=.35)],
    "star": ring("point", 6, .2, 0, -.02, .96, ("#1c5dff", "#6cc6ff"), 1.75, start=.5, shade=.45) + middle(.38, ("#fff3c4", "#ffe07a"), .2),
    "pompom": ring("round", 13, .5, -.1, -.22, .52, ("#a70f86", "#f04cc0")) + ring("round", 11, .36, .1, .2, .5, ("#b8159a", "#ff66cf"), start=.5) + ring("round", 8, .2, .28, .58, .46, ("#c81fa8", "#ff83da"))
              + ring("round", 5, .08, .42, .98, .4, ("#d932b8", "#ffa4e6"), start=.5)
              + [balloon("disc", 0, 0, .62, 0, .17, .17, .17, ("#f060cf", "#ffb3ea"))],
    "puff": ring("round", 5, .16, 0, .02, 1.0, ("#ff2f8b", "#ffc0dc"), 1.24, 1.45, shade=.35) + middle(.4, ("#ffd23a", "#ffbe0b"), .3),
    "violet": ring("round", 7, .2, 0, .02, .9, ("#5a1fe0", "#c79bff"), 1.05, 1.4, shade=.4) + middle(.38, ("#fff0b8", "#ffdc6b"), .24),
    "gerbera": ring("long", 15, .3, 0, -.06, .82, ("#ff4a00", "#ff9330"), 1.05, 1.5, start=.5) + ring("long", 15, .28, .09, .14, .68, ("#ff5c08", "#ffab4a"), 1.05, 1.5)
               + middle(.4, ("#ffe08a", "#ffc93e"), .2),
    "jasmine": ring("round", 6, .14, 0, .0, .92, ("#bfe9ff", "#ffffff"), 1.12, 1.4, shade=.3) + ring("round", 5, .06, .2, .55, .52, ("#d9f2ff", "#ffffff"), 1.1, 1.4, shade=.35)
               + [balloon("disc", 0, 0, .42, 0, .17, .17, .17, ("#ffd84a", "#ffc21a"))],
    "sunny": ring("sweet", 5, .1, 0, .04, 1.06, ("#ff9a00", "#ffe94a"), 1.08, 1.4, shade=.4) + middle(.36, ("#ff7a2e", "#ff5f1f"), .28),
    "hearts": ring("sweet", 6, .12, 0, .03, 1.02, ("#d80f2f", "#ff5a6e"), .98, 1.45, start=.5, shade=.4) + middle(.37, ("#fff2ee", "#ffd6d2"), .26),
}

# flower, x, y, z, size, turn; the first one opens first
BOUQUET = [
    ("sunflower", 1.95, 1.62, .9, 1.62, .1), ("rose", -2.02, 1.5, .95, 1.52, .3), ("puff", 2.3, -1.2, .95, 1.42, .2), ("star", .02, -2.42, 1.05, 1.36, .0),
    ("daisy", -2.35, -1.12, .95, 1.5, .1), ("pompom", -.12, 3.62, .2, 1.42, .0), ("gerbera", -3.6, 3.45, -.35, 1.36, .4), ("violet", 3.5, 3.75, -.35, 1.3, .3),
    ("tulip", 4.45, .55, -.3, 1.12, -.55), ("sunny", -4.5, .55, -.35, 1.3, .5), ("hearts", -3.6, -3.0, -.15, 1.24, .2), ("jasmine", 3.35, -3.2, -.15, 1.22, .3),
]
TONES = {"daisy": "#ffb800", "jasmine": "#86d3ff"}     # white flowers lend another colour to their words
HEART = (0, .42, 1.95, 1.22)                  # x, y, z, size
TIE = (0, -5.9)                              # where the stems are bound

# x, y, z, angle, length, light?
LEAVES = [
    (-4.5, 2.3, -.9, 1.2, 2.1), (4.6, 2.5, -.9, -1.2, 2.1), (-1.5, 3.3, -.9, .5, 2.1), (1.4, 3.4, -.9, -.45, 2.1), (-5.0, -1.3, -.9, 1.75, 2.1), (5.0, -1.4, -.9, -1.75, 2.1),
    (-2.0, -4.0, -.6, 2.35, 2.2), (2.0, -4.1, -.6, -2.35, 2.2), (-.7, -4.0, -.3, 2.8, 1.9), (.8, -4.1, -.3, -2.8, 1.9), (-4.4, -4.0, -.9, 2.1, 1.7), (4.3, -4.2, -.9, -2.1, 1.7),
]
GREENS = [("#0f8f4f", "#5fe08a"), ("#1aa35a", "#8cf0a0")]

# little pearls on thin stalks, for air between the big flowers: x, y, z, radius, colour
PEARLS = [
    (-1.75, 4.75, .1, .23, "#ffb3d6"), (1.75, 4.95, .1, .25, "#fff0a8"), (-5.35, 2.35, -.4, .22, "#fff0a8"), (5.35, 2.3, -.4, .22, "#ffb3d6"), (-5.55, -1.3, -.3, .25, "#a8ecff"), (5.45, -1.0, -.3, .26, "#fff0a8"),
    (-1.5, -3.95, .5, .26, "#ffb3d6"), (1.55, -3.85, .5, .24, "#a8ecff"), (-2.35, 5.35, -.3, .17, "#ffffff"), (2.3, 5.5, -.3, .17, "#ffffff"), (-5.1, -2.1, -.3, .17, "#ffffff"), (5.05, -1.95, -.3, .18, "#ffffff"),
    (.75, 5.35, -.2, .2, "#a8ecff"), (-.95, 5.5, -.2, .18, "#ffffff"), (-2.2, -4.55, .1, .17, "#ffffff"), (2.35, -4.6, .1, .18, "#ffffff"),
]


def party():
    """Everything the page needs to know about the bouquet."""
    return {
        "flowers": [{"name": n, "at": [x, y, z], "size": s, "turn": t, "tone": TONES.get(n, FLOWERS[n][0][9]), "parts": FLOWERS[n]} for n, x, y, z, s, t in BOUQUET],
        "heart": HEART, "tie": TIE,
        "leaves": [[*leaf, *GREENS[i % 2]] for i, leaf in enumerate(LEAVES)], "pearls": PEARLS,
    }
