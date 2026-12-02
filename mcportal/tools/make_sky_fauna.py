"""Generate models and textures of the sky world's creatures (cloud sheep, sky stag, glow moth).

Run on the development PC after changing a creature's shape or colours:

    python -I tools/make_sky_fauna.py [preview-dir]

Writes into minecraft-pack/mcportal_skybound_rp
  models/entity/mcfs_<name>.geo.json      the model: boxes on bones, texture places computed here
  textures/entity/mcfs_<name>.png         its texture, painted box by box
With a preview directory, each texture is also written there eight times enlarged (to look at it).

Behavior (entities/), client entities (entity/), animations and render controller are written by hand - they
name the bones defined here: body, head, leg0-leg3, neck, wing_l, wing_r.

A raise of the graphics pack's version is needed after every run, or clients keep the old files.
"""
from __future__ import annotations

import json
import random
import sys
from pathlib import Path

from PIL import Image

RP = Path(__file__).resolve().parent.parent / "minecraft-pack" / "mcportal_skybound_rp"

# In the material entity_emissive_alpha the alpha of a pixel says how much it is lit by the world:
# 255 = normal, low = glows by itself, 0 = not drawn at all.
GLOW = 40


def clamp(v):
    return max(0, min(255, int(v)))


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def cell(i, j, seed, size=2):
    """the same random number for all pixels of a little square: soft blotches instead of pixel noise"""
    return random.Random((i // size) * 7349 + (j // size) * 911 + seed * 131071).random()


LIGHT = {"up": 1.05, "down": 0.74, "north": 0.96, "south": 0.9, "east": 0.88, "west": 0.88}


def coat(base, dark, seed, blotch=None, blotch_on=("up",), socks=None, grain=5):
    """fur or wool: base colour, darker towards the ground, soft blotches; socks = (colour, rows from the bottom)"""
    def paint(face, i, j, w, h, rnd):
        c = mix(base, dark, 0.35 * (j / max(1, h - 1)) if face not in ("up", "down") else 0)
        if blotch and (face in blotch_on or (face in ("east", "west", "north", "south") and "sides" in blotch_on and j < h * 0.45)):
            if cell(i, j, seed) > 0.62:
                c = mix(c, blotch, 0.75)
        if socks and face not in ("up", "down"):
            colour, rows = socks
            from_bottom = h - 1 - j
            if from_bottom < rows:
                c = mix(colour, c, max(0.0, (from_bottom - 1) / rows))
            if from_bottom == 0:
                c = mix(colour, (20, 24, 36), 0.6)  # hoof
        f = LIGHT[face]
        n = rnd.randint(-grain, grain)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)
    return paint


def cloud_wool(seed):
    """white with pale blue hollows, like the cloud blocks of the sky world"""
    white, hollow, deep = (247, 250, 255), (206, 220, 242), (176, 194, 226)
    def paint(face, i, j, w, h, rnd):
        r = cell(i, j, seed, 2)
        c = white if r > 0.45 else hollow if r > 0.12 else deep
        if face not in ("up", "down") and j >= h - 2:
            c = mix(c, deep, 0.5)  # shadow under the belly
        f = min(1.0, LIGHT[face] + 0.06)
        n = rnd.randint(-3, 3)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)
    return paint


def with_marks(inner, marks):
    """marks: {(face, i, j): colour} painted over another painter; negative i or j count from the far edge"""
    def paint(face, i, j, w, h, rnd):
        for (f, mi, mj), colour in marks.items():
            if f == face and (mi % w) == i and (mj % h) == j:
                return (*colour[:3], colour[3] if len(colour) > 3 else 255)
        return inner(face, i, j, w, h, rnd)
    return paint


def crystal(seed, a=(96, 226, 214), b=(206, 255, 248)):
    """the antlers: bright crystal that glows in the dark"""
    def paint(face, i, j, w, h, rnd):
        c = mix(a, b, cell(i, j, seed, 1))
        return (clamp(c[0]), clamp(c[1]), clamp(c[2]), GLOW)
    return paint


def moth_wing(seed):
    """A wing as seen from above. The pattern is the same from every side (round, in rings), so it does not matter
    which way round the game lays the picture onto the wing."""
    violet, teal, rim, eye = (92, 62, 168), (64, 204, 204), (226, 255, 238), (255, 240, 170)
    def paint(face, i, j, w, h, rnd):
        x = (i + 0.5) / w * 2 - 1
        y = (j + 0.5) / h * 2 - 1
        d = (abs(x) ** 2.4 + abs(y) ** 2.4) ** (1 / 2.4)   # a rounded square: 0 in the middle, 1 at the rim
        if d > 1.0:
            return (0, 0, 0, 0)
        if d > 0.82:
            return (*[clamp(v) for v in rim], GLOW)
        if d < 0.24:
            return (*[clamp(v) for v in eye], GLOW)
        if d < 0.36:
            return (30, 22, 70, 255)
        c = mix(violet, teal, (d - 0.36) / 0.46)
        if cell(i, j, seed, 1) > 0.8:
            return (*[clamp(v) for v in mix(c, rim, 0.6)], GLOW + 60)   # dust that glitters
        n = rnd.randint(-6, 6)
        return (clamp(c[0] + n), clamp(c[1] + n), clamp(c[2] + n), 255)
    return paint


def plain(colour, alpha=255):
    def paint(face, i, j, w, h, rnd):
        f = LIGHT[face]
        return (clamp(colour[0] * f), clamp(colour[1] * f), clamp(colour[2] * f), alpha)
    return paint


class Model:
    def __init__(self, name, tex, width, height):
        self.name, self.tex, self.width, self.height = name, tex, width, height
        self.bones = {}   # name -> {parent, pivot, cubes}
        self.order = []

    def bone(self, name, pivot, parent=None):
        self.bones[name] = {"parent": parent, "pivot": pivot, "cubes": []}
        self.order.append(name)

    def cube(self, bone, origin, size, paint):
        self.bones[bone]["cubes"].append({"origin": origin, "size": size, "paint": paint})

    def mirrored(self, bone, origin, size, paint):
        """the same box on both sides of the body"""
        self.cube(bone, origin, size, paint)
        self.cube(bone, [-origin[0] - size[0], origin[1], origin[2]], size, paint)

    def build(self):
        tw, th = self.tex
        img = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
        cubes = [c for b in self.order for c in self.bones[b]["cubes"]]
        # shelves: tallest boxes first
        x = y = shelf = 0
        for c in sorted(cubes, key=lambda c: -(c["size"][2] + c["size"][1])):
            w, h, d = c["size"]
            rw, rh = 2 * (w + d), d + h
            if x + rw > tw:
                x, y, shelf = 0, y + shelf, 0
            assert y + rh <= th, f"{self.name}: texture {tw}x{th} is too small"
            c["uv"] = [x, y]
            shelf = max(shelf, rh)
            x += rw
        rnd = random.Random(self.name)
        for c in cubes:
            (w, h, d), (u, v) = c["size"], c["uv"]
            faces = {"east": (u, v + d, d, h), "north": (u + d, v + d, w, h), "west": (u + d + w, v + d, d, h),
                     "south": (u + 2 * d + w, v + d, w, h), "up": (u + d, v, w, d), "down": (u + d + w, v, w, d)}
            for face, (fx, fy, fw, fh) in faces.items():
                for j in range(fh):
                    for i in range(fw):
                        img.putpixel((fx + i, fy + j), c["paint"](face, i, j, fw, fh, rnd))
        bones = []
        for name in self.order:
            b = self.bones[name]
            out = {"name": name, "pivot": b["pivot"]}
            if b["parent"]:
                out["parent"] = b["parent"]
            if b["cubes"]:
                out["cubes"] = [{"origin": c["origin"], "size": c["size"], "uv": c["uv"]} for c in b["cubes"]]
            bones.append(out)
        geo = {"format_version": "1.12.0", "minecraft:geometry": [{
            "description": {"identifier": f"geometry.mcfs.{self.name}", "texture_width": tw, "texture_height": th,
                            "visible_bounds_width": self.width, "visible_bounds_height": self.height,
                            "visible_bounds_offset": [0, self.height / 2, 0]},
            "bones": bones}]}
        return geo, img


def wolkenschaf():
    """Cloud sheep: a little cloud on four short legs. Faces north (-z), like every model of the game."""
    m = Model("wolkenschaf", (64, 64), 2, 2)
    wool, skin = cloud_wool(3), coat((98, 112, 142), (70, 82, 110), 5)
    dark, pink, white = (22, 26, 40), (236, 168, 188), (255, 255, 255)
    face = with_marks(skin, {("north", 1, 2): dark, ("north", 4, 2): dark, ("north", 1, 1): white, ("north", 4, 1): white,
                             ("north", 2, 4): pink, ("north", 3, 4): pink})
    m.bone("body", [0, 9, 0])
    m.cube("body", [-5, 5, -7], [10, 8, 14], wool)      # the cloud
    m.cube("body", [-4, 13, -5], [8, 2, 10], wool)      # a puff on the back
    m.cube("body", [-4, 6, -9], [8, 6, 2], wool)        # a puff on the chest
    m.cube("body", [-3, 7, 7], [6, 5, 2], wool)         # and one as a tail
    m.bone("head", [0, 11, -8], "body")
    m.cube("head", [-3, 8, -13], [6, 6, 5], face)
    m.cube("head", [-4, 12, -12], [8, 3, 5], wool)      # wool cap
    m.mirrored("head", [4, 10, -11], [1, 2, 2], skin)   # ears
    legs = coat((98, 112, 142), (70, 82, 110), 7, socks=((60, 70, 96), 1))
    for i, (x, z) in enumerate([(-4, -6), (2, -6), (-4, 4), (2, 4)]):
        m.bone(f"leg{i}", [x + 1, 5, z + 1], "body")
        m.cube(f"leg{i}", [x, 0, z], [2, 5, 2], legs)
    return m


def himmelshirsch():
    """Sky stag: cream coat with sky-blue dapples on the back, blue socks, antlers of glowing crystal."""
    m = Model("himmelshirsch", (128, 64), 3, 4)
    cream, shade, blue, sock = (240, 233, 218), (204, 194, 178), (164, 204, 244), (92, 116, 168)
    dark, pink = (24, 26, 40), (226, 160, 170)
    fur = coat(cream, shade, 11, blotch=blue, blotch_on=("up", "sides"))
    plain_fur = coat(cream, shade, 13)
    legs = coat(cream, shade, 17, socks=(sock, 5))
    horn = crystal(19)
    # eyes on the sides of the head, near the front; the side picture left of the front one ends at the front edge,
    # the one right of it starts there
    skull = with_marks(plain_fur, {("east", -2, 1): dark, ("west", 1, 1): dark, ("north", 0, 1): dark, ("north", -1, 1): dark})
    snout = with_marks(plain_fur, {("north", 1, 0): dark, ("north", 2, 0): dark, ("north", 1, 2): pink, ("north", 2, 2): pink})
    m.bone("body", [0, 16, 0])
    m.cube("body", [-4, 12, -9], [8, 8, 18], fur)
    m.cube("body", [-1, 15, 9], [2, 4, 2], coat((250, 250, 255), (220, 226, 240), 23))   # white tail
    m.bone("neck", [0, 19, -8], "body")
    m.cube("neck", [-2, 17, -12], [4, 9, 4], plain_fur)
    m.bone("head", [0, 25, -10], "neck")
    m.cube("head", [-3, 23, -15], [6, 5, 6], skull)
    m.cube("head", [-2, 23, -19], [4, 3, 4], snout)
    m.mirrored("head", [3, 26, -11], [2, 2, 1], plain_fur)    # ears
    m.mirrored("head", [2, 28, -12], [1, 5, 1], horn)         # antlers: stem,
    m.mirrored("head", [3, 31, -12], [2, 1, 1], horn)         # a branch to the side,
    m.mirrored("head", [4, 32, -12], [1, 3, 1], horn)         # its tip,
    m.mirrored("head", [2, 30, -14], [1, 1, 2], horn)         # and one to the front
    for i, (x, z) in enumerate([(-4, -8), (1, -8), (-4, 6), (1, 6)]):
        m.bone(f"leg{i}", [x + 1.5, 12, z + 1.5], "body")
        m.cube(f"leg{i}", [x, 0, z], [3, 12, 3], legs)
    return m


def glimmfalter():
    """Glow moth: a furry body and two large wings whose rims and eyes glow at night."""
    m = Model("glimmfalter", (64, 32), 2, 2)
    body = coat((236, 226, 246), (176, 160, 206), 29, blotch=(120, 96, 176), blotch_on=("up", "sides"), grain=3)
    dark = (24, 20, 48)
    head = with_marks(body, {("north", 0, 1): dark, ("north", -1, 1): dark})
    wing = moth_wing(31)
    m.bone("body", [0, 5, 0])
    m.cube("body", [-1, 4, -3], [2, 2, 7], body)
    m.cube("body", [-2, 4, -5], [4, 3, 2], head)
    m.mirrored("body", [1, 7, -8], [1, 0, 3], plain((236, 226, 246)))   # feelers
    m.bone("wing_l", [1, 6, 0], "body")
    m.cube("wing_l", [1, 6, -6], [10, 0, 11], wing)
    m.bone("wing_r", [-1, 6, 0], "body")
    m.cube("wing_r", [-11, 6, -6], [10, 0, 11], wing)
    return m


def main(preview: Path | None) -> None:
    for make in (wolkenschaf, himmelshirsch, glimmfalter):
        m = make()
        geo, img = m.build()
        path = RP / "models" / "entity" / f"mcfs_{m.name}.geo.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes((json.dumps(geo, indent=1) + "\n").encode("utf-8"))
        tex = RP / "textures" / "entity" / f"mcfs_{m.name}.png"
        tex.parent.mkdir(parents=True, exist_ok=True)
        img.save(tex)
        if preview:
            preview.mkdir(parents=True, exist_ok=True)
            img.resize((img.width * 8, img.height * 8), Image.NEAREST).save(preview / f"{m.name}.png")
        print(f"{m.name}: {sum(len(b['cubes']) for b in m.bones.values())} boxes, texture {img.width}x{img.height}")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
