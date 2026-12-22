"""Write everybody who lives in the Hexenmoor: models, textures, behavior, client entities, animations, texts - and
what the story hands out (the witch's broom, the practice broom, the witch's hat) and what lies around for it.
Run on the development PC after changing a creature's shape, colours or behavior:
    python -I tools/make_hexenmoor.py [preview-dir]      (calls this file)
Writes into minecraft-pack/mcportal_hexenmoor (behavior) and minecraft-pack/mcportal_hexenmoor_rp (graphics).
With a preview directory every texture is written there enlarged, and every model as a rough picture seen from the
front left (boxes with their textures, no bone rotations) - good enough to see proportions, not a photo of the game.
Who there is (scripts/fauna.js puts them into the moor, nothing spawns by itself):
  friendly   moorkatze, moorkroete, moorfledermaus, rabe, irrlicht, kehrbesen, flatterbuch
  witches    hexe (the four teachers: variant 0-3), oberhexe, moorhexe (neutral), nebelhexe (hostile)
  neutral    kater_grimm, ochsenunke, vogelscheuche, alraune
  hostile    moorschrat, dornling, irrwisch, schattenkatze, giftkroete, blutfledermaus
  things     hm_fund (variant 0 herb, 1 flight ring), hexenbesen (the broom one rides: variant 0 own, 1 practice)
Every creature has a model and a texture of its own; the dark companions share the shape of their counterpart and
carry another texture. All models face north (-z), as the game's do. No two faces lie in one plane
(python -I tools/check_zfight.py).
"""
from __future__ import annotations
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))   # with -I the script's folder is not searched
from PIL import Image  # noqa: E402
from make_sky_fauna import GLOW, LIGHT, Model, cell, clamp, mix, with_marks  # noqa: E402
FORMAT = "1.26.30"
MATERIAL = "entity_emissive_alpha"    # alpha 255 = lit by the world, GLOW = shines by itself, 0 = not drawn
BROOM, PRACTICE, HAT = "mcfs:hexenbesen", "mcfs:uebungsbesen", "mcfs:hexenhut"
FISH = ["cod", "salmon"]


# ---------------------------------------------------------------- painters



def flat(colour, grain=3, alpha=255):
    def paint(face, i, j, w, h, rnd):
        f, n = LIGHT[face], rnd.randint(-grain, grain)
        return (clamp(colour[0] * f + n), clamp(colour[1] * f + n), clamp(colour[2] * f + n), alpha)
    return paint



def shine(colour, other=None, seed=1):
    """glows by itself, as bright from every side"""
    def paint(face, i, j, w, h, rnd):
        c = mix(colour, other, cell(i, j, seed, 1)) if other else colour
        return (clamp(c[0]), clamp(c[1]), clamp(c[2]), GLOW)
    return paint



def fur(base, dark, seed, belly=None, grain=4):
    """darker towards the ground, soft blotches, optionally a pale underside"""
    def paint(face, i, j, w, h, rnd):
        c = base
        if face == "down" and belly:
            c = belly
        elif face not in ("up", "down"):
            c = mix(base, dark, 0.5 * j / max(1, h - 1))
            if belly and j == h - 1:
                c = mix(c, belly, 0.6)
        if cell(i, j, seed) > 0.7:
            c = mix(c, dark, 0.55)
        f, n = LIGHT[face], rnd.randint(-grain, grain)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)
    return paint



def spots(base, spot, seed, share=0.3, size=2, belly=None):
    def paint(face, i, j, w, h, rnd):
        c = belly if belly and face == "down" else spot if cell(i, j, seed, size) < share else base
        f, n = LIGHT[face], rnd.randint(-3, 3)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)
    return paint



def patches(colours, seed, size=3, stitch=None):
    """a coat sewn from rags"""
    def paint(face, i, j, w, h, rnd):
        c = colours[int(cell(i, j, seed, size) * len(colours)) % len(colours)]
        if stitch and (i % size == 0 or j % size == 0) and cell(i, j, seed + 5, 1) > 0.5:
            c = stitch
        f, n = LIGHT[face], rnd.randint(-3, 3)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)
    return paint



def robe(colour, hem=None, belt=None, apron=None, stars=None, grain=3):
    """a witch's robe: optionally a hem of another colour, a belt, an apron on the front, stars above the hem"""
    def paint(face, i, j, w, h, rnd):
        c = colour
        if face not in ("up", "down"):
            if hem and j >= h - 2:
                c = hem
            elif stars and j >= h - 6 and (i * 5 + j * 3) % 7 == 0:
                return (*stars, GLOW)
            elif belt and j == 0:
                c = belt
            elif apron and face == "north" and 1 <= i < w - 1 and j >= 1:
                c = apron
        f, n = LIGHT[face], rnd.randint(-grain, grain)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)
    return paint



def torn(inner, seed, rows=3):
    """the lower rows of the sides are ragged: some pixels are not drawn"""
    def paint(face, i, j, w, h, rnd):
        if face not in ("up", "down") and j >= h - rows and cell(i, j, seed, 1) < 0.25 + 0.2 * (j - (h - rows)):
            return (0, 0, 0, 0)
        return inner(face, i, j, w, h, rnd)
    return paint



def nothing(face, i, j, w, h, rnd):
    return (0, 0, 0, 0)



def smoky(inner, seed):
    """a shape of smoke: holes everywhere, more at the edges"""
    def paint(face, i, j, w, h, rnd):
        edge = min(i, j, w - 1 - i, h - 1 - j) == 0
        if cell(i, j, seed, 1) < (0.45 if edge else 0.12):
            return (0, 0, 0, 0)
        return inner(face, i, j, w, h, rnd)
    return paint



def straw(seed):
    a, b = (214, 178, 96), (168, 132, 62)
    def paint(face, i, j, w, h, rnd):
        c = a if (i + (j // 2)) % 3 else b
        if cell(i, j, seed, 1) > 0.85:
            c = (236, 208, 130)
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    return paint



def wood(colour=(92, 64, 40)):
    def paint(face, i, j, w, h, rnd):
        c = mix(colour, (50, 34, 22), 0.5) if (i * 3 + j) % 5 == 0 else colour
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    return paint

G = lambda c: (*c, GLOW)   # noqa: E731  a mark that glows


# ---------------------------------------------------------------- models
# Units are pixels, 16 to a block; y 0 is the ground. Every model has a bone "root" that carries all others.



def cat_model(skin: str) -> Model:
    """A lean cat. Bones: body, head, tail, leg0-leg3. skin: black | grimm | shadow"""
    m = Model("moorkatze", (64, 32), 2, 2)
    if skin == "grimm":
        coat, eyes = fur((74, 70, 66), (34, 30, 30), 7, belly=(120, 112, 100)), ((120, 240, 90), (250, 214, 60))
    elif skin == "shadow":
        coat, eyes = smoky(fur((44, 30, 58), (16, 10, 24), 9), 11), ((255, 60, 50), (255, 60, 50))
    else:
        coat, eyes = fur((22, 20, 26), (6, 6, 10), 5), ((140, 255, 110), (140, 255, 110))
    face = with_marks(coat, {("north", 0, 1): G(eyes[0]), ("north", 3, 1): G(eyes[1]), ("north", 1, 2): (200, 120, 130), ("north", 2, 2): (200, 120, 130)})
    ear = coat if skin != "grimm" else with_marks(coat, {("north", 0, 0): (0, 0, 0, 0)})   # one ear is torn
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 6, 0], "root")
    m.cube("body", [-2, 4, -4], [4, 4, 9], coat)
    m.bone("head", [0, 8, -4], "body")
    m.cube("head", [-2, 7, -8], [4, 4, 4], face)
    m.cube("head", [-2, 11, -6], [1, 2, 1], coat)
    m.cube("head", [1, 11, -6], [1, 2, 1], ear)
    m.bone("tail", [0, 8, 5], "body")
    m.cube("tail", [-0.5, 8, 5], [1, 1, 5], coat)
    m.cube("tail", [-0.5, 9, 9], [1, 3, 1], coat)
    for n, (x, z) in enumerate(((-1.75, -3.5), (0.75, -3.5), (-1.75, 3), (0.75, 3))):
        m.bone(f"leg{n}", [x + 0.5, 4, z + 0.5], "body")
        m.cube(f"leg{n}", [x, 0, z], [1, 4, 1], coat)
    return m



def toad_model(skin: str) -> Model:
    """A broad warty toad. Bones: body, throat, leg0-leg3. skin: moor | unke | gift"""
    m = Model("moorkroete", (64, 32), 2, 2)
    if skin == "unke":
        coat = spots((98, 104, 92), (70, 110, 60), 3, 0.35, 2, belly=(150, 150, 130))
        eye = (230, 200, 80)
    elif skin == "gift":
        coat = spots((20, 20, 24), (250, 226, 40), 3, 0.17, 2, belly=(236, 150, 30))
        eye = (255, 90, 40)
    else:
        coat = spots((96, 104, 52), (62, 58, 34), 2, 0.3, 1, belly=(226, 206, 96))
        eye = (240, 190, 60)
    lid = with_marks(coat, {("north", 0, 0): G(eye), ("north", 1, 0): (10, 10, 10), ("east", 0, 0): G(eye), ("west", -1, 0): G(eye)})
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 3, 0], "root")
    m.cube("body", [-3, 1, -3], [6, 4, 7], coat)
    m.cube("body", [-2, 5, -2], [4, 1, 5], coat)                      # the hump
    m.cube("body", [-3.5, 4.25, -3.5], [2, 2, 2], lid)                   # eyes on top, wide apart
    m.cube("body", [1.5, 4.25, -3.5], [2, 2, 2], lid)
    m.bone("throat", [0, 2, -3], "body")
    m.cube("throat", [-2, 1.25, -3.75], [4, 2, 1], flat((226, 206, 96) if skin != "unke" else (170, 170, 140)))
    for n, (x, z, sz) in enumerate(((-4.5, -2.5, 2), (3.5, -2.5, 2), (-5, 1, 4), (3, 1, 4))):
        m.bone(f"leg{n}", [x + 1, 2, z + 1], "body")
        m.cube(f"leg{n}", [x, 0, z], [2, 2 if n < 2 else 3, sz], coat)
    return m



def bat_model(skin: str) -> Model:
    """A big-eared bat. Bones: body, head, wing_l, wing_r. skin: moor | blut"""
    m = Model("moorfledermaus", (64, 32), 3, 2)
    if skin == "blut":
        coat, skin_c, eye = fur((126, 44, 28), (70, 20, 14), 3), (168, 60, 40), (255, 236, 200)
    else:
        coat, skin_c, eye = fur((58, 44, 40), (28, 20, 22), 2), (96, 60, 130), (255, 230, 120)
    def membrane(face, i, j, w, h, rnd):
        if face in ("north", "south") and (j > h - 2 and i % 3 == 1):
            return (0, 0, 0, 0)                                        # scalloped lower edge
        c = mix(skin_c, (30, 20, 40), 0.6) if i % 3 == 0 else skin_c  # the fingers
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    face = with_marks(coat, {("north", 0, 1): G(eye), ("north", 3, 1): G(eye), ("north", 1, 3): (240, 240, 230), ("north", 2, 3): (240, 240, 230)})
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 8, 0], "root")
    m.cube("body", [-1.5, 4, -1], [3, 5, 3], coat)
    m.bone("head", [0, 9, 0], "body")
    m.cube("head", [-2, 9, -2], [4, 4, 4], face)
    m.cube("head", [-2.5, 13, -1], [2, 3, 1], coat)
    m.cube("head", [0.5, 13, -1], [2, 3, 1], coat)
    m.bone("wing_l", [1.5, 8, 0.5], "body")
    m.cube("wing_l", [1.5, 4, 0.25], [9, 5, 1], membrane)
    m.bone("wing_r", [-1.5, 8, 0.5], "body")
    m.cube("wing_r", [-10.5, 4, 0.25], [9, 5, 1], membrane)
    return m



def raven_model() -> Model:
    """A raven with a strong beak. Bones: body, head, wing_l, wing_r, tail, leg0, leg1."""
    m = Model("rabe", (64, 32), 2, 2)
    def feathers(face, i, j, w, h, rnd):
        c = (16, 16, 24)
        if (i + j * 2) % 5 == 0:
            c = (40, 52, 110)                                          # the blue sheen
        f, n = LIGHT[face], rnd.randint(-2, 2)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)
    face = with_marks(feathers, {("east", 1, 1): (230, 230, 240), ("west", -2, 1): (230, 230, 240)})
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 5, 0], "root")
    m.cube("body", [-2, 3, -3], [4, 4, 6], feathers)
    m.bone("head", [0, 7, -3], "body")
    m.cube("head", [-1.5, 6.5, -5.5], [3, 3, 3], face)
    m.cube("head", [-0.5, 7, -8], [1, 2, 3], flat((40, 40, 44)))
    m.bone("tail", [0, 5, 3], "body")
    m.cube("tail", [-1.5, 4.5, 3], [3, 1, 4], feathers)
    m.bone("wing_l", [2, 7, -1], "body")
    m.cube("wing_l", [2, 3.5, -2.5], [1, 3, 6], feathers)
    m.bone("wing_r", [-2, 7, -1], "body")
    m.cube("wing_r", [-3, 3.5, -2.5], [1, 3, 6], feathers)
    for n, x in enumerate((-1.5, 0.5)):
        m.bone(f"leg{n}", [x + 0.5, 3, 0], "body")
        m.cube(f"leg{n}", [x, 0, -0.5], [1, 3, 1], flat((60, 56, 50)))
    return m



def wisp_model(skin: str) -> Model:
    """A little flame with two eyes. Bones: body. skin: licht (blue-green) | wisch (pale yellow)"""
    m = Model("irrlicht", (32, 32), 1, 2)
    a, b = ((70, 230, 200), (200, 255, 240)) if skin == "licht" else ((236, 226, 120), (255, 252, 214))
    eye = (10, 40, 50) if skin == "licht" else (70, 50, 10)
    core = with_marks(shine(a, b, 3), {("north", 0, 2): (*eye, 255), ("north", 3, 2): (*eye, 255)})
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 8, 0], "root")
    m.cube("body", [-2, 5, -2], [4, 4, 4], core)
    m.cube("body", [-1.5, 9, -1.5], [3, 2, 3], shine(a, b, 4))
    m.cube("body", [-1, 11, -1], [2, 2, 2], shine(b, a, 5))
    m.cube("body", [-0.5, 13, -0.5], [1, 2, 1], shine(b))
    m.cube("body", [-1, 3.5, -1], [2, 1, 2], shine(a))
    return m



def broom_model(name: str, skin: str) -> Model:
    """kehrbesen: stands upright and sweeps (bones stick, bristles). hexenbesen: lies in the air (bone body)."""
    upright = name == "kehrbesen"
    m = Model(name, (64, 64), 2, 2 if upright else 1)
    handle = wood((92, 64, 40)) if skin != "own" else wood((60, 40, 70))
    band = flat((150, 40, 60)) if skin != "own" else shine((190, 140, 255))
    m.bone("root", [0, 0, 0])
    if upright:
        m.bone("stick", [0, 6, 0], "root")
        m.cube("stick", [-0.5, 7, -0.5], [1, 16, 1], handle)
        m.cube("stick", [-1, 5, -1], [2, 2, 2], band)
        m.bone("bristles", [0, 5, 0], "stick")
        m.cube("bristles", [-2, 0.5, -1.5], [4, 4, 3], straw(2))
        m.cube("bristles", [-1.5, 4.5, -1.25], [3, 1, 2], straw(3))
    else:
        m.bone("body", [0, 8, 0], "root")
        m.cube("body", [-0.5, 8, -14], [1, 1, 22], handle)
        m.cube("body", [-1, 7.5, 8], [2, 2, 2], band)
        m.cube("body", [-2, 6.5, 10], [4, 4, 7], straw(2))
        m.cube("body", [-1.5, 7, 17], [3, 3, 3], straw(3))
        m.cube("body", [-1, 9, -15], [2, 1, 1], band)                 # the grip at the front
    return m



def book_model() -> Model:
    """An open book that beats its covers like wings. Bones: body, cover_l, cover_r."""
    m = Model("flatterbuch", (64, 32), 2, 2)
    def cover(face, i, j, w, h, rnd):
        if face == "up":                                               # the open pages
            c = (232, 222, 190) if j % 2 or i < 1 or i > w - 2 else (120, 100, 80)
        else:
            c = (96, 40, 120) if face != "down" or (i not in (0, w - 1) and j not in (0, h - 1)) else (220, 180, 80)
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    eyes = with_marks(flat((96, 40, 120)), {("north", 0, 0): G((255, 230, 120)), ("north", -1, 0): G((255, 230, 120))})
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 8, 0], "root")
    m.cube("body", [-0.5, 7.5, -3.5], [1, 1, 7], eyes)
    m.bone("cover_l", [0.5, 8, 0], "body")
    m.cube("cover_l", [0.5, 7.75, -3], [5, 1, 6], cover)
    m.bone("cover_r", [-0.5, 8, 0], "body")
    m.cube("cover_r", [-5.5, 7.75, -3], [5, 1, 6], cover)
    return m

WITCHES = {
    # name: (robe, hem, apron, hat, band, skin)
    "salbei": ((62, 104, 58), (150, 176, 96), None, (44, 76, 44), (214, 196, 110), (206, 190, 160)),
    "brodel": ((128, 42, 42), (60, 24, 24), (232, 226, 210), (70, 28, 30), (232, 146, 58), (214, 180, 150)),
    "mau": ((70, 50, 110), (30, 24, 40), None, (40, 30, 62), (140, 255, 110), (200, 186, 170)),
    "reisig": ((110, 80, 46), (214, 178, 96), None, (70, 50, 30), (214, 178, 96), (212, 176, 140)),
}



def witch_model(name: str, kind: str) -> Model:
    """A witch in a long robe with a pointed hat. Bones: body, head, arm0, arm1.
    kind: salbei | brodel | mau | reisig (the teachers) | moor (patchwork, a basket on the back) | nebel (grey rags,
    two glowing eyes, the tip of the hat is gone)"""
    m = Model(name, (128, 64), 2, 3)
    if kind == "moor":
        coat = patches([(74, 98, 52), (96, 110, 60), (60, 74, 44), (110, 96, 60)], 4, 3, stitch=(30, 36, 24))
        hat, band, skin = patches([(54, 70, 40), (70, 84, 48)], 6, 4), flat((150, 120, 60)), (186, 190, 150)
        skirt = coat
    elif kind == "nebel":
        base = robe((96, 98, 110), hem=(60, 62, 74))
        coat, skirt = base, torn(base, 8, 5)
        hat, band, skin = flat((60, 62, 74)), flat((40, 42, 52)), (34, 34, 44)
    else:
        r, hem, apron, hat_c, band_c, skin = WITCHES[kind]
        coat = robe(r, belt=(40, 30, 24), apron=apron)
        skirt = robe(r, hem=hem, apron=apron)
        hat, band = flat(hat_c), flat(band_c)
    if kind == "nebel":
        face = with_marks(flat(skin, 1), {("north", 1, 3): G((190, 255, 220)), ("north", 2, 3): G((190, 255, 220)),
                                          ("north", 5, 3): G((190, 255, 220)), ("north", 6, 3): G((190, 255, 220))})
    else:
        dark = (30, 24, 24)
        face = with_marks(flat(skin, 2), {("north", 1, 3): dark, ("north", 2, 3): (250, 250, 240), ("north", 5, 3): (250, 250, 240), ("north", 6, 3): dark,
                                          ("north", 2, 6): (150, 70, 70), ("north", 3, 6): (150, 70, 70), ("north", 4, 6): (150, 70, 70), ("north", 5, 6): (150, 70, 70)})
    tip = nothing if kind == "nebel" else hat
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 12, 0], "root")
    m.cube("body", [-4, 0.25, -3], [8, 11, 6], skirt)
    m.cube("body", [-3.5, 11, -2], [7, 7, 4], coat)
    m.bone("head", [0, 18, 0], "body")
    m.cube("head", [-4, 18, -4], [8, 8, 8], face)
    m.cube("head", [-1, 20, -6], [2, 3, 2], flat(skin if kind != "nebel" else (50, 50, 60), 1))     # the nose
    m.cube("head", [-7, 26, -7], [14, 1, 14], hat)
    m.cube("head", [-4.5, 27, -4.5], [9, 2, 9], band)
    m.cube("head", [-3.5, 29, -3.5], [7, 4, 7], hat)
    m.cube("head", [-2.5, 33, -2.5], [5, 4, 5], tip)
    m.cube("head", [-1.5, 37, -1], [3, 3, 3], tip)
    m.cube("head", [0.25, 39, 0.5], [2, 2, 3], tip)                    # the tip bends backwards
    for n, x in enumerate((-5.5, 3.5)):
        m.bone(f"arm{n}", [x + 1, 17, 0], "body")
        m.cube(f"arm{n}", [x, 9, -1], [2, 8, 2], coat if kind != "nebel" else torn(coat, 9 + n, 3))
    if kind == "moor":                                                  # the basket on her back, herbs looking out
        m.cube("body", [-3, 8, 2.25], [6, 7, 4], wood((120, 92, 52)))
        m.cube("body", [-2, 15, 3], [4, 2, 2], spots((70, 130, 60), (170, 120, 200), 3, 0.3, 1))
    return m



def head_witch_model() -> Model:
    """Griselda: a hat broader than herself, a cloak with stars at the hem, a staff with a green lantern.
    Bones: body, head, arm0, arm1 (the staff hangs on arm1)."""
    m = Model("oberhexe", (128, 128), 4, 5)
    violet, deep = (58, 36, 92), (30, 20, 50)
    cloak = robe(violet, hem=deep, stars=(255, 226, 120))
    coat = robe((40, 28, 60), belt=(232, 146, 58))
    hat, band = flat(deep), flat((232, 146, 58))
    skin, dark = (190, 200, 160), (30, 24, 24)
    face = with_marks(flat(skin, 2), {("north", 1, 3): G((160, 255, 110)), ("north", 2, 3): dark, ("north", 5, 3): dark, ("north", 6, 3): G((160, 255, 110)),
                                      ("north", 2, 6): (110, 60, 70), ("north", 3, 6): (110, 60, 70), ("north", 4, 6): (110, 60, 70), ("north", 5, 6): (110, 60, 70),
                                      ("north", 1, 2): (240, 240, 240), ("north", 6, 2): (240, 240, 240)})
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 12, 0], "root")
    m.cube("body", [-6, 0.25, -4], [12, 9, 8], cloak)
    m.cube("body", [-5, 9, -3], [10, 5, 6], cloak)
    m.cube("body", [-4, 14, -2], [8, 6, 4], coat)
    m.cube("body", [-5.5, 17, -2.5], [11, 3, 6], flat(deep))            # the collar
    m.bone("head", [0, 20, 0], "body")
    m.cube("head", [-4, 20, -4], [8, 8, 8], face)
    m.cube("head", [-1, 21, -7], [2, 4, 3], flat(skin, 1))             # a long nose,
    m.cube("head", [0.25, 22.5, -7.5], [1, 1, 1], flat((120, 150, 90), 0))  # with a wart
    m.cube("head", [-4.5, 19, 3], [9, 6, 2], flat((220, 220, 226)))    # grey hair
    m.cube("head", [-11, 28, -11], [22, 1, 22], hat)                   # the brim, broader than herself
    m.cube("head", [-5, 29, -5], [10, 2, 10], band)
    m.cube("head", [-0.75, 29.25, -5.5], [2, 2, 1], shine((255, 214, 90)))   # the buckle
    m.cube("head", [-4, 31, -4], [8, 5, 8], hat)
    m.cube("head", [-3, 36, -3], [6, 5, 6], hat)
    m.cube("head", [-2, 41, -1.5], [4, 4, 4], hat)
    m.cube("head", [-0.5, 45, 0.5], [3, 3, 3], hat)
    m.cube("head", [1.5, 46.5, 3.25], [2, 2, 4], hat)
    m.cube("head", [1.75, 44, 6.5], [1, 3, 1], shine((120, 200, 255)))  # a soul light dangles from the tip
    for n, x in enumerate((-6.5, 4.5)):
        m.bone(f"arm{n}", [x + 1, 19, 0], "body")
        m.cube(f"arm{n}", [x, 10, -1], [2, 9, 2], coat)
    m.cube("arm1", [6.75, 0.5, -3.5], [1, 30, 1], wood((70, 50, 34)))   # the staff
    m.cube("arm1", [6.25, 30.5, -4], [2, 3, 2], shine((150, 255, 90), (230, 255, 190), 2))
    m.cube("arm1", [5.75, 33.5, -4.5], [3, 1, 3], flat((40, 40, 48)))
    return m



def scarecrow_model(awake: bool) -> Model:
    """A pumpkin head on a pole. Bones: body, head, arm0, arm1."""
    m = Model("vogelscheuche", (64, 64), 3, 3)
    orange, cut = (214, 120, 30), ((255, 214, 90, GLOW) if awake else (60, 30, 10))
    def pumpkin(face, i, j, w, h, rnd):
        c = orange if i % 3 else (176, 92, 22)
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    grin = {("north", x, 5): cut for x in range(1, 7)}
    grin.update({("north", 1, 4): cut, ("north", 6, 4): cut, ("north", 3, 6): cut, ("north", 4, 6): cut,
                 ("north", 1, 2): cut, ("north", 2, 2): cut, ("north", 2, 1): cut, ("north", 5, 2): cut, ("north", 6, 2): cut, ("north", 5, 1): cut})
    coat = patches([(96, 60, 110), (70, 90, 60), (120, 80, 50), (60, 60, 90)], 3, 3, stitch=(220, 200, 150))
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 12, 0], "root")
    m.cube("body", [-1, 0.25, -1], [2, 12, 2], wood())
    m.cube("body", [-4, 12, -2], [8, 10, 4], torn(coat, 5, 3))
    m.cube("body", [-3, 21.75, -1.5], [6, 1, 3], straw(6))             # straw at the neck
    m.bone("head", [0, 22, 0], "body")
    m.cube("head", [-4, 22.5, -4], [8, 8, 8], with_marks(pumpkin, grin))
    m.cube("head", [-6, 30.5, -6], [12, 1, 12], straw(4))              # a straw hat
    m.cube("head", [-3, 31.5, -3], [6, 3, 6], straw(5))
    for n, x in enumerate((-11, 4)):
        m.bone(f"arm{n}", [x + (7 if n == 0 else 0), 20, 0], "body")
        m.cube(f"arm{n}", [x, 19, -1], [7, 2, 2], coat)
        m.cube(f"arm{n}", [x - 2 if n == 0 else x + 7, 19.25, -0.75], [2, 2, 2], straw(7 + n))
    return m



def mandrake_model() -> Model:
    """A little root with arms, legs and a mouth wide open; a tuft of leaves on its head. Bones: body, leaves,
    leg0, leg1, arm0, arm1. Planted, an animation sinks it until only the leaves look out."""
    m = Model("alraune", (32, 32), 1, 2)
    root_c = fur((176, 140, 96), (120, 90, 60), 3)
    dark = (40, 20, 16)
    face = with_marks(root_c, {("north", 0, 1): dark, ("north", 3, 1): dark, ("north", 1, 3): dark, ("north", 2, 3): dark, ("north", 1, 4): dark, ("north", 2, 4): dark})
    leaf = spots((70, 130, 60), (40, 90, 44), 2, 0.4, 1)
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 4, 0], "root")
    m.cube("body", [-2, 2, -2], [4, 6, 4], face)
    m.bone("leaves", [0, 8, 0], "body")
    m.cube("leaves", [-0.5, 8, -3], [1, 5, 6], leaf)
    m.cube("leaves", [-3, 8.25, -0.5], [6, 4, 1], leaf)
    for n, x in enumerate((-1.5, 0.5)):
        m.bone(f"leg{n}", [x + 0.5, 2, 0], "body")
        m.cube(f"leg{n}", [x, 0, -0.5], [1, 2, 1], root_c)
    for n, x in enumerate((-4, 2)):
        m.bone(f"arm{n}", [x + (2 if n == 0 else 0), 6, 0], "body")
        m.cube(f"arm{n}", [x, 5, -0.5], [2, 1, 1], root_c)
    return m



def bog_lump_model() -> Model:
    """Moorschrat: a lump of mud, roots and moss with two ember eyes. Bones: body, head, arm0, arm1."""
    m = Model("moorschrat", (64, 64), 2, 2)
    mud = spots((70, 54, 40), (52, 74, 40), 3, 0.3, 2)
    moss = spots((60, 96, 46), (90, 124, 60), 4, 0.4, 1)
    ember = (255, 150, 40)
    face = with_marks(mud, {("north", 1, 2): G(ember), ("north", 2, 2): G(ember), ("north", 5, 2): G(ember), ("north", 6, 2): G(ember),
                            ("north", 3, 5): (24, 16, 12), ("north", 4, 5): (24, 16, 12)})
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 6, 0], "root")
    m.cube("body", [-6, 0.25, -5], [12, 10, 10], mud)
    m.cube("body", [-4.5, 10.25, -3.5], [9, 1, 7], moss)
    m.bone("head", [0, 11, -1], "body")
    m.cube("head", [-4, 11.25, -5], [8, 6, 7], face)
    m.cube("head", [-2.5, 17.25, -3.5], [5, 1, 4], moss)
    m.cube("head", [1, 18.25, -1], [1, 4, 1], wood((60, 44, 30)))      # roots stick out of its head
    m.cube("head", [-2.25, 18.25, -2.5], [1, 2, 1], wood((60, 44, 30)))
    for n, x in enumerate((-9, 6)):
        m.bone(f"arm{n}", [x + 1.5, 10, 0], "body")
        m.cube(f"arm{n}", [x, 1, -2], [3, 9, 4], mud)
    return m



def thornling_model() -> Model:
    """Dornling: a knot of thorny twigs on thin legs, red berries for eyes. Bones: body, leg0-leg3."""
    m = Model("dornling", (32, 32), 1, 1)
    def twigs(face, i, j, w, h, rnd):
        r = cell(i, j, 3, 1)
        if r < 0.16:
            return (0, 0, 0, 0)                                        # one looks through the knot
        c = (70, 50, 36) if r < 0.6 else (48, 70, 40) if r < 0.85 else (110, 84, 60)
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    berry = (230, 40, 50)
    face = with_marks(twigs, {("north", 1, 2): G(berry), ("north", 4, 2): G(berry)})
    thorn = flat((110, 84, 60))
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 6, 0], "root")
    m.cube("body", [-3, 3, -3], [6, 6, 6], face)
    m.cube("body", [-0.5, 9, -0.5], [1, 3, 1], thorn)
    m.cube("body", [3, 5.5, -0.5], [2, 1, 1], thorn)
    m.cube("body", [-5, 6.5, 0.5], [2, 1, 1], thorn)
    m.cube("body", [-0.25, 5.25, 3], [1, 1, 2], thorn)
    for n, (x, z) in enumerate(((-2.75, -2.75), (1.75, -2.75), (-2.75, 1.75), (1.75, 1.75))):
        m.bone(f"leg{n}", [x + 0.5, 3, z + 0.5], "body")
        m.cube(f"leg{n}", [x, 0, z], [1, 3, 1], thorn)
    return m



def herb_model() -> Model:
    """The moor herb of the first trial: a glowing plant that hovers at hand height. Bones: body."""
    m = Model("hm_kraut", (32, 32), 1, 1)
    leaf = shine((120, 230, 110), (200, 255, 170), 2)
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 8, 0], "root")
    m.cube("body", [-0.5, 5, -0.5], [1, 6, 1], flat((60, 120, 60)))
    m.cube("body", [-3, 8, -0.25], [6, 3, 1], leaf)
    m.cube("body", [-0.25, 9.25, -3], [1, 3, 6], leaf)
    m.cube("body", [-1.5, 11, -1.5], [3, 3, 3], shine((190, 140, 255), (240, 220, 255), 3))   # the blossom
    return m



def ring_model() -> Model:
    """A flight ring, three blocks wide: two frames crossing each other, so it looks the same from every side."""
    m = Model("hm_ring", (128, 256), 4, 4)
    gold = shine((255, 214, 90), (255, 244, 190), 2)
    violet = shine((190, 140, 255), (240, 220, 255), 3)
    m.bone("root", [0, 0, 0])
    m.bone("body", [0, 24, 0], "root")
    for paint, turned in ((gold, False), (violet, True)):
        for y in (0, 46):
            m.cube("body", [-0.75, y + 0.5 * turned, -24] if turned else [-24, y, -0.75], [2, 2, 48] if turned else [48, 2, 2], paint)
        for s in (-24, 22):
            m.cube("body", [-0.75, 2.5, s + 0.25] if turned else [s, 2, -0.75], [2, 44, 2], paint)
    return m



def hat_model() -> Model:
    """The witch's hat on a player's head: the bone carries the name of the player's head."""
    m = Model("hexenhut", (64, 64), 2, 2)
    cloth, band = flat((58, 36, 92)), flat((232, 146, 58))
    m.bone("head", [0, 24, 0])
    m.cube("head", [-7, 31, -7], [14, 1, 14], cloth)
    m.cube("head", [-4.75, 32, -4.75], [9, 2, 9], band)
    m.cube("head", [-0.75, 32.25, -5.25], [2, 1, 1], shine((255, 214, 90)))
    m.cube("head", [-4, 34, -4], [8, 3, 8], cloth)
    m.cube("head", [-3, 37, -3], [6, 3, 6], cloth)
    m.cube("head", [-2, 40, -1.5], [4, 3, 4], cloth)
    m.cube("head", [-0.5, 43, 0.5], [2, 2, 3], cloth)
    return m



# ---------------------------------------------------------------- a rough picture of a model


def picture_of(geo: dict, img: Image.Image, scale=6) -> Image.Image:
    """Boxes with their textures seen from the front left above, with a depth buffer. No bone rotations."""
    import math
    ya, pa = math.radians(32), math.radians(22)
    def project(x, y, z):
        sx = x * math.cos(ya) + z * math.sin(ya)
        dz = -x * math.sin(ya) + z * math.cos(ya)
        sy = y * math.cos(pa) + dz * math.sin(pa)
        depth = dz * math.cos(pa) - y * math.sin(pa)
        return sx, sy, depth
    pts = []
    for bone in geo["minecraft:geometry"][0]["bones"]:
        for c in bone.get("cubes", []):
            (ox, oy, oz), (w, h, d), (u, v) = c["origin"], c["size"], c["uv"]
            faces = {"north": (u + d, v + d, w, h), "up": (u + d, v, w, d), "east": (u, v + d, d, h), "west": (u + d + w, v + d, d, h)}
            for face, (fx, fy, fw, fh) in faces.items():
                for j in range(fh):
                    for i in range(fw):
                        px = img.getpixel((fx + i, fy + j))
                        if px[3] == 0:
                            continue
                        for a in (0.25, 0.75):
                            for b in (0.25, 0.75):
                                if face == "north":
                                    p = (ox + w - i - a, oy + h - j - b, oz)
                                elif face == "up":
                                    p = (ox + w - i - a, oy + h, oz + j + b)
                                elif face == "east":
                                    p = (ox + w, oy + h - j - b, oz + d - i - a)
                                else:
                                    p = (ox, oy + h - j - b, oz + i + a)
                                pts.append((*project(*p), px))
    if not pts:
        return Image.new("RGBA", (8, 8))
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
    y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    W, H = int((x1 - x0) * scale) + scale * 2, int((y1 - y0) * scale) + scale * 2
    out, depth = Image.new("RGBA", (W, H), (30, 26, 40, 255)), {}
    half = scale // 2 + 1
    for sx, sy, dz, px in pts:
        cx, cy = int((sx - x0) * scale) + scale, int((y1 - sy) * scale) + scale
        for yy in range(cy - half // 2, cy + half):
            for xx in range(cx - half // 2, cx + half):
                if 0 <= xx < W and 0 <= yy < H and depth.get((xx, yy), 1e9) > dz:
                    depth[(xx, yy)] = dz
                    out.putpixel((xx, yy), (px[0], px[1], px[2], 255))
    return out



# ---------------------------------------------------------------- behavior


def entity(name, components, groups=None, events=None, category="creature", properties=None):
    desc = {"identifier": f"mcfs:{name}", "spawn_category": category, "is_spawnable": False, "is_summonable": True}
    if properties:
        desc["properties"] = properties
    return {"format_version": FORMAT, "minecraft:entity": {
        "description": desc, "components": components, "component_groups": groups or {}, "events": events or {}}}

UNHURT = {"minecraft:damage_sensor": {"triggers": [{"cause": "all", "deals_damage": "no"}]}}
NO_FALL = {"minecraft:damage_sensor": {"triggers": [{"cause": "fall", "deals_damage": "no"}]}}
# Wild ones leave by themselves far from players (the script also clears them, this is the safety net).
WILD = {"minecraft:despawn": {"despawn_from_distance": {"min_distance": 64, "max_distance": 88}}}
PLAYER = {"test": "is_family", "subject": "other", "value": "player"}



def hit_event(event):
    """cannot be hurt, but notices it"""
    return {"minecraft:damage_sensor": {"triggers": [{"cause": "all", "deals_damage": "no", "on_damage": {
        "filters": {"test": "is_family", "subject": "other", "value": "player"}, "event": event, "target": "self"}}]}}



def base(family, width, height, health=10, speed=0.2, extra=None):
    c = {
        "minecraft:type_family": {"family": ["mcfs_hexenmoor", *family, "mob"]},
        "minecraft:collision_box": {"width": width, "height": height},
        "minecraft:health": {"value": health, "max": health},
        "minecraft:physics": {},
        "minecraft:pushable_by_entity": {},
        "minecraft:pushable_by_block": {},
        "minecraft:movement": {"value": speed},
    }
    c.update(extra or {})
    return c

WALK = {
    "minecraft:movement.basic": {},
    "minecraft:jump.static": {},
    "minecraft:navigation.walk": {"can_path_over_water": False, "avoid_water": True, "avoid_damage_blocks": True},
    "minecraft:behavior.float": {"priority": 0},
}
HOVER = {
    "minecraft:physics": {"has_gravity": False},
    "minecraft:can_fly": {},
    "minecraft:movement.hover": {},
    "minecraft:navigation.hover": {"can_path_over_water": True, "can_sink": False, "can_pass_doors": False, "can_path_from_air": True,
                                   "avoid_water": True, "avoid_damage_blocks": True, "avoid_sun": False},
    "minecraft:behavior.float": {"priority": 0},
}



def hunts(reach=12, see=True):
    return {"minecraft:behavior.nearest_attackable_target": {"priority": 2, "must_see": see, "reselect_targets": True,
                                                              "entity_types": [{"filters": PLAYER, "max_dist": reach}]}}



def flees(reach, speed):
    return {"minecraft:behavior.avoid_mob_type": {"priority": 2, "entity_types": [{
        "filters": PLAYER, "max_dist": reach, "walk_speed_multiplier": speed, "sprint_speed_multiplier": speed}]}}



def loot(item, lo=0, hi=1):
    return {"pools": [{"rolls": 1, "entries": [{"type": "item", "name": item, "weight": 1,
                                                 "functions": [{"function": "set_count", "count": {"min": lo, "max": hi}}]}]}]}



def cat():
    c = base(["cat", "moorkatze"], 0.6, 0.7, 10, 0.3, {
        **WALK, **UNHURT,
        "minecraft:nameable": {},
        "minecraft:leashable": {"presets": [{"soft_distance": 4.0, "hard_distance": 6.0, "max_distance": 10.0}]},
        "minecraft:behavior.tempt": {"priority": 3, "speed_multiplier": 1.0, "items": FISH, "within_radius": 12},
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 0.8, "interval": 160},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 8.0, "probability": 0.03},
        "minecraft:behavior.random_look_around": {"priority": 8},
    })
    groups = {
        "mcfs:wild": {**WILD, "minecraft:tameable": {"probability": 0.5, "tame_items": FISH, "tame_event": {"event": "mcfs:on_tame", "target": "self"}}},
        # fed with fish it follows whoever fed it, also up a spiral stair (it catches up by itself)
        "mcfs:tame": {"minecraft:is_tamed": {}, "minecraft:persistent": {},
                      "minecraft:behavior.follow_owner": {"priority": 4, "speed_multiplier": 1.2, "start_distance": 6, "stop_distance": 2, "can_teleport": True}},
        # brought to the hut it stays there
        "mcfs:home": {"minecraft:persistent": {}, "minecraft:home": {"restriction_radius": 9, "restriction_type": "random_movement"}},
    }
    events = {
        "minecraft:entity_spawned": {"add": {"component_groups": ["mcfs:wild"]}},
        "mcfs:on_tame": {"remove": {"component_groups": ["mcfs:wild"]}, "add": {"component_groups": ["mcfs:tame"]}},
        "mcfs:home": {"sequence": [{"remove": {"component_groups": ["mcfs:wild", "mcfs:tame"]}}, {"add": {"component_groups": ["mcfs:home"]}}, {"set_home_position": {}}]},
    }
    return entity("moorkatze", c, groups, events)



def angry(damage, seconds, reach=10, speed=1.2, extra=None):
    """the group a neutral one gets when it was hit: it goes for players until the timer runs out"""
    return {
        **hunts(reach, False),
        "minecraft:attack": {"damage": damage},
        "minecraft:behavior.melee_attack": {"priority": 3, "speed_multiplier": speed, "track_target": True},
        "minecraft:timer": {"looping": False, "time": seconds, "time_down_event": {"event": "mcfs:calm", "target": "self"}},
        "minecraft:variant": {"value": 1},
        **(extra or {}),
    }

CALM = {"mcfs:angry": {"add": {"component_groups": ["mcfs:angry"]}}, "mcfs:calm": {"remove": {"component_groups": ["mcfs:angry"]}}}



def grimm():
    c = base(["cat", "kater_grimm"], 1.0, 1.2, 40, 0.3, {
        **WALK, **hit_event("mcfs:angry"),
        "minecraft:persistent": {},
        "minecraft:nameable": {"always_show": False, "allow_name_tag_renaming": False},
        "minecraft:knockback_resistance": {"value": 0.8},
        "minecraft:home": {"restriction_radius": 10, "restriction_type": "random_movement"},
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 0.7, "interval": 200},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 8.0, "probability": 0.1},
        "minecraft:behavior.random_look_around": {"priority": 8},
    })
    return entity("kater_grimm", c, {"mcfs:angry": angry(2, 10)}, {"minecraft:entity_spawned": {"set_home_position": {}}, **CALM})



def toad(name, hostile):
    c = base(["toad", name], 0.5, 0.45, 6, 0.12, {
        **WALK, **NO_FALL, **WILD,
        "minecraft:navigation.walk": {"can_path_over_water": True, "avoid_water": False, "avoid_damage_blocks": True},
        "minecraft:movement.skip": {},
        "minecraft:movement.basic": None,
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 1.0, "interval": 60},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 6.0, "probability": 0.05},
        "minecraft:behavior.random_look_around": {"priority": 8},
        "minecraft:loot": {"table": "loot_tables/entities/mcfs_moorkroete.json"},
    })
    del c["minecraft:movement.basic"]
    if hostile:   # sits still and spits at who comes close
        c.update({**hunts(6), "minecraft:attack": {"damage": 1, "effect_name": "poison", "effect_duration": 3},
                  "minecraft:behavior.melee_attack": {"priority": 3, "speed_multiplier": 1.2, "track_target": True, "reach_multiplier": 2.0}})
        return entity(name, c, category="monster")
    c["minecraft:spawn_entity"] = {"entities": {"min_wait_time": 240, "max_wait_time": 600, "spawn_sound": "plop", "spawn_item": "slime_ball"}}
    return entity(name, c)



def bull_toad():
    """sits half in a pool and looks like a mossy stone; the script makes it a spring board and lets it spit"""
    c = {
        "minecraft:type_family": {"family": ["mcfs_hexenmoor", "toad", "ochsenunke", "mob"]},
        "minecraft:collision_box": {"width": 1.5, "height": 1.1},
        "minecraft:health": {"value": 40, "max": 40},
        "minecraft:physics": {},
        "minecraft:persistent": {},
        "minecraft:knockback_resistance": {"value": 1.0},
        "minecraft:behavior.float": {"priority": 0},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 8.0, "probability": 0.05},
        **hit_event("mcfs:hit"),
    }
    return entity("ochsenunke", c, events={"mcfs:hit": {}})



def bat(name, hostile):
    c = base(["bat", name], 0.5, 0.9, 6, 0.1, {
        **NO_FALL, **WILD,
        "minecraft:can_fly": {},
        "minecraft:jump.static": {},
        "minecraft:movement.basic": {},
        "minecraft:navigation.float": {"can_path_over_water": True},
        "minecraft:behavior.float": {"priority": 0},
    })
    if hostile:   # swoops down, hits once, rises again
        c.update({**HOVER, **hunts(14), "minecraft:movement": {"value": 0.3}, "minecraft:flying_speed": {"value": 0.3},
                  "minecraft:attack": {"damage": 1},
                  "minecraft:behavior.melee_attack": {"priority": 3, "speed_multiplier": 1.4, "track_target": True, "cooldown_time": 3.0},
                  "minecraft:behavior.random_hover": {"priority": 6, "xz_dist": 8, "y_dist": 6, "y_offset": 2, "interval": 1, "hover_height": {"min": 3, "max": 6}}})
        del c["minecraft:movement.basic"]
        del c["minecraft:navigation.float"]
        return entity(name, c, category="monster")
    c["minecraft:behavior.float_wander"] = {"priority": 2, "float_duration": [0.1, 0.35], "float_wander_has_move_control": False, "random_reselect": True,
                                            "y_offset": -1.0, "use_home_position_restriction": False, "xz_dist": 10, "y_dist": 5}
    return entity(name, c, category="ambient")



def raven():
    c = base(["bird", "rabe"], 0.5, 0.6, 6, 0.4, {
        **NO_FALL, **WILD, **flees(5, 1.4),
        "minecraft:can_fly": {},
        "minecraft:movement.fly": {},
        "minecraft:flying_speed": {"value": 0.4},
        "minecraft:navigation.fly": {"can_path_from_air": True, "can_path_over_water": True},
        "minecraft:behavior.float": {"priority": 0},
        "minecraft:behavior.random_fly": {"priority": 4, "xz_dist": 14, "y_dist": 2, "speed_multiplier": 1.0, "can_land_on_trees": True},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 8.0, "probability": 0.05},
        "minecraft:behavior.random_look_around": {"priority": 8},
        "minecraft:loot": {"table": "loot_tables/entities/mcfs_rabe.json"},
    })
    return entity("rabe", c)



def wisp(name, hostile):
    """the script catches the friendly one for whoever gets close; the false one blinds"""
    c = base(["wisp", name], 0.5, 0.9, 4, 0.22, {
        **HOVER, **UNHURT, **WILD,
        "minecraft:flying_speed": {"value": 0.22},
        "minecraft:behavior.random_hover": {"priority": 6, "xz_dist": 8, "y_dist": 3, "y_offset": -1, "interval": 1, "hover_height": {"min": 1, "max": 2}},
    })
    if not hostile:
        c.update(flees(5, 1.5))
    else:
        c["minecraft:loot"] = {"table": "loot_tables/entities/mcfs_irrwisch.json"}
    return entity(name, c, category="monster" if hostile else "creature")



def sweeper():
    c = base(["kehrbesen"], 0.4, 1.4, 20, 0.22, {
        **WALK, **UNHURT, **flees(2, 1.3),
        "minecraft:persistent": {},
        "minecraft:home": {"restriction_radius": 10, "restriction_type": "random_movement"},
        "minecraft:behavior.random_stroll": {"priority": 5, "speed_multiplier": 1.0, "interval": 20, "xz_dist": 8, "y_dist": 1},
    })
    return entity("kehrbesen", c, events={"minecraft:entity_spawned": {"set_home_position": {}}})



def book():
    c = base(["flatterbuch"], 0.5, 0.6, 20, 0.12, {
        **HOVER, **UNHURT,
        "minecraft:persistent": {},
        "minecraft:flying_speed": {"value": 0.12},
        "minecraft:home": {"restriction_radius": 8, "restriction_type": "random_movement"},
        "minecraft:behavior.random_hover": {"priority": 6, "xz_dist": 6, "y_dist": 3, "y_offset": 0, "interval": 1, "hover_height": {"min": 2, "max": 4}},
    })
    return entity("flatterbuch", c, events={"minecraft:entity_spawned": {"set_home_position": {}}})



def folk(name, family, width, height, stroll=4):
    """stays where the script put it, looks at whoever comes near, cannot be hurt (as the elves of the north pole)"""
    c = base(["witch_folk", *family], width, height, 20, 0.18, {
        **WALK, **UNHURT,
        "minecraft:persistent": {},
        "minecraft:nameable": {"always_show": True, "allow_name_tag_renaming": False},
        "minecraft:home": {"restriction_radius": stroll, "restriction_type": "random_movement"},
        "minecraft:behavior.look_at_player": {"priority": 4, "look_distance": 8.0, "probability": 0.5},
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 0.7, "xz_dist": 3, "y_dist": 1, "interval": 300},
        "minecraft:behavior.random_look_around": {"priority": 8},
    })
    return c



def teacher():
    groups = {f"mcfs:v{n}": {"minecraft:variant": {"value": n}} for n in range(1, 4)}
    events = {"minecraft:entity_spawned": {"set_home_position": {}}}
    events.update({f"mcfs:v{n}": {"add": {"component_groups": [f"mcfs:v{n}"]}} for n in range(1, 4)})
    return entity("hexe", folk("hexe", ["hexe"], 0.6, 2.4), groups, events)



def head_witch():
    return entity("oberhexe", folk("oberhexe", ["oberhexe"], 0.9, 3.4, 3), events={"minecraft:entity_spawned": {"set_home_position": {}}})



def moor_witch():
    """walks the moor alone; who hits her is slowed by the script, and she is gone"""
    c = base(["witch_folk", "moorhexe"], 0.6, 2.4, 20, 0.2, {
        **WALK, **WILD, **hit_event("mcfs:hit"),
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 0.8, "interval": 80, "xz_dist": 12, "y_dist": 3},
        "minecraft:behavior.random_look_around": {"priority": 8},
    })
    return entity("moorhexe", c, events={"mcfs:hit": {}})



def mist_witch():
    """throws potions like the game's witch - slowness and weakness, never poison or harm"""
    c = base(["monster", "nebelhexe"], 0.6, 2.4, 20, 0.25, {
        **WALK, **WILD, **hunts(12),
        "minecraft:behavior.hurt_by_target": {"priority": 1},
        "minecraft:behavior.ranged_attack": {"priority": 3, "attack_interval_min": 3, "attack_interval_max": 4, "attack_radius": 10, "speed_multiplier": 1.0},
        "minecraft:shooter": {"def": "minecraft:splash_potion", "aux_val": 17, "magic": True, "sound": "throw", "power": 0.75, "projectiles": [
            {"def": "minecraft:splash_potion", "aux_val": 34, "chance": 0.4, "filters": {"none_of": [{"subject": "other", "test": "has_mob_effect", "value": "weakness"}]}}]},
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 0.8},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 10.0, "probability": 0.1},
        "minecraft:loot": {"table": "loot_tables/entities/mcfs_nebelhexe.json"},
    })
    return entity("nebelhexe", c, category="monster")



def scarecrow():
    c = {
        "minecraft:type_family": {"family": ["mcfs_hexenmoor", "vogelscheuche", "mob"]},
        "minecraft:collision_box": {"width": 0.7, "height": 2.2},
        "minecraft:health": {"value": 30, "max": 30},
        "minecraft:physics": {},
        "minecraft:persistent": {},
        "minecraft:knockback_resistance": {"value": 1.0},
        "minecraft:behavior.float": {"priority": 0},
        **hit_event("mcfs:angry"),
    }
    awake = angry(1, 20, 16, 1.0, {
        "minecraft:movement": {"value": 0.27}, "minecraft:movement.basic": {}, "minecraft:jump.static": {},
        "minecraft:navigation.walk": {"can_path_over_water": False, "avoid_water": True},
        "minecraft:knockback_resistance": {"value": 0.5}})
    return entity("vogelscheuche", c, {"mcfs:angry": awake}, dict(CALM))



def mandrake():
    c = {
        "minecraft:type_family": {"family": ["mcfs_hexenmoor", "alraune", "mob"]},
        "minecraft:collision_box": {"width": 0.4, "height": 0.4},
        "minecraft:health": {"value": 10, "max": 10},
        "minecraft:physics": {},
        "minecraft:persistent": {},
        "minecraft:behavior.float": {"priority": 0},
        **hit_event("mcfs:pull"),
    }
    planted = {"minecraft:interact": {"interactions": [
        {"on_interact": {"filters": {"test": "has_equipment", "subject": "other", "domain": "hand", "value": "bone_meal"}, "event": "mcfs:soothe"},
         "use_item": True, "swing": True, "spawn_items": {"table": "loot_tables/entities/mcfs_alraune.json"}, "interact_text": "action.interact.feed"},
        {"on_interact": {"filters": {"none_of": [{"test": "has_equipment", "subject": "other", "domain": "hand", "value": "bone_meal"}]}, "event": "mcfs:pull"},
         "swing": True, "interact_text": "action.interact.harvest"}]}}
    running = {
        "minecraft:variant": {"value": 1},
        "minecraft:movement": {"value": 0.38}, "minecraft:movement.basic": {}, "minecraft:jump.static": {},
        "minecraft:navigation.walk": {"can_path_over_water": False, "avoid_water": True},
        **flees(14, 1.2),
        "minecraft:behavior.random_stroll": {"priority": 4, "speed_multiplier": 1.0, "interval": 1, "xz_dist": 10, "y_dist": 2},
        "minecraft:timer": {"looping": False, "time": 12, "time_down_event": {"event": "mcfs:plant", "target": "self"}},
    }
    events = {
        "minecraft:entity_spawned": {"add": {"component_groups": ["mcfs:planted"]}},
        "mcfs:pull": {"remove": {"component_groups": ["mcfs:planted"]}, "add": {"component_groups": ["mcfs:running"]}},
        "mcfs:plant": {"remove": {"component_groups": ["mcfs:running"]}, "add": {"component_groups": ["mcfs:planted"]}},
        "mcfs:soothe": {},
    }
    return entity("alraune", c, {"mcfs:planted": planted, "mcfs:running": running}, events)



def foe(name, width, height, health, speed, damage, reach, effect=None, table=None, extra=None):
    attack = {"damage": damage}
    if effect:
        attack.update({"effect_name": effect[0], "effect_duration": effect[1]})
    c = base(["monster", name], width, height, health, speed, {
        **WALK, **WILD, **hunts(reach),
        "minecraft:attack": attack,
        "minecraft:behavior.hurt_by_target": {"priority": 1},
        "minecraft:behavior.melee_attack": {"priority": 3, "speed_multiplier": 1.2, "track_target": True},
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 0.8},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 8.0, "probability": 0.05},
        "minecraft:behavior.random_look_around": {"priority": 8},
        **(extra or {}),
    })
    if table:
        c["minecraft:loot"] = {"table": f"loot_tables/entities/mcfs_{table}.json"}
    return entity(name, c, category="monster")



def thing():
    """what lies around for the story: a moor herb, a flight ring"""
    return entity("hm_fund", {
        "minecraft:type_family": {"family": ["mcfs_hexenmoor_fund", "inanimate"]},
        "minecraft:collision_box": {"width": 0.6, "height": 0.9},
        "minecraft:health": {"value": 20, "max": 20},
        **UNHURT,
        "minecraft:persistent": {},
        "minecraft:physics": {"has_gravity": False, "has_collision": False},
        "minecraft:knockback_resistance": {"value": 1.0}},
        {"mcfs:ring": {"minecraft:variant": {"value": 1}, "minecraft:collision_box": {"width": 0.2, "height": 0.2}}},
        {"mcfs:ring": {"add": {"component_groups": ["mcfs:ring"]}}}, category="misc")



def riding_broom():
    """Flies where its rider looks, the jump key rises (the flight of the north pole's reindeer, taken from the
    happy ghast). The script puts it under whoever uses the broom and takes it away when they get off."""
    c = {
        "minecraft:type_family": {"family": ["mcfs_hexenmoor", "hexenbesen", "inanimate"]},
        "minecraft:collision_box": {"width": 0.8, "height": 0.6},
        "minecraft:health": {"value": 20, "max": 20},
        **UNHURT,
        "minecraft:physics": {"has_gravity": False},
        "minecraft:can_fly": {},
        "minecraft:navigation.float": {"can_path_over_water": True},
        "minecraft:movement": {"value": 0.06},
        "minecraft:flying_speed": {"value": 0.06},
        "minecraft:free_camera_controlled": {"strafe_speed_modifier": 1.0, "backwards_movement_modifier": 0.5},
        "minecraft:vertical_movement_action": {"vertical_velocity": 0.5},
        "minecraft:is_tamed": {},
        "minecraft:behavior.player_ride_tamed": {"priority": 1},
        "minecraft:rideable": {"seat_count": 1, "family_types": ["player"], "interact_text": "action.interact.ride.horse",
                               "on_rider_exit_event": "mcfs:left", "seats": [{"position": [0.0, 0.55, 0.1]}]},
    }
    groups = {"mcfs:practice": {"minecraft:variant": {"value": 1}}, "mcfs:gone": {"minecraft:instant_despawn": {}}}
    events = {"mcfs:practice": {"add": {"component_groups": ["mcfs:practice"]}},
              "mcfs:left": {"add": {"component_groups": ["mcfs:gone"]}}}
    return entity("hexenbesen", c, groups, events, category="misc")



def behaviors():
    out = {
        "moorkatze": cat(), "kater_grimm": grimm(),
        "moorkroete": toad("moorkroete", False), "giftkroete": toad("giftkroete", True), "ochsenunke": bull_toad(),
        "moorfledermaus": bat("moorfledermaus", False), "blutfledermaus": bat("blutfledermaus", True),
        "rabe": raven(), "irrlicht": wisp("irrlicht", False), "irrwisch": wisp("irrwisch", True),
        "kehrbesen": sweeper(), "flatterbuch": book(),
        "hexe": teacher(), "oberhexe": head_witch(), "moorhexe": moor_witch(), "nebelhexe": mist_witch(),
        "vogelscheuche": scarecrow(), "alraune": mandrake(),
        "moorschrat": foe("moorschrat", 0.9, 1.3, 16, 0.14, 1, 9, effect=("slowness", 5), table="moorschrat",
                          extra={"minecraft:knockback_resistance": {"value": 0.6}}),
        "dornling": foe("dornling", 0.45, 0.6, 4, 0.36, 1, 10, table="dornling"),
        # the shadow cat: one hit, and the script lets it go up in smoke
        "schattenkatze": foe("schattenkatze", 0.6, 0.7, 2, 0.34, 1, 12,
                             extra={"minecraft:behavior.leap_at_target": {"priority": 3, "yd": 0.4, "must_be_on_ground": True}, **NO_FALL}),
        "hm_fund": thing(), "hexenbesen": riding_broom(),
    }
    return out

LOOT = {
    "moorkroete": loot("minecraft:slime_ball", 0, 1), "rabe": loot("minecraft:feather", 0, 2),
    "moorschrat": loot("minecraft:clay_ball", 1, 3), "dornling": loot("minecraft:sweet_berries", 0, 2),
    "irrwisch": loot("minecraft:glowstone_dust", 0, 1), "alraune": loot("minecraft:glow_berries", 1, 2),
    "nebelhexe": {"pools": [{"rolls": 1, "entries": [{"type": "item", "name": "minecraft:glass_bottle", "weight": 9},
                                                      {"type": "item", "name": "mcfs:modriger_sud", "weight": 1}]}]},
}


# ---------------------------------------------------------------- client side
SWING = "Math.cos(query.modified_distance_moved * 38.17) * 35.0 * Math.min(1.0, query.modified_move_speed * 2.5)"
STEP = "Math.cos(query.modified_distance_moved * 60.0) * 40.0 * Math.min(1.0, query.modified_move_speed * 4.0)"
FLAP = "Math.sin(query.life_time * 900.0) * 42.0"
LOOK = {"head": {"rotation": ["query.target_x_rotation", "query.target_y_rotation", 0]}}
MOVES = "Math.min(1.0, query.modified_move_speed * 4.0)"
ANIMATIONS = {"format_version": "1.8.0", "animations": {
    "animation.mcfs.hm.walk4": {"loop": True, "bones": {
        "leg0": {"rotation": [SWING, 0, 0]}, "leg1": {"rotation": [f"-({SWING})", 0, 0]},
        "leg2": {"rotation": [f"-({SWING})", 0, 0]}, "leg3": {"rotation": [SWING, 0, 0]}}},
    "animation.mcfs.hm.walk2": {"loop": True, "bones": {
        "leg0": {"rotation": [STEP, 0, 0]}, "leg1": {"rotation": [f"-({STEP})", 0, 0]},
        "arm0": {"rotation": [f"-({STEP}) * 0.6", 0, 0]}, "arm1": {"rotation": [f"({STEP}) * 0.3", 0, 0]}}},
    "animation.mcfs.hm.look": {"loop": True, "bones": LOOK},
    "animation.mcfs.hm.tail": {"loop": True, "bones": {"tail": {"rotation": ["-18.0 + Math.sin(query.life_time * 90.0) * 10.0", "Math.sin(query.life_time * 140.0) * 18.0", 0]}}},
    "animation.mcfs.hm.hop": {"loop": True, "bones": {
        "body": {"position": [0, f"Math.abs(Math.sin(query.modified_distance_moved * 120.0)) * 2.5 * {MOVES}", 0]},
        "throat": {"scale": ["1.0 + Math.max(0.0, Math.sin(query.life_time * 200.0)) * 0.5", "1.0 + Math.max(0.0, Math.sin(query.life_time * 200.0)) * 0.6", "1.0 + Math.max(0.0, Math.sin(query.life_time * 200.0)) * 1.2"]}}},
    "animation.mcfs.hm.flap": {"loop": True, "bones": {
        "wing_l": {"rotation": [0, 0, f"{FLAP}"]}, "wing_r": {"rotation": [0, 0, f"-({FLAP})"]},
        "body": {"position": [0, "Math.sin(query.life_time * 900.0) * -0.8", 0]}}},
    "animation.mcfs.hm.bird": {"loop": True, "bones": {
        "wing_l": {"rotation": [0, 0, f"query.is_on_ground ? 0.0 : -50.0 + {FLAP}"]}, "wing_r": {"rotation": [0, 0, f"query.is_on_ground ? 0.0 : 50.0 - ({FLAP})"]},
        "head": {"rotation": [0, 0, "Math.sin(query.life_time * 40.0) > 0.7 ? 22.0 : 0.0"]},
        "leg0": {"rotation": [f"query.is_on_ground ? {STEP} : 50.0", 0, 0]}, "leg1": {"rotation": [f"query.is_on_ground ? -({STEP}) : 50.0", 0, 0]}}},
    "animation.mcfs.hm.float": {"loop": True, "bones": {
        "body": {"position": [0, "Math.sin(query.life_time * 160.0) * 1.5", 0], "rotation": [0, "Math.sin(query.life_time * 70.0) * 20.0", 0],
                 "scale": ["1.0 + Math.sin(query.life_time * 500.0) * 0.06", "1.0 + Math.sin(query.life_time * 430.0) * 0.1", "1.0 + Math.sin(query.life_time * 500.0) * 0.06"]}}},
    "animation.mcfs.hm.book": {"loop": True, "bones": {
        "cover_l": {"rotation": [0, 0, "20.0 + Math.sin(query.life_time * 500.0) * 35.0"]}, "cover_r": {"rotation": [0, 0, "-20.0 - Math.sin(query.life_time * 500.0) * 35.0"]},
        "body": {"position": [0, "Math.sin(query.life_time * 500.0) * -1.0", 0]}}},
    "animation.mcfs.hm.sweep": {"loop": True, "bones": {
        "stick": {"rotation": ["Math.sin(query.life_time * 360.0) * 14.0", 0, "Math.cos(query.life_time * 360.0) * 10.0"]},
        "bristles": {"rotation": ["Math.sin(query.life_time * 360.0) * -24.0", 0, 0]}}},
    "animation.mcfs.hm.scare": {"loop": True, "bones": {
        "root": {"position": [0, f"query.variant == 1 ? Math.abs(Math.sin(query.life_time * 400.0)) * 3.0 : 0.0", 0],
                 "rotation": [0, 0, "query.variant == 1 ? Math.sin(query.life_time * 400.0) * 8.0 : 0.0"]},
        "arm0": {"rotation": [0, 0, "query.variant == 1 ? Math.sin(query.life_time * 500.0) * 25.0 : 6.0"]},
        "arm1": {"rotation": [0, 0, "query.variant == 1 ? Math.sin(query.life_time * 500.0) * 25.0 : -6.0"]}}},
    "animation.mcfs.hm.mandrake": {"loop": True, "bones": {
        "root": {"position": [0, "query.variant == 1 ? 0.0 : -7.5", 0]},
        "arm0": {"rotation": [0, 0, "query.variant == 1 ? Math.sin(query.life_time * 900.0) * 50.0 : 0.0"]},
        "arm1": {"rotation": [0, 0, "query.variant == 1 ? Math.sin(query.life_time * 900.0) * -50.0 : 0.0"]},
        "leaves": {"rotation": [0, "Math.sin(query.life_time * 60.0) * 8.0", 0]}}},
    "animation.mcfs.hm.lump": {"loop": True, "bones": {
        "arm0": {"rotation": [f"({STEP}) * 0.6", 0, 0]}, "arm1": {"rotation": [f"-({STEP}) * 0.6", 0, 0]},
        "body": {"scale": [1.0, "1.0 + Math.sin(query.life_time * 120.0) * 0.04", 1.0]}}},
    "animation.mcfs.hm.turn": {"loop": True, "bones": {
        "root": {"rotation": [0, "query.variant == 1 ? 0.0 : query.life_time * 50.0", 0], "position": [0, "Math.sin(query.life_time * 120.0) * 1.2", 0]}}},
    "animation.mcfs.hm.ride": {"loop": True, "bones": {
        "body": {"position": [0, "Math.sin(query.life_time * 200.0) * 0.6", 0], "rotation": ["Math.sin(query.life_time * 130.0) * 2.0", 0, 0]}}},
}}



def controller(name, skins, shapes=None):
    c = {"geometry": "Geometry.default", "materials": [{"*": "Material.default"}], "textures": ["Texture.default"]}
    if len(skins) > 1:
        c["arrays"] = {"textures": {"Array.skins": [f"Texture.{s}" for s in skins]}}
        c["textures"] = ["Array.skins[query.variant]"]
    if shapes:
        c["arrays"]["geometries"] = {"Array.shapes": [f"Geometry.{s}" for s in shapes]}
        c["geometry"] = "Array.shapes[query.variant]"
    return {f"controller.render.mcfs_hm_{name}": c}



def client(name, geometry, skins, animations, scale=None, shapes=None):
    """skins: {key: texture file}; the first one is the default"""
    desc = {
        "identifier": f"mcfs:{name}",
        "materials": {"default": MATERIAL},
        "textures": {k: f"textures/entity/mcfs_{v}" for k, v in skins.items()},
        "geometry": shapes or {"default": f"geometry.mcfs.{geometry}"},
        "animations": {a: f"animation.mcfs.hm.{a}" for a in animations},
        "scripts": {"animate": list(animations)},
        "render_controllers": [f"controller.render.mcfs_hm_{name}"],
    }
    if scale:
        desc["scripts"]["scale"] = str(scale)
    return {"format_version": "1.10.0", "minecraft:client_entity": {"description": desc}}

# name: (geometry, {skin key: texture}, animations, scale, {model variants})
CLIENTS = {
    "moorkatze": ("moorkatze", {"default": "moorkatze"}, ["walk4", "look", "tail"], None),
    "kater_grimm": ("moorkatze", {"default": "kater_grimm"}, ["walk4", "look", "tail"], 1.9),
    "schattenkatze": ("moorkatze", {"default": "schattenkatze"}, ["walk4", "look", "tail"], 1.1),
    "moorkroete": ("moorkroete", {"default": "moorkroete"}, ["hop"], None),
    "giftkroete": ("moorkroete", {"default": "giftkroete"}, ["hop"], None),
    "ochsenunke": ("moorkroete", {"default": "ochsenunke"}, ["hop"], 3.4),
    "moorfledermaus": ("moorfledermaus", {"default": "moorfledermaus"}, ["flap"], 1.2),
    "blutfledermaus": ("moorfledermaus", {"default": "blutfledermaus"}, ["flap"], 1.2),
    "rabe": ("rabe", {"default": "rabe"}, ["bird"], 1.2),
    "irrlicht": ("irrlicht", {"default": "irrlicht"}, ["float"], None),
    "irrwisch": ("irrlicht", {"default": "irrwisch"}, ["float"], None),
    "kehrbesen": ("kehrbesen", {"default": "kehrbesen"}, ["sweep"], None),
    "flatterbuch": ("flatterbuch", {"default": "flatterbuch"}, ["book"], 1.3),
    "hexe": ("hexe", {"default": "hexe_salbei", "brodel": "hexe_brodel", "mau": "hexe_mau", "reisig": "hexe_reisig"}, ["walk2", "look"], None),
    "oberhexe": ("oberhexe", {"default": "oberhexe"}, ["walk2", "look"], 1.3),
    "moorhexe": ("moorhexe", {"default": "moorhexe"}, ["walk2", "look"], 0.9),
    "nebelhexe": ("hexe", {"default": "nebelhexe"}, ["walk2", "look"], None),
    "vogelscheuche": ("vogelscheuche", {"default": "vogelscheuche", "awake": "vogelscheuche_wach"}, ["scare", "look"], None),
    "alraune": ("alraune", {"default": "alraune"}, ["mandrake", "walk2"], None),
    "moorschrat": ("moorschrat", {"default": "moorschrat"}, ["lump", "look"], None),
    "dornling": ("dornling", {"default": "dornling"}, ["walk4"], None),
    "hexenbesen": ("hexenbesen", {"default": "hexenbesen", "practice": "uebungsbesen"}, ["ride"], None),
}
NAMES = {
    "moorkatze": ("Schwarze Katze", "Black Cat"), "kater_grimm": ("Kater Grimm", "Grimm the Tomcat"), "schattenkatze": ("Schattenkatze", "Shadow Cat"),
    "moorkroete": ("Moorkröte", "Moor Toad"), "giftkroete": ("Giftkröte", "Poison Toad"), "ochsenunke": ("Ochsenunke", "Bull Toad"),
    "moorfledermaus": ("Moorfledermaus", "Moor Bat"), "blutfledermaus": ("Blutfledermaus", "Blood Bat"), "rabe": ("Rabe", "Raven"),
    "irrlicht": ("Irrlicht", "Will-o'-the-Wisp"), "irrwisch": ("Irrwisch", "False Wisp"), "kehrbesen": ("Kehrbesen", "Sweeping Broom"),
    "flatterbuch": ("Flatterbuch", "Fluttering Book"), "hexe": ("Hexe", "Witch"), "oberhexe": ("Oberhexe Griselda", "Head Witch Griselda"),
    "moorhexe": ("Moorhexe", "Moor Witch"), "nebelhexe": ("Nebelhexe", "Mist Witch"), "vogelscheuche": ("Vogelscheuche", "Scarecrow"),
    "alraune": ("Alraune", "Mandrake"), "moorschrat": ("Moorschrat", "Bog Lump"), "dornling": ("Dornling", "Thornling"),
    "hm_fund": ("Fundstück", "Find"), "hexenbesen": ("Hexenbesen", "Witch's Broom"),
}
ITEM_NAMES = {BROOM: ("Hexenbesen", "Witch's Broom"), PRACTICE: ("Übungsbesen", "Practice Broom"), HAT: ("Hexenhut", "Witch's Hat")}
# Sounds of the game for those that resemble one of its animals.
SOUNDS = {
    "moorkatze": {"ambient": "mob.cat.meow", "hurt": "mob.cat.hit"}, "kater_grimm": {"ambient": "mob.cat.purr", "hurt": "mob.cat.hiss"},
    "schattenkatze": {"ambient": "mob.cat.hiss", "hurt": "mob.cat.hit", "death": "mob.cat.hit"},
    "moorkroete": {"ambient": "mob.frog.ambient", "hurt": "mob.frog.hurt", "death": "mob.frog.death"},
    "giftkroete": {"ambient": "mob.frog.ambient", "hurt": "mob.frog.hurt", "death": "mob.frog.death"},
    "ochsenunke": {"ambient": "mob.frog.ambient"},
    "moorfledermaus": {"ambient": "mob.bat.idle", "hurt": "mob.bat.hurt", "death": "mob.bat.death"},
    "blutfledermaus": {"ambient": "mob.bat.idle", "hurt": "mob.bat.hurt", "death": "mob.bat.death"},
    "rabe": {"ambient": "mob.parrot.idle", "hurt": "mob.parrot.hurt", "death": "mob.parrot.death"},
    "moorhexe": {"ambient": "mob.witch.ambient"}, "nebelhexe": {"ambient": "mob.witch.ambient", "hurt": "mob.witch.hurt", "death": "mob.witch.death"},
    "hexe": {"ambient": "mob.witch.ambient"}, "oberhexe": {"ambient": "mob.witch.ambient"},
}
BROOM_ICON = """
..............Ss
.............SsS
............SsSs
...........BSsS.
..........hBSs..
.........hhB....
........hh......
.......hh.......
......hh........
.....hh.........
....hh..........
...hh...........
..hh............
.hh.............
hh..............
h...............
"""
HAT_ICON = """
................
.........vv.....
........vvvV....
.......vvvV.V...
.......vvvV.....
......vvvvV.....
......vvvvVV....
.....vvvvvVV....
.....vvvvvVV....
....ooooGGoo....
....ooooGGoo....
..vvvvvvvvVVVV..
.vvvvvvvvvvVVVV.
vvvvvvvvvvvvVVVV
.VVVVVVVVVVVVVV.
................
"""



def icon(rows, colours):
    lines = [r for r in rows.strip("\n").split("\n")]
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(lines):
        for x, ch in enumerate(row):
            if ch in colours:
                img.putpixel((x, y), (*colours[ch], 255))
    return img



def items():
    use = {"minecraft:max_stack_size": 1, "minecraft:hand_equipped": True}
    return {
        "hexenbesen": {"format_version": "1.21.50", "minecraft:item": {
            "description": {"identifier": BROOM, "menu_category": {"category": "none"}},
            "components": {"minecraft:icon": "mcfs_hexenbesen", "minecraft:display_name": {"value": "Hexenbesen"}, "minecraft:glint": True, **use}}},
        "uebungsbesen": {"format_version": "1.21.50", "minecraft:item": {
            "description": {"identifier": PRACTICE, "menu_category": {"category": "none"}},
            "components": {"minecraft:icon": "mcfs_uebungsbesen", "minecraft:display_name": {"value": "Übungsbesen"}, **use}}},
        "hexenhut": {"format_version": "1.21.50", "minecraft:item": {
            "description": {"identifier": HAT, "menu_category": {"category": "none"}},
            "components": {"minecraft:icon": "mcfs_hexenhut", "minecraft:display_name": {"value": "Hexenhut"}, "minecraft:max_stack_size": 1,
                           "minecraft:wearable": {"slot": "slot.armor.head", "protection": 1},
                           "minecraft:enchantable": {"slot": "armor_head", "value": 15}}}},
    }

HAT_ATTACHABLE = {"format_version": "1.10.0", "minecraft:attachable": {"description": {
    "identifier": HAT,
    "materials": {"default": "armor", "enchanted": "armor_enchanted"},
    "textures": {"default": "textures/models/armor/mcfs_hexenhut", "enchanted": "textures/misc/enchanted_actor_glint"},
    "geometry": {"default": "geometry.mcfs_hexenhut"},
    "scripts": {"parent_setup": "variable.helmet_layer_visible = 0.0;"},
    "render_controllers": ["controller.render.armor"]}}}



# ---------------------------------------------------------------- writing


def write_all(bp: Path, rp: Path, dump, preview: Path | None):
    """Returns (item textures, german lines, english lines) for the caller's tables."""
    for name, data in behaviors().items():
        dump(bp / "entities" / f"mcfs_{name}.json", data)
    for name, data in LOOT.items():
        dump(bp / "loot_tables" / "entities" / f"mcfs_{name}.json", data)
    for name, data in items().items():
        dump(bp / "items" / f"{name}.json", data)
    textures = rp / "textures" / "entity"
    textures.mkdir(parents=True, exist_ok=True)
    pictures = {}
    def model(m: Model, file: str, geometry: str | None = None):
        geo, img = m.build()
        if geometry:
            dump(rp / "models" / "entity" / f"mcfs_{geometry}.geo.json", geo)
        img.save(textures / f"mcfs_{file}.png")
        pictures[file] = (geo, img)
    model(cat_model("black"), "moorkatze", "moorkatze")
    model(cat_model("grimm"), "kater_grimm")
    model(cat_model("shadow"), "schattenkatze")
    model(toad_model("moor"), "moorkroete", "moorkroete")
    model(toad_model("unke"), "ochsenunke")
    model(toad_model("gift"), "giftkroete")
    model(bat_model("moor"), "moorfledermaus", "moorfledermaus")
    model(bat_model("blut"), "blutfledermaus")
    model(raven_model(), "rabe", "rabe")
    model(wisp_model("licht"), "irrlicht", "irrlicht")
    model(wisp_model("wisch"), "irrwisch")
    model(broom_model("kehrbesen", "sweep"), "kehrbesen", "kehrbesen")
    model(broom_model("hexenbesen", "own"), "hexenbesen", "hexenbesen")
    model(broom_model("hexenbesen", "practice"), "uebungsbesen")
    model(book_model(), "flatterbuch", "flatterbuch")
    for n, kind in enumerate(WITCHES):
        model(witch_model("hexe", kind), f"hexe_{kind}", "hexe" if n == 0 else None)
    model(witch_model("hexe", "nebel"), "nebelhexe")
    model(witch_model("moorhexe", "moor"), "moorhexe", "moorhexe")
    model(head_witch_model(), "oberhexe", "oberhexe")
    model(scarecrow_model(False), "vogelscheuche", "vogelscheuche")
    model(scarecrow_model(True), "vogelscheuche_wach")
    model(mandrake_model(), "alraune", "alraune")
    model(bog_lump_model(), "moorschrat", "moorschrat")
    model(thornling_model(), "dornling", "dornling")
    model(herb_model(), "hm_kraut", "hm_kraut")
    model(ring_model(), "hm_ring", "hm_ring")
    controllers = {}
    for name, (geometry, skins, animations, scale) in CLIENTS.items():
        dump(rp / "entity" / f"mcfs_{name}.entity.json", client(name, geometry, skins, animations, scale))
        controllers.update(controller(name, list(skins)))
    dump(rp / "entity" / "mcfs_hm_fund.entity.json", client(
        "hm_fund", "", {"kraut": "hm_kraut", "ring": "hm_ring"}, ["turn"],
        shapes={"kraut": "geometry.mcfs.hm_kraut", "ring": "geometry.mcfs.hm_ring"}))
    controllers.update(controller("hm_fund", ["kraut", "ring"], ["kraut", "ring"]))
    dump(rp / "render_controllers" / "mcfs_hexenmoor.render_controllers.json", {"format_version": "1.8.0", "render_controllers": controllers})
    dump(rp / "animations" / "mcfs_hexenmoor.animation.json", ANIMATIONS)
    dump(rp / "sounds.json", {"entity_sounds": {"entities": {
        f"mcfs:{name}": {"volume": 0.8, "pitch": [0.7, 0.9] if name in ("kater_grimm", "ochsenunke", "oberhexe") else [0.9, 1.2], "events": events}
        for name, events in SOUNDS.items()}}})
    # the hat on the head
    geo, img = hat_model().build()
    geo["minecraft:geometry"][0]["description"]["identifier"] = "geometry.mcfs_hexenhut"
    dump(rp / "models" / "entity" / "mcfs_hexenhut.geo.json", geo)
    (rp / "textures" / "models" / "armor").mkdir(parents=True, exist_ok=True)
    img.save(rp / "textures" / "models" / "armor" / "mcfs_hexenhut.png")
    pictures["hexenhut"] = (geo, img)
    dump(rp / "attachables" / "mcfs_hexenhut.json", HAT_ATTACHABLE)
    icons = {
        "hexenbesen": icon(BROOM_ICON, {"h": (60, 40, 70), "B": (190, 140, 255), "S": (214, 178, 96), "s": (168, 132, 62)}),
        "uebungsbesen": icon(BROOM_ICON, {"h": (92, 64, 40), "B": (150, 40, 60), "S": (214, 178, 96), "s": (168, 132, 62)}),
        "hexenhut": icon(HAT_ICON, {"v": (78, 50, 120), "V": (48, 30, 80), "o": (232, 146, 58), "G": (255, 214, 90)}),
    }
    (rp / "textures" / "items").mkdir(parents=True, exist_ok=True)
    for name, img in icons.items():
        img.save(rp / "textures" / "items" / f"mcfs_{name}.png")
    if preview:
        preview.mkdir(parents=True, exist_ok=True)
        for file, (geo, img) in pictures.items():
            picture_of(geo, img).save(preview / f"modell_{file}.png")
        for name, img in icons.items():
            img.resize((128, 128), Image.NEAREST).save(preview / f"{name}.png")
    de = [f"entity.mcfs:{n}.name={d}" for n, (d, _) in NAMES.items()] + [f"item.{i}={d}" for i, (d, _) in ITEM_NAMES.items()]
    en = [f"entity.mcfs:{n}.name={e}" for n, (_, e) in NAMES.items()] + [f"item.{i}={e}" for i, (_, e) in ITEM_NAMES.items()]
    item_textures = {f"mcfs_{name}": {"textures": f"textures/items/mcfs_{name}"} for name in icons}
    return item_textures, de, en
