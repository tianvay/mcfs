"""Write the reindeer of the north pole: behavior, saddle item, model, textures, animations, texts.

Run on the development PC after changing the reindeer's shape, colours or flight:

    python -I tools/make_nordpol.py [preview-dir]

The arctic fox (mcfs:polarfuchs) is the game's fox with the white coat fixed: in an own dimension the game finds
no snow cover and would make every fox red. Its two files are copies of the game's, changed in three places. They
are written only when ../example/bedrock-samples exists (a clone of Mojang's bedrock-samples); run this again
after a Minecraft update that changes the fox.

Writes into minecraft-pack/mcportal_nordpol (behavior) and minecraft-pack/mcportal_nordpol_rp (graphics).
Manifests and scripts/ are written by hand. Raise both versions after every run, or clients keep old files.

The reindeer in short
  wild     comes to carrots, carrots tame it (one in three), vanishes far from players
  tame     stays for good; a reindeer saddle (item mcfs:rentiersattel) can be put on, shears take it off
  saddled  carries one rider - and flies while it is ridden, steered like the game's happy ghast:
           it goes where the rider looks, jumping rises. Without a rider it stands on the ground again.
  red nose one in twelve: nose glows, flies a quarter faster
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))   # with -I the script's folder is not searched

from PIL import Image  # noqa: E402

import make_nordpol_story as story  # noqa: E402
from make_bosses import load as load_sample  # noqa: E402
from make_sky_fauna import GLOW, LIGHT, Model, clamp, coat, with_marks  # noqa: E402

PACKS = Path(__file__).resolve().parent.parent / "minecraft-pack"
BP, RP = PACKS / "mcportal_nordpol", PACKS / "mcportal_nordpol_rp"
SAMPLES = PACKS.parent.parent / "example" / "bedrock-samples"
FOX = "mcfs:polarfuchs"

SADDLE = "mcfs:rentiersattel"
CARROTS = ["carrot", "golden_carrot"]

# Flight. Speeds are the game's attribute values (the happy ghast has 0.016 while it drifts alone).
FLY_SPEED = 0.05
FLY_SPEED_RED_NOSE = 0.0625
CLIMB = 0.5            # blocks per tick-step while jump is held, the happy ghast's value
RED_NOSE_ONE_IN = 12


def write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(text.encode("utf-8"))


# ---------------------------------------------------------------- the arctic fox

def arctic_fox():
    """The game's fox under an own name: same behavior (runtime_identifier), but white whatever the biome says."""
    data = load_sample(SAMPLES / "behavior_pack" / "entities" / "fox.json")
    ent = data["minecraft:entity"]
    ent["description"].update({"identifier": FOX, "runtime_identifier": "minecraft:fox", "is_spawnable": False})
    steps = ent["events"]["minecraft:entity_spawned"]["sequence"]
    kept = [s for s in steps if s.get("filters", {}).get("test") != "is_snow_covered"]
    assert len(kept) == len(steps) - 2, "the game's fox no longer chooses its coat by snow cover - look at fox.json"
    kept.append({"add": {"component_groups": ["minecraft:fox_arctic"]}})
    ent["events"]["minecraft:entity_spawned"]["sequence"] = kept
    assert "minecraft:fox_arctic" in ent["component_groups"]
    client = load_sample(SAMPLES / "resource_pack" / "entity" / "fox.entity.json")
    desc = client["minecraft:client_entity"]["description"]
    desc["identifier"] = FOX
    desc.pop("spawn_egg", None)
    return data, client


# ---------------------------------------------------------------- behavior

def flying(speed):
    """What makes a ridden reindeer fly - taken from the happy ghast (bedrock-samples 1.26.60)."""
    return {
        "minecraft:physics": {"has_gravity": False},
        "minecraft:can_fly": {},
        "minecraft:navigation.float": {"can_path_over_water": True, "avoid_damage_blocks": True, "avoid_water": True},
        "minecraft:movement": {"value": speed},
        "minecraft:flying_speed": {"value": speed},
        "minecraft:free_camera_controlled": {"strafe_speed_modifier": 1.0, "backwards_movement_modifier": 0.5},
        "minecraft:vertical_movement_action": {"vertical_velocity": CLIMB},
        # Safety net: a rider who left without the exit event (server stop) must not leave it hanging in the air.
        "minecraft:environment_sensor": {"triggers": [{
            "filters": {"test": "rider_count", "subject": "self", "operator": "==", "value": 0},
            "event": "mcfs:on_dismount"}]},
    }


def rentier():
    components = {
        "minecraft:type_family": {"family": ["mcfs_nordpol", "rentier", "mob"]},
        "minecraft:collision_box": {"width": 1.1, "height": 1.6},
        "minecraft:health": {"value": 20, "max": 20},
        "minecraft:jump.static": {},
        "minecraft:pushable_by_entity": {},
        "minecraft:pushable_by_block": {},
        "minecraft:nameable": {},
        "minecraft:leashable": {"presets": [{"soft_distance": 4.0, "hard_distance": 6.0, "max_distance": 10.0}]},
        "minecraft:damage_sensor": {"triggers": [{"cause": "fall", "deals_damage": "no"}]},
        "minecraft:behavior.float": {"priority": 0},
        "minecraft:behavior.panic": {"priority": 2, "speed_multiplier": 1.3},
        "minecraft:behavior.tempt": {"priority": 4, "speed_multiplier": 1.1, "items": CARROTS},
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 0.8},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 6.0, "probability": 0.02},
        "minecraft:behavior.random_look_around": {"priority": 8},
    }
    groups = {
        # exactly one of ground / fly / fly_fast is set at any time: they carry the same components with other values
        "mcfs:ground": {
            "minecraft:physics": {},
            "minecraft:movement": {"value": 0.25},
            "minecraft:movement.basic": {},
            "minecraft:navigation.walk": {"can_path_over_water": True, "avoid_water": True, "avoid_damage_blocks": True},
            "minecraft:can_climb": {},
        },
        "mcfs:fly": flying(FLY_SPEED),
        "mcfs:fly_fast": flying(FLY_SPEED_RED_NOSE),
        "mcfs:red_nose": {"minecraft:variant": {"value": 1}},
        "mcfs:wild": {
            "minecraft:despawn": {"despawn_from_distance": {"min_distance": 48, "max_distance": 64}},
            "minecraft:tameable": {"probability": 0.34, "tame_items": CARROTS,
                                   "tame_event": {"event": "mcfs:on_tame", "target": "self"}},
        },
        "mcfs:tame": {
            "minecraft:is_tamed": {},
            "minecraft:persistent": {},
            "minecraft:interact": {"interactions": [{
                "on_interact": {"filters": {"test": "has_equipment", "subject": "other", "domain": "hand", "value": SADDLE},
                                "event": "mcfs:on_saddled"},
                "use_item": True, "swing": True, "play_sounds": ["saddle"], "interact_text": "action.interact.saddle"}]},
        },
        "mcfs:saddled": {
            "minecraft:is_tamed": {},
            "minecraft:persistent": {},
            "minecraft:is_saddled": {},
            "minecraft:loot": {"table": "loot_tables/entities/mcfs_rentiersattel.json"},
            "minecraft:rideable": {
                "seat_count": 1, "family_types": ["player"], "interact_text": "action.interact.ride.horse",
                "on_rider_enter_event": "mcfs:on_mount", "on_rider_exit_event": "mcfs:on_dismount",
                "seats": [{"position": [0.0, 1.25, -0.1]}]},
            "minecraft:behavior.player_ride_tamed": {"priority": 1},
            "minecraft:interact": {"interactions": [{
                "on_interact": {"filters": {"all_of": [
                    {"test": "is_sneak_held", "subject": "other", "value": False},
                    {"test": "has_equipment", "subject": "other", "domain": "hand", "value": "shears"},
                    {"test": "rider_count", "subject": "self", "operator": "equals", "value": 0}]},
                    "event": "mcfs:on_unsaddled"},
                "hurt_item": 1, "spawn_items": {"table": "loot_tables/entities/mcfs_rentiersattel.json"},
                "play_sounds": ["unsaddle"], "interact_text": "action.interact.removesaddle", "vibration": "shear"}]},
        },
    }
    land = {"remove": {"component_groups": ["mcfs:fly", "mcfs:fly_fast"]}, "add": {"component_groups": ["mcfs:ground"]}}
    events = {
        "minecraft:entity_spawned": {"sequence": [
            {"add": {"component_groups": ["mcfs:wild", "mcfs:ground"]}},
            {"randomize": [{"weight": RED_NOSE_ONE_IN - 1}, {"weight": 1, "add": {"component_groups": ["mcfs:red_nose"]}}]}]},
        "mcfs:on_tame": {"remove": {"component_groups": ["mcfs:wild"]}, "add": {"component_groups": ["mcfs:tame"]}},
        "mcfs:on_saddled": {"remove": {"component_groups": ["mcfs:tame"]}, "add": {"component_groups": ["mcfs:saddled"]},
                            "set_property": {"mcfs:saddled": True}},
        "mcfs:on_unsaddled": {"remove": {"component_groups": ["mcfs:saddled"]}, "add": {"component_groups": ["mcfs:tame"]},
                              "set_property": {"mcfs:saddled": False}},
        "mcfs:on_mount": {"sequence": [
            {"remove": {"component_groups": ["mcfs:ground"]}},
            {"filters": {"test": "is_variant", "subject": "self", "operator": "==", "value": 1},
             "add": {"component_groups": ["mcfs:fly_fast"]}},
            {"filters": {"test": "is_variant", "subject": "self", "operator": "!=", "value": 1},
             "add": {"component_groups": ["mcfs:fly"]}}]},
        # Getting off in the air: the reindeer sinks to the ground (no fall damage), the rider floats down.
        "mcfs:on_dismount": {"sequence": [
            land,
            {"queue_command": {"command": ["effect @p[r=6] slow_falling 12 0 true"]}}]},
    }
    return {"format_version": "1.26.30", "minecraft:entity": {
        "description": {"identifier": "mcfs:rentier", "spawn_category": "creature", "is_spawnable": True, "is_summonable": True,
                        "properties": {"mcfs:saddled": {"type": "bool", "default": False, "client_sync": True}}},
        "components": components, "component_groups": groups, "events": events}}


SADDLE_ITEM = {"format_version": "1.21.50", "minecraft:item": {
    "description": {"identifier": SADDLE, "menu_category": {"category": "equipment"}},
    "components": {"minecraft:icon": "mcfs_rentiersattel", "minecraft:display_name": {"value": "Rentiersattel"},
                   "minecraft:max_stack_size": 1}}}

SADDLE_LOOT = {"pools": [{"rolls": 1, "entries": [{"type": "item", "name": SADDLE, "weight": 1}]}]}


# ---------------------------------------------------------------- graphics

def blanket(seed):
    """the saddle: red cloth, a white fur rim along the lower edge, a golden bell on each side"""
    red, rim, gold, gold_dark = (182, 36, 44), (246, 244, 238), (240, 196, 72), (170, 124, 36)
    def paint(face, i, j, w, h, rnd):
        c = red
        if face in ("up", "down"):
            if i in (0, w - 1) or j in (0, h - 1):
                c = gold if (i + j) % 2 == 0 else red     # dotted golden seam
        else:
            if j >= h - 2:
                c = rim
            elif face in ("east", "west") and h >= 4 and (i, j) in ((w // 2 - 1, 1), (w // 2, 1)):
                c = gold
            elif face in ("east", "west") and h >= 4 and (i, j) in ((w // 2 - 1, 2), (w // 2, 2)):
                c = gold_dark
        f = LIGHT[face]
        n = rnd.randint(-3, 3)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)
    return paint


def collar():
    """a red collar with golden bells in front"""
    red, gold = (182, 36, 44), (240, 196, 72)
    def paint(face, i, j, w, h, rnd):
        c = gold if face == "north" and j == h - 1 and i in (1, 2) else red
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    return paint


def antler(seed):
    bone, dark = (222, 204, 168), (168, 146, 110)
    def paint(face, i, j, w, h, rnd):
        t = 0.5 if (i + j + seed) % 3 == 0 else 0.0
        c = tuple(bone[k] + (dark[k] - bone[k]) * t for k in range(3))
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    return paint


def model(red_nose: bool) -> Model:
    """Reindeer: brown coat, pale chest and muzzle, dark legs, broad antlers. Faces north (-z).
    Bones: body, neck, head, leg0-leg3, saddle, collar (the last two are shown only when saddled)."""
    m = Model("rentier", (128, 128), 3, 4)
    brown, shade, pale, pale_shade = (138, 98, 66), (92, 64, 44), (206, 182, 150), (160, 134, 104)
    dark, white = (30, 24, 22), (250, 248, 244)
    fur = coat(brown, shade, 41, blotch=(112, 78, 52), blotch_on=("up",))
    neck_fur = coat(pale, pale_shade, 43)
    head_fur = coat(brown, shade, 47)
    legs = coat((104, 74, 52), (70, 50, 36), 53, socks=((52, 38, 30), 3))
    horn = antler(1)
    nose = (236, 38, 38, GLOW) if red_nose else dark
    skull = with_marks(head_fur, {("east", -2, 1): dark, ("west", 1, 1): dark, ("north", 0, 1): dark, ("north", -1, 1): dark})
    muzzle = with_marks(coat(pale, pale_shade, 59), {("north", 1, 0): nose, ("north", 2, 0): nose,
                                                     ("north", 1, 1): nose, ("north", 2, 1): nose,
                                                     ("up", 1, -1): nose, ("up", 2, -1): nose})
    m.bone("body", [0, 16, 0])
    m.cube("body", [-4, 12, -9], [8, 8, 18], fur)
    m.cube("body", [-1, 16, 9], [2, 3, 2], coat(white, (214, 208, 198), 61))          # short white tail
    m.bone("neck", [0, 19, -8], "body")
    m.cube("neck", [-2, 17, -12], [4, 9, 4], neck_fur)
    m.bone("head", [0, 25, -10], "neck")
    m.cube("head", [-3, 23, -15], [6, 5, 6], skull)
    m.cube("head", [-2, 23, -19], [4, 3, 4], muzzle)
    m.mirrored("head", [3, 26, -11], [2, 2, 1], head_fur)     # ears
    m.mirrored("head", [1, 28, -12], [1, 4, 1], horn)         # antlers: stem,
    m.mirrored("head", [2, 31, -12], [3, 1, 1], horn)         # a beam to the side,
    m.mirrored("head", [4, 32, -12], [1, 4, 1], horn)         # its outer tine,
    m.mirrored("head", [2, 32, -12], [1, 2, 1], horn)         # an inner tine,
    m.mirrored("head", [1, 29, -14], [1, 1, 2], horn)         # and one to the front
    for i, (x, z) in enumerate([(-4, -8), (1, -8), (-4, 6), (1, 6)]):
        m.bone(f"leg{i}", [x + 1.5, 12, z + 1.5], "body")
        m.cube(f"leg{i}", [x, 0, z], [3, 12, 3], legs)
    # Saddle and collar sit around body and neck, half a pixel larger on every side (INFLATE): no shared planes.
    m.bone("saddle", [0, 16, 0], "body")
    m.cube("saddle", [-4, 16, -4], [8, 4, 8], blanket(67))
    m.bone("collar", [0, 19, -8], "neck")
    m.cube("collar", [-2, 19, -12], [4, 2, 4], collar())
    return m


INFLATE = {"saddle": 0.5, "collar": 0.5}

SWING = "Math.cos(query.modified_distance_moved * 38.17) * 35.0 * Math.min(1.0, query.modified_move_speed * 2.5)"
GALLOP = "Math.cos(query.life_time * 420.0) * 28.0"     # in the air the legs keep running
LEGS = f"(query.is_on_ground ? {SWING} : {GALLOP})"

ANIMATIONS = {"format_version": "1.8.0", "animations": {
    "animation.mcfs.rentier.walk": {"loop": True, "bones": {
        "leg0": {"rotation": [LEGS, 0, 0]}, "leg1": {"rotation": [f"-({LEGS})", 0, 0]},
        "leg2": {"rotation": [f"-({LEGS})", 0, 0]}, "leg3": {"rotation": [LEGS, 0, 0]}}},
    "animation.mcfs.rentier.look": {"loop": True, "bones": {
        "neck": {"rotation": [0, "query.target_y_rotation * 0.7", 0]},
        "head": {"rotation": ["query.target_x_rotation", "query.target_y_rotation * 0.3", 0]}}},
}}

SADDLED = "query.property('mcfs:saddled')"
RENDER = {"format_version": "1.8.0", "render_controllers": {"controller.render.mcfs_rentier": {
    "arrays": {"textures": {"Array.skins": ["Texture.default", "Texture.red_nose"]}},
    "geometry": "Geometry.default",
    "materials": [{"*": "Material.default"}],
    "textures": ["Array.skins[query.variant]"],
    "part_visibility": [{"*": True}, {"saddle": SADDLED}, {"collar": SADDLED}]}}}

CLIENT = {"format_version": "1.10.0", "minecraft:client_entity": {"description": {
    "identifier": "mcfs:rentier",
    "materials": {"default": "entity_emissive_alpha"},
    "textures": {"default": "textures/entity/mcfs_rentier", "red_nose": "textures/entity/mcfs_rentier_rotnase"},
    "geometry": {"default": "geometry.mcfs.rentier"},
    "animations": {"walk": "animation.mcfs.rentier.walk", "look": "animation.mcfs.rentier.look"},
    "scripts": {"animate": ["walk", "look"]},
    "render_controllers": ["controller.render.mcfs_rentier"],
    "spawn_egg": {"base_color": "#8a6242", "overlay_color": "#b6242c"}}}}

ITEM_TEXTURES = {"resource_pack_name": "mcfs_nordpol", "texture_name": "atlas.items",
                 "texture_data": {"mcfs_rentiersattel": {"textures": "textures/items/mcfs_rentiersattel"},
                                  "mcfs_schneekugel": {"textures": "textures/items/mcfs_schneekugel"},
                                  **story.ITEM_TEXTURES}}

LANG_DE = ("item.mcfs:rentiersattel=Rentiersattel\n"
           "item.mcfs:schneekugel=Schneekugel\n"
           "entity.mcfs:elf.name=Elf\n"
           "entity.mcfs:polarfuchs.name=Polarfuchs\n"
           "entity.mcfs:rentier.name=Rentier\n"
           "item.spawn_egg.entity.mcfs:rentier.name=Rentier-Spawn-Ei\n") + story.NAMES_DE
LANG_EN = ("item.mcfs:rentiersattel=Reindeer Saddle\n"
           "item.mcfs:schneekugel=Snow Globe\n"
           "entity.mcfs:elf.name=Elf\n"
           "entity.mcfs:polarfuchs.name=Arctic Fox\n"
           "entity.mcfs:rentier.name=Reindeer\n"
           "item.spawn_egg.entity.mcfs:rentier.name=Reindeer Spawn Egg\n") + story.NAMES_EN

# The saddle's icon, 16x16: . nothing, R red, r dark red, W fur, G gold, g dark gold, B brown strap, k outline
ICON = """
................
................
................
....kkkkkkk.....
...kRRRRRRRkk...
..kRRRRRRRRRRk..
.kRRrRRRRRRrRRk.
.kRRrRRRRRRrRRk.
.kRRrRRRRRRrRRk.
.kWWWWWWWWWWWWk.
.kWWWWWWWWWWWWk.
..kkBkkkkkkBkk..
....B......B....
...kGk....kGk...
...kgk....kgk...
....k......k....
"""
ICON_COLOURS = {"R": (196, 40, 48), "r": (140, 24, 34), "W": (246, 244, 238), "G": (244, 200, 76), "g": (176, 128, 40),
                "B": (104, 70, 44), "k": (44, 24, 26)}


def icon() -> Image.Image:
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(ICON.strip("\n").split("\n")):
        for x, ch in enumerate(row):
            if ch in ICON_COLOURS:
                img.putpixel((x, y), (*ICON_COLOURS[ch], 255))
    return img


# ---------------------------------------------------------------- the elves

def elf():
    """Stays where it was put (the script puts one at each workplace), looks at whoever comes near, cannot be hurt."""
    components = {
        "minecraft:type_family": {"family": ["mcfs_nordpol_folk", "elf", "mob"]},
        "minecraft:collision_box": {"width": 0.5, "height": 1.5},
        "minecraft:health": {"value": 20, "max": 20},
        "minecraft:damage_sensor": {"triggers": [{"cause": "all", "deals_damage": "no"}]},
        "minecraft:persistent": {},
        "minecraft:physics": {},
        "minecraft:nameable": {"always_show": True, "allow_name_tag_renaming": False},
        "minecraft:movement": {"value": 0.18},
        "minecraft:movement.basic": {},
        "minecraft:jump.static": {},
        "minecraft:navigation.walk": {"can_path_over_water": False, "avoid_water": True, "can_open_doors": True, "can_pass_doors": True},
        "minecraft:home": {"restriction_radius": 5, "restriction_type": "random_movement"},
        "minecraft:behavior.float": {"priority": 0},
        "minecraft:behavior.look_at_player": {"priority": 4, "look_distance": 8.0, "probability": 0.5},
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 0.7, "xz_dist": 4, "y_dist": 1, "interval": 260},
        "minecraft:behavior.random_look_around": {"priority": 8},
    }
    groups = {"mcfs:red_coat": {"minecraft:variant": {"value": 1}}}
    events = {
        "minecraft:entity_spawned": {"sequence": [
            {"set_home_position": {}},
            {"randomize": [{"weight": 1}, {"weight": 1, "add": {"component_groups": ["mcfs:red_coat"]}}]}]},
        "mcfs:red_coat": {"add": {"component_groups": ["mcfs:red_coat"]}},
        "mcfs:green_coat": {"remove": {"component_groups": ["mcfs:red_coat"]}},
    }
    return {"format_version": "1.26.30", "minecraft:entity": {
        "description": {"identifier": "mcfs:elf", "spawn_category": "creature", "is_spawnable": False, "is_summonable": True},
        "components": components, "component_groups": groups, "events": events}}


def cloth(colour, trim=None, belt=None, grain=3):
    """a coat: plain colour, optionally a white fur rim along the lower edge and a belt above it"""
    def paint(face, i, j, w, h, rnd):
        c = colour
        if face not in ("up", "down"):
            if trim and j == h - 1:
                c = trim
            elif belt and j == h - 3:
                c = (244, 200, 76) if face == "north" and i in (w // 2 - 1, w // 2) else belt
        f = LIGHT[face]
        n = rnd.randint(-grain, grain)
        return (clamp(c[0] * f + n), clamp(c[1] * f + n), clamp(c[2] * f + n), 255)
    return paint


def stockings():
    red, white, shoe = (196, 40, 48), (244, 244, 240), (60, 44, 34)
    def paint(face, i, j, w, h, rnd):
        c = shoe if j == h - 1 or face == "down" else (red if j % 2 == 0 else white)
        f = LIGHT[face]
        return (clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255)
    return paint


def elf_model(red_coat: bool) -> Model:
    """An elf, one and a half blocks tall: pointed hat with a golden bell, coat with fur rim and belt, striped
    stockings, pointed ears. Bones: body, head, arm0, arm1, leg0, leg1."""
    m = Model("elf", (64, 64), 2, 3)
    coat_c, hat_c = ((186, 40, 46), (40, 128, 70)) if red_coat else ((40, 128, 70), (186, 40, 46))
    skin, fur, dark, rosy, gold = (244, 204, 170), (246, 244, 238), (40, 30, 30), (236, 150, 140), (244, 200, 76)
    coat = cloth(coat_c, trim=fur, belt=(50, 36, 30))
    sleeve = cloth(coat_c, trim=skin)
    face = with_marks(cloth(skin, grain=2), {("north", 1, 2): dark, ("north", 4, 2): dark, ("north", 0, 3): rosy, ("north", 5, 3): rosy,
                                           ("north", 2, 4): (176, 90, 80), ("north", 3, 4): (176, 90, 80)})
    m.bone("body", [0, 5, 0])
    m.cube("body", [-3, 5, -2], [6, 6, 3], coat)
    m.bone("head", [0, 11, 0], "body")
    m.cube("head", [-3, 11, -3], [6, 6, 6], face)
    m.mirrored("head", [3, 13, -1], [1, 2, 1], cloth(skin, grain=2))      # ears,
    m.mirrored("head", [4, 14, -1], [1, 1, 1], cloth(skin, grain=2))      # pointed
    m.cube("head", [-4, 17, -4], [8, 1, 8], cloth(fur))                    # the hat: fur brim,
    m.cube("head", [-2, 18, -2], [4, 3, 4], cloth(hat_c))                  # cap,
    m.cube("head", [-1, 21, -1], [2, 2, 2], cloth(hat_c))                  # tip,
    m.cube("head", [0, 23, 0], [1, 1, 1], cloth(gold, grain=0))            # bell
    for i, x in enumerate((-5, 3)):
        m.bone(f"arm{i}", [x + 1, 11, 0], "body")
        m.cube(f"arm{i}", [x, 6, -1], [2, 5, 2], sleeve)
    for i, x in enumerate((-2, 0)):
        m.bone(f"leg{i}", [x + 1, 5, 0], "body")
        m.cube(f"leg{i}", [x, 0, -1], [2, 5, 2], stockings())
    return m


STEP = "Math.cos(query.modified_distance_moved * 60.0) * 40.0 * Math.min(1.0, query.modified_move_speed * 4.0)"
ELF_ANIMATIONS = {"format_version": "1.8.0", "animations": {
    "animation.mcfs.elf.walk": {"loop": True, "bones": {
        "leg0": {"rotation": [STEP, 0, 0]}, "leg1": {"rotation": [f"-({STEP})", 0, 0]},
        "arm0": {"rotation": [f"-({STEP}) * 0.7", 0, 0]}, "arm1": {"rotation": [f"({STEP}) * 0.7", 0, 0]}}},
    "animation.mcfs.elf.look": {"loop": True, "bones": {
        "head": {"rotation": ["query.target_x_rotation", "query.target_y_rotation", 0]}}},
}}
ELF_RENDER = {"format_version": "1.8.0", "render_controllers": {"controller.render.mcfs_elf": {
    "arrays": {"textures": {"Array.skins": ["Texture.default", "Texture.red"]}},
    "geometry": "Geometry.default", "materials": [{"*": "Material.default"}], "textures": ["Array.skins[query.variant]"]}}}
ELF_CLIENT = {"format_version": "1.10.0", "minecraft:client_entity": {"description": {
    "identifier": "mcfs:elf",
    "materials": {"default": "entity_alphatest"},
    "textures": {"default": "textures/entity/mcfs_elf", "red": "textures/entity/mcfs_elf_rot"},
    "geometry": {"default": "geometry.mcfs.elf"},
    "animations": {"walk": "animation.mcfs.elf.walk", "look": "animation.mcfs.elf.look"},
    "scripts": {"animate": ["walk", "look"]},
    "render_controllers": ["controller.render.mcfs_elf"]}}}

# ---------------------------------------------------------------- the dimension and the way into it

GLOBE = "mcfs:schneekugel"
GLOBE_ITEM = {"format_version": "1.21.50", "minecraft:item": {
    "description": {"identifier": GLOBE, "menu_category": {"category": "items"}},
    "components": {"minecraft:icon": "mcfs_schneekugel", "minecraft:display_name": {"value": "Schneekugel"},
                   "minecraft:max_stack_size": 1}}}
GLOBE_RECIPE = {"format_version": "1.20.10", "minecraft:recipe_shaped": {
    "description": {"identifier": GLOBE}, "tags": ["crafting_table"],
    "pattern": ["GGG", "GSG", "PPP"],
    "key": {"G": {"item": "minecraft:glass"}, "S": {"item": "minecraft:snowball"}, "P": {"item": "minecraft:spruce_planks"}},
    "unlock": [{"item": "minecraft:snowball"}],
    "result": {"item": GLOBE}}}

DIMENSION = {"format_version": "1.26.50", "minecraft:dimension": {
    "description": {"identifier": "mcfs:nordpol"},
    "components": {"minecraft:dimension_height": {"min_y": -64, "height_range": 384},
                   "minecraft:generation": {"generator_type": "void"},
                   "minecraft:default_biome": {"biome": "mcfs:nordpol"}}}}
BIOME = {"format_version": "1.21.110", "minecraft:biome": {
    "description": {"identifier": "mcfs:nordpol"},
    "components": {"minecraft:climate": {"temperature": 0.0, "downfall": 0.5, "snow_accumulation": [0.0, 0.125]},
                   "minecraft:tags": {"tags": ["mcfs_nordpol"]}}}}
CLIENT_BIOME = {"format_version": "1.21.70", "minecraft:client_biome": {
    "description": {"identifier": "mcfs:nordpol"},
    "components": {"minecraft:sky_color": {"sky_color": "#6f93c8"},
                   "minecraft:fog_appearance": {"fog_identifier": "mcfs:nordpol"},
                   "minecraft:water_appearance": {"surface_color": "#3c6ea8"},
                   "minecraft:grass_appearance": {"color": "#7fa27a"},
                   "minecraft:foliage_appearance": {"color": "#4f7a58"}}}}


def fog(identifier, start, end, colour):
    return {"format_version": "1.16.100", "minecraft:fog_settings": {
        "description": {"identifier": identifier},
        "distance": {"air": {"fog_start": start, "fog_end": end, "fog_color": colour, "render_distance_type": "fixed"},
                     "water": {"fog_start": 0.0, "fog_end": 24.0, "fog_color": "#2c4f7a", "render_distance_type": "fixed"}}}}


# The storm is a dense haze the script lays over every player at the north pole until the dome stands again.
FOGS = {"mcfs_nordpol_fog_setting": fog("mcfs:nordpol", 140.0, 700.0, "#c4d6ee"),
        "mcfs_nordpol_sturm_fog_setting": fog("mcfs:nordpol_sturm", 1.0, 34.0, "#55627a")}

# The snow globe's icon, 16x16: k outline, g glass, s sky in the glass, W snow, T tree, t trunk, B base, b base shadow
GLOBE_ICON = """
................
.....kkkkkk.....
...kkggssggkk...
..kggsssssssgk..
..kgssssTsssgk..
.kgsssWTTTsssgk.
.kgssssTTTWssgk.
.kgsWsTTTTTssgk.
.kgsssTTTTTsWgk.
..kgWWWWtWWWgk..
..kgWWWWWWWWgk..
...kkWWWWWWkk...
..kBBBBBBBBBBk..
..kBbbbbbbbbBk..
..kkkkkkkkkkkk..
................
"""
GLOBE_COLOURS = {"k": (36, 44, 70), "g": (214, 236, 250), "s": (120, 176, 232), "W": (250, 252, 255), "T": (40, 128, 70),
                 "t": (96, 64, 40), "B": (150, 100, 56), "b": (112, 72, 40)}


def picture(rows: str, colours: dict) -> Image.Image:
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(rows.strip("\n").split("\n")):
        for x, ch in enumerate(row):
            if ch in colours:
                img.putpixel((x, y), (*colours[ch], 255))
    return img


def main(preview: Path | None) -> None:
    write(BP / "entities" / "mcfs_elf.json", elf())
    if SAMPLES.is_dir():
        fox, fox_client = arctic_fox()
        write(BP / "entities" / "mcfs_polarfuchs.json", fox)
        write(RP / "entity" / "mcfs_polarfuchs.entity.json", fox_client)
    else:
        print("no bedrock-samples: the arctic fox is left as it is")
    write(BP / "items" / "schneekugel.json", GLOBE_ITEM)
    write(BP / "recipes" / "schneekugel.json", GLOBE_RECIPE)
    write(BP / "dimensions" / "nordpol.json", DIMENSION)
    write(BP / "biomes" / "nordpol.biome.json", BIOME)
    write(RP / "biomes" / "nordpol.client_biome.json", CLIENT_BIOME)
    for name, data in FOGS.items():
        write(RP / "fogs" / f"{name}.json", data)
    write(RP / "entity" / "mcfs_elf.entity.json", ELF_CLIENT)
    write(RP / "animations" / "mcfs_elf.animation.json", ELF_ANIMATIONS)
    write(RP / "render_controllers" / "mcfs_elf.render_controllers.json", ELF_RENDER)
    write(BP / "entities" / "mcfs_rentier.json", rentier())
    write(BP / "items" / "rentiersattel.json", SADDLE_ITEM)
    write(BP / "loot_tables" / "entities" / "mcfs_rentiersattel.json", SADDLE_LOOT)
    write(RP / "entity" / "mcfs_rentier.entity.json", CLIENT)
    write(RP / "animations" / "mcfs_rentier.animation.json", ANIMATIONS)
    write(RP / "render_controllers" / "mcfs_rentier.render_controllers.json", RENDER)
    write(RP / "textures" / "item_texture.json", ITEM_TEXTURES)
    write(RP / "texts" / "languages.json", ["de_DE", "en_US"])
    write_text(RP / "texts" / "de_DE.lang", LANG_DE)
    write_text(RP / "texts" / "en_US.lang", LANG_EN)
    pictures = {"rentiersattel_icon": icon(), "schneekugel_icon": picture(GLOBE_ICON, GLOBE_COLOURS)}
    (RP / "textures" / "items").mkdir(parents=True, exist_ok=True)
    pictures["rentiersattel_icon"].save(RP / "textures" / "items" / "mcfs_rentiersattel.png")
    pictures["schneekugel_icon"].save(RP / "textures" / "items" / "mcfs_schneekugel.png")
    (RP / "textures" / "entity").mkdir(parents=True, exist_ok=True)
    for red_coat, file in ((False, "mcfs_elf"), (True, "mcfs_elf_rot")):
        geo, img = elf_model(red_coat).build()
        if not red_coat:
            write(RP / "models" / "entity" / "mcfs_elf.geo.json", geo)
        img.save(RP / "textures" / "entity" / f"{file}.png")
        pictures[file] = img
    for red_nose, file in ((False, "mcfs_rentier"), (True, "mcfs_rentier_rotnase")):
        geo, img = model(red_nose).build()
        for bone in geo["minecraft:geometry"][0]["bones"]:
            for cube in bone.get("cubes", []):
                if bone["name"] in INFLATE:
                    cube["inflate"] = INFLATE[bone["name"]]
        if not red_nose:
            write(RP / "models" / "entity" / "mcfs_rentier.geo.json", geo)
        (RP / "textures" / "entity").mkdir(parents=True, exist_ok=True)
        img.save(RP / "textures" / "entity" / f"{file}.png")
        pictures[file] = img
    story.write(BP, RP, write, elf(), pictures)
    if preview:
        preview.mkdir(parents=True, exist_ok=True)
        for name, img in pictures.items():
            img.resize((img.width * 8, img.height * 8), Image.NEAREST).save(preview / f"{name}.png")
    print("north pole written: reindeer, saddle, elf, snow globe, dimension, biome, haze, finds, Santa, trousers")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
