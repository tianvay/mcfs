"""Generate the creatures of the clockwork city (packs mcportal_uhrwerk / mcportal_uhrwerk_rp) from Mojang's
vanilla definitions - foes of the sleeping quarters, peaceful inhabitants of the awake ones.

Run on the development PC after cloning bedrock-samples (see tools/make_colors.py), after a change to MOBS and after
Minecraft updates that change one of the vanilla mobs used here. Run it AFTER tools/make_uhrwerk.py, which writes
the name files anew:

    python -I tools/make_uhrwerk_fauna.py <bedrock-samples> [preview-dir]

Writes for every mob in MOBS
  mcportal_uhrwerk/entities/uw_<name>.json            behavior: the vanilla mob (runtime_identifier) with its own
                                                       size, families, loot; never turns into another mob
  mcportal_uhrwerk_rp/entity/uw_<name>.entity.json    client: own model, own texture, own animations
  mcportal_uhrwerk_rp/models/entity/mcfs_uw_<name>.geo.json, textures/entity/mcfs_uw_<name>.png
                                                       the model, box by box (tools/make_uhrwerk_models.py)
  mcportal_uhrwerk_rp/animations/mcfs_uw_fauna.animation.json, render_controllers/mcfs_uw_fauna.render_controllers.json
and mcportal_uhrwerk/loot_tables/entities/mcfs_uw_foe.json, the names in texts/*.lang.
Only the behavior comes from the game's mob; nothing of its looks is used. With a preview directory all models are
drawn onto one sheet there (wesen.png), to judge the shapes without starting the game.
Which creature lives where, and how many: scripts/fauna.js (its KINDS must name the same creatures - a test checks).
Every change needs a new version in both manifests.
"""
from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))  # -I leaves the script's folder out
from make_bosses import _prune, load, strip_transformations, write
import make_uhrwerk_models as models

PACKS = Path(__file__).resolve().parent.parent / "minecraft-pack"
BP, RP = PACKS / "mcportal_uhrwerk", PACKS / "mcportal_uhrwerk_rp"

FAMILY, FOE, FRIEND, SPARK = "mcfs_uw", "mcfs_uw_foe", "mcfs_uw_friend", "mcfs_uw_spark"
NO_ZOMBIE_EXTRAS = ["baby", "jockey", "rider", "zombie_horse", "can_break_doors"]

# name: base = vanilla mob whose behavior it has; box = (width, height) in blocks, fitting the model;
# anim = what moves (ANIMATIONS below);
# drop = components taken away (part of the name); drop_groups = component groups taken away (part of the name);
# look = component groups added by the event mcfs:look (the script fires it after spawning);
# egg = colours of the spawn egg (to try a creature in creative mode)
MOBS = {
    # --- foes of the sleeping quarters ---------------------------------------------------------------------------------
    "sturmgeist": dict(base="vex", box=(0.6, 0.9), anim="float flap_slow", de="Sturmgeist", en="Storm Spirit", foe=True, spark=True, egg=("#8fb4ee", "#e8f2ff")),
    "blitzkobold": dict(base="zombie", box=(0.5, 1.2), anim="walk2 look", de="Blitzkobold", en="Lightning Goblin", foe=True, speed=1.5, spark=True,
                        drop_groups=NO_ZOMBIE_EXTRAS, egg=("#f2dc2a", "#4a6a2a")),
    "schlackenkriecher": dict(base="magma_cube", box=None, anim="", de="Schlackenkriecher", en="Slag Crawler", foe=True, egg=("#2a2422", "#ff7a1a")),
    "rostgeist": dict(base="skeleton", box=(0.6, 2.0), anim="walk2 look", de="Rostgeist", en="Rust Ghost", foe=True, melee="minecraft:melee_attack",
                      drop=["ranged_attack", "shooter", "minecraft:equipment"], drop_groups=["ranged"], egg=("#a4401c", "#3a2018")),
    "schlammschleicher": dict(base="drowned", box=(0.7, 1.35), anim="walk2 look", de="Schlammschleicher", en="Mud Lurker", foe=True,
                              drop_groups=["baby", "jockey", "rider", "can_break_doors"], egg=("#6a4a26", "#2a3a2a")),
    "dornenkriecher": dict(base="spider", box=(1.2, 0.8), anim="crawl look", de="Dornenkriecher", en="Thorn Crawler", foe=True, egg=("#6c8468", "#2a3a22")),
    "uhrwerk_kobold": dict(base="zombie", box=(0.5, 1.2), anim="walk2 look key", de="Uhrwerk-Kobold", en="Clockwork Goblin", foe=True, speed=1.2,
                           drop_groups=NO_ZOMBIE_EXTRAS, egg=("#b88a32", "#c22a1a")),
    "nebelschwinge": dict(base="phantom", box=(0.9, 0.4), anim="flap_slow tail", de="Nebelschwinge", en="Fog Wing", foe=True, egg=("#8c8c96", "#dcdce6")),
    "funkenkaefer_wild": dict(base="endermite", box=(0.4, 0.3), anim="crawl_small", de="Wilder Funkenkäfer", en="Wild Spark Beetle", foe=True, spark=True,
                              egg=("#3a1a5a", "#c8a0ff")),
    # --- peaceful inhabitants --------------------------------------------------------------------------------------------
    "aufziehmaus": dict(base="rabbit", box=(0.35, 0.35), anim="walk4 look tail key_up", de="Aufziehmaus", en="Wind-up Mouse", egg=("#c49a3a", "#6a4a1a")),
    "laternenwaerter": dict(base="wandering_trader", box=(0.6, 1.95), anim="walk2_calm look", de="Laternenwärter", en="Lamplighter",
                            drop=["drink_potion", "drink_milk", "trade", "minecraft:timer", "spawn_entity"], drop_groups=["despawning", "managed"], egg=("#22222e", "#ffc860")),
    "sturmkraehe": dict(base="parrot", box=(0.4, 0.65), anim="walk2_bird look flap_air", de="Sturmkrähe", en="Storm Crow", egg=("#14142e", "#5a6aa0")),
    "wetterhahn": dict(base="chicken", box=(0.5, 0.9), anim="walk2_bird look flap_air", de="Wetterhahn", en="Weathercock", egg=("#d0a23a", "#c22a1a")),
    "glutkater": dict(base="cat", box=(0.5, 0.65), anim="walk4 look tail", de="Glutkater", en="Ember Cat", look=["minecraft:cat_red"], egg=("#f08a1a", "#ffd24a")),
    "schmiedegolem": dict(base="iron_golem", box=(1.3, 2.6), anim="walk2_calm look", de="Schmiedegolem", en="Forge Golem", egg=("#b86a44", "#5a3a2a")),
    "kupferfrosch": dict(base="frog", box=(0.5, 0.4), anim="walk4", de="Kupferfrosch", en="Copper Frog", egg=("#c0704a", "#5cb098")),
    "kanalotter": dict(base="axolotl", box=(0.6, 0.4), anim="walk4 look tail", de="Kanalotter", en="Canal Otter", look=["axolotl_wild"], egg=("#6a4426", "#c8a880")),
    "messingbiene": dict(base="bee", box=(0.5, 0.5), anim="flap float", de="Messingbiene", en="Brass Bee", egg=("#d8aa3a", "#3a2a12")),
    "gaertnergolem": dict(base="copper_golem", box=(0.6, 1.1), anim="walk2_calm look", de="Gärtnergolem", en="Gardener Golem",
                          drop=["minecraft:persistent"], drop_groups=["statue", "oxidizing"], egg=("#c0704a", "#4aa86a")),
    "hafenmoewe": dict(base="parrot", box=(0.4, 0.65), anim="walk2_bird look flap_air", de="Hafenmöwe", en="Harbour Gull", egg=("#f2f2f2", "#f0b020")),
    "lastenlama": dict(base="llama", box=(0.9, 1.9), anim="walk4 look", de="Lastenlama", en="Pack Llama", egg=("#e8dcc0", "#b04a3a")),
    "blechkatze": dict(base="cat", box=(0.5, 0.65), anim="walk4 look tail", de="Blechkatze", en="Tin Cat", look=["minecraft:cat_british"], egg=("#b0b4bc", "#5a5e66")),
    "funkenkaefer_zahm": dict(base="silverfish", box=(0.4, 0.3), anim="crawl_small", de="Funkenkäfer", en="Spark Beetle", spark=True,
                              drop=["nearest_attackable_target", "hurt_by_target", "melee", "silverfish_merge", "silverfish_wake", "minecraft:attack"],
                              drop_groups=["angry"], egg=("#9aa8c8", "#60a0ff")),
}

# What a foe leaves behind: small things of the city, nothing rare.
FOE_LOOT = {"pools": [
    {"rolls": 1, "entries": [
        {"type": "item", "name": "minecraft:copper_ingot", "weight": 4, "functions": [{"function": "set_count", "count": {"min": 0, "max": 2}}]},
        {"type": "item", "name": "minecraft:iron_nugget", "weight": 4, "functions": [{"function": "set_count", "count": {"min": 1, "max": 3}}]},
        {"type": "item", "name": "minecraft:redstone", "weight": 3, "functions": [{"function": "set_count", "count": {"min": 0, "max": 2}}]},
        {"type": "item", "name": "minecraft:gold_nugget", "weight": 2, "functions": [{"function": "set_count", "count": {"min": 1, "max": 2}}]},
        {"type": "empty", "weight": 4}]},
    {"rolls": 1, "entries": [{"type": "item", "name": "minecraft:clock", "weight": 1}, {"type": "empty", "weight": 24}]},
]}


def each_set(ent: dict):
    """the components and every component group: the places a component can sit"""
    yield ent["components"]
    yield from ent.get("component_groups", {}).values()


def behavior(samples: Path, name: str, m: dict) -> dict:
    data = load(samples / "behavior_pack" / "entities" / f"{m['base']}.json")
    ent = data["minecraft:entity"]
    for key in ("component_groups", "events"):  # the phantom has neither
        ent[key] = ent.get(key) or {}
    desc = ent["description"]
    desc["identifier"] = f"mcfs:uw_{name}"
    desc["runtime_identifier"] = f"minecraft:{m['base']}"  # behaves like the vanilla mob
    desc["is_spawnable"] = True   # a spawn egg, for trying it out in creative mode
    desc["is_summonable"] = True
    strip_transformations(ent)
    # whole groups that do not belong to this creature (babies, riders, bows ...)
    gone = {g for g in ent["component_groups"] if any(part in g for part in m.get("drop_groups", []))}
    for g in gone:
        ent["component_groups"].pop(g)
    for key in ("components", "component_groups", "events"):
        ent[key] = _prune(ent[key], set(), gone)
    if m.get("melee"):  # what the vanilla mob only does in a special mode is its way of life here
        ent["components"].update(copy.deepcopy(ent["component_groups"][m["melee"]]))
    drop = ["burns_in_daylight"] + m.get("drop", [])
    families = [FAMILY, FOE if m.get("foe") else FRIEND] + ([SPARK] if m.get("spark") else [])
    tagged = 0
    for comps in each_set(ent):
        for key in [k for k in comps if any(part in k for part in drop)]:
            comps.pop(key)
        if "minecraft:type_family" in comps:
            comps["minecraft:type_family"]["family"] = list(comps["minecraft:type_family"]["family"]) + families
            tagged += 1
        comps.pop("minecraft:scale", None)   # the model has its true size; young ones look like grown ones
        if m["box"] and "minecraft:collision_box" in comps:
            comps["minecraft:collision_box"] = {"width": m["box"][0], "height": m["box"][1]}
        if m.get("speed") and isinstance(comps.get("minecraft:movement"), dict) and "value" in comps["minecraft:movement"]:
            comps["minecraft:movement"]["value"] = round(comps["minecraft:movement"]["value"] * m["speed"], 3)
        if m.get("foe"):
            comps.pop("minecraft:loot", None)
    comps = ent["components"]
    assert tagged, name  # some mobs carry their families in the adult/baby groups
    if m["box"]:
        comps["minecraft:collision_box"] = {"width": m["box"][0], "height": m["box"][1]}
    if m.get("foe"):
        comps["minecraft:loot"] = {"table": "loot_tables/entities/mcfs_uw_foe.json"}
    comps.setdefault("minecraft:despawn", {"despawn_from_distance": {}})  # far from every player the game removes it
    if m.get("look"):
        for g in m["look"]:
            assert g in ent["component_groups"], (name, g)
        ent["events"]["mcfs:look"] = {"add": {"component_groups": m["look"]}}
    return data


SWING = "Math.cos(query.modified_distance_moved * 38.17) * {0} * Math.min(1.0, query.modified_move_speed * 2.5)"
AIR = "(query.is_on_ground ? 0.0 : 1.0)"


def _walk2(deg, arms):
    a = SWING.format(deg)
    b = SWING.format(deg * arms)
    return {"loop": True, "bones": {"leg0": {"rotation": [a, 0, 0]}, "leg1": {"rotation": [f"-({a})", 0, 0]},
                                    "arm_l": {"rotation": [b, 0, 0]}, "arm_r": {"rotation": [f"-({b})", 0, 0]}}}


def _crawl(deg):
    a = SWING.format(deg)
    return {"loop": True, "bones": {f"leg{i}": {"rotation": [0, a if i % 2 == 0 else f"-({a})", 0]} for i in range(6)}}


def _flap(speed, deg, rest, air=False):
    f = f"(Math.sin(query.life_time * {speed}) * {deg} + {rest})" + (f" * {AIR}" if air else "")
    return {"loop": True, "bones": {"wing_l": {"rotation": [0, 0, f]}, "wing_r": {"rotation": [0, 0, f"-({f})"]}}}


W4 = SWING.format(35.0)
ANIMATIONS = {
    "walk4": {"loop": True, "bones": {"leg0": {"rotation": [W4, 0, 0]}, "leg1": {"rotation": [f"-({W4})", 0, 0]},
                                      "leg2": {"rotation": [f"-({W4})", 0, 0]}, "leg3": {"rotation": [W4, 0, 0]}}},
    "walk2": _walk2(45.0, 1.0),          # goblins and ghosts swing their arms
    "walk2_calm": _walk2(28.0, 0.35),    # who carries a lantern or a watering can keeps the arms still
    "walk2_bird": {"loop": True, "bones": {"leg0": {"rotation": [W4, 0, 0]}, "leg1": {"rotation": [f"-({W4})", 0, 0]}}},
    "look": {"loop": True, "bones": {"head": {"rotation": ["query.target_x_rotation", "query.target_y_rotation", 0]}}},
    "crawl": _crawl(22.0),
    "crawl_small": _crawl(30.0),
    "flap": _flap(1400.0, 30.0, 10.0),
    "flap_slow": _flap(300.0, 22.0, 4.0),
    "flap_air": _flap(900.0, 35.0, 75.0, air=True),   # wings lie at the body on the ground
    "float": {"loop": True, "bones": {"body": {"position": [0, "Math.sin(query.life_time * 160.0) * 0.8", 0]}}},
    "tail": {"loop": True, "bones": {"tail": {"rotation": [0, "Math.sin(query.life_time * 140.0) * 14.0", 0]}}},
    "key": {"loop": True, "bones": {"key": {"rotation": [0, 0, "query.life_time * 150.0"]}}},
    "key_up": {"loop": True, "bones": {"key": {"rotation": [0, "query.life_time * 150.0", 0]}}},
}

RENDER = {"format_version": "1.8.0", "render_controllers": {"controller.render.mcfs_uw_fauna": {
    "geometry": "Geometry.default", "materials": [{"*": "Material.default"}], "textures": ["Texture.default"]}}}


def client(name: str, m: dict) -> dict:
    anims = {a: f"animation.mcfs.uw.{a}" for a in m["anim"].split()}
    for a in anims:
        assert a in ANIMATIONS, (name, a)
    desc = {
        "identifier": f"mcfs:uw_{name}",
        # alpha of the texture: 255 lit by the world, low glows by itself, 0 is not there
        "materials": {"default": "entity_emissive_alpha"},
        "textures": {"default": f"textures/entity/mcfs_uw_{name}"},
        "geometry": {"default": f"geometry.mcfs.uw_{name}"},
        "animations": anims,
        "scripts": {"animate": list(anims)},
        "render_controllers": ["controller.render.mcfs_uw_fauna"],
        "spawn_egg": {"base_color": m["egg"][0], "overlay_color": m["egg"][1]},
    }
    if m["base"] == "magma_cube":   # the game keeps its size in the variant (1, 2 or 4)
        desc["scripts"]["scale"] = "query.variant"
    return {"format_version": "1.10.0", "minecraft:client_entity": {"description": desc}}


def model(name: str, preview: dict | None) -> None:
    mod = models.MODELS[name]()
    geo, img = mod.build()
    path = RP / "models" / "entity" / f"mcfs_uw_{name}.geo.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((json.dumps(geo, indent=1) + "\n").encode("utf-8"))
    tex = RP / "textures" / "entity" / f"mcfs_uw_{name}.png"
    tex.parent.mkdir(parents=True, exist_ok=True)
    img.save(tex)
    if preview is not None:
        preview[name] = models.picture(mod, img)


def names(lang: str, lines: list[str]) -> None:
    path = RP / "texts" / f"{lang}.lang"
    keep = [ln for ln in path.read_text(encoding="utf-8").splitlines() if ln and "entity.mcfs:uw_" not in ln]
    path.write_text("\n".join(keep + lines) + "\n", encoding="utf-8", newline="\n")


def main(samples: Path, preview_dir: Path | None = None) -> None:
    assert list(models.MODELS) == list(MOBS), "every creature has its model"
    preview = {} if preview_dir else None
    for folder, pattern in ((BP / "entities", "uw_*.json"), (RP / "entity", "uw_*.entity.json"),
                            (RP / "models" / "entity", "mcfs_uw_*.geo.json"), (RP / "textures" / "entity", "mcfs_uw_*.png")):
        for old in folder.glob(pattern) if folder.is_dir() else []:
            old.unlink()
    for name, m in MOBS.items():
        write(BP / "entities" / f"uw_{name}.json", behavior(samples, name, m))
        write(RP / "entity" / f"uw_{name}.entity.json", client(name, m))
        model(name, preview)
    write(RP / "render_controllers" / "mcfs_uw_fauna.render_controllers.json", RENDER)
    write(RP / "animations" / "mcfs_uw_fauna.animation.json",
          {"format_version": "1.8.0", "animations": {f"animation.mcfs.uw.{k}": v for k, v in ANIMATIONS.items()}})
    if preview_dir:
        preview_dir.mkdir(parents=True, exist_ok=True)
        models.sheet(preview, preview_dir / "wesen.png")
    write(BP / "loot_tables" / "entities" / "mcfs_uw_foe.json", FOE_LOOT)
    for lang, key in (("de_DE", "de"), ("en_US", "en")):
        names(lang, [f"entity.mcfs:uw_{n}.name={m[key]}" for n, m in MOBS.items()]
              + [f"item.spawn_egg.entity.mcfs:uw_{n}.name={m[key]}" + (" (Spawn-Ei)" if key == "de" else " Spawn Egg") for n, m in MOBS.items()])
    print(f"{len(MOBS)} creatures written")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else None)
