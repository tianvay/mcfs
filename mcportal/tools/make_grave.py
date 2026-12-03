"""Generate model and textures of the gravestone (pack mcportal_graves_rp).

Run on the development PC after changing its shape or colours:

    python -I tools/make_grave.py [preview-dir]

Writes into minecraft-pack/mcportal_graves_rp
  models/entity/mcfs_grave.geo.json        boxes on two bones: "stone" and "loot" (the bundle; hidden when empty)
  textures/entity/mcfs_grave.png           things are waiting: clean stone, golden cross
  textures/entity/mcfs_grave_empty.png     emptied: mossy, cracked, the gold is gone
With a preview directory, both textures are also written there eight times enlarged (to look at them).

A raise of the graphics pack's version is needed after every run, or clients keep the old files.
"""
from __future__ import annotations

import json
import random
import sys
from pathlib import Path

from PIL import Image

RP = Path(__file__).resolve().parent.parent / "minecraft-pack" / "mcportal_graves_rp"
TEX = 64

# name, bone, origin (x, y, z), size (w, h, d), texture place (u, v); the front looks to -z
BOXES = [
    ("plinth", "stone", (-6, 0, -4), (12, 2, 7), (0, 0)),
    ("slab", "stone", (-5, 2, 0), (10, 10, 3), (0, 10)),
    ("shoulder", "stone", (-4, 12, 0), (8, 2, 3), (0, 24)),
    ("crown", "stone", (-2, 14, 0), (4, 1, 3), (0, 30)),
    ("bundle", "loot", (1, 2, -3), (4, 4, 3), (28, 10)),
    ("knot", "loot", (2, 6, -2), (2, 1, 1), (28, 18)),
]

STONE = (128, 130, 131)
STONE_DARK = (84, 86, 90)
MOSS = (88, 122, 62)
GOLD = (236, 190, 72)
CLOTH = (150, 104, 62)
CLOTH_DARK = (104, 68, 40)
ROPE = (212, 196, 150)
LIGHT = {"up": 1.08, "down": 0.6, "north": 1.0, "south": 0.82, "east": 0.86, "west": 0.86}

# the cross on the front of the slab (10 x 10): columns 4-5, bar in row 3
CROSS = {(i, j) for i in (4, 5) for j in range(1, 8)} | {(i, 3) for i in range(2, 8)}
CRACK = [(7, 0), (7, 1), (6, 2), (6, 3), (7, 4), (8, 5)]


def clamp(v):
    return max(0, min(255, int(v)))


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def blotch(i, j, seed, size=2):
    return random.Random((i // size) * 7349 + (j // size) * 911 + seed * 131071).random()


def faces(size, uv):
    """box layout of Bedrock: face -> (x, y, w, h) on the texture"""
    w, h, d = size
    u, v = uv
    return {
        "up": (u + d, v, w, d), "down": (u + d + w, v, w, d),
        "east": (u, v + d, d, h), "north": (u + d, v + d, w, h),
        "west": (u + d + w, v + d, d, h), "south": (u + d + w + d, v + d, w, h),
    }


def stone_pixel(name, face, i, j, w, h, empty, rnd):
    c = mix(STONE, STONE_DARK, 0.5 * blotch(i, j, sum(map(ord, name)) % 97 + len(face)))
    if face not in ("up", "down") and (i in (0, w - 1) or j == h - 1):
        c = mix(c, STONE_DARK, 0.45)       # worn edges
    if name == "slab" and face == "north":
        if (i, j) in CROSS:
            c = mix(STONE_DARK, (40, 40, 44), 0.6) if empty else GOLD
        elif (i - 1, j - 1) in CROSS and not empty:
            c = mix(c, STONE_DARK, 0.6)    # the gold lies in a groove
        if empty and (i, j) in CRACK:
            c = (46, 46, 50)
    if empty:
        # moss creeps up from the ground and sits on everything that looks up
        height = {"plinth": 0.9, "slab": 0.55, "shoulder": 0.25, "crown": 0.2}[name]
        wet = 1.0 if face == "up" else (j / max(1, h - 1)) * height + (0.35 if name == "plinth" else 0)
        if face != "down" and blotch(i, j, 5, 1) < wet * 0.8:
            c = mix(c, MOSS, 0.75)
    return c


def loot_pixel(name, face, i, j, w, h, empty, rnd):
    if name == "knot":
        return ROPE
    c = mix(CLOTH, CLOTH_DARK, 0.6 * blotch(i, j, 11))
    if face not in ("up", "down") and j == 0:
        c = ROPE                           # tied at the top
    return c


def paint(empty: bool) -> Image.Image:
    img = Image.new("RGBA", (TEX, TEX), (0, 0, 0, 0))
    rnd = random.Random(2026)
    for name, bone, _, size, uv in BOXES:
        pixel = stone_pixel if bone == "stone" else loot_pixel
        for face, (x, y, w, h) in faces(size, uv).items():
            assert x + w <= TEX and y + h <= TEX, f"{name}: texture too small"
            for j in range(h):
                for i in range(w):
                    grain = 1 + (rnd.random() - 0.5) * 0.08
                    c = pixel(name, face, i, j, w, h, empty, rnd)
                    img.putpixel((x + i, y + j), tuple(clamp(v * LIGHT[face] * grain) for v in c) + (255,))
    return img


def geometry() -> dict:
    bones = {"stone": {"name": "stone", "pivot": [0, 0, 0], "cubes": []},
             "loot": {"name": "loot", "parent": "stone", "pivot": [0, 2, 0], "cubes": []}}
    for _, bone, origin, size, uv in BOXES:
        bones[bone]["cubes"].append({"origin": list(origin), "size": list(size), "uv": list(uv)})
    return {"format_version": "1.12.0", "minecraft:geometry": [{
        "description": {"identifier": "geometry.mcfs.grave", "texture_width": TEX, "texture_height": TEX,
                        "visible_bounds_width": 2, "visible_bounds_height": 2, "visible_bounds_offset": [0, 0.5, 0]},
        "bones": list(bones.values()),
    }]}


def main(preview: Path | None) -> None:
    geo = RP / "models" / "entity" / "mcfs_grave.geo.json"
    geo.parent.mkdir(parents=True, exist_ok=True)
    geo.write_bytes((json.dumps(geometry(), indent=1) + "\n").encode("utf-8"))
    for empty, name in ((False, "mcfs_grave"), (True, "mcfs_grave_empty")):
        img = paint(empty)
        tex = RP / "textures" / "entity" / f"{name}.png"
        tex.parent.mkdir(parents=True, exist_ok=True)
        img.save(tex)
        if preview:
            preview.mkdir(parents=True, exist_ok=True)
            img.resize((TEX * 8, TEX * 8), Image.NEAREST).save(preview / f"{name}.png")
    print(f"grave: {len(BOXES)} boxes, texture {TEX}x{TEX}")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
