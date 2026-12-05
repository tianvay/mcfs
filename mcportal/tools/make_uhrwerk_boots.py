"""The spring-work boots of the clockwork city ("Federwerk-Stiefel", M29): worn model, its texture, the icon and the
attachable that puts the model on the player's legs.

    python -I mcportal/tools/make_uhrwerk_boots.py           -> writes the files into mcportal_uhrwerk_rp
    python -I mcportal/tools/make_uhrwerk_boots.py <file>    -> also an enlarged picture of the icon, to look at

Dark iron boots with a copper cuff and toe cap, a copper piston on the outside of each ankle, a brass spring down
the heel and a small amber gauge on the instep (design "C" of four that were tried on in the game, 2026-12-04).

The model is built box by box like the creatures (tools/make_uhrwerk_models.py). Its two bones carry the names of
the player's legs (rightLeg, leftLeg), so the boots follow every step. 16 units = one block; the player's legs are
4 x 12 x 4 at x -3.9..0.1 and -0.1..3.9. How the boots look when worn can only be judged in the game.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))  # -I leaves the script's folder out
from make_sky_fauna import LIGHT, Model, clamp, mix
from make_uhrwerk_models import BRASS, BRASS_D, COPPER, COPPER_D, IRON, IRON_D, SOOT, metal

RP = Path(__file__).resolve().parents[1] / "minecraft-pack" / "mcportal_uhrwerk_rp"
NAME = "federwerk_stiefel"
ITEM = f"mcfs:{NAME}"
AMBER, AMBER_L = (255, 176, 56), (255, 232, 160)
CLEAR = (0, 0, 0, 0)


def lit(colour, face):
    f = LIGHT[face]
    return (clamp(colour[0] * f), clamp(colour[1] * f), clamp(colour[2] * f), 255)


def turn(bright, dark):
    """one turn of the spring: a bright edge towards the light, darker underneath"""
    def paint(face, i, j, w, h, rnd):
        if face == "up":
            return lit(mix(bright, (255, 255, 255), 0.3), face)
        if face == "down":
            return lit(dark, face)
        return lit(bright if i < w - 1 else mix(bright, dark, 0.6), face)
    return paint


def gauge(face, i, j, w, h, rnd):
    """the amber glass of the gauge with its needle; opaque (the armour material cuts thin alpha away)"""
    if face == "north":
        return (*[clamp(v) for v in (SOOT if (i, j) == (1, 0) else AMBER_L if (i, j) == (0, 0) else AMBER)], 255)
    return lit(BRASS_D, face)


def boots() -> Model:
    m = Model(NAME, (64, 32), 2, 2)
    m.bone("rightLeg", [-1.9, 12, 0])
    m.bone("leftLeg", [1.9, 12, 0])

    def both(origin, size, paint):
        m.cube("rightLeg", origin, size, paint)
        m.cube("leftLeg", [-origin[0] - size[0], origin[1], origin[2]], size, paint)

    iron = metal(IRON, IRON_D, 7, rivets=COPPER)
    copper = metal(COPPER, COPPER_D, 3)
    brass = metal(BRASS, BRASS_D, 5)
    rod = metal(IRON_D, SOOT, 11)
    coil = turn(BRASS, BRASS_D)

    # x of the right leg's boxes. The shaft is wider than the leg and ends at x 0 inside: the boots of both legs must
    # not overlap, or their fronts lie in one plane and flicker (z-fighting, 0.11.2 had 1.2 px of overlap)
    both([-5.0, 0, -2.5], [5, 7, 5], iron)          # shaft
    both([-5.0, 7, -3], [5, 1, 6], copper)          # cuff, standing out to the front and the back
    both([-5.0, 0, -3.5], [5, 2, 1], copper)        # toe cap
    both([-3.5, 3, -3.5], [2, 2, 1], gauge)         # gauge on the instep
    both([-6.0, 0, -1], [1, 1, 2], brass)           # piston on the outer ankle: foot,
    both([-6.0, 1, -0.5], [1, 5, 1], copper)        #   cylinder
    both([-6.0, 6, -1], [1, 2, 2], brass)           #   and head
    both([-3.0, 0.5, 3], [1, 6, 1], rod)            # the spring down the heel: its rod, ending inside the turns
    for y in (0, 2, 4, 6):
        both([-4.0, y, 2.5], [3, 1, 2], coil)       #   and four turns with air between them
    return m


# --- the icon: one boot from the side, 16 x 16 ---------------------------------------------------------------------------
# o outline; M m iron light/dark; T t copper light/dark; S s spring light/dark; L gauge; P piston head (brass); k sole
ICON = [
    "................",
    "....ooooooo.....",
    "...oTTTTTTto....",
    ".SS.otttttto....",
    ".ss.oMMMMmmo....",
    ".SS.oMPPMmmo....",
    ".ss.oMTtMmmo....",
    ".SS.oMTtMmLo....",
    ".ss.oMTtMmmoo...",
    ".SS.oMTtMMmmmoo.",
    ".ss.oMPPMMMTTTo.",
    ".SS.oMMMMMTTTTto",
    ".ssoommmmmttttto",
    ".ookkkkkkkkkkkko",
    "..ooooooooooooo.",
    "................",
]
PALETTE = dict(M=IRON, m=IRON_D, T=COPPER, t=COPPER_D, S=BRASS, s=BRASS_D, P=BRASS, L=AMBER, k=SOOT, o=(30, 24, 26))


def icon() -> Image.Image:
    img = Image.new("RGBA", (16, 16), CLEAR)
    for y, row in enumerate(ICON):
        assert len(row) == 16, (y, row)
        for x, ch in enumerate(row):
            if ch == ".":
                continue
            c = PALETTE[ch]
            if ch == "M" and x == 5:
                c = mix(c, (255, 255, 255), 0.3)   # a shine down the shaft
            img.putpixel((x, y), (clamp(c[0]), clamp(c[1]), clamp(c[2]), 255))
    return img


def attachable() -> dict:
    """like the game's own boots (definitions/attachables/iron_boots.json): the armour material, and the skin's
    boot layer hidden"""
    return {"format_version": "1.10.0", "minecraft:attachable": {"description": {
        "identifier": ITEM,
        "materials": {"default": "armor", "enchanted": "armor_enchanted"},
        "textures": {"default": f"textures/models/armor/mcfs_{NAME}", "enchanted": "textures/misc/enchanted_actor_glint"},
        "geometry": {"default": f"geometry.mcfs_{NAME}"},
        "scripts": {"parent_setup": "variable.boot_layer_visible = 0.0;"},
        "render_controllers": ["controller.render.armor"]}}}


def write() -> None:
    def dump(path: Path, data) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes((json.dumps(data, indent=2) + "\n").encode())   # LF also on Windows

    geo, tex = boots().build()
    geo["minecraft:geometry"][0]["description"]["identifier"] = f"geometry.mcfs_{NAME}"
    dump(RP / "models" / "entity" / f"mcfs_{NAME}.geo.json", geo)
    dump(RP / "attachables" / f"mcfs_{NAME}.json", attachable())
    (RP / "textures" / "models" / "armor").mkdir(parents=True, exist_ok=True)
    tex.save(RP / "textures" / "models" / "armor" / f"mcfs_{NAME}.png")
    icon().save(RP / "textures" / "items" / f"mcfs_{NAME}.png")
    atlas_file = RP / "textures" / "item_texture.json"
    atlas = json.loads(atlas_file.read_text(encoding="utf-8"))
    atlas["texture_data"][f"mcfs_{NAME}"] = {"textures": f"textures/items/mcfs_{NAME}"}
    dump(atlas_file, atlas)
    print("written:", NAME)


if __name__ == "__main__":
    write()
    if len(sys.argv) == 2:
        icon().resize((256, 256), Image.NEAREST).save(sys.argv[1])
        print(sys.argv[1])
