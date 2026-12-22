// Hexenmoor (M34) - the hut of the head witch. Pure: no @minecraft/server.
//
// The swamp hut of the game, grown beyond all measure: three crooked storeys on four root legs in the middle of the
// black lake, each storey jutting out over the one below, under a witch's hat with a bent tip. Between the legs the
// great cauldron hangs on chains and makes the water glow.
//
// Everything here is in the hut's own measures: x to the east, z to the south (the front, where the pier arrives),
// the middle of the hut at 0/0. hut() shifts that to where the hut stands in the world (HX, HZ).
//   deck          y = P            the platform on the legs, reached by the spiral stair around the root trunk
//   brew room     P+1  .. P+10     first storey: brewing stands, hearth, the grate over the cauldron
//   library       P+12 .. P+23     second storey with a gallery at P+17; its round window is the violet eye
//   observatory   P+25 .. P+33     third storey: crystal ball, star ceiling, balcony with the telescope
//   chamber       P+36 ..          inside the hat: the head witch's own room; its door opens onto the brim
import {
  G, hash, noise, AIR, E, W, S, N, MUD, TRAP,
  PLANK, DPLANK, LOGY, LOGX, LOGZ, WOOD, FENCE, DFENCE, SLAB_B, SLAB_T, DSLAB_B, DSLAB_T, ROOTS, MROOTS,
  DEEP, COBDEEP, TILES, DBRICK, BSTONE, PBS, MOSSY, BLACK, GL, FROG_G, FROG_P, FROG_O, SEA,
  LANT, LANT_H, SOUL, SOUL_H, CANDLE, PCANDLE, CHAIN, PURP_T, PURP_C, ORANGE, GOLD, AMETHYST, PURPUR, CLUSTER, GRATE, COPPER,
  BREW, CAULDRON, BARREL, BOOKS, CBOOKS, LECTERN, ENCHANT, CHEST, CARTO, HAY, WEB, SPORE, HROOTS, CARPET, MCARPET, CAMPFIRE,
  STAIRS, STAIRS_UP, DOOR, JACK, CARVED, PUMPKIN, RSHROOM, BSHROOM, STRIP, STRIPD, CPLANK, CSLAB_B, CTRAP, MAUVE, INDIGO, LADDER_E,
} from "./core.js";

export const HX = 0, HZ = -10;          // where the middle of the hut stands in the world
export const P = G + 22;                // the deck
export const HAT = { cx: 2, cz: 0, y: P + 35, kh: 38 };
export const SPIRAL = { x: -10, z: 21 };

const hatR = (k) => 16 * Math.pow(1 - k / HAT.kh, 1.15) + 0.6;
const hatC = (k) => HAT.cx + 14 * Math.pow(k / HAT.kh, 3);   // the hat leans east, more and more towards the tip
/** The block of the hat's cone at a place (k = 0 is the first layer on the brim), or 0 for air. */
export function hatAt(x, k, z) {
  if (k < 0 || k > HAT.kh) return 0;
  const r = hatR(k), dx = x - hatC(k), dz = z - HAT.cz, d = Math.hypot(dx, dz);
  if (d > r || (r > 3.2 && d < r - 1.7)) return 0;            // outside, or the hollow inside
  if (k >= 1 && k <= 3) return ORANGE;                         // the hat band
  const n = noise(x / 3.3 + k / 4, z / 3.3 - k / 5, 77);
  if (n > 0.7) return MAUVE;                                   // patches, sewn on in two other cloths
  if (n < 0.27) return INDIGO;
  if (hash(x + k * 7, z, 78) < 0.02) return DPLANK;            // a shingle is missing: the boards show
  return Math.floor(Math.atan2(dz, dx) * 6 / Math.PI + k / 2.5 + 40) % 4 === 0 ? PURP_C : PURP_T; // folds that wind upwards
}
/** How far the brim reaches in a direction, and how deep it hangs at a distance from the middle. */
const brimEdge = (x, z) => 24 + 3 * noise(Math.atan2(z - HAT.cz, x - HAT.cx) * 2.5 + 9, 0, 41);
const brimDroop = (d) => (d > 18 ? Math.round(((d - 18) / 8) ** 2 * 3) : 0);

// The 16 steps of one turn of the spiral stair, around the trunk: from the south, over west and north, to the east.
const RING = [[0, 2], [-1, 2], [-2, 2], [-2, 1], [-2, 0], [-2, -1], [-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [2, -1], [2, 0], [2, 1], [2, 2], [1, 2]];
export const SPIRAL_STEPS = 42;

/** Where things of the hut are, in the world: for the script (particles, later the story) and for the tests. */
export const HUT_POINTS = {
  pierEnd: { x: HX + SPIRAL.x, y: G + 2, z: HZ + SPIRAL.z + 3 },
  deck: { x: HX - 9, y: P + 1, z: HZ + 17 },
  brewRoom: { x: HX, y: P + 1, z: HZ + 7 },
  library: { x: HX - 4, y: P + 12, z: HZ + 6 },
  gallery: { x: HX - 14, y: P + 18, z: HZ + 6 },
  observatory: { x: HX + 8, y: P + 25, z: HZ + 2 },
  balcony: { x: HX + 20, y: P + 25, z: HZ },
  chamber: { x: HX + 2, y: P + 36, z: HZ + 4 },
  brim: { x: HX + 2, y: P + 36, z: HZ + 19 },
  cauldron: { x: HX, y: G + 13, z: HZ },                       // the surface of the brew
  chimney: { x: HX - 17, y: P + 44, z: HZ + 1 },
  tip: { x: HX + 19, y: HAT.y + HAT.kh - 4, z: HZ },           // the lantern that hangs from the tip of the hat
  lens: { x: HX + 5, y: HAT.y + 34, z: HZ + 12 },              // the upper end of the great telescope
};

/** Paints the part of the hut that lies in this buffer. */
export function hut(b) {
  const box = (x0, y0, z0, x1, y1, z1, bl) => b.box(HX + Math.min(x0, x1), Math.min(y0, y1), HZ + Math.min(z0, z1), HX + Math.max(x0, x1), Math.max(y0, y1), HZ + Math.max(z0, z1), bl);
  const set = (x, y, z, bl) => b.set(HX + x, y, HZ + z, bl);
  const line = (x0, y0, z0, x1, y1, z1, bl) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1);
    for (let i = 0; i <= n; i++) set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), Math.round(z0 + (z1 - z0) * i / n), bl);
  };
  const disc = (cx, y, cz, r, fn) => { for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) { const d = Math.hypot(x - cx, z - cz); if (d <= r) fn(x, z, d); } };
  const hang = (x, yTop, z, len, lamp) => { for (let i = 0; i < len; i++) set(x, yTop - i, z, CHAIN); set(x, yTop - len, z, lamp); };

  legs(set, line);
  greatCauldron(set, disc);
  deck(box, set, hang);
  spiral(box, set);
  brewRoom(box, set, disc, hang);
  library(box, set, hang);
  observatory(box, set, hang);
  chimney(box, set);
  hat(box, set, disc, hang);
  details(box, set, hang);
  facades(box, set);
  outline(box, set, disc);
  rooms(box, set, hang);
  telescope(box, set);
  lakeside(box, set, disc);
}

// --- what carries it ----------------------------------------------------------------------------------------------------

function legs(set, line) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (let y = G - 6; y < P; y++) { // a root leg: three by three, leaning inwards, with knots
      const t = Math.max(0, (y - G) / 22), cx = sx * Math.round(20 - 6 * t), cz = sz * Math.round(19 - 6 * t);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (dx && dz && hash(cx + dx * 3 + y, cz + dz * 5, 50) < 0.3) continue; // corners missing here and there
        set(cx + dx, y, cz + dz, hash(cx + dx, cz + dz + y * 7, 51) < 0.25 ? LOGY : WOOD);
      }
      if (hash(y, sx * 3 + sz, 52) < 0.22) set(cx + sx * 2, y, cz + (hash(y, sz, 53) < 0.5 ? 0 : sz), WOOD);
      if (y <= G + 2) { // where it stands in the water the roots spread
        for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
          const d = Math.hypot(dx, dz);
          if (d > 1.5 && d < 3.6 - (y - G + 6) * 0.2 && hash(cx + dx + y * 3, cz + dz, 54) < 0.5) set(cx + dx, y, cz + dz, y < G ? MROOTS : ROOTS);
        }
      }
    }
    line(sx * 17, G + 10, sz * 16, sx * 6, P - 1, sz * 13, LOGY);  // braces up to the deck
    line(sx * 17, G + 10, sz * 16, sx * 14, P - 1, sz * 3, LOGY);
  }
  for (let x = -16; x <= 16; x++) { set(x, G + 12, 16, LOGX); set(x, G + 12, -16, LOGX); } // tie beams front and back
  for (const x of [-12, -4, 4, 12]) { set(x, G + 11, 16, CHAIN); set(x, G + 10, 16, SOUL_H); }
}

function greatCauldron(set, disc) {
  const yc = G + 13, R = 7;
  for (let y = G + 6; y <= yc; y++) { // a bowl of blackstone, hanging
    const r = Math.sqrt(Math.max(0, R * R - (yc - y) ** 2)) + 0.4;
    disc(0, y, 0, r, (x, z, d) => {
      if (d > r - 1.5 || y === G + 6) set(x, y, z, hash(x + y, z, 60) < 0.3 ? BSTONE : PBS);
      else if (y === yc - 1) set(x, y, z, GL.lime);                   // the brew: light under green glass
      else if (y === yc - 2) set(x, y, z, FROG_G);
      else if (y < yc - 2) set(x, y, z, BSTONE);
    });
  }
  disc(0, yc, 0, R + 1, (x, z, d) => { if (d > R - 0.6) set(x, yc, z, PBS); else set(x, yc, z, AIR); }); // the rim
  for (const [x, z] of [[5, 5], [-5, 5], [5, -5], [-5, -5]]) for (let y = yc + 1; y < P; y++) set(x, y, z, CHAIN);
  for (const [x, z] of [[8, 0], [-8, 0]]) { set(x, yc, z, PBS); set(x, yc - 1, z, PBS); } // two lugs
}

function deck(box, set, hang) {
  box(-18, P, -16, 18, P, 18, PLANK);
  for (let x = -18; x <= 18; x++) for (const z of [-16, 18]) set(x, P, z, DPLANK);
  for (let z = -16; z <= 18; z++) for (const x of [-18, 18]) set(x, P, z, DPLANK);
  for (let x = -17; x <= 17; x += 4) box(x, P, -15, x, P, 17, hash(x, 0, 61) < 0.5 ? PLANK : DPLANK); // planks of two woods
  for (const z of [-9, 9]) box(-17, P - 1, z, 17, P - 1, z, LOGX);  // the beams the deck lies on
  for (const x of [-16, 16]) box(x, P - 1, -15, x, P - 1, 17, LOGZ);
  for (let x = -18; x <= 18; x++) { set(x, P + 1, -16, FENCE); if (x < -10 || x > -8) set(x, P + 1, 18, FENCE); } // railing, open where the stair arrives
  for (let z = -16; z <= 18; z++) { set(-18, P + 1, z, FENCE); set(18, P + 1, z, FENCE); }
  for (const [x, z] of [[-18, -16], [18, -16], [-18, 18], [18, 18], [-11, 18], [-7, 18]]) { set(x, P + 2, z, FENCE); set(x, P + 3, z, LANT); }
  for (const [x, z] of [[-17, -15], [17, -15], [-17, 17], [17, 17]]) hang(x, P - 1, z, 2, LANT_H);
  // what lies around: barrels, a cauldron, pumpkins, the cats' basket
  box(15, P + 1, 14, 16, P + 2, 15, BARREL); set(14, P + 1, 15, BARREL); set(16, P + 3, 15, PUMPKIN);
  set(-16, P + 1, 14, CAULDRON); set(-16, P + 1, 12, HAY); set(-15, P + 1, 13, HAY);
  box(14, P + 1, -14, 16, P + 1, -12, DSLAB_B); set(15, P + 1, -13, HAY); set(15, P + 2, -13, CARPET);
  // a rack where herbs dry
  for (const x of [8, 12]) box(x, P + 1, 16, x, P + 2, 16, FENCE);
  box(8, P + 3, 16, 12, P + 3, 16, DSLAB_T);
  for (const x of [9, 10, 11]) set(x, P + 2, 16, HROOTS);
  // the hoist: a beam out over the water, a barrel on a chain
  box(17, P + 1, -10, 17, P + 6, -10, LOGY); box(18, P + 6, -10, 22, P + 6, -10, LOGX); set(18, P + 5, -10, STAIRS_UP.dark[W]);
  for (let y = G + 3; y < P + 6; y++) set(22, y, -10, CHAIN);
  set(22, G + 2, -10, BARREL);
}

function spiral(box, set) {
  const { x: cx, z: cz } = SPIRAL;
  for (let y = G - 6; y <= P + 4; y++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) set(cx + dx, y, cz + dz, hash(dx + y, dz, 63) < 0.2 ? LOGY : WOOD);
  for (let k = 0; k < SPIRAL_STEPS; k++) { // half a block up with every step: no jumping needed
    const [dx, dz] = RING[k % 16], y = G + 1 + Math.floor((k + 1) / 2);
    set(cx + dx, y, cz + dz, k % 2 ? (k % 6 === 1 ? DSLAB_B : SLAB_B) : (k % 6 === 0 ? DSLAB_T : SLAB_T));
  }
  // above the deck the trunk grows on as the turret, see outline()
  for (const k of [7, 15, 23, 31, 39]) { const [dx, dz] = RING[k % 16], y = G + 1 + Math.floor((k + 1) / 2); set(cx + Math.sign(dx), y + 3, cz + Math.sign(dz), SOUL_H); set(cx + Math.sign(dx), y + 4, cz + Math.sign(dz), WOOD); }
}

/** Four walls with posts every five blocks and a beam on top; hollow inside. */
function walls(box, set, x0, z0, x1, z1, y0, y1, wall) {
  box(x0, y0, z0, x1, y1, z1, wall);
  box(x0 + 1, y0, z0 + 1, x1 - 1, y1, z1 - 1, AIR);
  for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || ((x - x0) % 5 === 0 && x1 - x >= 3)) { box(x, y0, z0, x, y1, z0, LOGY); box(x, y0, z1, x, y1, z1, LOGY); }
  for (let z = z0; z <= z1; z++) if (z === z0 || z === z1 || ((z - z0) % 5 === 0 && z1 - z >= 3)) { box(x0, y0, z, x0, y1, z, LOGY); box(x1, y0, z, x1, y1, z, LOGY); }
  box(x0, y1, z0, x1, y1, z0, LOGX); box(x0, y1, z1, x1, y1, z1, LOGX);
  box(x0, y1, z0 + 1, x0, y1, z1 - 1, LOGZ); box(x1, y1, z0 + 1, x1, y1, z1 - 1, LOGZ);
}
// --- first storey: the brew room ------------------------------------------------------------------------------------------

function brewRoom(box, set, disc, hang) {
  const y = P + 1;
  walls(box, set, -13, -11, 13, 11, y, P + 10, PLANK);
  for (let x = -13; x <= 13; x++) for (const z of [-11, 11]) if (hash(x, z, 64) < 0.75) set(x, y, z, MOSSY);
  for (let z = -10; z <= 10; z++) for (const x of [-13, 13]) if (hash(x, z, 64) < 0.75) set(x, y, z, MOSSY);
  box(-12, P, -10, 12, P, 10, DPLANK);
  // the grate over the great cauldron: its light and its steam come up through the floor
  disc(0, P, 0, 4.5, (x, z, d) => set(x, P, z, d <= 3.3 ? GRATE : PBS));
  for (const [x, z] of [[2, 2], [-2, 2], [2, -2], [-2, -2], [0, 0]]) set(x, P + 10, z, SPORE);
  // the door to the south; windows, frame and porch come with facades()
  box(0, y, 11, 0, y + 1, 11, AIR); set(0, y, 11, DOOR[S][0]); set(0, y + 1, 11, DOOR[S][1]);
  set(0, y + 2, 11, LOGX);
  // the brewing bench along the north wall, barrels and cauldrons beside it
  box(-10, y, -10, -4, y, -10, TILES);
  for (const x of [-10, -8, -6, -4]) set(x, y + 1, -10, BREW);
  for (const x of [-9, -5]) set(x, y + 1, -10, CANDLE);
  box(4, y, -10, 9, y + 1, -10, BARREL); set(9, y + 2, -10, BARREL); set(6, y + 2, -10, PCANDLE);
  set(5, y, -8, CAULDRON); set(8, y, -8, CAULDRON); set(2, y, -10, CAULDRON);
  // the hearth in the west wall
  box(-12, y, -2, -12, y + 3, -2, DBRICK); box(-12, y, 2, -12, y + 3, 2, DBRICK); box(-12, y + 3, -2, -12, y + 4, 2, DBRICK);
  box(-13, y, -1, -13, y + 2, 1, COBDEEP); set(-12, y, 0, CAMPFIRE); set(-12, y, -1, LOGZ);
  set(-12, y + 5, -2, CANDLE); set(-12, y + 5, 2, CANDLE);
  // a table, shelves of bottles, things in the corners
  box(-7, y, 5, -5, y, 6, DSLAB_T); set(-6, y + 1, 5, CANDLE); set(-8, y, 5, STAIRS.spruce[W]); set(-4, y, 6, STAIRS.spruce[E]);
  box(-11, y, 10, -9, y + 2, 10, CBOOKS); box(8, y, 10, 10, y + 2, 10, CBOOKS); box(-3, y + 1, 10, -2, y + 3, 10, CBOOKS); box(2, y + 1, 10, 3, y + 3, 10, CBOOKS);
  set(-11, y, 8, BARREL); set(-11, y + 1, 8, HAY); set(-11, y, -9, HAY); set(-12, y, -9, BARREL);
  for (const [x, z] of [[-6, -5], [6, 5], [-6, 9 - 2], [3, -5]]) hang(x, P + 10, z, 1 + Math.floor(hash(x, z, 65) * 2), LANT_H);
  for (let x = -12; x <= 9; x++) for (let z = -10; z <= 10; z++) { // roots and herbs hang from the ceiling, webs in the corners
    const r = hash(x, z, 66);
    if (r < 0.1 && Math.hypot(x, z) > 3) set(x, P + 10, z, HROOTS);
  }
  for (const [x, z] of [[-12, -10], [9, -10], [-12, 10], [10, 10]]) { set(x, P + 10, z, WEB); set(x, P + 9, z, WEB); }
  // the stair to the library: along the east wall, rising to the south
  for (let i = 0; i <= 10; i++) {
    for (const x of [11, 12]) { set(x, y + i, -9 + i, STAIRS.spruce[S]); if (i) box(x, y, -9 + i, x, y + i - 1, -9 + i, i > 3 ? BOOKS : PLANK); }
  }
}

// --- second storey: the library --------------------------------------------------------------------------------------------

function library(box, set, hang) {
  const f = P + 11, y = P + 12, top = P + 23, gal = P + 17;
  for (let z = -13; z <= 13; z += 4) box(-16, P + 10, z, 9, P + 10, z, LOGX);        // the beams of the overhang; inside they are the brew room's ceiling
  for (let z = -13; z <= 13; z++) if ((z + 13) % 4) for (const x of [-16, -15, -14]) set(x, P + 10, z, x === -16 ? STAIRS_UP.dark[E] : AIR);
  box(-16, f, -13, 13, f, 13, DPLANK);
  box(11, f, -4, 12, f, 1, AIR);                                                     // where the stair comes up
  for (const x of [11, 12]) set(x, f, 1, STAIRS.spruce[S]);                          // its last step lies in the floor
  walls(box, set, -16, -13, 13, 13, y, top, DPLANK);
  box(-16, gal, -13, 13, gal, 13, LOGX); for (const x of [-16, 13]) box(x, gal, -12, x, gal, 12, LOGZ); // a belt of beams at the gallery
  box(-15, gal, -12, 12, gal, 12, AIR);
  // the gallery: north, west and east; shelves on both levels, a railing
  box(-15, gal, -12, 12, gal, -10, PLANK); box(-15, gal, -12, -13, gal, 12, PLANK); box(10, gal, -12, 12, gal, 12, PLANK);
  box(-12, gal + 1, -10, 9, gal + 1, -10, FENCE); box(-13, gal + 1, -9, -13, gal + 1, 12, FENCE); box(10, gal + 1, -9, 10, gal + 1, 12, FENCE);
  set(-13, gal + 1, 1, AIR);                                                         // here the little stair arrives
  for (const [a0, a1, zz] of [[-15, 12, -12]]) { box(a0, y, zz, a1, gal - 1, zz, BOOKS); box(a0, gal + 1, zz, a1, gal + 4, zz, BOOKS); }
  for (const x of [-15, 12]) for (let z = -11; z <= 12; z++) {
    if (x === 12 && z >= -6 && z <= 3) continue;                                     // the stair from below
    if (z >= -6 && z <= -4 || z >= 4 && z <= 6) { box(x, gal + 1, z, x, gal + 4, z, BOOKS); continue; } // a window below: shelves only above
    box(x, y, z, x, gal - 1, z, hash(x, z, 67) < 0.15 ? CBOOKS : BOOKS); box(x, gal + 1, z, x, gal + 4, z, BOOKS);
  }
  for (let x = -15; x <= 12; x++) for (const z of [-12]) if (hash(x, z, 68) < 0.2) set(x, gal + 5, z, hash(x, 1, 68) < 0.5 ? CANDLE : PCANDLE);
  // the eye: a round window in the south wall, lit from behind
  for (let dx = -5; dx <= 5; dx++) for (let dy = -5; dy <= 5; dy++) {
    const d = Math.hypot(dx, dy * 1.15), x = -2 + dx, yy = P + 18 + dy;
    if (d > 4.7) continue;
    if (d > 3.6) { set(x, yy, 13, PURPUR); continue; }
    set(x, yy, 13, dx === 0 && Math.abs(dy) <= 2 ? BLACK : d < 1.8 ? GL.magenta : GL.purple);
    set(x, yy, 12, dx === 0 && Math.abs(dy) <= 2 ? BLACK : FROG_P);
  }
  for (const dx of [-5, 5]) { set(-2 + dx, P + 18, 14, STAIRS_UP.dark[N]); }
  for (let x = -6; x <= 2; x++) set(x, P + 23, 14, x % 2 ? STAIRS_UP.dark[N] : AIR);
  // the little stair up to the gallery, on the west side
  for (let i = 0; i <= 5; i++) { set(-12, y + i, 6 - i, STAIRS.dark[N]); if (i) box(-12, y, 6 - i, -12, y + i - 1, 6 - i, BOOKS); }
  // the middle: the enchanting table on a carpet, lecterns, a desk - and candles floating in the air
  for (let x = -6; x <= 2; x++) for (let z = -3; z <= 3; z++) set(x, y, z, CARPET);
  set(-2, y, 0, ENCHANT); set(-6, y, 0, LECTERN); set(2, y, 0, LECTERN); set(-2, y, -4, LECTERN);
  box(3, y, 7, 6, y, 8, DSLAB_T); set(4, y + 1, 7, CANDLE); set(6, y + 1, 8, PCANDLE); set(7, y, 7, STAIRS.dark[E]);
  box(-10, y, 9, -9, y + 1, 10, BOOKS); set(-9, y + 2, 10, PCANDLE); set(-8, y, 10, CHEST);
  for (let x = -9; x <= 7; x++) for (let z = -7; z <= 10; z++) {
    const r = hash(x, z, 69);
    if (r < 0.06 && !(x === -12)) hang(x, top, z, 1 + Math.floor(hash(x, z, 70) * 6), r < 0.03 ? LANT_H : SOUL_H);
  }
  for (const [x, z] of [[-15, 12], [12, 12], [-12, 12], [9, 12]]) set(x, top, z, WEB);
  // railing around the hole of the stair from below
  box(10, y, -5, 10, y, 1, FENCE); box(11, y, -5, 12, y, -5, FENCE);
  // the stair to the observatory: from the north gallery, rising to the east
  box(-2, gal, -9, -1, gal, -9, PLANK); box(-2, gal + 1, -10, -1, gal + 1, -10, AIR);
  for (let i = 0; i <= 6; i++) { set(i, gal + 1 + i, -9, STAIRS.dark[E]); set(i, gal + i, -9, DPLANK); }
}

// --- third storey: the observatory -----------------------------------------------------------------------------------------

function observatory(box, set, hang) {
  const f = P + 24, y = P + 25, top = P + 33;
  box(-16, f, -13, -12, f, 13, TILES);                                               // the ceiling of the part of the library that sticks out; its roof comes with facades()
  for (let z = -12; z <= 12; z += 4) box(13, f - 1, z, 17, f - 1, z, LOGX);          // the beams of the overhang to the east
  box(-11, f, -13, 17, f, 13, DPLANK);
  walls(box, set, -11, -12, 17, 12, y, top, PLANK);
  box(0, f, -9, 5, f, -9, AIR); set(6, f, -9, STAIRS.dark[E]);                       // the stair from the gallery comes up here
  box(-1, y, -8, 5, y, -8, FENCE); set(-1, y, -9, FENCE);
  box(-11, P + 34, -12, 17, P + 34, 12, DPLANK);
  // the star ceiling
  for (let x = -10; x <= 16; x++) for (let z = -11; z <= 11; z++) { const r = hash(x, z, 72); set(x, P + 34, z, r < 0.05 ? FROG_P : r < 0.09 ? SEA : r < 0.14 ? AMETHYST : BLACK); }
  // the crystal ball
  box(2, y, -1, 4, y, 1, PBS); set(3, y + 1, 0, PBS);
  box(2, y + 2, -1, 4, y + 4, 1, GL.light_blue); set(3, y + 3, 0, FROG_P);
  for (const [x, z] of [[1, -2], [5, -2], [1, 2], [5, 2]]) set(x, y, z, PCANDLE);
  for (let x = -1; x <= 7; x++) for (let z = -4; z <= 4; z++) if (Math.hypot(x - 3, z) > 2.2 && Math.hypot(x - 3, z) < 4.6) set(x, y, z, CARPET);
  // star charts, books, a chest
  box(-10, y, -11, -8, y, -11, CARTO); set(-9, y + 1, -11, CANDLE); box(-10, y, -5, -10, y + 2, 3, BOOKS); set(-10, y + 3, -1, PCANDLE);
  set(14, y, -11, CHEST); set(15, y, -11, BARREL); set(16, y, 10, HAY); set(16, y, 11, BARREL);
  for (const [x, z] of [[-6, -6], [10, -6], [-6, 6], [12, 6]]) hang(x, top, z, 2, SOUL_H);
  // the balcony to the east, with the telescope
  box(17, y, -1, 17, y + 3, 1, AIR); set(17, y + 4, 0, LOGZ);
  box(18, f, -5, 22, f, 5, DPLANK);
  for (let z = -5; z <= 5; z++) set(22, y, z, FENCE);
  for (let x = 18; x <= 22; x++) { set(x, y, -5, FENCE); set(x, y, 5, FENCE); }
  for (const z of [-5, 5]) { set(20, f - 1, z, STAIRS_UP.dark[W]); set(19, f - 2, z, STAIRS_UP.dark[W]); set(18, f - 2, z, LOGX); }
  set(20, y, 3, BARREL); set(20, y + 1, 3, CANDLE);                                  // the telescope stands in the hat now, see telescope()
  set(19, y, -3, BARREL); set(19, y + 1, -3, PUMPKIN);
  // the stair into the hat: along the south wall, rising to the west
  for (let i = 0; i <= 10; i++) { set(6 - i, y + i, 11, STAIRS.spruce[W]); if (i) box(6 - i, y, 11, 6 - i, y + i - 1, 11, i > 2 ? BOOKS : PLANK); }
  box(-2, P + 34, 11, 1, P + 34, 11, AIR);
}

function chimney(box, set) {
  const stone = (x, y, z) => { const r = hash(x + y * 3, z, 73); return r < 0.3 ? MOSSY : r < 0.6 ? DBRICK : COBDEEP; };
  const part = (x0, z0, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x0 + 2; x++) for (let z = z0; z <= z0 + 2; z++) set(x, y, z, stone(x, y, z)); };
  box(-16, P + 1, -1, -14, P + 5, 1, DBRICK); box(-16, P + 6, -1, -15, P + 7, 1, COBDEEP);   // the back of the hearth, outside the wall
  part(-19, -1, P - 2, P + 13);
  part(-19, 0, P + 14, P + 26);                                                      // it bends a little ...
  part(-18, 0, P + 27, P + 43);                                                      // ... and a little more, through the brim of the hat
  for (const [x, z] of [[-18, 0], [-16, 0], [-18, 2], [-16, 2]]) set(x, P + 44, z, COBDEEP);
  set(-17, P + 44, 1, CAMPFIRE); set(-17, P + 43, 1, HAY);
  set(-19, P - 3, 0, STAIRS_UP.dark[E]); set(-18, P - 3, 0, LOGX);
}

// --- the hat, and the chamber in it ------------------------------------------------------------------------------------------

function hat(box, set, disc, hang) {
  const { cx, cz, y: by, kh } = HAT;
  disc(cx, by, cz, 27.5, (x, z, d) => { // the brim: wavy at the edge, hanging down a little
    if (d > brimEdge(x, z)) return;
    if (x <= -16 && x >= -18 && z >= 0 && z <= 2) return;                             // the chimney goes through
    const yy = by - brimDroop(d);
    set(x, yy, z, d < 15.5 ? DPLANK : d > brimEdge(x, z) - 1.3 ? CSLAB_B : Math.floor(d) % 5 === 0 ? PURP_T : PURP_C); // the hem runs out thin
    if (d > 20 && hash(x, z, 75) < 0.02) set(x, yy - 1, z, WEB);
  });
  // The brim hangs down in steps of a block. Seen in the game: between two steps one looks straight through. On the
  // first block of every lower step lies a stair that rises to the higher one, and the thin hem is whole there.
  const brimY = (x, z) => { const d = Math.hypot(x - cx, z - cz); return d <= 27.5 && d <= brimEdge(x, z) ? by - brimDroop(d) : null; };
  disc(cx, by, cz, 27.5, (x, z, d) => {
    const yy = brimY(x, z);
    if (yy === null || yy === by || (x <= -16 && x >= -19 && z >= -1 && z <= 3)) return;
    const sides = [[1, 0, E], [-1, 0, W], [0, 1, S], [0, -1, N]].sort((p, q) => (q[0] * (cx - x) + q[1] * (cz - z)) - (p[0] * (cx - x) + p[1] * (cz - z)));
    for (const [dx, dz, dir] of sides) {
      if (brimY(x + dx, z + dz) !== yy + 1) continue;
      if (d > brimEdge(x, z) - 1.3) set(x, yy, z, CPLANK);
      set(x, yy + 1, z, STAIRS.crimson[dir]);
      break;
    }
  });
  box(-3, by, 11, 1, by, 11, AIR);                                                   // where the stair from the observatory arrives
  set(-4, by, 11, STAIRS.spruce[W]);
  for (let k = 0; k <= kh; k++) {
    const r = hatR(k), c = hatC(k);
    for (let x = Math.floor(c - r); x <= Math.ceil(c + r); x++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
      const bl = hatAt(x, k, z);
      if (bl) set(x, by + 1 + k, z, bl);
    }
  }
  // the tip hangs over, a lantern dangles from it
  const tx = Math.round(hatC(kh)), ty = by + 1 + kh;
  for (const [dx, dy] of [[1, 0], [2, -1], [3, -1], [3, -2], [3, -3]]) set(tx + dx, ty + dy, cz, PURP_T);
  set(tx + 3, ty - 4, cz, CHAIN); set(tx + 3, ty - 5, cz, SOUL_H);
  // the buckle of the band, around the door that opens onto the brim
  const zs = Math.ceil(hatR(0));
  for (let k = 0; k <= 4; k++) for (let dx = -3; dx <= 3; dx++) for (let z = zs - 4; z <= zs + 1; z++) {
    if (!hatAt(cx + dx, k, z)) continue;
    if (Math.abs(dx) <= 1 && k <= 2) set(cx + dx, by + 1 + k, z, AIR);
    else if (Math.abs(dx) === 3 || k === 4 || (Math.abs(dx) === 2 && k <= 3)) set(cx + dx, by + 1 + k, z, GOLD);
  }
  // the chamber: a dais with the throne to the north
  const y = by + 1;
  box(cx - 3, y, cz - 13, cx + 3, y, cz - 9, PURPUR); box(cx - 2, y + 1, cz - 13, cx + 2, y + 1, cz - 11, PURPUR);
  box(cx - 1, y + 2, cz - 13, cx + 1, y + 5, cz - 13, PBS); set(cx, y + 6, cz - 13, AMETHYST); set(cx, y + 7, cz - 13, CLUSTER);
  set(cx, y + 2, cz - 12, STAIRS.dark[N]); set(cx - 1, y + 2, cz - 12, PBS); set(cx + 1, y + 2, cz - 12, PBS);
  for (const dx of [-3, 3]) { set(cx + dx, y + 1, cz - 9, PCANDLE); set(cx + dx, y + 1, cz - 12, AMETHYST); set(cx + dx, y + 2, cz - 12, CLUSTER); }
  for (let z = cz - 8; z <= cz + 9; z++) for (let dx = -1; dx <= 1; dx++) set(cx + dx, y, z, CARPET);
  // the chests with the hats, the cats' basket, a desk, shelves along the wall
  box(cx - 11, y, cz - 4, cx - 11, y, cz - 2, CHEST); set(cx - 11, y + 1, cz - 3, CHEST); set(cx - 10, y, cz - 6, BARREL);
  box(cx + 8, y, cz + 5, cx + 10, y, cz + 7, DSLAB_B); set(cx + 9, y, cz + 6, HAY); set(cx + 9, y + 1, cz + 6, CARPET);
  box(cx + 9, y, cz - 6, cx + 11, y, cz - 5, DSLAB_T); set(cx + 10, y + 1, cz - 6, CANDLE); set(cx + 11, y + 1, cz - 5, BREW);
  for (const [x, z] of [[-9, -8], [-11, 2], [-8, 8], [9, -9], [12, 1]]) { box(cx + x, y, cz + z, cx + x, y + 2, cz + z, BOOKS); set(cx + x, y + 3, cz + z, PCANDLE); }
  box(-4, y, 10, 2, y, 10, FENCE); set(2, y, 11, FENCE);                             // railing at the stair
  // the chandelier: a chain down from where the hat closes, a cross of beams, lanterns
  let kTop = 8; while (kTop < kh && !hatAt(cx, kTop, cz)) kTop++;
  for (let yy = y + kTop - 1; yy > y + 9; yy--) set(cx, yy, cz, CHAIN);
  for (let d = -3; d <= 3; d++) { set(cx + d, y + 9, cz, DFENCE); set(cx, y + 9, cz + d, DFENCE); }
  for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) set(cx + dx, y + 8, cz + dz, LANT_H);
  set(cx, y + 8, cz, SOUL_H);
  for (const [dx, dz, k] of [[6, 4, 14], [-4, -5, 12], [5, -6, 16], [-5, 5, 13]]) { let t = k; while (t < kh && !hatAt(cx + dx, t, cz + dz)) t++; if (t > k + 2) hang(cx + dx, y + t - 1, cz + dz, t - k, SOUL_H); }
}
// --- the small things: what makes each room the room of a witch -------------------------------------------------------------
// Painted last, so nothing of it is cut away again. Nothing here stands in a way: the test walks every storey.

function details(box, set, hang) {
  // deck: carved pumpkins look out from the railing towards whoever comes along the boardwalk
  for (const x of [-14, 3, 14]) set(x, P + 2, 18, JACK[S]);
  // brew room: the shelf of ingredients, candles around the grate, a broom in the corner
  let y = P + 1;
  box(12, y, 4, 12, y + 1, 9, BARREL); set(12, y + 2, 5, RSHROOM); set(12, y + 2, 7, BSHROOM); set(12, y + 2, 9, CANDLE);
  for (const [x, z] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) set(x, y, z, PCANDLE);
  box(-11, y, 4, -11, y + 1, 4, FENCE); set(-11, y + 2, 4, HAY);
  set(-7, y + 1, -10, RSHROOM);
  // library: two rows of free shelves make an aisle, books float on chains above the enchanting table, lamps by the eye
  y = P + 12;
  const top = P + 23;
  for (const z of [-7, -4]) {
    for (let x = 4; x <= 8; x++) box(x, y, z, x, y + 2, z, hash(x, z, 80) < 0.3 ? CBOOKS : BOOKS);
    set(4, y + 3, z, CANDLE); set(8, y + 3, z, PCANDLE);
  }
  hang(-5, top, -2, 5, CBOOKS); hang(1, top, 2, 6, CBOOKS); hang(-2, top, 3, 4, AMETHYST); hang(-4, top, 2, 7, BOOKS);
  for (const x of [-8, 4]) { box(x, y, 11, x, y + 1, 11, DFENCE); set(x, y + 2, 11, FROG_P); }
  set(-8, y, -8, BOOKS); set(-7, y, -8, CBOOKS); set(-8, y + 1, -8, CANDLE);
  // observatory: the planets hang around the crystal ball
  const oTop = P + 33;
  for (const [x, z, len, planet] of [[-2, 0, 4, FROG_G], [8, 1, 3, FROG_O], [3, -5, 5, AMETHYST], [3, 5, 2, SEA], [7, -4, 4, COPPER], [-1, 4, 3, PURPUR], [0, -3, 2, GOLD]]) hang(x, oTop, z, len, planet);
  // chamber: candles along the carpet to the throne (the bed stands on its loft, see rooms())
  y = HAT.y + 1;
  const { cx, cz } = HAT;
  for (const z of [-6, -2, 2, 6]) for (const dx of [-2, 2]) set(cx + dx, y, cz + z, dx < 0 ? PCANDLE : CANDLE);
  // brew room, seen in the game: too much bare floor. Four posts carry the ceiling around the grate, a ring of carpet
  // lies around it, a second work table stands in the south-east, crates in the south-west.
  y = P + 1;
  for (const [x, z] of [[7, 7], [-7, 7], [7, -7], [-7, -7]]) { box(x, y, z, x, P + 9, z, LOGY); set(x - Math.sign(x), P + 9, z, STAIRS_UP.dark[x > 0 ? E : W]); set(x, P + 9, z - Math.sign(z), STAIRS_UP.dark[z > 0 ? S : N]); }
  for (let x = -7; x <= 7; x++) for (let z = -7; z <= 7; z++) { const d = Math.hypot(x, z); if (d > 5.4 && d < 6.6) set(x, y, z, CARPET); }
  box(3, y, 8, 6, y, 9, DSLAB_T); set(3, y + 1, 9, BREW); set(5, y + 1, 8, CANDLE); set(6, y + 1, 9, RSHROOM); set(2, y, 8, STAIRS.spruce[W]);
  set(-9, y, 8, BARREL); set(-9, y + 1, 8, PUMPKIN); set(-8, y, 9, HAY); set(-9, y, 9, BARREL);
  // lights outside, so the hut glows in the fog: under the overhangs, around the band of the hat, and all along the
  // rim of the brim, where they dangle on chains
  for (const [x, z] of [[16, -6], [16, 6], [15, -10], [15, 10]]) set(x, P + 23, z, LANT_H);
  for (let k = 0; k < 8; k++) {
    const a = (22.5 + 45 * k) * Math.PI / 180, r = hatR(0) + 1.4;
    set(Math.round(cx + r * Math.cos(a)), HAT.y + 1, Math.round(cz + r * Math.sin(a)), LANT);
  }
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.2, px = Math.round(cx + 21.5 * Math.cos(a)), pz = Math.round(cz + 21.5 * Math.sin(a));
    if (px <= -15 && pz >= -1 && pz <= 3) continue;                                  // the chimney
    const yy = HAT.y - brimDroop(Math.hypot(px - cx, pz - cz));
    set(px, yy, pz, PURP_C); set(px, yy - 1, pz, CHAIN); if (k % 2) set(px, yy - 2, pz, CHAIN);
    set(px, yy - 2 - (k % 2), pz, k % 2 ? SOUL_H : LANT_H);
  }
}
// --- the facades: a timber frame in three planes on every wall (steps H1 and H2a) ------------------------------------------
// Posts, beams, shutters, sills and hoods stand one block in front of a wall (depth 1), the panels between them lie in
// the wall (depth 0), and the glass of a window sits one block further in (depth -1) wherever nothing stands inside.
// A wall is described along its own run: a = the coordinate along it, depth = how far out of the wall.

/** Where the chimney and the back of the hearth are: nothing of a frame or a roof may be painted into them. */
function chimneyAt(x, y, z) {
  if (x >= -19 && x <= -17 && z >= -1 && z <= 1 && y <= P + 13) return true;
  if (x >= -19 && x <= -17 && z >= 0 && z <= 2 && y >= P + 14 && y <= P + 26) return true;
  if (x >= -18 && x <= -16 && z >= 0 && z <= 2 && y >= P + 27) return true;
  return x >= -16 && x <= -14 && z >= -1 && z <= 1 && y <= P + 7;
}

const TONES = {
  // the brew room: spruce, with a course of stone at the foot
  1: (r, low) => (low === 0 ? (r < 0.6 ? MOSSY : COBDEEP) : r < 0.5 + low * 0.02 ? PLANK : r < 0.82 ? STRIP : DPLANK),
  // the library: dark oak
  2: (r) => (r < 0.58 ? DPLANK : r < 0.84 ? STRIPD : PLANK),
  // the observatory: spruce and pale trunks
  3: (r) => (r < 0.45 ? PLANK : r < 0.85 ? STRIP : DPLANK),
};

function facade(set, o) {
  const alongX = o.axis === "x";
  const OUT = alongX ? (o.out > 0 ? S : N) : (o.out > 0 ? E : W), IN = OUT ^ 1;
  const BEAM = alongX ? LOGX : LOGZ;
  const st = (a, y, depth, bl) => {
    const x = alongX ? a : o.w + o.out * depth, z = alongX ? o.w + o.out * depth : a;
    if (!chimneyAt(x, y, z)) set(x, y, z, bl);
  };
  const keep = o.keep ?? (() => false), bare = o.bare ?? (() => false);
  const wins = o.wins ?? [];
  // the panels
  for (let a = o.a0 + 1; a < o.a1; a++) for (let y = o.y0; y < o.top; y++) {
    if (keep(a, y)) continue;
    st(a, y, 0, TONES[o.tone](hash(a * 7 + y + o.w * 13, y * 3 - a + o.out, 90), y - o.y0));
  }
  // braces in the panels that have neither a window nor a door
  o.posts.forEach((p0, i) => {
    const p1 = o.posts[i + 1];
    if (p1 === undefined || p1 - p0 < 4 || keep((p0 + p1) >> 1, o.y0 + 3)) return;
    if (wins.some((w) => w.a1 >= p0 && w.a0 <= p1)) return;
    const dir = p0 + p1 < 0 ? 1 : -1, a = dir > 0 ? p0 + 1 : p1 - 1, yb = o.y0 + 1 + (o.top - o.y0 > 10 && i % 2 ? 3 : 1);
    for (let k = 0; k < 3; k++) { st(a + dir * k, yb + k, 0, LOGY); st(a + dir * k, yb + 6 - k, 0, LOGY); }
  });
  // the frame in front: sill beam, posts, a belt where a storey has one, the beam on top
  for (let a = o.a0; a <= o.a1; a++) {
    if (!bare(a, o.y0)) st(a, o.y0, 1, BEAM);
    if (o.belt && !bare(a, o.belt)) st(a, o.belt, 1, BEAM);
    st(a, o.top, 1, BEAM);
    if (o.top2) st(a, o.top + 1, 1, BEAM);
  }
  for (const a of o.posts) {
    for (let y = o.y0; y < o.top; y++) if (!bare(a, y)) st(a, y, 1, LOGY);
    if (o.overhang) st(a, o.top, 2, STAIRS_UP.dark[IN]);                              // brackets under the storey above
  }
  for (const a of o.lamps ?? []) st(a, o.top, 2, LANT_H);
  // the windows
  for (const w of wins) {
    const am = (w.a0 + w.a1) >> 1, g = w.deep ? -1 : 0;
    if (w.deep) {
      for (let a = w.a0; a <= w.a1; a++) for (let y = w.y0; y <= w.y1; y++) st(a, y, 0, AIR);
      for (let y = w.y0 - 1; y <= w.y1 + 1; y++) { st(w.a0 - 1, y, -1, LOGY); st(w.a1 + 1, y, -1, LOGY); }
      for (let a = w.a0; a <= w.a1; a++) { st(a, w.y0 - 1, -1, DPLANK); st(a, w.y1 + 1, -1, DPLANK); }
    }
    for (let a = w.a0; a <= w.a1; a++) for (let y = w.y0; y <= w.y1; y++) st(a, y, g, w.glass);
    if (w.lamp) st(am, w.y1 + 1, g, w.lamp);                                          // above the glass, behind the hood
    for (let a = w.a0 - 1; a <= w.a1 + 1; a++) st(a, w.y1 + 1, 1, STAIRS.crimson[IN]); // the hood
    for (let a = w.a0; a <= w.a1; a++) st(a, w.y0 - 1, 1, STAIRS_UP.dark[IN]);         // the sill
    if (w.shutters !== false) {
      for (let y = w.y0; y <= w.y1; y++) { st(w.a0 - 1, y, 1, CTRAP[IN]); st(w.a1 + 1, y, 1, CTRAP[IN]); }
    }
    if (w.deco) { st(w.a0, w.y0, 1, w.deco > 1 ? CARVED[OUT] : JACK[OUT]); st(w.a1, w.y0, 1, w.deco > 1 ? PCANDLE : CANDLE); }
  }
}

function facades(box, set) {
  const lime = (a0, a1, y0, y1, more) => ({ a0, a1, y0, y1, glass: GL.lime, lamp: FROG_G, deep: true, ...more });
  const purple = (a0, a1, y0, y1, more) => ({ a0, a1, y0, y1, glass: GL.purple, lamp: FROG_P, deep: true, ...more });
  const orange = (a0, a1, y0, y1, more) => ({ a0, a1, y0, y1, glass: GL.orange, lamp: FROG_O, deep: true, ...more });
  const st = (x, y, z, bl) => { if (!chimneyAt(x, y, z)) set(x, y, z, bl); };

  // ---- the brew room: x -13..13, z -11..11 ---------------------------------------------------------------------------------
  let y0 = P + 1, top = P + 10;
  const NS1 = [-13, -9, -3, 3, 9, 13], WE1 = [-11, -9, -3, 3, 9, 11];
  facade(set, { axis: "x", w: 11, out: 1, a0: -13, a1: 13, y0, top, tone: 1, posts: NS1, overhang: true, lamps: [-11, -6, 6, 11],
    keep: (a, y) => a === 0 && y <= P + 3, bare: (a, y) => Math.abs(a) <= 2 && y === y0,
    wins: [lime(-7, -5, P + 4, P + 7, { deco: 1 }), lime(5, 7, P + 4, P + 7, { deco: 2 })] });
  facade(set, { axis: "x", w: -11, out: -1, a0: -13, a1: 13, y0, top, tone: 1, posts: NS1, overhang: true, lamps: [-11, 0, 11],
    wins: [lime(-7, -5, P + 6, P + 8), lime(5, 7, P + 6, P + 8, { deco: 1 })] });
  facade(set, { axis: "z", w: -13, out: -1, a0: -11, a1: 11, y0, top, tone: 1, posts: WE1, overhang: true, lamps: [-6, 6],
    keep: (a, y) => Math.abs(a) <= 2 && y <= P + 7, bare: (a, y) => Math.abs(a) <= 2 && y <= P + 7,
    wins: [lime(-7, -5, P + 4, P + 7, { deco: 2 }), lime(5, 7, P + 5, P + 8)] });
  facade(set, { axis: "z", w: 13, out: 1, a0: -11, a1: 11, y0, top, tone: 1, posts: WE1,
    wins: [lime(5, 7, P + 4, P + 7, { deco: 1 }),                                     // south of the stair inside
      { a0: -7, a1: -7, y0: P + 5, y1: P + 6, glass: GL.lime, shutters: false },      // two slits that climb with the stair
      { a0: -5, a1: -5, y0: P + 7, y1: P + 8, glass: GL.lime, shutters: false }] });
  for (const x of [-14, 14]) for (const z of [-12, 12]) box(x, y0, z, x, top, z, WOOD);
  // the porch: a roof of crimson on two posts over the door
  for (let x = -3; x <= 3; x++) { set(x, P + 5, 12, CPLANK); set(x, P + 5, 13, STAIRS.crimson[N]); set(x, P + 4, 14, STAIRS.crimson[N]); }
  for (const x of [-3, 3]) { box(x, P + 1, 14, x, P + 3, 14, DFENCE); set(x, P + 1, 13, JACK[S]); }
  set(0, P + 4, 13, LANT_H);

  // ---- the library: x -16..13, z -13..13 ------------------------------------------------------------------------------------
  y0 = P + 12; top = P + 23;
  const eye = (a, y) => Math.abs(a + 2) <= 5 && Math.abs(y - (P + 18)) <= 5;
  facade(set, { axis: "x", w: 13, out: 1, a0: -16, a1: 13, y0, top, tone: 2, belt: P + 17, posts: [-16, -12, -8, 4, 9, 13],
    keep: eye, bare: (a, y) => a > -8 && a < 4 && y > y0,
    wins: [purple(-14, -14, P + 13, P + 15), purple(11, 11, P + 14, P + 16)] });
  facade(set, { axis: "x", w: -13, out: -1, a0: -16, a1: 13, y0, top, tone: 2, belt: P + 17, posts: [-16, -11, -6, -1, 4, 9, 13],
    wins: [-9, -4, 6].map((a) => ({ a0: a, a1: a + 1, y0: P + 21, y1: P + 21, glass: GL.purple, shutters: false })) }); // shelves inside: only hatches
  facade(set, { axis: "z", w: -16, out: -1, a0: -13, a1: 13, y0, top, tone: 2, belt: P + 17, posts: [-13, -8, -2, 2, 8, 13],
    wins: [purple(-6, -4, P + 14, P + 16), purple(4, 6, P + 14, P + 16)] });
  facade(set, { axis: "z", w: 13, out: 1, a0: -13, a1: 13, y0, top, tone: 2, belt: P + 17, posts: [-13, -8, -2, 2, 8, 13], overhang: true,
    wins: [{ a0: -6, a1: -4, y0: P + 14, y1: P + 16, glass: GL.purple, lamp: FROG_P }] }); // over the stair from below: glass stays in the wall; further south the store oriel
  for (const x of [-17, 14]) for (const z of [-14, 14]) box(x, y0, z, x, top, z, WOOD);
  // a skirt of crimson around the foot of the storey; to the east, where nothing juts out, a second course below it
  for (let x = -17; x <= 14; x++) { st(x, P + 11, 14, x === -17 || x === 14 ? CPLANK : STAIRS.crimson[N]); st(x, P + 11, -14, x === -17 || x === 14 ? CPLANK : STAIRS.crimson[S]); }
  for (let z = -13; z <= 13; z++) { st(-17, P + 11, z, STAIRS.crimson[E]); st(14, P + 11, z, STAIRS.crimson[W]); st(15, P + 10, z, STAIRS.crimson[W]); }

  // ---- the observatory: x -11..17, z -12..12 -------------------------------------------------------------------------------
  y0 = P + 25; top = P + 33;
  facade(set, { axis: "x", w: 12, out: 1, a0: -11, a1: 17, y0, top, tone: 3, top2: true, posts: [-11, -4, 2, 8, 15, 17],
    wins: [orange(-9, -6, P + 27, P + 30), orange(10, 13, P + 28, P + 31)] });
  facade(set, { axis: "x", w: -12, out: -1, a0: -11, a1: 17, y0, top, tone: 3, top2: true, posts: [-11, -6, 0, 3, 10, 14, 17],
    wins: [orange(-4, -2, P + 27, P + 30), orange(5, 8, P + 27, P + 30)] });
  facade(set, { axis: "z", w: -11, out: -1, a0: -12, a1: 12, y0, top, tone: 3, top2: true, posts: [-12, -8, -1, 2, 9, 12],
    wins: [{ a0: -6, a1: -3, y0: P + 27, y1: P + 30, glass: GL.orange, lamp: FROG_O },   // books stand inside: glass in the wall
      { a0: 4, a1: 7, y0: P + 28, y1: P + 31, glass: GL.orange, lamp: FROG_O }] });
  facade(set, { axis: "z", w: 17, out: 1, a0: -12, a1: 12, y0, top, tone: 3, top2: true, posts: [-12, -7, -2, 2, 7, 12],
    keep: (a, y) => Math.abs(a) <= 1 && y <= P + 29, bare: (a, y) => Math.abs(a) <= 1 && y === y0,
    wins: [{ a0: -10, a1: -9, y0: P + 27, y1: P + 29, glass: GL.orange, lamp: FROG_O }, { a0: 9, a1: 10, y0: P + 27, y1: P + 29, glass: GL.orange, lamp: FROG_O }] });
  for (const x of [-12, 18]) for (const z of [-13, 13]) box(x, y0, z, x, top + 1, z, WOOD);
  // little roofs where the library sticks out below: a cap to the north and south ...
  for (let x = -11; x <= 14; x++) { set(x, P + 24, 14, STAIRS.crimson[N]); set(x, P + 24, -14, STAIRS.crimson[S]); }
  // ... and to the west a lean-to that falls half a block with every block
  for (let z = -14; z <= 14; z++) {
    [[-13, P + 26, 1], [-14, P + 26, 0], [-15, P + 25, 1], [-16, P + 25, 0], [-17, P + 24, 1], [-18, P + 24, 0]].forEach(([x, y, stair]) => st(x, y, z, stair ? STAIRS.crimson[E] : CSLAB_B));
    if (Math.abs(z) === 13) { set(-13, P + 25, z, DPLANK); set(-14, P + 25, z, DPLANK); }  // the gable ends
  }
  box(-16, P + 26, 0, -16, P + 26, 2, COBDEEP);                                         // the chimney's foot in the roof
  // where the observatory juts out to the east, a skirt at its foot; at the south-east corner it sags by a block
  const skirt = (x, z, bl) => { const sag = x + z >= 29; if (sag) set(x, P + 24, z, WOOD); set(x, sag ? P + 23 : P + 24, z, bl); };
  for (let x = 15; x <= 18; x++) { skirt(x, 13, x === 18 ? CPLANK : STAIRS.crimson[N]); set(x, P + 24, -13, x === 18 ? CPLANK : STAIRS.crimson[S]); }
  for (let z = -12; z <= 12; z++) if (Math.abs(z) > 5) skirt(18, z, STAIRS.crimson[W]);
  // a roof over the balcony, on the two posts of its railing
  for (let z = -6; z <= 6; z++) [[19, P + 32, 1], [20, P + 32, 0], [21, P + 31, 1], [22, P + 31, 0], [23, P + 30, 1]].forEach(([x, y, stair]) => set(x, y, z, stair ? STAIRS.crimson[W] : CSLAB_B));
  for (const z of [-5, 5]) { box(22, P + 26, z, 22, P + 30, z, FENCE); set(21, P + 30, z > 0 ? 4 : -4, LANT_H); }
}
// --- the outline: oriels, the crow loft, the stair turret, dormers, a second chimney (step H2b) -----------------------------
// Painted after the facades. Nothing here touches a floor somebody walks on, except the store oriel, which is a room.

function outline(box, set, disc) {
  // the eye bulges out of the library wall as an oriel: its glass two blocks in front, the lamps behind it, a niche inside
  const ex = -2, ey = P + 18;
  box(-8, P + 12, 14, 4, P + 12, 15, DPLANK);
  for (const x of [-8, 4]) { box(x, P + 13, 15, x, P + 23, 15, LOGY); box(x, P + 13, 14, x, P + 23, 14, STRIPD); set(x, P + 11, 15, STAIRS_UP.dark[N]); }
  for (let x = -7; x <= 3; x++) if (x % 3 === 0) set(x, P + 11, 15, STAIRS_UP.dark[N]);
  for (let x = -7; x <= 3; x++) for (let y = P + 13; y <= P + 23; y++) {
    const dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy * 1.15), pupil = dx === 0 && Math.abs(dy) <= 2;
    if (d > 4.7) { set(x, y, 15, hash(x, y, 92) < 0.6 ? DPLANK : STRIPD); set(x, y, 14, DPLANK); continue; }
    if (d > 3.6) { set(x, y, 15, PURPUR); set(x, y, 14, DPLANK); continue; }
    set(x, y, 15, pupil ? BLACK : d < 1.8 ? GL.magenta : GL.purple);
    set(x, y, 14, pupil ? BLACK : FROG_P);
    set(x, y, 13, AIR); set(x, y, 12, AIR);                                            // the niche behind the eye
  }
  for (let x = -9; x <= 5; x++) { set(x, P + 24, 15, STAIRS.crimson[N]); set(x, P + 23, 16, STAIRS.crimson[N]); }
  for (let i = 0; i <= 3; i++) for (const z of [14, 15]) {                             // a pointed gable over it
    const y = P + 25 + i, l = ex - 3 + i, r = ex + 3 - i;
    if (i === 3) { set(ex, y, z, CSLAB_B); continue; }
    set(l, y, z, STAIRS.crimson[E]); set(r, y, z, STAIRS.crimson[W]);
    for (let x = l + 1; x < r; x++) set(x, y, z, CPLANK);
  }
  // the store oriel on the east side of the library, under the overhang of the observatory: a little room of barrels
  box(14, P + 11, 3, 16, P + 11, 7, DPLANK);
  box(14, P + 12, 3, 16, P + 16, 7, DPLANK); box(14, P + 12, 4, 15, P + 16, 6, AIR);
  box(13, P + 12, 4, 13, P + 15, 6, AIR); box(12, P + 12, 4, 12, P + 16, 6, AIR);
  for (const z of [3, 7]) { box(16, P + 12, z, 16, P + 16, z, LOGY); set(16, P + 10, z, STAIRS_UP.dark[W]); }
  box(16, P + 13, 4, 16, P + 15, 6, GL.purple); set(16, P + 16, 5, FROG_P);
  for (let z = 2; z <= 8; z++) { set(14, P + 17, z, CPLANK); set(15, P + 17, z, CPLANK); set(16, P + 17, z, STAIRS.crimson[W]); set(17, P + 16, z, STAIRS.crimson[W]); }
  set(15, P + 12, 4, BARREL); set(15, P + 13, 4, BARREL); set(15, P + 12, 6, BARREL); set(15, P + 13, 6, PUMPKIN); set(14, P + 12, 6, HAY); set(15, P + 16, 5, LANT_H);
  // the crow loft on the north wall of the observatory: a box on brackets with two holes and a landing board
  box(0, P + 28, -16, 3, P + 28, -14, DPLANK);
  for (const x of [0, 3]) { set(x, P + 27, -14, STAIRS_UP.dark[S]); box(x, P + 29, -15, x, P + 30, -14, LOGY); set(x, P + 29, -16, DFENCE); }
  box(1, P + 29, -15, 2, P + 30, -15, DPLANK); set(1, P + 29, -15, AIR); set(2, P + 30, -15, AIR);
  box(1, P + 29, -14, 2, P + 30, -14, AIR); set(1, P + 29, -14, HAY);
  for (let x = -1; x <= 4; x++) { set(x, P + 31, -14, CPLANK); set(x, P + 31, -15, STAIRS.crimson[S]); set(x, P + 30, -16, x === 1 || x === 2 ? AIR : STAIRS.crimson[S]); }
  // the second chimney: thin, of brick, up the north wall and through the brim
  for (let y = P + 24; y <= P + 41; y++) for (const x of [12, 13]) for (const z of [-15, -14]) set(x, y, z, hash(x + y * 3, z, 93) < 0.45 ? COBDEEP : DBRICK);
  for (const x of [12, 13]) set(x, P + 23, -15, STAIRS_UP.dark[S]);
  set(12, P + 41, -15, HAY); set(12, P + 42, -15, CAMPFIRE); set(13, P + 42, -14, COBDEEP);
  turret(set, disc);
  for (const [ux, uz] of [[-1, 0], [1, 0], [0, -1]]) dormer(set, ux, uz);
}

/** The trunk of the spiral stair grows on above the deck: a lantern room with slits, and on it a little witch's hat. */
function turret(set, disc) {
  const { x: cx, z: cz } = SPIRAL;
  for (let y = P + 5; y <= P + 11; y++) disc(cx, y, cz, 2.3, (x, z, d) => {
    const slit = (x === cx || z === cz) && (y === P + 8 || y === P + 9);
    if (y === P + 5) set(x, y, z, d > 1.5 ? ((x - cx) && (z - cz) ? WOOD : STAIRS_UP.dark[x > cx ? W : x < cx ? E : z > cz ? N : S]) : WOOD);
    else if (d > 1.5) set(x, y, z, slit ? GL.light_blue : hash(x + y, z, 94) < 0.3 ? LOGY : WOOD);
    else set(x, y, z, y === P + 11 ? WOOD : AIR);
  });
  set(cx, P + 6, cz, WOOD); set(cx, P + 7, cz, SOUL); set(cx, P + 10, cz, SOUL_H);
  disc(cx, P + 12, cz, 4.4, (x, z, d) => set(x, P + 12, z, d > 3.3 ? CSLAB_B : PURP_C));
  for (let k = 0; k <= 8; k++) {                                                       // it leans west, towards the great hat's back
    const r = 3.1 * (1 - k / 8) + 0.45, c = cx - Math.round(2.4 * (k / 8) ** 2);
    disc(c, P + 13 + k, cz, r, (x, z) => set(x, P + 13 + k, z, k === 0 ? ORANGE : (x + z + k) % 3 ? PURP_T : PURP_C));
  }
}

/** A dormer in the hat, looking out in the direction (ux, uz): cheeks, a window of magenta glass, a little gable of crimson. */
function dormer(set, ux, uz) {
  const by = HAT.y + 1, c = hatC(4), front = Math.floor(hatR(4)) + 2;
  const at = (depth, side, k, bl) => set(Math.round(c) + ux * (front - depth) + uz * side, by + k, HAT.cz + uz * (front - depth) + ux * side, bl);
  const lo = ux > 0 ? S : ux < 0 ? N : uz < 0 ? W : E, hi = lo ^ 1;                   // stairs on the two slopes rise towards the ridge
  for (let depth = 0; depth <= 4; depth++) {
    for (let k = 4; k <= 6; k++) {
      at(depth, -2, k, DPLANK); at(depth, 2, k, DPLANK);
      for (let side = -1; side <= 1; side++) at(depth, side, k, depth === 0 ? (k === 4 || side ? DPLANK : GL.magenta) : k === 4 ? (depth === 1 && !side ? FROG_P : DPLANK) : AIR);
    }
    for (const [side, k] of [[-3, 6], [-2, 7], [-1, 8]]) { at(depth, side, k, STAIRS.crimson[lo]); at(depth, -side, k, STAIRS.crimson[hi]); }
    for (let side = -1; side <= 1; side++) at(depth, side, 7, depth === 0 ? DPLANK : CPLANK);
    at(depth, 0, 8, CPLANK);
  }
  for (const [side, k] of [[-3, 6], [-2, 7], [-1, 8]]) { at(-1, side, k, STAIRS.crimson[lo]); at(-1, -side, k, STAIRS.crimson[hi]); }
  at(-1, 0, 8, CSLAB_B);
}
// --- the rooms: halls become rooms a player fits into (step H3) --------------------------------------------------------------
// Painted after everything else of the hut. The walker of the test still has to reach every storey.

function rooms(box, set, hang) {
  // -- brew room: a herb loft along the north wall, reached from the fifth step of the stair; under it three low bays
  let y = P + 1;
  const loft = P + 5;
  box(-11, loft, -10, 9, loft, -6, PLANK); box(9, loft, -6, 10, loft, -5, PLANK);
  for (const x of [-7, 7]) set(x, loft, -7, LOGY);
  for (let x = -11; x <= 8; x++) set(x, loft + 1, -6, FENCE);
  set(9, loft + 1, -5, FENCE);
  for (const x of [-3, 3]) { box(x, y, -10, x, loft - 1, -8, PLANK); box(x, y, -7, x, loft - 1, -7, STRIP); }
  for (const x of [-9, 0, 6]) set(x, loft - 1, -8, LANT_H);
  set(-10, loft + 1, -9, HAY); set(-10, loft + 2, -9, HAY); set(-10, loft + 1, -8, HAY); set(-9, loft + 1, -9, BARREL); set(-9, loft + 2, -9, CANDLE);
  for (const x of [-2, 2]) box(x, loft + 1, -9, x, loft + 2, -9, FENCE);
  box(-2, loft + 3, -9, 2, loft + 3, -9, DSLAB_T);
  for (const x of [-1, 0, 1]) set(x, loft + 2, -9, HROOTS);
  set(6, loft + 1, -9, CAULDRON); set(8, loft + 1, -9, BARREL); set(8, loft + 2, -9, RSHROOM); set(4, loft + 1, -8, BSHROOM); set(-5, loft + 1, -8, HAY);
  hang(-5, P + 10, -8, 1, LANT_H); hang(4, P + 10, -8, 1, LANT_H);
  // the cats' corner in the south-west
  set(-11, y, 6, HAY); set(-11, y + 1, 6, CARPET); set(-10, y, 6, CARPET);
  // -- library: a second pair of shelf rows makes aisles, two reading nooks under the north gallery, a desk under the eye
  y = P + 12;
  for (const z of [-7, -4]) { for (let x = -10; x <= -6; x++) box(x, y, z, x, y + 2, z, hash(x, z, 95) < 0.3 ? CBOOKS : BOOKS); set(-10, y + 3, z, PCANDLE); set(-6, y + 3, z, CANDLE); }
  for (const x0 of [-10, 4]) {
    set(x0, y, -11, STAIRS.dark[W]); set(x0 + 1, y, -11, DSLAB_T); set(x0 + 1, y + 1, -11, CANDLE); set(x0 + 2, y, -11, STAIRS.dark[E]);
    set(x0 + 1, P + 16, -11, LANT_H); set(x0 + 1, y, -10, CARPET);
  }
  box(-3, y, 11, -1, y, 11, DSLAB_T); set(-3, y + 1, 11, CANDLE); set(-1, y + 1, 11, PCANDLE); set(-2, y, 10, STAIRS.dark[N]);
  // -- observatory: the star hall in the middle; to the east a passage to the balcony between the broom closet and the map room
  y = P + 25;
  const oTop = P + 33;
  for (const z of [-3, 3]) { box(10, y, z, 16, oTop, z, PLANK); box(9, y, z, 9, oTop, z, STRIP); box(12, y, z, 12, y + 1, z, AIR); set(12, y + 2, z, STAIRS_UP.dark[z < 0 ? S : N]); }
  box(9, y, -11, 9, oTop, -4, PLANK); box(9, y, 4, 9, oTop, 11, PLANK);
  for (const [x, z] of [[15, -5], [13, -9], [16, -8]]) { box(x, y, z, x, y + 1, z, DFENCE); set(x, y + 2, z, HAY); }   // brooms: a stick, a bundle of straw
  set(11, y, -10, BARREL); set(11, y + 1, -10, PUMPKIN); hang(13, oTop, -7, 3, LANT_H);
  set(15, y, 5, CARTO); set(15, y, 6, CARTO); set(15, y + 1, 6, CANDLE); set(11, y, 9, LECTERN); box(16, y, 4, 16, y + 2, 4, CBOOKS); set(13, y, 7, CARPET); set(14, y, 7, CARPET);
  hang(14, oTop, 8, 3, LANT_H);
  // -- the chamber in the hat: the bed stands on a loft of its own, a stair of six steps leads up
  const { cx, cz } = HAT, by = HAT.y, pl = by + 6;
  const inHat = (x, yy, z) => Math.hypot(x - hatC(yy - by - 1), z - cz) < hatR(yy - by - 1) - 1.9;
  const put = (x, yy, z, bl) => { if (inHat(x, yy, z)) set(x, yy, z, bl); };
  for (let x = cx - 11; x <= cx - 5; x++) for (let z = cz + 1; z <= cz + 7; z++) put(x, pl, z, DPLANK);
  for (const z of [cz + 1, cz + 7]) box(cx - 5, by + 1, z, cx - 5, pl - 1, z, LOGY);
  for (let i = 0; i <= 5; i++) { set(cx - 4, by + 1 + i, cz + 7 - i, STAIRS.dark[N]); if (i) box(cx - 4, by + 1, cz + 7 - i, cx - 4, by + i, cz + 7 - i, BOOKS); }
  for (let z = cz + 4; z <= cz + 7; z++) put(cx - 5, pl + 1, z, DFENCE);
  for (let x = cx - 11; x <= cx - 5; x++) put(x, pl + 1, cz + 1, DFENCE);
  for (let x = cx - 9; x <= cx - 7; x++) for (let z = cz + 3; z <= cz + 5; z++) { put(x, pl + 1, z, DSLAB_B); put(x, pl + 2, z, CARPET); }
  for (let x = cx - 9; x <= cx - 7; x++) put(x, pl + 1, cz + 6, PBS);
  put(cx - 8, pl + 2, cz + 6, PCANDLE); put(cx - 6, pl + 1, cz + 3, PCANDLE);
  put(cx - 7, pl - 1, cz + 4, LANT_H);
  box(cx - 9, by + 1, cz + 6, cx - 7, by + 1, cz + 6, CHEST); set(cx - 8, by + 2, cz + 6, CHEST); set(cx - 6, by + 1, cz + 6, BARREL);
  set(cx - 9, by + 1, cz + 3, HAY); set(cx - 9, by + 2, cz + 3, CARPET);                // the cats' second basket, under the loft
}

// --- around the hut: the lake is no longer empty (step H4) -------------------------------------------------------------------

function lakeside(box, set, disc) {
  // three islets of mud and roots, each with a dead tree
  for (const [ix, iz, lean] of [[-27, -11, 1], [27, 10, -1], [-5, -27, 1]]) {
    disc(ix, G, iz, 2.7, (x, z, d) => { box(x, G - 3, z, x, G, z, MUD); set(x, G + 1, z, d < 1.6 ? (hash(x, z, 96) < 0.5 ? MROOTS : MUD) : hash(x, z, 97) < 0.4 ? ROOTS : AIR); });
    for (let i = 0; i <= 5; i++) set(ix + (i > 3 ? lean : 0), G + 2 + i, iz, WOOD);
    set(ix + lean * 2, G + 7, iz, WOOD); set(ix - lean, G + 5, iz + 1, WOOD); set(ix - lean, G + 6, iz + 2, WOOD); set(ix + lean, G + 8, iz - 1, WOOD);
    set(ix - lean, G + 4, iz + 1, WEB);
  }
  // posts in the water with lanterns, two barrels adrift
  for (const [x, z, h] of [[-25, 9, 2], [24, -15, 3], [21, 24, 2], [-21, -24, 3], [8, 27, 2]]) { box(x, G - 4, z, x, G + h, z, LOGY); set(x, G + h + 1, z, h > 2 ? SOUL : LANT); }
  set(13, G, 25, BARREL); set(-24, G, 17, BARREL);
  // a jetty branches off the pier at the foot of the spiral stair; a boat lies moored at it
  box(-16, G + 1, 27, -12, G + 1, 27, PLANK);
  for (const x of [-16, -13]) box(x, G - 4, 26, x, G, 26, LOGY);
  set(-16, G + 2, 26, FENCE); set(-16, G + 3, 26, LANT);
  box(-17, G, 29, -14, G, 29, DSLAB_B);                                               // the hull, half in the water
  set(-18, G, 29, STAIRS.dark[W]); set(-13, G, 29, STAIRS.dark[E]);
  for (let x = -17; x <= -14; x++) { set(x, G, 28, TRAP[N]); set(x, G, 30, TRAP[S]); }
  set(-15, G + 1, 29, BARREL);
  // the great cauldron has a spout to the east; the script lets the brew drip from it into the lake
  set(9, G + 13, 0, STAIRS_UP.dark[W]); set(9, G + 12, 0, PBS);
}
// --- the great telescope: high in the hat, on a platform of its own, its tube out through the cloth towards the south -------
// A ladder leads up from the chamber. The tube is two blocks thick, of copper with rings of gold; its lens glows.

function telescope(box, set) {
  const by = HAT.y, cz = HAT.cz, py = by + 19;
  const inHat = (x, y, z) => Math.hypot(x - hatC(y - by - 1), z - cz) < hatR(y - by - 1) - 1.9;
  const put = (x, y, z, bl) => { if (inHat(x, y, z)) set(x, y, z, bl); };
  // the platform, and the ladder up to it along a post
  for (let x = -4; x <= 11; x++) for (let z = -8; z <= 8; z++) put(x, py, z, (x + z) % 4 ? DPLANK : PLANK);
  box(-1, by + 1, 3, -1, py + 2, 3, LOGY);
  for (let y = by + 1; y <= py + 1; y++) set(0, y, 3, LADDER_E);
  set(-1, py + 3, 3, LANT);
  for (const [x, z] of [[0, 2], [0, 4], [-1, 2], [-1, 4]]) put(x, py + 1, z, DFENCE);
  // the mount: two feet of blackstone, gears of copper, posts that carry the tube
  for (const x of [3, 6]) { set(x, py + 1, 0, PBS); set(x, py + 2, 0, GRATE); set(x, py + 1, 1, PBS); }
  for (const x of [4, 5]) box(x, py + 1, 1, x, py + 3, 1, DFENCE);
  // the tube rises to the south, one block with every block; every fourth step a ring of gold around it
  for (let i = 0; i <= 12; i++) {
    const y = py + 2 + i, z = -1 + i, ring = i % 4 === 2 || i === 12;
    if (ring) for (let x = 3; x <= 6; x++) for (let yy = y - 1; yy <= y + 2; yy++) set(x, yy, z, GOLD);
    for (const x of [4, 5]) for (const yy of [y, y + 1]) set(x, yy, z, i === 12 ? GL.light_blue : i === 11 ? FROG_P : i === 0 ? GL.light_blue : i % 2 ? COPPER : GRATE);
  }
  // where one looks through: a seat, charts, candles, crystals
  set(4, py + 1, -2, STAIRS.dark[S]); set(5, py + 1, -2, STAIRS.dark[S]);
  put(7, py + 1, -3, CARTO); put(8, py + 1, -3, CARTO); put(8, py + 2, -3, CANDLE); put(2, py + 1, -4, LECTERN);
  put(7, py + 1, 3, AMETHYST); put(7, py + 2, 3, CLUSTER); put(1, py + 1, -3, PCANDLE); put(8, py + 1, 1, PCANDLE);
  for (let x = 3; x <= 6; x++) for (let z = -4; z <= -3; z++) put(x, py + 1, z, CARPET);
  put(9, py + 1, 0, CHEST); put(2, py + 1, 5, BARREL); put(2, py + 2, 5, LANT);
}

void DEEP; void SOUL; void SLAB_B; void DSLAB_B; void E; void W; void LOGY; void MROOTS; void LANT; void FROG_O; void MCARPET; void N;
