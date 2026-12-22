// Hexenmoor (M34) - the plan of the world. Pure: no @minecraft/server; runs in Node (tools/hexenmoor_preview.mjs,
// tests/) and in the game. makeWorld() lays everything out, regionJob() paints one region of 64 x 64 columns and
// returns it as boxes, so the game can build region by region and stop anywhere.
//
// The land is a round moor, 400 blocks across, closed in by a hedge of thorns. North is -z.
//   middle        the black lake with the hut of the head witch (hut.js)
//   south         the witches' ring: a circle of mushrooms where everybody arrives, with the cauldron that leads home
//   between       the will-o'-the-wisp walk: a boardwalk through the moor and a pier over the lake to the hut
//   west          the crow wood (bare trees)        east        the pumpkin field
//   north-east    the mushroom grove                north-west  the circle of stones
//   north         the broom meadow                  south-west  the toad pond
import {
  REGION, WORLD_RADIUS, G, Buf, hash, noise, distSeg, AIR, S,
  MUD, DIRT, GRASS, MOSS, PODZOL, MROOTS, ROOTS, WATER, BLACK, DEEP, COBDEEP, TILES, DBRICK, BSTONE, PBS, CRY,
  PLANK, LOGY, LOGX, LOGZ, SLOG, WOOD, MLOG, FENCE, DFENCE, SLAB_B, DSLAB_B, LEAF, MLEAF, FROG_G, FROG_P, SHROOM, LANT, SOUL,
  CAULDRON, HAY, WEB, HROOTS, SOULFIRE, RSHROOM, BSHROOM, LILY, RCAP, BCAP, STEM, PUMPKIN, JACK, CARVED, CLUSTER, BARREL,
  DPLANK, STRIP, MOSSY, STAIRS, STAIRS_UP, CTRAP, CPLANK, CSLAB_B, GL, LANT_H, CHEST, CANDLE, PCANDLE, CARPET, DSLAB_T, CHAIN, E, W, N,
} from "./core.js";
import { hut, HX, HZ, HUT_POINTS, P, HAT } from "./hut.js";

export { BLOCKS, KIND, REGION, WORLD_RADIUS, G, Y0, H } from "./core.js";
export { P, HAT, HUT_POINTS } from "./hut.js";

export const PLACES = {
  hut: { x: HX, z: HZ, r: 30, name: "Die Hütte der Oberhexe" },
  lake: { x: HX, z: HZ, r: 70, name: "Schwarzer See" },
  ring: { x: 0, z: 150, r: 14, name: "Hexenring" },
  crows: { x: -125, z: 5, r: 44, name: "Krähenwald" },
  pumpkins: { x: 125, z: 35, r: 30, name: "Kürbisacker" },
  shrooms: { x: 100, z: -100, r: 34, name: "Pilzhain" },
  stones: { x: -95, z: -105, r: 14, name: "Zirkelsteine" },
  brooms: { x: 0, z: -150, r: 26, name: "Besenwiese" },
  pond: { x: -90, z: 105, r: 14, name: "Krötenteich" },
};
// the boardwalk from the ring to the shore, and the pier from the shore to the foot of the spiral stair
const WALK = [[0, 143], [10, 124], [-8, 100], [6, 80], [0, 62]];
const PIER = [[0, 62], [0, 22], [-10, 22], [-10, 14]];
const segs = (pts) => pts.slice(1).map(([bx, bz], i) => ({ ax: pts[i][0], az: pts[i][1], bx, bz }));
const WALK_SEGS = segs(WALK), PIER_SEGS = segs(PIER);

// Where the ground is flat (level G): a point or a stretch, its radius, and how far the bumps take to rise behind it.
const at = (p, r, blend = 8) => ({ ax: p.x, az: p.z, bx: p.x, bz: p.z, r, blend });
const FLATS = [at(PLACES.lake, PLACES.lake.r + 6, 10), at(PLACES.ring, 14), at(PLACES.pumpkins, 32), at(PLACES.stones, 14), at(PLACES.brooms, 26), at(PLACES.pond, 20)];
// Along the boardwalk only the hummocks are cut away: over a hollow the walk stands on posts.
const WALK_FLATS = WALK_SEGS.map((s) => ({ ...s, r: 3, blend: 6 }));
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function flatOf(list, x, z) {
  let f = 0;
  for (const s of list) { f = Math.max(f, clamp01((s.r + s.blend - distSeg(x, z, s)) / s.blend)); if (f === 1) break; }
  return f;
}
export const flatness = (x, z) => Math.max(flatOf(FLATS, x, z), flatOf(WALK_FLATS, x, z));
/** How far the ground lies above (hummocks, up to 3) or below (hollows) the level G, before rounding. */
export function lift(x, z) {
  const fp = flatOf(FLATS, x, z);
  if (fp === 1) return 0;
  const c = PLACES.crows, crows = clamp01(1.4 - Math.hypot(x - c.x, z - c.z) / c.r);  // the crow wood stands on a rise
  let v = (noise(x / 32, z / 32, 1) - 0.5) * 9 + (noise(x / 10, z / 10, 8) - 0.5) * 1.6 + 0.6 + crows * 1.3;
  v = Math.max(-2, Math.min(3, v)) * (1 - fp);
  return v > 0 ? v * (1 - flatOf(WALK_FLATS, x, z)) : v;
}
const near = (x, z, p, more = 0) => Math.hypot(x - p.x, z - p.z) < p.r + more;
/** How deep the lake is in a column (0: no lake here). */
export function lakeDepth(x, z) {
  const l = PLACES.lake, d = Math.hypot(x - l.x, z - l.z) + (noise(x / 9, z / 9, 12) - 0.5) * 6;
  return d >= l.r ? 0 : Math.min(5, 1 + Math.floor((l.r - d) / 5));
}
// The deepest hollows stand under water: its surface lies one block below the level G.
const isPool = (x, z) => Math.hypot(x, z) < WORLD_RADIUS - 16 && lift(x, z) < POOL;
const POOL = -1.7;
/** The top solid block of a column, or null beyond the edge of the world. Under water it is the bottom. */
export function heightAt(x, z) {
  if (Math.hypot(x, z) > WORLD_RADIUS) return null;
  const deep = lakeDepth(x, z);
  if (deep) return G - deep;
  if (isPool(x, z)) return G - 2;
  return G + Math.max(-1, Math.round(lift(x, z)));
}
/** Is there water in this column (the lake, a pool of the moor, the toad pond)? */
export const isWet = (x, z) => lakeDepth(x, z) > 0 || isPool(x, z) || pondAt(x, z);
const pondAt = (x, z) => Math.hypot(x - PLACES.pond.x, z - PLACES.pond.z) + (noise(x / 5, z / 5, 14) - 0.5) * 4 < PLACES.pond.r;
/** May a tree stand here? Not on flat ground of a place, not in water, not in the hedge. */
const wild = (x, z) => flatness(x, z) === 0 && !isWet(x, z) && Math.hypot(x, z) < WORLD_RADIUS - 14 && !near(x, z, PLACES.shrooms, 2);

// --- painters -------------------------------------------------------------------------------------------------------

function terrain(b) {
  b.area(b.x0, b.z0, b.x0 + REGION - 1, b.z0 + REGION - 1, (x, z) => {
    const h = heightAt(x, z);
    if (h === null) return;
    const deep = lakeDepth(x, z);
    if (deep) { // the lake: black down to the bottom; under the hut the bottom glows
      b.col(x, z, G - 9, h, hash(x, z, 2) < 0.2 ? DEEP : BLACK);
      b.col(x, z, h + 1, G, WATER);
      const dh = Math.hypot(x - HX, z - HZ);
      if (dh < 17 && hash(x, z, 3) < 0.3 - dh * 0.012) b.set(x, h, z, FROG_G);
      return;
    }
    b.col(x, z, G - 6, h - 1, DIRT);
    if (isPool(x, z)) { b.set(x, h, z, MUD); b.set(x, h + 1, z, WATER); if (hash(x, z, 5) < 0.05) b.set(x, h + 2, z, LILY); return; }
    const n = noise(x / 11, z / 11, 3), r = hash(x, z, 4), up = h - G;      // mud in the hollows, grass and moss on the hummocks
    b.set(x, h, z, r < 0.03 ? MROOTS : up < 0 || n < 0.38 - up * 0.13 ? MUD : n < 0.82 ? GRASS : n < 0.9 ? PODZOL : DIRT);
  });
}

function hedge(b) {
  const R = WORLD_RADIUS;
  b.area(b.x0, b.z0, b.x0 + REGION - 1, b.z0 + REGION - 1, (x, z) => {
    const d = Math.hypot(x, z);
    if (d > R || d < R - 12) return;
    const h = heightAt(x, z), r = hash(x, z, 20), inner = clamp01((d - (R - 12)) / 4);
    const tall = Math.round((7 + hash(x, z, 21) * 7) * (0.35 + 0.65 * inner));
    b.col(x, z, h + 1, h + tall, r < 0.5 ? LEAF : r < 0.82 ? ROOTS : LOGY);
    b.set(x, h + tall + 1, z, LEAF);
  });
}

// A snag: what is left of a small tree.
function deadTree(b, x, y, z, tall) {
  b.col(x, z, y, y + tall - 1, LOGY);
  for (let k = 0; k < 3; k++) { // bare branches, a web under one of them
    const dir = Math.floor(hash(x + k, z, 31) * 4), dx = [1, -1, 0, 0][dir], dz = [0, 0, 1, -1][dir], up = tall - 2 - k * 2, len = 2 + Math.floor(hash(x, z + k, 32) * 2);
    if (up < 3) break;
    for (let i = 1; i <= len; i++) b.set(x + dx * i, y + up + (i > 1 ? 1 : 0), z + dz * i, dx ? LOGX : LOGZ);
    if (k === 0) b.set(x + dx * len, y + up, z + dz * len, WEB);
  }
  b.set(x, y + tall, z, LOGY);
}
// A gnarled bare tree: a crooked trunk of bark on roots, boughs that reach out and up and fork, twigs at their ends.
// Nothing of it reaches further than 8 blocks from its foot (woods() looks that far over the edge of a region).
function gnarledTree(b, x, y, z, tall) {
  const rnd = (k) => hash(x * 7 + k, z * 13 - k, 36);
  for (const [dx, dz, k] of [[1, 0, 1], [-1, 0, 2], [0, 1, 3], [0, -1, 4]]) { // roots, some of them two high
    if (rnd(k) < 0.7) b.set(x + dx, y, z + dz, WOOD);
    if (rnd(k) < 0.25) { b.set(x + dx, y + 1, z + dz, WOOD); b.set(x + dx * 2, y, z + dz * 2, ROOTS); }
  }
  let cx = x, cz = z;
  const trunk = [];
  for (let i = 0; i < tall; i++) { // the trunk wanders
    if (i > 2 && rnd(10 + i) < 0.3 && Math.abs(cx - x) + Math.abs(cz - z) < 2) {
      b.set(cx, y + i, cz, WOOD);
      if (rnd(40 + i) < 0.5) cx += rnd(60 + i) < 0.5 ? 1 : -1; else cz += rnd(60 + i) < 0.5 ? 1 : -1;
    }
    b.set(cx, y + i, cz, WOOD);
    trunk.push([cx, cz]);
  }
  const bough = (fx, fy, fz, ang, len, rise, depth) => {
    let px = fx, py = fy, pz = fz;
    for (let j = 1; j <= len; j++) {
      const nx = Math.round(fx + Math.cos(ang) * j), nz = Math.round(fz + Math.sin(ang) * j), ny = fy + Math.round(j * rise);
      if (nx !== px && nz !== pz) b.set(nx, py, pz, WOOD);               // no boughs that only touch at a corner
      if (ny !== py && (nx !== px || nz !== pz)) b.set(nx, py, nz, WOOD);
      b.set(nx, ny, nz, WOOD);
      px = nx; py = ny; pz = nz;
      if (depth && j === Math.ceil(len / 2)) bough(px, py, pz, ang + (rnd(j + depth * 9) < 0.5 ? 1 : -1) * (0.7 + rnd(j) * 0.5), Math.max(2, len - 2), rise + 0.25, depth - 1);
    }
    b.set(px, py + 1, pz, DFENCE);                                       // twigs
    if (rnd(px + pz) < 0.5) b.set(px, py + 2, pz, DFENCE);
    if (rnd(px - pz) < 0.18) b.set(px, py - 1, pz, WEB);
  };
  const n = 3 + Math.floor(rnd(5) * 3), turn = rnd(6) * Math.PI * 2;
  for (let k = 0; k < n; k++) {
    const up = Math.max(3, Math.round(tall * (0.45 + 0.55 * k / n))), [tx, tz] = trunk[Math.min(tall - 1, up)];
    bough(tx, y + Math.min(tall - 1, up), tz, turn + k * 2.4 + rnd(20 + k) * 0.8, 3 + Math.floor(rnd(30 + k) * 3), 0.35 + rnd(50 + k) * 0.4, 1);
  }
  const [tx, tz] = trunk[tall - 1];
  b.set(tx, y + tall, tz, DFENCE); b.set(tx, y + tall + 1, tz, DFENCE);
}
// A weeping willow: a leaning trunk, a wide low crown, and curtains of leaves that hang from its rim almost to the ground.
function willow(b, x, y, z, tall) {
  const rnd = (k) => hash(x * 5 + k, z * 11 - k, 37), R = 4 + (rnd(1) < 0.5 ? 1 : 0);
  const lean = Math.floor(rnd(2) * 4), lx = [1, -1, 0, 0][lean], lz = [0, 0, 1, -1][lean], bend = Math.ceil(tall / 2);
  for (const [dx, dz, k] of [[1, 0, 3], [-1, 0, 4], [0, 1, 5], [0, -1, 6]]) if (rnd(k) < 0.65) b.set(x + dx, y, z + dz, ROOTS);
  b.col(x, z, y, y + bend, MLOG);
  const cx = x + lx, cz = z + lz, top = y + tall;
  b.col(cx, cz, y + bend, top, MLOG);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { b.set(cx + dx, top - 1, cz + dz, dx ? LOGX : LOGZ); b.set(cx + dx * 2, top, cz + dz * 2, dx ? LOGX : LOGZ); }
  for (let dx = -R - 1; dx <= R + 1; dx++) for (let dz = -R - 1; dz <= R + 1; dz++) {
    const d = Math.hypot(dx, dz) + (hash(cx + dx, cz + dz, 38) - 0.5) * 0.9, px = cx + dx, pz = cz + dz;
    if (d > R + 0.4) continue;
    if (d < R - 2.6) b.set(px, top + 2, pz, MLEAF);
    if (d < R - 1.2) b.set(px, top + 1, pz, MLEAF);
    if (dx || dz) b.set(px, top, pz, MLEAF);
    const r = hash(px, pz, 39), rim = d > R - 1.7;
    if (!(rim ? r < 0.8 : r < 0.14 && d > 1.5)) continue;              // the curtain at the rim, single strands inside
    const len = rim ? 2 + Math.floor(hash(px, pz, 40) * (tall - 2)) : 1 + Math.floor(hash(px, pz, 40) * 3);
    const low = Math.max(y + 1, top - len);
    for (let yy = top - 1; yy >= low; yy--) b.set(px, yy, pz, MLEAF);
    if (low > y + 1 && hash(px, pz, 41) < 0.5) b.set(px, low - 1, pz, HROOTS);
  }
}
function woods(b) {
  for (let x = b.x0 - 8; x < b.x0 + REGION + 8; x++) for (let z = b.z0 - 8; z < b.z0 + REGION + 8; z++) {
    const r = hash(x, z, 30);
    if ((r > 0.0125 && r < 0.985) || !wild(x, z)) continue;
    const h = heightAt(x, z), crows = near(x, z, PLACES.crows), size = hash(x, z, 35);
    if (r >= 0.985) { if (r > 0.992 || near(x, z, PLACES.ring, 30)) b.set(x, h + 1, z, r > 0.993 ? RSHROOM : BSHROOM); continue; }
    if (crows) { if (r < 0.009) gnarledTree(b, x, h + 1, z, 9 + Math.floor(size * 7)); else if (r < 0.0125) deadTree(b, x, h + 1, z, 5 + Math.floor(size * 5)); continue; }
    if (r < 0.0032) willow(b, x, h + 1, z, 7 + Math.floor(size * 4));
    else if (r < 0.0072) gnarledTree(b, x, h + 1, z, 7 + Math.floor(size * 6));
    else if (r < 0.0085) deadTree(b, x, h + 1, z, 4 + Math.floor(size * 4));
  }
}

function grove(b) { // giant mushrooms, red domes and brown plates, with light under their caps
  const p = PLACES.shrooms;
  for (let gx = p.x - p.r; gx <= p.x + p.r; gx += 9) for (let gz = p.z - p.r; gz <= p.z + p.r; gz += 9) {
    const x = gx + Math.floor(hash(gx, gz, 40) * 6), z = gz + Math.floor(hash(gx, gz, 41) * 6);
    if (!near(x, z, p, -4) || isWet(x, z)) continue;
    const y = heightAt(x, z) + 1, tall = 6 + Math.floor(hash(gx, gz, 42) * 13), red = hash(gx, gz, 43) < 0.55, r = red ? 3 + (tall > 12 ? 1 : 0) : 4 + (tall > 12 ? 2 : 0);
    b.col(x, z, y, y + tall - 1, STEM);
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      const d = Math.hypot(dx, dz);
      if (red) {
        if (d <= r + 0.3 && d > r - 1.2) b.col(x + dx, z + dz, y + tall - 3, y + tall - 1, RCAP);
        if (d <= r - 0.7) b.set(x + dx, y + tall, z + dz, RCAP);
      } else if (d <= r + 0.3) b.set(x + dx, y + tall, z + dz, BCAP);
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(x + dx, y + tall - 1, z + dz, SHROOM);
  }
  // the herb bed of the herb witch, in the middle
  for (let x = p.x - 4; x <= p.x + 4; x++) for (let z = p.z - 3; z <= p.z + 3; z++) {
    const edge = Math.abs(x - p.x) === 4 || Math.abs(z - p.z) === 3;
    if (edge) { if (!(z === p.z + 3 && x === p.x)) b.set(x, G + 1, z, FENCE); } else { b.set(x, G, z, hash(x, z, 44) < 0.5 ? PODZOL : GRASS); if (hash(x, z, 45) < 0.35) b.set(x, G + 1, z, hash(x, z, 46) < 0.5 ? RSHROOM : BSHROOM); }
  }
  b.set(p.x - 4, G + 2, p.z - 3, LANT); b.set(p.x + 4, G + 2, p.z + 3, LANT);
}

function pumpkinField(b) {
  const p = PLACES.pumpkins;
  b.area(p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r, (x, z) => {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > p.r) return;
    if (d > p.r - 1.2) { if (Math.abs(z - p.z) > 2 || x > p.x) b.set(x, G + 1, z, FENCE); return; } // the fence, open to the west
    b.set(x, G, z, (x & 3) === 0 ? DIRT : hash(x, z, 50) < 0.5 ? PODZOL : DIRT);
    if ((x & 3) !== 0) return;
    const r = hash(x, z, 51);
    if (r < 0.2) b.set(x, G + 1, z, PUMPKIN); else if (r < 0.26) b.set(x, G + 1, z, JACK[Math.floor(hash(x, z, 52) * 4)]);
  });
  for (const [dx, dz] of [[-14, -10], [10, -14], [16, 8], [-6, 15], [1, 1]]) { // scarecrows
    const x = p.x + dx, z = p.z + dz;
    b.col(x, z, G + 1, G + 2, FENCE); b.set(x, G + 3, z, HAY); b.set(x - 1, G + 3, z, FENCE); b.set(x + 1, G + 3, z, FENCE); b.set(x, G + 4, z, CARVED[S]);
  }
}

/** The circle of stones. runes: how many of the five steles glow (the trials of the story light them). */
function stoneCircle(b, runes = 0) {
  const p = PLACES.stones;
  b.area(p.x - 12, p.z - 12, p.x + 12, p.z + 12, (x, z) => {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d <= 11.5) { const r = hash(x, z, 55); b.set(x, G, z, r < 0.25 ? GRASS : r < 0.6 ? TILES : COBDEEP); }
  });
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5 - Math.PI / 2, x = Math.round(p.x + 8 * Math.cos(a)), z = Math.round(p.z + 8 * Math.sin(a));
    b.box(x - 1, G + 1, z - 1, x + 1, G + 1, z + 1, BSTONE);
    b.col(x, z, G + 2, G + 7, TILES); b.set(x, G + 5, z, i < runes ? FROG_P : CRY); b.set(x, G + 8, z, DBRICK);
  }
  b.box(p.x - 1, G + 1, p.z - 1, p.x + 1, G + 1, p.z + 1, PBS); b.set(p.x, G + 2, p.z, SOULFIRE);
  for (const [dx, dz] of [[-1, -1], [1, 1]]) b.set(p.x + dx, G + 2, p.z + dz, CLUSTER);
}

/** The broom shed: a little timber-framed house with a steep roof, open to the meadow, the brooms in a rack inside. */
function broomShed(b, x0, z0) {
  const x1 = x0 + 8, z1 = z0 + 6, f = G + 1, eave = G + 5;
  // a course of stone, panels of mixed wood, the frame of dark oak one block in front on the long sides
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const wall = x === x0 || x === x1 || z === z0 || z === z1;
    if (!wall) { b.col(x, z, f, eave, AIR); b.set(x, G, z, (x + z) % 3 ? DPLANK : PLANK); continue; }
    for (let y = f; y < eave; y++) { const r = hash(x * 5 + y, z * 3 - y, 98); b.set(x, y, z, y === f ? (r < 0.5 ? MOSSY : COBDEEP) : r < 0.5 ? PLANK : r < 0.8 ? STRIP : DPLANK); }
    b.set(x, eave, z, x === x0 || x === x1 ? LOGZ : LOGX);
  }
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [x0 + 4, z0], [x0 + 4, z1]]) b.col(x, z, f, eave, LOGY);
  // the front is open to the meadow, between two posts, under a hood of crimson
  b.box(x1, f, z0 + 1, x1, G + 3, z1 - 1, AIR);
  for (let z = z0; z <= z1; z++) b.set(x1 + 1, G + 4, z, STAIRS.crimson[W]);
  for (const z of [z0, z1]) { b.col(x1 + 1, z, f, G + 3, FENCE); b.set(x1 + 2, f, z, JACK[0]); }
  // a window with shutters in each long wall, a sill with a candle
  for (const [z, out, IN] of [[z0, -1, S], [z1, 1, N]]) {
    b.box(x0 + 2, G + 3, z, x0 + 2, G + 3, z, GL.purple); b.set(x0 + 2, G + 2, z + out, STAIRS_UP.dark[IN]); b.set(x0 + 2, G + 4, z + out, STAIRS.crimson[IN]);
    for (const x of [x0 + 1, x0 + 3]) b.set(x, G + 3, z + out, CTRAP[IN]);
    b.set(x0 + 6, G + 3, z, GL.purple); b.set(x0 + 6, G + 2, z + out, STAIRS_UP.dark[IN]); b.set(x0 + 6, G + 4, z + out, STAIRS.crimson[IN]);
    for (const x of [x0 + 5, x0 + 7]) b.set(x, G + 3, z + out, CTRAP[IN]);
  }
  // the roof: steep, of dark oak, a block over the walls on every side, a ridge of crimson; the gables closed with boards
  for (let x = x0 - 1; x <= x1 + 1; x++) {
    for (let i = 0; i <= 3; i++) { b.set(x, eave + i, z0 - 1 + i, STAIRS.dark[S]); b.set(x, eave + i, z1 + 1 - i, STAIRS.dark[N]); }
    b.set(x, eave + 4, z0 + 3, CSLAB_B); b.set(x, eave + 3, z0 + 3, x === x0 - 1 || x === x1 + 1 ? AIR : LOGX);
  }
  for (const x of [x0, x1]) for (let i = 1; i <= 2; i++) for (let z = z0 + i; z <= z1 - i; z++) b.set(x, eave + i, z, i === 1 && z === z0 + 3 ? GL.purple : hash(x + i, z, 99) < 0.5 ? STRIP : PLANK);
  // a crooked chimney at the back, and a weather vane on the ridge
  b.col(x0 + 1, z1 - 1, f, eave + 5, COBDEEP); b.set(x0 + 1, eave + 6, z1 - 1, MOSSY); b.set(x0 + 2, eave + 6, z1 - 1, COBDEEP); b.set(x0 + 2, eave + 7, z1 - 1, SOULFIRE);
  b.set(x1, eave + 5, z0 + 3, FENCE); b.set(x1, eave + 6, z0 + 3, LANT);
  // inside: the rack of brooms along the back wall, a work bench, straw, a chest, a lantern under the ridge
  for (const z of [z0 + 1, z0 + 2, z0 + 4, z0 + 5]) { b.col(x0 + 1, z, f, G + 2, z === z1 - 1 ? COBDEEP : DFENCE); if (z !== z1 - 1) b.set(x0 + 1, G + 3, z, HAY); }
  b.set(x0 + 3, f, z0 + 1, BARREL); b.set(x0 + 4, f, z0 + 1, DSLAB_T); b.set(x0 + 5, f, z0 + 1, DSLAB_T); b.set(x0 + 5, f + 1, z0 + 1, CANDLE); b.set(x0 + 6, f, z0 + 1, CAULDRON);
  b.set(x0 + 3, f, z1 - 1, HAY); b.set(x0 + 4, f, z1 - 1, HAY); b.set(x0 + 3, f + 1, z1 - 1, HAY); b.set(x0 + 6, f, z1 - 1, CHEST); b.set(x0 + 7, f, z1 - 1, BARREL); b.set(x0 + 7, f + 1, z1 - 1, PCANDLE);
  for (let x = x0 + 3; x <= x0 + 6; x++) b.set(x, f, z0 + 3, CARPET);
  b.set(x0 + 4, eave + 2, z0 + 3, CHAIN); b.set(x0 + 4, eave + 1, z0 + 3, LANT_H); b.set(x0 + 1, eave + 1, z0 + 1, WEB); b.set(x0 + 7, eave + 1, z0 + 1, WEB);
  // outside: a broom leaning at the door, barrels, a path of trodden earth to the runway
  b.col(x1 + 2, z1 + 1, f, G + 2, DFENCE); b.set(x1 + 2, G + 3, z1 + 1, HAY);
  b.set(x0 - 1, f, z0 + 1, BARREL); b.set(x0 - 1, f, z0 + 2, BARREL); b.set(x0 - 1, f + 1, z0 + 1, PUMPKIN);
  for (let x = x1 + 1; x <= x1 + 10; x++) for (const z of [z0 + 2, z0 + 3, z0 + 4]) if (hash(x, z, 100) < 0.8) b.set(x, G, z, DIRT);
}

function broomMeadow(b) {
  const p = PLACES.brooms;
  b.area(p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r, (x, z) => { if (Math.hypot(x - p.x, z - p.z) <= p.r) b.set(x, G, z, hash(x, z, 60) < 0.2 ? DIRT : GRASS); });
  broomShed(b, p.x - 16, p.z - 10);
  for (let z = p.z - 12; z <= p.z + 18; z += 6) for (const dx of [-5, 5]) { b.col(p.x + dx, z, G + 1, G + 2, FENCE); b.set(p.x + dx, G + 3, z, SOUL); } // the runway
}

function toadPond(b) {
  const p = PLACES.pond;
  b.area(p.x - p.r - 3, p.z - p.r - 3, p.x + p.r + 3, p.z + p.r + 3, (x, z) => {
    if (!pondAt(x, z)) return;
    b.col(x, z, G - 5, G - 3, MUD); b.col(x, z, G - 2, G, WATER);
    if (hash(x, z, 65) < 0.11) b.set(x, G + 1, z, LILY);
  });
  for (let x = p.x + 8; x <= p.x + 17; x++) for (const dz of [0, 1]) b.set(x, G + 1, p.z + dz, SLAB_B); // a little jetty
  for (const [dx, dz] of [[18, -2], [-4, 17], [-16, -8]]) { b.col(p.x + dx, p.z + dz, G + 1, G + 2, FENCE); b.set(p.x + dx, G + 3, p.z + dz, LANT); }
}

function ring(b) {
  const p = PLACES.ring;
  b.area(p.x - 13, p.z - 13, p.x + 13, p.z + 13, (x, z) => { if (Math.hypot(x - p.x, z - p.z) <= 13) b.set(x, G, z, hash(x, z, 70) < 0.3 ? DIRT : GRASS); });
  for (let i = 0; i < 16; i++) { // the circle of mushrooms
    const a = i * Math.PI / 8 + 0.2, x = Math.round(p.x + 6 * Math.cos(a)), z = Math.round(p.z + 6 * Math.sin(a));
    b.set(x, G + 1, z, i % 2 ? BSHROOM : RSHROOM);
  }
  b.set(p.x, G + 1, p.z, CAULDRON);                                                    // the way home
  for (const [dx, dz] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { b.col(p.x + dx, p.z + dz, G + 1, G + 2 + (dx > 0 ? 1 : 0), COBDEEP); b.set(p.x + dx, G + 3 + (dx > 0 ? 1 : 0), p.z + dz, SOUL); }
}

// Posts with soul lanterns along boardwalk and pier, by turns on the left and on the right.
const POSTS = [];
for (const [pts, pier] of [[WALK, false], [PIER, true]]) {
  let run = 4, side = 1;
  for (const s of segs(pts)) {
    const len = Math.hypot(s.bx - s.ax, s.bz - s.az), ux = (s.bx - s.ax) / len, uz = (s.bz - s.az) / len;
    for (; run < len; run += 8) { POSTS.push({ x: Math.round(s.ax + ux * run - uz * 2.4 * side), z: Math.round(s.az + uz * run + ux * 2.4 * side), pier }); side = -side; }
    run -= len;
  }
}
function walk(b) {
  for (const s of [...WALK_SEGS, ...PIER_SEGS]) {
    b.area(Math.min(s.ax, s.bx) - 2, Math.min(s.az, s.bz) - 2, Math.max(s.ax, s.bx) + 2, Math.max(s.az, s.bz) + 2, (x, z) => {
      if (distSeg(x, z, s) > 1.3) return;
      b.set(x, G + 1, z, (x * 3 + z) % 5 === 0 ? DSLAB_B : SLAB_B);
      const h = heightAt(x, z);                                                         // over a hollow: a post under every third plank
      if (h !== null && h < G && !lakeDepth(x, z) && (x + z * 2) % 3 === 0) b.col(x, z, h + 1, G, LOGY);
    });
  }
  for (const p of POSTS) {
    if (p.pier) b.col(p.x, p.z, G - 5, G + 1, LOGY);
    else { const h = heightAt(p.x, p.z); b.col(p.x, p.z, Math.min(h, G) + 1, G, LOGY); b.set(p.x, G + 1, p.z, FENCE); }
    b.set(p.x, G + 2, p.z, FENCE); b.set(p.x, G + 3, p.z, SOUL);
  }
}

// --- the plan ---------------------------------------------------------------------------------------------------------

export function makeWorld() {
  const features = [], index = new Map();
  const add = (layer, [x0, z0, x1, z1], draw) => features.push({ layer, x0: Math.floor(x0), z0: Math.floor(z0), x1: Math.ceil(x1), z1: Math.ceil(z1), draw });
  const around = (p, m) => [p.x - m, p.z - m, p.x + m, p.z + m];
  const R = WORLD_RADIUS;
  for (let rx = -Math.ceil(R / REGION); rx < Math.ceil(R / REGION); rx++) for (let rz = -Math.ceil(R / REGION); rz < Math.ceil(R / REGION); rz++) {
    const x0 = rx * REGION, z0 = rz * REGION, nx = Math.max(x0, Math.min(0, x0 + REGION - 1)), nz = Math.max(z0, Math.min(0, z0 + REGION - 1));
    if (Math.hypot(nx, nz) > R) continue;
    const all = [x0, z0, x0 + REGION - 1, z0 + REGION - 1];
    add(0, all, terrain); add(2, all, woods); add(3, all, hedge);
  }
  add(1, around(PLACES.shrooms, PLACES.shrooms.r + 8), grove);
  add(1, around(PLACES.pumpkins, PLACES.pumpkins.r + 1), pumpkinField);
  add(1, around(PLACES.stones, 12), (b, st) => stoneCircle(b, st.runes));
  add(1, around(PLACES.brooms, PLACES.brooms.r + 1), broomMeadow);
  add(1, around(PLACES.pond, PLACES.pond.r + 20), toadPond);
  add(1, around(PLACES.ring, 14), ring);
  add(4, [-14, 10, 14, 146], walk);
  add(5, [HX - 30, HZ - 30, HX + 32, HZ + 30], hut);
  features.sort((a, d) => a.layer - d.layer);
  for (const [n, f] of features.entries()) for (let rx = Math.floor(f.x0 / REGION); rx <= Math.floor(f.x1 / REGION); rx++) for (let rz = Math.floor(f.z0 / REGION); rz <= Math.floor(f.z1 / REGION); rz++) {
    const k = `${rx},${rz}`; (index.get(k) ?? index.set(k, []).get(k)).push(n);
  }
  const meta = {
    spawn: { x: PLACES.ring.x, y: G + 1, z: PLACES.ring.z + 5 },                     // south of the cauldron, looking north to the hut
    cauldron: { x: PLACES.ring.x, y: G + 1, z: PLACES.ring.z },
    hut: HUT_POINTS,
    posts: POSTS,
    ...storyPlaces(),
  };
  return { features, index, meta };
}

/** Where the story plays (quest.js). Points to stand at are a hint: the game looks for free ground around them. */
function storyPlaces() {
  const at = (p, dx = 0, dz = 0, dy = 0) => ({ x: p.x + dx, y: (p.y ?? G + 1) + dy, z: p.z + dz });
  const H = HUT_POINTS, tip = H.tip;
  // the flight: twelve rings from the broom meadow around the lake, rising in a spiral to the tip of the hat
  const rings = [];
  for (let i = 0; i < 12; i++) {
    if (i === 11) { rings.push({ x: tip.x + 4, y: tip.y + 8, z: tip.z }); break; }
    const a = (-90 + i * 31) * Math.PI / 180, r = 112 - i * 6.4;
    rings.push({ x: Math.round(HX + r * Math.cos(a)), y: Math.round(G + 9 + i * (tip.y - G) / 12.5), z: Math.round(HZ + r * Math.sin(a)) });
  }
  return {
    // kind: which robe (0 Salbei, 1 Brodel, 2 Mau, 3 Reisig - the order of the textures in the graphics pack)
    folk: [
      { id: "mau", kind: 2, name: "Katzenmutter Mau", ...at(H.deck, 6, -2) },
      { id: "brodel", kind: 1, name: "Kesselmeisterin Brodel", ...at(H.brewRoom, 5, 1) },
      { id: "salbei", kind: 0, name: "Kräuterhexe Salbei", ...at(PLACES.shrooms, 0, 6) },
      { id: "reisig", kind: 3, name: "Besenbinderin Reisig", ...at(PLACES.brooms, -4, -7) },
    ],
    griselda: { name: "Oberhexe Griselda", ...at(H.observatory, -3, 2) },
    // who else has a fixed place: [id, type, point, name?]
    figures: [
      { id: "grimm", type: "mcfs:kater_grimm", name: "Kater Grimm", ...at(H.chamber, -2, -3) },
      { id: "besen", type: "mcfs:kehrbesen", ...at(H.deck, 14, -1) },
      { id: "buch0", type: "mcfs:flatterbuch", air: 2, ...at(H.library, 0, -4) },
      { id: "buch1", type: "mcfs:flatterbuch", air: 2, ...at(H.library, 9, -8) },
      ...[[-10, 3], [6, -6], [10, 13], [-3, -13]].map(([dx, dz], i) => ({ id: `scheuche${i}`, type: "mcfs:vogelscheuche", ...at(PLACES.pumpkins, dx, dz) })),
      ...[[-2, -1], [1, 1], [2, -1]].map(([dx, dz], i) => ({ id: `alraune${i}`, type: "mcfs:alraune", ...at(PLACES.shrooms, dx, dz) })),
      ...[[PLACES.pond.x + 11, PLACES.pond.z + 3], [PLACES.pond.x - 7, PLACES.pond.z - 10], [44, 92], [-70, -40]].map(([x, z], i) => ({ id: `unke${i}`, type: "mcfs:ochsenunke", x, y: G + 1, z })),
    ],
    // seven moor herbs, far apart in the open moor
    herbs: [[62, 96], [-48, 126], [-136, 62], [-150, -44], [44, -124], [150, -34], [96, -42]].map(([x, z]) => ({ x, z })),
    rings,
    // where a cat counts as brought home: on the deck of the hut or above
    catHome: { x: HX, z: HZ, r: 24, y: P },
    hatY: HAT.y,
  };
}

/** Close to the boardwalk or the pier - the ways that are safe? */
export const nearWay = (x, z, m) => WALK_SEGS.some((s) => distSeg(x, z, s) <= m) || PIER_SEGS.some((s) => distSeg(x, z, s) <= m);

/** The regions that hold anything; the arrival and the way to the hut first. */
export function regions(world) {
  const first = (r) => { const cx = r[0] * REGION + REGION / 2, cz = r[1] * REGION + REGION / 2; return Math.abs(cx) < REGION && cz > -REGION && cz < 3 * REGION ? 0 : 1; };
  const mid = (r) => Math.hypot(r[0] * REGION + REGION / 2, r[1] * REGION + REGION / 2 - 60);
  return [...world.index.keys()].map((k) => k.split(",").map(Number)).sort((a, c) => first(a) - first(c) || mid(a) - mid(c));
}
/** How the world looks right now. runes: glowing steles of the circle of stones (0-5). */
export const START = { runes: 0 };
/** One region painted: a buffer. */
export function regionBuf(world, rx, rz, state = START) {
  const b = new Buf(rx, rz);
  for (const n of world.index.get(`${rx},${rz}`) ?? []) world.features[n].draw(b, state);
  return b;
}
/** One region as boxes, as a generator that may pause after every feature it painted. */
export function* regionJob(world, rx, rz, state = START) {
  const b = new Buf(rx, rz);
  for (const n of world.index.get(`${rx},${rz}`) ?? []) { world.features[n].draw(b, state); yield; }
  return b.boxes();
}
/** In a box list: "take away what stands here" (the game gets air for it). */
export const CLEAR = 255;
/** What has to be placed in one region when the world changes its look: only the blocks that differ. */
export function changeBoxes(world, rx, rz, from, to) {
  const a = regionBuf(world, rx, rz, from).d, b = regionBuf(world, rx, rz, to).d, d = new Buf(rx, rz);
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { d.d[i] = b[i] || CLEAR; n++; }
  return n ? d.boxes() : [];
}
/** The name of the place a point belongs to, or null in the open moor. */
export function placeAt(x, z) {
  for (const k of ["hut", "ring", "crows", "pumpkins", "shrooms", "stones", "brooms", "pond", "lake"]) { const p = PLACES[k]; if (Math.hypot(x - p.x, z - p.z) <= p.r + (k === "lake" ? 0 : 6)) return p.name; }
  return null;
}
void LOGX; void LOGZ; void BLACK;
