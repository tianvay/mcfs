"""Draws the 16x16 item textures of the Sterntaler shop:
    textures/items/mcfs_bergbrecher.png   pickaxe with a turquoise head and a gold star
    textures/items/mcfs_holzfaeller.png   axe with a green blade
    textures/items/mcfs_magnet.png        red horseshoe magnet on a gold chain
    textures/items/mcfs_erntesichel.png   sickle with a gold blade
    textures/items/mcfs_taucherhelm.png   copper diving helmet with a porthole (shop 1.3.0, M26)
    textures/models/armor/mcfs_taucherhelm.png  64x64 texture of the worn helmet
                                          (box UV of models/entity/mcfs_taucherhelm.geo.json)

Plain Python (zlib + struct), no image library needed:
    python tools/make_icon.py                  -> all textures
    python tools/make_icon.py <name> <file> 16 -> an enlarged preview (16x) of one item to look at
"""
import struct
import sys
import zlib
from pathlib import Path

# . transparent; h/H handle dark/light; c/C/w turquoise edge/body/shine; g/G gold/dark gold;
# e/E/l green edge/body/shine; r/R/p red dark/body/shine; s/S steel dark/light
BERGBRECHER = [
    "................",
    "....ccccccc.....",
    "...cCwwCCCCcc...",
    "....cccCCCCCCc..",
    ".......ccgGCCc..",
    "........hgggCCc.",
    ".......hHhGcCCc.",
    "......hHh..cCCc.",
    ".....hHh...cCwc.",
    "....hHh....cCwc.",
    "...hHh.....cCc..",
    "..hHh.......c...",
    ".hHh............",
    ".hh.............",
    "................",
    "................",
]
HOLZFAELLER = [
    "................",
    ".........ee.....",
    "........eEEe....",
    ".......eElEEe...",
    "......eEllEEEe..",
    ".....eEEEEhEEEe.",
    ".....eEEEhHhEEe.",
    "......eEhHhEEEe.",
    ".......hHh.eEe..",
    "......hHh...e...",
    ".....hHh........",
    "....hHh.........",
    "...hHh..........",
    "..hHh...........",
    "..hh............",
    "................",
]
MAGNET = [
    ".....gGgGg......",
    "....g.....g.....",
    "....G.....G.....",
    "..SSS.....SSS...",
    "..sSS.....sSS...",
    "..rRp.....rRp...",
    "..rRp.....rRp...",
    "..rRp.....rRp...",
    "..rRp.....rRp...",
    "..rRRp...rRRp...",
    "..rRRRpppRRRp...",
    "...rRRRRRRRp....",
    "....rRRRRRr.....",
    ".....rrrrr......",
    "................",
    "................",
]
ERNTESICHEL = [
    "................",
    "....GGGGGG......",
    "..GGggggggGG....",
    ".GgggGGGGgggG...",
    ".GgGG....GGggG..",
    "..G........GgG..",
    "............GgG.",
    "............GgG.",
    "............GgG.",
    "...........GgG..",
    "..........GgG...",
    ".........hGG....",
    "........hHh.....",
    ".......hHh......",
    "......hHh.......",
    "......hh........",
]
TAUCHERHELM = [
    "................",
    ".......kk.......",
    ".....kKKKKk.....",
    "....kKoKKKKk....",
    "...kKoKKKKKKk...",
    "...kKkkkkkKKk...",
    "..kKkbBBBbkKKk..",
    "..kKkBwBBbkKKk..",
    "..kKkBBBBbkKvk..",
    "..kKkbbbbbkKKk..",
    "...kKkkkkkKKk...",
    "...kKKKvKKKKk...",
    "..kkkkkkkkkkkk..",
    ".kooKKKKKKKKook.",
    ".kkkkkkkkkkkkkk.",
    "................",
]
COLORS = {
    ".": (0, 0, 0, 0),
    "h": (73, 47, 21, 255), "H": (137, 94, 44, 255),
    "c": (14, 92, 104, 255), "C": (51, 196, 204, 255), "w": (190, 250, 250, 255),
    "g": (255, 216, 77, 255), "G": (190, 138, 24, 255),
    "e": (24, 92, 44, 255), "E": (62, 176, 86, 255), "l": (170, 240, 170, 255),
    "r": (120, 20, 20, 255), "R": (214, 48, 48, 255), "p": (255, 150, 140, 255),
    "s": (110, 116, 128, 255), "S": (214, 220, 230, 255),
    "k": (112, 56, 30, 255), "K": (184, 104, 60, 255), "o": (232, 158, 104, 255), "v": (86, 164, 140, 255),
    "b": (16, 32, 48, 255), "B": (40, 88, 116, 255),
}
ITEMS = {"mcfs_bergbrecher": BERGBRECHER, "mcfs_holzfaeller": HOLZFAELLER, "mcfs_magnet": MAGNET,
         "mcfs_erntesichel": ERNTESICHEL, "mcfs_taucherhelm": TAUCHERHELM}


def helmet_texture():
    """64 x 64 rows of the worn Taucherhelm; regions follow the box UV of the geometry (cube at u, v of size w, h, d)."""
    t = [["." for _ in range(64)] for _ in range(64)]

    def copper(x, y):  # hammered copper: a fixed pattern of lighter and darker spots, a little verdigris
        n = (x * 7 + y * 13 + (x * y) % 5) % 11
        return "v" if n == 0 and (x + y) % 3 == 0 else "o" if n in (1, 2) else "k" if n == 3 else "K"

    def box(u, v, w, h, d, paint=copper):
        for x in range(u, u + 2 * (d + w)):
            for y in range(v, v + d + h):
                top = y < v + d
                if top and not (u + d <= x < u + d + 2 * w):
                    continue  # the corners of the box UV stay empty
                t[y][x] = paint(x, y)

    def face(x0, y0, w, h):  # a porthole: copper rim, dark glass, one shine
        for x in range(x0, x0 + w):
            for y in range(y0, y0 + h):
                rim = x in (x0, x0 + w - 1) or y in (y0, y0 + h - 1)
                t[y][x] = "o" if rim else "b" if (x - x0) + (y - y0) > w else "B"
        if w > 2 and h > 2:
            t[y0 + 1][x0 + 1] = "w"

    box(0, 0, 10, 10, 10)                       # dome
    for x in range(0, 40, 2):                   # row of rivets round the bottom of the dome
        t[18][x] = "k"
    box(0, 20, 6, 6, 1, lambda x, y: "k")       # front porthole frame ...
    face(1, 21, 6, 6)                           # ... and its glass
    for u in (16, 28):                          # side windows: glass on both long sides
        box(u, 20, 1, 4, 4, lambda x, y: "k")
        face(u, 24, 4, 4)
        face(u + 5, 24, 4, 4)
    box(40, 20, 2, 1, 2, lambda x, y: "g")      # air valve on top (brass)
    box(0, 32, 12, 1, 12, lambda x, y: "k")     # collar plate ...
    for x in range(12, 24):
        for y in range(32, 44):
            t[y][x] = "o" if (x + y) % 4 == 0 and x in (12, 23) or y in (32, 43) and x % 3 == 0 else copper(x, y)
    return ["".join(r) for r in t]


def png(rows, scale=1):
    rows = [row for row in rows for _ in range(scale)]
    raw = b"".join(b"\x00" + b"".join(bytes(COLORS[c]) * scale for c in row) for row in rows)

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    w, h = len(rows[0]) * scale, len(rows)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


if __name__ == "__main__":
    assert all(len(r) == 16 for art in ITEMS.values() for r in art) and all(len(a) == 16 for a in ITEMS.values())
    tex = Path(__file__).resolve().parent.parent / "textures"
    if len(sys.argv) > 2:
        art = helmet_texture() if sys.argv[1] == "helm_armor" else ITEMS[sys.argv[1]]
        jobs = [(Path(sys.argv[2]), art, int(sys.argv[3]) if len(sys.argv) > 3 else 16)]
    else:
        jobs = [(tex / "items" / f"{n}.png", art, 1) for n, art in ITEMS.items()]
        jobs.append((tex / "models" / "armor" / "mcfs_taucherhelm.png", helmet_texture(), 1))
    for out, art, scale in jobs:
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(png(art, scale))
        print(f"geschrieben: {out} ({out.stat().st_size} Bytes)")
