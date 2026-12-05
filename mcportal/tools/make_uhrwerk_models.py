"""Models and textures of the clockwork city's creatures, box by box (as tools/make_sky_fauna.py does for the sky).

Not run by itself - tools/make_uhrwerk_fauna.py calls it and writes the files:

    python -I tools/make_uhrwerk_fauna.py <bedrock-samples> [preview-dir]

With a preview directory every model is also drawn there as a picture (seen from the front left, enlarged), so a
shape can be judged before the game is started.

Every model faces north (-z) and is built in its true size (16 units = one block); the behavior files carry no
scale. Bones the animations of make_uhrwerk_fauna.py move: head, leg0-leg5, arm_l, arm_r, wing_l, wing_r, tail, key.
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))  # -I leaves the script's folder out
from make_sky_fauna import GLOW, LIGHT, Model, cell, clamp, coat, mix, plain, with_marks

BRASS, BRASS_D = (214, 168, 78), (150, 104, 40)
COPPER, COPPER_D = (200, 112, 70), (128, 62, 36)
PATINA = (92, 176, 152)
IRON, IRON_D = (120, 124, 134), (64, 66, 76)
SOOT = (34, 30, 32)
RUST, RUST_D = (150, 66, 30), (84, 34, 18)


def glow(colour, seed=None, to=None):
    """lit from inside: bright by day and by night"""
    def paint(face, i, j, w, h, rnd):
        c = colour if to is None else mix(colour, to, cell(i, j, seed or 1, 1))
        return (clamp(c[0]), clamp(c[1]), clamp(c[2]), GLOW)
    return paint


def metal(base, dark, seed, rivets=None, spots=None, spot_at=0.8):
    """sheet metal: lighter upper edge, darker lower edge, rivets in the corners, spots of patina or rust"""
    def paint(face, i, j, w, h, rnd):
        c = base
        if face not in ("up", "down"):
            if j == 0:
                c = mix(base, (255, 255, 255), 0.22)
            elif j == h - 1:
                c = mix(base, dark, 0.7)
            else:
                c = mix(base, dark, 0.25 * j / max(1, h - 1))
        if spots and cell(i, j, seed, 2) > spot_at:
            c = mix(c, spots, 0.7)
        if rivets and w >= 4 and h >= 4 and i in (0, w - 1) and j in (0, h - 1):
            c = rivets
        f = LIGHT[face]
        n = rnd.randint(-4, 4)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)
    return paint


def holes(inner, seed, share=0.25):
    """eaten through: some pixels are not there at all"""
    def paint(face, i, j, w, h, rnd):
        if cell(i, j, seed, 1) < share:
            return (0, 0, 0, 0)
        return inner(face, i, j, w, h, rnd)
    return paint


def stripes(a, b, along="z", width=2):
    """bands across the body (bee, ember cat)"""
    def paint(face, i, j, w, h, rnd):
        if face in ("up", "down"):
            k = j if along == "z" else i
        elif face in ("east", "west"):
            k = i if along == "z" else j
        else:
            k = j if along == "y" else 0
        on = (k // width) % 2 == 0
        c = a if on else b
        if len(c) > 3:
            return c
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    return paint


def cracks(base, dark, lava, seed, share=0.2):
    """slag: dark crust with glowing seams"""
    def paint(face, i, j, w, h, rnd):
        r = cell(i, j, seed, 1)
        if r < share:
            c = mix(lava, (255, 230, 120), cell(i, j, seed + 1, 1))
            return (clamp(c[0]), clamp(c[1]), clamp(c[2]), GLOW)
        c = mix(base, dark, cell(i, j, seed + 2, 2))
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    return paint


def eyes(inner, colour, at, face="north"):
    """two glowing eyes on a face; at: [(i, j)], negative counts from the far edge"""
    return with_marks(inner, {(face, i, j): (*colour, GLOW) for i, j in at})


def key(m, parent, x, y, z, back=True):
    """the wind-up key: a stem out of the back and a flat bow of two wings; turns around the stem (bone "key")"""
    m.bone("key", [x, y, z + 1], parent)
    brass = metal(BRASS, BRASS_D, 77)
    m.cube("key", [x - 0.5, y - 0.5, z], [1, 1, 3], brass)        # stem
    m.cube("key", [x - 3, y - 2, z + 3], [2, 4, 1], brass)        # wing
    m.cube("key", [x + 1, y - 2, z + 3], [2, 4, 1], brass)        # wing
    m.cube("key", [x - 1, y - 0.5, z + 3], [2, 1, 1], brass)      # what joins them


def biped(m, body, legs, arms, hip=12, leg=(4, 4), arm=(3, 10, 3), chest=(8, 10, 4)):
    """body, two legs, two arms; returns the height of the shoulders"""
    cw, ch, cd = chest
    lw, ld = leg
    m.bone("body", [0, hip, 0])
    m.cube("body", [-cw / 2, hip, -cd / 2], [cw, ch, cd], body)
    for i, x in enumerate((-cw / 2, cw / 2 - lw)):
        m.bone(f"leg{i}", [x + lw / 2, hip, 0], "body")
        m.cube(f"leg{i}", [x, 0, -ld / 2], [lw, hip, ld], legs)
    aw, ah, ad = arm
    top = hip + ch
    m.bone("arm_r", [-cw / 2 - aw / 2, top - 1, 0], "body")
    m.cube("arm_r", [-cw / 2 - aw, top - ah, -ad / 2], [aw, ah, ad], arms)
    m.bone("arm_l", [cw / 2 + aw / 2, top - 1, 0], "body")
    m.cube("arm_l", [cw / 2, top - ah, -ad / 2], [aw, ah, ad], arms)
    return top


def four_legs(m, legs, places, height, size=2):
    for i, (x, z) in enumerate(places):
        m.bone(f"leg{i}", [x + size / 2, height, z + size / 2], "body")
        m.cube(f"leg{i}", [x, 0, z], [size, height, size], legs)


# --- foes ---------------------------------------------------------------------------------------------------------------

def sturmgeist():
    """a scrap of thundercloud with glowing eyes and a tail of rain; lightning in its belly"""
    m = Model("uw_sturmgeist", (64, 32), 2, 2)
    cloud = coat((70, 84, 118), (36, 44, 72), 3, blotch=(120, 138, 176), blotch_on=("up", "sides"), grain=3)
    face = eyes(cloud, (190, 240, 255), [(1, 2), (2, 2), (-2, 2), (-3, 2)])
    bolt = glow((255, 240, 120), 5, (255, 255, 230))
    m.bone("body", [0, 8, 0])
    m.cube("body", [-4, 6, -3], [8, 6, 6], face)
    m.cube("body", [-3, 12, -2], [6, 2, 4], cloud)       # a puff on top
    m.cube("body", [-2, 3, -1], [4, 3, 3], cloud)        # it thins out below
    m.cube("body", [-1, 0, 0], [2, 3, 1], bolt)          # the lightning it trails
    m.bone("wing_l", [4, 9, 0], "body")
    m.cube("wing_l", [4, 7, -2], [3, 3, 4], cloud)
    m.bone("wing_r", [-4, 9, 0], "body")
    m.cube("wing_r", [-7, 7, -2], [3, 3, 4], cloud)
    return m


def goblin(name, skin, skin_d, cloth, cloth_d, eye, seed, extra):
    m = Model(name, (64, 64), 2, 2)
    hide = coat(skin, skin_d, seed, grain=4)
    shirt = metal(cloth, cloth_d, seed + 1, rivets=BRASS_D)
    top = biped(m, shirt, hide, hide, hip=5, leg=(3, 3), arm=(2, 7, 2), chest=(6, 6, 4))
    m.bone("head", [0, top, 0], "body")
    face = with_marks(eyes(hide, eye, [(1, 3), (2, 3), (-2, 3), (-3, 3)]),
                      {("north", 2, 6): SOOT, ("north", 3, 6): SOOT, ("north", 4, 6): SOOT, ("north", 5, 6): SOOT, ("north", 3, 5): skin_d, ("north", 4, 5): skin_d})
    m.cube("head", [-4, top, -4], [8, 8, 7], face)
    m.mirrored("head", [4, top + 4, -1], [3, 2, 1], hide)     # ears that stick out
    m.mirrored("head", [7, top + 5, -1], [2, 2, 1], hide)     # (beside the ear, not in it: no faces in one plane)
    extra(m, top)
    return m


def blitzkobold():
    """small, fast, blue-black with yellow eyes; a lightning rod on its head that glows"""
    def extra(m, top):
        m.cube("head", [-0.5, top + 8, -1], [1, 4, 1], metal(IRON, IRON_D, 9))
        m.cube("head", [-1, top + 12, -1.5], [2, 2, 2], glow((255, 236, 90), 9, (255, 255, 220)))
        m.cube("body", [-1, 6, -2.2], [2, 4, 0], glow((255, 236, 90)))   # a flash on the chest
    return goblin("uw_blitzkobold", (58, 78, 128), (30, 40, 78), (36, 40, 60), (18, 20, 32), (255, 236, 90), 11, extra)


def uhrwerk_kobold():
    """a goblin of brass: red eyes, a gear on the chest and the key in its back that keeps turning"""
    def extra(m, top):
        m.cube("body", [-2, 6, -2.2], [4, 4, 0], with_marks(metal(COPPER, COPPER_D, 15), {("north", 1, 1): SOOT, ("north", 2, 1): SOOT, ("north", 1, 2): SOOT, ("north", 2, 2): SOOT}))
        key(m, "body", 0, 9, 2)
    return goblin("uw_uhrwerk_kobold", BRASS, BRASS_D, (120, 44, 36), (64, 22, 20), (255, 70, 50), 13, extra)


def schlackenkriecher():
    """a lump of slag: dark crust, glowing seams, two short chimneys"""
    m = Model("uw_schlackenkriecher", (64, 32), 3, 3)
    crust = cracks((52, 44, 44), (24, 20, 22), (255, 120, 30), 17)
    face = eyes(crust, (255, 200, 80), [(1, 2), (2, 2), (-2, 2), (-3, 2), (1, 3), (-2, 3)])
    m.bone("body", [0, 0, 0])
    m.cube("body", [-4, 0, -4], [8, 7, 8], face)
    m.cube("body", [-3, 7, -3], [2, 2, 2], metal(IRON_D, SOOT, 19))
    m.cube("body", [1, 7, 0], [2, 3, 2], metal(IRON_D, SOOT, 21))
    m.cube("body", [1.5, 10, 0.5], [1, 1, 1], glow((255, 150, 40)))
    return m


def rostgeist():
    """what is left of a suit of armour: a rusty helmet with burning eyes, a breastplate eaten through, thin limbs"""
    m = Model("uw_rostgeist", (64, 64), 2, 3)
    plate = metal(RUST, RUST_D, 23, rivets=(60, 30, 20), spots=(196, 110, 50))
    eaten = holes(plate, 25, 0.22)
    bone = holes(metal((110, 60, 40), RUST_D, 27), 29, 0.12)
    top = biped(m, eaten, bone, bone, hip=12, leg=(2, 2), arm=(2, 11, 2), chest=(8, 11, 4))
    m.mirrored("body", [4, top - 2, -2.5], [3, 3, 5], plate)     # shoulder plates
    m.bone("head", [0, top, 0], "body")
    helm = with_marks(plate, {("north", i, j): (12, 8, 8) for i in range(1, 7) for j in (3, 4)})
    helm = eyes(helm, (255, 150, 40), [(2, 3), (-3, 3)])
    m.cube("head", [-4, top + 1, -4], [8, 8, 8], helm)
    m.cube("head", [-1, top + 9, -3], [2, 2, 6], plate)          # crest
    return m


def schlammschleicher():
    """a hunched heap of canal mud with long arms; an old pipe sticks out of its back"""
    m = Model("uw_schlammschleicher", (64, 64), 2, 3)
    mud = coat((104, 80, 52), (52, 40, 28), 31, blotch=(70, 96, 60), blotch_on=("up", "sides"), grain=6)
    top = biped(m, mud, mud, mud, hip=7, leg=(4, 4), arm=(3, 15, 3), chest=(10, 12, 6))
    m.cube("body", [-4, top, -2], [8, 2, 5], mud)                # the hump
    m.cube("body", [2, top - 2, 3], [2, 2, 4], metal(IRON, IRON_D, 33, spots=RUST))   # pipe
    m.bone("head", [0, top - 4, -3], "body")
    face = eyes(mud, (200, 255, 190), [(1, 2), (-2, 2)])
    face = with_marks(face, {("north", i, 4): (30, 22, 16) for i in range(1, 5)})
    m.cube("head", [-3, top - 7, -8], [6, 6, 5], face)
    return m


def dornenkriecher():
    """a dried-up shrub that walks: a low body full of thorns on six thin legs"""
    m = Model("uw_dornenkriecher", (64, 64), 3, 2)
    bark = coat((98, 112, 84), (54, 62, 48), 37, blotch=(128, 96, 70), blotch_on=("up", "sides"), grain=6)
    thorn = plain((214, 204, 170))
    face = eyes(bark, (255, 70, 50), [(1, 1), (2, 1), (-2, 1), (-3, 1), (2, 3), (-3, 3)])
    m.bone("body", [0, 6, 0])
    m.cube("body", [-5, 4, -2], [10, 6, 12], bark)
    m.bone("head", [0, 7, -2], "body")
    m.cube("head", [-4, 4, -8], [8, 6, 6], face)
    m.mirrored("head", [1, 3, -10], [1, 2, 2], thorn)            # fangs
    for x, z, h in [(-4, 0, 4), (2, 2, 5), (-1, 5, 3), (3, 7, 4), (-3, 8, 5), (0, 0, 3)]:
        m.cube("body", [x, 10, z], [1, h, 1], thorn)
    for i, (x, z) in enumerate([(5, -6), (5, 1), (5, 7), (-13, -6), (-13, 1), (-13, 7)]):
        m.bone(f"leg{i}", [5 if x > 0 else -5, 6, z + 1], "body")
        m.cube(f"leg{i}", [x, 5, z], [8, 2, 2], bark)                       # reaches out ...
        m.cube(f"leg{i}", [x + 6 if x > 0 else x, 0, z], [2, 5, 2], bark)   # ... and down
    return m


def nebelschwinge():
    """a ray of fog: flat, pale, wide wings, a long thin tail, two cold eyes"""
    m = Model("uw_nebelschwinge", (64, 64), 3, 2)
    fog = coat((206, 212, 226), (150, 158, 180), 41, blotch=(240, 244, 255), blotch_on=("up",), grain=3)
    thin = holes(fog, 43, 0.3)
    m.bone("body", [0, 2, 0])
    m.cube("body", [-3, 1, -5], [6, 3, 10], eyes(fog, (120, 230, 255), [(1, 1), (-2, 1)]))
    m.bone("tail", [0, 2, 5], "body")
    m.cube("tail", [-1, 2, 5], [2, 1, 7], thin)
    m.bone("wing_l", [3, 3, 0], "body")
    m.cube("wing_l", [3, 2, -4], [7, 1, 8], fog)
    m.cube("wing_l", [10, 2, -2], [5, 1, 6], thin)
    m.bone("wing_r", [-3, 3, 0], "body")
    m.cube("wing_r", [-10, 2, -4], [7, 1, 8], fog)
    m.cube("wing_r", [-15, 2, -2], [5, 1, 6], thin)
    return m


def beetle(name, shell, shell_d, light, seed):
    """a beetle of sheet metal with a lamp for a belly"""
    m = Model(name, (32, 32), 1, 1)
    wing = metal(shell, shell_d, seed, spots=light, spot_at=0.9)
    lamp = glow(light, seed, (255, 255, 255))
    m.bone("body", [0, 2, 0])
    m.cube("body", [-2, 1, -2], [4, 3, 5], wing)
    m.cube("body", [-1, 1, 3], [2, 2, 1], lamp)                  # the lamp
    m.cube("body", [-1.5, 1, -4], [3, 2, 2], eyes(metal(shell_d, SOOT, seed + 1), light, [(0, 0), (-1, 0)]))
    m.mirrored("body", [1, 3, -6], [0, 1, 2], plain(shell_d))    # feelers
    for i, (x, z) in enumerate([(2, -2), (2, 0), (2, 2), (-3, -2), (-3, 0), (-3, 2)]):
        m.bone(f"leg{i}", [2 if x > 0 else -2, 1, z + 0.5], "body")
        m.cube(f"leg{i}", [x, 0, z], [1, 1, 1], plain(SOOT))
    return m


def funkenkaefer_wild():
    return beetle("uw_funkenkaefer_wild", (70, 40, 110), (34, 18, 60), (220, 150, 255), 47)


def funkenkaefer_zahm():
    return beetle("uw_funkenkaefer_zahm", BRASS, BRASS_D, (140, 220, 255), 49)


# --- peaceful inhabitants ---------------------------------------------------------------------------------------------------

def aufziehmaus():
    """a mouse of brass with round ears, a wire tail and a key in its back"""
    m = Model("uw_aufziehmaus", (32, 32), 1, 1)
    brass = metal(BRASS, BRASS_D, 53)
    m.bone("body", [0, 2, 0])
    m.cube("body", [-2, 1, -2], [4, 3, 5], brass)
    m.bone("head", [0, 2, -2], "body")
    m.cube("head", [-1.5, 1, -5], [3, 3, 3], with_marks(brass, {("north", 0, 1): SOOT, ("north", 2, 1): SOOT, ("north", 1, 2): (236, 150, 160)}))
    m.mirrored("head", [1, 4, -3], [2, 2, 1], metal(COPPER, COPPER_D, 55))
    m.bone("tail", [0, 2, 3], "body")
    m.cube("tail", [-0.5, 1, 3], [1, 1, 5], plain(COPPER_D))
    four_legs(m, plain(BRASS_D), [(-2, -2), (1, -2), (-2, 2), (1, 2)], 1, 1)
    key(m, "body", 0, 4.5, -1)
    m.bones["key"]["pivot"] = [0, 4, 0]
    m.bones["key"]["cubes"] = []
    m.cube("key", [-0.5, 4, -0.5], [1, 2, 1], brass)             # the key stands upright on the mouse
    m.cube("key", [-2, 6, -0.5], [4, 2, 1], brass)
    return m


def laternenwaerter():
    """the man who looks after the lamps: a villager in a top hat and a long dark coat with brass buttons, a lantern on a pole"""
    m = Model("uw_laternenwaerter", (64, 64), 2, 3)
    coat_ = metal((44, 46, 66), (22, 22, 36), 57)
    front = with_marks(coat_, {("north", 3, j): BRASS for j in (1, 4, 7, 10)})
    skin = coat((189, 139, 114), (160, 112, 90), 59, grain=3)   # the skin of a villager
    top = biped(m, front, plain((30, 30, 40)), coat_, hip=12, leg=(4, 4), arm=(3, 12, 3), chest=(8, 12, 4))
    m.cube("body", [-4.5, 8, -2.5], [9, 5, 5], coat_)            # the skirt of the coat
    m.bone("head", [0, top, 0], "body")
    # the head of a villager: tall (8 x 10 x 8), one brow right across, green eyes, and the big nose that hangs
    # down over the mouth
    brow, white, green, lip = (62, 42, 32), (240, 240, 240), (42, 128, 62), (132, 84, 68)
    marks = {("north", i, 3): brow for i in range(1, 7)}
    marks.update({("north", 1, 4): white, ("north", 2, 4): green, ("north", 5, 4): green, ("north", 6, 4): white})
    marks.update({("north", i, 8): lip for i in range(2, 6)})
    m.cube("head", [-4, top, -4], [8, 10, 8], with_marks(skin, marks))
    m.cube("head", [-1, top - 1, -6], [2, 4, 2], coat((176, 124, 100), (150, 100, 80), 60, grain=2))   # the nose
    hat = metal((26, 26, 34), (10, 10, 16), 61)
    m.cube("head", [-5, top + 10, -5], [10, 1, 10], hat)         # brim
    m.cube("head", [-3, top + 11, -3], [6, 6, 6], with_marks(hat, {(f, i, 5): BRASS for f in ("north", "south", "east", "west") for i in range(6)}))
    m.cube("arm_l", [5.5, top - 12, -6], [1, 20, 1], metal((96, 70, 44), (60, 40, 24), 63))   # the pole
    m.cube("arm_l", [4.5, top + 8, -7], [3, 4, 3], glow((255, 214, 120), 65, (255, 246, 200)))  # the lantern
    m.cube("arm_l", [4.5, top + 12, -7], [3, 1, 3], metal(IRON_D, SOOT, 67))
    return m


def bird(name, body, body_d, wing, beak, leg, seed, tail=4, crest=None, tip=None):
    m = Model(name, (32, 32), 1, 1)
    plumage = coat(body, body_d, seed, grain=3)
    m.bone("body", [0, 4, 0])
    m.cube("body", [-2, 3, -3], [4, 4, 6], plumage)
    m.bone("head", [0, 7, -2], "body")
    m.cube("head", [-1.5, 7, -4], [3, 3, 3], with_marks(plumage, {("east", -1, 1): SOOT, ("west", 0, 1): SOOT}))
    m.cube("head", [-0.5, 7, -6], [1, 1, 2], plain(beak))
    if crest:
        m.cube("head", [-0.5, 10, -4], [1, 2, 3], plain(crest))
    m.bone("tail", [0, 5, 3], "body")
    m.cube("tail", [-1.5, 5, 3], [3, 1, tail], coat(wing, body_d, seed + 1, grain=3) if tip is None else stripes(wing, tip, "z", max(1, tail - 2)))
    feather = coat(wing, body_d, seed + 2, grain=3)
    m.bone("wing_l", [2, 7, -1], "body")
    m.cube("wing_l", [2, 4, -2], [1, 3, 5], feather)
    m.bone("wing_r", [-2, 7, -1], "body")
    m.cube("wing_r", [-3, 4, -2], [1, 3, 5], feather)
    for i, x in enumerate((-1.5, 0.5)):
        m.bone(f"leg{i}", [x + 0.5, 3, 0], "body")
        m.cube(f"leg{i}", [x, 0, -0.5], [1, 3, 1], plain(leg))
    return m


def sturmkraehe():
    """a crow as dark as the storm, with a blue sheen and a grey beak"""
    return bird("uw_sturmkraehe", (30, 32, 52), (12, 12, 26), (44, 56, 104), (150, 150, 160), (70, 70, 80), 69, tail=5)


def hafenmoewe():
    """a gull: white, grey wings, yellow beak, orange feet"""
    return bird("uw_hafenmoewe", (246, 246, 244), (206, 210, 216), (150, 160, 176), (244, 190, 50), (240, 130, 40), 71, tail=3, tip=(40, 40, 48))


def wetterhahn():
    """the cock from the roof: brass all over, a red comb, and for a tail the arrow of a weather vane"""
    m = Model("uw_wetterhahn", (64, 32), 1, 2)
    brass = metal(BRASS, BRASS_D, 73, spots=PATINA, spot_at=0.9)
    red = plain((204, 44, 36))
    m.bone("body", [0, 6, 0])
    m.cube("body", [-3, 4, -4], [6, 5, 8], brass)
    m.bone("head", [0, 9, -3], "body")
    m.cube("head", [-2, 9, -6], [4, 5, 3], with_marks(brass, {("east", -1, 1): SOOT, ("west", 0, 1): SOOT}))
    m.cube("head", [-1, 10, -8], [2, 1, 2], plain((240, 200, 60)))
    m.cube("head", [-0.5, 14, -6], [1, 2, 4], red)               # comb
    m.cube("head", [-0.5, 7, -7], [1, 2, 1], red)                # wattle
    m.bone("tail", [0, 8, 4], "body")
    iron = metal(IRON, IRON_D, 75)
    m.cube("tail", [-0.5, 8, 4], [1, 1, 4], iron)                # the shaft of the arrow, up to the feathers
    m.cube("tail", [-0.5, 6, 8], [1, 5, 1], iron)                # its feathers
    m.cube("tail", [-0.5, 7, 9], [1, 3, 1], iron)
    m.bone("wing_l", [3, 9, -1], "body")
    m.cube("wing_l", [3, 5, -3], [1, 4, 6], brass)
    m.bone("wing_r", [-3, 9, -1], "body")
    m.cube("wing_r", [-4, 5, -3], [1, 4, 6], brass)
    for i, x in enumerate((-2, 1)):
        m.bone(f"leg{i}", [x + 0.5, 4, 0], "body")
        m.cube(f"leg{i}", [x, 0, -0.5], [1, 4, 1], plain((240, 200, 60)))
        m.cube(f"leg{i}", [x - 0.5, 0.25, -2.5], [2, 0, 3], plain((240, 200, 60)))   # foot a little above the ground
    return m


def cat(name, fur, eye, seed, tail_tip):
    m = Model(name, (64, 32), 1, 1)
    m.bone("body", [0, 6, 0])
    m.cube("body", [-2, 4, -5], [4, 5, 11], fur)
    m.bone("head", [0, 8, -5], "body")
    face = eyes(fur, eye, [(0, 2), (-1, 2)])
    face = with_marks(face, {("north", 2, 3): (236, 150, 160)})
    m.cube("head", [-2.5, 6, -9], [5, 4, 4], face)
    m.mirrored("head", [1.5, 10, -7], [1, 1, 2], fur)            # ears
    m.bone("tail", [0, 8, 6], "body")
    m.cube("tail", [-0.5, 8, 6], [1, 1, 6], fur)
    m.cube("tail", [-0.5, 8, 12], [1, 3, 1], fur)
    m.cube("tail", [-1, 11, 11.5], [2, 2, 2], tail_tip)
    four_legs(m, fur, [(-2, -5), (1, -5), (-2, 4), (1, 4)], 4, 1)
    return m


def glutkater():
    """a tom as black as coal; embers glow between the bands of his coat and at the tip of his tail"""
    ember = (255, 130, 30, GLOW)
    return cat("uw_glutkater", stripes((40, 34, 36), ember, "z", 2), (255, 200, 60), 77, glow((255, 150, 40), 77, (255, 230, 120)))


def blechkatze():
    """a cat of tin plates with rivets, green lamps for eyes and a little bulb on the tail"""
    return cat("uw_blechkatze", metal((176, 182, 192), (104, 108, 120), 79, rivets=(84, 88, 98)), (120, 255, 150), 79, glow((120, 255, 150), 79, (230, 255, 230)))


def schmiedegolem():
    """the smith's helper: a broad golem of copper with a furnace door in his belly and a chimney on his shoulder"""
    m = Model("uw_schmiedegolem", (128, 128), 3, 4)
    plate = metal(COPPER, COPPER_D, 81, rivets=(90, 44, 26), spots=PATINA, spot_at=0.9)
    dark = metal(IRON_D, SOOT, 83, rivets=(20, 20, 24))
    fire = glow((255, 140, 30), 85, (255, 236, 130))
    top = biped(m, plate, dark, plate, hip=14, leg=(6, 5), arm=(5, 26, 6), chest=(16, 18, 10))
    grate = with_marks(fire, {("north", i, j): SOOT for i in range(8) for j in range(6) if i in (0, 7) or j in (0, 5) or i in (2, 5)})
    m.cube("body", [-4, 17, -5.2], [8, 6, 0], grate)             # the furnace door
    m.cube("body", [-6, 11, -4], [12, 4, 8], dark)               # hips
    m.cube("body", [5, top, 1], [3, 7, 3], dark)                 # chimney
    m.cube("body", [5.5, top + 7, 1.5], [2, 1, 2], fire)
    m.bone("head", [0, top, -1], "body")
    m.cube("head", [-4, top, -5], [8, 8, 8], eyes(plate, (255, 200, 80), [(1, 3), (2, 3), (-2, 3), (-3, 3)]))
    m.cube("head", [-1, top + 2, -7], [2, 4, 2], dark)           # nose
    return m


def kupferfrosch():
    """a frog of copper, green with patina where the rain has been"""
    m = Model("uw_kupferfrosch", (32, 32), 1, 1)
    skin = metal(COPPER, COPPER_D, 87, spots=PATINA, spot_at=0.6)
    m.bone("body", [0, 2, 0])
    m.cube("body", [-3, 1, -3], [6, 3, 7], with_marks(skin, {("north", i, 2): COPPER_D for i in range(1, 5)}))
    m.bone("head", [0, 4, -2], "body")
    m.mirrored("head", [1, 4, -3], [2, 2, 2], with_marks(skin, {("north", 0, 0): (255, 220, 90, GLOW), ("north", 1, 0): SOOT}))
    four_legs(m, skin, [(-4, -3), (3, -3), (-5, 2), (3, 2)], 1, 2)
    return m


def kanalotter():
    """an otter: long and brown with a pale belly, small ears, a strong tail"""
    m = Model("uw_kanalotter", (64, 32), 2, 1)
    def fur(face, i, j, w, h, rnd):
        base = coat((120, 82, 52), (74, 48, 30), 89, grain=4)(face, i, j, w, h, rnd)
        if face == "down" or (face not in ("up",) and j >= h - 1):
            return (clamp(226 + rnd.randint(-4, 4)), 204, 170, 255)
        return base
    m.bone("body", [0, 3, 0])
    m.cube("body", [-2.5, 1, -6], [5, 4, 12], fur)
    m.bone("head", [0, 4, -6], "body")
    face = with_marks(fur, {("north", 0, 1): SOOT, ("north", 4, 1): SOOT, ("north", 2, 2): SOOT, ("north", 1, 3): (236, 214, 184), ("north", 2, 3): (236, 214, 184), ("north", 3, 3): (236, 214, 184)})
    m.cube("head", [-2.5, 2, -10], [5, 4, 4], face)
    m.mirrored("head", [1.5, 6, -8], [1, 1, 1], fur)
    m.bone("tail", [0, 3, 6], "body")
    m.cube("tail", [-1.5, 2, 6], [3, 2, 5], fur)
    m.cube("tail", [-1, 2, 11], [2, 1, 4], fur)
    four_legs(m, fur, [(-3.5, -5), (1.5, -5), (-3.5, 3), (1.5, 3)], 1, 2)
    return m


def messingbiene():
    """a bee of brass and dark bands; wings of thin glass, a tiny key instead of a sting"""
    m = Model("uw_messingbiene", (64, 32), 1, 1)
    band = stripes(BRASS, (50, 36, 22), "z", 2)
    def glass(face, i, j, w, h, rnd):
        if (i + j) % 3 == 0:
            return (190, 226, 255, 255)
        return (230, 244, 255, 255) if cell(i, j, 91, 1) > 0.45 else (0, 0, 0, 0)
    m.bone("body", [0, 4, 0])
    m.cube("body", [-3, 1, -4], [6, 6, 8], eyes(band, (255, 255, 255), [(0, 2), (-1, 2)]))
    m.mirrored("body", [1, 7, -6], [0, 2, 2], plain(SOOT))       # feelers
    m.cube("body", [-0.5, 3.5, 4], [1, 1, 2], metal(BRASS, BRASS_D, 93))
    m.cube("body", [-0.5, 2.5, 6], [1, 3, 1], metal(BRASS, BRASS_D, 93))
    m.bone("wing_l", [1, 7, 0], "body")
    m.cube("wing_l", [1, 7.25, -3], [7, 0, 6], glass)           # a little above the back, not on it
    m.bone("wing_r", [-1, 7, 0], "body")
    m.cube("wing_r", [-8, 7.25, -3], [7, 0, 6], glass)
    for i, x in enumerate((-2, 1)):
        m.bone(f"leg{i}", [x + 0.5, 1, 0], "body")
        m.cube(f"leg{i}", [x, 0, -2], [1, 1, 4], plain(SOOT))
    return m


def gaertnergolem():
    """a small golem gone green; his head is a flower pot in bloom and one arm ends in a watering can"""
    m = Model("uw_gaertnergolem", (64, 64), 2, 2)
    plate = metal(COPPER, COPPER_D, 95, rivets=(90, 44, 26), spots=PATINA, spot_at=0.45)
    leaf, bloom = plain((84, 170, 80)), glow((255, 150, 190), 97, (255, 230, 120))
    top = biped(m, plate, plate, plate, hip=4, leg=(3, 3), arm=(2, 7, 2), chest=(8, 6, 5))
    m.bone("head", [0, top, 0], "body")
    pot = metal((176, 96, 62), (116, 56, 36), 99)
    m.cube("head", [-3, top, -3], [6, 5, 6], eyes(pot, (255, 236, 150), [(1, 2), (-2, 2)]))
    m.cube("head", [-4, top + 5, -4], [8, 1, 8], pot)            # rim of the pot
    m.cube("head", [-0.5, top + 6, -0.5], [1, 4, 1], leaf)
    m.cube("head", [-2.5, top + 7, -0.5], [2, 1, 1], leaf)
    m.cube("head", [0.5, top + 8, -0.5], [2, 1, 1], leaf)
    m.cube("head", [-1.5, top + 10, -1.5], [3, 2, 3], bloom)
    can = metal(IRON, IRON_D, 101)
    m.cube("arm_l", [3.5, top - 9, -2], [3, 3, 4], can)          # the can, round the middle of the arm
    m.cube("arm_l", [4.5, top - 8, -5], [1, 1, 3], can)          # its spout
    m.cube("arm_l", [4, top - 8.5, -6], [2, 2, 1], can)
    return m


def lastenlama():
    """a llama of the harbour: cream wool, a red blanket and a crate on either side"""
    m = Model("uw_lastenlama", (128, 64), 3, 3)
    wool = coat((236, 224, 196), (190, 172, 140), 103, blotch=(210, 190, 156), blotch_on=("up", "sides"), grain=5)
    def cloth(face, i, j, w, h, rnd):
        c = (176, 52, 44) if (i // 2 + j // 2) % 3 else (236, 196, 80)
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    def crate(face, i, j, w, h, rnd):
        c = (150, 108, 62) if j % 3 else (104, 72, 40)
        if i in (0, w - 1):
            c = (104, 72, 40)
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    m.bone("body", [0, 16, 0])
    m.cube("body", [-5, 12, -8], [10, 9, 16], wool)
    m.cube("body", [-5.5, 17, -4], [11, 5, 8], cloth)
    m.mirrored("body", [5.5, 13, -3], [4, 6, 6], crate)
    m.cube("body", [-1, 17, 8], [2, 3, 2], wool)
    m.bone("head", [0, 20, -7], "body")
    m.cube("head", [-2, 18, -11], [4, 12, 4], wool)              # the neck
    face = with_marks(wool, {("east", -2, 1): SOOT, ("west", 1, 1): SOOT})
    m.cube("head", [-3, 28, -12], [6, 5, 6], face)
    m.cube("head", [-2, 28, -15], [4, 3, 3], with_marks(coat((214, 196, 164), (170, 150, 120), 105), {("north", 1, 0): SOOT, ("north", 2, 0): SOOT}))
    m.mirrored("head", [1, 33, -8], [2, 3, 1], wool)             # ears
    legs = coat((226, 212, 182), (176, 158, 128), 107, socks=((120, 96, 70), 1))
    four_legs(m, legs, [(-5, -7), (2, -7), (-5, 4), (2, 4)], 12, 3)
    return m


MODELS = {f.__name__: f for f in (
    sturmgeist, blitzkobold, schlackenkriecher, rostgeist, schlammschleicher, dornenkriecher, uhrwerk_kobold, nebelschwinge,
    funkenkaefer_wild, aufziehmaus, laternenwaerter, sturmkraehe, wetterhahn, glutkater, schmiedegolem, kupferfrosch,
    kanalotter, messingbiene, gaertnergolem, hafenmoewe, lastenlama, blechkatze, funkenkaefer_zahm)}


# --- a picture of a model, to look at without the game ------------------------------------------------------------------------

def picture(m: Model, img: Image.Image, zoom=10) -> Image.Image:
    """The model seen from the front left and a little from above. Every texel of the three sides that face the
    viewer is drawn as a small patch, the farthest first."""
    patches = []
    for b in m.order:
        for c in m.bones[b]["cubes"]:
            (x, y, z), (w, h, d), (u, v) = c["origin"], c["size"], c["uv"]
            wi, hi, di = int(w), int(h), int(d)
            sx, sy, sz = (w / wi if wi else 0), (h / hi if hi else 0), (d / di if di else 0)
            for i in range(wi):          # front (north): the model's left is the viewer's right
                for j in range(hi):
                    px = img.getpixel((u + di + i, v + di + j))
                    patches.append(([(x + w - (i + a) * sx, y + h - (j + bb) * sy, z) for a, bb in ((0, 0), (1, 0), (1, 1), (0, 1))], px, 0.96))
            for i in range(wi):          # top
                for j in range(di):
                    px = img.getpixel((u + di + i, v + j))
                    patches.append(([(x + w - (i + a) * sx, y + h, z + (j + bb) * sz) for a, bb in ((0, 0), (1, 0), (1, 1), (0, 1))], px, 1.05))
            for i in range(di):          # the side at +x
                for j in range(hi):
                    px = img.getpixel((u + i, v + di + j))
                    patches.append(([(x + w, y + h - (j + bb) * sy, z + d - (i + a) * sz) for a, bb in ((0, 0), (1, 0), (1, 1), (0, 1))], px, 0.8))
    def flat(p):
        px, py, pz = p
        return ((-px * 0.87 + pz * 0.5) * zoom, (-(py) + (px * 0.5 + pz * 0.87) * 0.42) * zoom)
    def depth(pts):
        return sum(-p[0] * 0.5 - p[2] * 0.87 + p[1] * 0.3 for p in pts)   # larger = nearer to the viewer
    drawn = [([flat(p) for p in pts], px, depth(pts)) for pts, px, _ in patches if px[3] > 0]
    xs = [p[0] for pts, _, _ in drawn for p in pts]
    ys = [p[1] for pts, _, _ in drawn for p in pts]
    pad = 12
    out = Image.new("RGB", (int(max(xs) - min(xs)) + 2 * pad, int(max(ys) - min(ys)) + 2 * pad), (52, 56, 70))
    draw = ImageDraw.Draw(out)
    for pts, px, _ in sorted(drawn, key=lambda t: t[2]):
        draw.polygon([(p[0] - min(xs) + pad, p[1] - min(ys) + pad) for p in pts], fill=px[:3])
    return out


def sheet(pictures: dict, path: Path, columns=6) -> None:
    """all pictures on one sheet"""
    names = list(pictures)
    cw = max(p.width for p in pictures.values()) + 10
    ch = max(p.height for p in pictures.values()) + 26
    rows = (len(names) + columns - 1) // columns
    out = Image.new("RGB", (cw * columns, ch * rows), (52, 56, 70))
    draw = ImageDraw.Draw(out)
    for n, name in enumerate(names):
        p = pictures[name]
        x, y = (n % columns) * cw, (n // columns) * ch
        out.paste(p, (x + (cw - p.width) // 2, y + ch - 20 - p.height))
        draw.text((x + 6, y + ch - 16), name, fill=(236, 230, 214))
    out.save(path)
