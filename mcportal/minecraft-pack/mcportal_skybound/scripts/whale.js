// MCFS Skybound - the sky whale: its shape out of blocks, the corruption on it, and the way it travels.
//
// Pure module: no @minecraft/server imports, so it runs in the game and in Node (tests, tools/skybound_whale.mjs).
// The whale is made of blocks, because the game shows creatures only from near by (docs/26-himmelswelt.md).
// A block whale cannot move - so the script (whale_game.js) draws it one block further twice a second. This module
// says which blocks make the whale for a direction and a level of corruption, and what changes between two poses.

import { START, islandColumn, islandsNear } from "./gen.js";

// ---- blocks ------------------------------------------------------------------------------------------------------------
// Only the whale is made of these, nothing else in the world: so it can be wiped out again without touching islands.

export const WHALE_BLOCKS = ["mcfs:whale_skin", "mcfs:whale_back", "mcfs:whale_belly", "mcfs:whale_groove", "mcfs:whale_glow",
  "mcfs:whale_moss", "mcfs:whale_rot", "mcfs:whale_vein", "mcfs:whale_crystal"];
const SKIN = 1, BACK = 2, BELLY = 3, GROOVE = 4, GLOW = 5, MOSS = 6, ROT = 7, VEIN = 8, CRYSTAL = 9; // index + 1; 0 is nothing

export const LEVELS = 6;        // corruption: 6 = all of it, 0 = free. One level falls off with every pillar that is lit.
export const REACH = 36;        // no block of the whale is further from its middle than this, sideways
export const LOW = -15, HIGH = 21; // ... and this far below and above

// ---- shape -------------------------------------------------------------------------------------------------------------
// u runs along the whale (nose at NOSE, the tail stock ends at TAIL), v up, w to its right.

const NOSE = 32, TAIL = -22;
//                 s     half width, up, down      (s: 0 at the tail stock, 1 at the nose)
const PROFILE = [[0.00, 1.7, 1.5, 1.5], [0.10, 2.5, 2.3, 2.5], [0.25, 4.8, 4.5, 5.0], [0.45, 8.2, 7.6, 8.6], [0.62, 10.0, 9.0, 10.6],
  [0.80, 9.6, 8.3, 10.9], [0.92, 7.8, 6.4, 8.6], [1.00, 5.2, 4.2, 5.6]];
const TAIL_LIFT = 4.5;          // the tail curves upwards

function profile(s) {
  let i = 1;
  while (i < PROFILE.length - 1 && PROFILE[i][0] < s) i++;
  const a = PROFILE[i - 1], c = PROFILE[i], t = (s - a[0]) / (c[0] - a[0]);
  const cap = s < 0.88 ? 1 : Math.sqrt(Math.max(0, 1 - ((s - 0.88) / 0.125) ** 2)); // a round, blunt nose
  return [(a[1] + (c[1] - a[1]) * t) * cap, (a[2] + (c[2] - a[2]) * t) * cap, (a[3] + (c[3] - a[3]) * t) * cap];
}
const lift = (s) => (s < 0.35 ? TAIL_LIFT * ((0.35 - s) / 0.35) ** 2 : 0);

function hash3(x, y, z, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1440662683) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
function noise3(x, y, z, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
  const fx = smooth(x - x0), fy = smooth(y - y0), fz = smooth(z - z0);
  const at = (dx, dy, dz) => hash3(x0 + dx, y0 + dy, z0 + dz, seed);
  const mix = (a, c, t) => a + (c - a) * t;
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), fx), mix(at(0, 1, 0), at(1, 1, 0), fx), fy),
    mix(mix(at(0, 0, 1), at(1, 0, 1), fx), mix(at(0, 1, 1), at(1, 1, 1), fx), fy), fz);
}

/** Corruption at a place of the whale: 0 clean, ROT or VEIN. It sits on back and tail first and reaches the head last. */
function rot(u, v, w, s, rel, level) {
  if (level <= 0) return 0;
  const field = noise3(u * 0.11, v * 0.11, w * 0.11, 5) + 0.9 * (1 - s) + 0.3 * rel - 0.35;
  if (field <= 1.25 - level * 0.14) return 0;
  return Math.abs(noise3(u * 0.3 + 7, v * 0.3, w * 0.3 + 3, 6) - 0.5) < 0.04 ? VEIN : ROT;
}

// crystals of the corruption on the back, and strands of it hanging from the belly: [u, w, height, from level]
const SPIKES = [[-6, -2, 9, 1], [1, 2, 11, 2], [-13, 1, 7, 2], [7, -1, 8, 3], [-3, 4, 6, 4], [-18, 0, 5, 4], [12, 3, 6, 5], [3, -5, 7, 6], [-10, -4, 5, 6]];
const STRANDS = [[-10, 5, 8, 2], [-4, -6, 10, 3], [2, 7, 7, 4], [-15, -3, 6, 4], [7, -8, 6, 5], [-1, 0, 9, 5], [12, 5, 5, 6], [-7, 1, 7, 6]];

const column = new Uint8Array(HIGH - LOW + 1);

/** Fills `column` (index v - LOW) with the blocks of the whale at (u, w). Returns false where the whale is not. */
function fillColumn(u, w, level) {
  column.fill(0);
  let any = false;
  const put = (v, block, over) => {
    const i = Math.round(v) - LOW;
    if (i < 0 || i >= column.length || (column[i] && !over)) return;
    column[i] = block; any = true;
  };
  const aw = Math.abs(w);
  const s = (u - TAIL) / (NOSE - TAIL);
  let top = null, bottom = null;
  if (s >= 0 && s <= 1) {
    const [W, Hu, Hd] = profile(s), v0 = lift(s);
    if (aw < W) {
      const k = Math.sqrt(1 - (w / W) ** 2);
      top = Math.floor(v0 + Hu * k); bottom = Math.ceil(v0 - Hd * k);
      for (let v = bottom; v <= top; v++) {
        const dv = v - v0, H = dv >= 0 ? Hu : Hd, rel = dv / H;
        const depth = (1 - Math.sqrt((w / W) ** 2 + rel * rel)) * Math.min(W, H);
        let block = SKIN;
        if (depth <= 2.3 || v === top || v === bottom) { // only the hull carries a pattern, the inside is all the same
          block = rot(u, v, w, s, rel, level);
          if (!block) {
            const fu = Math.floor(u);
            if (Math.abs(u - (NOSE - 11)) <= 0.8 && Math.abs(dv - 0.5) <= 0.8) block = GLOW;                         // eye
            else if (s > 0.7 && Math.abs(dv + 2.5 - (s - 0.7) * 6) <= 0.5) block = BACK;                            // mouth
            else if (s > 0.28 && s < 0.68 && Math.abs(dv + 2) <= 0.5 && ((fu % 4) + 4) % 4 < 2) block = GLOW;       // lights along the flank
            else if (s > 0.4 && s < 0.9 && Math.abs(dv + 5.5) <= 0.5 && (((fu + 2) % 4) + 4) % 4 < 2) block = GLOW;
            else if (rel < -0.42 && s > 0.3) block = s > 0.5 && Math.round(aw) % 3 === 1 ? GROOVE : BELLY;           // throat grooves
            else if (rel > 0.5) block = level === 0 && rel > 0.72 && noise3(u * 0.2, 5, w * 0.2, 8) > 0.5 ? MOSS : BACK;
            else block = SKIN;
          }
        }
        put(v, block);
      }
    }
  }
  // the fluke: two flat lobes, swept back, the tips a little raised
  if (aw <= 17) {
    const lead = TAIL + 2 - 0.36 * aw, chord = 8.5 - 0.42 * aw, trail = lead - chord + (aw < 2 ? (2 - aw) * 1.3 : 0);
    if (u <= lead && u >= trail) {
      const v = TAIL_LIFT + aw * 0.12;
      const block = rot(u, v, w, 0, 0.5, level) || (aw > 2 && Math.round(aw) % 4 === 0 && u < trail + 1.2 ? GLOW : BACK);
      put(v, block);
      if (aw < 7) put(v - 1, rot(u, v - 1, w, 0, 0, level) || SKIN);
    }
  }
  // the long flippers of a humpback: out, down and back
  if (aw >= 7 && aw <= 21) {
    const q = (aw - 7) / 14, mid = 12 - 17 * q, half = 4.8 - 3.0 * q, v = -5.5 - 6.5 * q;
    if (Math.abs(u - mid) <= half) {
      const sf = (u - TAIL) / (NOSE - TAIL);
      const block = rot(u, v, w, sf, 0, level) || (u < mid - half + 1.1 && Math.round(aw) % 3 === 0 ? GLOW : SKIN);
      put(v, block);
      put(v - 1, rot(u, v - 1, w, sf, -0.5, level) || BELLY);
    }
  }
  if (top === null) return any;
  // the small fin on the back
  if (aw <= 0.71 && u >= -11 && u <= -4) {
    const t = (u + 11) / 7, h = t < 0.3 ? 3.2 * t / 0.3 : 3.2 * (1 - (t - 0.3) / 0.7);
    for (let v = top + 1; v <= top + Math.round(h); v++) put(v, rot(u, v, w, s, 1, level) || BACK);
  }
  for (const [su, sw, height, from] of SPIKES) {
    if (level < from) continue;
    const h = height * (0.55 + 0.45 * (level / LEVELS));
    for (let v = top; v <= top + Math.ceil(h); v++) {
      const up = v - top, radius = (1.3 + h * 0.13) * (1 - up / h);
      if (radius > 0 && Math.hypot(u - su + up * 0.3, w - sw) <= radius) put(v, CRYSTAL, true); // leaning back
    }
  }
  for (const [su, sw, length, from] of STRANDS) {
    if (level < from || Math.abs(u - su) > 0.71 || Math.abs(w - sw) > 0.71) continue;
    const len = Math.round(length * (level / LEVELS));
    for (let v = bottom - 1; v >= bottom - len; v--) put(v, v === bottom - len ? VEIN : ROT);
  }
  return any;
}

// ---- poses: the whale as cells of the world ----------------------------------------------------------------------------
// A cell is packed into a number so that neighbours in a column follow each other: x, then z, then y.

const pack = (dx, dy, dz) => ((dx + 128) << 16) | ((dz + 128) << 8) | (dy + 128);
export const unpack = (key) => [(key >> 16) - 128, (key & 255) - 128, ((key >> 8) & 255) - 128];
const shift = (dx, dy, dz) => (dx << 16) + (dz << 8) + dy;

/**
 * The whale for a direction (degrees, 0 = east, 90 = south, as Math.atan2(z, x)) and a level of corruption:
 * a Map from packed cell (relative to the whale's middle) to block (1-based index into WHALE_BLOCKS).
 * A generator, so the game can spread the work over ticks; the result is the return value.
 */
export function* shapeJob(yaw, level) {
  const cells = new Map();
  const rad = (yaw * Math.PI) / 180;
  let c = Math.cos(rad), sn = Math.sin(rad);
  if (Math.abs(c) < 1e-9) c = 0;
  if (Math.abs(sn) < 1e-9) sn = 0;
  for (let dx = -REACH; dx <= REACH; dx++) {
    for (let dz = -REACH; dz <= REACH; dz++) {
      const u = dx * c + dz * sn, w = -dx * sn + dz * c;
      if (u < TAIL - 9 || u > NOSE || Math.abs(w) > 21.5) continue;
      if (!fillColumn(u, w, level)) continue;
      for (let i = 0; i < column.length; i++) if (column[i]) cells.set(pack(dx, i + LOW, dz), column[i]);
    }
    yield;
  }
  return cells;
}
export function shape(yaw, level) {
  const job = shapeJob(yaw, level);
  for (;;) { const step = job.next(); if (step.done) return step.value; }
}

/**
 * What has to change in the world to turn pose `a` into pose `b`, where b's middle lies (dx, dy, dz) from a's:
 * columns [x, y0, z, y1, block] relative to the middle of b; block 0 means: the whale is gone from here.
 * `a` may be null (nothing drawn yet).
 */
export function* diffJob(a, b, dx = 0, dy = 0, dz = 0) {
  const change = new Map();
  const d = shift(dx, dy, dz);
  let n = 0;
  if (a) {
    for (const key of a.keys()) {
      const k = key - d; // the same block of the world, seen from b's middle
      if (!b.has(k)) change.set(k, 0);
      if (++n % 4000 === 0) yield;
    }
  }
  for (const [key, block] of b) {
    if (!a || a.get(key + d) !== block) change.set(key, block);
    if (++n % 4000 === 0) yield;
  }
  const keys = [...change.keys()].sort((p, q) => p - q);
  yield;
  const runs = [];
  let run = null, last = -9;
  for (const key of keys) {
    const block = change.get(key);
    if (run && key === last + 1 && (key & 255) !== 0 && run[4] === block) run[3]++;
    else { const [x, y, z] = unpack(key); run = [x, y, z, y, block]; runs.push(run); }
    last = key;
  }
  return runs;
}
export function diff(a, b, dx, dy, dz) {
  const job = diffJob(a, b, dx, dy, dz);
  for (;;) { const step = job.next(); if (step.done) return step.value; }
}

// ---- the way through the realms ----------------------------------------------------------------------------------------
// A star through all six realms: out to each landmark, and between two realms back in towards the start island. So
// the whale passes in sight of every landmark and, six times a round, in sight of the start island - the haze hides
// what is further than a few hundred blocks. Its height follows the islands below it. A path is a list of poses:
// x, y, z and the direction it looks in.

export const ROUTE_OUT = 490;     // the outer corners lie this far from the middle (the landmarks: 620)
export const ROUTE_IN = 230;      // ... and the inner ones, on the border between two realms
export const YAW_STEP = 15;       // directions are multiples of this, and a turn goes through all of them
const BODY = 24;                  // what must be free below the whale reaches this far sideways (flippers)
const CLEAR = 15;                 // the whale's middle stays this far above the highest thing below it
const FLOOR = 86;                 // ... and never sinks lower than this (the cloud sea)

const quant = (deg) => ((Math.round(deg / YAW_STEP) * YAW_STEP) % 360 + 360) % 360;
const heading = (ax, az, bx, bz) => quant((Math.atan2(bz - az, bx - ax) * 180) / Math.PI);

/** Points of a straight line of blocks from a to b, without b. */
function line(ax, az, bx, bz) {
  const n = Math.max(Math.abs(bx - ax), Math.abs(bz - az)), out = [];
  for (let i = 0; i < n; i++) out.push([Math.round(ax + ((bx - ax) * i) / n), Math.round(az + ((bz - az) * i) / n)]);
  return out;
}

/** The highest thing an island may carry (trees, spires, landmarks) - generous, the whale shall not graze it. */
function crown(isl) {
  if (isl.start || isl.main) return isl.y + (isl.peak ?? 0) + 150;
  if (isl.r < 6) return isl.y + 3;
  return isl.y + (isl.peak ?? 0) + (isl.hill ?? 0) * 1.6 + (isl.kind === "jag" ? isl.r * 0.8 : 0) + (isl.realm === 1 ? 20 : 15);
}

/** Heights for a path of [x, z] points: above everything below, with slopes a whale can swim. */
function heights(world, pts, closed, startY) {
  const n = pts.length, need = new Float64Array(n);
  for (let i = 0; i < n; i += 4) {
    let h = FLOOR - CLEAR;
    for (const isl of islandsNear(world, pts[i][0], pts[i][1], BODY)) h = Math.max(h, crown(isl));
    for (let k = i; k < Math.min(n, i + 4); k++) need[k] = h + CLEAR;
  }
  // the whale is long: what its nose needs, its tail needs too
  const wide = new Float64Array(n), span = 34;
  for (let i = 0; i < n; i++) {
    let h = 0;
    for (let k = -span; k <= span; k += 2) {
      const j = closed ? (i + k + n) % n : Math.min(n - 1, Math.max(0, i + k));
      if (need[j] > h) h = need[j];
    }
    wide[i] = h;
  }
  // climb and sink gently: it starts to rise early enough for what comes
  const slope = 1 / 3;
  for (let pass = 0; pass < (closed ? 2 : 1); pass++) {
    for (let i = 1; i < n + (closed ? 1 : 0); i++) wide[i % n] = Math.max(wide[i % n], wide[(i - 1) % n] - slope);
    for (let i = n - 2 + (closed ? 1 : 0); i >= 0; i--) wide[i % n] = Math.max(wide[i % n], wide[(i + 1) % n] - slope);
  }
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.round(wide[i]);
  if (startY !== undefined) { // an open path that begins where the whale is now
    out[0] = startY;
    for (let i = 1; i < n; i++) out[i] = out[i - 1] + Math.max(-1, Math.min(1, out[i] - out[i - 1]));
  }
  return out;
}

function path(pts, yaws, ys) {
  const n = pts.length;
  const p = { n, x: new Int16Array(n), y: ys, z: new Int16Array(n), yaw: new Int16Array(n) };
  for (let i = 0; i < n; i++) { p.x[i] = pts[i][0]; p.z[i] = pts[i][1]; p.yaw[i] = yaws[i]; }
  return p;
}

/** The round the corrupted whale travels, clockwise seen on the map: north-west, north, north-east, ... */
export function makeRoute(world) {
  const corners = [];
  for (let realm = 1; realm <= 6; realm++) {
    const m = world.mains[realm], n = world.mains[(realm % 6) + 1];
    const d = Math.hypot(m.x, m.z), between = Math.hypot(m.x + n.x, m.z + n.z);
    corners.push([Math.round((m.x / d) * ROUTE_OUT), Math.round((m.z / d) * ROUTE_OUT)]);
    corners.push([Math.round(((m.x + n.x) / between) * ROUTE_IN), Math.round(((m.z + n.z) / between) * ROUTE_IN)]);
  }
  const pts = [], yaws = [], cornerAt = [];
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i], c = corners[(i + 1) % corners.length], yaw = heading(a[0], a[1], c[0], c[1]);
    if (i % 2 === 0) cornerAt.push(pts.length);
    for (const p of line(a[0], a[1], c[0], c[1])) { pts.push(p); yaws.push(yaw); }
  }
  const route = path(pts, yaws, heights(world, pts, true));
  route.cornerAt = cornerAt; // index of the pose at the outer corner of realm 1 .. 6
  return route;
}

// ---- the pier at the start island, where the freed whale lies ----------------------------------------------------------

/** Where the whale docks: its middle, looking north at the island, its back level with the pier. */
export function dockOf(world) {
  const deck = islandColumn(world.islands[0], START.x + 2, START.z + 28)?.top ?? START.y;
  return { x: START.x + 14, y: deck - 9, z: START.z + 75, yaw: 270, deck };
}

/**
 * The pier: boxes [x0, y0, z0, x1, y1, z1, block id], to be set only where there is air. A deck from the south rim
 * of the start island along the whale's flank, a railing with lanterns on the far side, and a gangway onto its back.
 */
export function pierBlocks(world) {
  const d = dockOf(world), start = world.islands[0], out = [];
  const y = d.deck, x0 = START.x + 1, x1 = START.x + 3, zEnd = d.z + 8;
  let z0 = START.z + 20;
  while (islandColumn(start, x0, z0) && islandColumn(start, x1, z0)) z0++; // the deck begins where the grass ends
  z0 -= 2;
  out.push([x0, y, z0, x1, y, zEnd, "minecraft:spruce_planks"]);
  out.push([x0, y + 1, z0 + 4, x0, y + 1, zEnd, "minecraft:spruce_fence"], [x0 + 1, y + 1, zEnd, x1, y + 1, zEnd, "minecraft:spruce_fence"]);
  for (let z = z0 + 4; z <= zEnd; z += 8) out.push([x0, y + 2, z, x0, y + 2, z, "minecraft:lantern"]);
  out.push([x1 + 1, y, d.z - 9, d.x - 3, y, d.z - 7, "minecraft:spruce_planks"]); // gangway, ends on the whale's back
  return { boxes: out, clear: [x0, y + 1, z0, x1, y + 3, zEnd] };
}

/**
 * The way home for the freed whale, from pose `from` of the round: the shorter way round to its southern
 * corner, from there north to the pier, sinking gently at the end. Starts at height `y`.
 */
export function homePath(world, route, from, y) {
  const dock = dockOf(world), n = route.n, south = route.cornerAt[4];
  const ahead = (south - from + n) % n, pts = [], yaws = [];
  if (ahead <= n - ahead) {
    for (let k = 0; k < ahead; k++) { const i = (from + k) % n; pts.push([route.x[i], route.z[i]]); yaws.push(route.yaw[i]); }
  } else {
    for (let k = 0; k < n - ahead; k++) { const i = (from - k + n) % n; pts.push([route.x[i], route.z[i]]); yaws.push((route.yaw[(i - 1 + n) % n] + 180) % 360); }
  }
  const turn = [dock.x, dock.z + 220];
  for (const [a, c] of [[[route.x[south], route.z[south]], turn], [turn, [dock.x, dock.z]]]) {
    const yaw = heading(a[0], a[1], c[0], c[1]);
    for (const p of line(a[0], a[1], c[0], c[1])) { pts.push(p); yaws.push(yaw); }
  }
  pts.push([dock.x, dock.z]); yaws.push(dock.yaw);
  const ys = heights(world, pts, false);
  const last = pts.length - 1;
  for (let i = 0; i <= last; i++) ys[i] = Math.min(ys[i], dock.y + Math.floor((last - i) / 2)); // the glide down to the pier
  ys[0] = y;
  for (let i = 1; i <= last; i++) ys[i] = ys[i - 1] + Math.max(-1, Math.min(1, ys[i] - ys[i - 1]));
  return path(pts, yaws, ys);
}

/** The directions between two headings, the short way round, without `from`, with `to`. */
export function turnSteps(from, to) {
  const out = [];
  let d = ((to - from + 540) % 360) - 180;
  const sign = d < 0 ? -1 : 1;
  for (let a = from; d !== 0; d -= sign * YAW_STEP) { a = (a + sign * YAW_STEP + 360) % 360; out.push(a); }
  return out;
}
