// MCFS Skybound - world generator of the sky dimension.
//
// Pure module: no @minecraft/server imports, so it runs in the game and in Node (tests, tools/skybound_preview.mjs).
// Bedrock generates nothing in a custom dimension ("void"), so the pack computes the world itself and the script
// places it region by region (64 x 64 columns) as boxes: [x0, y0, z0, x1, y1, z1, blockIndex].
//
// The world: a disc of 2000 blocks. The meadows around the start island in the middle, six realms around them
// like slices of a cake. Every realm has its own island shapes, rock, plants and one landmark island where the
// realm's keepsake is found. Bridges and stepping stones connect the islands.

// ---- blocks ----------------------------------------------------------------------------------------------------------
// "id" or "id|{states}"; the index is what the boxes carry.

export const BLOCKS = [];
const b = (id) => BLOCKS.push(id) - 1;
const GRASS = b("minecraft:grass_block"), DIRT = b("minecraft:dirt"), STONE = b("mcfs:sky_stone"),
  DARK = b("mcfs:sky_stone_dark"), PALE = b("mcfs:sky_stone_pale"), MOSSY = b("mcfs:sky_stone_mossy"),
  CRYSTAL = b("mcfs:sky_crystal"), CLOUD = b("mcfs:cloud"), OAK_LOG = b("minecraft:oak_log"),
  OAK_LEAVES = b("minecraft:oak_leaves"), CHERRY_LOG = b("minecraft:cherry_log"), CHERRY_LEAVES = b("minecraft:cherry_leaves"),
  WATER = b("minecraft:water"), SHORT_GRASS = b("minecraft:short_grass"), ALLIUM = b("minecraft:allium"),
  BLUET = b("minecraft:azure_bluet"), AIR = b("minecraft:air"), POPLAR_LOG = b("minecraft:poplar_log"),
  RED_LEAVES = b("minecraft:red_poplar_leaves"), ORANGE_LEAVES = b("minecraft:orange_poplar_leaves"),
  YELLOW_LEAVES = b("minecraft:yellow_poplar_leaves"),
  FIRM = b("mcfs:cloud_firm"), STORM = b("mcfs:storm_stone"), RUNE = b("mcfs:rune_stone"),
  BIRCH_LOG = b("minecraft:birch_log"), BIRCH_LEAVES = b("minecraft:birch_leaves"), PODZOL = b("minecraft:podzol"),
  MOSS = b("minecraft:moss_block"), COARSE = b("minecraft:coarse_dirt"), PUMPKIN = b("minecraft:pumpkin"),
  PETALS = b("minecraft:pink_petals"), DANDELION = b("minecraft:dandelion"), SHROOMLIGHT = b("minecraft:shroomlight"),
  SEA_LANTERN = b("minecraft:sea_lantern"), BRICKS = b("minecraft:stone_bricks"), MOSSY_BRICKS = b("minecraft:mossy_stone_bricks"),
  CRACKED_BRICKS = b("minecraft:cracked_stone_bricks"), CHISELED = b("minecraft:chiseled_stone_bricks"),
  SPRUCE_PLANKS = b("minecraft:spruce_planks"), SPRUCE_FENCE = b("minecraft:spruce_fence"),
  CHERRY_PLANKS = b("minecraft:cherry_planks"), CHERRY_FENCE = b("minecraft:cherry_fence"),
  DARK_FENCE = b("minecraft:dark_oak_fence"), HAY = b("minecraft:hay_block"), LANTERN = b("minecraft:lantern"),
  SLAB_LOW = b('minecraft:stone_brick_slab|{"minecraft:vertical_half":"bottom"}'),
  SLAB_HIGH = b('minecraft:stone_brick_slab|{"minecraft:vertical_half":"top"}'),
  SRC_KRISTALL = b("mcfs:source_kristall"), SRC_STURM = b("mcfs:source_sturm"), SRC_WOLKEN = b("mcfs:source_wolken"),
  SRC_KIRSCH = b("mcfs:source_kirsch"), SRC_HERBST = b("mcfs:source_herbst"), SRC_RUINEN = b("mcfs:source_ruinen"),
  // start island: the six pillars carry a socket each, the altar in the middle one for the sky heart
  SOCKETS = [0, b("mcfs:socket_kristall"), b("mcfs:socket_sturm"), b("mcfs:socket_wolken"), b("mcfs:socket_kirsch"), b("mcfs:socket_herbst"), b("mcfs:socket_ruinen")],
  SOCKET_HERZ = b("mcfs:socket_herz"),
  // beams of light above the landmarks: blocks, because blocks are seen as far as the islands
  BEAMS = [0, b("mcfs:beam_kristall"), b("mcfs:beam_sturm"), b("mcfs:beam_wolken"), b("mcfs:beam_kirsch"), b("mcfs:beam_herbst"), b("mcfs:beam_ruinen")];

/** What the script places instead when the server does not know a block (older Bedrock); else dirt. */
export const FALLBACK = {
  [POPLAR_LOG]: OAK_LOG, [RED_LEAVES]: CHERRY_LEAVES, [ORANGE_LEAVES]: OAK_LEAVES, [YELLOW_LEAVES]: OAK_LEAVES,
  [PETALS]: SHORT_GRASS, [SLAB_LOW]: BRICKS, [SLAB_HIGH]: BRICKS,
};

export const REGION = 64;          // columns per region side (4 x 4 chunks)
export const WORLD_RADIUS = 1000;  // islands and clouds end here; haze hides the edge
export const CLOUD_Y = 44;         // mean height of the cloud sea
export const START = { x: 0, z: 0, y: 96 };
export const BEAM_TOP = 236;       // the beams end here
const MAIN_DIST = 620;             // the landmark islands lie this far from the middle
const CELL = 128;

/**
 * The realms. Index 0 are the meadows in the middle, 1-6 the slices clockwise from the north-west.
 * item: the keepsake found at `source` on the landmark island; dir: where the realm lies, seen from the start.
 */
export const REALMS = [
  { id: "wiesen", name: "Himmelswiesen" },
  { id: "kristall", name: "Kristallriff", dir: "Nordwesten", source: "mcfs:source_kristall", item: "mcfs:kristallkern", itemName: "Kristallkern" },
  { id: "sturm", name: "Sturmklippen", dir: "Norden", source: "mcfs:source_sturm", item: "mcfs:sturmfeder", itemName: "Sturmfeder" },
  { id: "wolken", name: "Wolkenbänke", dir: "Nordosten", source: "mcfs:source_wolken", item: "mcfs:wolkenseide", itemName: "Wolkenseide" },
  { id: "kirsch", name: "Kirschgärten", dir: "Südosten", source: "mcfs:source_kirsch", item: "mcfs:bluetenperle", itemName: "Blütenperle" },
  { id: "herbst", name: "Herbsthain", dir: "Süden", source: "mcfs:source_herbst", item: "mcfs:glutblatt", itemName: "Glutblatt" },
  { id: "ruinen", name: "Versunkene Ruinen", dir: "Südwesten", source: "mcfs:source_ruinen", item: "mcfs:runenstein", itemName: "Runenstein" },
];
const KRISTALL = 1, STURM = 2, WOLKEN = 3, KIRSCH = 4, HERBST = 5, RUINEN = 6;
const SOURCES = [0, SRC_KRISTALL, SRC_STURM, SRC_WOLKEN, SRC_KIRSCH, SRC_HERBST, SRC_RUINEN];

// ---- deterministic noise ---------------------------------------------------------------------------------------------

function hash(x, z, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
function noise(x, z, seed) {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const fx = smooth(x - x0), fz = smooth(z - z0);
  const a = hash(x0, z0, seed), c = hash(x0 + 1, z0, seed), d = hash(x0, z0 + 1, seed), e = hash(x0 + 1, z0 + 1, seed);
  return a + (c - a) * fx + (d - a) * fz + (a - c - d + e) * fx * fz;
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

// ---- realms ----------------------------------------------------------------------------------------------------------

/** Angle of the middle of a realm's slice (radians, x east, z south). */
const realmAngle = (realm) => ((realm - 0.5) / 6) * Math.PI * 2 - Math.PI;

/** Which realm a column belongs to; the borders waver a little. */
export function realmAt(x, z, seed = 1) {
  const d = Math.hypot(x, z);
  if (d < 150 + (noise(x * 0.01, z * 0.01, seed + 90) - 0.5) * 60) return 0;
  const a = (Math.atan2(z, x) + Math.PI) / (Math.PI * 2) + (noise(x * 0.004, z * 0.004, seed + 91) - 0.5) * 0.07;
  return 1 + Math.floor((((a % 1) + 1) % 1) * 6);
}

// ---- islands ---------------------------------------------------------------------------------------------------------

const KIND = ["hill", "jag", "needle", "cloud", "terrace", "hill", "hill"];
const cellKey = (cx, cz) => cx * 4096 + cz;

function register(world, isl) {
  world.islands.push(isl);
  const R = isl.r * 1.3 + 8;
  for (let cx = Math.floor((isl.x - R) / CELL); cx <= Math.floor((isl.x + R) / CELL); cx++) {
    for (let cz = Math.floor((isl.z - R) / CELL); cz <= Math.floor((isl.z + R) / CELL); cz++) {
      const k = cellKey(cx, cz);
      if (!world.grid.has(k)) world.grid.set(k, []);
      world.grid.get(k).push(isl);
    }
  }
}
/** Islands that may cover the column (x, z). */
const around = (world, x, z) => world.grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];

/** Islands that reach closer than `reach` blocks to the column (x, z) - for the whale, which must fly above them. */
export function islandsNear(world, x, z, reach) {
  const out = new Set();
  for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
    for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
      for (const o of world.grid.get(cellKey(cx, cz)) ?? []) if (Math.hypot(o.x - x, o.z - z) < o.r * 1.3 + reach) out.add(o);
    }
  }
  return out;
}

function clashes(world, x, z, y, r) {
  const reach = r + 60;
  for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
    for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
      for (const o of world.grid.get(cellKey(cx, cz)) ?? []) {
        const d = Math.hypot(o.x - x, o.z - z);
        if (d >= o.r + r + (r >= 6 ? 7 : 2)) continue;
        // small rocks may hang above or below a bigger island, bigger islands never overlap
        if (r >= 6 && o.r >= 6) return true;
        if (Math.abs(o.y - y) < (o.r + r) * 1.4 + 6 + (o.peak ?? 0)) return true;
      }
    }
  }
  return false;
}

function shape(realm, r, rand) {
  const kind = KIND[realm];
  const isl = { r, kind, realm, hill: r >= 28 ? 7 + rand() * 5 : r >= 16 ? 3 + rand() * 5 : r >= 6 ? 1 + rand() * 2 : 0, deep: 0.95 + rand() * 0.6 };
  if (r < 6) return isl; // a floating rock looks the same everywhere, only its stone differs
  if (kind === "needle") { isl.r = Math.max(5, Math.round(r * 0.5)); isl.peak = 14 + rand() * 4 * isl.r; isl.deep = 1.8 + rand(); isl.hill = 0; }
  if (kind === "cloud") { isl.deep = 0.4 + rand() * 0.2; isl.hill = 2 + rand() * 4; }
  if (kind === "terrace") isl.hill = 5 + rand() * 6;
  if (kind === "jag") isl.hill = 2 + rand() * 4;
  return isl;
}

export function makeWorld(seed = 1) {
  const rand = rng(seed);
  const world = { seed, islands: [], grid: new Map(), features: new Map(), extras: new Map(), sources: [], mains: [] };
  register(world, { x: START.x, z: START.z, y: START.y, r: 36, hill: 3, deep: 1.15, seed: seed + 11, realm: 0, kind: "hill", plateau: 12, start: true });
  // the six landmark islands, one in the middle of every realm
  for (let realm = 1; realm <= 6; realm++) {
    const a = realmAngle(realm);
    const isl = { ...shape(realm, 46, rand), x: Math.round(Math.cos(a) * MAIN_DIST), z: Math.round(Math.sin(a) * MAIN_DIST), y: 100 + realm * 4, seed: seed + 40 + realm, main: true, plateau: 21 };
    if (realm === STURM) { isl.r = 27; isl.peak = 96; isl.plateau = 0; }
    if (realm === WOLKEN) isl.y = 150;
    register(world, isl);
    world.mains[realm] = isl;
  }
  const sizes = [];
  for (let i = 0; i < 24; i++) sizes.push(26 + Math.floor(rand() * 11));
  for (let i = 0; i < 200; i++) sizes.push(15 + Math.floor(rand() * 11));
  for (let i = 0; i < 430; i++) sizes.push(7 + Math.floor(rand() * 7));
  for (let i = 0; i < 430; i++) sizes.push(2 + Math.floor(rand() * 3));
  for (const size of sizes) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 45 + Math.sqrt(rand()) * (WORLD_RADIUS - 85 - size);
      const x = Math.round(Math.cos(ang) * dist), z = Math.round(Math.sin(ang) * dist);
      const realm = realmAt(x, z, seed);
      const isl = shape(realm, size, rand);
      // Neighbours lie at similar heights, so bridges can connect them: the height follows a slow wave over the
      // whole world, plus a little of its own. Rocks hang anywhere.
      const lift = realm === WOLKEN ? 40 : realm === RUINEN ? -6 : 0;
      const wave = 78 + noise(x * 0.0035, z * 0.0035, seed + 95) * 52;
      const y = lift + Math.round(size >= 6 ? wave + rand() * 14 : 66 + rand() * 90);
      if (clashes(world, x, z, y, isl.r)) continue;
      register(world, { ...isl, x, z, y, seed: seed + 100 + world.islands.length * 17 });
      break;
    }
  }
  landmarks(world);
  links(world);
  return world;
}

/** Top and bottom block of an island at a column, or null where the island is not. */
export function islandColumn(isl, x, z) {
  const dx = x - isl.x, dz = z - isl.z;
  const dist = Math.hypot(dx, dz);
  if (dist > isl.r * 1.3) return null;
  const edge = isl.r * (0.72 + 0.55 * fbm(x * 0.045, z * 0.045, isl.seed));
  const t = dist / edge;
  if (t >= 1) return null;
  const flat = isl.plateau ? smooth(clamp01((dist - isl.plateau) / 12)) : 1;
  let hill;
  if (isl.r < 6) hill = 0;
  else if (isl.kind === "needle") hill = isl.peak * Math.pow(1 - t, 1.7) + 2 * noise(x * 0.3, z * 0.3, isl.seed + 3);
  else if (isl.kind === "terrace") hill = Math.floor(isl.hill * fbm(x * 0.05, z * 0.05, isl.seed + 3) * (1 - t * t) * 1.6 / 3) * 3 * flat;
  else if (isl.kind === "jag") hill = (isl.hill * fbm(x * 0.06, z * 0.06, isl.seed + 3) * (1 - t * t) + Math.pow(noise(x * 0.27, z * 0.27, isl.seed + 4), 4) * isl.r * 0.8 * (1 - t)) * flat;
  else if (isl.kind === "cloud") hill = isl.hill * (1 - t * t) * (0.5 + noise(x * 0.07, z * 0.07, isl.seed + 3)) * flat;
  else hill = isl.hill * fbm(x * 0.06, z * 0.06, isl.seed + 3) * (1 - t * t) * flat;
  const top = isl.y + Math.round(hill);
  let depth;
  if (isl.kind === "cloud" && isl.r >= 6) depth = 2 + isl.r * isl.deep * Math.sqrt(1 - t * t) * (0.7 + 0.5 * noise(x * 0.1, z * 0.1, isl.seed + 5));
  else {
    depth = 1 + isl.r * isl.deep * Math.pow(1 - t, 0.65) * (0.5 + 0.95 * noise(x * 0.11, z * 0.11, isl.seed + 5))
      + Math.pow(noise(x * 0.33, z * 0.33, isl.seed + 7), 3) * isl.r * 0.9 * (1 - t * 0.6);
  }
  return { top, bottom: isl.y - Math.max(1, Math.round(depth)), t };
}

function material(isl, x, y, z, col) {
  const h = hash(x * 31 + y, z * 17 - y, isl.seed + 9);
  const realm = isl.realm;
  if (realm === WOLKEN) return FIRM;
  const strata = (rock, band1, band2) => {
    const s = y + Math.floor(noise(x * 0.05, z * 0.05, isl.seed + 15) * 5);
    const band = ((s % 9) + 9) % 9;
    if (band <= 1) return band1;
    if (band === 5) return band2;
    return h < 0.06 ? band1 : rock;
  };
  if (realm === KRISTALL) {
    if (y === col.top) return h < 0.1 ? CRYSTAL : DARK;
    if (h < 0.035) return CRYSTAL;
    return strata(DARK, STONE, DARK);
  }
  if (realm === STURM) {
    if (y === col.top) return h < 0.3 ? PALE : STORM;
    return strata(STORM, DARK, PALE);
  }
  if (y === col.top) {
    if (col.t > 0.9 && h < 0.5) return MOSSY;
    if (realm === HERBST && noise(x * 0.12, z * 0.12, isl.seed + 17) > 0.62) return PODZOL;
    if (realm === RUINEN && noise(x * 0.14, z * 0.14, isl.seed + 17) > 0.6) return h < 0.5 ? MOSS : COARSE;
    return GRASS;
  }
  const soil = 1 + Math.floor(hash(x, z, isl.seed + 13) * 3);
  if (y >= col.top - soil) return isl.r < 4 ? STONE : DIRT;
  if (col.top - y <= 7 && h < (realm === RUINEN ? 0.4 : 0.2)) return MOSSY;
  if (y <= col.bottom + 1 && h < 0.25) return DARK;
  return strata(STONE, DARK, PALE);
}

/** Runs [y0, y1, block] of one island column, bottom to top. */
function islandRuns(isl, x, z) {
  const col = islandColumn(isl, x, z);
  if (!col) return null;
  const runs = [];
  const hang = isl.realm === KRISTALL ? 0.12 : isl.realm === WOLKEN || isl.realm === STURM ? 0 : 0.035;
  if (isl.r >= 6 && hash(x, z, isl.seed + 21) < hang) runs.push([col.bottom - 1 - Math.floor(hash(z, x, isl.seed + 22) * (isl.realm === KRISTALL ? 5 : 2)), col.bottom - 1, CRYSTAL]);
  let from = col.bottom, cur = material(isl, x, col.bottom, z, col);
  for (let y = col.bottom + 1; y <= col.top; y++) {
    const m = material(isl, x, y, z, col);
    if (m !== cur) { runs.push([from, y - 1, cur]); from = y; cur = m; }
  }
  runs.push([from, col.top, cur]);
  return runs;
}

// ---- trees, plants, ponds, waterfalls: single blocks per island, cached ---------------------------------------------

function islandFeatures(world, isl) {
  let list = world.features.get(isl);
  if (list) return list;
  list = [];
  world.features.set(isl, list);
  if (isl.r < 6) return list;
  const realm = isl.realm;
  const R = Math.ceil(isl.r * 1.3);
  const put = (x, y, z, block, y1) => list.push(y1 === undefined ? [x, y, z, block] : [x, y, z, block, y1]);
  const taken = new Set();
  const free = (x, y, z) => { const k = `${x},${y},${z}`; if (taken.has(k)) return false; taken.add(k); return true; };
  const centre = (x, z) => Math.hypot(x - isl.x, z - isl.z);
  const keepClear = isl.start ? 13 : isl.main ? 23 : 0; // the landmark stands there

  // trees on a jittered grid
  const wood = realm === 0 || realm === HERBST || realm === KIRSCH || realm === RUINEN;
  const leaves = [];
  for (let gx = -R; wood && gx <= R; gx += 6) {
    for (let gz = -R; gz <= R; gz += 6) {
      const h = hash(gx, gz, isl.seed + 31);
      if (h > (realm === RUINEN ? 0.18 : isl.r >= 16 ? 0.5 : 0.35)) continue;
      const x = isl.x + gx + Math.floor(hash(gx, gz, isl.seed + 32) * 6), z = isl.z + gz + Math.floor(hash(gx, gz, isl.seed + 33) * 6);
      const col = islandColumn(isl, x, z);
      if (!col || col.t > 0.7 || centre(x, z) < keepClear) continue;
      const pick = hash(gx, gz, isl.seed + 38);
      const big = isl.r >= 20 && hash(gx, gz, isl.seed + 34) < 0.25;
      const autumn = realm === HERBST, birch = realm === 0 && pick < 0.3;
      const height = (big ? 7 : autumn || birch ? 6 : 4) + Math.floor(hash(gx, gz, isl.seed + 35) * 3);
      const rad = big ? 4 : 2 + (hash(gx, gz, isl.seed + 36) < 0.4 ? 1 : 0);
      const [log, leaf] = autumn ? [POPLAR_LOG, [RED_LEAVES, ORANGE_LEAVES, YELLOW_LEAVES, ORANGE_LEAVES][Math.floor(pick * 4)]]
        : realm === KIRSCH ? [CHERRY_LOG, CHERRY_LEAVES] : birch ? [BIRCH_LOG, BIRCH_LEAVES] : [OAK_LOG, OAK_LEAVES];
      for (let y = 1; y <= height; y++) if (free(x, col.top + y, z)) put(x, col.top + y, z, log);
      const cy = col.top + height;
      for (let dx = -rad; dx <= rad; dx++) for (let dy = autumn ? -3 : -2; dy <= rad - 1; dy++) for (let dz = -rad; dz <= rad; dz++) {
        const d = Math.hypot(dx, dy * 1.4, dz);
        if (d > rad + 0.3 || (d > rad - 0.8 && hash(x + dx * 7, z + dz * 13 + dy, isl.seed + 37) < 0.45)) continue;
        leaves.push([x + dx, cy + dy, z + dz, leaf]);
      }
    }
  }
  for (const l of leaves) {
    const col = islandColumn(isl, l[0], l[2]);
    if (col && l[1] <= col.top) continue; // leaves never replace ground
    if (free(l[0], l[1], l[2])) list.push(l);
  }

  // what grows and lies on the ground
  for (let x = isl.x - R; x <= isl.x + R; x++) for (let z = isl.z - R; z <= isl.z + R; z++) {
    const h = hash(x, z, isl.seed + 41);
    const col = islandColumn(isl, x, z);
    if (!col || col.t > 0.9 || centre(x, z) < (isl.start ? 6 : keepClear)) continue;
    const y = col.top + 1;
    if (realm === KIRSCH) {
      // ponds in the hollows of the terraces: only where no neighbour lies lower, so nothing runs out
      if (col.t < 0.7 && noise(x * 0.09, z * 0.09, isl.seed + 61) > 0.68
        && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([ax, az]) => { const n = islandColumn(isl, x + ax, z + az); return n && n.top >= col.top; })) {
        if (free(x, col.top, z)) { put(x, col.top, z, WATER); if (h < 0.06) put(x, col.top - 1, z, SEA_LANTERN); }
        continue;
      }
      if (h < 0.22 && free(x, y, z)) put(x, y, z, h < 0.15 ? PETALS : SHORT_GRASS);
    } else if (realm === KRISTALL) {
      if (h < 0.03 && free(x, y, z)) put(x, y, z, CRYSTAL, y + Math.floor(hash(z, x, isl.seed + 42) * 4));
    } else if (realm === STURM || realm === WOLKEN) {
      // bare
    } else if (realm === HERBST) {
      if (h < 0.006) { if (free(x, y, z)) put(x, y, z, PUMPKIN); } else if (h < 0.1 && free(x, y, z)) put(x, y, z, h < 0.03 ? DANDELION : SHORT_GRASS);
    } else if (h < 0.2 && free(x, y, z)) put(x, y, z, h < 0.012 ? ALLIUM : h < 0.03 ? BLUET : h < 0.045 ? DANDELION : SHORT_GRASS);
  }

  // crystal reef: tall spires on the bigger islands
  if (realm === KRISTALL && isl.r >= 12) {
    for (let gx = -R; gx <= R; gx += 9) for (let gz = -R; gz <= R; gz += 9) {
      if (hash(gx, gz, isl.seed + 44) > 0.35) continue;
      const x = isl.x + gx + Math.floor(hash(gx, gz, isl.seed + 45) * 9), z = isl.z + gz + Math.floor(hash(gx, gz, isl.seed + 46) * 9);
      if (centre(x, z) < keepClear) continue;
      spire(isl, list, x, z, 6 + Math.floor(hash(gx, gz, isl.seed + 47) * 12));
    }
  }

  // sunken ruins: broken walls and pillars
  if (realm === RUINEN && isl.r >= 9) {
    const brick = (x, y, z) => { const h = hash(x * 3 + y, z * 5 - y, isl.seed + 55); return h < 0.3 ? MOSSY_BRICKS : h < 0.45 ? CRACKED_BRICKS : BRICKS; };
    for (let gx = -R; gx <= R; gx += 9) for (let gz = -R; gz <= R; gz += 9) {
      const h = hash(gx, gz, isl.seed + 51);
      if (h > 0.4) continue;
      const x = isl.x + gx + Math.floor(hash(gx, gz, isl.seed + 52) * 9), z = isl.z + gz + Math.floor(hash(gx, gz, isl.seed + 53) * 9);
      const col = islandColumn(isl, x, z);
      if (!col || col.t > 0.75 || centre(x, z) < keepClear) continue;
      if (h < 0.15) { // pillar
        const height = 3 + Math.floor(hash(gz, gx, isl.seed + 54) * 5);
        for (let y = 1; y <= height; y++) put(x, col.top + y, z, y === height && height > 4 ? CHISELED : brick(x, y, z));
      } else { // wall with a broken top, along x or z
        const along = h < 0.28, len = 4 + Math.floor(hash(gz, gx, isl.seed + 54) * 5);
        for (let i = 0; i < len; i++) {
          const wx = x + (along ? i : 0), wz = z + (along ? 0 : i);
          const c = islandColumn(isl, wx, wz);
          if (!c || c.t > 0.85) continue;
          const height = 1 + Math.floor(hash(wx, wz, isl.seed + 56) * 4);
          for (let y = 1; y <= height; y++) put(wx, c.top + y, wz, brick(wx, y, wz));
        }
      }
    }
  }

  // waterfalls: a source in the rim and columns of water outside of it, down through a hole in the clouds or onto
  // an island below. A lone source would only start to flow once a player comes near.
  if (isl.r >= 17 && (realm === 0 || realm === HERBST || realm === KIRSCH || realm === RUINEN)) {
    const holes = [], water = [];
    const falls = isl.r >= 28 ? 3 : hash(isl.x, isl.z, isl.seed + 51) < 0.7 ? 1 : 2;
    for (let i = 0; i < falls; i++) {
      const ang = hash(i, isl.r, isl.seed + 52) * Math.PI * 2;
      const width = isl.r >= 28 ? 3 : 2;
      for (let k = 0; k < width; k++) {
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
        for (const o of around(world, out[0], out[1])) {
          if (o === isl) continue;
          const col = islandColumn(o, out[0], out[1]);
          if (col && col.top < last[1] && col.top + 1 > end) { end = col.top + 1; onIsland = true; }
        }
        if (!onIsland) {
          for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
            if (Math.hypot(dx, dz) > 3.3) continue;
            const c = cloudRun(world, out[0] + dx, out[1] + dz);
            if (c && !around(world, out[0] + dx, out[1] + dz).some((o) => islandColumn(o, out[0] + dx, out[1] + dz)?.bottom <= c[1])) holes.push([out[0] + dx, c[0], out[1] + dz, AIR, c[1]]);
          }
        }
        water.push([last[0], last[1], last[2], WATER], [out[0], end, out[1], WATER, last[1]]);
      }
    }
    list.push(...holes, ...water); // holes first: a neighbouring fall must not be cut by a hole
  }
  return list;
}

/** A crystal spire: a cone on dark rock. */
function spire(isl, list, x, z, height, wide) {
  const rad = wide ?? (height > 12 ? 2 : 1);
  for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
    const col = islandColumn(isl, x + dx, z + dz);
    if (!col) continue;
    const h = Math.round(height * (1 - Math.hypot(dx, dz) / (rad + 0.8)));
    if (h >= 1) list.push([x + dx, col.top + 1, z + dz, CRYSTAL, col.top + h]);
  }
}

// ---- clouds ----------------------------------------------------------------------------------------------------------

function cloudRun(world, x, z) {
  if (Math.hypot(x, z) > WORLD_RADIUS) return null;
  const n = fbm(x * 0.022, z * 0.022, world.seed + 71);
  const puff = noise(x * 0.09, z * 0.09, world.seed + 73);
  const top = CLOUD_Y + Math.round((n - 0.5) * 14 + puff * 3);
  return [top - 2 - Math.round(puff * 2), top, CLOUD];
}

// ---- world-wide extras: landmarks, bridges, stepping stones ----------------------------------------------------------

function extra(world, x, y, z, block, y1) {
  const k = cellKey(Math.floor(x / REGION), Math.floor(z / REGION));
  if (!world.extras.has(k)) world.extras.set(k, []);
  world.extras.get(k).push(y1 === undefined ? [x, y, z, block] : [x, y, z, block, y1]);
}

function landmarks(world) {
  const P = (x, y, z, block, y1) => extra(world, x, y, z, block, y1);
  const top = (isl, x, z) => islandColumn(isl, x, z)?.top ?? isl.y;

  // Start island: six pillars in a ring, each pointing to its realm and waiting for that realm's keepsake.
  // In the middle the altar of the sky heart. The script lights them (main.js).
  const start = world.islands[0];
  world.pillars = [];
  for (let realm = 1; realm <= 6; realm++) {
    const x = Math.round(Math.cos(realmAngle(realm)) * 9), z = Math.round(Math.sin(realmAngle(realm)) * 9);
    const y = top(start, x, z);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) P(x + dx, y + 1, z + dz, DARK);
    P(x, y + 1, z, PALE, y + 3);
    P(x, y + 4, z, SOCKETS[realm]);
    world.pillars[realm] = { x, y: y + 4, z };
  }
  const ay = top(start, 0, 0);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) P(dx, ay + 1, dz, dx || dz ? DARK : PALE);
  P(0, ay + 2, 0, SOCKET_HERZ);
  world.altar = { x: 0, y: ay + 2, z: 0 };

  for (let realm = 1; realm <= 6; realm++) {
    const isl = world.mains[realm];
    const cx = isl.x, cz = isl.z, y0 = isl.y; // the plateau is flat at y0
    let src;
    if (realm === HERBST) {
      // the ember tree: a giant with a hollow trunk, roots, and a crown in all colours of autumn
      for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
        const d = Math.hypot(dx, dz);
        if (d <= 2.9) P(cx + dx, y0 + 1, cz + dz, POPLAR_LOG, y0 + (d < 1.5 ? 40 : d < 2.3 ? 30 : 12 + Math.floor(hash(dx, dz, isl.seed) * 8)));
      }
      for (let i = 0; i < 8; i++) { // roots
        const a = (i / 8) * Math.PI * 2 + 0.3;
        for (let s = 3; s <= 7; s++) P(Math.round(cx + Math.cos(a) * s), y0 + 1, Math.round(cz + Math.sin(a) * s), POPLAR_LOG, y0 + Math.max(1, 6 - s));
      }
      for (let i = 0; i < 6; i++) { // boughs reaching into the crown
        const a = (i / 6) * Math.PI * 2;
        for (let s = 2; s <= 9; s++) P(Math.round(cx + Math.cos(a) * s), y0 + 30 + Math.round(s * 0.8), Math.round(cz + Math.sin(a) * s), POPLAR_LOG);
      }
      for (let dx = -17; dx <= 17; dx++) for (let dy = -9; dy <= 13; dy++) for (let dz = -17; dz <= 17; dz++) {
        const d = Math.hypot(dx, dy * 1.3, dz), h = hash(dx * 7 + dy, dz * 13 - dy, isl.seed + 3);
        if (d > 17 || (d > 14.5 && h < 0.5) || (d < 11 && h > 0.25)) continue; // a shell of leaves, airy inside
        if (Math.hypot(dx, dz) < 3 && dy < 0) continue;
        const patch = noise(dx * 0.16 + 5, dz * 0.16 + dy * 0.14, isl.seed + 4);
        P(cx + dx, y0 + 41 + dy, cz + dz, d < 11 && h < 0.03 ? SHROOMLIGHT : patch < 0.38 ? RED_LEAVES : patch < 0.62 ? ORANGE_LEAVES : YELLOW_LEAVES);
      }
      for (let i = 0; i < 14; i++) { // lanterns of light hanging under the crown
        const a = hash(i, 5, isl.seed) * Math.PI * 2, r = 5 + hash(i, 6, isl.seed) * 9;
        P(Math.round(cx + Math.cos(a) * r), y0 + 28 - Math.floor(hash(i, 7, isl.seed) * 5), Math.round(cz + Math.sin(a) * r), SHROOMLIGHT);
      }
      for (let dz = 0; dz <= 3; dz++) P(cx, y0 + 1, cz + dz, AIR, y0 + 3); // the way into the trunk, from the south
      P(cx - 1, y0 + 1, cz, AIR, y0 + 3); P(cx + 1, y0 + 1, cz, AIR, y0 + 3);
      src = [cx, y0 + 1, cz];
    } else if (realm === KIRSCH) {
      // the pagoda: three roofs on top of each other, in a ring of water
      for (let dx = -13; dx <= 13; dx++) for (let dz = -13; dz <= 13; dz++) {
        const d = Math.hypot(dx, dz);
        if (d >= 8.5 && d <= 12.6) { P(cx + dx, y0, cz + dz, WATER); if (hash(dx, dz, isl.seed) < 0.12) P(cx + dx, y0 - 1, cz + dz, SEA_LANTERN); }
        else if (d < 8.5) P(cx + dx, y0, cz + dz, CHERRY_PLANKS);
      }
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { // four footbridges
        for (let s = 8; s <= 13; s++) for (let o = -1; o <= 1; o++) P(cx + ax * s + az * o, y0, cz + az * s + ax * o, CHERRY_PLANKS);
      }
      for (let tier = 0; tier < 3; tier++) {
        const half = 5 - tier, base = y0 + 1 + tier * 6;
        for (const [dx, dz] of [[half, half], [half, -half], [-half, half], [-half, -half]]) P(cx + dx, base, cz + dz, CHERRY_LOG, base + 4);
        const eave = half + 2;
        for (let dx = -eave; dx <= eave; dx++) for (let dz = -eave; dz <= eave; dz++) {
          const edge = Math.max(Math.abs(dx), Math.abs(dz));
          P(cx + dx, base + 5, cz + dz, edge === eave ? CHERRY_LEAVES : CHERRY_PLANKS);       // the roof, rimmed with blossom
          if (Math.abs(dx) === eave && Math.abs(dz) === eave) { P(cx + dx, base + 6, cz + dz, CHERRY_LEAVES); P(cx + dx, base + 4, cz + dz, LANTERN); } // upturned corners
        }
      }
      P(cx, y0 + 19, cz, CHERRY_LOG, y0 + 23);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) P(cx + dx, y0 + 24, cz + dz, CHERRY_LEAVES);
      P(cx, y0 + 1, cz, CHERRY_PLANKS);
      src = [cx, y0 + 2, cz];
    } else if (realm === KRISTALL) {
      // the crown: a ring of great spires, and above the hollow in the middle floats a giant crystal
      const list = [];
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        spire(isl, list, Math.round(cx + Math.cos(a) * 14), Math.round(cz + Math.sin(a) * 14), 18 + Math.floor(hash(i, 3, isl.seed) * 24), 3);
      }
      for (const l of list) P(...l);
      for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) {
        const d = Math.hypot(dx, dz);
        if (d > 6.2) continue;
        const depth = Math.round(3 * (1 - d / 6.2));
        if (depth > 0) P(cx + dx, y0 - depth + 1, cz + dz, AIR, y0 + 4);
        P(cx + dx, y0 - depth, cz + dz, d < 2.5 ? CRYSTAL : DARK);
      }
      for (let dx = -6; dx <= 6; dx++) for (let dy = -10; dy <= 10; dy++) for (let dz = -6; dz <= 6; dz++) {
        if (Math.abs(dx) + Math.abs(dy) * 0.62 + Math.abs(dz) <= 6.2) P(cx + dx, y0 + 22 + dy, cz + dz, CRYSTAL);
      }
      src = [cx, y0 - 2, cz];
    } else if (realm === STURM) {
      // the eyrie: the highest needle of all, stairs wind around it up to a great nest
      const summit = top(isl, cx, cz);
      const steps = (summit - isl.y - 2) * 2;
      for (let i = 0; i < steps; i++) {
        const y = isl.y + 2 + Math.floor(i / 2), a = i * 0.16;
        // how far the rock reaches at this height, looking outwards from the middle
        let rad = 1;
        while (rad < isl.r * 1.3) {
          const c = islandColumn(isl, Math.round(cx + Math.cos(a) * (rad + 1)), Math.round(cz + Math.sin(a) * (rad + 1)));
          if (!c || c.top < y) break;
          rad++;
        }
        for (let w = 1; w <= 2; w++) {
          const x = Math.round(cx + Math.cos(a) * (rad + w)), z = Math.round(cz + Math.sin(a) * (rad + w));
          P(x, y + 1, z, AIR, y + 3);
          P(x, y, z, i % 2 ? SLAB_HIGH : SLAB_LOW);
        }
      }
      for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) {
        const d = Math.hypot(dx, dz);
        if (d > 6.4) continue;
        P(cx + dx, summit - 3 + Math.round(d * 0.5), cz + dz, STORM, summit); // a platform that widens upwards
        P(cx + dx, summit + 1, cz + dz, AIR, summit + 5);
        if (d > 4.6) P(cx + dx, summit + 1, cz + dz, HAY, summit + (d > 5.6 ? 2 : 1));
      }
      src = [cx, summit + 1, cz];
    } else if (realm === RUINEN) {
      // the observatory: a ring of columns around an altar, and above it two great stone rings, tilted like an
      // instrument for watching the stars
      const brick = (x, z) => { const h = hash(x, z, isl.seed + 5); return h < 0.3 ? MOSSY_BRICKS : h < 0.45 ? CRACKED_BRICKS : BRICKS; };
      for (let dx = -16; dx <= 16; dx++) for (let dz = -16; dz <= 16; dz++) {
        const d = Math.hypot(dx, dz);
        if (d <= 16 && (d < 13 || hash(dx, dz, isl.seed + 6) < 0.6)) P(cx + dx, y0, cz + dz, (d > 9.5 && d < 10.5) || (d > 4.5 && d < 5.5) ? RUNE : brick(dx, dz));
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * 13), z = Math.round(cz + Math.sin(a) * 13);
        const whole = hash(i, 1, isl.seed + 7) < 0.65, height = whole ? 11 : 3 + Math.floor(hash(i, 2, isl.seed + 7) * 5);
        for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P(x + dx, y0 + 1, z + dz, BRICKS, y0 + height);
        if (whole) {
          for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P(x + dx, y0 + height + 1, z + dz, CHISELED);
          const a2 = ((i + 1) / 12) * Math.PI * 2; // a lintel to the next column
          if (hash(i, 3, isl.seed + 7) < 0.7) for (let t = 0; t <= 1; t += 0.08) P(Math.round(cx + Math.cos(a + (a2 - a) * t) * 13), y0 + 12, Math.round(cz + Math.sin(a + (a2 - a) * t) * 13), brick(i, Math.round(t * 12)));
        }
      }
      for (const [radius, tilt, block] of [[11, 0.6, RUNE], [7, -0.9, CHISELED]]) {
        for (let t = 0; t < Math.PI * 2; t += 0.04) {
          const x = Math.round(cx + Math.cos(t) * radius), z = Math.round(cz + Math.sin(t) * radius * Math.cos(tilt));
          const y = Math.round(y0 + 22 + Math.sin(t) * radius * Math.sin(tilt));
          P(x, y, z, block, y + 1);
        }
      }
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) P(cx + dx, y0 + 1, cz + dz, dx || dz ? RUNE : CHISELED);
      src = [cx, y0 + 2, cz];
    } else {
      // the cloud dome: a hall of firm cloud with four gates and an open eye in the roof, four towers around
      // it and a halo floating above
      for (let dx = -15; dx <= 15; dx++) for (let dy = 0; dy <= 15; dy++) for (let dz = -15; dz <= 15; dz++) {
        const d = Math.hypot(dx, dy, dz);
        if (d > 15 || d < 13.6) continue;
        if (dy <= 5 && (Math.abs(dx) <= 2 || Math.abs(dz) <= 2)) continue; // gates
        if (Math.hypot(dx, dz) < 3.6) continue;                              // the eye
        P(cx + dx, y0 + 1 + dy, cz + dz, FIRM);
      }
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const tx = cx + sx * 15, tz = cz + sz * 15;
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) P(tx + dx, y0 + 1, tz + dz, FIRM, y0 + 30);
        for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) {
          if (Math.hypot(dx, dy, dz) <= 3.3) P(tx + dx, y0 + 33 + dy, tz + dz, dx === 0 && dz === 0 && dy === 0 ? SEA_LANTERN : FIRM);
        }
      }
      for (let t = 0; t < Math.PI * 2; t += 0.05) P(Math.round(cx + Math.cos(t) * 9), y0 + 26, Math.round(cz + Math.sin(t) * 9), FIRM, y0 + 27);
      for (const [dx, dz] of [[6, 6], [6, -6], [-6, 6], [-6, -6]]) P(cx + dx, y0, cz + dz, SEA_LANTERN);
      P(cx, y0 + 1, cz, FIRM);
      src = [cx, y0 + 2, cz];
    }
    P(src[0], src[1], src[2], SOURCES[realm]);
    P(src[0], src[1] + 1, src[2], BEAMS[realm], BEAM_TOP); // seen from afar: here is what this realm keeps
    world.sources[realm] = { x: src[0], y: src[1], z: src[2] };
  }
}

/** Last column of an island on the way from its middle towards a point: [x, top, z]. */
function rim(isl, tx, tz) {
  const d = Math.hypot(tx - isl.x, tz - isl.z) || 1, ux = (tx - isl.x) / d, uz = (tz - isl.z) / d;
  let last = [isl.x, islandColumn(isl, isl.x, isl.z)?.top ?? isl.y, isl.z];
  for (let s = 1; s < isl.r * 1.4; s += 0.5) {
    const x = Math.round(isl.x + ux * s), z = Math.round(isl.z + uz * s);
    const col = islandColumn(isl, x, z);
    if (!col) break;
    last = [x, col.top, z];
  }
  return last;
}

function links(world) {
  const nodes = world.islands.filter((i) => i.r >= 6);
  const gap = (a, c) => Math.hypot(a.x - c.x, a.z - c.z) - a.r - c.r;
  const edges = new Map();
  const add = (i, j) => { if (i !== j) edges.set(i < j ? i * 4096 + j : j * 4096 + i, [nodes[Math.min(i, j)], nodes[Math.max(i, j)]]); };
  // a spanning tree, so every island can be reached, ...
  const best = nodes.map(() => Infinity), from = nodes.map(() => -1), done = nodes.map(() => false);
  best[0] = 0;
  for (let n = 0; n < nodes.length; n++) {
    let i = -1;
    for (let k = 0; k < nodes.length; k++) if (!done[k] && (i < 0 || best[k] < best[i])) i = k;
    done[i] = true;
    if (from[i] >= 0) add(i, from[i]);
    for (let k = 0; k < nodes.length; k++) {
      if (done[k]) continue;
      const g = gap(nodes[i], nodes[k]);
      if (g < best[k]) { best[k] = g; from[k] = i; }
    }
  }
  // ... and a second way to the nearest neighbour, so there are round trips
  for (let i = 0; i < nodes.length; i++) {
    let near = -1, g = 40;
    for (let k = 0; k < nodes.length; k++) if (k !== i && gap(nodes[i], nodes[k]) < g) { g = gap(nodes[i], nodes[k]); near = k; }
    if (near >= 0) add(i, near);
  }
  // ... and from the start island one way into every realm, whatever the distance
  const forced = new Set();
  for (let realm = 1; realm <= 6; realm++) {
    let near = -1, g = Infinity;
    for (let k = 1; k < nodes.length; k++) {
      let turn = Math.abs(Math.atan2(nodes[k].z, nodes[k].x) - realmAngle(realm));
      if (turn > Math.PI) turn = Math.PI * 2 - turn;
      if (turn < 0.42 && gap(nodes[0], nodes[k]) < g) { g = gap(nodes[0], nodes[k]); near = k; }
    }
    if (near > 0) { add(0, near); forced.add(nodes[near]); }
  }
  let bridges = 0, stones = 0, fromStart = 0;
  for (const [a, c] of edges.values()) {
    const A = rim(a, c.x, c.z), C = rim(c, a.x, a.z);
    const len = Math.hypot(C[0] - A[0], C[2] - A[2]), dy = C[1] - A[1];
    if (len < 3) continue;
    if (len <= 56 && Math.abs(dy) <= len * 0.55) { bridge(world, a.realm, A, C, len); bridges++; }
    else if ((len <= 230 && Math.abs(dy) <= Math.floor(len / 3) - 1) || (a.start && forced.has(c))) { steppingStones(world, a.realm, A, C, len); stones++; }
    else continue;
    if (a.start || c.start) fromStart++;
  }
  world.links = { bridges, stones, fromStart };
}

function bridge(world, realm, A, C, len) {
  const ux = (C[0] - A[0]) / len, uz = (C[2] - A[2]) / len, px = -uz, pz = ux;
  const sag = realm === WOLKEN ? -Math.min(5, len / 8) : Math.min(4, len / 10); // cloud bridges arch upwards
  const [deck, rail] = realm === KIRSCH ? [CHERRY_PLANKS, CHERRY_FENCE] : realm === HERBST ? [SPRUCE_PLANKS, DARK_FENCE]
    : realm === KRISTALL ? [DARK, CRYSTAL] : realm === RUINEN ? [BRICKS, BRICKS] : realm === WOLKEN ? [FIRM, -1] : realm === STURM ? [SPRUCE_PLANKS, -1] : [SPRUCE_PLANKS, SPRUCE_FENCE];
  const seen = new Set();
  for (let s = -2; s <= len + 2; s += 0.5) {
    const t = clamp01(s / len);
    const y = Math.round(A[1] + (C[1] - A[1]) * t - sag * Math.sin(Math.PI * t));
    const plank = Math.floor(s);
    if (realm === STURM && s > 3 && s < len - 3 && hash(plank, Math.round(len), A[0] + C[2]) < 0.22) continue; // planks are missing
    for (let o = -1; o <= 1; o++) {
      const x = Math.round(A[0] + ux * s + px * o), z = Math.round(A[2] + uz * s + pz * o);
      const k = `${x},${z}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const block = realm === RUINEN ? [BRICKS, MOSSY_BRICKS, CRACKED_BRICKS, BRICKS][Math.floor(hash(x, z, 7) * 4)] : deck;
      extra(world, x, y, z, block);
      if (o === 0 || rail < 0 || s < 0 || s > len) continue;
      // posts only every few steps where the rail is a block, so the bridge stays light
      if (rail === SPRUCE_FENCE || rail === CHERRY_FENCE || rail === DARK_FENCE || plank % 4 === 0) extra(world, x, y + 1, z, rail);
    }
  }
}

function steppingStones(world, realm, A, C, len) {
  // a pad every four blocks; where it goes up steeply every three, so each jump climbs one block at most
  const n = Math.max(Math.ceil(len / 4), Math.abs(C[1] - A[1]) + 1);
  const rock = realm === KRISTALL ? DARK : realm === STURM ? STORM : realm === WOLKEN ? FIRM : STONE;
  for (let i = 1; i < n; i++) {
    const t = i / n, x = Math.round(A[0] + (C[0] - A[0]) * t), z = Math.round(A[2] + (C[2] - A[2]) * t);
    const y = Math.round(A[1] + (C[1] - A[1]) * t);
    for (let dx = 0; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++) {
      extra(world, x + dx, y, z + dz, realm === 0 || realm >= KIRSCH ? (hash(x + dx, z + dz, 3) < 0.4 ? MOSSY : STONE) : rock);
    }
    if (realm === KRISTALL) extra(world, x, y - 2, z, CRYSTAL, y - 1);
    else if (realm !== WOLKEN) extra(world, x, y - 1, z, rock);
  }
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
  return out.sort((a, c) => mid(a) - mid(c));
}

/** Boxes [x0, y0, z0, x1, y1, z1, blockIndex] of one region; later boxes may replace earlier ones. */
export function genRegion(world, rx, rz) {
  const job = genRegionJob(world, rx, rz);
  for (;;) { const step = job.next(); if (step.done) return step.value; }
}

/** The same in small steps (one per row of columns), so the game can spread the work over several ticks. */
export function* genRegionJob(world, rx, rz) {
  const x0 = rx * REGION, z0 = rz * REGION, x1 = x0 + REGION - 1, z1 = z0 + REGION - 1;
  const near = new Set();
  for (const [x, z] of [[x0 - 6, z0 - 6], [x1 + 6, z0 - 6], [x0 - 6, z1 + 6], [x1 + 6, z1 + 6], [x0 + 32, z0 + 32]]) for (const i of around(world, x, z)) near.add(i);
  const ops = [];
  for (let x = x0; x <= x1; x++) {
    let open = new Map(); // "y0,y1,block" -> box that still grows along z
    for (let z = z0; z <= z1; z++) {
      const runs = [];
      const cloud = cloudRun(world, x, z);
      if (cloud) runs.push(cloud);
      for (const isl of near) {
        const r = islandRuns(isl, x, z);
        if (r) for (const run of r) runs.push(run);
      }
      const next = new Map();
      for (const [y0, y1, block] of runs) {
        const key = (y0 + 512) * 1048576 + (y1 + 512) * 1024 + block;
        const box = open.get(key);
        if (box && box[5] === z - 1 && !next.has(key)) { box[5] = z; next.set(key, box); } else {
          const fresh = [x, y0, z, x, y1, z, block];
          ops.push(fresh);
          next.set(key, fresh);
        }
      }
      open = next;
    }
    yield;
  }
  const single = (list) => {
    for (const [x, y, z, block, y1] of list) { // y1: top of a column, else a single block
      if (x >= x0 && x <= x1 && z >= z0 && z <= z1) ops.push([x, y, z, x, y1 ?? y, z, block]);
    }
  };
  for (const isl of near) { single(islandFeatures(world, isl)); yield; }
  single(world.extras.get(cellKey(rx, rz)) ?? []);
  return ops;
}

/** Where a player stands after arriving: on the start island, a few steps south of the altar. */
export function spawnPoint(world) {
  const col = islandColumn(world.islands[0], START.x, START.z + 4);
  return { x: START.x + 0.5, y: col.top + 1, z: START.z + 4.5 };
}
