// Clockwork city - what things look like: plates, steam, streets and bridges, the elevated railway, stations, houses.
// Every painter draws into the buffer of one region (core.js: Buf) and may be called for any region it touches.
import {
  L0, RAIL, SEA_Y, AIR, STEAM, BRASS, RIVET, DEEP, DBRICK, DTILE, COBB, STONE, ANDE, BASALT, BRICK, CU, CU_CUT, CU_EXP, CU_WEA, CU_OXI,
  GRATE, IRON, REDSTONE, ROD, FENCE, BARS, PANE, GLASS, DOAK, CALC, MUD, BLACK, TUFF, TUFFB, SKY_GLASS, TUBE_GLASS, LANTERN, LANTERN_H, CAMPFIRE, SPRUCE, SLAB, WOOL, LEAF, LEAF_F, MOSS,
  TUBE, STAIRS, STAIRS_U, SLABS, DOORS, WALLS, BULB, CU_BARS, LOG_OAK, LOG_SPRUCE, GEAR, GEAR_CU, GEAR_CU_R, DIAL, HAND, RAILS, POWERED, COAL, BARREL, hash, noise, toSeg, railShape,
} from "./core.js";

// carriageway half width and width of the pavement on each side
export const CLASSES = { avenue: { hw: 3.5, sw: 3 }, street: { hw: 2.5, sw: 2 }, lane: { hw: 1.5, sw: 1 } };
export const reach = (cls) => CLASSES[cls].hw + CLASSES[cls].sw;
const band = (y, a, c) => (y % 8 === 0 ? c : a);

/** Steam under and around everything that is built: a closed sheet with a few puffs on it. */
export function sea(b, shape) {
  const r = shape.r;
  b.area(Math.min(shape.ax, shape.bx) - r, Math.min(shape.az, shape.bz) - r, Math.max(shape.ax, shape.bx) + r, Math.max(shape.az, shape.bz) + r, (x, z) => {
    if (toSeg(x, z, shape).d > r) return;
    const n = noise(x * 0.05, z * 0.05, 3);
    b.set(x, SEA_Y, z, STEAM);
    if (n > 0.62) b.set(x, SEA_Y + 1, z, STEAM);
    if (n > 0.76) b.set(x, SEA_Y + 2, z, STEAM);
  });
}

/** A plate on stilts: paving with riveted seams, girders underneath, a rim with a railing. */
export function plate(b, shape, city) {
  const r = shape.r;
  b.area(Math.min(shape.ax, shape.bx) - r, Math.min(shape.az, shape.bz) - r, Math.max(shape.ax, shape.bx) + r, Math.max(shape.az, shape.bz) + r, (x, z) => {
    if (toSeg(x, z, shape).d > r) return;
    const edge = !(city.onPlate(x + 1, z) && city.onPlate(x - 1, z) && city.onPlate(x, z + 1) && city.onPlate(x, z - 1));
    if (edge) { b.col(x, z, L0 - 2, L0 - 1, CU_EXP); b.set(x, L0, z, CU_CUT); b.set(x, L0 + 1, z, FENCE); return; }
    const seam = (x & 7) === 0 || (z & 7) === 0;
    b.set(x, L0, z, seam ? RIVET : hash(x, z, 5) < 0.6 ? DEEP : DTILE);
    b.set(x, L0 - 1, z, DBRICK);
    if ((x & 15) === 0 || (z & 15) === 0) b.col(x, z, L0 - 3, L0 - 2, DBRICK);
    const px = (x + 1) & 31, pz = (z + 1) & 31;
    if (px <= 2 && pz <= 2 && (px === 1 || pz === 1)) for (let y = SEA_Y + 1; y <= L0 - 2; y++) b.set(x, y, z, band(y, DBRICK, CU_EXP));
  });
}

/** First pass of a street: the full width as pavement. Off the plates it is a bridge: deck, haunched girders, piers, railing. */
export function pavement(b, s, city) {
  const R = reach(s.cls);
  b.area(Math.min(s.ax, s.bx) - R, Math.min(s.az, s.bz) - R, Math.max(s.ax, s.bx) + R, Math.max(s.az, s.bz) + R, (x, z) => {
    const q = toSeg(x, z, s);
    if (q.d > R) return;
    if (!city.onPlate(x, z)) {
      const T = Math.round(s.t0 + q.t), m = ((T % 32) + 32) % 32, near = Math.min(m, 32 - m);
      b.set(x, L0 - 1, z, DBRICK);
      if (near <= 9) b.col(x, z, L0 - 2 - Math.round((9 - near) ** 2 / 9), L0 - 2, Math.abs(q.lat) > R - 1 ? CU_EXP : DBRICK);
      if (near <= 1 && Math.abs(Math.abs(q.lat) - (R - 2.5)) <= 1.5) for (let y = SEA_Y + 1; y <= L0 - 2; y++) b.set(x, y, z, band(y, DBRICK, CU_EXP));
      if (q.d > R - 1) { b.set(x, L0, z, CU_CUT); b.set(x, L0 + 1, z, FENCE); return; }
    }
    b.set(x, L0, z, q.d > R - 1 ? ANDE : hash(x, z, 9) < 0.7 ? STONE : ANDE);
    b.col(x, z, L0 + 1, L0 + 6, AIR);
  });
}

/** Between the two: where one walks is free of railings, also where two stretches of a bridge meet at their round ends. */
export function walkway(b, s) {
  const R = reach(s.cls) - 1;
  b.area(Math.min(s.ax, s.bx) - R, Math.min(s.az, s.bz) - R, Math.max(s.ax, s.bx) + R, Math.max(s.az, s.bz) + R, (x, z) => {
    if (toSeg(x, z, s).d > R) return;
    b.set(x, L0, z, hash(x, z, 9) < 0.7 ? STONE : ANDE); b.col(x, z, L0 + 1, L0 + 6, AIR);
  });
}

/** Second pass: the carriageway with its gutter, inlaid brass lines on the avenues, steam grates in the middle. */
export function carriageway(b, s) {
  const hw = CLASSES[s.cls].hw;
  b.area(Math.min(s.ax, s.bx) - hw, Math.min(s.az, s.bz) - hw, Math.max(s.ax, s.bx) + hw, Math.max(s.az, s.bz) + hw, (x, z) => {
    const q = toSeg(x, z, s);
    if (q.d > hw) return;
    const T = Math.round(s.t0 + q.t), lat = Math.round(Math.abs(q.lat)), h = hash(x, z, 7);
    let bl = h < 0.5 ? DEEP : h < 0.82 ? DTILE : COBB;
    if (q.d > hw - 1) bl = BASALT;
    else if (s.cls === "avenue" && lat === 2) bl = BRASS;
    else if (lat === 0 && s.cls !== "street" && T % 24 === 12) bl = GRATE;
    else if (lat === 0 && s.cls === "street" && T % 6 < 2) bl = ANDE;
    b.set(x, L0, z, bl);
  });
}

/** What stands along a street: lamps, benches, planters, pipe bridges, and on the avenues the tube of the pneumatic post. */
export function furniture(b, s, city) {
  const { hw, sw } = CLASSES[s.cls], R = hw + sw, nx = -s.uz, nz = s.ux;
  const at = (T, L) => { const t = T - s.t0; return [Math.round(s.ax + s.ux * t + nx * L), Math.round(s.az + s.uz * t + nz * L)]; };
  const free = (x, z) => !city.inRoad(x, z, s.sid) && !city.blocked(x, z);
  for (let T = Math.ceil(s.t0); T < s.t0 + s.len; T++) {
    const [cx, cz] = at(T, 0), bridge = !city.onPlate(cx, cz);
    if (T % 14 === 0) { // a lamp, alternating sides; on the avenues with an arm over the road
      const side = (T / 14) % 2 ? 1 : -1, [x, z] = at(T, side * (bridge ? R - 0.5 : hw + 0.5));
      if (free(x, z)) {
        if (s.cls === "avenue") {
          const [ax, az] = at(T, side * (bridge ? R - 1.5 : hw - 0.5));
          b.col(x, z, L0 + 1, L0 + 5, FENCE);
          if (ax !== x || az !== z) { b.set(ax, L0 + 5, az, FENCE); b.set(ax, L0 + 4, az, LANTERN_H); } else b.set(x, L0 + 6, z, LANTERN);
        } else { b.col(x, z, L0 + 1, L0 + 3, FENCE); b.set(x, L0 + 4, z, LANTERN); }
      }
    }
    if (bridge) continue;
    if (sw >= 2 && T % 22 === 7) for (const side of [-1, 1]) { const [x, z] = at(T, side * (R - 0.5)); if (free(x, z)) b.set(x, L0 + 1, z, SLAB); }
    if (sw >= 2 && T % 33 === 16) { const side = (T / 33) % 2 ? 1 : -1, [x, z] = at(T, side * (R - 0.5)); if (free(x, z)) { b.set(x, L0 + 1, z, CU_CUT); b.set(x, L0 + 2, z, hash(x, z, 2) < 0.4 ? LEAF_F : LEAF); } }
    if (sw >= 2 && T % 48 === 24 && free(...at(T, R - 0.5)) && free(...at(T, 0.5 - R))) { // a pipe over the street
      for (let L = -(R - 0.5); L <= R - 0.5; L++) { const [x, z] = at(T, L); b.set(x, L0 + 7, z, Math.abs(L) < 1 ? BRASS : CU); }
      for (const side of [-1, 1]) { const [x, z] = at(T, side * (R - 0.5)); b.col(x, z, L0 + 1, L0 + 6, CU); }
    }
  }
  if (s.cls !== "avenue") return;
  for (let T = Math.ceil(s.t0); T < s.t0 + s.len; T++) { // the tube runs on masts along the left edge
    const [x, z] = at(T, 0.5 - R);
    if (city.blocked(x, z)) continue;
    b.set(x, L0 + 9, z, T % 8 === 0 ? CU : TUBE_GLASS);
    if (T % 16 === 0 && !city.inRoad(x, z, s.sid)) b.col(x, z, L0 + 1, L0 + 8, T % 32 === 0 ? CU : FENCE);
  }
}

/** A stretch of elevated railway: cells i0 .. i1 - 1 of a chain. Deck with railing, pillars to the ground, the rails. */
export function viaduct(b, line, i0, i1, city) {
  const { cells, closed } = line, n = cells.length, cell = (i) => (closed ? cells[((i % n) + n) % n] : cells[i]);
  const near = new Map();
  for (let j = i0 - 6; j < i1 + 6; j++) {
    const c = cell(j); if (!c) continue;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const key = `${c[0] + dx},${c[1] + dz}`, d = Math.max(Math.abs(dx), Math.abs(dz)), o = near.get(key);
      if (!o || d < o[2]) near.set(key, [c[0] + dx, c[1] + dz, d, j]);
    }
  }
  for (const [x, z, d, j] of near.values()) {
    if (j < i0 || j >= i1 || city.bare(x, z)) continue;
    if (d === 2) { b.set(x, RAIL - 1, z, DBRICK); b.set(x, RAIL, z, FENCE); if (hash(x, z, 4) < 0.06) b.set(x, RAIL + 1, z, LANTERN); continue; }
    b.set(x, RAIL - 2, z, DBRICK);
    b.set(x, RAIL - 1, z, (x + z) & 1 ? COBB : SPRUCE);
    b.col(x, z, RAIL, RAIL + 2, AIR);
  }
  const shape = (i) => railShape(cell(i - 1), cell(i), cell(i + 1));
  for (let i = i0; i < i1; i++) {
    const [x, z] = cells[i], sh = shape(i), bare = city.bare(x, z);
    b.col(x, z, RAIL + 1, RAIL + 2, AIR);
    if (i % 12 === 0 && sh < 2 && cell(i - 1) && cell(i + 1) && shape(i - 1) === sh && shape(i + 1) === sh) { b.set(x, RAIL, z, POWERED[sh]); b.set(x, RAIL - 1, z, REDSTONE); }
    else b.set(x, RAIL, z, RAILS[sh]);
    if (i % 16 === 0 && !bare) {
      for (let y = SEA_Y + 1; y <= RAIL - 2; y++) b.set(x, y, z, band(y, DBRICK, CU_EXP));
      if (!city.onPlate(x, z)) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = SEA_Y + 1; y <= L0 - 2; y++) b.set(x + dx, y, z + dz, band(y, DBRICK, CU_EXP));
      for (const k of [-2, -1, 1, 2]) { const c = cell(i + k); if (c && !city.bare(c[0], c[1])) b.col(c[0], c[1], RAIL - (Math.abs(k) === 1 ? 4 : 3), RAIL - 3, DBRICK); }
    }
  }
}

/** A station of the ring: a hall on stilts across the avenue. F: origin on the ring track, v along the avenue outwards. */
export function station(b, F) {
  const D = RAIL - 1;
  F.box(b, -24, D, -14, 24, D, 6, DEEP);
  F.box(b, -24, D - 1, -14, 24, D - 1, -14, DBRICK); F.box(b, -24, D - 1, 6, 24, D - 1, 6, DBRICK);
  F.box(b, -24, D - 1, -14, -24, D - 1, 6, DBRICK); F.box(b, 24, D - 1, -14, 24, D - 1, 6, DBRICK);
  for (const v of [-2, 2]) F.box(b, -24, D, v, 24, D, v, BRASS);            // the line not to cross
  for (const u of [-2, 2]) F.box(b, u, D, -14, u, D, -4, BRASS);
  F.box(b, -24, RAIL, -14, 24, RAIL, -14, FENCE); F.box(b, -24, RAIL, 6, 24, RAIL, 6, FENCE);
  F.box(b, -24, RAIL, -14, -24, RAIL, 6, FENCE); F.box(b, 24, RAIL, -14, 24, RAIL, 6, FENCE);
  for (const u of [-24, -12, 12, 24]) for (const v of [-14, 6]) { F.box(b, u, L0 + 1, v, u, D - 1, v, CU_CUT); F.box(b, u, RAIL, v, u, RAIL + 3, v, CU_CUT); }
  for (let v = -14; v <= 6; v++) { // the roof: a glass barrel on copper ribs
    const y = RAIL + 4 + Math.round(Math.sqrt(Math.max(0, 100 - (v + 4) ** 2)) * 0.6);
    for (let u = -25; u <= 25; u++) F.set(b, u, y, v, Math.abs(u) % 6 === 0 || v === -14 || v === 6 ? CU_WEA : (u + v) & 1 ? SKY_GLASS : GLASS);
  }
  for (const u of [-12, 12]) F.set(b, u, RAIL + 8, -4, LANTERN_H);
  for (const s of [-1, 1]) { // stairs down into the quarter
    F.box(b, s * 18, RAIL, 6, s * 22, RAIL, 6, AIR);
    for (let k = 1; k <= 8; k++) { F.box(b, s * 18, L0 + 1, 6 + k, s * 22, D - k - 1, 6 + k, STONE); F.box(b, s * 18, D - k, 6 + k, s * 22, D - k, 6 + k, STAIRS.stone[F.turn(0, -1)]); }
  }
  for (const u of [-8, -7, -6, 6, 7, 8]) F.set(b, u, RAIL, -13, SLAB);
  F.box(b, -21, RAIL, -12, -21, RAIL + 2, -12, TUBE); F.set(b, -21, RAIL + 3, -12, CU);                // the pneumatic post
  F.box(b, -1, RAIL, -6, 1, RAIL, -6, IRON);                                                         // buffer stop of the line from the tower
}

/** The round gallery above the square: where the six lines from the quarters end. Stairs at north and south. */
export function gallery(b, city, R0, R1) {
  const D = RAIL - 1;
  b.area(-R1, -R1, R1, R1, (x, z) => {
    const r = Math.hypot(x, z);
    if (r < R0 || r > R1) return;
    const inner = r < R0 + 1, outer = r > R1 - 1, deg = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360;
    b.set(x, D, z, Math.abs(r - (R0 + R1) / 2) < 0.6 ? BRASS : hash(x, z, 6) < 0.6 ? DEEP : DTILE);
    b.set(x, D - 1, z, inner || outer ? CU_CUT : Math.round(deg) % 15 === 0 ? DBRICK : AIR);
    const stairs = Math.abs(x) <= 3 && outer;
    if ((inner || outer) && !stairs) { b.set(x, RAIL, z, FENCE); if (Math.round(deg) % 30 === 15 && hash(x, z, 1) < 0.5) b.set(x, RAIL + 1, z, LANTERN); }
    if ((Math.abs(r - (R0 + 2)) < 0.71 || Math.abs(r - (R1 - 2)) < 0.71) && Math.abs(((deg + 7.5) % 15) - 7.5) < 0.45 && !city.inRoad(x, z, -1) && Math.abs(x) > 5) b.col(x, z, L0 + 1, D - 1, CU_CUT);
  });
  for (const s of [-1, 1]) for (let k = 1; k <= 8; k++) {
    const z = s * (R1 + k);
    b.box(-3, L0 + 1, z, 3, D - k - 1, z, STONE); b.box(-3, D - k, z, 3, D - k, z, STAIRS.stone[s > 0 ? 3 : 2]);
  }
}

// What frames a wall: corner stones, cornices, sills, beams. k names its stairs and slabs (core.js).
const FR = { stone: { b: STONE, k: "stone" }, deep: { b: DEEP, k: "deep" }, oak: { b: DOAK, k: "oak" }, spruce: { b: SPRUCE, k: "spruce" }, brick: { b: BRICK, k: "brick" } };
function frameOf(wall, h) {
  const pick = (...list) => FR[list[Math.floor(h * list.length) % list.length]];
  if (wall === BRICK) return pick("stone", "deep", "stone", "oak");
  if (wall === STONE || wall === TUFF || wall === TUFFB) return pick("deep", "oak", "brick");
  if (wall === CALC) return pick("oak", "stone", "spruce");
  if (wall === BLACK) return pick("brick", "stone");
  if (wall === SPRUCE) return pick("oak", "stone");
  if (wall === DOAK) return pick("spruce", "stone");
  if (wall === MUD) return pick("oak", "deep");
  return pick("oak", "stone", "deep"); // terracotta
}

/**
 * A house. F: origin in the middle of the front, v into the house, u along the front. The lot leaves it two blocks in
 * front of the wall and one block all round (gen.js), and the house uses them:
 * - three kinds of front: "jetty" (timber frame, the upper floors stand out over an arcade of posts), "pilaster"
 *   (stone piers, a cornice under every floor, sills and flower boxes) and "bay" (an oriel over the door, balconies);
 * - an entrance: a real door under a turning gear, a porch on two posts or the arcade, a light;
 * - a roof that reaches out over the walls on every side: gable, stepped gable, eaves with dormers, flat with a
 *   crown cornice, a copper dome on the tall ones (which carry a small clock);
 * - gears: over the door, in the gable, as the sign of a shop, on flat roofs. It is the clockwork city.
 */
export function house(b, lot) {
  const { F, a, d, floors, st, door, q = 0 } = lot, Y = L0 + 1, top = Y + floors * 4 - 1, R = top + 1;
  const h = (n) => hash(F.ox, F.oz, 40 + n);
  const fr = frameOf(st.wall, h(0)), inw = F.turn(0, 1), out = F.turn(0, -1), toR = F.turn(1, 0), toL = F.turn(-1, 0);
  const tall = lot.kind === "tower";
  const smoke = lot.smoke || q === 2, green = lot.green || q === 4, pipe = lot.pipe || q === 2 || q === 6; // foundry smokes, the garden grows, inventors pipe
  const style = floors < 2 ? "plain" : tall ? "pilaster" : h(1) < 0.36 ? "jetty" : h(1) < 0.74 ? "pilaster" : "bay";
  const fv = style === "jetty" ? -1 : 0; // where the front of the upper floors stands
  const post = fr.k === "oak" ? LOG_OAK : fr.k === "spruce" ? LOG_SPRUCE : fr.b;
  const gearAt = (u, y, v) => F.set(b, u, y, v, (u + y + v) & 1 ? GEAR_CU : GEAR_CU_R);
  const ring = (y0, y1, bl, v0) => { F.box(b, -a, y0, v0, a, y1, v0, bl); F.box(b, -a, y0, d - 1, a, y1, d - 1, bl); F.box(b, -a, y0, v0, -a, y1, d - 1, bl); F.box(b, a, y0, v0, a, y1, d - 1, bl); };
  /** A cornice all round, one block outside the walls: the underside of every roof. */
  const crown = (y, k, front = true) => {
    if (front) F.box(b, -a - 1, y, fv - 1, a + 1, y, fv - 1, STAIRS_U[k][inw]);
    F.box(b, -a - 1, y, d, a + 1, y, d, STAIRS_U[k][out]);
    F.box(b, -a - 1, y, fv, -a - 1, y, d - 1, STAIRS_U[k][toR]); F.box(b, a + 1, y, fv, a + 1, y, d - 1, STAIRS_U[k][toL]);
  };
  const cols = []; for (let u = -a + 2; u <= a - 2; u += 2) cols.push(u); // where windows are

  // shell: a plinth floor, the upper floors, corner stones, a ceiling
  F.box(b, -a, L0, 0, a, L0, d - 1, st.floor);
  F.box(b, -a + 1, Y, 1, a - 1, Y + 3, d - 2, AIR);
  ring(Y, Y + 3, st.base, 0);
  if (floors > 1) { ring(Y + 4, top, st.wall, fv); F.box(b, -a + 1, Y + 4, fv + 1, a - 1, top, d - 2, AIR); }
  F.box(b, -a + 1, top, (floors > 1 ? fv : 0) + 1, a - 1, top, d - 2, st.floor);
  for (const u of [-a, a]) { F.box(b, u, Y, 0, u, Y + 3, 0, fr.b); F.box(b, u, Y, d - 1, u, top, d - 1, fr.b); if (floors > 1) F.box(b, u, Y + 4, fv, u, top, fv, fr.b); }
  if (style === "jetty") { // the overhang rests on corbels and on an arcade of posts
    F.box(b, -a, Y + 3, -1, a, Y + 3, -1, STAIRS_U[fr.k][inw]);
    for (const u of [-a, a]) { F.box(b, u, Y, -1, u, Y + 2, -1, post); F.set(b, u, Y + 3, -1, fr.b); }
    if (a >= 5) for (const u of [-2, 2]) { F.box(b, u, Y, -1, u, Y + 2, -1, WALLS[fr.k]); F.set(b, u, Y + 3, -1, fr.b); }
  }

  for (let f = 0; f < floors; f++) {
    const y = Y + f * 4, v0 = f ? fv : 0;
    if (f) {
      F.box(b, -a + 1, y - 1, v0 + 1, a - 1, y - 1, d - 2, st.floor);
      if (style === "jetty") { if (f > 1) F.box(b, -a, y - 1, v0, a, y - 1, v0, fr.b); } // beam
      else if (style !== "plain") F.box(b, -a + 1, y - 1, -1, a - 1, y - 1, -1, STAIRS_U[fr.k][inw]); // cornice
    }
    for (const u of cols) {
      if (!(f === 0 && (u === door || lot.shop))) F.box(b, u, y + 1, v0, u, y + 2, v0, PANE);
      F.box(b, u, y + 1, d - 1, u, y + 2, d - 1, PANE);
      if (style === "jetty" && f) { F.box(b, u - 1, y, v0, u - 1, y + 2, v0, fr.b); F.box(b, u + 1, y, v0, u + 1, y + 2, v0, fr.b); } // posts beside the window
      if (style === "pilaster" && f && !tall) F.set(b, u, y, -1, hash(F.ox + u, F.oz + f, 44) < 0.3 ? LEAF_F : SLABS[fr.k][1]); // sill or flower box
      if (style === "jetty" && f && hash(F.ox + u, F.oz + f, 45) < 0.3) F.set(b, u, y, -2, LEAF_F);
    }
    for (let v = 2; v <= d - 3; v += 3) { F.box(b, -a, y + 1, v, -a, y + 2, v, PANE); F.box(b, a, y + 1, v, a, y + 2, v, PANE); }
    if (lot.lit[f]) F.set(b, 0, y + 2, d >> 1, LANTERN_H);
  }

  if (style === "pilaster") { // piers in front of the corners
    for (const u of [-a, a]) F.box(b, u, Y, -1, u, top, -1, fr.b);
    if (a >= 5 && !tall) for (const u of [-3, 3]) F.box(b, u, Y, -1, u, top, -1, fr.b); // two more piers on a wide front
  }
  if (style === "bay") { // an oriel over the door, glazed all round, on a corbel; small balconies beside it
    F.box(b, -1, Y + 3, -1, 1, Y + 3, -1, STAIRS_U[fr.k][inw]);
    for (let f = 1; f < floors; f++) {
      const y = Y + f * 4;
      F.box(b, -1, y, -1, 1, y, -1, st.wall); F.box(b, -1, y + 1, -1, 1, y + 2, -1, PANE); F.box(b, -1, y + 3, -1, 1, y + 3, -1, fr.b);
      F.box(b, -1, y, 0, 1, y + 2, 0, AIR);
      if (a >= 4) for (const s of [-1, 1]) { const u = s * (a - 1); F.set(b, u, y - 1, -1, SLABS[fr.k][1]); F.set(b, u, y, -1, CU_BARS); F.box(b, u, y, 0, u, y + 1, 0, AIR); }
    }
    for (const u of [-a, a]) F.box(b, u, Y, -1, u, Y + 3, -1, WALLS[fr.k]);
  }

  // the entrance: a door under a turning gear, a porch, a light
  const leaf = DOORS[tall || lot.shop ? "copper" : fr.k === "oak" ? "oak" : "spruce"][out];
  if (lot.shop) for (let u = -a + 1; u <= a - 1; u++) { if (u !== door) F.box(b, u, Y + 1, 0, u, Y + 2, 0, PANE); if (style !== "jetty" && Math.abs(u - door) > 1) F.set(b, u, Y + 3, -1, u & 1 ? WOOL : st.awning); }
  F.set(b, door, Y, 0, leaf[0]); F.set(b, door, Y + 1, 0, leaf[1]); F.set(b, door, Y + 2, 0, GEAR);
  if (style === "jetty") F.set(b, door, Y + 3, -1, BULB);
  else { // a porch on two posts, roofed with copper
    for (const s of [-1, 1]) { F.box(b, door + s, Y, -2, door + s, Y + 1, -2, WALLS[fr.k]); F.set(b, door + s, Y + 2, -2, fr.b); }
    F.set(b, door, Y + 2, -2, STAIRS_U[fr.k][inw]);
    F.box(b, door - 1, Y + 3, -2, door + 1, Y + 3, -2, STAIRS.cut[inw]);
    F.box(b, door - 1, Y + 3, -1, door + 1, Y + 3, -1, style === "plain" ? SLABS.cut[0] : CU_CUT);
    F.set(b, door, Y + 2, -1, BULB); F.set(b, door - 1, Y + 2, -1, AIR); F.set(b, door + 1, Y + 2, -1, AIR);
  }
  if (lot.shop) { const s = door <= 0 ? 1 : -1, u = s * a; F.set(b, u, Y + 5, fv - 1, fr.b); F.set(b, u, Y + 5, fv - 2, WALLS[fr.k === "oak" || fr.k === "spruce" ? fr.k : "oak"]); gearAt(u, Y + 4, fv - 2); } // the sign: a gear
  if (green && !lot.shop && q !== 2 && q !== 5) for (const s of [-1, 1]) if (Math.abs(s * (a - 1) - door) > 1) F.set(b, s * (a - 1), Y, -1, LEAF_F);
  if (pipe) F.box(b, -a - 1, Y, 1, -a - 1, top - 1, 1, ROD);

  // the roof - it reaches one block out over the walls on every side
  const rise = STAIRS[st.roof];
  const base = lot.roof !== "gable" ? lot.roof : h(2) < 0.4 ? "gable" : h(2) < 0.8 && d - fv >= 8 ? "eaves" : "step";
  // the quarter has its say: stepped gables at the canals, flat roofs for gardens, instruments and stacks
  const kind = base === "dome" ? base : q === 3 ? (h(2) < 0.65 ? "step" : "gable") : q === 4 ? (h(6) < 0.6 ? "flat" : base)
    : q === 2 ? (h(6) < 0.45 ? "flat" : h(6) < 0.8 ? "step" : base) : q === 1 ? (h(6) < 0.45 ? "flat" : base) : base;
  let ridge = R;
  if (kind === "gable" || kind === "step") { // the gable looks at the street
    const va = kind === "step" ? fv + 1 : fv - 1;
    for (let j = 0; j <= a + 1; j++) {
      const y = top + j, w = a + 1 - j;
      if (w === 0) { F.box(b, 0, y, va, 0, y, d, SLABS.cut[0]); break; }
      F.box(b, -w, y, va, -w, y, d, rise[toR]); F.box(b, w, y, va, w, y, d, rise[toL]);
      if (j) { F.box(b, -w + 1, y, fv, w - 1, y, fv, st.wall); F.box(b, -w + 1, y, d - 1, w - 1, y, d - 1, st.wall); }
    }
    F.set(b, 0, R, d - 1, PANE);
    ridge = top + a + 1;
    if (kind === "gable") {
      F.box(b, 0, R, fv, 0, R + (a > 3 ? 1 : 0), fv, PANE);
      if (a >= 4) F.set(b, 0, R + 2 + (a > 4 ? 1 : 0), fv, GEAR);
      F.set(b, 0, ridge, fv - 1, fr.b); F.set(b, 0, ridge + 1, fv - 1, ROD); // finial
    } else { // a stepped gable: the front wall climbs above the roof in steps, a gear in its middle
      for (let j = 0; j <= a; j++) { F.box(b, -a + j, R + j, fv, a - j, R + j + 1, fv, st.wall); for (const s of [-1, 1]) F.set(b, s * (a - j), R + j + 2, fv, SLABS[fr.k][0]); }
      F.box(b, 0, R, fv, 0, R + 1, fv, PANE); if (a >= 3) F.set(b, 0, R + 3, fv, GEAR);
      F.set(b, 0, R + a + 2, fv, fr.b); F.set(b, 0, R + a + 3, fv, ROD);
      if (fv === 0) F.box(b, -a - 1, top, -1, a + 1, top, -1, STAIRS_U[fr.k][inw]);
      ridge = R + a + 1;
    }
  } else if (kind === "eaves") { // the roof slopes down to the street, with dormers
    const span = d - fv + 2, m = Math.min(6, span >> 1);
    for (let k = 0; k < m; k++) {
      const y = top + k, va = fv - 1 + k, vb = d - k;
      F.box(b, -a - 1, y, va, a + 1, y, va, rise[inw]); F.box(b, -a - 1, y, vb, a + 1, y, vb, rise[out]);
      if (k && vb - va > 1) for (const u of [-a, a]) F.box(b, u, y, va + 1, u, y, vb - 1, st.wall);
    }
    if (d - m >= fv - 1 + m) { F.box(b, -a - 1, top + m, fv - 1 + m, a + 1, top + m, d - m, SLABS.cut[0]); for (const u of [-a, a]) F.box(b, u, top + m - 1, fv - 1 + m, u, top + m - 1, d - m, st.wall); }
    for (const u of a >= 5 ? [-(a - 2), a - 2] : [0]) { // dormers
      F.box(b, u - 1, R, fv, u + 1, R + 1, fv, fr.b); F.box(b, u, R, fv, u, R + 1, fv, PANE);
      F.box(b, u - 1, R, fv + 1, u + 1, R + 1, fv + 2, AIR);
      F.box(b, u - 1, R + 2, fv - 1, u + 1, R + 2, fv + 2, SLABS.cut[0]);
    }
    ridge = top + m;
  } else if (kind === "dome") { // the tall ones: a crown, a stepped copper dome, a small clock under it
    const m = Math.min(a, (d - 1) >> 1);
    crown(top, "cut");
    F.box(b, -a - 1, R, -1, a + 1, R, d, st.roofBlock);
    for (let j = 0; j <= m; j++) F.box(b, -a + j, R + 1 + j, j, a - j, R + 1 + j, d - 1 - j, j % 3 === 2 ? CU : st.roofBlock);
    F.box(b, 0, R + 1 + m, d >> 1, 0, R + 5 + m, d >> 1, ROD);
    F.set(b, 0, top - 2, 0, DIAL); F.set(b, 0, top - 1, 0, GEAR); F.set(b, 0, top - 3, 0, HAND);
    ridge = R + 1 + m;
  } else { // flat: a crown cornice, a parapet, and something that turns on the roof
    crown(top, fr.k);
    ring(R, R, fr.b, fv);
    for (const u of [-a, a]) { F.set(b, u, R + 1, fv, SLABS[fr.k][0]); F.set(b, u, R + 1, d - 1, SLABS[fr.k][0]); }
    F.box(b, -a + 2, R, 2, -a + 3, R + 1, 3, CU_EXP); gearAt(-a + 2, R + 2, 2); gearAt(-a + 3, R + 2, 2);
    if (green) F.box(b, 0, R, 2, a - 2, R, d - 3, LEAF);
    ridge = R + 1;
  }
  if (q && kind !== "dome") { // what the quarter adds to its houses
    const eav = kind === "eaves", m = Math.min(6, (d - fv + 2) >> 1);
    const vc = eav ? (fv - 1 + d) >> 1 : Math.max(2, d >> 1);                      // a point on the ridge (or in the middle of a flat roof)
    const peak = kind === "flat" ? top : eav ? top + m - (d - m >= fv - 1 + m ? 0 : 1) : top + a + 1;
    const along = (k) => (eav ? [k, vc] : [0, vc + k]);
    const beside = (put) => { for (const s of [-1, 1]) if (Math.abs(s * (a - 1) - door) > 1) put(s * (a - 1), s); }; // free spots at the foot of the front
    if (q === 1) { // weather works: every roof measures the wind and catches lightning
      F.box(b, 0, peak + 1, vc, 0, peak + 2, vc, CU_CUT); F.set(b, 0, peak + 3, vc, BRASS);
      for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) F.set(b, du, peak + 3, vc + dv, CU_BARS);
      F.box(b, 0, peak + 4, vc, 0, peak + 5, vc, ROD);
      if (kind === "flat" && a >= 4) { F.set(b, a - 2, R, d - 3, SKY_GLASS); F.set(b, a - 2, R + 1, d - 3, SLABS.cut[0]); } // a rain gauge
    } else if (q === 2) { // foundry: barred windows, coal at the door, a stack on the flat roofs
      if (!lot.shop) for (const u of cols) if (u !== door) F.box(b, u, Y + 1, 0, u, Y + 2, 0, BARS);
      beside((u, s) => F.set(b, u, Y, -1, h(7 + s) < 0.5 ? COAL : BARREL));
      if (kind === "flat") { F.box(b, a - 2, R, d - 3, a - 2, R + 4, d - 3, BRICK); F.set(b, a - 2, R + 5, d - 3, CAMPFIRE); }
    } else if (q === 3) { // canal quarter: a hoist beam in the gable, now and then with its load
      const y = kind === "step" ? R + a + 1 : top + a, vb = Math.max(-2, fv - 2);
      F.box(b, 0, y, vb, 0, y, fv - 1, DOAK); F.set(b, 0, y - 1, vb, BARS);
      if (h(8) < 0.4) { F.set(b, 0, y - 2, vb, BARS); F.set(b, 0, y - 3, vb, BARREL); }
    } else if (q === 4) { // glasshouse garden: a glasshouse on the flat roofs, vines down the corners
      const u0 = -a + 2, u1 = a - 2, v0 = 2, v1 = d - 3;
      if (kind === "flat" && u1 - u0 >= 2 && v1 - v0 >= 2) {
        F.box(b, u0, R, v0, u1, R + 2, v1, GLASS); F.box(b, u0 + 1, R, v0 + 1, u1 - 1, R + 2, v1 - 1, AIR); F.box(b, u0, R + 3, v0, u1, R + 3, v1, GLASS);
        for (const u of [u0, u1]) for (const v of [v0, v1]) F.box(b, u, R, v, u, R + 3, v, CU_OXI);
        F.box(b, u0 + 1, R, v0 + 1, u1 - 1, R, v1 - 1, LEAF_F);
      }
      if (floors > 1) for (const s of [-1, 1]) if (h(10 + s) < 0.7) F.box(b, s * a, top - 2 - Math.floor(h(8 + s) * (floors * 4 - 5)), fv - 1, s * a, top - 1, fv - 1, LEAF);
    } else if (q === 5) { // airship harbour: a lookout with a flag on the roof, freight at the door
      if (h(5) < 0.55) {
        F.box(b, -1, peak + 1, vc - 1, 1, peak + 1, vc + 1, SPRUCE);
        for (let du = -1; du <= 1; du++) for (let dv = -1; dv <= 1; dv++) if (du || dv) F.set(b, du, peak + 2, vc + dv, WALLS.spruce);
        F.box(b, 0, peak + 2, vc, 0, peak + 6, vc, WALLS.spruce); F.box(b, 1, peak + 6, vc, 2, peak + 6, vc, st.awning); F.set(b, 1, peak + 5, vc, WOOL);
      }
      beside((u, s) => { if (h(7 + s) < 0.6) { F.set(b, u, Y, -1, BARREL); if (h(9 + s) < 0.4) F.set(b, u, Y + 1, -1, BARREL); } });
    } else if (q === 6) { // inventors: an apparatus on the roof, a copper line across the front
      F.set(b, 0, peak + 1, vc, BULB); F.box(b, 0, peak + 2, vc, 0, peak + 3, vc, ROD);
      for (const k of [-1, 1]) { const [u, v] = along(k); gearAt(u, peak + 1, v); }
      if (floors > 1) { const y = Y + 4 * (1 + Math.floor(h(11) * (floors - 1))); F.box(b, -a, y, fv - 1, a, y, fv - 1, CU_BARS); F.set(b, a, y, fv - 1, BULB); }
    }
  }
  if (smoke && kind !== "dome") { // a chimney breast up the side wall, with a pot
    const y = ridge + 2, v = Math.max(2, (d >> 1) + 1);
    F.box(b, a + 1, Y, v, a + 1, y, v, BRICK); F.set(b, a + 1, Y + 6, v, st.trim); F.set(b, a + 1, y, v, st.trim);
    F.set(b, a + 1, y + 1, v, WALLS.brick); F.set(b, a + 1, y + 2, v, CAMPFIRE);
  }
}

/** A workshop hall: north-light roof, a gate one can drive through, a tall chimney. */
export function hall(b, lot) {
  const { F, a, d, st } = lot, Y = L0 + 1, top = Y + 8;
  F.box(b, -a, L0, 0, a, L0, d - 1, DTILE);
  F.box(b, -a, Y, 0, a, top, d - 1, st.base); F.box(b, -a + 1, Y, 1, a - 1, top, d - 2, AIR);
  for (let u = -a; u <= a; u += 4) { F.box(b, u, Y, 0, u, top, 0, st.trim); F.box(b, u, Y, d - 1, u, top, d - 1, st.trim); }
  for (let u = -a + 2; u <= a - 2; u += 4) { F.box(b, u, Y + 4, 0, u, Y + 6, 0, st.glass); F.box(b, u, Y + 4, d - 1, u, Y + 6, d - 1, st.glass); }
  F.box(b, -1, Y, 0, 1, Y + 3, 0, AIR); F.set(b, 0, Y + 4, -1, LANTERN_H); F.set(b, 0, Y + 5, -1, st.trim);
  for (let v = 0; v < d; v++) { // saw teeth, glass on their steep side
    const k = v % 4;
    F.box(b, -a, top + 1 + k, v, a, top + 1 + k, v, CU_EXP);
    if (k === 3) F.box(b, -a + 1, top + 1, v, a - 1, top + 3, v, GLASS);
    F.box(b, -a, top + 1, v, -a, top + 1 + k, v, st.base); F.box(b, a, top + 1, v, a, top + 1 + k, v, st.base);
  }
  F.set(b, 0, top - 1, d >> 1, LANTERN_H); F.set(b, 0, top, d >> 1, st.trim);
  const h = top + lot.chimney;
  for (let y = Y; y <= h; y++) F.box(b, a - 3, y, d - 4, a - 2, y, d - 3, band(y, BRICK, CU));
  F.set(b, a - 3, h + 1, d - 4, CAMPFIRE); F.set(b, a - 2, h + 1, d - 3, CAMPFIRE);
}

/** A glass house: copper frame, a barrel of glass, beds inside. */
export function greenhouse(b, lot) {
  const { F, a, d } = lot, Y = L0 + 1;
  F.box(b, -a, L0, 0, a, L0, d - 1, MOSS); F.box(b, 0, L0, 0, 0, L0, d - 1, STONE);
  for (let v = 0; v < d; v++) for (let u = -a; u <= a; u++) {
    const rib = v % 4 === 0 || v === d - 1, top = Y + 3 + Math.round(Math.sqrt(Math.max(0, a * a - u * u)) * 0.8);
    if (Math.abs(u) === a) F.box(b, u, Y, v, u, Y + 3, v, rib ? CU_OXI : GLASS);
    F.set(b, u, top, v, rib ? CU_OXI : GLASS);
    if ((v === 0 || v === d - 1) && Math.abs(u) < a) F.box(b, u, Y, v, u, top - 1, v, u === 0 ? AIR : GLASS);
    if (v > 0 && v < d - 1 && Math.abs(u) > 1 && Math.abs(u) < a && v % 3) F.set(b, u, Y, v, hash(u + lot.F.ox, v + lot.F.oz, 8) < 0.3 ? LEAF_F : LEAF);
  }
  F.box(b, 0, Y, 0, 0, Y + 1, 0, AIR); F.box(b, 0, Y, d - 1, 0, Y + 1, d - 1, AIR);
}

/** Something for a yard: a copper tank with a pipe. */
export function tank(b, lot) {
  const { x, z, h } = lot, Y = L0 + 1;
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    const r = Math.hypot(dx, dz);
    if (r > 2.3) continue;
    for (let y = Y; y <= Y + h; y++) b.set(x + dx, y, z + dz, band(y, CU_EXP, CU));
    if (r < 1.5) b.set(x + dx, Y + h + 1, z + dz, CU);
  }
  b.col(x, z, Y + h + 2, Y + h + 4, ROD);
}
