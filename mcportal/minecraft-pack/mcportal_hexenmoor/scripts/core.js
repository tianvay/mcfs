// Hexenmoor - the ground everything stands on: measures, the list of blocks, random numbers, the buffer a region is
// painted into, and how such a buffer becomes boxes. Pure: no @minecraft/server, runs in Node and in the game.
// Same construction as the north pole (its core.js); the packs share the idea, not the code.

export const REGION = 64;          // columns per region side (4 x 4 chunks)
export const Y0 = 32, H = 224;     // a region buffer holds y = 32 .. 255
export const WORLD_RADIUS = 200;   // the land ends here, behind a hedge of thorns
export const G = 70;               // top block of flat ground; feet stand on G + 1. The water of the lake ends at G too.

// --- blocks ---------------------------------------------------------------------------------------------------------
// "id" or "id|{states}"; the index is what buffers and boxes carry. An id may name a second one after ";" for servers
// that know the block under its older name. KIND: "s" solid, "o" needs something to hold on to or is no full block
// (placed last).
export const BLOCKS = ["minecraft:air"];
export const KIND = ["p"];
const known = new Map([["minecraft:air", 0]]);
export function B(id, states, kind = "s") {
  const key = states ? `${id}|${JSON.stringify(states)}` : id;
  if (!known.has(key)) { known.set(key, BLOCKS.length); BLOCKS.push(key); KIND.push(kind); }
  return known.get(key);
}
const mc = (name, states, kind) => B(name.split(";").map((n) => `minecraft:${n}`).join(";"), states, kind);

export const AIR = 0;
// ground and water
export const MUD = mc("mud"), DIRT = mc("coarse_dirt"), GRASS = mc("grass_block"), MOSS = mc("moss_block"), PODZOL = mc("podzol");
export const MROOTS = mc("muddy_mangrove_roots"), ROOTS = mc("mangrove_roots"), WATER = mc("water", null, "o"), BLACK = mc("black_concrete");
// stone
export const DEEP = mc("deepslate"), COBDEEP = mc("cobbled_deepslate"), TILES = mc("deepslate_tiles"), DBRICK = mc("deepslate_bricks");
export const BSTONE = mc("blackstone"), PBS = mc("polished_blackstone"), MOSSY = mc("mossy_cobblestone"), CRY = mc("crying_obsidian");
// wood
export const PLANK = mc("spruce_planks"), DPLANK = mc("dark_oak_planks");
export const LOGY = mc("dark_oak_log", { pillar_axis: "y" }), LOGX = mc("dark_oak_log", { pillar_axis: "x" }), LOGZ = mc("dark_oak_log", { pillar_axis: "z" });
export const WOOD = mc("dark_oak_wood", { pillar_axis: "y" }), SLOG = mc("spruce_log", { pillar_axis: "y" }), MLOG = mc("mangrove_log", { pillar_axis: "y" });
export const STRIP = mc("stripped_spruce_log", { pillar_axis: "y" }), STRIPD = mc("stripped_dark_oak_log", { pillar_axis: "y" });
// crimson: the one accent of the hut (shutters, the little roofs, later the hem of the hat)
export const CPLANK = mc("crimson_planks"), CSLAB_B = mc("crimson_slab", { "minecraft:vertical_half": "bottom" });
// CTRAP[direction]: an open crimson trapdoor. Seen in the game: direction S (2) stands at the NORTH side of its block.
export const CTRAP = [0, 1, 2, 3].map((d) => mc("crimson_trapdoor", { direction: d, open_bit: true, upside_down_bit: false }, "o"));
// TRAP[direction it looks to]: an open trapdoor, standing against the block behind it (a shutter)
export const TRAP = [0, 1, 2, 3].map((d) => mc("spruce_trapdoor", { direction: d, open_bit: true, upside_down_bit: false }, "o"));
export const FENCE = mc("spruce_fence", null, "o"), DFENCE = mc("dark_oak_fence", null, "o");
// LADDER_E: a ladder on the east face of the block to its west (facing_direction 5 = it looks east)
export const LADDER_E = mc("ladder", { facing_direction: 5 }, "o");
export const SLAB_B = mc("spruce_slab", { "minecraft:vertical_half": "bottom" }), SLAB_T = mc("spruce_slab", { "minecraft:vertical_half": "top" });
export const DSLAB_B = mc("dark_oak_slab", { "minecraft:vertical_half": "bottom" }), DSLAB_T = mc("dark_oak_slab", { "minecraft:vertical_half": "top" });
export const LEAF = mc("dark_oak_leaves", { persistent_bit: true }), MLEAF = mc("mangrove_leaves", { persistent_bit: true });
// glass and light
export const GL = Object.fromEntries(["lime", "purple", "orange", "magenta", "light_blue"].map((c) => [c, mc(`${c}_stained_glass`)]));
export const FROG_G = mc("verdant_froglight"), FROG_P = mc("pearlescent_froglight"), FROG_O = mc("ochre_froglight"), SHROOM = mc("shroomlight"), SEA = mc("sea_lantern");
export const LANT = mc("lantern", { hanging: false }, "o"), LANT_H = mc("lantern", { hanging: true }, "o");
export const SOUL = mc("soul_lantern", { hanging: false }, "o"), SOUL_H = mc("soul_lantern", { hanging: true }, "o");
export const CANDLE = mc("candle", { candles: 2, lit: true }, "o"), PCANDLE = mc("purple_candle", { candles: 3, lit: true }, "o");
export const CHAIN = mc("iron_chain;chain", { pillar_axis: "y" }, "o");
// the hat, the great cauldron, the telescope
export const MAUVE = mc("magenta_terracotta"), INDIGO = mc("blue_terracotta");   // patches on the hat
export const PURP_T = mc("purple_terracotta"), PURP_C = mc("purple_concrete"), ORANGE = mc("orange_concrete"), GOLD = mc("gold_block");
export const AMETHYST = mc("amethyst_block"), PURPUR = mc("purpur_block"), CLUSTER = mc("amethyst_cluster", { "minecraft:block_face": "up" }, "o");
export const GRATE = mc("waxed_copper_grate"), COPPER = mc("waxed_copper");
// furniture and plants
export const BREW = mc("brewing_stand", null, "o"), CAULDRON = mc("cauldron"), BARREL = mc("barrel"), BOOKS = mc("bookshelf"), CBOOKS = mc("chiseled_bookshelf");
export const LECTERN = mc("lectern"), ENCHANT = mc("enchanting_table"), CHEST = mc("chest"), CARTO = mc("cartography_table"), HAY = mc("hay_block");
export const WEB = mc("web", null, "o"), SPORE = mc("spore_blossom", null, "o"), HROOTS = mc("hanging_roots", null, "o");
export const CARPET = mc("purple_carpet", null, "o"), MCARPET = mc("moss_carpet", null, "o");
export const CAMPFIRE = mc("campfire", null, "o"), SOULFIRE = mc("soul_campfire", null, "o");
export const RSHROOM = mc("red_mushroom", null, "o"), BSHROOM = mc("brown_mushroom", null, "o"), LILY = mc("waterlily", null, "o");
export const RCAP = mc("red_mushroom_block", { huge_mushroom_bits: 14 }), BCAP = mc("brown_mushroom_block", { huge_mushroom_bits: 14 }), STEM = mc("mushroom_stem", { huge_mushroom_bits: 15 });

// directions: what a stair "faces" is where it rises to
export const E = 0, W = 1, S = 2, N = 3;
export const DIRV = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIR_NAMES = ["east", "west", "south", "north"];
const stairSet = (name, up) => [0, 1, 2, 3].map((d) => mc(`${name}_stairs`, { weirdo_direction: d, upside_down_bit: up }));
export const STAIRS = { spruce: stairSet("spruce", false), dark: stairSet("dark_oak", false), crimson: stairSet("crimson", false) };
export const STAIRS_UP = { spruce: stairSet("spruce", true), dark: stairSet("dark_oak", true) };
// DOOR[direction the door looks to] = [lower half, upper half]
export const DOOR = [0, 1, 2, 3].map((d) => [false, true].map((up) => mc("spruce_door", { "minecraft:cardinal_direction": DIR_NAMES[d], upper_block_bit: up }, "o")));
export const PUMPKIN = mc("pumpkin", { "minecraft:cardinal_direction": "south" });
export const JACK = [0, 1, 2, 3].map((d) => mc("lit_pumpkin", { "minecraft:cardinal_direction": DIR_NAMES[d] }));
export const CARVED = [0, 1, 2, 3].map((d) => mc("carved_pumpkin", { "minecraft:cardinal_direction": DIR_NAMES[d] }));

// --- numbers --------------------------------------------------------------------------------------------------------
/** A fixed number 0..1 for a place. */
export function hash(x, z, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Soft noise 0..1. */
export function noise(x, z, s = 0) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Distance of a point from a stretch a-b (a point when both ends are the same). */
export function distSeg(px, pz, s) {
  const wx = px - s.ax, wz = pz - s.az, dx = s.bx - s.ax, dz = s.bz - s.az, len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, (wx * dx + wz * dz) / len2)) : 0;
  return Math.hypot(wx - dx * t, wz - dz * t);
}

// --- the buffer of one region ------------------------------------------------------------------------------------------
export class Buf {
  constructor(rx, rz) { this.rx = rx; this.rz = rz; this.x0 = rx * REGION; this.z0 = rz * REGION; this.d = new Uint8Array(REGION * REGION * H); }
  set(x, y, z, bl) {
    const lx = x - this.x0, lz = z - this.z0, ly = y - Y0;
    if (lx < 0 || lx >= REGION || lz < 0 || lz >= REGION || ly < 0 || ly >= H) return;
    this.d[(lx * REGION + lz) * H + ly] = bl;
  }
  get(x, y, z) {
    const lx = x - this.x0, lz = z - this.z0, ly = y - Y0;
    if (lx < 0 || lx >= REGION || lz < 0 || lz >= REGION || ly < 0 || ly >= H) return -1;
    return this.d[(lx * REGION + lz) * H + ly];
  }
  col(x, z, y0, y1, bl) {
    const lx = x - this.x0, lz = z - this.z0;
    if (lx < 0 || lx >= REGION || lz < 0 || lz >= REGION) return;
    const o = (lx * REGION + lz) * H - Y0;
    for (let y = Math.max(y0, Y0); y <= Math.min(y1, Y0 + H - 1); y++) this.d[o + y] = bl;
  }
  box(x0, y0, z0, x1, y1, z1, bl) {
    const xa = Math.max(x0, this.x0), xb = Math.min(x1, this.x0 + REGION - 1), za = Math.max(z0, this.z0), zb = Math.min(z1, this.z0 + REGION - 1);
    for (let x = xa; x <= xb; x++) for (let z = za; z <= zb; z++) this.col(x, z, y0, y1, bl);
  }
  /** Calls fn(x, z) for every column of the rectangle that lies in this region. */
  area(x0, z0, x1, z1, fn) {
    const xa = Math.max(Math.floor(x0), this.x0), xb = Math.min(Math.ceil(x1), this.x0 + REGION - 1), za = Math.max(Math.floor(z0), this.z0), zb = Math.min(Math.ceil(z1), this.z0 + REGION - 1);
    for (let x = xa; x <= xb; x++) for (let z = za; z <= zb; z++) fn(x, z);
  }
  /** Boxes [x0, y0, z0, x1, y1, z1, block] that together are exactly this buffer (air left out). */
  boxes() {
    const off = new Uint32Array(REGION * REGION + 1), runs = [];
    for (let c = 0; c < REGION * REGION; c++) {
      const o = c * H;
      for (let y = 0; y < H; y++) {
        const bl = this.d[o + y];
        if (!bl) continue;
        let y1 = y; while (y1 + 1 < H && this.d[o + y1 + 1] === bl) y1++;
        runs.push(y, y1, bl); y = y1;
      }
      off[c + 1] = runs.length / 3;
    }
    const done = [], open = new Map();
    for (let lx = 0; lx < REGION; lx++) {
      const rects = [], row = new Map(); // rects of this x-slice: runs joined along z
      for (let lz = 0; lz < REGION; lz++) {
        const c = lx * REGION + lz;
        for (let i = off[c]; i < off[c + 1]; i++) {
          const key = runs[i * 3] | (runs[i * 3 + 1] << 8) | (runs[i * 3 + 2] << 16), r = row.get(key);
          if (r && r[1] === lz - 1) r[1] = lz;
          else { const n = [lz, lz, runs[i * 3], runs[i * 3 + 1], runs[i * 3 + 2]]; row.set(key, n); rects.push(n); }
        }
      }
      for (const [z0, z1, y0, y1, bl] of rects) { // slices joined along x
        const key = `${z0},${z1},${y0},${y1},${bl}`, o = open.get(key);
        if (o && o[3] === this.x0 + lx - 1) o[3] = this.x0 + lx;
        else { const n = [this.x0 + lx, y0 + Y0, this.z0 + z0, this.x0 + lx, y1 + Y0, this.z0 + z1, bl]; open.set(key, n); done.push(n); }
      }
    }
    // What needs something to hold on to (doors, lanterns, chains, fences, water) goes last.
    return [...done.filter((o) => KIND[o[6]] === "s"), ...done.filter((o) => KIND[o[6]] !== "s")];
  }
}
