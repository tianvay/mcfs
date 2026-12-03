"""Blocks of the clockwork city (packs mcportal_uhrwerk / mcportal_uhrwerk_rp): 16x16 textures, definitions, atlas, names.

    python mcportal/tools/make_uhrwerk.py [contact-sheet.png]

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
    write_json(RP / "blocks.json", sounds)
    write_json(RP / "textures/terrain_texture.json", {"resource_pack_name": "mcfs_uhrwerk", "texture_name": "atlas.terrain", "padding": 8, "num_mip_levels": 4, "texture_data": atlas})
    write_json(RP / "texts/languages.json", ["de_DE", "en_US"])
    for lang, lines in names.items():
        with open(RP / f"texts/{lang}.lang", "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(lines) + "\n")
    if len(sys.argv) > 1:
        sheet.save(sys.argv[1])
    print(f"{len(BLOCKS)} blocks written")


if __name__ == "__main__":
    main()
