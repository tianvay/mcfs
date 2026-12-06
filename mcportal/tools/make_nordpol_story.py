"""The parts of the north pole's story (stage 3): the things that lie around to be found (wish letters, presents,
the star), Santa Claus, and the reward - Santa's trousers ("Weihnachtsmannhose").

Not run on its own: tools/make_nordpol.py calls write() and merges NAMES_DE / NAMES_EN / ITEM_TEXTURES into the
files it writes itself.

  mcfs:fund             one creature with three looks (variant 0 letter, 1 present, 2 star). It stands still, turns
                        slowly and cannot be hurt; the script puts one where something is to be found and takes it
                        away when a player walks up to it.
  mcfs:weihnachtsmann   stands at the great tree once the star is back on it.
  mcfs:weihnachtshose   worn on the legs; what it does is the script's business (scripts/quest.js).
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

from make_sky_fauna import LIGHT, Model, clamp, with_marks

HOSE = "mcfs:weihnachtshose"
RED, RED_D, FUR, BLACK, GOLD, GOLD_L = (186, 40, 46), (140, 26, 34), (246, 244, 238), (36, 30, 30), (244, 200, 76), (255, 240, 170)
SKIN, ROSY, PAPER, INK = (244, 204, 170), (236, 150, 140), (250, 244, 226), (150, 130, 100)
GREEN = (40, 128, 70)

NAMES_DE = ("item.mcfs:weihnachtshose=Weihnachtsmannhose\n"
            "entity.mcfs:fund.name=Fundstück\n"
            "entity.mcfs:weihnachtsmann.name=Weihnachtsmann\n")
NAMES_EN = ("item.mcfs:weihnachtshose=Santa's Trousers\n"
            "entity.mcfs:fund.name=Find\n"
            "entity.mcfs:weihnachtsmann.name=Santa Claus\n")
ITEM_TEXTURES = {"mcfs_weihnachtshose": {"textures": "textures/items/mcfs_weihnachtshose"}}


def flat(colour, grain=2):
    def paint(face, i, j, w, h, rnd):
        f, n = LIGHT[face], rnd.randint(-grain, grain)
        return (clamp(colour[0] * f + n), clamp(colour[1] * f + n), clamp(colour[2] * f + n), 255)
    return paint


def glow(colour):
    """as bright on every side: the star shines"""
    def paint(face, i, j, w, h, rnd):
        c = GOLD_L if (i + j) % 3 == 0 else colour
        return (*c, 255)
    return paint


# ---------------------------------------------------------------- what lies around

def fund():
    groups = {"mcfs:gift": {"minecraft:variant": {"value": 1}}, "mcfs:star": {"minecraft:variant": {"value": 2}}}
    return {"format_version": "1.26.30", "minecraft:entity": {
        "description": {"identifier": "mcfs:fund", "spawn_category": "misc", "is_spawnable": False, "is_summonable": True},
        "components": {
            "minecraft:type_family": {"family": ["mcfs_nordpol_fund", "inanimate"]},
            "minecraft:collision_box": {"width": 0.6, "height": 0.9},
            "minecraft:health": {"value": 20, "max": 20},
            "minecraft:damage_sensor": {"triggers": [{"cause": "all", "deals_damage": "no"}]},
            "minecraft:persistent": {},
            "minecraft:physics": {},
            "minecraft:knockback_resistance": {"value": 1.0}},
        "component_groups": groups,
        "events": {"mcfs:gift": {"add": {"component_groups": ["mcfs:gift"]}},
                   "mcfs:star": {"add": {"component_groups": ["mcfs:star"]}}}}}


def letter_model() -> Model:
    """an envelope standing on its edge, floating at the height of a hand: a rim in red and green like air mail (white
    paper alone is lost in the snow), a red seal on both sides"""
    m = Model("fund_brief", (64, 32), 1, 1)
    w, h = 12, 9
    marks = {}
    for f in ("north", "south"):
        for i in range(w):
            for j in range(h):
                if i in (0, w - 1) or j in (0, h - 1):
                    marks[(f, i, j)] = RED if ((i + j) // 2) % 2 == 0 else GREEN
        marks.update({(f, i, j): RED for i in (5, 6) for j in (4, 5)})                  # the seal
        marks.update({(f, i, 2): INK for i in (2, 3, 4, 7, 8, 9)})                      # the address
    rim = {(f, i, j): RED for f in ("up", "down") for i in range(w) for j in range(1)}
    rim.update({(f, i, j): RED for f in ("east", "west") for i in range(1) for j in range(h)})
    m.bone("root", [0, 0, 0])
    m.cube("root", [-6, 9, -0.5], [w, h, 1], with_marks(flat(PAPER), {**marks, **rim}))
    return m


def gift_model() -> Model:
    """a red parcel with a golden ribbon and a bow"""
    m = Model("fund_paket", (64, 32), 1, 1)

    def wrap(face, i, j, w, h, rnd):
        ribbon = i in (w // 2 - 1, w // 2) or (face not in ("up", "down") and False) or (face in ("up", "down") and j in (h // 2 - 1, h // 2))
        c = GOLD if ribbon else (RED if (i + j) % 4 else RED_D)
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    m.bone("root", [0, 0, 0])
    m.cube("root", [-4, 3, -4], [8, 7, 8], wrap)
    m.cube("root", [-3, 9.5, -1], [2, 2, 2], flat(GOLD))     # the bow: two loops, sunk half a pixel into the lid
    m.cube("root", [1, 9.5, -1], [2, 2, 2], flat(GOLD))
    return m


def star_model() -> Model:
    """a golden star: a cross of two bars and a thick middle, each a little deeper than the other"""
    m = Model("fund_stern", (64, 32), 1, 1)
    m.bone("root", [0, 0, 0])
    m.cube("root", [-1, 3, -1], [2, 12, 2], glow(GOLD))
    m.cube("root", [-6, 8, -0.5], [12, 2, 1], glow(GOLD))
    m.cube("root", [-3, 6, -1.5], [6, 6, 3], glow(GOLD))
    return m


FUND_ANIMATIONS = {"format_version": "1.8.0", "animations": {"animation.mcfs.fund.turn": {"loop": True, "bones": {
    "root": {"rotation": [0, "query.life_time * 50.0", 0], "position": [0, "Math.sin(query.life_time * 120.0) * 1.2", 0]}}}}}
FUND_RENDER = {"format_version": "1.8.0", "render_controllers": {"controller.render.mcfs_fund": {
    "arrays": {"textures": {"Array.skins": ["Texture.brief", "Texture.paket", "Texture.stern"]},
               "geometries": {"Array.shapes": ["Geometry.brief", "Geometry.paket", "Geometry.stern"]}},
    "geometry": "Array.shapes[query.variant]", "materials": [{"*": "Material.default"}], "textures": ["Array.skins[query.variant]"]}}}
FUND_CLIENT = {"format_version": "1.10.0", "minecraft:client_entity": {"description": {
    "identifier": "mcfs:fund",
    "materials": {"default": "entity_alphatest"},
    "textures": {"brief": "textures/entity/mcfs_fund_brief", "paket": "textures/entity/mcfs_fund_paket", "stern": "textures/entity/mcfs_fund_stern"},
    "geometry": {"brief": "geometry.mcfs.fund_brief", "paket": "geometry.mcfs.fund_paket", "stern": "geometry.mcfs.fund_stern"},
    "animations": {"turn": "animation.mcfs.fund.turn"},
    "scripts": {"animate": ["turn"]},
    "render_controllers": ["controller.render.mcfs_fund"]}}}


# ---------------------------------------------------------------- Santa Claus

def santa(elf: dict) -> dict:
    """behaves like an elf (the same file with another name and size), only taller"""
    ent = elf["minecraft:entity"]
    ent["description"]["identifier"] = "mcfs:weihnachtsmann"
    comps = ent["components"]
    comps["minecraft:type_family"] = {"family": ["mcfs_nordpol_folk", "santa", "mob"]}
    comps["minecraft:collision_box"] = {"width": 0.8, "height": 2.1}
    comps["minecraft:home"] = {"restriction_radius": 3, "restriction_type": "random_movement"}
    ent["component_groups"] = {}
    ent["events"] = {"minecraft:entity_spawned": {"set_home_position": {}}}
    return elf


def santa_model() -> Model:
    """Two blocks tall: red coat with fur rim and a black belt, white beard, red cap with a fur brim and a bobble.
    Bones as the elf's (body, head, arm0, arm1, leg0, leg1), so the elf's movements fit."""
    m = Model("weihnachtsmann", (64, 64), 2, 3)

    def coat(face, i, j, w, h, rnd):
        c = RED
        if face not in ("up", "down"):
            if j >= h - 2:
                c = FUR
            elif j == h - 5:
                c = GOLD if face == "north" and i in (w // 2 - 1, w // 2) else BLACK
            elif face == "north" and i in (w // 2 - 1, w // 2):
                c = FUR                                               # the fur seam down the front
        f, n = LIGHT[face], rnd.randint(-3, 3)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)

    def sleeve(face, i, j, w, h, rnd):
        c = SKIN if j == h - 1 and face not in ("up",) else FUR if j >= h - 3 and face not in ("up", "down") else RED
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)

    def leg(face, i, j, w, h, rnd):
        c = BLACK if j >= h - 3 or face == "down" else RED
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)

    def face_paint(face, i, j, w, h, rnd):
        c = SKIN
        if face == "north":
            if j >= 5 or (j == 4 and i not in (3, 4)):
                c = FUR                                               # beard and moustache
            elif j == 2 and i in (2, 5):
                c = BLACK
            elif j == 3 and i in (1, 6):
                c = ROSY
            elif j == 3 and i in (3, 4):
                c = (226, 150, 130)
        elif face in ("east", "west", "south") and j >= 4:
            c = FUR
        f, n = LIGHT[face], rnd.randint(-2, 2)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)

    m.bone("body", [0, 8, 0])
    m.cube("body", [-4, 8, -2.5], [8, 10, 5], coat)
    m.bone("head", [0, 18, 0], "body")
    m.cube("head", [-4, 18, -4], [8, 8, 8], face_paint)
    m.cube("head", [-3, 15.5, -4.6], [6, 4, 1], flat(FUR))             # the beard hangs over the coat, sunk into the chin
    m.cube("head", [-5, 26, -5], [10, 2, 10], flat(FUR))               # the cap: fur brim,
    m.cube("head", [-3, 28, -3], [6, 3, 6], flat(RED))                 # cap,
    m.cube("head", [-2, 31, -2], [4, 2, 4], flat(RED))                 # tip,
    m.cube("head", [-1, 33, -1], [2, 2, 2], flat(FUR))                 # bobble
    for i, x in enumerate((-7, 4)):
        m.bone(f"arm{i}", [x + 1.5, 17, 0], "body")
        m.cube(f"arm{i}", [x, 9, -1.5], [3, 9, 3], sleeve)
    for i, x in enumerate((-4, 0)):
        m.bone(f"leg{i}", [x + 2, 8, 0], "body")
        m.cube(f"leg{i}", [x, 0, -2], [4, 8, 4], leg)
    return m


SANTA_CLIENT = {"format_version": "1.10.0", "minecraft:client_entity": {"description": {
    "identifier": "mcfs:weihnachtsmann",
    "materials": {"default": "entity_alphatest"},
    "textures": {"default": "textures/entity/mcfs_weihnachtsmann", "red": "textures/entity/mcfs_weihnachtsmann"},
    "geometry": {"default": "geometry.mcfs.weihnachtsmann"},
    "animations": {"walk": "animation.mcfs.elf.walk", "look": "animation.mcfs.elf.look"},
    "scripts": {"animate": ["walk", "look"]},
    "render_controllers": ["controller.render.mcfs_elf"]}}}


# ---------------------------------------------------------------- the trousers

HOSE_ITEM = {"format_version": "1.21.50", "minecraft:item": {
    "description": {"identifier": HOSE, "menu_category": {"category": "none"}},
    "components": {
        "minecraft:icon": "mcfs_weihnachtshose",
        "minecraft:display_name": {"value": "Weihnachtsmannhose"},
        "minecraft:max_stack_size": 1,
        "minecraft:wearable": {"slot": "slot.armor.legs", "protection": 3},
        "minecraft:enchantable": {"slot": "armor_legs", "value": 10}}}}

HOSE_ATTACHABLE = {"format_version": "1.10.0", "minecraft:attachable": {"description": {
    "identifier": HOSE,
    "materials": {"default": "armor", "enchanted": "armor_enchanted"},
    "textures": {"default": "textures/models/armor/mcfs_weihnachtshose", "enchanted": "textures/misc/enchanted_actor_glint"},
    "geometry": {"default": "geometry.mcfs_weihnachtshose"},
    "scripts": {"parent_setup": "variable.leg_layer_visible = 0.0;"},
    "render_controllers": ["controller.render.armor"]}}}
HOSE_INFLATE = {"body": 0.75, "rightLeg": 0.5, "leftLeg": 0.25}   # three different skins: no two faces share a plane


def hose_model() -> Model:
    """Red trousers with a black belt and a fur rim at the ankles. The bones carry the names of the player's body
    and legs, so the trousers follow every step (as the spring-work boots do)."""
    m = Model("weihnachtshose", (64, 32), 1, 2)

    def waist(face, i, j, w, h, rnd):
        c = BLACK if j == 0 and face not in ("up", "down") else RED
        if face == "north" and j == 0 and i in (w // 2 - 1, w // 2):
            c = GOLD
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)

    def trouser(face, i, j, w, h, rnd):
        c = FUR if j >= h - 2 and face not in ("up", "down") else RED if (i + 2 * j) % 7 else RED_D
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)

    m.bone("body", [0, 24, 0])
    m.cube("body", [-4, 12, -2], [8, 2, 4], waist)
    m.bone("rightLeg", [-1.9, 12, 0])
    m.cube("rightLeg", [-3.9, 2, -2], [4, 10, 4], trouser)
    m.bone("leftLeg", [1.9, 12, 0])
    m.cube("leftLeg", [-0.1, 2, -2], [4, 10, 4], trouser)
    return m


HOSE_ICON = """
................
................
...kkkkkkkkkk...
...kBBBGGBBBk...
...kRRRRRRRRk...
...kRRRRRRRRk...
...kRRRrrRRRk...
...kRRRkkRRRk...
...kRRRkkRRRk...
...kRRrkkrRRk...
...kRRRkkRRRk...
...kRRRkkRRRk...
...kWWWkkWWWk...
...kWWWkkWWWk...
...kkkkkkkkkk...
................
"""
HOSE_COLOURS = {"k": (60, 20, 24), "B": BLACK, "G": GOLD, "R": RED, "r": RED_D, "W": FUR}


def picture(rows: str, colours: dict) -> Image.Image:
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(rows.strip("\n").split("\n")):
        for x, ch in enumerate(row):
            if ch in colours:
                img.putpixel((x, y), (*colours[ch], 255))
    return img


def write(bp: Path, rp: Path, dump, elf: dict, pictures: dict) -> None:
    """dump(path, data) writes JSON as the caller does; pictures collects what the preview shows."""
    dump(bp / "entities" / "mcfs_fund.json", fund())
    dump(bp / "entities" / "mcfs_weihnachtsmann.json", santa(elf))
    dump(bp / "items" / "weihnachtshose.json", HOSE_ITEM)
    dump(rp / "entity" / "mcfs_fund.entity.json", FUND_CLIENT)
    dump(rp / "entity" / "mcfs_weihnachtsmann.entity.json", SANTA_CLIENT)
    dump(rp / "animations" / "mcfs_fund.animation.json", FUND_ANIMATIONS)
    dump(rp / "render_controllers" / "mcfs_fund.render_controllers.json", FUND_RENDER)
    dump(rp / "attachables" / "mcfs_weihnachtshose.json", HOSE_ATTACHABLE)
    (rp / "textures" / "entity").mkdir(parents=True, exist_ok=True)
    for model in (letter_model(), gift_model(), star_model(), santa_model()):
        geo, img = model.build()
        name = geo["minecraft:geometry"][0]["description"]["identifier"].split(".")[-1]
        dump(rp / "models" / "entity" / f"mcfs_{name}.geo.json", geo)
        img.save(rp / "textures" / "entity" / f"mcfs_{name}.png")
        pictures[f"mcfs_{name}"] = img
    geo, img = hose_model().build()
    geo["minecraft:geometry"][0]["description"]["identifier"] = "geometry.mcfs_weihnachtshose"
    for bone in geo["minecraft:geometry"][0]["bones"]:
        for cube in bone.get("cubes", []):
            cube["inflate"] = HOSE_INFLATE[bone["name"]]
    dump(rp / "models" / "entity" / "mcfs_weihnachtshose.geo.json", geo)
    (rp / "textures" / "models" / "armor").mkdir(parents=True, exist_ok=True)
    img.save(rp / "textures" / "models" / "armor" / "mcfs_weihnachtshose.png")
    (rp / "textures" / "items").mkdir(parents=True, exist_ok=True)
    icon = picture(HOSE_ICON, HOSE_COLOURS)
    icon.save(rp / "textures" / "items" / "mcfs_weihnachtshose.png")
    pictures["weihnachtshose_icon"] = icon
    pictures["weihnachtshose"] = img
