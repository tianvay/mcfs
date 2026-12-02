// Clockwork city - the tower in the middle and the one big thing of every quarter.
// F is a frame (core.js): origin in the middle of the quarter, v pointing away from the tower, u to the right of that.
import {
  L0, AIR, BRASS, DIAL, HAND, GEAR, SOCKET, SOURCE, DEEP, DBRICK, DTILE, STONE, ANDE, BRICK, BLACK, CALC, CU, CU_CUT, CU_EXP, CU_WEA, CU_OXI,
  IRON, GOLD, ROD, FENCE, GLASS, TINTED, SKY_GLASS, GLOW, LANTERN, CAMPFIRE, SPRUCE, DOAK, WOOL, WOOL_RED, T_WHITE, LEAF, LEAF_F, MOSS, WATER,
  STAIRS, E, W, S, N, hash, toSeg,
} from "./core.js";

export const TOWER_STAGE = L0 + 1 + 54; // where one stands in the clock room

/** The square: a dial inlaid in the paving, twelve marks, a gate home in the south. */
export function square(b, R) {
  b.area(-R, -R, R, R, (x, z) => {
    const r = Math.hypot(x, z);
    if (r > R) return;
    const deg = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360, m = Math.abs(((deg + 15) % 30) - 15);
    let bl = hash(x, z, 11) < 0.55 ? DEEP : DTILE;
    if (Math.round(r) % 8 === 0) bl = ANDE;
    if (r > R - 2 || Math.abs(r - 30) < 0.8) bl = BRASS;
    if (r > R - 10 && r <= R - 2 && m * r * Math.PI / 180 < 1.2) bl = BRASS;       // hour marks
    if (r > R - 5 && r <= R - 2 && Math.abs(((deg + 3) % 6) - 3) * r * Math.PI / 180 < 0.6) bl = CALC; // minute marks
    b.set(x, L0, z, bl); b.col(x, z, L0 + 1, L0 + 6, AIR);
  });
  for (const x of [-3, 3]) b.col(x, 44, L0 + 1, L0 + 5, CU_CUT);       // the gate home: an arch, the pack fills it
  b.box(-3, L0 + 6, 44, 3, L0 + 6, 44, CU_CUT); b.set(0, L0 + 7, 44, GLOW);
}

function dialFace(b, set) { // set(p, q, block): p sideways, q upwards, both from the middle of the dial
  const hands = [[305, 5.5], [60, 8.5]].map(([deg, len]) => ({ ax: 0, az: 0, bx: len * Math.sin(deg * Math.PI / 180), bz: len * Math.cos(deg * Math.PI / 180), len, ux: Math.sin(deg * Math.PI / 180), uz: Math.cos(deg * Math.PI / 180) }));
  for (let p = -10; p <= 10; p++) for (let q = -10; q <= 10; q++) {
    const r = Math.hypot(p, q);
    if (r > 10.4) continue;
    const m = Math.abs((((Math.atan2(p, q) * 180 / Math.PI + 360) % 360 + 15) % 30) - 15);
    let bl = DIAL;
    if (r > 9.3) bl = BRASS; else if (r >= 7.4 && m < 3.6) bl = HAND;
    if (hands.some((h) => toSeg(p, q, h).d <= 0.62)) bl = HAND;
    if (r < 1.2) bl = BRASS;
    set(p, q, bl);
  }
}

/** The great clock tower: a brick shaft with a stair inside, the clock room with four dials (ten past ten), a copper roof. */
export function tower(b) {
  const Y = L0 + 1, STAGE = TOWER_STAGE, TOP = STAGE + 22;
  b.box(-7, Y, -7, 7, STAGE - 2, 7, BRICK); b.box(-6, Y, -6, 6, STAGE - 2, 6, AIR);
  for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) b.col(x, z, Y, STAGE - 2, BRASS);
  for (let y = Y + 8; y < STAGE - 4; y += 9) { // a copper band and a light per round of the stair
    b.box(-8, y, -8, 8, y, -8, CU_CUT); b.box(-8, y, 8, 8, y, 8, CU_CUT); b.box(-8, y, -8, -8, y, 8, CU_CUT); b.box(8, y, -8, 8, y, 8, CU_CUT);
    for (const [x, z] of [[0, -7], [0, 7], [-7, 0], [7, 0]]) { b.set(x, y - 3, z, GLOW); b.col(x, z, y + 2, y + 4, TINTED); }
  }
  b.box(-1, Y, -7, 1, Y + 3, -7, AIR); b.box(7, Y, -1, 7, Y + 3, 1, AIR); b.box(-7, Y, -1, -7, Y + 3, 1, AIR); // gates: north, east, west
  // the clock room, wider than the shaft
  b.box(-9, STAGE - 3, -9, 9, STAGE - 2, 9, STONE); b.box(-6, STAGE - 3, -6, 6, STAGE - 2, 6, AIR);
  b.box(-11, STAGE - 1, -11, 11, TOP, 11, STONE); b.box(-10, STAGE, -10, 10, TOP - 1, 10, AIR);
  b.box(-10, STAGE - 1, -10, 10, STAGE - 1, 10, DOAK); b.box(5, STAGE - 1, -3, 6, STAGE - 1, 5, AIR);
  // the stair: six flights along the walls, two wide, a landing in every corner
  for (let n = 0; n < 6; n++) for (let j = 0; j < 9; j++) {
    const y = Y + 9 * n + j, side = n % 4;
    if (side === 0) b.box(-4 + j, y, 5, -4 + j, y, 6, STAIRS.stone[E]);
    if (side === 1) b.box(5, y, 4 - j, 6, y, 4 - j, STAIRS.stone[N]);
    if (side === 2) b.box(4 - j, y, -6, 4 - j, y, -5, STAIRS.stone[W]);
    if (side === 3) b.box(-6, y, -4 + j, -5, y, -4 + j, STAIRS.stone[S]);
    if (j === 8) { const [x, z] = [[5, 5], [5, -6], [-6, -6], [-6, 5]][side]; b.box(x, y, z, x + 1, y, z + 1, STONE); }
  }
  dialFace(b, (p, q, bl) => b.set(p, STAGE + 11 + q, -11, bl)); dialFace(b, (p, q, bl) => b.set(-p, STAGE + 11 + q, 11, bl));
  dialFace(b, (p, q, bl) => b.set(11, STAGE + 11 + q, p, bl)); dialFace(b, (p, q, bl) => b.set(-11, STAGE + 11 + q, -p, bl));
  for (let i = 0; i < 6; i++) { const a = (30 + i * 60) * Math.PI / 180; b.set(Math.round(4 * Math.sin(a)), STAGE, Math.round(-4 * Math.cos(a)), SOCKET); }
  b.col(0, 0, STAGE, STAGE + 2, GEAR); b.box(-1, STAGE + 3, -1, 1, STAGE + 3, 1, GEAR);
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) b.set(x, STAGE, z, LANTERN);
  for (let j = 0; j <= 11; j++) b.box(-12 + j, TOP + 1 + j, -12 + j, 12 - j, TOP + 1 + j, 12 - j, j % 4 === 3 ? CU_WEA : CU_OXI);
  b.col(0, 0, TOP + 13, TOP + 20, ROD);
}

/** Weather works: a drum with a terrace, the great stair up to it, the storm mast with its glass ball, wind wheels, coils. */
export function weatherWorks(b, F) {
  const Y = L0 + 1, T = L0 + 16, cx = F.ox, cz = F.oz;
  b.area(cx - 28, cz - 28, cx + 28, cz + 28, (x, z) => {
    const r = Math.hypot(x - cx, z - cz), [u, v] = F.inv(x, z);
    if (r > 27.5) return;
    if (r > 24.5 && r <= 26.5) for (let y = Y; y < T; y++) b.set(x, y, z, (y - Y) % 5 === 4 ? CU_WEA : STONE);
    else if (r <= 24.5) b.col(x, z, Y, T - 1, AIR);
    b.set(x, T, z, Math.round(r) % 6 === 0 ? BRASS : DEEP);
    if (r < 24 && (x + z) % 7 === 0 && (x - z) % 5 === 0) b.set(x, T - 1, z, GLOW);
    if (r > 26.5 && !(Math.abs(u) <= 3 && v < 0)) b.set(x, T + 1, z, FENCE);
  });
  for (const s of [-1, 1]) F.box(b, s * 24, Y, -2, s * 27, Y + 3, 2, AIR);                 // gates into the hall under the terrace
  for (let k = 0; k < 16; k++) { F.box(b, -3, Y, -43 + k, 3, Y + k - 1, -43 + k, STONE); F.box(b, -3, Y + k, -43 + k, 3, Y + k, -43 + k, STAIRS.stone[F.turn(0, 1)]); }
  let y = T + 1;
  for (const [i, r] of [5, 4.5, 4, 3.5, 3].entries()) { // the storm mast, narrower tier by tier
    b.area(cx - 6, cz - 6, cx + 6, cz + 6, (x, z) => { const d = Math.hypot(x - cx, z - cz); if (d <= r && d > r - 1.3) b.col(x, z, y, y + 11, i % 2 ? IRON : CU_WEA); if (d <= r + 0.7 && d > r - 1.3) b.set(x, y + 11, z, CU); });
    y += 12;
  }
  const by = y + 6;
  for (let dy = -6; dy <= 6; dy++) b.area(cx - 6, cz - 6, cx + 6, cz + 6, (x, z) => { const d = Math.hypot(x - cx, z - cz, dy); if (d <= 6.3 && d > 5.1) b.set(x, by + dy, z, SKY_GLASS); });
  b.col(cx, cz, by - 4, by + 4, GLOW); b.box(cx - 3, by, cz, cx + 3, by, cz, GLOW); b.box(cx, by, cz - 3, cx, by, cz + 3, GLOW);
  b.col(cx, cz, by + 7, by + 10, ROD);
  for (const su of [-1, 1]) for (const sv of [-1, 1]) { // wind wheels that stand still
    const u = su * 15, v = sv * 15, hub = T + 13, f = v + sv;
    F.box(b, u, T + 1, v, u, hub, v, CU_CUT);
    F.box(b, u - 5, hub, f, u + 5, hub, f, BRASS); F.box(b, u, hub - 5, f, u, hub + 5, f, BRASS);
    for (const [du, dy] of [[-5, 0], [5, 0], [0, -5], [0, 5]]) F.box(b, u + du - (dy ? 0 : 1), hub + dy - (du ? 0 : 1), f, u + du + (dy ? 2 : 1), hub + dy + (du ? 2 : 1), f, WOOL);
  }
  for (const [u, v] of [[0, 19], [-19, 0], [19, 0]]) { F.box(b, u, T + 1, v, u, T + 8, v, CU); for (const yy of [T + 3, T + 6]) F.box(b, u - 1, yy, v - 1, u + 1, yy, v + 1, CU_EXP); F.set(b, u, T + 9, v, GLOW); }
  F.set(b, 0, T + 1, -9, SOURCE);
}

/** Foundry: the great gear standing upright between two furnaces. */
export function foundry(b, F) {
  const Y = L0 + 1, cy = L0 + 22;
  F.box(b, -7, Y, -3, 7, Y + 1, 3, STONE); F.box(b, -8, Y, -4, 8, Y, 4, DBRICK);
  for (let p = -19; p <= 19; p++) for (let q = -19; q <= 19; q++) {
    const r = Math.hypot(p, q), m = Math.abs((((Math.atan2(p, q) * 180 / Math.PI + 360) % 360 + 15) % 30) - 15);
    if (r <= 3.5) F.box(b, p, cy + q, -1, p, cy + q, 1, BRASS);
    else if (r > 12.5 && r <= 16) F.box(b, p, cy + q, -1, p, cy + q, 1, GEAR);
    else if (r > 16 && r <= 18.7 && m < 6) F.box(b, p, cy + q, -1, p, cy + q, 1, GEAR);
    else if (r <= 12.5 && (Math.abs(p) <= 1 || Math.abs(q) <= 1 || Math.abs(Math.abs(p) - Math.abs(q)) <= 1)) F.set(b, p, cy + q, 0, GEAR);
  }
  for (const s of [-1, 1]) { // furnaces
    const [fx, fz] = F.p(s * 28, 8);
    b.area(fx - 7, fz - 7, fx + 7, fz + 7, (x, z) => {
      const r = Math.hypot(x - fx, z - fz);
      if (r <= 6.4) for (let y = Y; y <= Y + 24; y++) b.set(x, y, z, r > 5 ? ((y - Y) % 6 === 5 ? CU : BLACK) : y < Y + 3 ? GLOW : AIR);
      if (r <= 4.4) for (let y = Y + 25; y <= Y + 32; y++) b.set(x, y, z, r > 3 ? BLACK : AIR);
      if (r > 3 && r <= 4.4) b.set(x, Y + 33, z, CU);
      if (r <= 3 && (x + z) & 1) b.set(x, Y + 26, z, CAMPFIRE);
    });
    F.box(b, s * 22, Y, 7, s * 22, Y + 2, 9, IRON); // the furnace door, glowing through its bars
  }
  F.set(b, 0, Y, -6, SOURCE);
}

/** A stretch of canal: water one block below the street, a stone edge. Streets that cross lie on it as flat bridges. */
export function canal(b, s) {
  const R = s.R;
  b.area(Math.min(s.ax, s.bx) - R, Math.min(s.az, s.bz) - R, Math.max(s.ax, s.bx) + R, Math.max(s.az, s.bz) + R, (x, z) => {
    const d = toSeg(x, z, s).d;
    if (d > R) return;
    if (d > R - 1) { b.set(x, L0, z, STONE); return; }
    b.set(x, L0, z, AIR); b.col(x, z, L0 - 2, L0 - 1, WATER); b.set(x, L0 - 3, z, DBRICK);
  });
}

/** The basin in the middle of the canal quarter with the sunken bell boat at a jetty. */
export function bellBoat(b, F) {
  const Y = L0 + 1;
  F.box(b, -1, L0, -22, 1, L0, -8, SPRUCE);
  for (const v of [-20, -14]) for (const u of [-1, 1]) F.box(b, u, L0 - 3, v, u, L0 - 1, v, DOAK);
  for (let v = -8; v <= 10; v++) for (let u = -5; u <= 5; u++) {
    const e = (u / 5.2) ** 2 + ((v - 1) / 9.4) ** 2;
    if (e > 1) continue;
    F.box(b, u, L0 - 2, v, u, L0 - 1, v, DOAK); F.set(b, u, L0, v, e > 0.72 ? DOAK : SPRUCE);
    if (e > 0.72 && v > -7) F.set(b, u, Y, v, hash(u, v, 12) < 0.5 ? FENCE : AIR);
  }
  for (const u of [-2, 2]) F.box(b, u, Y, 5, u, Y + 4, 5, FENCE);
  F.box(b, -2, Y + 5, 5, 2, Y + 5, 5, SPRUCE); F.set(b, 0, Y + 4, 5, GOLD); F.set(b, 0, Y + 6, 5, LANTERN);
  F.set(b, 0, Y, 8, SOURCE);
}

/** Glass house garden: one great dome of glass on copper ribs, a garden under it. */
export function glassDome(b, F) {
  const Y = L0 + 1, R = 22, cx = F.ox, cz = F.oz;
  b.area(cx - R, cz - R, cx + R, cz + R, (x, z) => {
    const r = Math.hypot(x - cx, z - cz), [u, v] = F.inv(x, z), path = Math.abs(u) <= 1 || Math.abs(v) <= 1;
    if (r > R) return;
    b.set(x, L0, z, path ? STONE : MOSS);
    const deg = (Math.atan2(x - cx, cz - z) * 180 / Math.PI + 360) % 360, rib = Math.abs(((deg + 15) % 30) - 15) * r * Math.PI / 180 < 0.7;
    for (let y = 0; y <= R; y++) {
      const d = Math.hypot(r, y);
      if (d > R || d <= R - 1.25) continue;
      if (path && y <= 3 && r > R - 3) continue; // four doors
      b.set(x, Y + y, z, rib || y % 7 === 6 ? CU_OXI : (x + y + z) & 1 ? GLASS : SKY_GLASS);
    }
    if (!path && r < R - 3) {
      const h = hash(x, z, 13);
      if (h < 0.1) b.set(x, Y, z, LEAF_F); else if (h < 0.22) b.set(x, Y, z, LEAF);
    }
  });
  for (const [u, v] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) { // four trees
    F.box(b, u, Y, v, u, Y + 5, v, DOAK);
    for (let du = -3; du <= 3; du++) for (let dv = -3; dv <= 3; dv++) for (let dy = 4; dy <= 8; dy++) if (Math.hypot(du, dv, (dy - 6) * 1.4) <= 3.2 && (du || dv || dy > 5)) F.set(b, u + du, Y + dy, v + dv, hash(u + du, v + dv, dy) < 0.25 ? LEAF_F : LEAF);
  }
  F.box(b, -1, L0, -1, 1, L0, 1, CU_OXI); F.set(b, 0, Y, 0, SOURCE); F.set(b, 0, Y + 19, 0, GLOW);
}

/** Airship harbour: the harbour light in the middle, and at the piers two airships at their masts. */
export function harbourLight(b, F) {
  const Y = L0 + 1, cx = F.ox, cz = F.oz;
  b.area(cx - 6, cz - 6, cx + 6, cz + 6, (x, z) => {
    const r = Math.hypot(x - cx, z - cz);
    if (r <= 4.4) for (let y = Y; y <= Y + 30; y++) b.set(x, y, z, r > 3.1 ? (Math.floor((y - Y) / 5) % 2 ? WOOL_RED : T_WHITE) : y === Y + 30 ? DOAK : AIR);
    if (r <= 5.6) b.set(x, Y + 31, z, r > 4.4 ? FENCE : CU_CUT);
    if (r <= 3.4) { for (let y = Y + 32; y <= Y + 35; y++) b.set(x, y, z, r > 2.2 ? GLASS : r < 1 ? GLOW : AIR); b.set(x, Y + 36, z, CU_OXI); }
    if (r <= 1.5) b.set(x, Y + 37, z, CU_OXI);
  });
  b.col(cx, cz, Y + 38, Y + 41, ROD);
  F.box(b, 0, Y, -5, 0, Y + 1, -3, AIR); F.set(b, 0, Y, -7, SOURCE);
}
export function airship(b, F, u0, v0) { // the ship floats beside its pier, nose to the mast at the pier's end
  const cy = L0 + 30, [mx, mz] = F.p(u0 > 0 ? u0 - 16 : u0 + 16, v0 + 22);
  for (let y = L0 + 1; y <= cy; y++) { b.set(mx, y, mz, y % 4 === 0 ? CU : CU_CUT); if (y % 4 === 0) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(mx + dx, y, mz + dz, FENCE); }
  b.set(mx, cy + 1, mz, LANTERN);
  for (let dv = -20; dv <= 20; dv++) for (let du = -8; du <= 8; du++) for (let dy = -7; dy <= 7; dy++) {
    const e = (du / 8.2) ** 2 + (dy / 7.2) ** 2 + (dv / 20.3) ** 2;
    if (e <= 1 && e > 0.66) F.set(b, u0 + du, cy + dy, v0 + dv, Math.abs(dv) % 8 === 4 ? WOOL_RED : dy === 0 ? CU_CUT : WOOL);
  }
  F.box(b, u0 - 2, cy - 12, v0 - 7, u0 + 2, cy - 9, v0 + 7, SPRUCE); F.box(b, u0 - 1, cy - 11, v0 - 6, u0 + 1, cy - 10, v0 + 6, AIR);
  for (let v = v0 - 5; v <= v0 + 5; v += 2) { F.set(b, u0 - 2, cy - 10, v, GLASS); F.set(b, u0 + 2, cy - 10, v, GLASS); }
  for (const v of [v0 - 6, v0 + 6]) for (const u of [u0 - 2, u0 + 2]) F.box(b, u, cy - 8, v, u, cy - 7, v, FENCE);
  for (const s of [-1, 1]) F.box(b, u0 + s * 3, cy - 10, v0 - 14, u0 + s * 5, cy - 10, v0 - 12, CU_EXP); // propellers
}

/** Inventors' quarter: an open iron tower in which the pendulum hangs, stopped mid-swing. */
export function pendulumTower(b, F) {
  const Y = L0 + 1, top = Y + 44;
  for (const su of [-1, 1]) for (const sv of [-1, 1]) F.box(b, su * 6, Y, sv * 6, su * 7, top, sv * 7, CU_CUT);
  for (let y = Y + 10; y <= top; y += 11) { F.box(b, -7, y, -7, 7, y, -7, CU_EXP); F.box(b, -7, y, 7, 7, y, 7, CU_EXP); F.box(b, -7, y, -7, -7, y, 7, CU_EXP); F.box(b, 7, y, -7, 7, y, 7, CU_EXP); }
  F.box(b, -8, top + 1, -8, 8, top + 1, 8, DEEP);
  for (let j = 0; j <= 7; j++) F.box(b, -7 + j, top + 2 + j, -7 + j, 7 - j, top + 2 + j, 7 - j, j % 3 === 2 ? CU : CU_EXP);
  F.box(b, 0, top + 10, 0, 0, top + 14, 0, ROD);
  for (let y = top; y >= Y + 9; y--) F.set(b, Math.round((top - y) * 0.11), y, 0, IRON);    // the rod, a little out of plumb
  for (let du = -2; du <= 2; du++) for (let dv = -2; dv <= 2; dv++) for (let dy = -2; dy <= 2; dy++) if (Math.hypot(du, dv, dy) <= 2.4) F.set(b, 4 + du, Y + 7 + dy, dv, GOLD);
  F.box(b, -3, L0, -3, 3, L0, 3, BRASS); F.set(b, 0, Y, 0, SOURCE);
}
