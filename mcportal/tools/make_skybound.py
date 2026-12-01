"""Blocks of the sky dimension (pack mcportal_skybound): 16x16 textures, block definitions, texture atlas, names.

    python mcportal/tools/make_skybound.py

Everything is drawn by this script - no outside art. Run it again after changing a block; it overwrites
blocks/*.json in the behavior pack and textures/, blocks.json, texts/ in the graphics pack.
"""
import json
import random
from pathlib import Path

from PIL import Image

PACKS = Path(__file__).resolve().parent.parent / "minecraft-pack"
BP, RP = PACKS / "mcportal_skybound", PACKS / "mcportal_skybound_rp"


def clamp(v):
    return max(0, min(255, int(round(v))))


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
            img.putpixel((x, y), (clamp(c[0]), clamp(c[1]), clamp(c[2]), 255))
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
            img.putpixel((x, y), (clamp(c[0]), clamp(c[1]), clamp(c[2]), 255))
    return img


def cloud(seed):
    """Soft white with a hint of rose and violet, in big blotches so it does not look like noise."""
    rnd = random.Random(seed)
    img = Image.new("RGBA", (16, 16))
    for x in range(16):
        for y in range(16):
            blot = ((x // 5) * 3 + (y // 4) * 5) % 4
            d = [0, -5, -9, -3][blot] + rnd.uniform(-2, 2)
            img.putpixel((x, y), (clamp(244 + d), clamp(238 + d * 1.2), clamp(247 + d * 0.6), 255))
    return img


#  id                  German name          English name        texture, sound, hardness, extra components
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
]


def write_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(obj, f, indent=2, ensure_ascii=False)
        f.write("\n")


def main():
    atlas, sounds, de, en = {}, {"format_version": "1.21.40"}, [], []
    for name, de_name, en_name, draw, sound, hardness, extra in BLOCKS:
        tex = f"mcfs_{name}"
        (RP / "textures/blocks").mkdir(parents=True, exist_ok=True)
        draw().save(RP / f"textures/blocks/{tex}.png")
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
    write_json(RP / "textures/terrain_texture.json", {"resource_pack_name": "mcfs_skybound", "texture_name": "atlas.terrain",
                                                      "padding": 8, "num_mip_levels": 4, "texture_data": atlas})
    write_json(RP / "blocks.json", sounds)
    write_json(RP / "texts/languages.json", ["de_DE", "en_US"])
    for lang, lines in (("de_DE", de), ("en_US", en)):
        with open(RP / f"texts/{lang}.lang", "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(lines) + "\n")
    # contact sheet to look at the textures (8x, not part of the pack)
    sheet = Image.new("RGBA", (len(BLOCKS) * 136 + 8, 144), (30, 30, 46, 255))
    for i, b in enumerate(BLOCKS):
        sheet.paste(Image.open(RP / f"textures/blocks/mcfs_{b[0]}.png").resize((128, 128), Image.NEAREST), (8 + i * 136, 8))
    return sheet


if __name__ == "__main__":
    import sys
    sheet = main()
    if len(sys.argv) > 1:
        sheet.save(sys.argv[1])
    print(f"{len(BLOCKS)} Blöcke geschrieben")
