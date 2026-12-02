// Clockwork city - what things look like: plates, steam, streets and bridges, the elevated railway, stations, houses.
// Every painter draws into the buffer of one region (core.js: Buf) and may be called for any region it touches.
import {
  L0, RAIL, SEA_Y, AIR, STEAM, BRASS, RIVET, DEEP, DBRICK, DTILE, COBB, STONE, ANDE, BASALT, BRICK, CU, CU_CUT, CU_EXP, CU_WEA, CU_OXI,
  GRATE, IRON, REDSTONE, ROD, FENCE, GLASS, SKY_GLASS, TUBE_GLASS, LANTERN, LANTERN_H, CAMPFIRE, SPRUCE, SLAB, WOOL, LEAF, LEAF_F, MOSS,
  TUBE, STAIRS, RAILS, POWERED, hash, noise, toSeg, railShape,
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

/** A house. F: origin in the middle of the front, v into the house, u along the front. */
export function house(b, lot) {
  const { F, a, d, floors, st, door } = lot, Y = L0 + 1, top = Y + floors * 4 - 1;
  const shell = (y0, y1, bl) => { F.box(b, -a, y0, 0, a, y1, 0, bl); F.box(b, -a, y0, d - 1, a, y1, d - 1, bl); F.box(b, -a, y0, 0, -a, y1, d - 1, bl); F.box(b, a, y0, 0, a, y1, d - 1, bl); };
  F.box(b, -a, L0, 0, a, L0, d - 1, st.floor);
  F.box(b, -a + 1, Y, 1, a - 1, top, d - 2, AIR);
  shell(Y, Y + 3, st.base); if (floors > 1) shell(Y + 4, top, st.wall);
  for (const [u, v] of [[-a, 0], [a, 0], [-a, d - 1], [a, d - 1]]) F.box(b, u, Y, v, u, top, v, st.trim);
  for (let f = 0; f < floors; f++) {
    const y = Y + f * 4;
    if (f) { F.box(b, -a + 1, y - 1, 1, a - 1, y - 1, d - 2, st.floor); shell(y - 1, y - 1, st.trim); }
    for (let u = -a + 2; u <= a - 2; u += 2) { if (!(f === 0 && u === door)) F.box(b, u, y + 1, 0, u, y + 2, 0, st.glass); F.box(b, u, y + 1, d - 1, u, y + 2, d - 1, st.glass); }
    for (let v = 2; v <= d - 3; v += 3) { F.box(b, -a, y + 1, v, -a, y + 2, v, st.glass); F.box(b, a, y + 1, v, a, y + 2, v, st.glass); }
    if (lot.lit[f]) F.set(b, 0, y + 2, d >> 1, LANTERN_H);
  }
  F.box(b, -a, top, 0, a, top, d - 1, st.trim);
  if (lot.shop) { // shop front under a striped awning
    for (let u = -a + 1; u <= a - 1; u++) { if (u !== door) F.box(b, u, Y + 1, 0, u, Y + 2, 0, GLASS); F.set(b, u, Y + 3, -1, u & 1 ? WOOL : st.awning); }
  } else F.set(b, door, Y + 3, -1, st.trim);
  F.box(b, door, Y, 0, door, Y + 1, 0, AIR); F.set(b, door, Y + 2, -1, LANTERN_H);
  if (lot.bay && floors > 1) { F.box(b, -1, Y + 3, -1, 1, Y + 3, -1, st.trim); F.box(b, -1, Y + 4, -1, 1, Y + 6, -1, st.glass); F.box(b, -1, Y + 7, -1, 1, Y + 7, -1, st.trim); F.box(b, -1, Y + 4, 0, 1, Y + 6, 0, AIR); }
  if (lot.pipe) F.box(b, a, Y, -1, a, top + 1, -1, ROD);
  const rise = STAIRS[st.roof];
  if (lot.roof === "gable") {
    for (let j = 0; j <= a; j++) {
      const y = top + 1 + j;
      if (j === a) { F.box(b, 0, y, 0, 0, y, d - 1, st.trim); break; }
      F.box(b, -a + j, y, 0, -a + j, y, d - 1, rise[F.turn(1, 0)]); F.box(b, a - j, y, 0, a - j, y, d - 1, rise[F.turn(-1, 0)]);
      F.box(b, -a + j + 1, y, 0, a - j - 1, y, 0, st.wall); F.box(b, -a + j + 1, y, d - 1, a - j - 1, y, d - 1, st.wall);
      if (j === 1 && a > 2) { F.set(b, 0, y, 0, st.glass); }
    }
  } else if (lot.roof === "dome") {
    for (let j = 0; j <= Math.min(a, (d - 1) >> 1); j++) F.box(b, -a + j, top + 1 + j, j, a - j, top + 1 + j, d - 1 - j, j % 3 === 2 ? CU : st.roofBlock);
    F.box(b, 0, top + 1 + Math.min(a, (d - 1) >> 1), d >> 1, 0, top + 5 + Math.min(a, (d - 1) >> 1), d >> 1, ROD);
  } else { // flat: a parapet, and something that hums on the roof
    shell(top + 1, top + 1, st.trim);
    F.box(b, -a + 2, top + 1, 2, -a + 3, top + 2, 3, CU_EXP); F.set(b, -a + 2, top + 3, 2, ROD);
    if (lot.green) F.box(b, 0, top + 1, 2, a - 2, top + 1, d - 3, LEAF);
  }
  if (lot.smoke) { const h = top + (lot.roof === "gable" ? a : 2) + 2; F.box(b, a - 1, top + 1, d - 2, a - 1, h, d - 2, BRICK); F.set(b, a - 1, h + 1, d - 2, CAMPFIRE); }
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
