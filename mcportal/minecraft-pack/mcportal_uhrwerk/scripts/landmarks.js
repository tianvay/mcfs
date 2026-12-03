// Clockwork city - the tower in the middle and the one big thing of every quarter.
// F is a frame (core.js): origin in the middle of the quarter, v pointing away from the tower, u to the right of that.
import {
  L0, AIR, BRASS, DIAL, HAND, GEAR, SOCKET, SOURCE, GATE_FRAME, DEEP, DBRICK, DTILE, STONE, ANDE, BRICK, BLACK, CALC, CU, CU_CUT, CU_EXP, CU_WEA, CU_OXI,
  IRON, GOLD, ROD, FENCE, BARS, MAGMA, SHROOM, HAY, COAL, RAW_FE, RAW_CU, BARREL, WOOL_YEL, LOG_OAK, WALLS, GLASS, TINTED, SKY_GLASS, GLOW, LANTERN, CAMPFIRE, SPRUCE, DOAK, WOOL, WOOL_RED, T_WHITE, LEAF, LEAF_F, MOSS, WATER,
  STAIRS, STAIRS_U, SLABS, PANE, E, W, S, N, hash, toSeg,
} from "./core.js";

export const TOWER_STAGE = L0 + 1 + 54; // where one stands in the clock room
export const HOME_GATE = { x: -1, y: L0 + 1, z: 44, axis: "x" }; // the gate home on the square, south of where one arrives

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
  // The gate home (HOME_GATE): a frame of gate stone around an opening 2 wide and 3 high, in an arch of copper
  // with a small clock above. main.js puts the picture into the opening and keeps the frame whole.
  const g = HOME_GATE;
  b.box(g.x - 1, L0, g.z, g.x + 2, L0 + 4, g.z, GATE_FRAME); b.box(g.x, L0 + 1, g.z, g.x + 1, L0 + 3, g.z, AIR);
  // dark stone around the copper, so the frame and its picture stand out; brass on top, a lantern on each pillar
  for (const x of [g.x - 2, g.x + 3]) { b.col(x, g.z, L0 + 1, L0 + 4, DBRICK); b.set(x, L0 + 5, g.z, BRASS); b.set(x, L0 + 6, g.z, LANTERN); }
  b.box(g.x - 1, L0 + 5, g.z, g.x + 2, L0 + 5, g.z, BRASS);
  b.box(g.x - 1, L0 + 6, g.z, g.x + 2, L0 + 6, g.z, DEEP); b.box(g.x, L0 + 6, g.z, g.x + 1, L0 + 6, g.z, DIAL);
  b.box(g.x, L0 + 7, g.z, g.x + 1, L0 + 7, g.z, BRASS);
}

// The dial is a pane of milky glass in a brass rim (one can look out of the clock room through it); the hour marks sit
// in the pane, the two hands and their hub stand one block in front of it.
function dialFace(b, set) { // set(p, q, out, block): p sideways, q upwards, both from the middle; out: blocks in front of the wall
  const hands = [[305, 5.5], [60, 8.5]].map(([deg, len]) => ({ ax: 0, az: 0, bx: len * Math.sin(deg * Math.PI / 180), bz: len * Math.cos(deg * Math.PI / 180), len, ux: Math.sin(deg * Math.PI / 180), uz: Math.cos(deg * Math.PI / 180) }));
  for (let p = -10; p <= 10; p++) for (let q = -10; q <= 10; q++) {
    const r = Math.hypot(p, q);
    if (r > 10.4) continue;
    const m = Math.abs((((Math.atan2(p, q) * 180 / Math.PI + 360) % 360 + 15) % 30) - 15);
    set(p, q, 0, r > 9.3 ? BRASS : r >= 7.4 && m < 3.6 ? HAND : DIAL);
    if (r < 1.2) set(p, q, 1, BRASS); else if (hands.some((h) => toSeg(p, q, h).d <= 0.62)) set(p, q, 1, HAND);
  }
}

/**
 * The great clock tower. Nothing about it is flat: a stepped plinth with three gates, buttresses on the corners that
 * step back twice on the way up, tall windows in stone frames, copper cornices, a corbelled clock room whose four
 * dials (ten past ten) sit back between corner piers, a balcony around it, and a steep copper spire with a lantern.
 * Inside: a stair along the walls, the clock room with the six sockets.
 */
export function tower(b, awake = []) { // awake[i]: the part of quarter i sits in its socket
  const Y = L0 + 1, STAGE = TOWER_STAGE, TOP = STAGE + 22;
  const ringAt = (r, y0, y1, bl) => { b.box(-r, y0, -r, r, y1, -r, bl); b.box(-r, y0, r, r, y1, r, bl); b.box(-r, y0, -r, -r, y1, r, bl); b.box(r, y0, -r, r, y1, r, bl); };
  const cornice = (r, y, k) => { b.box(-r, y, -r, r, y, -r, STAIRS_U[k][S]); b.box(-r, y, r, r, y, r, STAIRS_U[k][N]); b.box(-r, y, -r + 1, -r, y, r - 1, STAIRS_U[k][E]); b.box(r, y, -r + 1, r, y, r - 1, STAIRS_U[k][W]); };
  // plinth and shaft
  b.box(-9, Y, -9, 9, Y + 3, 9, DBRICK); b.box(-8, Y + 4, -8, 8, Y + 6, 8, STONE);
  b.box(-9, Y + 4, -9, 9, Y + 4, -9, STAIRS.stone[S]); b.box(-9, Y + 4, 9, 9, Y + 4, 9, STAIRS.stone[N]); b.box(-9, Y + 4, -8, -9, Y + 4, 8, STAIRS.stone[E]); b.box(9, Y + 4, -8, 9, Y + 4, 8, STAIRS.stone[W]);
  b.box(-7, Y + 7, -7, 7, STAGE - 5, 7, BRICK);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // buttresses: three blocks out at the foot, one at the top
    const col = (r0, r1, y0, y1, bl) => b.box(Math.min(sx * r0, sx * r1), y0, Math.min(sz * r0, sz * r1), Math.max(sx * r0, sx * r1), y1, Math.max(sz * r0, sz * r1), bl);
    col(7, 10, Y, Y + 16, STONE); col(7, 9, Y + 17, Y + 34, STONE); col(7, 8, Y + 35, STAGE - 5, STONE);
    for (const [r, y] of [[10, Y + 17], [9, Y + 35]]) { b.set(sx * r, y, sz * r, SLABS.stone[0]); b.set(sx * r, y, sz * (r - 1), SLABS.stone[0]); b.set(sx * (r - 1), y, sz * r, SLABS.stone[0]); }
    b.col(sx * 8, sz * 8, Y + 7, STAGE - 5, BRASS);
  }
  b.box(-6, Y, -6, 6, STAGE - 2, 6, AIR);
  for (let y = Y + 8; y < STAGE - 6; y += 9) { // per round of the stair: a copper cornice, a tall window in a stone frame, a light
    cornice(8, y - 1, "cut"); ringAt(8, y, y, CU_CUT);
    for (const [fx, fz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const at = (p, r) => [fx ? fx * r : p, fz ? fz * r : p];
      for (let p = -1; p <= 1; p++) { const [x, z] = at(p, 7); b.col(x, z, y + 2, y + 5, PANE); b.set(x, y + 6, z, p ? BRICK : PANE); }
      for (const p of [-2, 2]) { const [x, z] = at(p, 8); b.col(x, z, y + 1, y + 6, STONE); }
      for (let p = -2; p <= 2; p++) { const [x, z] = at(p, 8); b.set(x, y + 7, z, Math.abs(p) === 2 ? SLABS.stone[0] : STONE); if (Math.abs(p) < 2) b.set(x, y + 1, z, SLABS.stone[1]); }
      const [gx, gz] = at(0, 6); b.set(gx, y + 7, gz, GLOW);
    }
  }
  for (const [fx, fz] of [[0, -1], [-1, 0], [1, 0]]) { // gates: north, east, west - through plinth and wall, under a brass arch
    for (let r = 6; r <= 9; r++) for (let p = -1; p <= 1; p++) { const x = fx ? fx * r : p, z = fz ? fz * r : p; b.col(x, z, Y, Y + 3, AIR); }
    for (let p = -2; p <= 2; p++) { const x = fx ? fx * 9 : p, z = fz ? fz * 9 : p; if (Math.abs(p) === 2) b.col(x, z, Y, Y + 4, BRASS); else b.set(x, Y + 4, z, BRASS); }
    b.set(fx ? fx * 10 : 0, Y + 4, fz ? fz * 10 : 0, LANTERN);
  }
  // the clock room: carried out on three steps of corbels, wider than the shaft
  for (const [r, y, bl] of [[8, STAGE - 4, STONE], [9, STAGE - 3, STONE], [10, STAGE - 2, DBRICK]]) { b.box(-r, y, -r, r, y, r, bl); cornice(r + 1, y, "stone"); }
  b.box(-6, STAGE - 4, -6, 6, STAGE - 2, 6, AIR);
  b.box(-13, STAGE - 1, -13, 13, STAGE - 1, 13, DEEP); cornice(14, STAGE - 1, "deep"); // the balcony
  ringAt(13, STAGE, STAGE, FENCE);
  b.box(-11, STAGE - 1, -11, 11, TOP, 11, STONE); b.box(-10, STAGE, -10, 10, TOP - 1, 10, AIR);
  b.box(-10, STAGE - 1, -10, 10, STAGE - 1, 10, DOAK); b.box(5, STAGE - 1, -3, 6, STAGE - 1, 5, AIR);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // corner piers: the dials sit back between them
    b.box(Math.min(sx * 11, sx * 12), STAGE, Math.min(sz * 11, sz * 12), Math.max(sx * 11, sx * 12), TOP, Math.max(sz * 11, sz * 12), DBRICK);
    b.col(sx * 12, sz * 12, STAGE, TOP, BRASS);
    b.set(sx * 13, STAGE + 1, sz * 13, LANTERN);
  }
  ringAt(12, TOP - 1, TOP, CU_CUT); cornice(12, TOP - 2, "cut");
  // the stair: six flights along the walls, two wide, a landing in every corner
  for (let n = 0; n < 6; n++) for (let j = 0; j < 9; j++) {
    const y = Y + 9 * n + j, side = n % 4;
    if (side === 0) b.box(-4 + j, y, 5, -4 + j, y, 6, STAIRS.stone[E]);
    if (side === 1) b.box(5, y, 4 - j, 6, y, 4 - j, STAIRS.stone[N]);
    if (side === 2) b.box(4 - j, y, -6, 4 - j, y, -5, STAIRS.stone[W]);
    if (side === 3) b.box(-6, y, -4 + j, -5, y, -4 + j, STAIRS.stone[S]);
    if (j === 8) { const [x, z] = [[5, 5], [5, -6], [-6, -6], [-6, 5]][side]; b.box(x, y, z, x + 1, y, z + 1, STONE); }
  }
  dialFace(b, (p, q, o, bl) => b.set(p, STAGE + 11 + q, -11 - o, bl)); dialFace(b, (p, q, o, bl) => b.set(-p, STAGE + 11 + q, 11 + o, bl));
  dialFace(b, (p, q, o, bl) => b.set(11 + o, STAGE + 11 + q, p, bl)); dialFace(b, (p, q, o, bl) => b.set(-11 - o, STAGE + 11 + q, -p, bl));
  for (const [x, z] of [[9, -11], [-9, 11], [11, 9], [-11, -9]]) b.col(x, z, STAGE, STAGE + 1, AIR); // doors to the balcony, beside the dials
  for (let i = 0; i < 6; i++) { const a = (30 + i * 60) * Math.PI / 180; b.set(Math.round(4 * Math.sin(a)), STAGE, Math.round(-4 * Math.cos(a)), awake[i] ? SOURCE : SOCKET); }
  b.col(0, 0, STAGE, STAGE + 2, GEAR); b.box(-1, STAGE + 3, -1, 1, STAGE + 3, 1, GEAR);
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) b.set(x, STAGE, z, LANTERN);
  // the spire: eaves that reach out, a steep copper roof, an open lantern, a cap and a rod
  b.box(-13, TOP + 1, -13, 13, TOP + 1, 13, CU_CUT); cornice(13, TOP, "cut");
  let y = TOP + 2;
  for (let r = 12; r >= 4; r--) { b.box(-r, y, -r, r, y + 1, r, r % 4 === 0 ? CU_WEA : CU_OXI); y += 2; }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.col(sx * 3, sz * 3, y, y + 3, CU_CUT); b.col(sx * 12, sz * 12, TOP + 2, TOP + 5, CU_OXI); b.col(sx * 12, sz * 12, TOP + 6, TOP + 8, ROD); }
  b.box(-3, y - 1, -3, 3, y - 1, 3, CU_CUT); b.box(-1, y, -1, 1, y + 1, 1, GLOW);
  b.box(-4, y + 4, -4, 4, y + 4, 4, CU_CUT);
  for (let r = 3; r >= 0; r--) b.box(-r, y + 5 + (3 - r), -r, r, y + 5 + (3 - r), r, CU_OXI);
  b.col(0, 0, y + 9, y + 15, ROD);
}

/**
 * A giant gear wheel standing upright: rim with teeth, six spokes, a brass hub. alongX: the wheel lies in the plane
 * of x and height (one looks at it from north or south), otherwise in the plane of z and height.
 * The city is full of them - they stand still and link works nobody sees. yBase: where its stand begins (none without).
 */
export function bigGear(b, cx, cy, cz, r, alongX, thick = 1, phase = 0, yBase = null) {
  const teeth = Math.max(8, Math.round(r * 0.9)), SIX = Math.PI / 3;
  for (let p = -r - 2; p <= r + 2; p++) for (let q = -r - 2; q <= r + 2; q++) {
    const d = Math.hypot(p, q), ang = Math.atan2(q, p);
    let bl = 0;
    if (d <= Math.max(1.5, r * 0.12)) bl = BRASS;
    else if (d <= Math.max(2.6, r * 0.24)) bl = CU;
    else if (d <= r - 2.4) { const a6 = (((ang % SIX) + SIX) % SIX); if (d * Math.sin(Math.min(a6, SIX - a6)) <= Math.max(0.7, r * 0.05)) bl = CU_EXP; }
    else if (d <= r) bl = d > r - 1.2 ? CU_EXP : hash(p + cx, q + cy, 21) < 0.25 ? CU_WEA : CU_EXP;
    else if (d <= r + 1.7 && Math.cos(ang * teeth + phase) > 0.15) bl = hash(p + cx, q, 22) < 0.2 ? CU_WEA : CU_EXP;
    if (!bl) continue;
    for (let t = 0; t < thick; t++) { if (alongX) b.set(cx + p, cy + q, cz + t, bl); else b.set(cx + t, cy + q, cz + p, bl); }
  }
  for (let t = -1; t <= thick; t++) { if (alongX) b.set(cx, cy, cz + t, BRASS); else b.set(cx + t, cy, cz, BRASS); } // the axle
  if (yBase !== null) gearStand((p, y, t, bl) => (alongX ? b.set(cx + p, y, cz + t, bl) : b.set(cx + t, y, cz + p, bl)), cy, yBase, -3, thick + 2);
}

/**
 * What a great wheel stands on: an A-frame before and one behind it, from the ground (or out of the steam) up to
 * the hub, a bearing on each, the axle through both. put(p, y, t, block): p across the wheel, t along its axle.
 */
export function gearStand(put, cy, yBase, t0, t1, slope = 0.3) {
  const leg = (y) => (y % 6 === 0 ? CU_EXP : DBRICK);
  for (const t of [t0, t1]) {
    for (let y = yBase; y <= cy; y++) {
      const d = cy - y, off = Math.round(d * slope);
      for (const s of [-1, 1]) { put(s * off, y, t, leg(y)); put(s * (off + 1), y, t, leg(y)); }
      if (d > 4 && d % 12 === 0) for (let p = -off; p <= off; p++) put(p, y, t, DEEP);                 // cross beams
    }
    const foot = Math.round((cy - yBase) * slope);
    for (const s of [-1, 1]) for (let p = foot - 1; p <= foot + 2; p++) for (let y = yBase; y <= yBase + 2; y++) put(s * p, y, t, DEEP);
    for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) put(p, cy + q, t, Math.abs(p) + Math.abs(q) <= 1 ? BRASS : Math.max(Math.abs(p), Math.abs(q)) === 2 ? CU_CUT : CU);
  }
  for (let t = t0; t <= t1; t++) put(0, cy, t, BRASS);
}

/** A brick stack that narrows towards the top and smokes. */
export function smokestack(b, x, z, y0, h, r0, r1 = Math.max(1.5, r0 - 1.2)) {
  const R = Math.ceil(r0) + 2;
  for (let k = 0; k <= h; k++) {
    const r = k < 3 ? r0 + 0.8 : r0 + (r1 - r0) * k / h, top = k >= h - 1;
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
      const d = Math.hypot(dx, dz);
      if (d > r) continue;
      if (top && d < r - 1.1) { if (k === h - 1) { b.set(x + dx, y0 + k - 1, z + dz, HAY); b.set(x + dx, y0 + k, z + dz, CAMPFIRE); } continue; }
      b.set(x + dx, y0 + k, z + dz, k < 3 ? DBRICK : top || k % 9 === 8 ? BLACK : BRICK);
    }
  }
}

// ---- what stands in the yards: every quarter has its own things, two of each ---------------------------------------------
const ball = (b, x, y, z, rx, ry, rz, pick) => {
  for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) for (let dz = -Math.ceil(rz); dz <= Math.ceil(rz); dz++) {
    const d = Math.hypot(dx / rx, dy / ry, dz / rz);
    if (d <= 1) { const bl = pick(dx, dy, dz, d); if (bl !== null) b.set(x + dx, y + dy, z + dz, bl); }
  }
};
const disc = (b, x, y, z, r, pick) => { for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++) { const d = Math.hypot(dx, dz); if (d <= r) { const bl = pick(d, dx, dz); if (bl !== null) b.set(x + dx, y, z + dz, bl); } } };

/** Weather works: a wind wheel on a mast, or a storm ball that catches lightning. */
function propWeather(b, { x, z, h, alongX }, Y) {
  if (h & 1) {
    const hub = Y + 9 + h, at = (p, y, bl) => (alongX ? b.set(x + p, y, z + 1, bl) : b.set(x + 1, y, z + p, bl));
    disc(b, x, Y, z, 1.5, () => DBRICK); b.col(x, z, Y + 1, hub, CU_CUT); b.col(x, z, hub + 1, hub + 2, ROD);
    for (let k = 1; k <= 4; k++) { at(k, hub, SPRUCE); at(-k, hub, SPRUCE); at(0, hub + k, SPRUCE); at(0, hub - k, SPRUCE); }
    for (let k = 2; k <= 4; k++) { at(k, hub + 1, WOOL); at(-k, hub - 1, WOOL); at(-1, hub + k, WOOL); at(1, hub - k, WOOL); } // the sails
    at(0, hub, BRASS);
  } else {
    const top = Y + 7 + h;
    disc(b, x, Y, z, 2.3, (d) => (d > 1.3 ? CU_WEA : DBRICK)); b.col(x, z, Y + 1, top - 3, IRON);
    for (const y of [Y + 3, Y + 6]) disc(b, x, y, z, 1.5, (d) => (d > 0.5 ? CU_EXP : null));                       // coils around the mast
    ball(b, x, top, z, 2.4, 2.4, 2.4, (dx, dy, dz, d) => (d > 0.62 ? SKY_GLASS : dx === 0 && dz === 0 ? GLOW : AIR));
    b.col(x, z, top + 3, top + 5, ROD);
  }
}

/** Canal quarter: a round basin with a fountain post, or a loading crane with barrels. */
function propCanal(b, { x, z, h, alongX }, Y) {
  if (h & 1) {
    disc(b, x, L0, z, 3.3, (d) => (d > 2.3 ? STONE : WATER)); disc(b, x, L0 - 1, z, 2.3, () => DBRICK);
    disc(b, x, Y, z, 3.3, (d, dx, dz) => (d > 2.3 && (dx + dz) % 3 !== 0 ? WALLS.stone : null));
    b.col(x, z, L0, Y + 1, STONE); b.set(x, Y + 2, z, CU_OXI); b.set(x, Y + 3, z, LANTERN);
  } else {
    const top = Y + 5 + (h >> 1), at = (p, y, bl) => (alongX ? b.set(x + p, y, z, bl) : b.set(x, y, z + p, bl));
    b.col(x, z, Y, top, LOG_OAK);
    for (let p = -1; p <= 3; p++) at(p, top, DOAK);
    at(1, top - 1, WALLS.oak); at(3, top - 1, BARS); at(3, top - 2, BARS); at(3, top - 3, BARREL);                  // strut, rope, the load
    for (const [dx, dz, n] of [[-2, -2, 2], [-2, -1, 1], [-1, -2, 1], [2, 2, 2], [1, 2, 1]]) for (let k = 0; k < n; k++) b.set(x + dx, Y + k, z + dz, BARREL);
    b.set(x - 2, Y + 2, z - 2, LANTERN);
  }
}

/** Glasshouse garden: a tree on a patch of moss, or a bed with a glass bell. */
function propGarden(b, { x, z, h }, Y) {
  disc(b, x, L0, z, 3.3, (d, dx, dz) => (d < 2.6 || hash(x + dx, z + dz, 41) < 0.5 ? MOSS : null));
  if (h & 1 || h === 6) {
    const top = Y + 2 + (h >> 1);
    b.col(x, z, Y, top, LOG_OAK);
    ball(b, x, top + 2, z, 3.2, 2.6, 3.2, (dx, dy, dz, d) => (dx === 0 && dz === 0 && dy < 0 ? null : d > 0.75 && hash(x + dx + dy, z + dz, 42) < 0.3 ? null : hash(x + dx, z + dz + dy, 43) < 0.3 ? LEAF_F : LEAF));
    for (const [dx, dz] of [[2, -2], [-2, 1]]) b.set(x + dx, Y, z + dz, LEAF_F);
  } else {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let k = 0; k <= 2; k++) {
      const edge = Math.abs(dx) === 1 && Math.abs(dz) === 1;
      if (k === 2) b.set(x + dx, Y + k, z + dz, edge ? CU_OXI : GLASS); else if (dx || dz) b.set(x + dx, Y + k, z + dz, edge ? CU_OXI : GLASS);
    }
    b.set(x, Y, z, LEAF_F); b.set(x, Y + 3, z, LANTERN);
    for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2]]) b.set(x + dx, Y, z + dz, hash(x + dx, z + dz, 44) < 0.5 ? LEAF_F : LEAF);
  }
}

/** Airship harbour: a small balloon on its rope, or a wind sock over stacked freight. */
function propHarbour(b, { x, z, h, alongX }, Y) {
  if (h & 1) {
    const cy = Y + 11 + h, col = [WOOL_RED, WOOL, WOOL_YEL][h % 3];
    b.set(x, Y, z, IRON); b.col(x, z, Y + 1, cy - 5, FENCE);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { b.set(x + dx, cy - 4, z + dz, SPRUCE); if (dx && dz) b.set(x + dx, cy - 3, z + dz, FENCE); } // the basket
    ball(b, x, cy, z, 3.2, 2.7, 3.2, (dx, dy, dz, d) => (d < 0.55 ? AIR : (alongX ? dx : dz) % 2 === 0 ? col : WOOL));
    b.set(x, cy - 3, z, AIR);
  } else {
    const top = Y + 7 + h, at = (p, y, bl) => (alongX ? b.set(x + p, y, z, bl) : b.set(x, y, z + p, bl));
    b.col(x, z, Y, top, IRON); b.set(x, top + 1, z, ROD);
    for (let p = 1; p <= 4; p++) at(p, top - (p > 2 ? 1 : 0), p % 2 ? WOOL_RED : WOOL);                                // the wind sock
    for (const [dx, dz, n] of [[2, 2, 3], [2, 1, 2], [1, 2, 1], [-2, -2, 2], [-2, -1, 1], [-2, 2, 1]]) for (let k = 0; k < n; k++) b.set(x + dx, Y + k, z + dz, (dx + dz + k) % 2 ? BARREL : SPRUCE);
  }
}

/** Inventors' quarter: a coil tower that hums, or a small observatory with its telescope. */
function propInventor(b, { x, z, h, alongX }, Y) {
  if (h & 1) {
    const top = Y + 8 + h;
    disc(b, x, Y, z, 2.3, () => DBRICK); b.col(x, z, Y + 1, top, CU);
    for (let y = Y + 2; y < top - 1; y += 2) disc(b, x, y, z, 1.5, (d) => (d > 0.5 ? CU_EXP : null));             // the windings
    disc(b, x, top, z, 3.2, (d) => (d > 1.6 ? CU_CUT : BRASS)); disc(b, x, top + 1, z, 2.3, (d) => (d > 1.2 ? CU_CUT : GLOW));
    b.col(x, z, top + 2, top + 4, ROD);
  } else {
    disc(b, x, Y, z, 3.3, () => STONE); disc(b, x, Y + 1, z, 3.3, (d) => (d > 2.3 ? STONE : AIR));
    for (let dy = 0; dy <= 3; dy++) disc(b, x, Y + 2 + dy, z, Math.sqrt(11 - dy * dy), (d, dx, dz) => {
      const R = Math.sqrt(11 - dy * dy), slit = alongX ? dz === 0 && dx > 0 : dx === 0 && dz > 0;
      return d > R - 1.2 ? (slit ? AIR : CU_OXI) : dy === 3 ? CU_OXI : AIR;
    });
    for (let k = 0; k <= 4; k++) b.set(x + (alongX ? k : 0), Y + 2 + k, z + (alongX ? 0 : k), k === 4 ? GLASS : BRASS); // the telescope looks out of the slit
    b.set(x, Y + 1, z, GLOW);
  }
}

const PROPS = [null, propWeather, null, propCanal, propGarden, propHarbour, propInventor];
/** A thing for a yard that fits the quarter (lot.q: 1 weather works .. 6 inventors; the foundry has its stacks). */
export function yardProp(b, lot) { PROPS[lot.q](b, lot, L0 + 1); }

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

/**
 * Foundry: a great smelter. Two blast furnaces with their hoists and hot stoves, glowing metal that runs in channels
 * to the casting pit under a crane, three tall stacks, heaps of coal and ore - and in the middle the great gear on its stand.
 */
export function foundry(b, F) {
  const Y = L0 + 1, cy = L0 + 22, HF = 38;
  F.box(b, -7, Y, -3, 7, Y + 1, 3, STONE); F.box(b, -8, Y, -4, 8, Y, 4, DBRICK);
  for (let p = -19; p <= 19; p++) for (let q = -19; q <= 19; q++) {
    const r = Math.hypot(p, q), m = Math.abs((((Math.atan2(p, q) * 180 / Math.PI + 360) % 360 + 15) % 30) - 15);
    if (r <= 3.5) F.box(b, p, cy + q, -1, p, cy + q, 1, BRASS);
    else if (r > 12.5 && r <= 16) F.box(b, p, cy + q, -1, p, cy + q, 1, GEAR);
    else if (r > 16 && r <= 18.7 && m < 6) F.box(b, p, cy + q, -1, p, cy + q, 1, GEAR);
    else if (r <= 12.5 && (Math.abs(p) <= 1 || Math.abs(q) <= 1 || Math.abs(Math.abs(p) - Math.abs(q)) <= 1)) F.set(b, p, cy + q, 0, GEAR);
  }
  gearStand((p, y, t, bl) => F.set(b, p, y, t, bl), cy, Y, -3, 3);

  // the casting floor: channels in the paving from both furnaces to the pit, a crane with its ladle above
  for (let u = -22; u <= 22; u++) for (let v = 6; v <= 16; v++) {
    const pit = Math.abs(u) <= 4 && v >= 7 && v <= 15, run = v >= 10 && v <= 12 && Math.abs(u) > 4;
    if (pit) F.set(b, u, L0, v, Math.abs(u) === 4 || v === 7 || v === 15 ? BLACK : SHROOM);
    else if (run) F.set(b, u, L0, v, v === 11 ? SHROOM : BLACK);
  }
  for (const su of [-1, 1]) for (const v of [8, 14]) F.box(b, su * 6, Y, v, su * 6, Y + 11, v, DEEP);
  for (const su of [-1, 1]) F.box(b, su * 6, Y + 12, 7, su * 6, Y + 12, 15, DEEP);
  F.box(b, -7, Y + 12, 11, 7, Y + 12, 11, DEEP); F.box(b, -1, Y + 12, 10, 1, Y + 12, 12, BRASS);
  F.box(b, 0, Y + 8, 11, 0, Y + 11, 11, BARS);
  F.box(b, -1, Y + 5, 10, 1, Y + 7, 12, BLACK); F.box(b, 0, Y + 6, 11, 0, Y + 7, 11, SHROOM);

  for (const s of [-1, 1]) {
    // blast furnace: a belly, a shaft that narrows, a throat; glow behind bars at the foot, a platform and a bell on top
    const [fx, fz] = F.p(s * 28, 8), prof = (k) => (k < 10 ? 6.2 + k * 0.14 : k < 30 ? 7.6 - (k - 10) * 0.14 : 4.6);
    b.area(fx - 9, fz - 9, fx + 9, fz + 9, (x, z) => {
      const d = Math.hypot(x - fx, z - fz), sect = (((Math.atan2(z - fz, x - fx) / (Math.PI / 4)) % 1) + 1) % 1;
      for (let k = 0; k <= HF; k++) {
        const R = prof(k);
        if (d > R) continue;
        if (d > R - 1.6) b.set(x, Y + k, z, k >= 1 && k <= 3 && sect > 0.3 && sect < 0.7 ? BARS : k % 7 === 6 ? CU_EXP : k >= 30 ? DBRICK : BLACK);
        else b.set(x, Y + k, z, k < 5 ? MAGMA : AIR);
      }
      if (d <= 7.2 && d > 3) b.set(x, Y + HF + 1, z, DEEP);
      if (d <= 7.2 && d > 6.2) b.set(x, Y + HF + 2, z, FENCE);
      for (let j = 0; j < 4; j++) if (d <= 3.2 - j) b.set(x, Y + HF + 1 + j, z, j === 3 ? BRASS : CU);
    });
    // the inclined hoist that carries ore and coal to the top
    for (let t = 0; t <= HF + 1; t++) {
      const v = 30 - Math.round(t * 14 / (HF + 1));
      for (const du of [-1, 1]) F.set(b, s * 28 + du, Y + t, v, DEEP);
      if (t % 3 === 0) F.set(b, s * 28, Y + t, v, IRON);
      if (v === 26 || v === 21) for (const du of [-1, 1]) F.box(b, s * 28 + du, Y, v, s * 28 + du, Y + t - 1, v, DBRICK);
    }
    F.box(b, s * 27, Y, 31, s * 29, Y + 1, 33, BLACK); F.box(b, s * 28, Y + 1, 32, s * 28, Y + 2, 32, RAW_FE);  // the skip at its foot
    // hot stoves: two domed cylinders and the blast pipe to the furnace
    for (const [u, v] of [[32, -7], [30, -17]]) {
      const [hx, hz] = F.p(s * u, v);
      b.area(hx - 5, hz - 5, hx + 5, hz + 5, (x, z) => {
        const d = Math.hypot(x - hx, z - hz);
        if (d <= 4.2) for (let k = 0; k <= 21; k++) b.set(x, Y + k, z, k % 5 === 4 ? BLACK : CU_EXP);
        for (let j = 0; j < 4; j++) if (d <= 3.4 - j) b.set(x, Y + 22 + j, z, j === 3 ? ROD : CU);
      });
    }
    F.box(b, s * 31, Y + 16, -14, s * 31, Y + 17, -10, CU); F.box(b, s * 31, Y + 16, -4, s * 31, Y + 17, 2, CU);
    // the gas main: from the furnace top down to the stack
    for (let t = 0; t <= 28; t++) {
      const u = Math.round(28 - t * 10 / 28), v = Math.round(13 + t * 13 / 28), y = Y + Math.round(HF - t * 14 / 28);
      F.box(b, s * u, y, v, s * u, y + 1, v, t % 7 === 3 ? CU : CU_EXP);
    }
    const [cx, cz] = F.p(s * 17, 28); smokestack(b, cx, cz, Y, 58, 3.6, 2.4);
    // heaps: coal and ore
    for (const [u, v, r, bl, alt] of [[12, -22, 4.5, COAL, COAL], [20, -26, 4, RAW_FE, RAW_CU]]) {
      const [px, pz] = F.p(s * u, v);
      b.area(px - 5, pz - 5, px + 5, pz + 5, (x, z) => {
        const d = Math.hypot(x - px, z - pz) + hash(x, z, 31) * 1.2;
        if (d <= r) for (let k = 0; k <= Math.round((r - d) * 0.9); k++) b.set(x, Y + k, z, hash(x + k, z, 32) < 0.25 ? alt : bl);
      });
    }
  }
  const [mx, mz] = F.p(0, 33); smokestack(b, mx, mz, Y, 68, 3.8, 2.5);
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
export function airship(b, F, u0, v0, there = true) { // the ship floats beside its pier, nose to the mast at the pier's end
  const cy = L0 + 30, [mx, mz] = F.p(u0 > 0 ? u0 - 16 : u0 + 16, v0 + 22);
  for (let y = L0 + 1; y <= cy; y++) { b.set(mx, y, mz, y % 4 === 0 ? CU : CU_CUT); if (y % 4 === 0) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(mx + dx, y, mz + dz, FENCE); }
  b.set(mx, cy + 1, mz, LANTERN);
  if (!there) return; // the harbour sleeps: only the mast waits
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
