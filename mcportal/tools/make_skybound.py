"""Blocks and items of the sky dimension (pack mcportal_skybound): 16x16 textures, definitions, atlases, names, haze.

    python mcportal/tools/make_skybound.py [contact-sheet.png]

Everything is drawn by this script - no outside art. Run it again after a change; it overwrites blocks/, items/,
recipes/ in the behavior pack and textures/, blocks.json, texts/, fogs/ in the graphics pack.
Remember: every change to the graphics pack needs a new version in both manifests (docs/26-himmelswelt.md).
"""
import json
import math
import random
from pathlib import Path

from PIL import Image

PACKS = Path(__file__).resolve().parent.parent / "minecraft-pack"
BP, RP = PACKS / "mcportal_skybound", PACKS / "mcportal_skybound_rp"

# realm colours: (dark, mid, light)
VIOLET = ((70, 30, 120), (150, 90, 220), (230, 200, 255))
STORMY = ((50, 60, 76), (120, 140, 165), (225, 235, 250))
WHITE = ((170, 180, 215), (225, 230, 248), (255, 255, 255))
PINK = ((150, 70, 120), (236, 150, 200), (255, 228, 242))
EMBER = ((130, 40, 20), (232, 120, 36), (255, 220, 110))
TEAL = ((20, 80, 86), (60, 190, 180), (190, 250, 240))
GOLD = ((150, 110, 40), (250, 215, 120), (255, 250, 225))
ASLEEP = ((38, 42, 58), (74, 80, 100), (104, 112, 134))   # a socket that still waits for its keepsake


def clamp(v):
    return max(0, min(255, int(round(v))))


def px(img, x, y, c, a=255):
    if 0 <= x < 16 and 0 <= y < 16:
        img.putpixel((x, y), (clamp(c[0]), clamp(c[1]), clamp(c[2]), a))


def stone(seed, base, crack, speck, moss=None):
    """Layered rock: fine grain, two wavering horizontal seams, a few light specks; optional moss from the top."""
    rnd = random.Random(seed)
    img = Image.new("RGBA", (16, 16))
    seams = [rnd.randrange(2, 7), rnd.randrange(9, 14)]
    for x in range(16):
        for y in range(16):
            g = rnd.uniform(-9, 9) + (4 if (x // 4 + y // 5) % 2 else -2)
            c = [base[i] + g for i in range(3)]
            if any(y == s + (1 if (x + s) % 7 < 2 else 0) for s in seams):
                c = [crack[i] + rnd.uniform(-5, 5) for i in range(3)]
            elif rnd.random() < 0.05:
                c = [speck[i] for i in range(3)]
            if moss and (y < 3 + rnd.randrange(0, 4) and rnd.random() < 0.85 - y * 0.09 or rnd.random() < 0.05):
                c = [moss[i] + rnd.uniform(-12, 12) for i in range(3)]
            px(img, x, y, c)
    return img


def crystal(seed):
    """Violet crystal: slanted facets from dark to bright, a few white glints."""
    rnd = random.Random(seed)
    img = Image.new("RGBA", (16, 16))
    for x in range(16):
        for y in range(16):
            facet = ((x + y * 2) // 5 + (x - y) // 7) % 4
            t = [0.45, 0.7, 0.95, 0.6][facet] + rnd.uniform(-0.05, 0.05)
            c = (70 + 150 * t, 30 + 100 * t, 120 + 135 * t)
            if (x * 3 + y) % 11 == 0 and rnd.random() < 0.5:
                c = (240, 220, 255)
            px(img, x, y, c)
    return img


def cloud(seed, lift=0):
    """Soft white with a hint of rose and violet, in big blotches so it does not look like noise."""
    rnd = random.Random(seed)
    img = Image.new("RGBA", (16, 16))
    for x in range(16):
        for y in range(16):
            blot = ((x // 5) * 3 + (y // 4) * 5) % 4
            d = [0, -5, -9, -3][blot] + rnd.uniform(-2, 2) + lift
            px(img, x, y, (244 + d, 238 + d * 1.2, 247 + d * 0.6))
    return img


def storm(seed):
    """Slate of the storm cliffs with a pale vein, like a frozen flash of lightning."""
    img = stone(seed, (94, 104, 116), (62, 70, 82), (130, 142, 156))
    rnd = random.Random(seed + 1)
    x = rnd.randrange(2, 6)
    for y in range(16):
        px(img, x, y, (206, 222, 240))
        if rnd.random() < 0.6:
            x += rnd.choice((-1, 1, 1))
            px(img, x, y, (170, 190, 215))
    return img


def rune(seed):
    """Dark sky stone, carved: a turquoise sign that glows faintly."""
    img = stone(seed, (60, 68, 92), (40, 46, 66), (84, 94, 120))
    for x, y in [(4, 3), (4, 4), (4, 5), (4, 6), (4, 7), (4, 8), (4, 9), (4, 10), (4, 11), (5, 3), (6, 4), (7, 5), (8, 6), (7, 7), (6, 8), (5, 8),
                 (10, 4), (10, 5), (10, 6), (10, 7), (10, 8), (10, 9), (10, 10), (10, 11), (11, 11), (12, 10), (9, 12), (11, 4), (12, 5)]:
        px(img, x, y, TEAL[1])
    for x, y in [(4, 3), (8, 6), (10, 4), (12, 10)]:
        px(img, x, y, TEAL[2])
    return img


def emblem(shape):
    """Points (x, y, shade 0-2) of a small sign, used on the keepsake blocks and as the item pictures."""
    pts = []
    for x in range(16):
        for y in range(16):
            dx, dy = x - 7.5, y - 7.5
            if shape == "gem":            # a cut crystal
                if abs(dx) + abs(dy) * 0.8 <= 6:
                    pts.append((x, y, 2 if dx + dy < -3 else 0 if dx + dy > 3 else 1))
            elif shape == "feather":      # a quill from lower left to upper right
                t = (dx - dy) / 2
                w = abs(dx + dy) / 2
                if -6 <= t <= 6 and w <= max(0.4, 2.6 - abs(t - 1) * 0.42):
                    pts.append((x, y, 2 if w < 0.6 else 1 if (x + y) % 3 else 0))
            elif shape == "skein":        # a ball of silk
                d = math.hypot(dx, dy)
                if d <= 6:
                    pts.append((x, y, 0 if (x * 2 + y) % 5 == 0 else 2 if dx + dy < -2 else 1))
            elif shape == "pearl":
                d = math.hypot(dx, dy)
                if d <= 5.2:
                    pts.append((x, y, 2 if math.hypot(dx + 2, dy + 2) < 2 else 0 if d > 4.2 and dx + dy > 0 else 1))
            elif shape == "leaf":         # a pointed leaf with a midrib
                if abs(dx + dy) / 2 <= 6.5 and abs(dx - dy) / 2 <= 3.4 * math.cos(((dx + dy) / 2) * 0.24) + 0.2:
                    pts.append((x, y, 2 if abs(dx - dy) < 1 else 0 if (dx - dy) > 2.5 else 1))
            elif shape == "tablet":       # a stone with a carved sign
                if 3 <= x <= 12 and 2 <= y <= 13 and not ((x, y) in ((3, 2), (12, 2), (3, 13), (12, 13))):
                    sign = (x in (6, 9) and 4 <= y <= 11) or (y == 7 and 6 <= x <= 9) or (x, y) in ((7, 4), (8, 5))
                    pts.append((x, y, 2 if sign else 0 if x in (3, 12) or y in (2, 13) else 1))
            elif shape == "heart":
                hx, hy = dx / 6.2, -(dy - 1) / 6.2
                if (hx * hx + hy * hy - 0.55) ** 3 - hx * hx * hy ** 3 <= 0:
                    pts.append((x, y, 2 if dx < -1 and dy < -1 else 0 if dx > 2 and dy > 1 else 1))
    return pts


def source(seed, shape, colours):
    """A keepsake block: dark carved frame, the sign of its realm glowing in the middle."""
    img = stone(seed, (46, 50, 70), (30, 34, 50), (70, 76, 100))
    for i in range(16):
        for x, y in ((i, 0), (i, 15), (0, i), (15, i)):
            px(img, x, y, colours[0])
    for x, y in ((1, 1), (14, 1), (1, 14), (14, 14)):
        px(img, x, y, colours[2])
    for x, y, s in emblem(shape):
        if 2 <= x <= 13 and 2 <= y <= 13:
            px(img, x, y, colours[s])
    return img


BEAM_FRAMES = 8


def beam(colours):
    """A beam of light like a beacon's, as a strip of frames that the game plays one after the other.

    Left (10 px wide): the soft, see-through glow around the beam. Right (6 px): the bright core. Lighter bands
    wander upwards through both, so the beam seems to stream into the sky.
    """
    img = Image.new("RGBA", (16, 16 * BEAM_FRAMES), (0, 0, 0, 0))
    for frame in range(BEAM_FRAMES):
        for y in range(16):
            # two bands per block, moving up two pixels per frame
            wave = ((y + frame * 2) % 8) / 8.0
            lift = 1.0 - abs(wave - 0.5) * 2          # 0 .. 1 .. 0
            for x in range(10):                       # glow
                side = abs(x - 4.5) / 4.5
                c = [colours[1][i] + (colours[2][i] - colours[1][i]) * lift * 0.5 for i in range(3)]
                px_at(img, x, frame * 16 + y, c, int((70 + 50 * lift) * (1 - side * 0.75)))
            for x in range(10, 16):                   # core
                side = abs(x - 12.5) / 2.5
                c = [colours[1][i] + (255 - colours[1][i]) * (0.55 + 0.45 * lift) * (1 - side * 0.5) for i in range(3)]
                px_at(img, x, frame * 16 + y, c, 255)
    return img


def px_at(img, x, y, c, a=255):
    img.putpixel((x, y), (clamp(c[0]), clamp(c[1]), clamp(c[2]), clamp(a)))


PORTAL_FRAMES = 64    # lower four tiles: a loop of 64 pictures, 4 ticks each (12.8 s) - water and clouds
WHALE_FRAMES = 120    # upper two tiles: 120 pictures, 5 ticks each (30 s) - the whale passes once per loop
WHALE_SHARE = 0.4     # ... and takes this part of the loop to cross, the rest of the time the sky is empty


def portal_picture(frame=0, frames=1, whale=0.07):
    """What the sky gate shows: the sky realm at dusk - stars, the whale, islands with waterfalls, the cloud sea.

    64 x 96 pixels for an opening of 2 x 3 blocks, cut into six tiles of 32 x 32. `frame` of `frames` moves it:
    stars twinkle, the waterfalls run, the cloud sea heaves. Everything comes back to its start after `frames`,
    so the loop has no jump. `whale` (0 .. 1, or None for no whale) is where the whale is in its own, longer loop.
    The whale stays inside the upper two tiles, so those can loop in another rhythm than the lower four.
    """
    rnd = random.Random(77)
    phase = frame / frames  # 0 .. 1 through the loop
    W, H = 64, 96
    img = Image.new("RGBA", (W, H))
    stops = [(0, (36, 28, 86)), (30, (110, 70, 150)), (52, (228, 130, 130)), (64, (255, 196, 112)), (96, (255, 214, 150))]
    for y in range(H):
        for (y0, c0), (y1, c1) in zip(stops, stops[1:]):
            if y0 <= y <= y1:
                t = (y - y0) / (y1 - y0)
                row = [c0[i] + (c1[i] - c0[i]) * t for i in range(3)]
        for x in range(W):
            img.putpixel((x, y), (clamp(row[0]), clamp(row[1]), clamp(row[2]), 255))
    put = lambda x, y, c: img.putpixel((int(x), int(y)), (clamp(c[0]), clamp(c[1]), clamp(c[2]), 255)) if 0 <= x < W and 0 <= y < H else None
    for _ in range(40):                                   # stars, each twinkling in its own rhythm
        x, y = rnd.randrange(W), rnd.randrange(34)
        bright = rnd.random() < 0.3
        period = rnd.choice((20, 40, 60) if frames == WHALE_FRAMES else (16, 32, 64))  # must divide the loop
        offset = rnd.randrange(64)
        if ((frame + offset) % period) < period * 0.7:
            put(x, y, (255, 250, 230) if bright else (200, 190, 240))
        elif bright:
            put(x, y, (150, 140, 200))
    for x in range(W):                                    # the sun, half sunk
        for y in range(H):
            if math.hypot(x - 42, y - 63) <= 7:
                put(x, y, (255, 244, 200))

    def island(cx, cy, half, fall=None):
        for dx in range(-half, half + 1):
            edge = 1 - abs(dx) / (half + 0.5)
            depth = int(half * 1.5 * edge ** 0.7 + (2 if (dx * 7 + cx) % 5 == 0 else 0))
            put(cx + dx, cy, (104, 176, 72) if (dx + cx) % 4 else (150, 205, 96))
            put(cx + dx, cy + 1, (120, 86, 58))
            for d in range(2, depth + 2):
                band = (cy + d) % 5
                put(cx + dx, cy + d, (52, 58, 86) if band == 0 else (84, 96, 124) if dx < 0 else (70, 80, 108))
        for tx, th in ((-half // 2, 4), (half // 3, 3)):  # trees
            for d in range(1, th):
                put(cx + tx, cy - d, (84, 60, 40))
            for ax in range(-2, 3):
                for ay in range(-2, 1):
                    if abs(ax) + abs(ay) < 3:
                        put(cx + tx + ax, cy - th + ay, (232, 132, 52) if (tx + cx) % 2 else (232, 120, 180))
        if fall is not None:
            for y in range(cy + 1, H):
                put(cx + fall, y, (130, 190, 250) if (y - frame) % 4 else (225, 242, 255))

    island(14, 58, 11, fall=8)
    island(50, 47, 8, fall=-5)
    island(17, 82, 6)   # not across the middle (x = 32): the two halves may change sides
    for x in range(W):                                    # the cloud sea
        top = 80 + int(round(3 * math.sin(x * 0.35 + 2 * math.pi * phase) + 2 * math.sin(x * 0.9 + 1 - 4 * math.pi * phase)))
        for y in range(top, H):
            t = (y - top) / max(1, H - top)
            put(x, y, (255 - 18 * t, 232 - 26 * t, 226 - 4 * t))
    # the whale, drifting above it all: in from the right, out to the left, then the sky stays empty for a while
    if whale is not None and whale < WHALE_SHARE:
        whale_x = 84 - (whale / WHALE_SHARE) * 104
        for x in range(W):
            for y in range(32):
                dx, dy = x - whale_x, y - 20
                body = (dx / 15.0) ** 2 + (dy / 5.0) ** 2 <= 1
                tail = 13 <= dx <= 22 and abs(dy + (dx - 13) * 0.5) <= max(0.6, (dx - 13) * 0.45)
                fin = -6 <= dx <= -1 and 3 <= dy <= 3 + (dx + 6) * 0.9
                if body or tail or fin:
                    put(x, y, (86, 108, 160) if body and dy > 1 else (38, 48, 92))
        for i in range(7):                                # its lights, glowing one after the other
            glow = 0.55 + 0.45 * math.sin(2 * math.pi * (whale * 12 + i / 7))
            put(round(whale_x) - 11 + i * 3, 21 + (i % 2), (120 * glow, 240 * glow + 10, 240 * glow + 15))
        put(round(whale_x) - 11, 18, (255, 255, 255))     # eye
    # The lit gate glows, and the game shows glowing blocks brighter than their picture: pale pink and the clouds
    # came out white. So the picture is kept a little darker than it should look.
    r, g, b_, alpha = img.split()
    return Image.merge("RGBA", (*(ch.point(lambda v: int(v * 0.86)) for ch in (r, g, b_)), alpha))


def frame_stone(seed):
    """Sky gate stone: pale, weathered ashlar with a violet seam - made in the Overworld, so it looks like it."""
    img = stone(seed, (196, 186, 160), (150, 140, 118), (224, 216, 194))
    for i in range(16):
        for x, y in ((i, 0), (i, 15), (0, i), (15, i)):
            px(img, x, y, (112, 100, 92) if (x + y) % 5 else (150, 90, 220))
    for x, y in ((7, 7), (8, 7), (7, 8), (8, 8)):
        px(img, x, y, (150, 90, 220))
    for x, y in ((7, 6), (8, 9), (6, 8), (9, 7)):
        px(img, x, y, (230, 200, 255))
    return img


def spark():
    """The sky spark: a small star, violet with a white heart."""
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for x in range(16):
        for y in range(16):
            dx, dy = abs(x - 7.5), abs(y - 7.5)
            if dx * dy <= 2.2 and dx + dy <= 7.5:
                near = dx + dy
                px(img, x, y, (255, 255, 255) if near < 2 else (230, 200, 255) if near < 4 else (150, 90, 220))
    return img


def item(shape, colours, rainbow=False):
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    pts = emblem(shape)
    inside = {(x, y) for x, y, _ in pts}
    for x, y, s in pts:
        c = colours[s]
        if rainbow:  # the sky heart carries the colours of all six realms
            band = [VIOLET, STORMY, WHITE, PINK, EMBER, TEAL][int(((math.atan2(y - 8.5, x - 7.5) + math.pi) / (2 * math.pi)) * 6) % 6]
            c = band[1] if s == 1 else band[0] if s == 0 else (255, 250, 235)
        edge = any((x + ax, y + ay) not in inside for ax, ay in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        px(img, x, y, [v * 0.55 for v in c] if edge else c)
    return img


#  id, German name, English name, texture, sound, hardness, extra components
BLOCKS = [
    ("sky_stone", "Himmelsstein", "Sky Stone",
     lambda: stone(1, (86, 98, 122), (58, 66, 90), (120, 132, 156)), "stone", 1.5, {"minecraft:map_color": "#56627a"}),
    ("sky_stone_dark", "Dunkler Himmelsstein", "Dark Sky Stone",
     lambda: stone(2, (52, 58, 82), (36, 40, 60), (78, 86, 112)), "deepslate", 2.0, {"minecraft:map_color": "#343a52"}),
    ("sky_stone_pale", "Heller Himmelsstein", "Pale Sky Stone",
     lambda: stone(3, (141, 150, 168), (108, 116, 136), (172, 180, 196)), "calcite", 1.2, {"minecraft:map_color": "#8d96a8"}),
    ("sky_stone_mossy", "Bemooster Himmelsstein", "Mossy Sky Stone",
     lambda: stone(4, (86, 98, 122), (58, 66, 90), (120, 132, 156), moss=(88, 132, 78)), "stone", 1.5,
     {"minecraft:map_color": "#547a56"}),
    ("sky_crystal", "Himmelskristall", "Sky Crystal",
     lambda: crystal(5), "amethyst_block", 1.5, {"minecraft:map_color": "#be78ff", "minecraft:light_emission": 10}),
    ("cloud", "Wolke", "Cloud",
     lambda: cloud(6), "powder_snow", None,
     {"minecraft:map_color": "#f0ecf5", "minecraft:collision_box": False, "minecraft:selection_box": False,
      "minecraft:light_dampening": 2}),
    ("cloud_firm", "Feste Wolke", "Firm Cloud",
     lambda: cloud(7, lift=6), "snow", 0.4, {"minecraft:map_color": "#fafaff", "minecraft:light_dampening": 4}),
    ("storm_stone", "Sturmschiefer", "Storm Slate",
     lambda: storm(8), "deepslate", 2.0, {"minecraft:map_color": "#5e6874"}),
    ("rune_stone", "Runenstein-Block", "Rune Stone Block",
     lambda: rune(9), "stone", 2.0, {"minecraft:map_color": "#3cbeb4", "minecraft:light_emission": 6}),
]
#  realm id, shape of the sign, colours, block name, item id, item name (German, English)
REALMS = [
    ("kristall", "gem", VIOLET, "Kristalldruse", "kristallkern", "Kristallkern", "Crystal Core"),
    ("sturm", "feather", STORMY, "Sturmnest", "sturmfeder", "Sturmfeder", "Storm Feather"),
    ("wolken", "skein", WHITE, "Seidenkokon", "wolkenseide", "Wolkenseide", "Cloud Silk"),
    ("kirsch", "pearl", PINK, "Perlmuschel", "bluetenperle", "Blütenperle", "Blossom Pearl"),
    ("herbst", "leaf", EMBER, "Glutknospe", "glutblatt", "Glutblatt", "Ember Leaf"),
    ("ruinen", "tablet", TEAL, "Runenaltar", "runenstein", "Runenstein", "Rune Stone"),
]
#  haze per realm: fog id suffix, colour (also the colour of the sky by day), start, end
FOGS = [
    ("wiesen", "#a9b7ee", 100, 420), ("kristall", "#7f6fd0", 60, 300), ("sturm", "#6c7686", 16, 170),
    ("wolken", "#dfe8fb", 70, 300), ("kirsch", "#f0bcd8", 90, 380), ("herbst", "#eebf8c", 90, 380), ("ruinen", "#aebfa0", 70, 320),
]


def write_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(obj, f, indent=2, ensure_ascii=False)
        f.write("\n")


def main():
    atlas, sounds, de, en, items_atlas, pictures = {}, {"format_version": "1.21.40"}, [], [], {}, []
    blocks = list(BLOCKS)
    for i, (realm, shape, colours, block_name, _, _, _) in enumerate(REALMS):
        # keepsake blocks: cannot be broken, glow, are found by their light
        blocks.append((f"source_{realm}", block_name, block_name, (lambda s=shape, c=colours, n=i: source(20 + n, s, c)), "amethyst_block", None,
                       {"minecraft:map_color": "#%02x%02x%02x" % colours[1], "minecraft:light_emission": 13}))
    for i, (realm, shape, colours, block_name, _, item_name, _) in enumerate(REALMS):
        # start island: the socket on a pillar, asleep and awake
        blocks.append((f"socket_{realm}", f"Säule: {item_name} fehlt", f"Pillar: {item_name} missing", (lambda s=shape, n=i: source(40 + n, s, ASLEEP)), "stone", None,
                       {"minecraft:map_color": "#4a5064"}))
        blocks.append((f"lit_{realm}", f"Säule: {item_name}", f"Pillar: {item_name}", (lambda s=shape, c=colours, n=i: source(40 + n, s, c)), "amethyst_block", None,
                       {"minecraft:map_color": "#%02x%02x%02x" % colours[1], "minecraft:light_emission": 15}))
    blocks.append(("socket_herz", "Altar des Himmelsherzens", "Altar of the Sky Heart", lambda: source(60, "heart", ASLEEP), "stone", None, {"minecraft:map_color": "#4a5064"}))
    blocks.append(("source_herz", "Erwachter Altar", "Awakened Altar", lambda: source(60, "heart", GOLD), "amethyst_block", None,
                   {"minecraft:map_color": "#fad778", "minecraft:light_emission": 15}))
    beams = [(realm, colours) for realm, _, colours, *_ in REALMS] + [("herz", GOLD)]
    for old in (BP / "blocks").glob("*.json"):
        old.unlink()
    for name, de_name, en_name, draw, sound, hardness, extra in blocks:
        tex = f"mcfs_{name}"
        (RP / "textures/blocks").mkdir(parents=True, exist_ok=True)
        img = draw()
        img.save(RP / f"textures/blocks/{tex}.png")
        pictures.append(img)
        atlas[tex] = {"textures": f"textures/blocks/{tex}"}
        sounds[f"mcfs:{name}"] = {"sound": sound}
        de.append(f"tile.mcfs:{name}.name={de_name}")
        en.append(f"tile.mcfs:{name}.name={en_name}")
        components = {
            "minecraft:geometry": "minecraft:geometry.full_block",
            "minecraft:material_instances": {"*": {"texture": tex, "render_method": "opaque"}},
            "minecraft:destructible_by_mining": {"seconds_to_destroy": hardness} if hardness else False,
            "minecraft:destructible_by_explosion": {"explosion_resistance": 6} if hardness else False,
            **extra,
        }
        write_json(BP / f"blocks/{name}.json", {"format_version": "1.21.90", "minecraft:block": {
            "description": {"identifier": f"mcfs:{name}", "menu_category": {"category": "nature"}},
            "components": components}})

    # beams of light: a slim column without collision that glows; stacked they reach into the sky
    for realm, colours in beams:
        tex = f"mcfs_beam_{realm}"
        img = beam(colours)
        img.save(RP / f"textures/blocks/{tex}.png")
        pictures.append(img.crop((0, 0, 16, 16)))
        atlas[tex] = {"textures": f"textures/blocks/{tex}"}
        de.append(f"tile.mcfs:beam_{realm}.name=Lichtstrahl")
        en.append(f"tile.mcfs:beam_{realm}.name=Beam of Light")
        write_json(BP / f"blocks/beam_{realm}.json", {"format_version": "1.21.90", "minecraft:block": {
            "description": {"identifier": f"mcfs:beam_{realm}", "menu_category": {"category": "none"}},
            "components": {
                "minecraft:geometry": "geometry.mcfs_beam",
                "minecraft:material_instances": {"*": {"texture": tex, "render_method": "blend", "face_dimming": False, "ambient_occlusion": False}},
                "minecraft:collision_box": False, "minecraft:selection_box": False,
                "minecraft:light_emission": 15, "minecraft:light_dampening": 0,
                "minecraft:destructible_by_mining": False, "minecraft:destructible_by_explosion": False,
                "minecraft:map_color": "#%02x%02x%02x" % colours[1]}}})
    # two columns inside each other, like a beacon's beam: the bright core (6 px) in a see-through glow (10 px)
    glow, core = {"uv": [0, 0], "uv_size": [10, 16]}, {"uv": [10, 0], "uv_size": [6, 16]}
    none = {"uv": [0, 0], "uv_size": [0, 0]}  # no caps: stacked blocks must not show a seam
    write_json(RP / "models/blocks/mcfs_beam.geo.json", {"format_version": "1.12.0", "minecraft:geometry": [{
        "description": {"identifier": "geometry.mcfs_beam", "texture_width": 16, "texture_height": 16,
                        "visible_bounds_width": 2, "visible_bounds_height": 2, "visible_bounds_offset": [0, 0.5, 0]},
        "bones": [{"name": "beam", "pivot": [0, 0, 0], "cubes": [
            {"origin": [-3, 0, -3], "size": [6, 16, 6], "uv": {"north": core, "south": core, "east": core, "west": core, "up": none, "down": none}},
            {"origin": [-5, 0, -5], "size": [10, 16, 10], "uv": {"north": glow, "south": glow, "east": glow, "west": glow, "up": none, "down": none}}]}]}]})
    write_json(RP / "textures/flipbook_textures.json", [
        {"flipbook_texture": f"textures/blocks/mcfs_beam_{realm}", "atlas_tile": f"mcfs_beam_{realm}", "ticks_per_frame": 2}
        for realm, _ in beams])

    # the sky gate: frame stone (made in the Overworld) and the picture that fills the lit gate
    img = frame_stone(70)
    img.save(RP / "textures/blocks/mcfs_portal_frame.png")
    pictures.append(img)
    atlas["mcfs_portal_frame"] = {"textures": "textures/blocks/mcfs_portal_frame"}
    sounds["mcfs:portal_frame"] = {"sound": "stone"}
    de.append("tile.mcfs:portal_frame.name=Himmelstor-Stein")
    en.append("tile.mcfs:portal_frame.name=Sky Gate Stone")
    write_json(BP / "blocks/portal_frame.json", {"format_version": "1.21.90", "minecraft:block": {
        "description": {"identifier": "mcfs:portal_frame", "menu_category": {"category": "construction"}},
        "components": {"minecraft:geometry": "minecraft:geometry.full_block",
                       "minecraft:material_instances": {"*": {"texture": "mcfs_portal_frame", "render_method": "opaque"}},
                       "minecraft:destructible_by_mining": {"seconds_to_destroy": 2.0},
                       "minecraft:destructible_by_explosion": {"explosion_resistance": 30},
                       "minecraft:map_color": "#c4baa0", "minecraft:light_emission": 3}}})
    # No whale in the gate: it is wider than a tile, and which half of the picture sits left depends on the
    # direction of the gate and the side one looks from - the whale came out cut in two. For the same reason
    # nothing in the picture crosses the seam in the middle (portal_picture keeps the islands inside a half).
    lower = [portal_picture(f, PORTAL_FRAMES, whale=None) for f in range(PORTAL_FRAMES)]
    upper = lower
    picture = lower[0]
    global PORTAL_PICTURE, PORTAL_FILM
    PORTAL_PICTURE, PORTAL_FILM = picture, lower
    flipbooks = json.load(open(RP / "textures/flipbook_textures.json", encoding="utf-8"))
    for tile in range(6):
        # every tile is a strip of all frames, one below the other; the game plays them in step
        row, col = divmod(tile, 2)
        frames = upper if row == 0 else lower
        strip = Image.new("RGBA", (32, 32 * len(frames)))
        for f, pic in enumerate(frames):
            strip.paste(pic.crop((col * 32, row * 32, col * 32 + 32, row * 32 + 32)), (0, f * 32))
        strip.save(RP / f"textures/blocks/mcfs_portal_{tile}.png")
        atlas[f"mcfs_portal_{tile}"] = {"textures": f"textures/blocks/mcfs_portal_{tile}"}
        flipbooks.append({"flipbook_texture": f"textures/blocks/mcfs_portal_{tile}", "atlas_tile": f"mcfs_portal_{tile}", "ticks_per_frame": 4,
                          # no cross-fade between frames: it smears the whale and tears it at the seam of two tiles
                          "blend_frames": False})
    write_json(RP / "textures/flipbook_textures.json", flipbooks)
    pictures.append(picture.resize((16, 24), Image.BILINEAR).crop((0, 4, 16, 20)))
    de.append("tile.mcfs:portal_sheet.name=Himmelstor")
    en.append("tile.mcfs:portal_sheet.name=Sky Gate")
    sheet_material = lambda tile: {"*": {"texture": f"mcfs_portal_{tile}", "render_method": "opaque", "face_dimming": False, "ambient_occlusion": False}}
    write_json(BP / "blocks/portal_sheet.json", {"format_version": "1.21.90", "minecraft:block": {
        "description": {"identifier": "mcfs:portal_sheet", "menu_category": {"category": "none"},
                        "states": {"mcfs:tile": [0, 1, 2, 3, 4, 5], "mcfs:axis": ["x", "z"]}},
        "components": {"minecraft:geometry": "geometry.mcfs_portal_sheet", "minecraft:material_instances": sheet_material(0),
                       "minecraft:collision_box": False, "minecraft:selection_box": False,
                       "minecraft:light_emission": 7, "minecraft:light_dampening": 0,
                       "minecraft:destructible_by_mining": False, "minecraft:destructible_by_explosion": False,
                       "minecraft:map_color": "#e88282"},
        "permutations": [{"condition": f"q.block_state('mcfs:tile') == {tile}", "components": {"minecraft:material_instances": sheet_material(tile)}}
                         for tile in range(1, 6)]
        + [{"condition": "q.block_state('mcfs:axis') == 'z'", "components": {"minecraft:transformation": {"rotation": [0, 90, 0]}}}]}})
    whole, thin = {"uv": [0, 0], "uv_size": [32, 32]}, {"uv": [0, 0], "uv_size": [1, 32]}
    # Seen from behind the two columns of tiles change sides. Each tile is mirrored there, so the six together
    # are the whole picture again, mirrored - instead of a whale with its tail in front of its head.
    mirrored = {"uv": [32, 0], "uv_size": [-32, 32]}
    write_json(RP / "models/blocks/mcfs_portal_sheet.geo.json", {"format_version": "1.12.0", "minecraft:geometry": [{
        "description": {"identifier": "geometry.mcfs_portal_sheet", "texture_width": 32, "texture_height": 32,
                        "visible_bounds_width": 2, "visible_bounds_height": 2, "visible_bounds_offset": [0, 0.5, 0]},
        "bones": [{"name": "sheet", "pivot": [0, 0, 0], "cubes": [{"origin": [-8, 0, -1], "size": [16, 16, 2], "uv": {
            "north": mirrored, "south": whole, "east": thin, "west": thin, "up": thin, "down": thin}}]}]}]})

    # the six keepsakes and the sky heart
    things = [(item_id, de_name, en_name, shape, colours, False) for _, shape, colours, _, item_id, de_name, en_name in REALMS]
    things.append(("himmelsherz", "Himmelsherz", "Sky Heart", "heart", EMBER, True))
    for old in (BP / "items").glob("*.json"):
        old.unlink()
    things.append(("himmelsfunke", "Himmelsfunke", "Sky Spark", None, VIOLET, False))
    for item_id, de_name, en_name, shape, colours, heart in things:
        tex = f"mcfs_{item_id}"
        (RP / "textures/items").mkdir(parents=True, exist_ok=True)
        img = item(shape, colours, rainbow=heart) if shape else spark()
        img.save(RP / f"textures/items/{tex}.png")
        pictures.append(img)
        items_atlas[tex] = {"textures": f"textures/items/{tex}"}
        de.append(f"item.mcfs:{item_id}={de_name}")
        en.append(f"item.mcfs:{item_id}={en_name}")
        write_json(BP / f"items/{item_id}.json", {"format_version": "1.21.50", "minecraft:item": {
            "description": {"identifier": f"mcfs:{item_id}", "menu_category": {"category": "items"}},
            "components": {"minecraft:icon": tex, "minecraft:display_name": {"value": de_name},
                           "minecraft:max_stack_size": 16 if shape is None else 1, **({"minecraft:glint": True} if heart or shape is None else {})}}})
    # Recipes only for the sky gate, from things of the Overworld. The sky heart has none: the altar on the start
    # island gives it once all six pillars are lit (main.js).
    for old in (BP / "recipes").glob("*.json"):
        old.unlink()
    write_json(BP / "recipes/portal_frame.json", {"format_version": "1.20.10", "minecraft:recipe_shaped": {
        "description": {"identifier": "mcfs:portal_frame"}, "tags": ["crafting_table"],
        "pattern": ["SSS", "SAS", "SSS"],
        "key": {"S": {"item": "minecraft:stone_bricks"}, "A": {"item": "minecraft:amethyst_shard"}},
        "unlock": [{"item": "minecraft:amethyst_shard"}],
        "result": {"item": "mcfs:portal_frame", "count": 4}}})
    write_json(BP / "recipes/himmelsfunke.json", {"format_version": "1.20.10", "minecraft:recipe_shapeless": {
        "description": {"identifier": "mcfs:himmelsfunke"}, "tags": ["crafting_table"],
        "ingredients": [{"item": "minecraft:amethyst_shard"}, {"item": "minecraft:feather"}, {"item": "minecraft:glowstone_dust"}],
        "unlock": [{"item": "minecraft:amethyst_shard"}],
        "result": {"item": "mcfs:himmelsfunke", "count": 1}}})

    write_json(RP / "textures/terrain_texture.json", {"resource_pack_name": "mcfs_skybound", "texture_name": "atlas.terrain",
                                                      "padding": 8, "num_mip_levels": 4, "texture_data": atlas})
    write_json(RP / "textures/item_texture.json", {"resource_pack_name": "mcfs_skybound", "texture_name": "atlas.items",
                                                   "texture_data": items_atlas})
    write_json(RP / "blocks.json", sounds)
    write_json(RP / "texts/languages.json", ["de_DE", "en_US"])
    for lang, lines in (("de_DE", de), ("en_US", en)):
        with open(RP / f"texts/{lang}.lang", "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(lines) + "\n")
    for old in (RP / "fogs").glob("*.json"):
        old.unlink()
    for realm, colour, start, end in FOGS:
        write_json(RP / f"fogs/mcfs_sky_{realm}_fog_setting.json", {"format_version": "1.16.100", "minecraft:fog_settings": {
            "description": {"identifier": f"mcfs:sky_{realm}"},
            "distance": {"air": {"fog_start": float(start), "fog_end": float(end), "fog_color": colour, "render_distance_type": "fixed"},
                         "water": {"fog_start": 0.0, "fog_end": 40.0, "fog_color": "#3f7fb0", "render_distance_type": "fixed"}}}})

    # contact sheet to look at the pictures (6x, not part of the pack)
    cols = 8
    sheet = Image.new("RGBA", (cols * 104 + 8, ((len(pictures) + cols - 1) // cols) * 104 + 8), (30, 30, 46, 255))
    for i, img in enumerate(pictures):
        big = img.resize((96, 96), Image.NEAREST)
        sheet.paste(big, (8 + (i % cols) * 104, 8 + (i // cols) * 104), big)
    return sheet, len(blocks), len(things)


PORTAL_PICTURE = None
PORTAL_FILM = []

if __name__ == "__main__":
    import sys
    sheet, n_blocks, n_items = main()
    if len(sys.argv) > 1:
        sheet.save(sys.argv[1])
        PORTAL_PICTURE.resize((320, 480), Image.NEAREST).save(sys.argv[1].replace(".png", "-tor.png"))
        # six moments of the loop next to each other, to look at the movement
        film = Image.new("RGBA", (6 * 200, 288), (30, 30, 46, 255))
        for i in range(6):
            film.paste(PORTAL_FILM[i * len(PORTAL_FILM) // 6].resize((192, 288), Image.NEAREST), (i * 200 + 4, 0))
        film.save(sys.argv[1].replace(".png", "-film.png"))
    print(f"{n_blocks} Bloecke, {n_items} Gegenstaende geschrieben")
