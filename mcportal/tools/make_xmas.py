"""Generate blocks, items, recipes, models and textures of the Christmas decoration (M31, packs mcportal_xmas
and mcportal_xmas_rp).

Run on the development PC after changing colours, shapes or recipes:

    python -I tools/make_xmas.py [preview-dir]

Writes
  mcportal_xmas/blocks|items|recipes/*.json      36 fairy lights (18 colours, steady and blinking), two wreaths
  mcportal_xmas_rp/models/blocks/*.geo.json       fairy light (flat like glow lichen, little 3D bulbs), wreaths
  mcportal_xmas_rp/textures/...                   block textures (blinking ones as flipbooks), item icons
  mcportal_xmas_rp/texts, blocks.json             names, sounds
With a preview directory, all textures and icons are also written there eight times enlarged.

Every item carries the tag mcfs:lichterkette (steady) or mcfs:lichterkette_blink, so "any fairy light + dye" is one
recipe per dye, like wool. Raise both pack versions after every run, or clients keep the old files.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "minecraft-pack"
BP = ROOT / "mcportal_xmas"
RP = ROOT / "mcportal_xmas_rp"
FORMAT = "1.21.90"

# slug, German name, dye item (None = made from string and glowstone), bulb colour(s)
COLOURS = [
    ("", "Lichterkette", None, [(255, 196, 96)]),
    ("white", "Lichterkette (Weiß)", "white_dye", [(240, 244, 255)]),
    ("orange", "Lichterkette (Orange)", "orange_dye", [(255, 132, 24)]),
    ("magenta", "Lichterkette (Magenta)", "magenta_dye", [(226, 64, 214)]),
    ("light_blue", "Lichterkette (Hellblau)", "light_blue_dye", [(104, 188, 255)]),
    ("yellow", "Lichterkette (Gelb)", "yellow_dye", [(255, 226, 52)]),
    ("lime", "Lichterkette (Hellgrün)", "lime_dye", [(124, 236, 56)]),
    ("pink", "Lichterkette (Rosa)", "pink_dye", [(255, 136, 186)]),
    ("gray", "Lichterkette (Grau)", "gray_dye", [(118, 120, 130)]),
    ("light_gray", "Lichterkette (Hellgrau)", "light_gray_dye", [(186, 188, 198)]),
    ("cyan", "Lichterkette (Türkis)", "cyan_dye", [(36, 206, 208)]),
    ("purple", "Lichterkette (Lila)", "purple_dye", [(156, 66, 228)]),
    ("blue", "Lichterkette (Blau)", "blue_dye", [(56, 86, 255)]),
    ("brown", "Lichterkette (Braun)", "brown_dye", [(150, 94, 48)]),
    ("green", "Lichterkette (Grün)", "green_dye", [(36, 168, 58)]),
    ("red", "Lichterkette (Rot)", "red_dye", [(238, 36, 36)]),
    ("black", "Lichterkette (Schwarz)", "black_dye", [(44, 44, 54)]),
    ("bunt", "Lichterkette (Bunt)", None, [(238, 36, 36), (255, 214, 40), (36, 186, 58), (56, 96, 255)]),
]
BUNT_DYES = ["red_dye", "yellow_dye", "green_dye", "blue_dye"]

WIRE = (34, 66, 38)
WIRE_DARK = (22, 44, 26)
SOCKET = (60, 62, 56)
BULB_X = [1, 5, 9, 13]          # left pixel column of each bulb (2 wide, 3 high)
LIGHT_LEVEL = 10                # fairy lights; a torch has 14, glow lichen 7
WREATH_LIGHT = 12               # always, whatever burns: like four lit candles in the game
BLINK_TICKS = 10


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))


def write_png(img: Image.Image, path: Path, preview: Path | None) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    if preview:
        preview.mkdir(parents=True, exist_ok=True)
        img.resize((img.width * 8, img.height * 8), Image.NEAREST).save(preview / f"{path.parent.name}_{path.name}")


def ident(slug: str, blink: bool) -> str:
    name = "lichterkette" + ("_blink" if blink else "") + (f"_{slug}" if slug else "")
    return f"mcfs:{name}"


def tex_key(slug: str, blink: bool) -> str:
    return ident(slug, blink).replace("mcfs:", "mcfs_")


def shade(c, f):
    return tuple(max(0, min(255, round(v * f))) for v in c)


def mix(c, d, t):
    return tuple(round(a + (b - a) * t) for a, b in zip(c, d))


# ---------------------------------------------------------------- fairy light: texture and model

def wire_y(x: int) -> int:
    """the wire sags between three nails (x = 0, 8, 16)"""
    return 3 + round(2 * math.sin(math.pi * ((x % 8) + 0.5) / 8))


def bulb_top(i: int) -> int:
    return wire_y(BULB_X[i]) + 2


def draw_bulb(img, x, y, c, lit=True):
    if not lit:
        c = mix(shade(c, 0.45), (70, 70, 76), 0.35)
    hi = mix(c, (255, 255, 255), 0.55 if lit else 0.15)
    img.putpixel((x, y), hi + (255,))
    img.putpixel((x + 1, y), c + (255,))
    img.putpixel((x, y + 1), c + (255,))
    img.putpixel((x + 1, y + 1), c + (255,))
    img.putpixel((x, y + 2), shade(c, 0.8) + (255,))
    img.putpixel((x + 1, y + 2), shade(c, 0.7) + (255,))


def light_frame(colours, lit=(True, True, True, True)) -> Image.Image:
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for x in range(16):
        img.putpixel((x, wire_y(x)), WIRE + (255,))
    for x in (0, 8, 15):   # little hooks where the wire is fixed
        img.putpixel((x, wire_y(x) - 1), WIRE_DARK + (255,))
    for i, bx in enumerate(BULB_X):
        sy = wire_y(bx) + 1
        img.putpixel((bx, sy), SOCKET + (255,))
        img.putpixel((bx + 1, sy), SOCKET + (255,))
        draw_bulb(img, bx, sy + 1, colours[i % len(colours)], lit[i])
    return img


def light_texture(colours, blink: bool) -> Image.Image:
    if not blink:
        return light_frame(colours)
    a = light_frame(colours, (True, False, True, False))
    b = light_frame(colours, (False, True, False, True))
    img = Image.new("RGBA", (16, 32))
    img.paste(a, (0, 0))
    img.paste(b, (0, 16))
    return img


def light_icon(colours, blink: bool) -> Image.Image:
    """a coiled fairy light: a loop of wire with bulbs around it"""
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    pts = []
    for k in range(64):
        t = 2 * math.pi * k / 64
        pts.append((7.5 + 6 * math.cos(t), 8 + 4.2 * math.sin(t)))
    for x, y in pts:
        img.putpixel((round(x), round(y)), WIRE + (255,))
    for j in range(7):
        t = 2 * math.pi * (j + 0.3) / 7
        x, y = round(7.5 + 6 * math.cos(t)), round(8 + 4.2 * math.sin(t))
        c = colours[j % len(colours)]
        lit = not blink or j % 2 == 0
        if not lit:
            c = mix(shade(c, 0.45), (70, 70, 76), 0.35)
        img.putpixel((x, min(15, y + 1)), mix(c, (255, 255, 255), 0.4 if lit else 0.1) + (255,))
        img.putpixel((min(15, x + 1), min(15, y + 1)), c + (255,))
        img.putpixel((x, min(15, y + 2)), shade(c, 0.8) + (255,))
        img.putpixel((min(15, x + 1), min(15, y + 2)), shade(c, 0.7) + (255,))
    if blink:   # a little spark: this one blinks
        for x, y in ((13, 1), (12, 2), (14, 2), (13, 3), (13, 2)):
            img.putpixel((x, y), (255, 250, 200, 255))
    return img


def face(u, v, w, h, mat=None):
    f = {"uv": [u, v], "uv_size": [w, h]}
    if mat:
        f["material_instance"] = mat
    return f


def box(origin, size, uv_of, mat=None, skip=()):
    """uv_of(face, w, h) -> (u, v) for every face of the box; skip: faces left out (they would lie on another face
    and flicker - z-fighting)"""
    w, h, d = size
    dims = {"north": (w, h), "south": (w, h), "east": (d, h), "west": (d, h), "up": (w, d), "down": (w, d)}
    return {"origin": list(origin), "size": list(size),
            "uv": {f: face(*uv_of(f, *dims[f]), *dims[f], mat) for f in dims if f not in skip}}


def light_model() -> dict:
    """hung at the north wall of its block, front to +z (south); rotated per block face by the block.
    Half a pixel off the wall and the bulbs without a back face: two faces in one plane flicker (1.0.0 did)."""
    z = -7.5
    cubes = [{"origin": [-8, 0, z], "size": [16, 16, 0],
              "uv": {"south": face(0, 0, 16, 16), "north": face(16, 0, -16, 16)}}]
    for i, bx in enumerate(BULB_X):
        top = bulb_top(i)
        cubes.append(box((bx - 8, 16 - top - 3, z), (2, 3, 1), lambda f, w, h, bx=bx, top=top: (bx, top),
                         skip=("north",)))
    return geometry("geometry.mcfs_lichterkette", 16, 16, [{"name": "kette", "pivot": [0, 0, 0], "cubes": cubes}])


def geometry(name, tw, th, bones):
    return {"format_version": "1.12.0", "minecraft:geometry": [{
        "description": {"identifier": name, "texture_width": tw, "texture_height": th,
                        "visible_bounds_width": 2, "visible_bounds_height": 2, "visible_bounds_offset": [0, 0.5, 0]},
        "bones": bones}]}


# block face clicked -> how the model (hung at the north wall) is turned. block_face is the face of the block the
# player clicked; the new block sits in front of it and hangs at the opposite side.
WALL_ROTATION = {"south": [0, 0, 0], "north": [0, 180, 0], "east": [0, 90, 0], "west": [0, 270, 0]}
ALL_ROTATION = dict(WALL_ROTATION, up=[270, 0, 0], down=[90, 0, 0])


def rotations(table):
    return [{"condition": f"q.block_state('minecraft:block_face') == '{f}'",
             "components": {"minecraft:transformation": {"rotation": r}}} for f, r in table.items()]


def light_block(slug, blink, colours) -> dict:
    return {"format_version": FORMAT, "minecraft:block": {
        "description": {
            "identifier": ident(slug, blink),
            "menu_category": {"category": "none"},
            "traits": {"minecraft:placement_position": {"enabled_states": ["minecraft:block_face"]}},
        },
        "components": {
            "minecraft:geometry": "geometry.mcfs_lichterkette",
            "minecraft:material_instances": {"*": {"texture": tex_key(slug, blink), "render_method": "alpha_test",
                                                   "face_dimming": False, "ambient_occlusion": False}},
            "minecraft:collision_box": False,
            "minecraft:selection_box": {"origin": [-8, 0, -8], "size": [16, 16, 2]},
            "minecraft:light_emission": LIGHT_LEVEL,
            "minecraft:light_dampening": 0,
            "minecraft:destructible_by_mining": {"seconds_to_destroy": 0.2},
            "minecraft:destructible_by_explosion": {"explosion_resistance": 0.5},
            "minecraft:map_color": "#%02x%02x%02x" % colours[0],
        },
        "permutations": rotations(ALL_ROTATION),
    }}


def placer_item(ident_, name, icon, tags=None) -> dict:
    comp = {
        "minecraft:icon": icon,
        "minecraft:display_name": {"value": name},
        "minecraft:block_placer": {"block": ident_, "replace_block_item": True},
        "minecraft:max_stack_size": 64,
    }
    if tags:
        comp["minecraft:tags"] = {"tags": tags}
    return {"format_version": FORMAT, "minecraft:item": {
        "description": {"identifier": ident_, "menu_category": {"category": "items"}},
        "components": comp}}


def shaped(name, pattern, key, result, count=1, unlock=None) -> dict:
    return {"format_version": "1.20.10", "minecraft:recipe_shaped": {
        "description": {"identifier": name}, "tags": ["crafting_table"], "pattern": pattern,
        "key": {k: ({"item": v} if not v.startswith("#") else {"tag": v[1:]}) for k, v in key.items()},
        "unlock": [{"item": unlock}] if unlock else [{"item": result}],
        "result": {"item": result, "count": count}}}


def shapeless(name, ingredients, result, count=1, unlock=None) -> dict:
    ings = [{"tag": i[1:]} if i.startswith("#") else {"item": i} for i in ingredients]
    return {"format_version": "1.20.10", "minecraft:recipe_shapeless": {
        "description": {"identifier": name}, "tags": ["crafting_table"], "ingredients": ings,
        "unlock": [{"item": unlock}] if unlock else [{"item": result}],
        "result": {"item": result, "count": count}}}


# ---------------------------------------------------------------- wreaths

NEEDLE = [(30, 84, 40), (38, 102, 48), (24, 70, 34), (46, 118, 56), (20, 58, 30)]
CANDLE = (196, 28, 36)
GOLD = (236, 190, 72)
BERRY = (210, 30, 40)
RIBBON = (200, 24, 34)


def noise(x, y, seed=0):
    return (x * 73856093 ^ y * 19349663 ^ seed * 83492791) & 0xFFFF


def needle_px(x, y, seed=0):
    return NEEDLE[noise(x, y, seed) % len(NEEDLE)]


def wreath_texture(flame_frame: int | None = None) -> Image.Image:
    """32x32: needles (0,0)-(32,16); candle (0,16) 2x5 sides, (4,16) top with wick; balls (8,16) gold, (10,16) red;
    flame (16,16) 1x2 - drawn only in the flame textures (flame_frame 0..3), the wreath texture leaves it empty"""
    img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    if flame_frame is not None:
        tops = [(255, 244, 170), (255, 226, 110), (255, 250, 200), (255, 232, 130)]
        bottoms = [(255, 168, 40), (255, 140, 24), (255, 180, 60), (255, 152, 30)]
        img.putpixel((16, 16), tops[flame_frame] + (255,))
        img.putpixel((16, 17), bottoms[flame_frame] + (255,))
        return img
    for y in range(16):
        for x in range(32):
            c = needle_px(x, y)
            if noise(x, y, 7) % 23 == 0:
                c = BERRY
            img.putpixel((x, y), c + (255,))
    for y in range(5):
        for x in range(2):
            c = mix(CANDLE, (255, 255, 255), 0.25) if x == 0 else CANDLE
            img.putpixel((x, 16 + y), shade(c, 1 - 0.04 * y) + (255,))
    for y in range(2):
        for x in range(2):
            img.putpixel((4 + x, 16 + y), shade(CANDLE, 0.9) + (255,))
    img.putpixel((4, 16), (30, 26, 24, 255))   # wick seen from above
    img.putpixel((8, 16), GOLD + (255,))
    img.putpixel((10, 16), BERRY + (255,))
    return img


def flame_texture() -> Image.Image:
    img = Image.new("RGBA", (32, 128), (0, 0, 0, 0))
    for f in range(4):
        img.paste(wreath_texture(f), (0, 32 * f))
    return img


def needle_uv(seed):
    def uv(f, w, h):
        k = noise(seed, len(f), 3)
        return (k % max(1, 32 - w), (k >> 5) % max(1, 16 - h))
    return uv


def advent_model() -> dict:
    ring = [((-7, 0, -7), (14, 3, 3)), ((-7, 0, 4), (14, 3, 3)), ((-7, 0, -4), (3, 3, 8)), ((4, 0, -4), (3, 3, 8)),
            # a little fuller and rounder on top
            # (wider than the candles, so that no side of a candle lies in a side of the rim)
            ((-6, 3, -6.75), (12, 1, 2.5)), ((-6, 3, 4.25), (12, 1, 2.5)),
            ((-6.75, 3, -4.25), (2.5, 1, 8.5)), ((4.25, 3, -4.25), (2.5, 1, 8.5))]
    cubes = [box(o, s, needle_uv(i)) for i, (o, s) in enumerate(ring)]
    candles = [(0, -5.5), (0, 5.5), (-5.5, 0), (5.5, 0)]
    for cx, cz in candles:
        cubes.append(box((cx - 1, 3, cz - 1), (2, 5, 2), lambda f, w, h: (4, 16) if f in ("up", "down") else (0, 16)))
    for bx, bz in ((-5.5, -5.5), (5.5, 5.5)):
        cubes.append(box((bx - 0.5, 4, bz - 0.5), (1, 1, 1), lambda f, w, h: (10, 16), skip=("down",)))
    for bx, bz in ((5.5, -5.5), (-5.5, 5.5)):
        cubes.append(box((bx - 0.5, 4, bz - 0.5), (1, 1, 1), lambda f, w, h: (8, 16), skip=("down",)))
    bones = [{"name": "kranz", "pivot": [0, 0, 0], "cubes": cubes}]
    for n, (cx, cz) in enumerate(candles, 1):
        bones.append({"name": f"flamme{n}", "parent": "kranz", "pivot": [cx, 8, cz], "cubes": [
            box((cx - 0.5, 8, cz - 0.5), (1, 2, 1), lambda f, w, h: (16, 16), "flamme", skip=("down",))]})
    return geometry("geometry.mcfs_adventskranz", 32, 32, bones)


def door_texture() -> Image.Image:
    """16x16 cut-out ring of fir with berries and golden balls, bow on top; seen from the front"""
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    cx, cy = 7.5, 8.0
    for y in range(16):
        for x in range(16):
            r = math.hypot(x - cx, y - cy)
            if 3.6 <= r <= 7.4:
                c = needle_px(x, y, 5)
                if r > 6.8 or r < 4.1:
                    c = shade(c, 0.8)
                k = noise(x, y, 11) % 29
                if k == 0:
                    c = BERRY
                elif k == 1:
                    c = GOLD
                img.putpixel((x, y), c + (255,))
    bow = [(4, 0), (5, 0), (10, 0), (11, 0), (4, 1), (5, 1), (6, 1), (9, 1), (10, 1), (11, 1), (4, 2), (5, 2),
           (10, 2), (11, 2), (6, 3), (9, 3), (5, 4), (10, 4)]
    for x, y in bow:
        img.putpixel((x, y), RIBBON + (255,))
    for x, y in ((7, 1), (8, 1), (7, 2), (8, 2)):   # the knot
        img.putpixel((x, y), shade(RIBBON, 0.75) + (255,))
    return img


def door_model() -> dict:
    """hung at the north wall, front to +z; a flat ring two pixels deep, the bow sticks out a little.
    A quarter pixel off the wall, the bow without a back face (no two faces in one plane)."""
    ring = {"origin": [-8, 0, -7.75], "size": [16, 16, 2], "uv": {
        "south": face(0, 0, 16, 16), "north": face(16, 0, -16, 16),
        "east": face(15, 0, 1, 16), "west": face(0, 0, 1, 16), "up": face(0, 0, 16, 1), "down": face(0, 15, 16, 1)}}
    bow = box((-1, 13, -5.75), (2, 2, 1), lambda f, w, h: (7, 1), skip=("north",))
    return geometry("geometry.mcfs_tuerkranz", 16, 16, [{"name": "kranz", "pivot": [0, 0, 0], "cubes": [ring, bow]}])


def wreath_icon(door: bool) -> Image.Image:
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    if door:
        return door_texture()
    # seen a little from above: a flat ellipse of fir with four candles
    for y in range(16):
        for x in range(16):
            r = math.hypot((x - 7.5) / 7.2, (y - 10) / 4.2)
            if 0.55 <= r <= 1.0:
                c = needle_px(x, y, 9)
                if noise(x, y, 13) % 17 == 0:
                    c = BERRY
                img.putpixel((x, y), c + (255,))
    for x, top in ((2, 5), (12, 5), (5, 3), (9, 3)):
        for y in range(top, top + 4):
            img.putpixel((x, y), (mix(CANDLE, (255, 255, 255), 0.25) if y == top + 1 else CANDLE) + (255,))
            img.putpixel((x + 1, y), shade(CANDLE, 0.8) + (255,))
        img.putpixel((x, top - 1), (255, 226, 110, 255))
        img.putpixel((x, top - 2), (255, 248, 190, 255))
    return img


def wreath_blocks() -> list[tuple[str, dict]]:
    advent = {"format_version": FORMAT, "minecraft:block": {
        "description": {"identifier": "mcfs:adventskranz", "menu_category": {"category": "none"},
                        "states": {"mcfs:kerzen": [0, 1, 2, 3, 4]}},
        "components": {
            "minecraft:geometry": {"identifier": "geometry.mcfs_adventskranz", "bone_visibility": {
                f"flamme{n}": f"q.block_state('mcfs:kerzen') >= {n}" for n in range(1, 5)}},
            "minecraft:material_instances": {
                "*": {"texture": "mcfs_adventskranz", "render_method": "alpha_test"},
                "flamme": {"texture": "mcfs_adventskranz_flamme", "render_method": "alpha_test",
                           "face_dimming": False, "ambient_occlusion": False}},
            "minecraft:collision_box": {"origin": [-7, 0, -7], "size": [14, 3, 14]},
            "minecraft:selection_box": {"origin": [-7, 0, -7], "size": [14, 10, 14]},
            "minecraft:light_emission": WREATH_LIGHT,
            "minecraft:light_dampening": 0,
            "minecraft:placement_filter": {"conditions": [{"allowed_faces": ["up"]}]},
            "minecraft:destructible_by_mining": {"seconds_to_destroy": 0.3},
            "minecraft:destructible_by_explosion": {"explosion_resistance": 1},
            "minecraft:map_color": "#26663a",
            "minecraft:tick": {"interval_range": [1200, 1200], "looping": True},
            "mcfs:kerzen_nach_datum": {},
        }}}
    door = {"format_version": FORMAT, "minecraft:block": {
        "description": {"identifier": "mcfs:tuerkranz", "menu_category": {"category": "none"},
                        "traits": {"minecraft:placement_position": {"enabled_states": ["minecraft:block_face"]}}},
        "components": {
            "minecraft:geometry": "geometry.mcfs_tuerkranz",
            "minecraft:material_instances": {"*": {"texture": "mcfs_tuerkranz", "render_method": "alpha_test"}},
            "minecraft:collision_box": False,
            "minecraft:selection_box": {"origin": [-8, 0, -8], "size": [16, 16, 3]},
            "minecraft:light_dampening": 0,
            "minecraft:placement_filter": {"conditions": [{"allowed_faces": ["side"]}]},
            "minecraft:destructible_by_mining": {"seconds_to_destroy": 0.3},
            "minecraft:destructible_by_explosion": {"explosion_resistance": 1},
            "minecraft:map_color": "#26663a",
        },
        "permutations": rotations(WALL_ROTATION)}}
    return [("adventskranz", advent), ("tuerkranz", door)]


# ---------------------------------------------------------------- write everything

def main(preview: Path | None) -> None:
    for sub in ("blocks", "items", "recipes"):
        for old in (BP / sub).glob("*.json") if (BP / sub).is_dir() else []:
            old.unlink()
    terrain, items_tex, flipbooks, sounds, lang = {}, {}, [], {}, []

    for slug, name, dye, colours in COLOURS:
        for blink in (False, True):
            idn, key = ident(slug, blink), tex_key(slug, blink)
            short = idn.split(":")[1]
            full = ("Blinkende " + name) if blink else name
            write_json(BP / "blocks" / f"{short}.json", light_block(slug, blink, colours))
            tag = "mcfs:lichterkette_blink" if blink else "mcfs:lichterkette"
            write_json(BP / "items" / f"{short}.json", placer_item(idn, full, key, [tag]))
            write_png(light_texture(colours, blink), RP / "textures" / "blocks" / f"{key}.png", preview)
            write_png(light_icon(colours, blink), RP / "textures" / "items" / f"{key}.png", preview)
            terrain[key] = {"textures": f"textures/blocks/{key}"}
            items_tex[key] = {"textures": f"textures/items/{key}"}
            if blink:
                flipbooks.append({"flipbook_texture": f"textures/blocks/{key}", "atlas_tile": key,
                                  "ticks_per_frame": BLINK_TICKS, "blend_frames": False})
            sounds[idn] = {"sound": "glass"}
            lang.append(f"tile.{idn}.name={full}")
            # recipes
            if blink:
                write_json(BP / "recipes" / f"{short}.json",
                           shapeless(idn, [ident(slug, False), "minecraft:redstone"], idn))
            elif slug == "":
                write_json(BP / "recipes" / f"{short}.json",
                           shaped(idn, ["FGF"], {"F": "minecraft:string", "G": "minecraft:glowstone_dust"}, idn, 4,
                                  unlock="minecraft:glowstone_dust"))
        for blink in (False, True):
            idn = ident(slug, blink)
            short = idn.split(":")[1]
            tag = "#mcfs:lichterkette_blink" if blink else "#mcfs:lichterkette"
            if dye:
                write_json(BP / "recipes" / f"{short}_faerben.json",
                           shapeless(f"{idn}_faerben", [tag, f"minecraft:{dye}"], idn, unlock=f"minecraft:{dye}"))
            elif slug == "bunt":
                write_json(BP / "recipes" / f"{short}_faerben.json",
                           shapeless(f"{idn}_faerben", [tag] * 4 + [f"minecraft:{d}" for d in BUNT_DYES], idn, 4,
                                     unlock="minecraft:red_dye"))

    # wreaths
    for short, block in wreath_blocks():
        write_json(BP / "blocks" / f"{short}.json", block)
    write_json(BP / "items" / "adventskranz.json", placer_item("mcfs:adventskranz", "Adventskranz", "mcfs_adventskranz"))
    write_json(BP / "items" / "tuerkranz.json", placer_item("mcfs:tuerkranz", "Türkranz", "mcfs_tuerkranz"))
    write_json(BP / "recipes" / "adventskranz.json",
               shaped("mcfs:adventskranz", ["KTK", "T T", "KTK"],
                      {"K": "minecraft:candle", "T": "minecraft:spruce_leaves"}, "mcfs:adventskranz",
                      unlock="minecraft:candle"))
    write_json(BP / "recipes" / "tuerkranz.json",
               shaped("mcfs:tuerkranz", ["TRT", "T T", "TTT"],
                      {"T": "minecraft:spruce_leaves", "R": "minecraft:red_dye"}, "mcfs:tuerkranz",
                      unlock="minecraft:spruce_leaves"))
    write_png(wreath_texture(), RP / "textures" / "blocks" / "mcfs_adventskranz.png", preview)
    write_png(flame_texture(), RP / "textures" / "blocks" / "mcfs_adventskranz_flamme.png", preview)
    write_png(door_texture(), RP / "textures" / "blocks" / "mcfs_tuerkranz.png", preview)
    write_png(wreath_icon(False), RP / "textures" / "items" / "mcfs_adventskranz.png", preview)
    write_png(wreath_icon(True), RP / "textures" / "items" / "mcfs_tuerkranz.png", preview)
    for key in ("mcfs_adventskranz", "mcfs_adventskranz_flamme", "mcfs_tuerkranz"):
        terrain[key] = {"textures": f"textures/blocks/{key}"}
    for key in ("mcfs_adventskranz", "mcfs_tuerkranz"):
        items_tex[key] = {"textures": f"textures/items/{key}"}
    flipbooks.append({"flipbook_texture": "textures/blocks/mcfs_adventskranz_flamme",
                      "atlas_tile": "mcfs_adventskranz_flamme", "ticks_per_frame": 4, "blend_frames": False})
    sounds["mcfs:adventskranz"] = {"sound": "grass"}
    sounds["mcfs:tuerkranz"] = {"sound": "grass"}
    lang += ["tile.mcfs:adventskranz.name=Adventskranz", "tile.mcfs:tuerkranz.name=Türkranz"]

    write_json(RP / "models" / "blocks" / "mcfs_lichterkette.geo.json", light_model())
    write_json(RP / "models" / "blocks" / "mcfs_adventskranz.geo.json", advent_model())
    write_json(RP / "models" / "blocks" / "mcfs_tuerkranz.geo.json", door_model())
    write_json(RP / "textures" / "terrain_texture.json", {"resource_pack_name": "mcfs_xmas", "texture_name": "atlas.terrain",
                                                          "padding": 8, "num_mip_levels": 4, "texture_data": terrain})
    write_json(RP / "textures" / "item_texture.json", {"resource_pack_name": "mcfs_xmas", "texture_name": "atlas.items",
                                                       "texture_data": items_tex})
    write_json(RP / "textures" / "flipbook_textures.json", flipbooks)
    write_json(RP / "blocks.json", {"format_version": "1.21.40", **sounds})
    text = ("\n".join(lang) + "\n").encode("utf-8")
    for code in ("de_DE", "en_US"):
        (RP / "texts").mkdir(parents=True, exist_ok=True)
        (RP / "texts" / f"{code}.lang").write_bytes(text)
    write_json(RP / "texts" / "languages.json", ["de_DE", "en_US"])
    n = len(list((BP / "recipes").glob("*.json")))
    print(f"{len(list((BP / 'blocks').glob('*.json')))} blocks, {len(list((BP / 'items').glob('*.json')))} items, {n} recipes")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
