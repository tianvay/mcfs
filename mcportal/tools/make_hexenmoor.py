"""Write the data of the Hexenmoor: dimension, biome, the five brews and the travel potion with their brewing
recipes, their pictures, the particles, haze, atmosphere and names.

Run on the development PC after changing a brew, a colour or a particle:

    python -I tools/make_hexenmoor.py [preview-dir]

Writes into minecraft-pack/mcportal_hexenmoor (behavior) and minecraft-pack/mcportal_hexenmoor_rp (graphics).
Manifests and scripts/ are written by hand. Raise both versions after every run, or clients keep old files.

The chain at the brewing stand (the first step is the game's own awkward potion):
  water bottle + nether wart     -> awkward potion
  + brown mushroom               -> Modriger Sud
  + sweet berries                -> Dornensud
  + cocoa beans                  -> Bitterer Sud
  + glow berries                 -> Glimmender Sud
  + glowstone dust               -> Leuchtender Sud
  + end rod                      -> Hexenflug-Trank (drinking it takes one to the moor)
What a brew does when it is drunk is the script's business (scripts/brews.js); the numbers there and the texts here
belong together.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))   # with -I the script's folder is not searched

from PIL import Image  # noqa: E402

import make_hexenmoor_fauna as fauna  # noqa: E402

PACKS = Path(__file__).resolve().parent.parent / "minecraft-pack"
BP, RP = PACKS / "mcportal_hexenmoor", PACKS / "mcportal_hexenmoor_rp"
UHRWERK_AIR = PACKS / "mcportal_uhrwerk_rp" / "atmospherics" / "mcfs_uhrwerk_atmospherics.json"
DIM = "mcfs:hexenmoor"

# id, German name, English name, colour of the liquid, the reagent that makes it, what it is made from, glint
BREWS = [
    ("modriger_sud", "Modriger Sud", "Murky Brew", (122, 86, 51), "minecraft:brown_mushroom", "minecraft:potion_type:awkward", False),
    ("dornensud", "Dornensud", "Thorn Brew", (176, 50, 82), "minecraft:sweet_berries", "mcfs:modriger_sud", False),
    ("bitterer_sud", "Bitterer Sud", "Bitter Brew", (98, 62, 30), "minecraft:cocoa_beans", "mcfs:dornensud", False),
    ("glimmender_sud", "Glimmender Sud", "Glimmering Brew", (236, 146, 58), "minecraft:glow_berries", "mcfs:bitterer_sud", False),
    ("leuchtender_sud", "Leuchtender Sud", "Shining Brew", (240, 220, 84), "minecraft:glowstone_dust", "mcfs:glimmender_sud", True),
    ("hexenflug_trank", "Hexenflug-Trank", "Witch's Flight Potion", (166, 124, 255), "minecraft:end_rod", "mcfs:leuchtender_sud", True),
]

# name: material, texture, colour, lifetime (s), size, speed, acceleration (x, y, z), drag, direction
PARTICLES = {
    "hm_spore": ("particles_blend", "dot", (0.66, 0.50, 0.32), (1.4, 2.6), 0.10, (0.05, 0.4), (0, -0.25, 0), 1.2, "any"),
    "hm_thorn": ("particles_add", "dot", (1.0, 0.22, 0.34), (0.5, 1.0), 0.10, (0.1, 0.5), (0, 0.3, 0), 2.0, "up"),
    "hm_ember": ("particles_add", "dot", (1.0, 0.60, 0.16), (0.5, 1.2), 0.10, (0.1, 0.6), (0, 0.9, 0), 1.5, "up"),
    "hm_firefly": ("particles_add", "dot", (0.80, 1.0, 0.32), (2.0, 4.0), 0.07, (0.1, 0.35), (0, 0.02, 0), 0.6, "any"),
    "hm_gold": ("particles_add", "star", (1.0, 0.86, 0.34), (0.8, 1.7), 0.15, (0.05, 0.5), (0, -0.15, 0), 1.2, "any"),
    "hm_violet": ("particles_add", "dot", (0.72, 0.42, 1.0), (0.9, 1.7), 0.13, (0.1, 0.4), (0, 1.1, 0), 1.0, "up"),
    "hm_green": ("particles_add", "dot", (0.50, 1.0, 0.30), (2.0, 3.6), 0.24, (0.05, 0.25), (0, 0.45, 0), 0.8, "up"),
    "hm_mist": ("particles_blend", "mist", (0.62, 0.60, 0.74), (7.0, 11.0), 3.2, (0.02, 0.12), (0, 0.0, 0), 0.1, "any"),
    "hm_beam": ("particles_add", "dot", (1.0, 0.95, 0.70), (1.2, 1.8), 0.55, (0.0, 0.05), (0, 0.6, 0), 0.2, "up"),
}


def write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(text.encode("utf-8"))


# ---------------------------------------------------------------- the dimension

def dimension():
    write(BP / "dimensions" / "hexenmoor.json", {
        "format_version": "1.26.50",
        "minecraft:dimension": {
            "description": {"identifier": DIM},
            "components": {
                "minecraft:dimension_height": {"min_y": -64, "height_range": 384},
                "minecraft:generation": {"generator_type": "void"},
                "minecraft:default_biome": {"biome": DIM},
            },
        },
    })
    # The biome is stored in every chunk: never rename it.
    write(BP / "biomes" / "hexenmoor.biome.json", {
        "format_version": "1.21.110",
        "minecraft:biome": {
            "description": {"identifier": DIM},
            "components": {
                "minecraft:climate": {"temperature": 0.8, "downfall": 0.0, "snow_accumulation": [0.0, 0.125]},
                "minecraft:tags": {"tags": ["mcfs_hexenmoor"]},
            },
        },
    })
    write(RP / "biomes" / "hexenmoor.client_biome.json", {
        "format_version": "1.21.70",
        "minecraft:client_biome": {
            "description": {"identifier": DIM},
            "components": {
                "minecraft:sky_color": {"sky_color": "#130f24"},
                "minecraft:fog_appearance": {"fog_identifier": "mcfs:hexenmoor"},
                "minecraft:water_appearance": {"surface_color": "#070d0c"},
                "minecraft:grass_appearance": {"color": "#3a4a36"},
                "minecraft:foliage_appearance": {"color": "#36452f"},
                "minecraft:atmosphere_identifier": {"atmosphere_identifier": "mcfs:hexenmoor_atmospherics"},
            },
        },
    })
    # Thick: from the witches' ring one sees the lanterns of the boardwalk and no further. The hut comes out of the
    # fog as an outline when one reaches the lake (70 blocks) - first its lit windows, then the hat.
    write(RP / "fogs" / "mcfs_hexenmoor_fog_setting.json", {
        "format_version": "1.16.100",
        "minecraft:fog_settings": {
            "description": {"identifier": "mcfs:hexenmoor"},
            "distance": {
                "air": {"fog_start": 2.0, "fog_end": 128.0, "fog_color": "#1b1730", "render_distance_type": "fixed"},
                "water": {"fog_start": 0.0, "fog_end": 9.0, "fog_color": "#060c0a", "render_distance_type": "fixed"},
            },
        },
    })
    # With Vibrant Visuals the haze takes its colour from the horizon of the atmosphere, not from fog_color: an own
    # atmosphere, dusk at every hour. The other curves are the clockwork city's, which are the game's.
    air = json.loads(UHRWERK_AIR.read_text(encoding="utf-8"))
    body = air["minecraft:atmosphere_settings"]
    body["description"]["identifier"] = "mcfs:hexenmoor_atmospherics"
    body["sky_zenith_color"] = {"0.0": [16, 12, 34], "0.25": [12, 9, 26], "0.5": [5, 4, 12], "0.75": [12, 9, 26]}
    body["sky_horizon_color"] = {"0.0": [34, 28, 56], "0.25": [42, 30, 52], "0.35": [26, 22, 44], "0.5": [14, 13, 26], "0.65": [26, 22, 44], "0.75": [42, 30, 52], "0.84": [36, 30, 58]}
    write(RP / "atmospherics" / "mcfs_hexenmoor_atmospherics.json", air)


# ---------------------------------------------------------------- brews

def bottle(colour, glint: bool) -> Image.Image:
    """A round flask, 16 x 16, in the manner of the game's potions."""
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = img.load()
    glass, edge, cork = (206, 214, 226, 255), (58, 52, 70, 255), (150, 104, 62, 255)
    for x in (7, 8):
        px[x, 1] = cork
        px[x, 2] = cork
    for y in (3, 4, 5):
        px[6, y] = edge
        px[9, y] = edge
        px[7, y] = glass
        px[8, y] = (236, 240, 248, 255)
    r, g, b = colour
    for y in range(6, 15):
        for x in range(2, 14):
            d = ((x - 7.5) ** 2 + (y - 10) ** 2) ** 0.5
            if d > 5.2:
                continue
            if d > 4.2:
                px[x, y] = edge
            elif y < 8:
                px[x, y] = glass
            else:
                f = 1.0 - (x - 4) * 0.045 - (y - 8) * 0.03
                px[x, y] = (min(255, int(r * f + 18)), min(255, int(g * f + 18)), min(255, int(b * f + 18)), 255)
    px[5, 9] = (255, 255, 255, 255)
    px[5, 10] = (255, 255, 255, 200)
    if glint:
        for x, y in ((9, 10), (7, 12), (10, 12)):
            px[x, y] = (255, 255, 230, 255)
    return img


def brews(preview: Path | None):
    textures, de, en = {}, [], []
    for name, de_name, en_name, colour, reagent, source, glint in BREWS:
        ident = f"mcfs:{name}"
        comps = {
            "minecraft:icon": f"mcfs_{name}",
            "minecraft:display_name": {"value": de_name},
            "minecraft:max_stack_size": 1,
            "minecraft:use_animation": "drink",
            "minecraft:use_modifiers": {"use_duration": 1.6, "movement_modifier": 0.35},
            "minecraft:food": {"nutrition": 0, "saturation_modifier": 0.0, "can_always_eat": True, "using_converts_to": "minecraft:glass_bottle"},
        }
        if glint:
            comps["minecraft:glint"] = True
        write(BP / "items" / f"{name}.json", {
            "format_version": "1.21.50",
            "minecraft:item": {"description": {"identifier": ident, "menu_category": {"category": "items"}}, "components": comps},
        })
        write(BP / "recipes" / f"brew_{name}.json", {
            "format_version": "1.20.10",
            "minecraft:recipe_brewing_mix": {
                "description": {"identifier": f"mcfs:brew_{name}"},
                "tags": ["brewing_stand"],
                "input": source,
                "reagent": reagent,
                "output": ident,
            },
        })
        img = bottle(colour, glint)
        path = RP / "textures" / "items" / f"mcfs_{name}.png"
        path.parent.mkdir(parents=True, exist_ok=True)
        img.save(path)
        if preview:
            preview.mkdir(parents=True, exist_ok=True)
            img.resize((128, 128), Image.NEAREST).save(preview / f"{name}.png")
        textures[f"mcfs_{name}"] = {"textures": f"textures/items/mcfs_{name}"}
        de.append(f"item.{ident}={de_name}")
        en.append(f"item.{ident}={en_name}")
    return textures, de, en


# ---------------------------------------------------------------- particles

def particle_textures():
    folder = RP / "textures" / "particle"
    folder.mkdir(parents=True, exist_ok=True)
    dot = Image.new("RGBA", (8, 8), (0, 0, 0, 0))
    star = Image.new("RGBA", (8, 8), (0, 0, 0, 0))
    for x in range(8):
        for y in range(8):
            d = ((x - 3.5) ** 2 + (y - 3.5) ** 2) ** 0.5
            a = max(0.0, 1.0 - d / 3.8)
            dot.putpixel((x, y), (255, 255, 255, int(255 * a * a)))
            arm = max(0.0, 1.0 - abs(x - 3.5) / 4.0) if abs(y - 3.5) < 1 else max(0.0, 1.0 - abs(y - 3.5) / 4.0) if abs(x - 3.5) < 1 else 0.0
            star.putpixel((x, y), (255, 255, 255, int(255 * max(arm, a * a * 0.6))))
    dot.save(folder / "mcfs_hm_dot.png")
    # Mist is drawn four blocks wide: it needs many pixels and an edge that fades to nothing, or one sees squares.
    mist = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    for x in range(64):
        for y in range(64):
            d = (((x - 31.5) / 31.5) ** 2 + ((y - 31.5) / 31.5) ** 2) ** 0.5
            a = max(0.0, 1.0 - d) ** 2.2
            mist.putpixel((x, y), (255, 255, 255, int(255 * a)))
    mist.save(folder / "mcfs_hm_mist.png")
    star.save(folder / "mcfs_hm_star.png")


def particles():
    particle_textures()
    for name, (material, tex, colour, life, size, speed, accel, drag, direction) in PARTICLES.items():
        fade = "(1 - variable.particle_age / variable.particle_lifetime)"
        grow = f"{size} * (0.5 + variable.particle_age / variable.particle_lifetime)" if name == "hm_green" else f"{size} * {fade}"
        if name == "hm_firefly":
            grow = f"{size} * (0.55 + 0.45 * math.sin(variable.particle_age * 420))"
        alpha = 1.0
        if name == "hm_mist":  # a big soft veil that comes and goes
            grow = f"{size} + 1.6 * variable.particle_age / variable.particle_lifetime"
            alpha = "0.32 * math.sin(variable.particle_age / variable.particle_lifetime * 180)"
        px = 64 if tex == "mist" else 8
        aim = ["math.random(-1, 1)", "math.random(0.2, 1)" if direction == "up" else "math.random(-1, 1)", "math.random(-1, 1)"]
        write(RP / "particles" / f"{name}.json", {
            "format_version": "1.10.0",
            "particle_effect": {
                "description": {
                    "identifier": f"mcfs:{name}",
                    "basic_render_parameters": {"material": material, "texture": f"textures/particle/mcfs_hm_{tex}"},
                },
                "components": {
                    "minecraft:emitter_rate_instant": {"num_particles": 1},
                    "minecraft:emitter_lifetime_once": {"active_time": 0},
                    "minecraft:emitter_shape_point": {"direction": aim},
                    "minecraft:particle_lifetime_expression": {"max_lifetime": f"math.random({life[0]}, {life[1]})"},
                    "minecraft:particle_initial_speed": f"math.random({speed[0]}, {speed[1]})",
                    "minecraft:particle_motion_dynamic": {"linear_acceleration": list(accel), "linear_drag_coefficient": drag},
                    "minecraft:particle_appearance_billboard": {
                        "size": [grow, grow],
                        "facing_camera_mode": "rotate_xyz",
                        "uv": {"texture_width": px, "texture_height": px, "uv": [0, 0], "uv_size": [px, px]},
                    },
                    "minecraft:particle_appearance_tinting": {"color": [colour[0], colour[1], colour[2], alpha]},
                },
            },
        })


def main():
    preview = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    dimension()
    textures, de, en = brews(preview)
    more, de2, en2 = fauna.write_all(BP, RP, write, preview)   # everybody who lives there, broom and hat
    textures.update(more)
    write(RP / "textures" / "item_texture.json", {"resource_pack_name": "mcfs_hexenmoor", "texture_name": "atlas.items", "texture_data": textures})
    write(RP / "texts" / "languages.json", ["de_DE", "en_US"])
    write_text(RP / "texts" / "de_DE.lang", "\n".join(de + de2) + "\n")
    write_text(RP / "texts" / "en_US.lang", "\n".join(en + en2) + "\n")
    particles()
    print(json.dumps({"brews": [b[0] for b in BREWS], "particles": list(PARTICLES)}))


if __name__ == "__main__":
    main()
