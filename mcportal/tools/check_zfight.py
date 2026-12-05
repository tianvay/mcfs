"""Find z-fighting in the own models: two faces in (almost) one plane flicker in the game.

    python -I tools/check_zfight.py            # all models of all packs, a report
    python -I tools/check_zfight.py FILE ...   # only these

What counts as a problem (exit code 1):
  same plane   two faces of different cubes facing the same way lie in one plane (closer than 0.1 px) and overlap -
               the case of the fairy light 1.0.0 (back of a bulb on the wire plane)
  wall         in a block model a face lies on the edge of the block or less than 0.2 px inside it and faces into the
               block - it fights with the face of the neighbouring block (the wire 0.05 px in front of the wall)
  ground       in a creature a face looks up at the height of its feet (y 0 to 0.2) - it fights with the ground
Notes (no error): a cube completely inside another one (cannot be seen, probably misplaced).

A face that looks straight into another (solid) cube lying flush against it cannot be seen and is left out - the side
of an arm against the body, the bottom of a candle standing in the wreath.

Faces of zero area are ignored, so are faces a cube leaves out (per-face uv without that face). Bones and cubes
rotated by multiples of 90 degrees are turned; other rotations are skipped and counted (moving parts of creatures).
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

PACKS = Path(__file__).resolve().parent.parent / "minecraft-pack"
SAME = 0.1    # px: two parallel faces closer than this flicker
WALL = 0.2    # px: a face this close to the block edge flickers with the neighbour
GROUND = 0.2  # px: a creature's face looking up this close above its feet flickers with the ground
AREA = 0.01   # px^2: smaller overlaps are touching edges

FACES = {  # face -> (axis, sign)
    "west": (0, -1), "east": (0, 1), "down": (1, -1), "up": (1, 1), "north": (2, -1), "south": (2, 1),
}


def rot_matrix(rx, ry, rz):
    """Bedrock bone rotation (degrees), x and y counter-clockwise like Blockbench exports them"""
    def rad(d):
        return math.radians(d)
    cx, sx = math.cos(rad(-rx)), math.sin(rad(-rx))
    cy, sy = math.cos(rad(-ry)), math.sin(rad(-ry))
    cz, sz = math.cos(rad(rz)), math.sin(rad(rz))
    X = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]]
    Y = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]
    Z = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]
    return mul(mul(Z, Y), X)


def mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]


def apply(m, p):
    return [sum(m[i][k] * p[k] for k in range(3)) for i in range(3)]


def right_angles(r):
    return all(abs(v / 90 - round(v / 90)) < 1e-6 for v in r)


def transforms(bones):
    """bone name -> list of (pivot, rotation matrix) from the bone up to the root, or None if not at right angles"""
    by_name = {b["name"]: b for b in bones}
    out = {}
    for b in bones:
        chain, cur, ok = [], b, True
        while cur:
            r = cur.get("rotation", [0, 0, 0])
            if any(r):
                if not right_angles(r):
                    ok = False
                chain.append((cur.get("pivot", [0, 0, 0]), rot_matrix(*r)))
            cur = by_name.get(cur.get("parent"))
        out[b["name"]] = chain if ok else None
    return out


def turn(p, chain):
    for pivot, m in chain:
        q = apply(m, [p[i] - pivot[i] for i in range(3)])
        p = [q[i] + pivot[i] for i in range(3)]
    return p


def cube_faces(cube, chain):
    """-> (box min, box max, [(axis, sign, plane, (lo_u, hi_u, lo_v, hi_v))]) in model space, or None if skewed"""
    inf = cube.get("inflate", 0)
    o = [v - inf for v in cube["origin"]]
    s = [v + 2 * inf for v in cube["size"]]
    r = cube.get("rotation", [0, 0, 0])
    local = []
    if any(r):
        if not right_angles(r):
            return None
        local.append((cube.get("pivot", [0, 0, 0]), rot_matrix(*r)))
    corners = [[o[0] + s[0] * a, o[1] + s[1] * b, o[2] + s[2] * c] for a in (0, 1) for b in (0, 1) for c in (0, 1)]
    corners = [turn(turn(p, local), chain) for p in corners]
    lo = [min(p[i] for p in corners) for i in range(3)]
    hi = [max(p[i] for p in corners) for i in range(3)]
    uv = cube.get("uv")
    names = list(uv) if isinstance(uv, dict) else list(FACES)
    # which local face ends up where: turn the local normals the same way
    faces = []
    for name in names:
        if name not in FACES:
            continue
        axis, sign = FACES[name]
        n = [0, 0, 0]
        n[axis] = sign
        n = apply_chain_dir(n, local + chain)
        waxis = max(range(3), key=lambda i: abs(n[i]))
        wsign = 1 if n[waxis] > 0 else -1
        plane = hi[waxis] if wsign > 0 else lo[waxis]
        u, v = [i for i in range(3) if i != waxis]
        rect = (lo[u], hi[u], lo[v], hi[v])
        if (rect[1] - rect[0]) * (rect[3] - rect[2]) < AREA:
            continue
        faces.append((waxis, wsign, plane, rect, name))
    return lo, hi, faces


def apply_chain_dir(n, chain):
    for _pivot, m in chain:
        n = apply(m, n)
    return n


def overlap(a, b):
    w = min(a[1], b[1]) - max(a[0], b[0])
    h = min(a[3], b[3]) - max(a[2], b[2])
    return w * h if w > 0 and h > 0 else 0


def check_geometry(geo, is_block):
    name = geo["description"]["identifier"]
    bones = geo.get("bones", [])
    chains = transforms(bones)
    cubes, skipped = [], 0
    for b in bones:
        for i, c in enumerate(b.get("cubes", [])):
            chain = chains[b["name"]]
            got = None if chain is None else cube_faces(c, chain)
            if got is None:
                skipped += 1
                continue
            cubes.append((f"{b['name']}#{i}", *got))
    def covered(owner, axis, sign, plane, rect):
        """another solid cube right in front of the face covers it completely"""
        u, v = [k for k in range(3) if k != axis]
        for idc, lo, hi, _f in cubes:
            if idc == owner or min(hi[k] - lo[k] for k in range(3)) <= 0:
                continue
            # sign > 0: the face looks to +axis, a cube must fill the space just beyond it
            inside = (lo[axis] <= plane + 1e-6 and hi[axis] >= plane + 1e-3) if sign > 0 else                 (lo[axis] <= plane - 1e-3 and hi[axis] >= plane - 1e-6)
            if inside and lo[u] <= rect[0] + 1e-6 and hi[u] >= rect[1] - 1e-6 and                     lo[v] <= rect[2] + 1e-6 and hi[v] >= rect[3] - 1e-6:
                return True
        return False

    def on_ground(axis, sign, plane):
        return not is_block and axis == 1 and sign < 0 and plane < GROUND

    cubes = [(idc, lo, hi, [f for f in faces if not covered(idc, f[0], f[1], f[2], f[3]) and not on_ground(*f[:3])])
             for idc, lo, hi, faces in cubes]
    errors, notes = [], []
    for i, (ida, loa, hia, fa) in enumerate(cubes):
        for idb, lob, hib, fb in cubes[i + 1:]:
            for axis, sign, plane, rect, fname in fa:
                for axis2, sign2, plane2, rect2, fname2 in fb:
                    if axis == axis2 and sign == sign2 and abs(plane - plane2) < SAME and overlap(rect, rect2) > AREA:
                        errors.append(f"same plane: {ida} {fname} and {idb} {fname2} at {round(plane, 3)}")
            for (ia, la, ha), (ib, lb, hb) in (((ida, loa, hia), (idb, lob, hib)), ((idb, lob, hib), (ida, loa, hia))):
                if all(lb[k] <= la[k] + 1e-6 and ha[k] <= hb[k] + 1e-6 for k in range(3)) and \
                        all(ha[k] - la[k] > 0 for k in range(3)):
                    notes.append(f"hidden: {ia} lies inside {ib}")
        if is_block:
            edges = {0: (-8, 8), 1: (0, 16), 2: (-8, 8)}
            for axis, sign, plane, rect, fname in fa:
                lo_e, hi_e = edges[axis]
                # facing into the block near the low edge, or near the high edge facing in
                if (sign > 0 and 0 <= plane - lo_e < WALL) or (sign < 0 and 0 <= hi_e - plane < WALL):
                    errors.append(f"wall: {ida} {fname} at {round(plane, 3)}, on the neighbour's face")
        else:
            for axis, sign, plane, rect, fname in fa:
                if axis == 1 and sign > 0 and 0 <= plane < GROUND:
                    errors.append(f"ground: {ida} {fname} at {round(plane, 3)}, on the ground")
    return name, errors, sorted(set(notes)), skipped


def check_file(path: Path):
    data = json.loads(path.read_text(encoding="utf-8"))
    is_block = "blocks" in path.parts
    return [check_geometry(g, is_block) for g in data.get("minecraft:geometry", [])]


def all_models():
    return sorted(PACKS.glob("*/models/**/*.json"))


def main(argv):
    files = [Path(a) for a in argv] or all_models()
    bad = 0
    for f in files:
        for name, errors, notes, skipped in check_file(f):
            if not errors and not notes:
                continue
            print(f"{f.relative_to(PACKS) if f.is_relative_to(PACKS) else f}  ({name})")
            for e in errors:
                print("   FEHLER", e)
            for n in notes:
                print("   hinweis", n)
            if skipped:
                print(f"   ({skipped} schraeg gedrehte Wuerfel nicht geprueft)")
            bad += len(errors)
    print(f"{len(files)} Dateien, {bad} Fehler")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
