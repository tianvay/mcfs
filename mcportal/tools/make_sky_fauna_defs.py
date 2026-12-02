"""Write the definitions of the sky world's creatures: behavior, client entity, animations, render controller.

    python -I tools/make_sky_fauna_defs.py

One place for what the three creatures share (how they vanish far from players, what they are called in files),
so they cannot drift apart. Models and textures: tools/make_sky_fauna.py. Who lives where: scripts/fauna.js.
"""
from __future__ import annotations

import json
from pathlib import Path

PACKS = Path(__file__).resolve().parent.parent / "minecraft-pack"
BP, RP = PACKS / "mcportal_skybound", PACKS / "mcportal_skybound_rp"

# Far from every player a creature vanishes by itself (the game does that, no script): never nearer than 48 blocks,
# always beyond 64. The script (fauna_game.js) puts new ones near the players.
DESPAWN = {"despawn_from_distance": {"min_distance": 48, "max_distance": 64}}
NO_FALL = {"triggers": [{"cause": "fall", "deals_damage": False}]}


def write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))


def entity(name, components, groups=None, events=None, egg=True):
    ent = {"description": {"identifier": f"mcfs:{name}", "is_spawnable": egg, "is_summonable": True, "is_experimental": False},
           "components": components}
    if groups:
        ent["component_groups"] = groups
    if events:
        ent["events"] = events
    return {"format_version": "1.21.0", "minecraft:entity": ent}


def walker(family, width, height, health, speed):
    return {
        "minecraft:type_family": {"family": ["mcfs_sky", family, "mob"]},
        "minecraft:collision_box": {"width": width, "height": height},
        "minecraft:health": {"value": health, "max": health},
        "minecraft:movement": {"value": speed},
        "minecraft:movement.basic": {},
        "minecraft:jump.static": {},
        "minecraft:navigation.walk": {"can_path_over_water": True, "avoid_water": True, "avoid_damage_blocks": True},
        "minecraft:can_climb": {},
        "minecraft:physics": {},
        "minecraft:pushable": {"is_pushable": True, "is_pushable_by_piston": True},
        "minecraft:nameable": {},
        "minecraft:leashable": {"soft_distance": 4.0, "hard_distance": 6.0, "max_distance": 10.0},
        "minecraft:damage_sensor": NO_FALL,
        "minecraft:behavior.float": {"priority": 0},
        "minecraft:behavior.random_stroll": {"priority": 6, "speed_multiplier": 0.8},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 6.0, "probability": 0.02},
        "minecraft:behavior.random_look_around": {"priority": 8},
    }


def wolkenschaf():
    """Peaceful. Follows whoever holds wheat, runs when hit, leaves a little wool."""
    c = walker("wolkenschaf", 0.9, 0.95, 8, 0.2)
    c.update({
        "minecraft:despawn": DESPAWN,
        "minecraft:loot": {"table": "loot_tables/entities/mcfs_wolkenschaf.json"},
        "minecraft:behavior.panic": {"priority": 1, "speed_multiplier": 1.25},
        "minecraft:behavior.tempt": {"priority": 3, "speed_multiplier": 1.2, "items": ["wheat"]},
    })
    return entity("wolkenschaf", c)


def himmelshirsch():
    """Neutral while wild: butts back when hit, calms down after a few seconds. Apples tame it; a tame stag carries
    its rider, stays for good and never fights."""
    c = walker("himmelshirsch", 1.1, 1.6, 20, 0.28)
    c.update({
        "minecraft:attack": {"damage": 2},
        "minecraft:follow_range": {"value": 12},
        "minecraft:horse.jump_strength": {"value": 0.8},
        "minecraft:behavior.tempt": {"priority": 4, "speed_multiplier": 1.1, "items": ["apple", "golden_apple"]},
    })
    groups = {
        "mcfs:wild": {
            "minecraft:despawn": DESPAWN,
            "minecraft:tameable": {"probability": 0.34, "tame_items": ["apple", "golden_apple"],
                                   "tame_event": {"event": "mcfs:on_tame", "target": "self"}},
            "minecraft:behavior.hurt_by_target": {"priority": 1},
            "minecraft:on_target_acquired": {"event": "mcfs:anger", "target": "self"},
        },
        "mcfs:angry": {
            "minecraft:angry": {"duration": 8, "broadcast_anger": False, "calm_event": {"event": "mcfs:calm", "target": "self"}},
            "minecraft:behavior.melee_attack": {"priority": 2, "speed_multiplier": 1.4, "track_target": True},
            "minecraft:on_target_escape": {"event": "mcfs:calm", "target": "self"},
        },
        "mcfs:tame": {
            "minecraft:is_tamed": {},
            "minecraft:persistent": {},
            "minecraft:rideable": {"seat_count": 1, "family_types": ["player"], "interact_text": "action.interact.ride.horse",
                                   "seats": {"position": [0.0, 1.3, -0.1]}},
            "minecraft:input_ground_controlled": {},
            "minecraft:can_power_jump": {},
            "minecraft:behavior.player_ride_tamed": {},
            "minecraft:behavior.panic": {"priority": 1, "speed_multiplier": 1.2},
        },
    }
    events = {
        "minecraft:entity_spawned": {"add": {"component_groups": ["mcfs:wild"]}},
        "mcfs:anger": {"add": {"component_groups": ["mcfs:angry"]}},
        "mcfs:calm": {"remove": {"component_groups": ["mcfs:angry"]}},
        "mcfs:on_tame": {"remove": {"component_groups": ["mcfs:wild", "mcfs:angry"]}, "add": {"component_groups": ["mcfs:tame"]}},
    }
    return entity("himmelshirsch", c, groups, events)


def glimmfalter():
    """Peaceful, flies: hovers a few blocks above the ground, comes to glow berries."""
    c = {
        "minecraft:type_family": {"family": ["mcfs_sky", "glimmfalter", "mob"]},
        "minecraft:collision_box": {"width": 0.6, "height": 0.5},
        "minecraft:health": {"value": 4, "max": 4},
        "minecraft:movement": {"value": 0.1},
        "minecraft:flying_speed": {"value": 0.12},
        "minecraft:navigation.hover": {"can_path_over_water": True, "can_sink": False, "can_pass_doors": False,
                                       "can_path_from_air": True, "avoid_water": True, "avoid_damage_blocks": True, "avoid_sun": False},
        "minecraft:movement.hover": {},
        "minecraft:jump.static": {},
        "minecraft:can_fly": {},
        "minecraft:physics": {},
        "minecraft:pushable": {"is_pushable": True, "is_pushable_by_piston": True},
        "minecraft:nameable": {},
        "minecraft:damage_sensor": NO_FALL,
        "minecraft:despawn": DESPAWN,
        "minecraft:behavior.float": {"priority": 0},
        "minecraft:behavior.panic": {"priority": 1, "speed_multiplier": 1.4},
        "minecraft:behavior.tempt": {"priority": 3, "speed_multiplier": 1.2, "items": ["glow_berries"]},
        "minecraft:behavior.random_hover": {"priority": 5, "xz_dist": 8, "y_dist": 6, "y_offset": -1, "interval": 1, "hover_height": [1, 4]},
        "minecraft:behavior.look_at_player": {"priority": 7, "look_distance": 6.0, "probability": 0.02},
    }
    return entity("glimmfalter", c)


def client(name, material, animations, egg):
    return {"format_version": "1.10.0", "minecraft:client_entity": {"description": {
        "identifier": f"mcfs:{name}",
        "materials": {"default": material},
        "textures": {"default": f"textures/entity/mcfs_{name}"},
        "geometry": {"default": f"geometry.mcfs.{name}"},
        "animations": animations,
        "scripts": {"animate": list(animations)},
        "render_controllers": ["controller.render.mcfs_fauna"],
        "spawn_egg": {"base_color": egg[0], "overlay_color": egg[1]},
    }}}


SWING = "Math.cos(query.modified_distance_moved * 38.17) * 35.0 * Math.min(1.0, query.modified_move_speed * 2.5)"
FLAP = "Math.sin(query.life_time * 900.0) * 42.0"

ANIMATIONS = {"format_version": "1.8.0", "animations": {
    "animation.mcfs.fauna.walk": {"loop": True, "bones": {
        "leg0": {"rotation": [SWING, 0, 0]}, "leg1": {"rotation": [f"-({SWING})", 0, 0]},
        "leg2": {"rotation": [f"-({SWING})", 0, 0]}, "leg3": {"rotation": [SWING, 0, 0]}}},
    "animation.mcfs.fauna.look": {"loop": True, "bones": {
        "head": {"rotation": ["query.target_x_rotation", "query.target_y_rotation", 0]}}},
    "animation.mcfs.hirsch.look": {"loop": True, "bones": {
        "neck": {"rotation": [0, "query.target_y_rotation * 0.7", 0]},
        "head": {"rotation": ["query.target_x_rotation", "query.target_y_rotation * 0.3", 0]}}},
    "animation.mcfs.falter.fly": {"loop": True, "bones": {
        "wing_l": {"rotation": [0, 0, f"{FLAP} + 12.0"]}, "wing_r": {"rotation": [0, 0, f"-({FLAP}) - 12.0"]},
        "body": {"position": [0, "Math.sin(query.life_time * 180.0) * 0.8", 0]}}},
}}

RENDER = {"format_version": "1.8.0", "render_controllers": {"controller.render.mcfs_fauna": {
    "geometry": "Geometry.default", "materials": [{"*": "Material.default"}], "textures": ["Texture.default"]}}}

LOOT = {"pools": [{"rolls": 1, "entries": [{"type": "item", "name": "minecraft:white_wool", "weight": 1,
                                            "functions": [{"function": "set_count", "count": {"min": 0, "max": 1}}]}]}]}

# A try whether the game's own spawning works in the biome of an own dimension. fauna_game.js counts what arrives
# without the script ("other") - until that is known, the script is what fills the sky.
SPAWN_RULE = {"format_version": "1.8.0", "minecraft:spawn_rules": {
    "description": {"identifier": "mcfs:wolkenschaf", "population_control": "animal"},
    "conditions": [{
        "minecraft:spawns_on_surface": {},
        "minecraft:brightness_filter": {"min": 7, "max": 15, "adjust_for_weather": False},
        "minecraft:weight": {"default": 8},
        "minecraft:herd": {"min_size": 2, "max_size": 3},
        "minecraft:density_limit": {"surface": 4},
        "minecraft:biome_filter": {"test": "has_biome_tag", "operator": "==", "value": "mcfs_skybound"},
    }]}}


def main() -> None:
    for name, data in (("wolkenschaf", wolkenschaf()), ("himmelshirsch", himmelshirsch()), ("glimmfalter", glimmfalter())):
        write(BP / "entities" / f"mcfs_{name}.json", data)
    write(BP / "loot_tables" / "entities" / "mcfs_wolkenschaf.json", LOOT)
    write(BP / "spawn_rules" / "mcfs_wolkenschaf.json", SPAWN_RULE)
    walk = {"walk": "animation.mcfs.fauna.walk"}
    write(RP / "entity" / "mcfs_wolkenschaf.entity.json",
          client("wolkenschaf", "entity_alphatest", {**walk, "look": "animation.mcfs.fauna.look"}, ("#f4f7ff", "#8fb4e8")))
    write(RP / "entity" / "mcfs_himmelshirsch.entity.json",
          client("himmelshirsch", "entity_emissive_alpha", {**walk, "look": "animation.mcfs.hirsch.look"}, ("#efe8d8", "#60e2d6")))
    write(RP / "entity" / "mcfs_glimmfalter.entity.json",
          client("glimmfalter", "entity_emissive_alpha", {"fly": "animation.mcfs.falter.fly"}, ("#5c3ea8", "#e2ffee")))
    write(RP / "animations" / "mcfs_fauna.animation.json", ANIMATIONS)
    write(RP / "render_controllers" / "mcfs_fauna.render_controllers.json", RENDER)
    print("3 creatures written")


if __name__ == "__main__":
    main()
