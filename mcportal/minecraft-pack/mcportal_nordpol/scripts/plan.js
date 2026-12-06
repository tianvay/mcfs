// North pole (M33) - the plan of the world. Pure: no @minecraft/server; runs in Node (tools/nordpol_preview.mjs,
// tests/) and in the game. makeWorld() lays everything out, regionJob() paints one region of 64 x 64 columns and
// returns it as boxes, so the game can build region by region and stop anywhere.
//
// The land is a round plate of snow, 480 blocks across, walled by ice mountains. North is -z.
//   middle        the village of Santa Claus around the great tree, under the remains of the rainbow dome
//   south         the Pole: a striped post where everybody arrives
//   south-east    the reindeer stable with its runway
//   west          the frozen lake
//   north-west    the crystal cave
//   north         the Star Peak, too steep to climb - the star of the tree lies up there
//   everywhere    spruce forest and candy canes
import {
  REGION, WORLD_RADIUS, G, Buf, hash, noise, distSeg, frame, dirOf, DIRV, E, S, W, N, AIR,
  SNOW, PACKED, BLUE, ICE, WATER, GRAVEL, STONE, COBBLE, ANDE, BRICK, PLANK, LOG, DARK, FENCE, SLAB_TOP, LEAF,
  RED, WHITE, GOLD, ROOF_RED, ROOF_GREEN, WOOL, RAINBOW, RIB, PANE, LANTERN, SEA, HAY, BARREL, TABLE, FURNACE, SMOKER, BOOKS, LOOM, COLD_FIRE,
  AMETHYST, CARPET, STAIRS, DOOR, PUMPKIN,
} from "./core.js";

export { BLOCKS, KIND, REGION, WORLD_RADIUS, G, Y0, H } from "./core.js";

export const DOME_R = 54;                       // the dome spans the village
export const TREE_H = 46;                       // the great tree
export const PLACES = {
  village: { x: 0, z: 0, name: "Weihnachtsdorf" },
  pole: { x: 0, z: 84, name: "Der Pol" },
  stable: { x: 100, z: 66, name: "Rentierstall" },
  lake: { x: -135, z: 40, r: 42, name: "Zugefrorener See" },
  cave: { x: -115, z: -110, r: 32, name: "Kristallhöhle" },
  peak: { x: 0, z: -165, r: 42, top: G + 64, name: "Sternengipfel" },
};
const RUNWAY = { x0: 116, x1: 182, z: 66 };

// Where the ground is flat (level G): a point or a stretch, its radius, and how far the hills take to rise behind it.
const FLATS = [
  { ax: 0, az: 0, bx: 0, bz: 0, r: 62, blend: 24 },
  { ax: 0, az: 60, bx: 0, bz: 88, r: 9, blend: 14 },
  { ax: 0, az: 66, bx: RUNWAY.x1 + 4, bz: 66, r: 6, blend: 12 },
  { ax: 92, az: 56, bx: 112, bz: 66, r: 20, blend: 14 },
  { ax: PLACES.lake.x, az: PLACES.lake.z, bx: PLACES.lake.x, bz: PLACES.lake.z, r: PLACES.lake.r + 4, blend: 16 },
];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** 0 = open land, 1 = flat ground of a place. */
export function flatness(x, z) {
  let f = 0;
  for (const s of FLATS) { f = Math.max(f, clamp01((s.r + s.blend - distSeg(x, z, s)) / s.blend)); if (f === 1) break; }
  return f;
}
/** The top block of the ground in a column, or null beyond the edge of the world. */
export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  if (d > WORLD_RADIUS) return null;
  const hills = (noise(x / 48, z / 48, 1) - 0.5) * 14 + (noise(x / 17, z / 17, 2) - 0.5) * 5;
  let h = G + hills * (1 - flatness(x, z));
  if (d > WORLD_RADIUS - 30) h += ((d - (WORLD_RADIUS - 30)) / 30) ** 2 * 46 + noise(x / 9, z / 9, 3) * 6; // the wall of mountains
  const p = PLACES.peak, dp = Math.hypot(x - p.x, z - p.z);
  if (dp < p.r) h = Math.max(h, Math.min(p.top, G + (p.r - dp) * 3.4));
  const c = PLACES.cave, dc = Math.hypot(x - c.x, z - c.z);
  if (dc < c.r) h = Math.max(h, G + 20 * Math.cos(dc / c.r * Math.PI / 2));
  return Math.round(h);
}
const inForest = (x, z) => noise(x / 60, z / 60, 5) > 0.5;
/** May a tree or a candy cane stand here? Not on flat ground of a place, not on the lake, the peak, the cave or the wall. */
function wild(x, z) {
  const p = PLACES.peak, c = PLACES.cave;
  return flatness(x, z) === 0 && Math.hypot(x, z) < WORLD_RADIUS - 34 && Math.hypot(x - p.x, z - p.z) > p.r + 3 && Math.hypot(x - c.x, z - c.z) > c.r + 2;
}
/** What lives here: "forest", "lake", "open", or null where the script puts no animals (village, peak, wall). */
export function zoneAt(x, z) {
  const l = PLACES.lake, p = PLACES.peak;
  if (Math.hypot(x, z) < 72 || Math.hypot(x, z) > WORLD_RADIUS - 36 || Math.hypot(x - p.x, z - p.z) < p.r + 4) return null;
  if (Math.hypot(x - l.x, z - l.z) < l.r + 20) return "lake";
  return inForest(x, z) ? "forest" : "open";
}

// --- painters -------------------------------------------------------------------------------------------------------

function terrain(b) {
  b.area(b.x0, b.z0, b.x0 + REGION - 1, b.z0 + REGION - 1, (x, z) => {
    const h = heightAt(x, z);
    if (h === null) return;
    if (h > G + 10) { // mountains: ice all the way down, a cap of snow
      b.col(x, z, G - 4, h - 1, hash(x, z, 4) < 0.1 ? BLUE : PACKED);
      b.set(x, h, z, SNOW);
    } else {
      b.col(x, z, Math.min(h, G) - 4, h - 2, PACKED);
      b.col(x, z, h - 1, h, SNOW);
    }
  });
}

function spruce(b, x, y, z, tall) {
  b.col(x, z, y, y + tall - 1, LOG);
  let r = 0;
  for (let yy = y + tall; yy >= y + 2; yy--) { // from the tip down: wider every other layer, in tiers
    const k = y + tall - yy, rr = k === 0 ? 0 : 1 + ((k - 1) >> 1) % 3 + (k > 6 ? 1 : 0);
    r = Math.min(rr, 3);
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
      if ((dx || dz) && Math.abs(dx) + Math.abs(dz) <= r + (r > 1 ? 1 : 0)) b.set(x + dx, yy, z + dz, LEAF);
    }
  }
  b.set(x, y + tall, z, LEAF); b.set(x, y + tall + 1, z, SNOW);
}
function candyCane(b, x, y, z, tall, dir) {
  for (let k = 0; k < tall; k++) b.set(x, y + k, z, k % 2 ? WHITE : RED);
  const [dx, dz] = DIRV[dir];
  b.set(x + dx, y + tall - 1, z + dz, tall % 2 ? WHITE : RED);
  b.set(x + 2 * dx, y + tall - 1, z + 2 * dz, tall % 2 ? RED : WHITE);
  b.set(x + 2 * dx, y + tall - 2, z + 2 * dz, tall % 2 ? WHITE : RED);
}
function woods(b) {
  for (let x = b.x0 - 3; x < b.x0 + REGION + 3; x++) for (let z = b.z0 - 3; z < b.z0 + REGION + 3; z++) {
    const r = hash(x, z, 7);
    if (r > 0.03 || !wild(x, z)) continue;
    const h = heightAt(x, z);
    if (h === null) continue;
    if (r < (inForest(x, z) ? 0.022 : 0.0025)) spruce(b, x, h + 1, z, 5 + Math.floor(hash(x, z, 8) * 6));
    else if (r > 0.0285) candyCane(b, x, h + 1, z, 5 + Math.floor(hash(x, z, 8) * 3), Math.floor(hash(x, z, 9) * 4));
  }
}

function lake(b) {
  const l = PLACES.lake;
  b.area(l.x - l.r, l.z - l.r, l.x + l.r, l.z + l.r, (x, z) => {
    const d = Math.hypot(x - l.x, z - l.z) + (noise(x / 7, z / 7, 12) - 0.5) * 6;
    if (d > l.r) return;
    const deep = d < l.r - 4 ? 4 : 2;
    b.col(x, z, G - deep - 1, G - deep - 1, GRAVEL);
    b.col(x, z, G - deep, G - 1, WATER);
    b.set(x, G, z, hash(x, z, 13) < 0.2 ? BLUE : ICE);
  });
}

function cave(b) {
  const c = PLACES.cave;
  b.area(c.x - 18, c.z - 18, c.x + c.r + 4, c.z + 18, (x, z) => {
    const dx = x - c.x, dz = z - c.z;
    for (let y = G + 1; y <= G + 10; y++) { // the hall
      if ((dx / 15) ** 2 + ((y - G - 1) / 9) ** 2 + (dz / 15) ** 2 < 1) b.set(x, y, z, AIR);
    }
    if (dx > 10 && Math.abs(dz) <= 1) b.col(x, z, G + 1, G + 4, AIR);          // the way in, from the east
    if (Math.hypot(dx, dz) < 15) {
      b.set(x, G, z, hash(x, z, 14) < 0.5 ? BLUE : PACKED);
      const r = hash(x, z, 15), top = G + Math.floor(9 * Math.sqrt(Math.max(0, 1 - (dx / 15) ** 2 - (dz / 15) ** 2)));
      if (r < 0.05 && Math.hypot(dx, dz) > 4) b.col(x, z, G + 1, G + 1 + Math.floor(hash(x, z, 16) * 3), AMETHYST); // crystals grow from the floor
      else if (r > 0.97) b.set(x, top + 1, z, SEA);                                                           // and light sits in the roof
    }
  });
}

function peakTop(b) {
  const p = PLACES.peak;
  for (let k = 0; k < 8; k++) { // a ring of ice needles around the place of the star
    const x = Math.round(p.x + 8 * Math.sin(k * Math.PI / 4)), z = Math.round(p.z - 8 * Math.cos(k * Math.PI / 4));
    b.col(x, z, p.top + 1, p.top + 3 + (k % 2) * 2, BLUE);
  }
  b.box(p.x - 1, p.top + 1, p.z - 1, p.x + 1, p.top + 1, p.z + 1, PACKED);
  b.set(p.x, p.top + 2, p.z, PACKED);
}

const PATHS = [
  { ax: 0, az: 16, bx: 0, bz: 80 },                               // square - Pole
  { ax: 0, az: -16, bx: 0, bz: -21 }, { ax: 16, az: 0, bx: 21, bz: 0 }, { ax: -16, az: 0, bx: -21, bz: 0 },
  { ax: 0, az: 66, bx: 91, bz: 66 },                              // to the stable
];
function ground(b) {
  b.area(-17, -17, 17, 17, (x, z) => { // the square: stone, ringed in red and white
    const d = Math.hypot(x, z);
    if (d <= 16.5) b.set(x, G, z, d > 14.5 ? ((Math.floor((Math.atan2(z, x) + Math.PI) * 8) % 2) ? RED : WHITE) : hash(x, z, 20) < 0.3 ? STONE : ANDE);
  });
  for (const s of PATHS) {
    b.area(Math.min(s.ax, s.bx) - 2, Math.min(s.az, s.bz) - 2, Math.max(s.ax, s.bx) + 2, Math.max(s.az, s.bz) + 2, (x, z) => {
      if (distSeg(x, z, s) <= 1.5) b.set(x, G, z, hash(x, z, 21) < 0.35 ? STONE : COBBLE);
    });
  }
}

/** A shard of the dome on the ground, here and there - most of them near the village. */
function shards(b) {
  b.area(-90, -90, 90, 90, (x, z) => {
    const d = Math.hypot(x, z);
    if (d < 17 || d > 88 || hash(x, z, 22) > (d < DOME_R + 6 ? 0.014 : 0.004)) return;
    const h = heightAt(x, z), colour = RAINBOW[Math.floor(hash(x, z, 23) * 7)];
    b.set(x, h + 1, z, colour);
    if (hash(x, z, 24) < 0.3) b.set(x, h + 2, z, colour);
  });
}

/** A house with a gable roof. F: its frame, origin at the door, v runs into the house. */
function house(b, F, hw, depth, wallH, roof, inside) {
  const y = G;
  F.box(b, -hw, y, 0, hw, y, depth, PLANK);
  F.box(b, -hw, y + 1, 0, hw, y + wallH, depth, PLANK);
  F.box(b, -hw, y + 1, 0, hw, y + 1, depth, STONE);
  F.box(b, -hw + 1, y + 1, 1, hw - 1, y + wallH + hw + 2, depth - 1, AIR);
  for (const [u, v] of [[-hw, 0], [hw, 0], [-hw, depth], [hw, depth]]) F.box(b, u, y + 1, v, u, y + wallH, v, LOG);
  for (let k = 0; k <= hw + 1; k++) { // the roof: stairs rising to the ridge, the gables closed below it
    const yy = y + wallH + 1 + k, u = hw + 1 - k;
    for (let v = -1; v <= depth + 1; v++) {
      if (u === 0) F.set(b, 0, yy, v, RIDGE[roof]);
      else { F.set(b, -u, yy, v, STAIRS[roof][F.turn(1, 0)]); F.set(b, u, yy, v, STAIRS[roof][F.turn(-1, 0)]); }
    }
    if (u > 1) { F.box(b, -u + 1, yy, 0, u - 1, yy, 0, DARK); F.box(b, -u + 1, yy, depth, u - 1, yy, depth, DARK); }
  }
  // windows in the long walls, door in the front
  for (let v = 2; v <= depth - 2; v += 3) { F.set(b, -hw, y + 2, v, PANE); F.set(b, hw, y + 2, v, PANE); if (wallH > 4) { F.set(b, -hw, y + 3, v, PANE); F.set(b, hw, y + 3, v, PANE); } }
  const wide = hw >= 8 ? 1 : 0, out = F.turn(0, -1);
  F.box(b, -wide, y + 1, 0, wide, y + 2 + wide, 0, AIR);
  if (!wide) { F.set(b, 0, y + 1, 0, DOOR[out][0]); F.set(b, 0, y + 2, 0, DOOR[out][1]); }
  for (const u of [-(wide + 2), wide + 2]) { F.set(b, u, y + 1, -1, FENCE); F.set(b, u, y + 2, -1, LANTERN); }
  F.box(b, hw - 1, y + 1, depth - 1, hw - 1, y + wallH + hw + 1, depth - 1, BRICK); // the chimney
  inside?.(b, F, y + 1);
}
const RIDGE = { red: ROOF_RED, green: ROOF_GREEN };

function workshop(b, F, y) { // benches along the walls, a long table down the middle, everything cold and still
  for (let v = 2; v <= 20; v += 3) { F.set(b, -9, y, v, TABLE); F.set(b, 9, y, v, v % 2 ? BARREL : LOOM); }
  F.box(b, -1, y, 5, 1, y, 17, SLAB_TOP);
  F.box(b, -9, y, 21, -6, y + 2, 21, BOOKS);
  F.box(b, 3, y, 21, 7, y, 21, FURNACE);
  F.box(b, 0, y - 1, 1, 0, y - 1, 4, WOOL.red);
}
function postOffice(b, F, y) { // a wall of pigeon holes, a counter
  F.box(b, -4, y, 9, 4, y + 2, 9, BARREL);
  F.box(b, -4, y, 5, 1, y, 5, SLAB_TOP);
  F.set(b, 3, y, 2, BOOKS); F.set(b, 0, y, 1, CARPET);
}
function bakery(b, F, y) { // ovens at the back, a counter in front of them
  F.box(b, -3, y, 9, -1, y, 9, SMOKER); F.box(b, 1, y, 9, 3, y, 9, FURNACE);
  F.box(b, -4, y, 5, 1, y, 5, SLAB_TOP);
  F.set(b, 3, y, 7, HAY); F.set(b, 3, y, 6, BARREL); F.set(b, 0, y, 1, CARPET);
}
function stableIn(b, F, y) { // stalls on both sides of an aisle
  for (let v = 3; v <= 13; v += 5) for (const s of [-1, 1]) {
    F.box(b, s * 2, y, v, s * 5, y, v, FENCE);
    F.set(b, s * 5, y, v - 1, HAY); F.set(b, s * 5, y + 1, v - 1, HAY);
  }
  F.set(b, 5, y, 15, BARREL); F.set(b, -5, y, 15, HAY);
}

const BUILDINGS = [
  { id: "werkstatt", name: "Werkstatt", x: 0, z: -22, dir: N, hw: 10, depth: 22, wallH: 6, roof: "red", inside: workshop },
  { id: "postamt", name: "Postamt", x: 22, z: 0, dir: E, hw: 5, depth: 10, wallH: 4, roof: "green", inside: postOffice },
  { id: "backstube", name: "Backstube", x: -22, z: 0, dir: W, hw: 5, depth: 10, wallH: 4, roof: "red", inside: bakery },
  { id: "stall", name: "Rentierstall", x: 92, z: 66, dir: E, hw: 6, depth: 16, wallH: 4, roof: "green", inside: stableIn },
];
[28, 62, 118, 152, 208, 242, 298, 332].forEach((deg, i) => { // the houses of the elves, doors towards the square
  const a = deg * Math.PI / 180, x = Math.round(36 * Math.sin(a)), z = Math.round(-36 * Math.cos(a));
  BUILDINGS.push({ id: `haus${i + 1}`, name: "Elfenhaus", x, z, dir: dirOf(x, z), hw: 3, depth: 7, wallH: 3, roof: i % 2 ? "red" : "green" });
});

function paddockAndRunway(b) {
  const x0 = 92, x1 = 112, z0 = 42, z1 = 56; // a paddock north of the stable
  for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) if (!(z === z1 && Math.abs(x - 102) <= 1)) b.set(x, G + 1, z, FENCE);
  for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) b.set(x, G + 1, z, FENCE);
  b.box(x0 + 2, G + 1, z0 + 2, x0 + 3, G + 1, z0 + 3, HAY);
  // the runway: planks eastwards, posts with lanterns, and a ramp at the end to take off from
  for (let x = RUNWAY.x0; x <= RUNWAY.x1; x++) {
    const up = Math.max(0, Math.ceil((x - (RUNWAY.x1 - 10)) / 2));
    b.box(x, G + up, RUNWAY.z - 3, x, G + up, RUNWAY.z + 3, x % 8 === 0 ? DARK : PLANK);
    if (up) b.box(x, G + 1, RUNWAY.z - 3, x, G + up - 1, RUNWAY.z + 3, PACKED);
    if (x % 8 === 4 && !up) for (const dz of [-4, 4]) { b.set(x, G + 1, RUNWAY.z + dz, FENCE); b.set(x, G + 2, RUNWAY.z + dz, LANTERN); }
  }
}

function pole(b) {
  const p = PLACES.pole;
  b.box(p.x - 2, G, p.z - 2, p.x + 2, G, p.z + 2, ANDE);
  for (let k = 0; k < 9; k++) b.set(p.x, G + 1 + k, p.z, k % 2 ? WHITE : RED);
  b.set(p.x, G + 10, p.z, GOLD);
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { b.set(p.x + dx, G + 1, p.z + dz, FENCE); b.set(p.x + dx, G + 2, p.z + dz, LANTERN); }
}

function snowmen(b) {
  for (const [x, z] of [[10, 10], [-10, 10], [10, -10], [-10, -10]]) {
    b.col(x, z, G + 1, G + 2, SNOW);
    b.set(x, G + 3, z, PUMPKIN[dirOf(-x, 0)]);
  }
}

/** The great tree. lit: how many of its five rings of lights burn; star: the star sits on its top again. */
export const TREE_RINGS = [9, 16, 23, 30, 37];
function greatTree(b, lit = 0, star = false) {
  const y0 = G + 1, radius = (k) => 13 * (1 - (k - 6) / (TREE_H - 5)) + (k % 4 < 2 ? 1 : 0);
  b.box(-1, y0, -1, 1, y0 + 8, 1, LOG);
  b.col(0, 0, y0 + 9, y0 + TREE_H - 2, LOG);
  for (let k = 6; k <= TREE_H; k++) {
    const r = Math.max(0.6, radius(k)), ring = TREE_RINGS.indexOf(k);
    for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++) {
      const d = Math.hypot(dx, dz);
      if (d > r || (d < r - 3 && d > 1.5)) continue;                 // a shell of needles, hollow behind it
      if (d < 1.5 && k < TREE_H - 1) continue;                       // the trunk
      let block = LEAF;
      if (d > r - 1) { // on the outside: baubles here and there, and the rings of lights
        const hsh = hash(dx * 31 + k, dz * 17 - k, 30);
        if (ring >= 0 && (dx + dz) % 2 === 0) block = ring < lit ? SEA : WOOL.white;
        else if (hsh < 0.07) block = [WOOL.red, WOOL.yellow, WOOL.blue][Math.floor(hsh / 0.07 * 3)];
      }
      b.set(dx, y0 + k, dz, block);
    }
  }
  if (star) { // a cross of gold around a light, standing on the tip
    const y = y0 + TREE_H + 1;
    b.col(0, 0, y, y + 4, GOLD);
    b.box(-2, y + 2, 0, 2, y + 2, 0, GOLD);
    b.set(0, y + 2, 0, SEA);
  }
}

/** What is left of the dome: jagged remains of glass up to `tall` blocks high, stumps of the ribs. full: the whole dome. */
export const DOME_BAND = DOME_R / 7; // height of one colour
export const DOME_EYE = 6;            // radius of the opening at the top of the whole dome
function dome(b, full = false) {
  const R = DOME_R, tall = full ? R : 31;
  b.area(-R - 1, -R - 1, R + 1, R + 1, (x, z) => {
    const dh = Math.hypot(x, z);
    if (dh > R + 0.5 || dh < Math.sqrt(Math.max(0, R * R - (tall + 1) ** 2)) - 1) return;
    const az = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360, rib = Math.abs(((az + 15) % 30) - 15) * Math.PI / 180 * dh < 0.6;
    for (let yy = 1; yy <= tall; yy++) {
      if (Math.abs(Math.hypot(dh, yy) - R) > 0.5) continue;
      if (z > 0 && Math.abs(x) <= 2 && yy <= 4) continue;                              // the gate to the Pole
      if (full && dh < DOME_EYE) continue;                                             // the eye at the top: riders fly in and out
      if (!full) { // every stretch of the wall broke off at another height, some are gone to the ground; the edge is jagged
        const stretch = noise(az / 11, 0, 31), left = stretch < 0.3 ? 0 : 2 + (stretch - 0.3) * 34;
        if (yy > (rib ? left + 5 : left * (0.55 + 0.45 * hash(x * 7 + (yy >> 1), z * 13, 32)))) continue;
        if (!rib && hash(x * 3 + yy, z * 5 - yy, 33) < 0.12) continue; // and holes in what is left
      }
      b.set(x, G + yy, z, rib ? RIB : RAINBOW[Math.min(6, Math.floor(yy / DOME_BAND))]);
    }
  });
}

// --- the plan ---------------------------------------------------------------------------------------------------------

export function makeWorld() {
  const features = [], index = new Map();
  const add = (layer, [x0, z0, x1, z1], draw) => features.push({ layer, x0: Math.floor(x0), z0: Math.floor(z0), x1: Math.ceil(x1), z1: Math.ceil(z1), draw });
  const R = WORLD_RADIUS, l = PLACES.lake, c = PLACES.cave, p = PLACES.peak;
  for (let rx = -Math.ceil(R / REGION); rx < Math.ceil(R / REGION); rx++) for (let rz = -Math.ceil(R / REGION); rz < Math.ceil(R / REGION); rz++) {
    const x0 = rx * REGION, z0 = rz * REGION, nx = Math.max(x0, Math.min(0, x0 + REGION - 1)), nz = Math.max(z0, Math.min(0, z0 + REGION - 1));
    if (Math.hypot(nx, nz) > R) continue;
    add(0, [x0, z0, x0 + REGION - 1, z0 + REGION - 1], terrain);
    add(2, [x0, z0, x0 + REGION - 1, z0 + REGION - 1], woods);
  }
  add(1, [l.x - l.r, l.z - l.r, l.x + l.r, l.z + l.r], lake);
  add(1, [c.x - 18, c.z - 18, c.x + c.r + 4, c.z + 18], cave);
  add(1, [p.x - 9, p.z - 9, p.x + 9, p.z + 9], peakTop);
  add(3, [-17, -22, 92, 81], ground);
  add(4, [-90, -90, 90, 90], (b, st) => { if (!st.dome) shards(b); }); // the whole dome has taken its shards back
  for (const h of BUILDINGS) {
    const F = frame(h.x, h.z, h.dir);
    add(5, F.bounds(-h.hw - 2, -2, h.hw + 2, h.depth + 2), (b) => house(b, F, h.hw, h.depth, h.wallH, h.roof, h.inside));
  }
  add(5, [90, 40, RUNWAY.x1 + 1, 72], paddockAndRunway);
  add(5, [-3, 81, 3, 87], pole);
  add(5, [-11, -11, 11, 11], snowmen);
  add(6, [-15, -15, 15, 15], (b, st) => greatTree(b, st.lit, st.star));
  add(7, [-DOME_R - 1, -DOME_R - 1, DOME_R + 1, DOME_R + 1], (b, st) => dome(b, st.dome));
  features.sort((a, d) => a.layer - d.layer);
  for (const [n, f] of features.entries()) for (let rx = Math.floor(f.x0 / REGION); rx <= Math.floor(f.x1 / REGION); rx++) for (let rz = Math.floor(f.z0 / REGION); rz <= Math.floor(f.z1 / REGION); rz++) {
    const k = `${rx},${rz}`; (index.get(k) ?? index.set(k, []).get(k)).push(n);
  }
  const at = (x, z, more) => ({ x, y: G + 1, z, ...more });
  const meta = {
    spawn: at(0, 78),
    star: { x: p.x, y: p.top + 3, z: p.z },
    treeTop: { x: 0, y: G + 1 + TREE_H + 1, z: 0 },
    starLies: { x: p.x, y: p.top + 3, z: p.z },                 // on the little pedestal of the Star Peak
    santa: at(-4, 20),
    stable: { x0: 90, z0: 40, x1: 114, z1: 74 },                // stable and paddock: a tamed reindeer in here has come home
    // what the storm has scattered: wish letters around the village, presents at the lake and in the cave (those with
    // their height, the mountain lies above them). The script looks for a free place within a few blocks.
    letters: [[62, -68], [-78, -52], [-58, 92], [45, 110], [120, -20], [-95, -10], [20, -100], [140, 110]].map(([x, z]) => ({ x, z })),
    gifts: [[l.x, l.z], [l.x - 15, l.z - 15], [l.x + 15, l.z + 20], [l.x - 25, l.z + 15], [l.x + 25, l.z - 10], [l.x - 5, l.z + 30]].map(([x, z]) => ({ x, z }))
      .concat([[c.x - 3, c.z - 2], [c.x + 5, c.z + 6], [c.x - 6, c.z + 7], [c.x + 3, c.z - 8]].map(([x, z]) => ({ x, y: G + 1, z }))),
    buildings: BUILDINGS.map(({ id, name, x, z }) => ({ id, name, x, z })),
    // the elves: where each of them lives and works
    elves: [
      at(0, 19, { id: "flocke", name: "Oberelf Flocke" }),
      at(5, -26, { id: "span", name: "Werkmeister Span" }),
      at(26, 0, { id: "siegel", name: "Postelfe Siegel" }),
      at(-26, 0, { id: "zimt", name: "Bäckerin Zimt" }),
      at(97, 66, { id: "huf", name: "Stallmeister Huf" }),
      at(9, -12, { id: "glocke", name: "Elfe Glöckchen" }),
    ],
  };
  return { features, index, meta };
}

/** The regions that hold anything, the nearest to the village first. */
export function regions(world) {
  const mid = (r) => Math.hypot(r[0] * REGION + REGION / 2, r[1] * REGION + REGION / 2);
  return [...world.index.keys()].map((k) => k.split(",").map(Number)).sort((a, c) => mid(a) - mid(c));
}
/** How the world looks right now. lit: burning rings of the tree (0-5); dome: the dome stands whole again;
 *  star: the star sits on the tree. */
export const START = { lit: 0, dome: false, star: false };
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
void S; void COLD_FIRE;
