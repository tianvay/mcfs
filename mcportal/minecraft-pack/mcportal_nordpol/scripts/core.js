// North pole - the ground everything stands on: measures, the list of blocks, random numbers, the buffer a region is
// painted into, and how such a buffer becomes boxes. Pure: no @minecraft/server, runs in Node and in the game.
// Same construction as the clockwork city (its core.js); the two packs share the idea, not the code.

export const REGION = 64;          // columns per region side (4 x 4 chunks)
export const Y0 = 32, H = 224;     // a region buffer holds y = 32 .. 255
export const WORLD_RADIUS = 240;   // the land ends here, behind a wall of ice mountains
export const G = 70;               // top block of flat ground; feet stand on G + 1

// --- blocks ---------------------------------------------------------------------------------------------------------
// "id" or "id|{states}"; the index is what buffers and boxes carry. KIND: "s" solid, "o" needs something to hold on
// to or is no full block (placed last), "p" nothing to stand on.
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
// snow and ice
export const SNOW = mc("snow"), PACKED = mc("packed_ice"), BLUE = mc("blue_ice"), ICE = mc("ice"), WATER = mc("water", null, "o"), GRAVEL = mc("gravel");
// stone and paths
export const STONE = mc("stone_bricks"), COBBLE = mc("cobblestone"), ANDE = mc("polished_andesite"), BRICK = mc("brick_block");
// wood
export const PLANK = mc("spruce_planks"), LOG = mc("spruce_log"), DARK = mc("dark_oak_planks"), FENCE = mc("spruce_fence", null, "o");
export const SLAB_TOP = mc("spruce_slab", { "minecraft:vertical_half": "top" });
export const LEAF = mc("spruce_leaves", { persistent_bit: true });
// colours
export const RED = mc("red_concrete"), WHITE = mc("white_concrete"), GOLD = mc("gold_block");
export const ROOF_RED = mc("red_nether_brick"), ROOF_GREEN = mc("dark_prismarine");
export const WOOL = { red: mc("red_wool"), yellow: mc("yellow_wool"), blue: mc("light_blue_wool"), white: mc("white_wool") };
// the dome: seven bands of stained glass from the ground up, ribs of quartz
export const RAINBOW = ["red", "orange", "yellow", "lime", "light_blue", "blue", "purple"].map((c) => mc(`${c}_stained_glass`));
export const RIB = mc("quartz_block");
// light and furniture
export const PANE = mc("glass_pane", null, "o"), LANTERN = mc("lantern", { hanging: false }, "o"), SEA = mc("sea_lantern");
export const HAY = mc("hay_block"), BARREL = mc("barrel"), TABLE = mc("crafting_table"), FURNACE = mc("furnace"), SMOKER = mc("smoker");
export const BOOKS = mc("bookshelf"), LOOM = mc("loom"), COLD_FIRE = mc("campfire", { extinguished: true }, "o");
export const AMETHYST = mc("amethyst_block"), CARPET = mc("red_carpet", null, "o");

// directions: what a stair "faces" is where it rises to
export const E = 0, W = 1, S = 2, N = 3;
export const DIRV = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIR_NAMES = ["east", "west", "south", "north"];
export const dirOf = (dx, dz) => (Math.abs(dx) >= Math.abs(dz) ? (dx > 0 ? E : W) : (dz > 0 ? S : N));
const stairSet = (name) => [0, 1, 2, 3].map((d) => mc(`${name}_stairs`, { weirdo_direction: d }));
export const STAIRS = { red: stairSet("red_nether_brick"), green: stairSet("dark_prismarine"), spruce: stairSet("spruce") };
// DOOR[direction the door looks to] = [lower half, upper half]
export const DOOR = [0, 1, 2, 3].map((d) => [false, true].map((up) => mc("spruce_door", { "minecraft:cardinal_direction": DIR_NAMES[d], upper_block_bit: up }, "o")));
export const PUMPKIN = [0, 1, 2, 3].map((d) => mc("carved_pumpkin", { "minecraft:cardinal_direction": DIR_NAMES[d] }));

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

/** A local frame: v runs "forward" (one of the four directions), u to the right of it. */
export function frame(ox, oz, dir) {
  const [fx, fz] = DIRV[dir], rx = -fz, rz = fx;
  const p = (u, v) => [ox + u * rx + v * fx, oz + u * rz + v * fz];
  const turn = (du, dv) => dirOf(du * rx + dv * fx, du * rz + dv * fz); // a local direction as E/W/S/N
  return {
    ox, oz, dir, p, turn,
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
    // What needs something to hold on to (doors, lanterns, panes, fences, water) goes last.
    return [...done.filter((o) => KIND[o[6]] === "s"), ...done.filter((o) => KIND[o[6]] !== "s")];
  }
}
