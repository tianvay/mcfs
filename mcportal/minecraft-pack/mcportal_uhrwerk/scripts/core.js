// Clockwork city - the ground everything stands on: measures, the list of blocks, random numbers, the buffer a region
// is painted into, and how such a buffer becomes boxes. Pure: no @minecraft/server, runs in Node and in the game.

export const REGION = 64;          // columns per region side (4 x 4 chunks), as in the sky world
export const Y0 = 32, H = 224;     // a region buffer holds y = 32 .. 255
export const WORLD_RADIUS = 768;   // 12 regions; the city itself ends at about 700
export const SEA_Y = 40;           // the steam sea
export const L0 = 100;             // top block of every street and plate; feet stand on L0 + 1
export const RAIL = 110;           // the elevated railway: rails lie at this height, on a deck at RAIL - 1

// --- blocks ---------------------------------------------------------------------------------------------------------
// "id" or "id|{states}" (the form the sky world uses); the index is what buffers and boxes carry.
// KIND says what a walker makes of the block: "s" stands on it, "o" is in the way but nothing to stand on
// (fences, water, steam, lamps), "p" walks through (air, rails).
export const BLOCKS = ["minecraft:air"];
export const KIND = ["p"];
const known = new Map([["minecraft:air", 0]]);
export function B(id, states, kind = "s") {
  const key = states ? `${id}|${JSON.stringify(states)}` : id;
  if (!known.has(key)) { known.set(key, BLOCKS.length); BLOCKS.push(key); KIND.push(kind); }
  return known.get(key);
}
const mc = (name, states, kind) => B(`minecraft:${name}`, states, kind);

export const AIR = 0;
// own blocks of the pack (planned, they do not exist yet)
export const STEAM = B("mcfs:steam", null, "o"), BRASS = B("mcfs:brass_plate"), RIVET = B("mcfs:rivet_plate");
export const DIAL = B("mcfs:dial"), HAND = B("mcfs:clock_hand"), GEAR = B("mcfs:gear");
// copper gear wheels one can see through; _r has its teeth half a tooth further, so two side by side mesh
export const GEAR_CU = B("mcfs:gear_copper", null, "o"), GEAR_CU_R = B("mcfs:gear_copper_r", null, "o");
export const SOCKET = B("mcfs:clock_socket"), SOURCE = B("mcfs:clock_part"), TUBE = B("mcfs:post_tube", null, "o");
export const GATE_FRAME = B("mcfs:gate_frame"); // the stone of a gate; the picture in its opening is set by main.js
// Names as the Bedrock server has them (compared with the server program of the test VM, 2026-12-02).
// stone
export const DEEP = mc("polished_deepslate"), DBRICK = mc("deepslate_bricks"), DTILE = mc("deepslate_tiles"), COBB = mc("cobbled_deepslate");
export const STONE = mc("stone_bricks"), ANDE = mc("polished_andesite"), BASALT = mc("smooth_basalt"), BRICK = mc("brick_block");
export const MUD = mc("mud_bricks"), BLACK = mc("polished_blackstone_bricks"), CALC = mc("calcite"), TUFF = mc("polished_tuff"), TUFFB = mc("tuff_bricks");
// copper and metal
export const CU = mc("waxed_copper"), CU_CUT = mc("waxed_cut_copper"), CU_EXP = mc("waxed_exposed_cut_copper");
export const CU_WEA = mc("waxed_weathered_cut_copper"), CU_OXI = mc("waxed_oxidized_cut_copper"), CU_CHIS = mc("waxed_chiseled_copper");
export const GRATE = mc("waxed_copper_grate"), IRON = mc("iron_block"), GOLD = mc("gold_block"), REDSTONE = mc("redstone_block");
export const ROD = mc("lightning_rod", null, "o"), BARS = mc("iron_bars", null, "o"), FENCE = mc("nether_brick_fence", null, "o");
// glass and light
export const PANE = mc("glass_pane", null, "o"), GLASS = mc("glass"), TINTED = mc("tinted_glass"), SKY_GLASS = mc("light_blue_stained_glass"), TUBE_GLASS = mc("cyan_stained_glass");
export const GLOW = mc("sea_lantern"), LANTERN = mc("waxed_copper_lantern", null, "o"), LANTERN_H = mc("waxed_copper_lantern", { hanging: true }, "o");
export const CAMPFIRE = mc("campfire", null, "o");
// the foundry: what glows, what lies in heaps; a campfire on hay sends its smoke far up
export const MAGMA = mc("magma"), SHROOM = mc("shroomlight"), HAY = mc("hay_block");
export const BARREL = mc("barrel"), COAL = mc("coal_block"), RAW_FE = mc("raw_iron_block"), RAW_CU = mc("raw_copper_block");
// wood, cloth, green, water
export const SPRUCE = mc("spruce_planks"), DOAK = mc("dark_oak_planks"), SLAB = mc("spruce_slab"), SLAB_TOP = mc("spruce_slab", { "minecraft:vertical_half": "top" });
export const WOOL = mc("white_wool"), WOOL_RED = mc("red_wool"), WOOL_YEL = mc("yellow_wool"), WOOL_CYAN = mc("cyan_wool");
export const T_ORANGE = mc("orange_terracotta"), T_PURPLE = mc("purple_terracotta"), T_WHITE = mc("white_terracotta"), T_CYAN = mc("cyan_terracotta");
export const LEAF = mc("azalea_leaves", { persistent_bit: true }), LEAF_F = mc("azalea_leaves_flowered", { persistent_bit: true });
export const MOSS = mc("moss_block"), WATER = mc("water", null, "o");

// directions: what a stair "faces" is where it rises to
export const E = 0, W = 1, S = 2, N = 3;
export const DIRV = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const dirOf = (dx, dz) => (Math.abs(dx) >= Math.abs(dz) ? (dx > 0 ? E : W) : (dz > 0 ? S : N));
const stairSet = (name, up = false) => [0, 1, 2, 3].map((d) => mc(`${name}_stairs`, up ? { weirdo_direction: d, upside_down_bit: true } : { weirdo_direction: d }));
const STAIR_NAMES = {
  stone: "stone_brick", brick: "brick", tile: "deepslate_tile", oak: "dark_oak", deep: "polished_deepslate", spruce: "spruce",
  cut: "waxed_cut_copper", exp: "waxed_exposed_cut_copper", wea: "waxed_weathered_cut_copper", oxi: "waxed_oxidized_cut_copper",
};
export const STAIRS = {}, STAIRS_U = {}; // STAIRS_U: upside down - cornices, corbels, the underside of an overhang
for (const [k, name] of Object.entries(STAIR_NAMES)) STAIRS[k] = stairSet(name);
for (const k of ["stone", "brick", "oak", "deep", "spruce", "cut"]) STAIRS_U[k] = stairSet(STAIR_NAMES[k], true);
// slabs as [lower half, upper half]
const slabSet = (name) => [mc(`${name}_slab`), mc(`${name}_slab`, { "minecraft:vertical_half": "top" })];
export const SLABS = { stone: slabSet("stone_brick"), brick: slabSet("brick"), oak: slabSet("dark_oak"), deep: slabSet("polished_deepslate"), spruce: [SLAB, SLAB_TOP], cut: slabSet("waxed_cut_copper") };
// rails: 0 north-south, 1 east-west, 6 south+east, 7 south+west, 8 north+west, 9 north+east
export const RAILS = {}; for (const d of [0, 1, 6, 7, 8, 9]) RAILS[d] = mc("rail", { rail_direction: d }, "p");
export const POWERED = [0, 1].map((d) => mc("golden_rail", { rail_direction: d, rail_data_bit: true }, "p"));

// doors: DOORS.<wood>[direction the door looks to] = [lower half, upper half]
const DIR_NAMES = ["east", "west", "south", "north"];
const doorSet = (name) => [0, 1, 2, 3].map((d) => [false, true].map((up) => mc(`${name}_door`, { "minecraft:cardinal_direction": DIR_NAMES[d], upper_block_bit: up }, "o")));
export const DOORS = { spruce: doorSet("spruce"), oak: doorSet("dark_oak"), copper: doorSet("waxed_copper") };
export const WALLS = { stone: mc("stone_brick_wall", null, "o"), brick: mc("brick_wall", null, "o"), deep: mc("polished_deepslate_wall", null, "o"), oak: mc("dark_oak_fence", null, "o"), spruce: mc("spruce_fence", null, "o") };
export const BULB = mc("waxed_copper_bulb", { lit: true }), CU_BARS = mc("waxed_copper_bars", null, "o");
export const LOG_OAK = mc("dark_oak_log"), LOG_SPRUCE = mc("spruce_log");
// what a sleeping quarter has instead: a lamp that is off, a cold fire, bare earth, silted canals
// (a copper bulb set with lit:false went on by itself on the server - seen 2026-12-03 - so a redstone lamp stands in)
export const BULB_OFF = mc("redstone_lamp"), EMBERS = mc("campfire", { extinguished: true }, "o");
export const DIRT = mc("coarse_dirt"), MUDDY = mc("mud");
// air that is set on purpose: in the boxes of a difference (gen.js: diffJob) it takes a block away
export const VOID = B("minecraft:air", {}, "p");

// --- numbers --------------------------------------------------------------------------------------------------------
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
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
/** Distance of a point from a stretch a-b; also how far along it lies (t, in blocks) and on which side (lat, + is right). */
export function toSeg(px, pz, s) {
  const wx = px - s.ax, wz = pz - s.az;
  let t = wx * s.ux + wz * s.uz;
  const lat = wx * -s.uz + wz * s.ux;
  if (t <= 0) return { d: Math.hypot(wx, wz), t: 0, lat }; // also a stretch of no length: a point
  if (t > s.len) { t = s.len; return { d: Math.hypot(px - s.bx, pz - s.bz), t, lat }; }
  return { d: Math.abs(lat), t, lat };
}
export function seg(ax, az, bx, bz, more) {
  const len = Math.hypot(bx - ax, bz - az) || 1;
  return { ax, az, bx, bz, len, ux: (bx - ax) / len, uz: (bz - az) / len, ...more };
}

/** A local frame: v runs "forward" (one of the four directions), u to the right of it. */
export function frame(ox, oz, dir) {
  const [fx, fz] = DIRV[dir], rx = -fz, rz = fx;
  const p = (u, v) => [ox + u * rx + v * fx, oz + u * rz + v * fz];
  const turn = (du, dv) => dirOf(du * rx + dv * fx, du * rz + dv * fz); // a local direction as E/W/S/N
  const inv = (x, z) => [(x - ox) * rx + (z - oz) * rz, (x - ox) * fx + (z - oz) * fz]; // world -> [u, v]
  return {
    ox, oz, dir, p, turn, inv,
    box(b, u0, y0, v0, u1, y1, v1, bl) { const [xa, za] = p(u0, v0), [xb, zb] = p(u1, v1); b.box(Math.min(xa, xb), y0, Math.min(za, zb), Math.max(xa, xb), y1, Math.max(za, zb), bl); },
    set(b, u, y, v, bl) { const [x, z] = p(u, v); b.set(x, y, z, bl); },
    bounds(u0, v0, u1, v1) { const [xa, za] = p(u0, v0), [xb, zb] = p(u1, v1); return [Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb)]; },
  };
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
  /** The columns as runs of one block: off[column] .. off[column + 1] into runs = [y0, y1, block] * n (y counted from Y0). */
  runs() {
    const off = new Uint32Array(REGION * REGION + 1), out = [];
    for (let c = 0; c < REGION * REGION; c++) {
      const o = c * H;
      for (let y = 0; y < H; y++) {
        const bl = this.d[o + y];
        if (!bl) continue;
        let y1 = y; while (y1 + 1 < H && this.d[o + y1 + 1] === bl) y1++;
        out.push(y, y1, bl); y = y1;
      }
      off[c + 1] = out.length / 3;
    }
    return { off, runs: Uint8Array.from(out) };
  }
  /** Boxes [x0, y0, z0, x1, y1, z1, block] that together are exactly this buffer (air left out). */
  boxes() {
    const { off, runs } = this.runs(), done = [], open = new Map();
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
      const seen = new Set();
      for (const [z0, z1, y0, y1, bl] of rects) { // slices joined along x
        const key = `${z0},${z1},${y0},${y1},${bl}`, o = open.get(key);
        if (o && o[3] === this.x0 + lx - 1) o[3] = this.x0 + lx;
        else { const n = [this.x0 + lx, y0 + Y0, this.z0 + z0, this.x0 + lx, y1 + Y0, this.z0 + z1, bl]; open.set(key, n); done.push(n); }
        seen.add(key);
      }
    }
    // What needs something to hold on to (rails, lanterns, panes, fences) goes last: a rail that is placed a tick
    // before the deck under it drops as an item.
    return [...done.filter((o) => KIND[o[6]] === "s"), ...done.filter((o) => KIND[o[6]] !== "s")];
  }
}

/** The cells of a path that only runs straight or diagonal, corner to corner; diagonals become a zigzag (x first). */
export function chain(points) {
  const out = [[points[0].x, points[0].z]];
  for (let i = 1; i < points.length; i++) {
    let [x, z] = out[out.length - 1];
    const dx = points[i].x - x, dz = points[i].z - z, sx = Math.sign(dx), sz = Math.sign(dz);
    if (dx && dz && Math.abs(dx) !== Math.abs(dz)) throw new Error(`path piece ${i} is neither straight nor diagonal: ${dx},${dz}`);
    for (let k = 0; k < Math.max(Math.abs(dx), Math.abs(dz)); k++) {
      if (sx) { x += sx; out.push([x, z]); }
      if (sz) { z += sz; out.push([x, z]); }
    }
  }
  return out;
}
/** The rail shape of a cell, from where the cells before and after it lie (either may be missing at an end). */
export function railShape(prev, here, next) {
  const dirs = new Set();
  for (const o of [prev, next]) if (o) dirs.add(dirOf(o[0] - here[0], o[1] - here[1]));
  if (dirs.has(S) && dirs.has(E)) return 6;
  if (dirs.has(S) && dirs.has(W)) return 7;
  if (dirs.has(N) && dirs.has(W)) return 8;
  if (dirs.has(N) && dirs.has(E)) return 9;
  return dirs.has(E) || dirs.has(W) ? 1 : 0;
}
