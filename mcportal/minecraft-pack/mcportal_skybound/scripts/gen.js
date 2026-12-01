// MCFS Skybound - world generator of the sky dimension.
//
// Pure module: no @minecraft/server imports, so it runs in the game and in Node (tests, tools/skybound_preview.mjs).
// Bedrock generates nothing in a custom dimension ("void"), so the pack computes the islands itself and the
// script places them region by region (64 x 64 columns) as boxes: [x0, y0, z0, x1, y1, z1, blockIndex].

export const BLOCKS = [
  "minecraft:grass_block",   // 0
  "minecraft:dirt",          // 1
  "mcfs:sky_stone",          // 2
  "mcfs:sky_stone_dark",     // 3
  "mcfs:sky_stone_pale",     // 4
  "mcfs:sky_stone_mossy",    // 5
  "mcfs:sky_crystal",        // 6
  "mcfs:cloud",              // 7
  "minecraft:oak_log",       // 8
  "minecraft:oak_leaves",    // 9
  "minecraft:cherry_log",    // 10
  "minecraft:cherry_leaves", // 11
  "minecraft:water",         // 12
  "minecraft:short_grass",   // 13
  "minecraft:allium",        // 14
  "minecraft:azure_bluet",   // 15
  "minecraft:air",           // 16
  "minecraft:poplar_log",           // 17  autumn trees (new with the maple forest)
  "minecraft:red_poplar_leaves",    // 18
  "minecraft:orange_poplar_leaves", // 19
  "minecraft:yellow_poplar_leaves", // 20
];
/** What the script places instead when the server does not know a block (older Bedrock). */
export const FALLBACK = { 17: 8, 18: 11, 19: 9, 20: 9 };
const GRASS = 0, DIRT = 1, STONE = 2, DARK = 3, PALE = 4, MOSSY = 5, CRYSTAL = 6, CLOUD = 7,
  OAK_LOG = 8, OAK_LEAVES = 9, CHERRY_LOG = 10, CHERRY_LEAVES = 11, WATER = 12, SHORT_GRASS = 13, ALLIUM = 14, BLUET = 15, AIR = 16,
  POPLAR_LOG = 17, RED_LEAVES = 18, ORANGE_LEAVES = 19, YELLOW_LEAVES = 20;

export const REGION = 64;          // columns per region side (4 x 4 chunks)
export const WORLD_RADIUS = 320;   // islands and clouds end here; fog hides the edge
export const CLOUD_Y = 44;         // mean height of the cloud sea
export const START = { x: 0, z: 0, y: 96 };

// ---- deterministic noise ---------------------------------------------------------------------------------------------

function hash(x, z, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, z, seed) {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const fx = smooth(x - x0), fz = smooth(z - z0);
  const a = hash(x0, z0, seed), b = hash(x0 + 1, z0, seed), c = hash(x0, z0 + 1, seed), d = hash(x0 + 1, z0 + 1, seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
const fbm = (x, z, seed) => (noise(x, z, seed) * 4 + noise(x * 2, z * 2, seed + 1) * 2 + noise(x * 4, z * 4, seed + 2)) / 7;
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- islands ---------------------------------------------------------------------------------------------------------

export function makeWorld(seed = 1) {
  const rand = rng(seed);
  const islands = [{ x: START.x, z: START.z, y: START.y, r: 36, hill: 3, deep: 1.15, seed: seed + 11, trees: "oak", start: true }];
  const sizes = [34, 31, 29, 25, 24, 23, 22, 21, 20, 19, 18, 17, 16, 16];
  for (let i = 0; i < 26; i++) sizes.push(7 + Math.floor(rand() * 7));
  for (let i = 0; i < 46; i++) sizes.push(2 + Math.floor(rand() * 3));
  for (const r of sizes) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = (r >= 16 ? 70 : 45) + rand() * (WORLD_RADIUS - 40 - r - (r >= 16 ? 70 : 45));
      const x = Math.round(Math.cos(ang) * dist), z = Math.round(Math.sin(ang) * dist);
      const y = r >= 28 ? 84 + Math.floor(rand() * 34) : r >= 6 ? 70 + Math.floor(rand() * 72) : 64 + Math.floor(rand() * 96);
      const gap = r >= 6 ? 7 : 2;
      const clash = islands.some((o) => {
        const d = Math.hypot(o.x - x, o.z - z);
        if (d >= o.r + r + gap) return false;
        // small rocks may hang above or below a bigger island, bigger islands never overlap
        return r >= 6 && o.r >= 6 ? true : Math.abs(o.y - y) < (o.r + r) * 1.4 + 6;
      });
      if (clash) continue;
      islands.push({
        x, z, y, r,
        hill: r >= 28 ? 7 + rand() * 5 : r >= 16 ? 3 + rand() * 5 : r >= 6 ? 1 + rand() * 2 : 0,
        deep: 0.95 + rand() * 0.6,
        seed: seed + 100 + islands.length * 17,
        // the big islands take turns, so every kind of grove can be seen from the start island
        trees: ((t) => r >= 16 ? ["autumn", "cherry", "oak"][islands.filter((o) => o.r >= 16).length % 3]
          : t < 0.3 ? "cherry" : t < 0.65 ? "autumn" : "oak")(rand()),
      });
      break;
    }
  }
  return { seed, islands, features: new Map() };
}

/** Top and bottom block of an island at a column, or null where the island is not. */
export function islandColumn(isl, x, z) {
  const dx = x - isl.x, dz = z - isl.z;
  const dist = Math.hypot(dx, dz);
  if (dist > isl.r * 1.3) return null;
  const edge = isl.r * (0.72 + 0.55 * fbm(x * 0.045, z * 0.045, isl.seed));
  const t = dist / edge;
  if (t >= 1) return null;
  const flat = isl.start ? smooth(Math.min(1, Math.max(0, (dist - 5) / 12))) : 1;
  const hill = isl.hill * fbm(x * 0.06, z * 0.06, isl.seed + 3) * (1 - t * t) * flat;
  const top = isl.y + Math.round(hill);
  const body = isl.r * isl.deep * Math.pow(1 - t, 0.65) * (0.5 + 0.95 * noise(x * 0.11, z * 0.11, isl.seed + 5));
  const spike = Math.pow(noise(x * 0.33, z * 0.33, isl.seed + 7), 3) * isl.r * 0.9 * (1 - t * 0.6);
  const bottom = top - Math.max(1, Math.round(1 + body + spike));
  return { top, bottom, t };
}

function material(isl, x, y, z, col) {
  const h = hash(x * 31 + y, z * 17 - y, isl.seed + 9);
  if (y === col.top) return col.t > 0.9 && h < 0.5 ? MOSSY : GRASS;
  const soil = 1 + Math.floor(hash(x, z, isl.seed + 13) * 3);
  if (y >= col.top - soil) return isl.r < 4 ? STONE : DIRT;
  if (col.top - y <= 7 && h < 0.2) return MOSSY;
  if (y <= col.bottom + 1 && h < 0.25) return DARK;
  const s = y + Math.floor(noise(x * 0.05, z * 0.05, isl.seed + 15) * 5);
  const band = ((s % 9) + 9) % 9;
  if (band <= 1) return DARK;
  if (band === 5) return PALE;
  return h < 0.06 ? DARK : STONE;
}

/** Runs [y0, y1, block] of one island column, bottom to top. */
function islandRuns(isl, x, z) {
  const col = islandColumn(isl, x, z);
  if (!col) return null;
  const runs = [];
  if (isl.r >= 6 && hash(x, z, isl.seed + 21) < 0.035) runs.push([col.bottom - 1 - Math.floor(hash(z, x, isl.seed + 22) * 2), col.bottom - 1, CRYSTAL]);
  let from = col.bottom, cur = material(isl, x, col.bottom, z, col);
  for (let y = col.bottom + 1; y <= col.top; y++) {
    const m = material(isl, x, y, z, col);
    if (m !== cur) { runs.push([from, y - 1, cur]); from = y; cur = m; }
  }
  runs.push([from, col.top, cur]);
  return runs;
}

// ---- trees, plants, waterfalls: single blocks per island, cached -----------------------------------------------------

function islandFeatures(world, isl) {
  let list = world.features.get(isl);
  if (list) return list;
  list = [];
  world.features.set(isl, list);
  if (isl.r < 6) return list;
  const R = Math.ceil(isl.r * 1.3);
  const put = (x, y, z, b) => list.push([x, y, z, b]);
  const leaves = [];
  // trees on a jittered grid, not on the start platform and not at the rim
  const cell = 6;
  for (let gx = -R; gx <= R; gx += cell) {
    for (let gz = -R; gz <= R; gz += cell) {
      const h = hash(gx, gz, isl.seed + 31);
      if (h > (isl.r >= 16 ? 0.5 : 0.35)) continue;
      const x = isl.x + gx + Math.floor(hash(gx, gz, isl.seed + 32) * cell);
      const z = isl.z + gz + Math.floor(hash(gx, gz, isl.seed + 33) * cell);
      const col = islandColumn(isl, x, z);
      if (!col || col.t > 0.7 || (isl.start && Math.hypot(x - isl.x, z - isl.z) < 9)) continue;
      const big = isl.r >= 20 && hash(gx, gz, isl.seed + 34) < 0.25;
      const autumn = isl.trees === "autumn";
      // autumn trees are taller, and every tree has its own colour
      const height = (big ? 7 : autumn ? 6 : 4) + Math.floor(hash(gx, gz, isl.seed + 35) * 3);
      const rad = big ? 4 : 2 + (hash(gx, gz, isl.seed + 36) < 0.4 ? 1 : 0);
      const colour = [RED_LEAVES, ORANGE_LEAVES, YELLOW_LEAVES, ORANGE_LEAVES][Math.floor(hash(gx, gz, isl.seed + 38) * 4)];
      const [log, leaf] = autumn ? [POPLAR_LOG, colour] : isl.trees === "cherry" ? [CHERRY_LOG, CHERRY_LEAVES] : [OAK_LOG, OAK_LEAVES];
      for (let y = 1; y <= height; y++) put(x, col.top + y, z, log);
      const cy = col.top + height;
      for (let dx = -rad; dx <= rad; dx++) for (let dy = autumn ? -3 : -2; dy <= rad - 1; dy++) for (let dz = -rad; dz <= rad; dz++) {
        const d = Math.hypot(dx, dy * 1.4, dz);
        if (d > rad + 0.3 || (d > rad - 0.8 && hash(x + dx * 7, z + dz * 13 + dy, isl.seed + 37) < 0.45)) continue;
        if (dx === 0 && dz === 0 && dy <= 0) continue;
        leaves.push([x + dx, cy + dy, z + dz, leaf]);
      }
    }
  }
  // leaves never replace ground or trunks
  const taken = new Set(list.map((b) => `${b[0]},${b[1]},${b[2]}`));
  for (const b of leaves) {
    const key = `${b[0]},${b[1]},${b[2]}`;
    if (taken.has(key)) continue;
    const col = islandColumn(isl, b[0], b[2]);
    if (col && b[1] <= col.top) continue;
    taken.add(key);
    list.push(b);
  }
  // grass and flowers
  for (let x = isl.x - R; x <= isl.x + R; x++) for (let z = isl.z - R; z <= isl.z + R; z++) {
    const h = hash(x, z, isl.seed + 41);
    if (h > 0.2) continue;
    const col = islandColumn(isl, x, z);
    if (!col || col.t > 0.9 || taken.has(`${x},${col.top + 1},${z}`)) continue;
    if (isl.start && Math.hypot(x - isl.x, z - isl.z) < 4) continue;
    put(x, col.top + 1, z, h < 0.012 ? ALLIUM : h < 0.03 ? BLUET : SHORT_GRASS);
  }
  // waterfalls: a source in the rim and a column of water outside of it, down into the clouds or onto an island
  // below. A lone source would only start to flow once a player comes near, and nobody would see it from afar.
  if (isl.r >= 17) {
    const holes = [], water = [];
    const falls = isl.r >= 28 ? 3 : hash(isl.x, isl.z, isl.seed + 51) < 0.7 ? 1 : 2;
    for (let i = 0; i < falls; i++) {
      const ang = hash(i, isl.r, isl.seed + 52) * Math.PI * 2;
      const width = isl.r >= 28 ? 3 : 2;
      for (let k = 0; k < width; k++) {
        // parallel rays next to each other, so the fall is two or three blocks wide
        const sx = isl.x - Math.sin(ang) * (k - (width - 1) / 2), sz = isl.z + Math.cos(ang) * (k - (width - 1) / 2);
        let last = null, out = null;
        for (let d = 2; d < isl.r * 1.4; d += 0.5) {
          const x = Math.round(sx + Math.cos(ang) * d), z = Math.round(sz + Math.sin(ang) * d);
          const col = islandColumn(isl, x, z);
          if (!col) { out = [x, z]; break; }
          last = [x, col.top, z];
        }
        if (!last || !out) continue;
        const cloud = cloudRun(world, out[0], out[1]);
        let end = cloud ? cloud[0] : CLOUD_Y - 8, onIsland = false;
        for (const o of world.islands) {
          if (o === isl) continue;
          const col = islandColumn(o, out[0], out[1]);
          if (col && col.top < last[1] && col.top + 1 > end) { end = col.top + 1; onIsland = true; }
        }
        // the fall drops through a hole in the clouds - on top of them the water would spread into blue puddles
        if (!onIsland) {
          for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
            if (Math.hypot(dx, dz) > 3.3) continue;
            const c = cloudRun(world, out[0] + dx, out[1] + dz);
            if (c && !world.islands.some((o) => islandColumn(o, out[0] + dx, out[1] + dz)?.bottom <= c[1])) holes.push([out[0] + dx, c[0], out[1] + dz, AIR, c[1]]);
          }
        }
        water.push([last[0], last[1], last[2], WATER], [out[0], end, out[1], WATER, last[1]]);
      }
    }
    list.push(...holes, ...water); // holes first: a neighbouring fall must not be cut by a hole
  }
  return list;
}

// ---- clouds ----------------------------------------------------------------------------------------------------------

function cloudRun(world, x, z) {
  const d = Math.hypot(x, z);
  if (d > WORLD_RADIUS) return null;
  const n = fbm(x * 0.022, z * 0.022, world.seed + 71);
  const puff = noise(x * 0.09, z * 0.09, world.seed + 73);
  const top = CLOUD_Y + Math.round((n - 0.5) * 14 + puff * 3);
  return [top - 2 - Math.round(puff * 2), top, CLOUD];
}

// ---- regions ---------------------------------------------------------------------------------------------------------

/** All regions of the world as [rx, rz], the one with the start island first, then by distance. */
export function regions() {
  const n = Math.ceil(WORLD_RADIUS / REGION);
  const out = [];
  for (let rx = -n; rx < n; rx++) for (let rz = -n; rz < n; rz++) {
    const cx = Math.max(rx * REGION, Math.min(0, rx * REGION + REGION - 1));
    const cz = Math.max(rz * REGION, Math.min(0, rz * REGION + REGION - 1));
    if (Math.hypot(cx, cz) <= WORLD_RADIUS) out.push([rx, rz]);
  }
  const mid = (r) => Math.hypot(r[0] * REGION + REGION / 2, r[1] * REGION + REGION / 2);
  return out.sort((a, b) => mid(a) - mid(b));
}

/** Boxes [x0, y0, z0, x1, y1, z1, blockIndex] of one region; later boxes may replace earlier ones. */
export function genRegion(world, rx, rz) {
  const x0 = rx * REGION, z0 = rz * REGION, x1 = x0 + REGION - 1, z1 = z0 + REGION - 1;
  const near = world.islands.filter((i) => i.x + i.r * 1.3 >= x0 - 6 && i.x - i.r * 1.3 <= x1 + 6 && i.z + i.r * 1.3 >= z0 - 6 && i.z - i.r * 1.3 <= z1 + 6);
  const ops = [];
  for (let x = x0; x <= x1; x++) {
    let open = new Map(); // "y0,y1,block" -> box that still grows along z
    for (let z = z0; z <= z1; z++) {
      const runs = [];
      const cloud = cloudRun(world, x, z);
      if (cloud) runs.push(cloud);
      for (const isl of near) {
        const r = islandRuns(isl, x, z);
        if (r) runs.push(...r);
      }
      const next = new Map();
      for (const [y0, y1, b] of runs) {
        const key = `${y0},${y1},${b}`;
        const box = open.get(key);
        if (box && box[5] === z - 1 && !next.has(key)) { box[5] = z; next.set(key, box); } else {
          const fresh = [x, y0, z, x, y1, z, b];
          ops.push(fresh);
          next.set(key, fresh);
        }
      }
      open = next;
    }
  }
  for (const isl of near) {
    for (const [x, y, z, b, y1] of islandFeatures(world, isl)) { // y1: top of a column, else a single block
      if (x >= x0 && x <= x1 && z >= z0 && z <= z1) ops.push([x, y, z, x, y1 ?? y, z, b]);
    }
  }
  return ops;
}

/** Where a player stands after arriving: the middle of the start island. */
export function spawnPoint(world) {
  const col = islandColumn(world.islands[0], START.x, START.z);
  return { x: START.x + 0.5, y: col.top + 1, z: START.z + 0.5 };
}
