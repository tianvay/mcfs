// MCFS Uhrwerkstadt (working title) - generator of the clockwork city, FIRST DRAFT to look at before anything is built.
//
// Pure module: no @minecraft/server imports, so it runs in Node (tools/uhrwerk_preview.mjs, gen.test.mjs) and later
// in the game. It lives under tools/ until the pack and its names are settled - then it moves into the pack as
// scripts/gen.js, like the generator of the sky world, whose conventions it follows:
// boxes [x0, y0, z0, x1, y1, z1, blockIndex], later boxes replace earlier ones, regions of 64 x 64 columns.
//
// The city is a clock face: the Great Clock Tower in the middle, six quarters around it like the hours (each takes
// two hours, clockwise from twelve), streets like hands from the tower to the stations of the ring railway. All of
// it stands on stilts above a sea of steam.
//
// What is worked out: plates, stilts, tower, railway, stations with a tube of the pneumatic post, the weather works
// and the canal quarter. The other four quarters have houses in their colours and a placeholder for the landmark.
// NOT yet: rail states (curves, powered rails), lifts, interiors, the blocks that change when a part is set in.

// ---- blocks ----------------------------------------------------------------------------------------------------------
// "mcfs:" are blocks the pack will draw itself; they do not exist yet.

export const BLOCKS = [];
const b = (id) => BLOCKS.push(id) - 1;
const AIR = b("minecraft:air"), STEAM = b("mcfs:steam"),
  DECK = b("minecraft:polished_deepslate"), DEEP = b("minecraft:deepslate_bricks"), STONE = b("minecraft:stone_bricks"),
  BRICK = b("minecraft:bricks"), MUD = b("minecraft:mud_bricks"), BLACK = b("minecraft:polished_blackstone_bricks"),
  BASALT = b("minecraft:smooth_basalt"), CALCITE = b("minecraft:calcite"),
  CU = b("minecraft:waxed_copper_block"), CU_CUT = b("minecraft:waxed_cut_copper"), CU_EXP = b("minecraft:waxed_exposed_cut_copper"),
  CU_WEA = b("minecraft:waxed_weathered_cut_copper"), CU_OXI = b("minecraft:waxed_oxidized_cut_copper"),
  GRATE = b("minecraft:waxed_copper_grate"), BULB = b("minecraft:waxed_copper_bulb"),
  BRASS = b("mcfs:brass_plate"), RIVET = b("mcfs:rivet_plate"), DIAL = b("mcfs:dial"), HAND = b("mcfs:clock_hand"),
  GEAR = b("mcfs:gear"), SOCKET = b("mcfs:clock_socket"), SOURCE = b("mcfs:clock_part"), TUBE = b("mcfs:post_tube"),
  TINTED = b("minecraft:tinted_glass"), GLASS = b("minecraft:glass"), SKY_GLASS = b("minecraft:light_blue_stained_glass"),
  GLOW = b("minecraft:sea_lantern"), PLANKS = b("minecraft:spruce_planks"), DARK_PLANKS = b("minecraft:dark_oak_planks"),
  WOOL = b("minecraft:white_wool"), WATER = b("minecraft:water"), RAIL = b("minecraft:rail"), IRON = b("minecraft:iron_block"),
  BARS = b("minecraft:iron_bars"), GOLD = b("minecraft:gold_block"), ROD = b("minecraft:lightning_rod"),
  ORANGE = b("minecraft:orange_terracotta"), PURPLE = b("minecraft:purple_terracotta"), LEAVES = b("minecraft:azalea_leaves");

export const REGION = 64;         // columns per region side
export const WORLD_RADIUS = 448;  // 7 regions; the steam ends a little before, haze hides the edge
export const SEA_Y = 40, SEA_R = 430;
export const PLATE_Y = 100;       // top block of the city plates; feet stand on PLATE_Y + 1
export const CENTRE_R = 56;       // the square around the tower
export const QUARTER_DIST = 260, QUARTER_R = 96;
export const STATION_DIST = 160;  // the ring railway and its six stations

/**
 * The quarters, clockwise from twelve. wall: two materials of the houses, roof, floor: the plate between the houses.
 * detail: worked out in this draft, or houses and a placeholder only.
 */
export const QUARTERS = [
  { id: "wetterwerk", name: "Wetterwerk", part: "Sturmfeder", wall: [STONE, DEEP], roof: CU_WEA, floor: DECK, detail: true },
  { id: "giesserei", name: "Gießerei", part: "Großes Zahnrad", wall: [BLACK, BASALT], roof: CU, floor: BLACK, detail: false },
  { id: "kanal", name: "Kanalviertel", part: "Ankerhemmung", wall: [BRICK, MUD], roof: CU_OXI, floor: STONE, detail: true },
  { id: "glashaus", name: "Glashaus-Garten", part: "Uhrglas", wall: [CALCITE, GLASS], roof: SKY_GLASS, floor: STONE, detail: false },
  { id: "hafen", name: "Luftschiffhafen", part: "Zeiger", wall: [PLANKS, DARK_PLANKS], roof: CU_EXP, floor: DECK, detail: false },
  { id: "erfinder", name: "Erfinderviertel", part: "Pendel", wall: [PURPLE, BRICK], roof: BRASS, floor: STONE, detail: false },
];

// ---- helpers ---------------------------------------------------------------------------------------------------------

function hash(x, z, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function noise(x, z, seed) {
  const x0 = Math.floor(x), z0 = Math.floor(z), s = (t) => t * t * (3 - 2 * t);
  const fx = s(x - x0), fz = s(z - z0);
  const a = hash(x0, z0, seed), c = hash(x0 + 1, z0, seed), d = hash(x0, z0 + 1, seed), e = hash(x0 + 1, z0 + 1, seed);
  return a + (c - a) * fx + (d - a) * fz + (a - c - d + e) * fx * fz;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A point on the clock face: degrees clockwise from twelve (north, -z), distance from the middle. */
export function onDial(deg, r) {
  const a = deg * Math.PI / 180;
  return { x: Math.round(r * Math.sin(a)) + 0, z: Math.round(-r * Math.cos(a)) + 0 }; // + 0: no -0
}
export const quarterAngle = (i) => 30 + i * 60;
export const quarterCentre = (i) => onDial(quarterAngle(i), QUARTER_DIST);
export const stationOf = (i) => onDial(quarterAngle(i), STATION_DIST);

/** Columns from a to b in the eight directions rails can run: straight, diagonal, straight. */
export function railPath(a, c) {
  const dx = c.x - a.x, dz = c.z - a.z, sx = Math.sign(dx), sz = Math.sign(dz);
  const diag = Math.min(Math.abs(dx), Math.abs(dz)), straight = Math.abs(Math.abs(dx) - Math.abs(dz));
  const alongX = Math.abs(dx) > Math.abs(dz), first = Math.floor(straight / 2);
  const cells = [{ x: a.x, z: a.z }];
  let x = a.x, z = a.z;
  const go = (n, mx, mz) => { for (let i = 0; i < n; i++) { x += mx; z += mz; cells.push({ x, z }); } };
  go(first, alongX ? sx : 0, alongX ? 0 : sz);
  go(diag, sx, sz);
  go(straight - first, alongX ? sx : 0, alongX ? 0 : sz);
  return cells;
}

const KEY = (x, z) => (x + 2048) * 4096 + (z + 2048);

// ---- the city --------------------------------------------------------------------------------------------------------

/** The whole city: all boxes, where things are (meta), and the boxes sorted into regions. Same seed, same city. */
export function makeCity(seed = 1) {
  const ops = [];
  const meta = { stations: [], tubes: [], sockets: [], sources: [], landmarks: [], lifts: [], homeGate: null, spawn: null, houses: 0 };
  const box = (x0, y0, z0, x1, y1, z1, bl) => ops.push([Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), bl]);
  const one = (x, y, z, bl) => ops.push([x, y, z, x, y, z, bl]);
  /** Every column of the rectangle gets the block pick(x, z) gives (or none for -1), joined to boxes along z. */
  const shape = (x0, z0, x1, z1, y0, y1, pick) => {
    for (let x = x0; x <= x1; x++) {
      let from = 0, cur = -1;
      for (let z = z0; z <= z1 + 1; z++) {
        const bl = z <= z1 ? pick(x, z) : -1;
        if (bl === cur) continue;
        if (cur >= 0) ops.push([x, y0, from, x, y1, z - 1, cur]);
        cur = bl; from = z;
      }
    }
  };
  const disc = (cx, cz, r, y0, y1, bl, R = Math.ceil(r)) => shape(cx - R, cz - R, cx + R, cz + R, y0, y1, (x, z) => (Math.hypot(x - cx, z - cz) <= r ? bl : -1));
  const band = (cx, cz, r0, r1, y0, y1, bl, R = Math.ceil(r1)) => shape(cx - R, cz - R, cx + R, cz + R, y0, y1, (x, z) => { const d = Math.hypot(x - cx, z - cz); return d >= r0 && d <= r1 ? bl : -1; });
  const pillar = (x, z, y0, y1, bl, bandBl) => {
    box(x - 1, y0, z - 1, x + 1, y1, z + 1, bl);
    if (bandBl !== undefined) for (let y = y0 + 8; y < y1 - 2; y += 14) box(x - 1, y, z - 1, x + 1, y + 1, z + 1, bandBl);
  };

  // -- steam sea: one layer, with soft heaps
  shape(-SEA_R, -SEA_R, SEA_R, SEA_R, SEA_Y, SEA_Y, (x, z) => (Math.hypot(x, z) <= SEA_R ? STEAM : -1));
  shape(-SEA_R, -SEA_R, SEA_R, SEA_R, SEA_Y + 1, SEA_Y + 1, (x, z) => (Math.hypot(x, z) <= SEA_R - 4 && noise(x * 0.045, z * 0.045, seed + 3) > 0.63 ? STEAM : -1));
  shape(-SEA_R, -SEA_R, SEA_R, SEA_R, SEA_Y + 2, SEA_Y + 2, (x, z) => (Math.hypot(x, z) <= SEA_R - 8 && noise(x * 0.045, z * 0.045, seed + 3) > 0.74 ? STEAM : -1));

  // -- railway: six hand streets from the square to the stations, the ring from station to station
  const roads = new Map(); // column -> true, everything a road deck covers (the walls of the plates leave it open)
  const track = (cells, half, lamps) => {
    const cols = new Map();
    for (const c of cells) for (let dx = -half; dx <= half; dx++) for (let dz = -half; dz <= half; dz++) cols.set(KEY(c.x + dx, c.z + dz), [c.x + dx, c.z + dz]);
    for (const [k, [x, z]] of cols) { roads.set(k, true); box(x, PLATE_Y - 1, z, x, PLATE_Y, z, cols.has(KEY(x + 1, z)) && cols.has(KEY(x - 1, z)) && cols.has(KEY(x, z + 1)) && cols.has(KEY(x, z - 1)) ? DECK : CU_CUT); }
    cells.forEach((c, n) => {
      one(c.x, PLATE_Y + 1, c.z, RAIL);
      if (n % 16 === 8) pillar(c.x, c.z, SEA_Y - 2, PLATE_Y - 2, DEEP, CU_WEA);
      if (lamps && n % 12 === 6) { box(c.x + half, PLATE_Y + 1, c.z + half, c.x + half, PLATE_Y + 3, c.z + half, BARS); one(c.x + half, PLATE_Y + 4, c.z + half, BULB); }
    });
  };
  for (let i = 0; i < 6; i++) {
    const st = stationOf(i), from = onDial(quarterAngle(i), CENTRE_R - 6);
    track(railPath(from, st), 3, true);
    track(railPath(st, stationOf((i + 1) % 6)), 2, false);
  }

  // -- the square with the Great Clock Tower
  disc(0, 0, CENTRE_R, PLATE_Y - 3, PLATE_Y - 1, DEEP);
  shape(-CENTRE_R, -CENTRE_R, CENTRE_R, CENTRE_R, PLATE_Y, PLATE_Y, (x, z) => {
    const d = Math.hypot(x, z);
    if (d > CENTRE_R) return -1;
    if (Math.abs(d - 24) < 1 || Math.abs(d - 48) < 1) return BRASS;
    if (d > 40 && d < 54) { // twelve hour marks, as on a dial
      const a = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 30;
      if (Math.min(a, 30 - a) * Math.PI / 180 * d < 1) return BRASS;
    }
    return DECK;
  });
  shape(-CENTRE_R, -CENTRE_R, CENTRE_R, CENTRE_R, PLATE_Y + 1, PLATE_Y + 1, (x, z) => { const d = Math.hypot(x, z); return d > CENTRE_R - 1.5 && d <= CENTRE_R && !roads.has(KEY(x, z)) ? CU_CUT : -1; });
  for (let i = 0; i < 12; i++) { const p = onDial(i * 30 + 15, 38); pillar(p.x, p.z, SEA_Y - 2, PLATE_Y - 4, DEEP, CU_WEA); }
  tower(box, one, shape, meta);
  // fountain south of the tower, the gate home east of it
  band(0, 30, 4, 5, PLATE_Y + 1, PLATE_Y + 1, STONE); disc(0, 30, 3, PLATE_Y + 1, PLATE_Y + 1, WATER); box(0, PLATE_Y + 1, 30, 0, PLATE_Y + 4, 30, CU); one(0, PLATE_Y + 5, 30, WATER);
  meta.homeGate = { x: 30, y: PLATE_Y + 1, z: 0 };
  meta.spawn = { x: 0.5, y: PLATE_Y + 1, z: 20.5 };

  // -- stations: a roof on four posts, the tube of the pneumatic post beside the track
  for (let i = 0; i < 6; i++) {
    const s = stationOf(i);
    disc(s.x, s.z, 9, PLATE_Y - 1, PLATE_Y, DECK);
    for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) box(s.x + dx, PLATE_Y + 1, s.z + dz, s.x + dx, PLATE_Y + 5, s.z + dz, CU_CUT);
    disc(s.x, s.z, 9, PLATE_Y + 6, PLATE_Y + 6, CU_OXI); disc(s.x, s.z, 5, PLATE_Y + 7, PLATE_Y + 7, CU_OXI);
    one(s.x, PLATE_Y + 1, s.z, RAIL);
    pillar(s.x, s.z, SEA_Y - 2, PLATE_Y - 2, DEEP, CU_WEA);
    const t = { x: s.x + 5, y: PLATE_Y + 1, z: s.z };
    box(t.x - 1, t.y, t.z - 1, t.x + 1, t.y + 3, t.z + 1, CU); box(t.x, t.y, t.z, t.x, t.y + 2, t.z, TUBE); box(t.x - 1, t.y, t.z, t.x - 1, t.y + 1, t.z, AIR);
    meta.stations.push({ quarter: i, x: s.x, y: PLATE_Y + 1, z: s.z });
    meta.tubes.push({ quarter: i, ...t });
  }

  // -- the quarters
  for (let i = 0; i < 6; i++) quarter(i, seed, { box, one, shape, disc, band, pillar, roads, meta });

  // -- sorted into regions; a box that reaches across a border is cut
  const byRegion = new Map();
  for (const op of ops) {
    for (let rx = Math.floor(op[0] / REGION); rx <= Math.floor(op[3] / REGION); rx++) {
      for (let rz = Math.floor(op[2] / REGION); rz <= Math.floor(op[5] / REGION); rz++) {
        const k = KEY(rx, rz);
        if (!byRegion.has(k)) byRegion.set(k, []);
        byRegion.get(k).push([Math.max(op[0], rx * REGION), op[1], Math.max(op[2], rz * REGION), Math.min(op[3], rx * REGION + REGION - 1), op[4], Math.min(op[5], rz * REGION + REGION - 1), op[6]]);
      }
    }
  }
  return { seed, ops, meta, byRegion };
}

/** The Great Clock Tower: a brick shaft, the clock stage with a dial 21 blocks wide on each side, a copper roof. */
function tower(box, one, shape, meta) {
  const Y = PLATE_Y + 1, SHAFT = 50, STAGE = Y + SHAFT, TOP = STAGE + 22;
  for (const [x0, z0, x1, z1] of [[-7, -7, 7, -7], [-7, 7, 7, 7], [-7, -7, -7, 7], [7, -7, 7, 7]]) box(x0, Y, z0, x1, STAGE - 1, z1, BRICK);
  for (const [x, z] of [[-7, -7], [6, -7], [-7, 6], [6, 6]]) box(x, Y, z, x + 1, STAGE - 1, z + 1, BRASS);
  for (let y = Y + 9; y < STAGE - 2; y += 10) for (const [x0, z0, x1, z1] of [[-8, -8, 8, -8], [-8, 8, 8, 8], [-8, -8, -8, 8], [8, -8, 8, 8]]) box(x0, y, z0, x1, y, z1, CU_CUT);
  for (const [x0, z0, x1, z1] of [[-1, -7, 1, -7], [-1, 7, 1, 7], [-7, -1, -7, 1], [7, -1, 7, 1]]) { // gates and slits
    box(x0, Y, z0, x1, Y + 4, z1, AIR);
    for (const y of [Y + 14, Y + 27, Y + 40]) box((x0 + x1) / 2, y, (z0 + z1) / 2, (x0 + x1) / 2, y + 3, (z0 + z1) / 2, TINTED);
  }
  // the clock stage juts out; its floor carries the six sockets of the clockwork
  box(-10, STAGE, -10, 10, STAGE, 10, BRASS);
  for (const [x0, z0, x1, z1] of [[-10, -10, 10, -10], [-10, 10, 10, 10], [-10, -10, -10, 10], [10, -10, 10, 10]]) box(x0, STAGE + 1, z0, x1, TOP, z1, RIVET);
  const cy = STAGE + 11; // middle of the dials
  const hand = (u, v, deg, len) => { const a = deg * Math.PI / 180; for (let t = 0; t <= len; t++) if (Math.round(Math.sin(a) * t) === u && Math.round(Math.cos(a) * t) === v) return true; return false; };
  const face = (u, v) => { // u to the right, v up, seen from outside
    const d = Math.hypot(u, v);
    if (d > 10) return -1;
    if (d > 8.6) return BRASS;
    if (d < 1.2 || hand(u, v, 305, 5) || hand(u, v, 60, 8)) return HAND;      // stopped at ten past ten
    if (d > 7 && d < 8.4) { const a = (Math.atan2(u, v) * 180 / Math.PI + 360) % 30; if (Math.min(a, 30 - a) * Math.PI / 180 * d < 0.7) return CU; }
    return DIAL;
  };
  for (const [fx, fz] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) {
    for (let v = -10; v <= 10; v++) {
      let from = 0, cur = -1;
      for (let u = -10; u <= 11; u++) {
        const bl = u <= 10 ? face(u, v) : -1;
        if (bl === cur) continue;
        if (cur >= 0) { // the run from..u-1 at height cy+v on this side
          const a = from, c = u - 1;
          if (fz) box(fz < 0 ? a : -a, cy + v, fz * 10, fz < 0 ? c : -c, cy + v, fz * 10, cur);
          else box(fx * 10, cy + v, fx > 0 ? a : -a, fx * 10, cy + v, fx > 0 ? c : -c, cur);
        }
        cur = bl; from = u;
      }
    }
  }
  for (let i = 0; i < 6; i++) { const p = onDial(i * 60 + 30, 6); one(p.x, STAGE + 1, p.z, SOCKET); meta.sockets.push({ quarter: i, x: p.x, y: STAGE + 1, z: p.z }); }
  for (let k = 0; k <= 10; k++) box(-10 + k, TOP + 1 + k * 2, -10 + k, 10 - k, TOP + 2 + k * 2, 10 - k, CU_OXI);
  box(0, TOP + 23, 0, 0, TOP + 32, 0, BRASS); box(0, TOP + 33, 0, 0, TOP + 35, 0, ROD);
  meta.lifts.push({ what: "tower", x: 0, z: 4, from: Y, to: STAGE + 1 });
  meta.landmarks.push({ id: "uhrturm", x: 0, y: Y, z: 0, top: TOP + 35 });
}

/** One quarter: its plate on stilts, houses on a grid of lots, and its landmark in the middle. */
function quarter(i, seed, t) {
  const { box, one, shape, disc, band, pillar, roads, meta } = t;
  const q = QUARTERS[i], c = quarterCentre(i), rnd = rng(seed * 7919 + i * 104729);
  const kanal = q.id === "kanal", wetter = q.id === "wetterwerk";
  const R = QUARTER_R, Y = PLATE_Y + 1;
  const local = (x, z) => [x - c.x, z - c.z];
  // the canal quarter: canals instead of the two main streets, a basin in the middle, bridges, stairs down
  const canal = (dx, dz) => kanal && Math.hypot(dx, dz) < R - 1 && (Math.abs(dx) <= 3 || Math.abs(dz) <= 3 || Math.hypot(dx, dz) < 16);
  const bridge = (dx, dz) => { const a = Math.max(Math.abs(dx), Math.abs(dz)); return (a >= 44 && a <= 50) || (a >= 76 && a <= 80); };
  const stair = (dx, dz) => kanal && Math.abs(dx) >= 5 && Math.abs(dx) <= 7 && Math.abs(dz) >= 20 && Math.abs(dz) <= 33;
  const open = (dx, dz) => (canal(dx, dz) && !bridge(dx, dz)) || stair(dx, dz);

  shape(c.x - R, c.z - R, c.x + R, c.z + R, PLATE_Y - 3, PLATE_Y - 1, (x, z) => { const [dx, dz] = local(x, z); return Math.hypot(dx, dz) <= R && !open(dx, dz) ? DEEP : -1; });
  shape(c.x - R, c.z - R, c.x + R, c.z + R, PLATE_Y, PLATE_Y, (x, z) => {
    const [dx, dz] = local(x, z), d = Math.hypot(dx, dz);
    if (d > R || open(dx, dz)) return -1;
    if (Math.abs(dx) <= 4 || Math.abs(dz) <= 4) return q.floor === DECK ? STONE : DECK;   // the two main streets
    return (dx + 8 + 1600) % 16 === 0 || (dz + 8 + 1600) % 16 === 0 ? CU_CUT : q.floor;     // seams of the lots
  });
  shape(c.x - R, c.z - R, c.x + R, c.z + R, Y, Y, (x, z) => { const [dx, dz] = local(x, z), d = Math.hypot(dx, dz); return d > R - 1.5 && d <= R && !roads.has(KEY(x, z)) && !open(dx, dz) ? CU_CUT : -1; });
  for (let gx = -64; gx <= 64; gx += 32) for (let gz = -64; gz <= 64; gz += 32) {
    if (Math.hypot(gx, gz) < R - 8 && !(kanal && (gx === 0 || gz === 0))) pillar(c.x + gx + 8, c.z + gz + 8, SEA_Y - 2, (kanal ? 82 : PLATE_Y - 3) - 1, DEEP, CU_WEA);
  }

  // houses: lots 16 apart, so lanes stay between them; nothing where the landmark, the stairs or the canals are
  const clear = wetter ? 44 : kanal ? 20 : 22;
  for (let lx = -74; lx <= 74; lx += 16) for (let lz = -74; lz <= 74; lz += 16) {
    if (Math.hypot(lx, lz) > R - 14 || Math.hypot(lx, lz) < clear) continue;
    if (wetter && Math.abs(lx) < 12 && lz > 0 && lz < 70) continue;          // the stair to the terrace
    if (kanal && Math.abs(lx) === 10 && Math.abs(lz) === 26) continue;       // the stairs to the lower town
    if (roads.has(KEY(c.x + lx, c.z + lz))) continue;
    const big = rnd() < 0.15;
    const w = big ? 3 : 3 + Math.floor(rnd() * 3), d = big ? 3 : 3 + Math.floor(rnd() * 3); // half sizes: 7 to 11 wide
    const h = big ? 16 + Math.floor(rnd() * 11) : 5 + Math.floor(rnd() * 8);
    house(c.x + lx, c.z + lz, w, d, h, q, rnd, Math.abs(lx) < Math.abs(lz) ? [Math.sign(-lx) || 1, 0] : [0, Math.sign(-lz) || 1], { box, one });
    meta.houses++;
  }

  const mark = { quarter: i, id: q.id, x: c.x, y: Y, z: c.z };
  if (wetter) weatherWorks(c, t, mark);
  else if (kanal) canalQuarter(c, t, mark);
  else { // placeholder until the quarter is worked out: a paved round with a post
    band(c.x, c.z, 13, 14, PLATE_Y, PLATE_Y, BRASS);
    box(c.x, Y, c.z, c.x, Y + 7, c.z, CU_CUT); one(c.x, Y + 8, c.z, GEAR);
    one(c.x, Y, c.z + 2, SOURCE); meta.sources.push({ quarter: i, x: c.x, y: Y, z: c.z + 2 });
    mark.placeholder = true;
  }
  meta.landmarks.push(mark);
}

/** A house: hollow walls, tinted windows floor by floor, a door with a (still dark) lamp, a stepped roof, a chimney. */
function house(cx, cz, w, d, h, q, rnd, door, { box, one }) {
  const Y = PLATE_Y + 1, top = Y + h - 1, [A, B] = q.wall;
  const main = rnd() < 0.7 ? A : B, other = main === A ? B : A;
  box(cx - w, Y, cz - d, cx + w, top, cz - d, main); box(cx - w, Y, cz + d, cx + w, top, cz + d, main);
  box(cx - w, Y, cz - d, cx - w, top, cz + d, main); box(cx + w, Y, cz - d, cx + w, top, cz + d, main);
  for (const [x, z] of [[cx - w, cz - d], [cx + w, cz - d], [cx - w, cz + d], [cx + w, cz + d]]) box(x, Y, z, x, top, z, other === GLASS ? CU_CUT : other);
  for (let y = Y + 1; y + 1 <= top - 1; y += 4) { // a row of windows per floor
    for (let x = cx - w + 2; x <= cx + w - 2; x += 2) { box(x, y, cz - d, x, y + 1, cz - d, TINTED); box(x, y, cz + d, x, y + 1, cz + d, TINTED); }
    for (let z = cz - d + 2; z <= cz + d - 2; z += 2) { box(cx - w, y, z, cx - w, y + 1, z, TINTED); box(cx + w, y, z, cx + w, y + 1, z, TINTED); }
  }
  const dx = cx + door[0] * w, dz = cz + door[1] * d;
  box(dx, Y, dz, dx, Y + 1, dz, AIR); one(dx, Y + 2, dz, BULB);
  const steps = h > 14 ? Math.min(w, d) + 1 : 2 + Math.floor(rnd() * 2);
  for (let k = 0; k < steps && k <= Math.min(w, d); k++) box(cx - w - 1 + k, top + 1 + k, cz - d - 1 + k, cx + w + 1 - k, top + 1 + k, cz + d + 1 - k, q.roof);
  if (h <= 14) box(cx + w - 1, top + 1, cz + d - 1, cx + w - 1, top + steps + 2, cz + d - 1, BRICK);
}

/** Weather works: a drum the height of six floors, the storm mast with its glass ball on top, wind wheels, coils. */
function weatherWorks(c, { box, one, shape, disc, band, meta }, mark) {
  const Y = PLATE_Y + 1, T = PLATE_Y + 24; // T: top block of the terrace
  band(c.x, c.z, 33, 34, Y, T - 3, STONE);
  for (let y = Y + 5; y < T - 3; y += 6) band(c.x, c.z, 34, 35, y, y, CU_WEA);
  disc(c.x, c.z, 35, T - 2, T, DECK);
  band(c.x, c.z, 34, 35, T + 1, T + 1, GRATE);
  box(c.x - 2, Y, c.z + 33, c.x + 2, Y + 4, c.z + 35, AIR);                   // gate into the hall under the terrace
  for (let k = 0; k < 24; k++) box(c.x - 3, Y, c.z + 59 - k, c.x + 3, Y + k, c.z + 59 - k, STONE); // the great stair
  box(c.x - 3, T + 1, c.z + 34, c.x + 3, T + 1, c.z + 36, AIR);
  // the storm mast: narrower in five steps, banded
  let y = T + 1;
  for (const r of [7, 6, 5, 4, 3]) { band(c.x, c.z, r - 1, r, y, y + 16, r % 2 ? CU_WEA : IRON); band(c.x, c.z, r, r + 0.6, y + 16, y + 16, CU); y += 17; }
  const by = y + 7; // middle of the glass ball full of lightning
  for (let dy = -7; dy <= 7; dy++) { const r = Math.sqrt(49 - dy * dy); band(c.x, c.z, Math.max(0, r - 1.3), r, by + dy, by + dy, SKY_GLASS); }
  box(c.x, by - 5, c.z, c.x, by + 5, c.z, GLOW); box(c.x - 4, by, c.z, c.x + 4, by, c.z, GLOW); box(c.x, by, c.z - 4, c.x, by, c.z + 4, GLOW);
  box(c.x, by + 8, c.z, c.x, by + 11, c.z, ROD);
  // four wind wheels that stand still, three coils
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = c.x + sx * 21, z = c.z + sz * 21, hub = T + 22, f = z + sz * 2;
    box(x - 1, T + 1, z - 1, x + 1, hub, z + 1, CU_CUT);
    box(x - 7, hub, f, x + 7, hub, f, BRASS); box(x, hub - 7, f, x, hub + 7, f, BRASS);
    for (const [ax, ay] of [[-6, 0], [6, 0], [0, -6], [0, 6]]) box(x + ax - (ay ? 0 : 1), hub + ay - (ax ? 0 : 1), f, x + ax + (ay ? 2 : 1), hub + ay + (ax ? 2 : 1), f, WOOL);
  }
  for (const [dx, dz] of [[0, -25], [-25, 0], [25, 0]]) {
    box(c.x + dx, T + 1, c.z + dz, c.x + dx, T + 10, c.z + dz, CU);
    for (const yy of [T + 4, T + 7]) { box(c.x + dx - 1, yy, c.z + dz - 1, c.x + dx + 1, yy, c.z + dz + 1, CU_EXP); one(c.x + dx, yy, c.z + dz, CU); }
    one(c.x + dx, T + 11, c.z + dz, GLOW);
  }
  one(c.x, Y, c.z, SOURCE); meta.sources.push({ quarter: mark.quarter, x: c.x, y: Y, z: c.z });
  meta.lifts.push({ what: "mast", x: c.x + 5, z: c.z, from: Y, to: T + 1 });
  mark.top = by + 11; mark.terrace = T + 1;
}

/** Canal quarter: the lower town under the plate, canals, the great lock with the sunken bell boat, water wheels. */
function canalQuarter(c, { box, one, shape, meta }, mark) {
  const R = QUARTER_R, LOW = 86; // LOW: top block of the quays; the water lies two below
  const wet = (dx, dz) => Math.abs(dx) <= 3 || Math.abs(dz) <= 3 || Math.hypot(dx, dz) < 16;
  shape(c.x - R, c.z - R, c.x + R, c.z + R, LOW - 4, LOW - 3, (x, z) => (Math.hypot(x - c.x, z - c.z) <= R ? DEEP : -1));
  shape(c.x - R, c.z - R, c.x + R, c.z + R, LOW - 2, LOW - 1, (x, z) => { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); return d > R ? -1 : wet(dx, dz) ? (d > R - 3 ? GRATE : WATER) : STONE; });
  shape(c.x - R, c.z - R, c.x + R, c.z + R, LOW, LOW, (x, z) => { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); return d > R || wet(dx, dz) ? -1 : (Math.abs(dx) <= 5 || Math.abs(dz) <= 5 || d < 18 ? CU_CUT : STONE); });
  // posts that carry the upper plate, a light under each
  for (let gx = -80; gx <= 80; gx += 16) for (let gz = -80; gz <= 80; gz += 16) {
    if (gx === 0 || gz === 0 || Math.hypot(gx, gz) > R - 6) continue;
    box(c.x + gx, LOW + 1, c.z + gz, c.x + gx + 1, PLATE_Y - 4, c.z + gz + 1, CU_CUT); one(c.x + gx, PLATE_Y - 4, c.z + gz - 1, GLOW);
  }
  // four stairs from the quays up to the streets
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 14; k++) box(c.x + sx * 5, LOW + 1, c.z + sz * (20 + k), c.x + sx * 7, LOW + 1 + k, c.z + sz * (20 + k), STONE);
  // the great lock: a gate across each canal where it meets the basin
  for (const [ax, az] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const gx = c.x + ax * 18, gz = c.z + az * 18, px = az ? 1 : 0, pz = ax ? 1 : 0; // p: across the canal
    for (const s of [-4, 4]) box(gx + px * s, LOW - 2, gz + pz * s, gx + px * s, PLATE_Y - 4, gz + pz * s, CU_WEA);
    box(gx - px * 3, LOW - 2, gz - pz * 3, gx + px * 3, LOW + 4, gz + pz * 3, BARS);
    box(gx - px * 4, PLATE_Y - 5, gz - pz * 4, gx + px * 4, PLATE_Y - 4, gz + pz * 4, CU);
    // a water wheel further out, beside the canal
    const wx = c.x + ax * 34 + px * 4, wz = c.z + az * 34 + pz * 4, wy = LOW + 3;
    for (let u = -5; u <= 5; u++) for (let v = -5; v <= 5; v++) {
      const d = Math.round(Math.hypot(u, v));
      if (d === 5 || ((u === 0 || v === 0) && d < 5)) one(wx + ax * u, wy + v, wz + az * u, d === 5 ? PLANKS : DARK_PLANKS);
    }
  }
  // the sunken bell boat in the basin: a hull lying low, the bell still above the water
  box(c.x - 2, LOW - 2, c.z - 6, c.x + 2, LOW - 2, c.z + 6, DARK_PLANKS);
  for (const s of [-3, 3]) box(c.x + s, LOW - 2, c.z - 5, c.x + s, LOW - 1, c.z + 5, DARK_PLANKS);
  box(c.x - 2, LOW - 2, c.z - 7, c.x + 2, LOW - 1, c.z - 7, DARK_PLANKS); box(c.x - 2, LOW - 2, c.z + 7, c.x + 2, LOW - 1, c.z + 7, DARK_PLANKS);
  box(c.x, LOW - 1, c.z - 2, c.x, LOW + 5, c.z - 2, PLANKS);
  box(c.x - 1, LOW, c.z + 2, c.x + 1, LOW + 1, c.z + 3, GOLD);
  one(c.x, LOW, c.z, SOURCE); meta.sources.push({ quarter: mark.quarter, x: c.x, y: LOW, z: c.z });
  mark.low = LOW + 1;
}

// ---- regions ---------------------------------------------------------------------------------------------------------

/** All regions of the world as [rx, rz], the one with the tower first, then by distance. */
export function regions() {
  const n = Math.ceil(WORLD_RADIUS / REGION), out = [];
  for (let rx = -n; rx < n; rx++) for (let rz = -n; rz < n; rz++) {
    const cx = Math.max(rx * REGION, Math.min(0, rx * REGION + REGION - 1)), cz = Math.max(rz * REGION, Math.min(0, rz * REGION + REGION - 1));
    if (Math.hypot(cx, cz) <= WORLD_RADIUS) out.push([rx, rz]);
  }
  const mid = (r) => Math.hypot(r[0] * REGION + REGION / 2, r[1] * REGION + REGION / 2);
  return out.sort((a, c) => mid(a) - mid(c));
}

/** Boxes of one region, in the order they are placed. */
export function genRegion(city, rx, rz) {
  return city.byRegion.get(KEY(rx, rz)) ?? [];
}
