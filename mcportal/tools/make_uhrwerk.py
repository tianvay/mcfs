"""Blocks of the clockwork city (packs mcportal_uhrwerk / mcportal_uhrwerk_rp): 16x16 textures, definitions, atlas, names.

    python mcportal/tools/make_uhrwerk.py [contact-sheet.png [gate-film.gif]]

Everything is drawn by this script - no outside art. Run it again after a change; it overwrites blocks/ in the
behavior pack and textures/, blocks.json, texts/ in the graphics pack.
Every change to the graphics pack needs a new version in both manifests (docs/28-uhrwerkstadt.md).
"""
import json
import math
import random
import sys
from pathlib import Path

from PIL import Image

PACKS = Path(__file__).resolve().parent.parent / "minecraft-pack"
BP, RP = PACKS / "mcportal_uhrwerk", PACKS / "mcportal_uhrwerk_rp"

BRASS_D, BRASS, BRASS_L, BRASS_H = (98, 68, 28), (168, 122, 50), (198, 154, 74), (230, 198, 124)
IRON_D, IRON, IRON_L = (40, 40, 46), (74, 74, 82), (112, 112, 122)
CREAM_D, CREAM = (196, 184, 152), (238, 230, 204)
INK = (26, 24, 28)


def clamp(v):
    return max(0, min(255, int(round(v))))


def px(img, x, y, c, a=255):
    if 0 <= x < 16 and 0 <= y < 16:
        img.putpixel((x, y), (clamp(c[0]), clamp(c[1]), clamp(c[2]), a))


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def metal(seed, dark, mid, light, grain=5):
    """Brushed sheet metal: fine horizontal streaks, lighter towards the top left."""
    rnd = random.Random(seed)
    img = Image.new("RGBA", (16, 16))
    rows = [rnd.uniform(-grain, grain) for _ in range(16)]
    for x in range(16):
        for y in range(16):
            t = 0.5 + (7.5 - y) * 0.018 + (7.5 - x) * 0.008
            c = mix(dark, light, t) if t > 0.5 else mix(dark, mid, t * 2)
            c = mix(mid, c, 0.6)
            g = rows[y] + rnd.uniform(-3, 3)
            px(img, x, y, [v + g for v in c])
    return img


def bevel(img, dark, light, x0=0, y0=0, x1=15, y1=15):
    """A raised edge: light on top and left, dark below and right."""
    for i in range(x0, x1 + 1):
        px(img, i, y0, light)
        px(img, i, y1, dark)
    for j in range(y0, y1 + 1):
        px(img, x0, j, light)
        px(img, x1, j, dark)
    px(img, x1, y0, mix(dark, light, 0.5))
    px(img, x0, y1, mix(dark, light, 0.5))


def rivet(img, x, y, dark, light):
    px(img, x, y, light)
    px(img, x + 1, y, mix(dark, light, 0.55))
    px(img, x, y + 1, mix(dark, light, 0.55))
    px(img, x + 1, y + 1, dark)


def brass_plate():
    """Polished brass sheet with a bevelled rim and one seam: the showy surfaces of the city."""
    img = metal(11, BRASS_D, BRASS, BRASS_L)
    bevel(img, BRASS_D, BRASS_H)
    for x in range(1, 15):
        px(img, x, 8, mix(BRASS_D, BRASS, 0.35))
        px(img, x, 9, mix(BRASS_L, BRASS_H, 0.4))
    for x, y in ((2, 2), (12, 2), (2, 12), (12, 12)):
        rivet(img, x, y, BRASS_D, BRASS_H)
    return img


def rivet_plate():
    """Dark boiler plate, four panels, a rivet in every corner: the working surfaces."""
    img = metal(12, IRON_D, IRON, IRON_L, grain=4)
    for i in range(16):
        for k in (0, 8):
            px(img, i, k, mix(IRON_D, IRON, 0.15))
            px(img, k, i, mix(IRON_D, IRON, 0.15))
        for k in (1, 9):
            px(img, i, k, mix(IRON, IRON_L, 0.55))
            px(img, k, i, mix(IRON, IRON_L, 0.55))
    for i in (0, 8):
        for j in (0, 8):
            px(img, i, j, IRON_D)
    for x in (2, 6, 10, 14):
        for y in (2, 6, 10, 14):
            if (x in (2, 14) or x in (6, 10)) and (y in (2, 6, 10, 14)) and ((x - 2) % 8 in (0, 4)) and ((y - 2) % 8 in (0, 4)):
                px(img, x, y, (150, 150, 160))
                px(img, x, y + 1 if y < 15 else y, IRON_D)
    return img


DIAL_ALPHA = 120  # of 255: how solid the glass of a dial is


def dial():
    """Milky cream glass with fine crazing (one sees through it); a thin brass rim around every pane, like leaded glass."""
    rnd = random.Random(13)
    img = Image.new("RGBA", (16, 16))
    for x in range(16):
        for y in range(16):
            d = math.hypot(x - 7.5, y - 7.5)
            c = mix(CREAM, CREAM_D, min(1, d / 14))
            px(img, x, y, [v + rnd.uniform(-3, 3) for v in c])
    for x, y in ((3, 5), (4, 6), (5, 6), (10, 11), (11, 12), (11, 13), (12, 4), (9, 3)):
        px(img, x, y, mix(CREAM_D, INK, 0.12))
    img.putalpha(DIAL_ALPHA)  # the rim and the marks drawn after this stay solid
    bevel(img, BRASS_D, BRASS_L)  # only the thin brass rim: tick marks on every block were restless through the glass
    return img


def clock_hand():
    """Blued wrought iron: nearly black, a cold sheen along the middle, hammer marks."""
    rnd = random.Random(14)
    img = Image.new("RGBA", (16, 16))
    for x in range(16):
        for y in range(16):
            sheen = max(0, 1 - abs((x + y) - 15) / 7)
            c = mix((22, 22, 30), (58, 66, 92), sheen * 0.8)
            px(img, x, y, [v + rnd.uniform(-4, 4) for v in c])
    for _ in range(9):
        x, y = rnd.randrange(1, 15), rnd.randrange(1, 15)
        px(img, x, y, (14, 14, 20))
        px(img, x + 1, y, (76, 84, 110))
    bevel(img, (10, 10, 14), (70, 78, 104))
    return img


def gear():
    """A brass gear wheel with eight teeth and spokes in a dark iron housing."""
    img = metal(15, (26, 26, 32), (44, 44, 52), (62, 62, 72), grain=3)
    rnd = random.Random(15)
    for x in range(16):
        for y in range(16):
            dx, dy = x - 7.5, y - 7.5
            d, a = math.hypot(dx, dy), math.atan2(dy, dx)
            tooth = math.cos(a * 8) > 0.1
            lit = 0.5 - (dx + dy) * 0.04 + rnd.uniform(-0.05, 0.05)
            body = mix(BRASS_D, BRASS_H, max(0, min(1, lit)))
            if d <= 1.3:
                px(img, x, y, IRON_D)
            elif d <= 2.6:
                px(img, x, y, body)
            elif d <= 4.6:
                spoke = abs(math.sin(a * 2)) < 0.42
                if spoke:
                    px(img, x, y, mix(body, BRASS, 0.4))
            elif d <= 6.2 or (d <= 7.7 and tooth):
                px(img, x, y, body if d > 5.2 else mix(body, BRASS_D, 0.35))
    bevel(img, (16, 16, 20), (84, 84, 96))
    return img


def gear_copper(phase=0.0):
    """A copper gear wheel, nothing around it: eight teeth, four spokes, a brass hub. Seen through between the spokes."""
    rnd = random.Random(19)
    dark, mid, light = (120, 60, 40), (196, 108, 76), (240, 164, 120)
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for x in range(16):
        for y in range(16):
            dx, dy = x - 7.5, y - 7.5
            d, a = math.hypot(dx, dy), math.atan2(dy, dx) + phase
            lit = 0.5 - (dx + dy) * 0.045 + rnd.uniform(-0.06, 0.06)
            body = mix(dark, light, max(0, min(1, lit)))
            if d <= 1.2:
                px(img, x, y, BRASS_D)
            elif d <= 2.7:
                px(img, x, y, mix(BRASS, BRASS_H, max(0, min(1, lit))))
            elif d <= 4.4:
                if abs(math.sin(a * 2)) < 0.45:
                    px(img, x, y, mix(body, mid, 0.5))
            elif d <= 6.3:
                px(img, x, y, mix(body, dark, 0.35) if d < 5.0 else body)
            elif d <= 8.2 and math.cos(a * 8) > 0.05:
                px(img, x, y, body)
    return img


def gear_copper_r():
    return gear_copper(math.pi / 8)


def clock_socket():
    """The empty seat of a clock part in the tower: a brass frame around a dark hollow with a keyhole of light."""
    img = metal(16, BRASS_D, mix(BRASS_D, BRASS, 0.6), BRASS, grain=4)
    bevel(img, (70, 48, 18), BRASS_L)
    for x in range(3, 13):
        for y in range(3, 13):
            d = math.hypot(x - 7.5, y - 7.5)
            px(img, x, y, mix((14, 12, 16), (44, 36, 30), min(1, d / 7)))
    bevel(img, BRASS_L, (60, 42, 16), 3, 3, 12, 12)
    for x, y in ((7, 6), (8, 6), (7, 7), (8, 7), (7, 8), (8, 8), (7, 9), (8, 9), (6, 6), (9, 6)):
        px(img, x, y, (96, 78, 44))
    for x, y in ((1, 1), (13, 1), (1, 13), (13, 13)):
        rivet(img, x, y, BRASS_D, BRASS_H)
    return img


def clock_part():
    """A lost part of the great clock: glowing gold in a brass frame, the light strongest in the middle."""
    img = metal(17, BRASS_D, BRASS, BRASS_L, grain=4)
    bevel(img, (70, 48, 18), BRASS_H)
    rnd = random.Random(17)
    for x in range(2, 14):
        for y in range(2, 14):
            d = math.hypot(x - 7.5, y - 7.5)
            c = mix((255, 250, 214), (236, 120, 30), min(1, d / 6.5))
            ray = abs(math.sin(math.atan2(y - 7.5, x - 7.5) * 4)) > 0.86 and d > 2
            if ray:
                c = mix(c, (255, 244, 190), 0.6)
            px(img, x, y, [v + rnd.uniform(-5, 5) for v in c])
    bevel(img, BRASS_H, BRASS_D, 2, 2, 13, 13)
    return img


def post_tube():
    """Glass of the pneumatic post, held by two brass bands; seen through, with streaks of light."""
    img = Image.new("RGBA", (16, 16))
    for x in range(16):
        for y in range(16):
            edge = min(x, 15 - x)
            c = mix((92, 206, 198), (196, 246, 240), 1 - min(1, edge / 4))
            a = 150 if edge < 2 else 70
            if x in (4, 5) and 1 < y < 14 and (y + x) % 7 != 0:
                c, a = (236, 255, 252), 170
            px(img, x, y, c, a)
    for y0 in (0, 13):
        for x in range(16):
            px(img, x, y0, BRASS_H)
            px(img, x, y0 + 1, BRASS)
            px(img, x, y0 + 2, BRASS_D)
        for x in (2, 7, 12):
            px(img, x, y0 + 1, BRASS_H)
    return img


def steam():
    """The steam sea under the city: warm white in big soft blotches, a little brown from the chimneys."""
    rnd = random.Random(18)
    img = Image.new("RGBA", (16, 16))
    for x in range(16):
        for y in range(16):
            n = math.sin(x * 0.8 + 1) * math.cos(y * 0.6 + 2) + math.sin((x + y) * 0.45)
            c = mix((214, 204, 190), (248, 244, 236), 0.5 + n * 0.25)
            px(img, x, y, [v + rnd.uniform(-2, 2) for v in c])
    return img


# ---- the gate into the city (0.6.0) ------------------------------------------------------------------------------------
# A frame of old copper with a keyhole in every stone, an opening of 2 x 3 that shows the city at dusk (it moves:
# a train crosses the viaduct, smoke rises, the steam heaves), and the wind-up key that opens it.

COPPER_D, COPPER, COPPER_L = (112, 56, 38), (184, 104, 72), (226, 150, 110)
VERDI_D, VERDI = (48, 112, 100), (92, 176, 152)
GLOW = (255, 206, 120)
GATE_W, GATE_H = 64, 96      # the picture: six tiles of 32 x 32
GATE_FRAMES = 64             # pictures in the loop
GATE_TICKS = 3               # ticks per picture: 64 x 3 = 9.6 s


def gate_frame():
    """Old copper with a little verdigris, a brass plate with a keyhole in the middle."""
    rnd = random.Random(23)
    img = metal(23, COPPER_D, COPPER, COPPER_L)
    for _ in range(5):
        x, y = rnd.randrange(16), rnd.randrange(16)
        for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1), (-1, 0), (0, 2)):
            if rnd.random() < 0.7:
                px(img, (x + dx) % 16, (y + dy) % 16, mix(VERDI_D, VERDI, rnd.random()))
    bevel(img, COPPER_D, COPPER_L)
    for x in range(4, 12):
        for y in range(3, 13):
            d = math.hypot(x - 7.5, y - 7.5)
            if d < 4.6:
                px(img, x, y, mix(BRASS, BRASS_L, 0.5 if x + y < 15 else 0.0))
            if 3.7 < d < 4.6:
                px(img, x, y, BRASS_D if x + y > 15 else BRASS_H)
    for x, y in ((7, 5), (8, 5), (7, 6), (8, 6), (7, 7), (8, 7), (7, 8), (8, 8), (7, 9), (8, 9), (6, 6), (9, 6)):
        px(img, x, y, INK)
    for x, y in ((1, 1), (13, 1), (1, 13), (13, 13)):
        rivet(img, x, y, COPPER_D, COPPER_L)
    return img


class Canvas:
    """A picture larger than a block, with the few strokes the gate picture needs."""

    def __init__(self, w=GATE_W, h=GATE_H):
        self.w, self.h = w, h
        self.img = Image.new("RGBA", (w, h), (0, 0, 0, 255))

    def set(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.img.putpixel((x, y), (clamp(c[0]), clamp(c[1]), clamp(c[2]), 255))

    def get(self, x, y):
        return self.img.getpixel((max(0, min(self.w - 1, int(round(x)))), max(0, min(self.h - 1, int(round(y))))))[:3]

    def blend(self, x, y, c, t):
        if t > 0:
            self.set(x, y, mix(self.get(x, y), c, min(1, t)))

    def rect(self, x0, y0, x1, y1, c):
        for x in range(int(x0), int(x1) + 1):
            for y in range(int(y0), int(y1) + 1):
                self.set(x, y, c)

    def sky(self, stops):
        for y in range(self.h):
            for (ya, ca), (yb, cb) in zip(stops, stops[1:]):
                if ya <= y <= yb:
                    self.rect(0, y, self.w - 1, y, mix(ca, cb, (y - ya) / max(1, yb - ya)))
                    break

    def glow(self, cx, cy, r, c, strength):
        for x in range(int(cx - r), int(cx + r) + 1):
            for y in range(int(cy - r), int(cy + r) + 1):
                d = math.hypot(x - cx, y - cy) / r
                if d < 1:
                    self.blend(x, y, c, strength * (1 - d) ** 2)

    def line(self, x0, y0, x1, y1, c):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            self.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c)


def _houses(p, rnd, y_base, hmin, hmax, wall, window, lit, roof=None):
    """A row of house silhouettes on y_base; returns the lit windows."""
    x, windows = 0, []
    while x < p.w:
        w, h = rnd.randint(4, 8), rnd.randint(hmin, hmax)
        top = y_base - h
        p.rect(x, top, min(p.w - 1, x + w - 1), y_base, wall)
        if roof:
            for i in range(w):
                p.set(x + i, top - 1 - min(i, w - 1 - i) // 2, roof)
                p.set(x + i, top, roof)
        if rnd.random() < 0.3:
            p.rect(x + 1, top - 4, x + 1, top, wall)
        for wy in range(top + 2, y_base - 1, 3):
            for wx in range(x + 1, min(p.w, x + w) - 1, 2):
                if rnd.random() < lit:
                    p.set(wx, wy, window)
                    windows.append((wx, wy))
        x += w + rnd.choice((0, 0, 1))
    return windows


def gate_picture(f=0, frames=1):
    """What the gate shows: the city at dusk - the clock tower, chimneys, an airship, the elevated railway above the
    steam. `f` of `frames` moves it; everything is back where it started after `frames`, so the loop has no jump."""
    t, tau = f / frames, 2 * math.pi
    rnd = random.Random(2)
    p = Canvas()
    p.sky([(0, (46, 34, 84)), (30, (130, 62, 96)), (56, (232, 120, 70)), (72, (255, 196, 112)), (95, (255, 226, 160))])
    for _ in range(18):                                                   # stars, twinkling
        x, y, base, k, ph = rnd.randrange(GATE_W), rnd.randrange(26), rnd.uniform(0.35, 0.95), rnd.choice((1, 2)), rnd.random()
        p.blend(x, y, (255, 250, 230), base * (1 - y / 26 * 0.6) * (0.6 + 0.4 * math.sin(tau * (t * k + ph))))
    p.glow(46, 68, 16 + 0.8 * math.sin(tau * t), (255, 244, 200), 0.75)   # the sun, low behind the chimneys
    for i, (cx, cy, w) in enumerate(((12, 20, 9), (50, 36, 12), (26, 44, 7))):   # evening clouds, drifting a little
        cx += round(2 * math.sin(tau * t + i * 2))
        for x in range(cx - w, cx + w + 1):
            p.blend(x, cy, (255, 170, 120), 0.45 * (1 - abs(x - cx) / w))
            p.blend(x, cy + 1, (150, 70, 96), 0.35 * (1 - abs(x - cx) / w))
    dark, mid = (44, 24, 44), (78, 40, 52)
    _houses(p, rnd, 80, 4, 9, (176, 88, 72), (255, 226, 150), 0.3)   # far away, hazy
    # the clock tower, left of the middle; its dial glows
    p.rect(14, 40, 21, 86, dark); p.rect(12, 28, 23, 40, dark); p.rect(11, 40, 24, 41, dark)
    for i in range(5):
        p.rect(13 + i, 27 - i, 22 - i, 27 - i, dark)
    p.rect(17, 18, 18, 23, dark)
    for x in range(12, 24):
        for y in range(28, 40):
            d = math.hypot(x - 17.5, y - 33.5)
            if d <= 4.7:
                p.set(x, y, (255, 176, 70) if d > 3.5 else (255, 226, 150))
    p.line(17.5, 33.5, 15.6, 34.6, dark); p.line(17.5, 33.5, 17.5, 30.6, dark)
    p.glow(17.5, 33.5, 9, (255, 220, 150), 0.3 + 0.08 * math.sin(tau * t * 2))
    # chimneys; their smoke rises and drifts to the right
    for x, top in ((40, 50), (47, 44), (56, 54)):
        p.rect(x, top, x + 2, 86, dark); p.rect(x - 1, top, x + 3, top + 1, dark)
        for i in range(14):
            s = (i + t * 14) % 14
            sway = 1.1 * math.sin(s * 1.3 + x)
            p.blend(x + 1 + s * 0.7 + sway, top - 2 - s * 1.6, (92, 56, 80), 0.75 - s * 0.045)
            p.blend(x + 2 + s * 0.7 + sway, top - 3 - s * 1.6, (92, 56, 80), 0.55 - s * 0.035)
    # an airship, swaying at its place
    ox, oy = round(2.5 * math.sin(tau * t)), round(1.2 * math.sin(tau * t * 2))
    for x in range(30, 64):
        for y in range(8, 24):
            if ((x - ox - 46) / 12.5) ** 2 + ((y - oy - 16) / 4.2) ** 2 <= 1:
                p.set(x, y, mix((120, 54, 60), (214, 120, 84), (20 + oy - y) / 9))
    p.rect(42 + ox, 22 + oy, 50 + ox, 23 + oy, dark)
    p.line(40 + ox, 19 + oy, 43 + ox, 22 + oy, dark); p.line(52 + ox, 19 + oy, 49 + ox, 22 + oy, dark)
    p.set(44 + ox, 22 + oy, GLOW); p.set(47 + ox, 22 + oy, GLOW); p.rect(58 + ox, 14 + oy, 60 + ox, 18 + oy, (120, 54, 60))
    # the elevated railway on its arches, lamps along the deck
    p.rect(0, 74, GATE_W - 1, 75, dark)
    for x0 in range(-3, GATE_W, 11):
        p.rect(x0, 76, x0 + 1, 95, dark)
        for i in range(1, 10):
            p.set(x0 + 1 + i, 76 + round(1.6 - 1.6 * math.sin(i / 10 * math.pi)), dark)
    for x in range(1, GATE_W, 4):
        p.set(x, 73, GLOW)
    # a train crosses once per loop, from left to right: three coaches and the engine with its plume
    tx = round(-22 + t * (GATE_W + 26))
    coach = (26, 12, 28)
    for c in range(3):
        x0 = tx + c * 5
        p.rect(x0, 71, x0 + 3, 73, coach)
        p.set(x0 + 1, 72, GLOW); p.set(x0 + 2, 72, GLOW)
    p.rect(tx + 15, 71, tx + 20, 73, coach); p.rect(tx + 15, 69, tx + 16, 70, coach); p.set(tx + 19, 70, coach)
    p.set(tx + 21, 73, (255, 250, 220))
    for i in range(7):
        p.blend(tx + 19 - i * 2.2, 68 - i * 0.9 + math.sin(i + tau * t * 4) * 0.6, (250, 232, 214), 0.7 - i * 0.09)
    # the houses in front; a few windows go dark and light up again
    windows = _houses(p, rnd, 96, 7, 12, dark, (255, 206, 110), 0.6, roof=(34, 18, 36))
    blink = random.Random(77)
    for wx, wy in blink.sample(windows, min(9, len(windows))):
        start, length = blink.randrange(frames), blink.randrange(frames // 5, frames // 2)
        if (f - start) % frames < length:
            p.set(wx, wy, (96, 56, 60))
    # the steam sea, heaving
    for x in range(GATE_W):
        top = 91 + 2.0 * math.sin(x * 0.42 + tau * t) + 1.4 * math.sin(x * 0.17 + 1.3 - tau * t * 2)
        for y in range(int(top), GATE_H):
            k = (y - top) / max(1, GATE_H - top)
            p.blend(x, y, mix((255, 214, 170), (206, 130, 120), k), 0.92 if y > top + 1 else 0.6)
    return p.img


KEY_ROWS = [  # the wind-up key: a copper shaft with a bit, its bow a small clock face in brass
    "............CCC.",
    "...........CkcC.",
    "..........CkcCC.",
    ".........CkcCkC.",
    "........CkcC.C..",
    ".......CkcCkC...",
    "...ooooCcC.C....",
    "..ohhhhboC......",
    ".ohffnffbo......",
    ".ohffnffbo......",
    ".ohfnnnfbo......",
    ".ohffffnbo......",
    ".obfffffdo......",
    "..obbbbdo.......",
    "...ooooo........",
    "................",
]
KEY_PAL = {"o": (58, 38, 14), "d": BRASS_D, "b": BRASS, "h": BRASS_H, "c": COPPER, "C": COPPER_D, "k": COPPER_L, "f": (255, 230, 170), "n": INK}
KEY_ID, KEY_DE, KEY_EN = "aufziehschluessel", "Aufziehschlüssel", "Wind-up Key"


def key_icon():
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(KEY_ROWS):
        for x, ch in enumerate(row):
            if ch != ".":
                img.putpixel((x, y), tuple(KEY_PAL[ch]) + (255,))
    return img


def write_gate(atlas, names):
    """The hidden block that shows the picture (six tiles, two directions), its model, the film, the key, the recipes."""
    film = [gate_picture(f, GATE_FRAMES) for f in range(GATE_FRAMES)]
    flipbooks = []
    for tile in range(6):
        row, col = divmod(tile, 2)
        strip = Image.new("RGBA", (32, 32 * GATE_FRAMES))  # all pictures of a tile, one below the other
        for f, pic in enumerate(film):
            strip.paste(pic.crop((col * 32, row * 32, col * 32 + 32, row * 32 + 32)), (0, f * 32))
        strip.save(RP / f"textures/blocks/mcfs_uw_gate_{tile}.png")
        atlas[f"mcfs_uw_gate_{tile}"] = {"textures": f"textures/blocks/mcfs_uw_gate_{tile}"}
        flipbooks.append({"flipbook_texture": f"textures/blocks/mcfs_uw_gate_{tile}", "atlas_tile": f"mcfs_uw_gate_{tile}",
                          "ticks_per_frame": GATE_TICKS, "blend_frames": False})
    write_json(RP / "textures/flipbook_textures.json", flipbooks)
    names["de_DE"].append("tile.mcfs:gate_sheet.name=Uhrwerktor")
    names["en_US"].append("tile.mcfs:gate_sheet.name=Clockwork Gate")
    material = lambda tile: {"*": {"texture": f"mcfs_uw_gate_{tile}", "render_method": "opaque", "face_dimming": False, "ambient_occlusion": False}}
    write_json(BP / "blocks/gate_sheet.json", {"format_version": "1.21.90", "minecraft:block": {
        "description": {"identifier": "mcfs:gate_sheet", "menu_category": {"category": "none"},
                        "states": {"mcfs:tile": [0, 1, 2, 3, 4, 5], "mcfs:axis": ["x", "z"]}},
        "components": {"minecraft:geometry": "geometry.mcfs_uw_gate_sheet", "minecraft:material_instances": material(0),
                       "minecraft:collision_box": False, "minecraft:selection_box": False,
                       "minecraft:light_emission": 10, "minecraft:light_dampening": 0, **FIXED,
                       "minecraft:map_color": "#e87846"},
        "permutations": [{"condition": f"q.block_state('mcfs:tile') == {tile}", "components": {"minecraft:material_instances": material(tile)}}
                         for tile in range(1, 6)]
        + [{"condition": "q.block_state('mcfs:axis') == 'z'", "components": {"minecraft:transformation": {"rotation": [0, 90, 0]}}}]}})
    # Seen from behind the two columns of tiles change sides. Each tile is mirrored there, so the six together are
    # the whole picture again, mirrored (as in the sky gate) - the train then simply runs the other way.
    whole, thin, mirrored = {"uv": [0, 0], "uv_size": [32, 32]}, {"uv": [0, 0], "uv_size": [1, 32]}, {"uv": [32, 0], "uv_size": [-32, 32]}
    write_json(RP / "models/blocks/mcfs_uw_gate_sheet.geo.json", {"format_version": "1.12.0", "minecraft:geometry": [{
        "description": {"identifier": "geometry.mcfs_uw_gate_sheet", "texture_width": 32, "texture_height": 32,
                        "visible_bounds_width": 2, "visible_bounds_height": 2, "visible_bounds_offset": [0, 0.5, 0]},
        "bones": [{"name": "sheet", "pivot": [0, 0, 0], "cubes": [{"origin": [-8, 0, -1], "size": [16, 16, 2], "uv": {
            "north": mirrored, "south": whole, "east": thin, "west": thin, "up": thin, "down": thin}}]}]}]})

    (RP / "textures/items").mkdir(parents=True, exist_ok=True)
    key_icon().save(RP / f"textures/items/mcfs_{KEY_ID}.png")
    write_json(RP / "textures/item_texture.json", {"resource_pack_name": "mcfs_uhrwerk", "texture_name": "atlas.items",
                                                   "texture_data": {f"mcfs_{KEY_ID}": {"textures": f"textures/items/mcfs_{KEY_ID}"}}})
    names["de_DE"].append(f"item.mcfs:{KEY_ID}={KEY_DE}")
    names["en_US"].append(f"item.mcfs:{KEY_ID}={KEY_EN}")
    write_json(BP / f"items/{KEY_ID}.json", {"format_version": "1.21.50", "minecraft:item": {
        "description": {"identifier": f"mcfs:{KEY_ID}", "menu_category": {"category": "items"}},
        "components": {"minecraft:icon": f"mcfs_{KEY_ID}", "minecraft:display_name": {"value": KEY_DE}, "minecraft:max_stack_size": 16}}})
    # Both recipes are known as soon as somebody holds a copper ingot: nothing has to be found first.
    write_json(BP / "recipes/gate_frame.json", {"format_version": "1.20.10", "minecraft:recipe_shaped": {
        "description": {"identifier": "mcfs:gate_frame"}, "tags": ["crafting_table"],
        "pattern": ["CCC", "CGC", "CCC"],
        "key": {"C": {"item": "minecraft:copper_ingot"}, "G": {"item": "minecraft:gold_ingot"}},
        "unlock": [{"item": "minecraft:copper_ingot"}],
        "result": {"item": "mcfs:gate_frame", "count": 4}}})
    write_json(BP / f"recipes/{KEY_ID}.json", {"format_version": "1.20.10", "minecraft:recipe_shapeless": {
        "description": {"identifier": f"mcfs:{KEY_ID}"}, "tags": ["crafting_table"],
        "ingredients": [{"item": "minecraft:copper_ingot"}, {"item": "minecraft:gold_ingot"}, {"item": "minecraft:clock"}],
        "unlock": [{"item": "minecraft:copper_ingot"}],
        "result": {"item": f"mcfs:{KEY_ID}", "count": 1}}})
    return film


SOLID = {"minecraft:destructible_by_mining": {"seconds_to_destroy": 2.0}, "minecraft:destructible_by_explosion": {"explosion_resistance": 6}}
FIXED = {"minecraft:destructible_by_mining": False, "minecraft:destructible_by_explosion": False}

# id: (draw, German, English, sound, map colour, menu category, render method, more components)
BLOCKS = {
    "steam": (steam, "Dampf", "Steam", "powder_snow", "#e6ded2", "none", "opaque",
              {**FIXED, "minecraft:collision_box": False, "minecraft:selection_box": False, "minecraft:light_dampening": 2}),
    "brass_plate": (brass_plate, "Messingplatte", "Brass Plate", "copper", "#ba8e3a", "construction", "opaque", SOLID),
    "rivet_plate": (rivet_plate, "Nietenblech", "Riveted Plate", "netherite", "#4a4a52", "construction", "opaque", SOLID),
    "dial": (dial, "Zifferblatt", "Clock Dial", "glass", "#eee6cc", "construction", "blend", {**SOLID, "minecraft:light_emission": 7, "minecraft:light_dampening": 0}),
    "clock_hand": (clock_hand, "Uhrzeiger", "Clock Hand", "netherite", "#1a181c", "construction", "opaque", SOLID),
    "gear": (gear, "Zahnrad", "Gear", "copper", "#8a6a30", "construction", "opaque", SOLID),
    "gear_copper": (gear_copper, "Kupferzahnrad", "Copper Gear", "copper", "#c46c4c", "construction", "alpha_test", {**SOLID, "minecraft:light_dampening": 0}),
    "gear_copper_r": (gear_copper_r, "Kupferzahnrad (versetzt)", "Copper Gear (offset)", "copper", "#c46c4c", "construction", "alpha_test", {**SOLID, "minecraft:light_dampening": 0}),
    "clock_socket": (clock_socket, "Leerer Uhrsockel", "Empty Clock Socket", "copper", "#5a4628", "none", "opaque", FIXED),
    "clock_part": (clock_part, "Uhrteil", "Clock Part", "amethyst_block", "#ffb43c", "none", "opaque", {**FIXED, "minecraft:light_emission": 14}),
    "gate_frame": (gate_frame, "Uhrwerktor-Rahmen", "Clockwork Gate Frame", "copper", "#b86848", "construction", "opaque", {**SOLID, "minecraft:light_emission": 3}),
    "post_tube": (post_tube, "Rohrpost-Röhre", "Pneumatic Tube", "glass", "#78dcd2", "none", "blend", {**FIXED, "minecraft:light_dampening": 0, "minecraft:light_emission": 5}),
}


def write_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(obj, f, indent=2, ensure_ascii=False)
        f.write("\n")


def main():
    sounds, atlas, names = {"format_version": "1.21.40"}, {}, {"de_DE": [], "en_US": []}
    sheet = Image.new("RGBA", (len(BLOCKS) * 68 + 4, 72), (40, 40, 44, 255))
    (RP / "textures/blocks").mkdir(parents=True, exist_ok=True)
    for i, (name, (draw, de, en, sound, colour, menu, method, more)) in enumerate(BLOCKS.items()):
        tex = f"mcfs_uw_{name}"
        img = draw()
        img.save(RP / f"textures/blocks/{tex}.png")
        sheet.paste(img.resize((64, 64), Image.NEAREST), (4 + i * 68, 4))
        description = {"identifier": f"mcfs:{name}", "menu_category": {"category": menu}}
        write_json(BP / f"blocks/{name}.json", {"format_version": "1.21.90", "minecraft:block": {"description": description, "components": {
            "minecraft:geometry": "minecraft:geometry.full_block",
            "minecraft:material_instances": {"*": {"texture": tex, "render_method": method}},
            "minecraft:map_color": colour, **more}}})
        sounds[f"mcfs:{name}"] = {"sound": sound}
        atlas[tex] = {"textures": f"textures/blocks/{tex}"}
        names["de_DE"].append(f"tile.mcfs:{name}.name={de}")
        names["en_US"].append(f"tile.mcfs:{name}.name={en}")
    film = write_gate(atlas, names)
    write_json(RP / "blocks.json", sounds)
    write_json(RP / "textures/terrain_texture.json", {"resource_pack_name": "mcfs_uhrwerk", "texture_name": "atlas.terrain", "padding": 8, "num_mip_levels": 4, "texture_data": atlas})
    write_json(RP / "texts/languages.json", ["de_DE", "en_US"])
    for lang, lines in names.items():
        with open(RP / f"texts/{lang}.lang", "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(lines) + "\n")
    if len(sys.argv) > 1:
        sheet.save(sys.argv[1])
    if len(sys.argv) > 2:  # the film of the gate as a moving picture, to look at
        big = [pic.resize((GATE_W * 6, GATE_H * 6), Image.NEAREST).convert("RGB") for pic in film]
        big[0].save(sys.argv[2], save_all=True, append_images=big[1:], duration=GATE_TICKS * 50, loop=0)
    print(f"{len(BLOCKS)} blocks written")


if __name__ == "__main__":
    main()
