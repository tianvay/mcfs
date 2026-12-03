// Clockwork city (M29, second own dimension) - the plan of the city.
// makeCity(seed) lays everything out (plates, streets, railway, lots) but paints nothing; genRegion() paints one region
// of 64 x 64 columns and returns it as boxes, so the game can build region by region and stop anywhere.
// Pure: no @minecraft/server. Looks: parts.js and landmarks.js. Pictures: tools/uhrwerk_preview.mjs.
//
// The city from above is a clock face: the tower in the middle, six quarters where 1, 3, 5, 7, 9 and 11 would be.
// Streets and rails of Minecraft only run straight or diagonal, so the "hands" to 1, 5, 7 and 11 leave the square
// diagonally and turn north or south at the quarter.
import {
  SEA_Y, REGION, WORLD_RADIUS, L0, RAIL, Buf, rng, seg, toSeg, frame, chain, dirOf, DIRV, E, S, W, N,
  BRICK, STONE, TUFFB, TUFF, CALC, BLACK, DBRICK, MUD, T_ORANGE, T_WHITE, T_PURPLE, SPRUCE, DOAK, CU, CU_CUT, CU_EXP, CU_WEA, CU_OXI,
  GLASS, TINTED, WOOL_RED, WOOL_YEL, WOOL_CYAN, DIAL, LANTERN, SLAB,
} from "./core.js";
import * as P from "./parts.js";
import * as LM from "./landmarks.js";

export { BLOCKS, KIND, REGION, WORLD_RADIUS, L0, RAIL, SEA_Y, Y0, H } from "./core.js";
import * as C from "./core.js";
export const CENTRE_R = 150, SQUARE_R = 56, GALLERY = [62, 88], Q_DIST = 520, Q_R = 170, STATION_IN = 120;

// The quarters clockwise from one o'clock. part: the piece of the clock that lies there. plaza: room the landmark takes.
export const QUARTERS = [
  { id: "wetterwerk", name: "Wetterwerk", part: "Sturmfeder", x: 260, z: -450, dir: N, plaza: 46 },
  { id: "giesserei", name: "Gießerei", part: "Großes Zahnrad", x: 520, z: 0, dir: E, plaza: 42 },
  { id: "kanal", name: "Kanalviertel", part: "Ankerhemmung", x: 260, z: 450, dir: S, plaza: 26 },
  { id: "glashaus", name: "Glashaus-Garten", part: "Uhrglas", x: -260, z: 450, dir: S, plaza: 30 },
  { id: "hafen", name: "Luftschiffhafen", part: "Zeiger", x: -520, z: 0, dir: W, plaza: 22 },
  { id: "erfinder", name: "Erfinderviertel", part: "Pendel", x: -260, z: -450, dir: N, plaza: 26 },
];

// How the houses of a district look. Index 0 is the old town around the tower, 1..6 the quarters.
const STYLES = [
  { walls: [BRICK, STONE, TUFFB], bases: [STONE, DBRICK], trim: CU_CUT, roofs: ["tile", "cut"], roofBlock: CU_CUT, awn: [WOOL_RED, WOOL_YEL], kinds: { town: 0.85, tower: 0.15 }, floors: [3, 5] },
  { walls: [STONE, CALC, TUFF], bases: [STONE], trim: CU_WEA, roofs: ["wea", "stone"], roofBlock: CU_WEA, awn: [WOOL_CYAN], kinds: { town: 0.8, tower: 0.2 }, floors: [2, 4] },
  { walls: [BLACK, BRICK], bases: [BLACK, DBRICK], trim: CU_EXP, roofs: ["exp", "brick"], roofBlock: CU_EXP, awn: [WOOL_RED], kinds: { town: 0.55, hall: 0.4, tower: 0.05 }, floors: [2, 3] },
  { walls: [BRICK, MUD, T_ORANGE], bases: [STONE, MUD], trim: CU_OXI, roofs: ["oxi", "brick"], roofBlock: CU_OXI, awn: [WOOL_YEL, WOOL_CYAN], kinds: { town: 0.95, tower: 0.05 }, floors: [3, 5] },
  { walls: [CALC, T_WHITE], bases: [CALC, STONE], trim: CU_OXI, roofs: ["oxi", "cut"], roofBlock: CU_OXI, awn: [WOOL_YEL], kinds: { town: 0.45, green: 0.55 }, floors: [2, 3] },
  { walls: [SPRUCE, TUFFB, DOAK], bases: [TUFFB, STONE], trim: CU_CUT, roofs: ["oak", "cut"], roofBlock: CU_CUT, awn: [WOOL_RED, WOOL_CYAN], kinds: { town: 0.8, hall: 0.15, tower: 0.05 }, floors: [2, 3] },
  { walls: [T_PURPLE, MUD, TUFFB], bases: [TUFFB, MUD], trim: CU, roofs: ["cut", "tile"], roofBlock: CU_EXP, awn: [WOOL_YEL], kinds: { town: 0.6, tower: 0.4 }, floors: [2, 4] },
];

const rad = (deg) => deg * Math.PI / 180;
const polar = (cx, cz, deg, r) => ({ x: Math.round(cx + r * Math.sin(rad(deg))), z: Math.round(cz - r * Math.cos(rad(deg))) });
const pt = ([x, z]) => ({ x, z });

// A generator: the game runs it a few milliseconds per tick (yield = "may pause here"); makeCity() runs it in one go.
export function* planCity(seed = 1) {
  const rnd = rng(seed * 7919 + 13), features = [];
  const meta = { spawn: { x: 0, y: L0 + 1, z: 34 }, homeGate: { ...LM.HOME_GATE }, stations: [], tubes: [], sockets: [], sources: [], landmarks: [], checks: [], rails: [], houses: 0, lots: 0 };
  const city = { seed, features, meta, index: new Map(), awake: [true, true, true, true, true, true] };
  // draw(b, awake); dyn: what it paints depends on which quarters are awake
  const add = (layer, [x0, z0, x1, z1], draw, dyn = false) => features.push({ layer, x0: Math.floor(x0), z0: Math.floor(z0), x1: Math.ceil(x1), z1: Math.ceil(z1), draw, dyn });
  const box = (s, m) => [Math.min(s.ax, s.bx) - m, Math.min(s.az, s.bz) - m, Math.max(s.ax, s.bx) + m, Math.max(s.az, s.bz) + m];
  const check = (what, x, y, z, near = 1) => meta.checks.push({ what, x, y, z, near });

  // --- plates ---------------------------------------------------------------------------------------------------------
  const shapes = [seg(0, 0, 0, 0, { r: CENTRE_R })];
  const Q = QUARTERS.map((q, i) => ({ ...q, i, F: frame(q.x, q.z, q.dir) }));
  for (const q of Q) shapes.push(seg(q.x, q.z, q.x, q.z, { r: Q_R }));
  const PIERS = [-70, 0, 70];
  for (const u of PIERS) { const [ax, az] = Q[4].F.p(u, 150), [bx, bz] = Q[4].F.p(u, 205); shapes.push(seg(ax, az, bx, bz, { r: 8 })); }
  for (const q of Q) { // the way from the tower: where it starts, bends, ends; a resting place half way; the station
    const [fx, fz] = DIRV[q.dir], sx = Math.sign(q.x), sz = Math.sign(q.z), diag = q.z !== 0;
    q.bend = diag ? { x: q.x, z: sz * Math.abs(q.x) } : null;
    q.avenue = [diag ? { x: sx * 41, z: sz * 41 } : { x: sx * 58, z: 0 }, ...(diag ? [q.bend] : []), { x: q.x - fx * q.plaza, z: q.z - fz * q.plaza }];
    q.rest = diag ? { x: sx * 184, z: sz * 184, px: -sz * 6.5, pz: sx * 6.5 } : { x: sx * 250, z: 0, px: 0, pz: 9 };
    shapes.push(seg(q.rest.x, q.rest.z, q.rest.x, q.rest.z, { r: 13 }));
    q.S = { x: q.x - fx * STATION_IN, z: q.z - fz * STATION_IN }; q.SF = frame(q.S.x, q.S.z, q.dir);
    q.railStart = diag ? { x: sx * 54, z: sz * 54 } : { x: sx * 76, z: 0 };
  }
  for (const s of shapes) s.box = box(s, s.r);
  city.onPlate = (x, z, m = 0) => {
    for (const s of shapes) if (x >= s.box[0] && x <= s.box[2] && z >= s.box[1] && z <= s.box[3] && toSeg(x, z, s).d <= s.r - m) return true;
    return false;
  };
  const district = (x, z) => { if (Math.hypot(x, z) <= CENTRE_R + 20) return 0; let best = 0, bd = 1e9; for (const q of Q) { const d = Math.hypot(x - q.x, z - q.z); if (d < bd) { bd = d; best = q.i + 1; } } return best; };

  // --- the railway ------------------------------------------------------------------------------------------------------
  const right = (dir) => [-DIRV[dir][1], DIRV[dir][0]];
  const link = (A, dA, B2, dB) => { // from A heading dA to B2 arriving with dB: straight on, one diagonal, straight in
    if (dA[0] === dB[0] && dA[1] === dB[1]) return [];
    const dx = B2.x - A.x, dz = B2.z - A.z, a = dx * dA[0] + dz * dA[1], c = dx * dB[0] + dz * dB[1], k = Math.min(a, c) - 40;
    return [{ x: A.x + dA[0] * (a - k), z: A.z + dA[1] * (a - k) }, { x: B2.x - dB[0] * (c - k), z: B2.z - dB[1] * (c - k) }];
  };
  const ringPts = [];
  for (const q of Q) {
    const next = Q[(q.i + 1) % 6], A = pt(q.SF.p(-24, 0)), B2 = pt(q.SF.p(24, 0)), A2 = pt(next.SF.p(-24, 0));
    ringPts.push(A, B2, ...link(B2, right(q.dir), A2, right(next.dir)));
  }
  const ringCells = chain([...ringPts, ringPts[0]]); ringCells.pop();
  const lines = [{ id: "ring", name: "Ringbahn", pts: [...ringPts, ringPts[0]], cells: ringCells, closed: true }];
  for (const q of Q) { const pts = [q.railStart, ...(q.bend ? [q.bend] : []), pt(q.SF.p(0, -7))]; lines.push({ id: `zeiger${q.i}`, name: `Zeigerbahn ${q.name}`, pts, cells: chain(pts), closed: false, quarter: q.i }); }
  meta.rails = lines.map(({ id, name, cells, closed, quarter }) => ({ id, name, cells, closed, quarter }));

  // --- streets ----------------------------------------------------------------------------------------------------------
  const streets = [];
  const street = (pts, cls) => { if (pts.length > 1) streets.push({ pts, cls, sid: streets.length, pieces: [], total: 0 }); };
  const circle = (cx, cz, r, from = 0, to = 360, jit = 0) => {
    const n = Math.max(8, Math.round((to - from) / 360 * r * 0.35)), out = [];
    for (let i = 0; i <= n; i++) out.push(polar(cx, cz, from + (to - from) * i / n, r + (jit && i && i < n ? (rnd() - 0.5) * 2 * jit : 0)));
    if (to - from === 360) out[n] = out[0];
    return out;
  };
  street(circle(0, 0, 104), "street"); street(circle(0, 0, 141), "lane");
  for (let a = 0; a < 360; a += 60) street([polar(0, 0, a, 108), polar(0, 0, a, 139)], "lane");
  const cut = (lo, hi, holes) => { // [lo, hi] without the holes, short rests dropped
    let parts = [[lo, hi]];
    for (const [a, c] of holes) parts = parts.flatMap(([p0, p1]) => (c <= p0 || a >= p1 ? [[p0, p1]] : [[p0, Math.min(a, p1)], [Math.max(c, p0), p1]]));
    return parts.filter(([p0, p1]) => p1 - p0 >= 16);
  };
  const radial = (q, rings, n, jit = 0) => {
    const g = (Math.atan2(-DIRV[q.dir][0], DIRV[q.dir][1]) * 180 / Math.PI + 360) % 360; // where the gate lies, seen from the middle
    for (const r of rings) street(r > 90 && r < 146 ? circle(q.x, q.z, r, g + 20, g + 340, jit) : circle(q.x, q.z, r, 0, 360, jit), "street");
    for (let k = 1; k < n; k++) {
      const a = g + k * 360 / n, pts = [];
      for (let j = 0; j <= 3; j++) pts.push(polar(q.x, q.z, a + (jit && j && j < 3 ? (rnd() - 0.5) * jit * 1.6 : 0), q.plaza + 3 + (150 - q.plaza - 3) * j / 3));
      street(pts, k % 2 ? "lane" : "street");
    }
  };
  const grid = (q, pitch, shift) => {
    const lim = 150, hole = (off, r) => (Math.abs(off) < r ? [[-Math.sqrt(r * r - off * off), Math.sqrt(r * r - off * off)]] : []);
    for (let k = -4; k <= 4; k++) {
      const off = shift + k * pitch, cls = k % 2 ? "lane" : "street";
      if (Math.abs(off) > lim - 24) continue;
      const half = Math.sqrt(lim * lim - off * off);
      for (const [lo, hi] of cut(-half, half, [...hole(off, q.plaza + 9), ...(off > -146 && off < -94 ? [[-34, 34]] : [])])) street([pt(q.F.p(Math.round(lo), off)), pt(q.F.p(Math.round(hi), off))], cls);
      for (const [lo, hi] of cut(-half, half, [...hole(off, q.plaza + 9), ...(Math.abs(off) < 9 ? [[-lim, 0]] : Math.abs(off) < 34 ? [[-146, -94]] : [])])) street([pt(q.F.p(off, Math.round(lo))), pt(q.F.p(off, Math.round(hi)))], cls);
    }
  };
  const canals = [];
  for (const q of Q) {
    street(q.avenue, "avenue");
    street(circle(q.x, q.z, 153), "lane");
    if (q.id === "wetterwerk") radial(q, [72, 112], 8);
    if (q.id === "giesserei") grid(q, 48, 0);
    if (q.id === "kanal") {
      grid(q, 46, 23);
      const w = (pts) => { for (let i = 1; i < pts.length; i++) canals.push(seg(pts[i - 1].x, pts[i - 1].z, pts[i].x, pts[i].z)); };
      w([pt(q.F.p(-148, 0)), pt(q.F.p(-18, 0))]); w([pt(q.F.p(18, 0)), pt(q.F.p(148, 0))]); w([pt(q.F.p(0, 18)), pt(q.F.p(0, 148))]); w(circle(q.x, q.z, 92));
      canals.push(seg(q.x, q.z, q.x, q.z, { basin: 21 }));
    }
    if (q.id === "glashaus") radial(q, [82], 8);
    if (q.id === "hafen") { grid(q, 52, 0); for (const u of PIERS) street([pt(q.F.p(u, u ? 134 : 150)), pt(q.F.p(u, 201))], "lane"); }
    if (q.id === "erfinder") radial(q, [64, 108], 9, 5);
  }

  // --- everything that takes room, findable by place ----------------------------------------------------------------------
  const cells = new Map(), items = [];
  const reg = (s) => { items.push(s); const [x0, z0, x1, z1] = box(s, s.R + 2); for (let cx = Math.floor(x0) >> 5; cx <= Math.ceil(x1) >> 5; cx++) for (let cz = Math.floor(z0) >> 5; cz <= Math.ceil(z1) >> 5; cz++) { const k = cx * 4096 + cz; (cells.get(k) ?? cells.set(k, []).get(k)).push(s); } };
  const near = (x, z) => cells.get((x >> 5) * 4096 + (z >> 5)) ?? [];
  for (const st of streets) for (let i = 1; i < st.pts.length; i++) {
    const a = st.pts[i - 1], c = st.pts[i], len = Math.hypot(c.x - a.x, c.z - a.z), n = Math.max(1, Math.ceil(len / 40));
    for (let j = 0; j < n; j++) {
      const s = seg(a.x + (c.x - a.x) * j / n, a.z + (c.z - a.z) * j / n, a.x + (c.x - a.x) * (j + 1) / n, a.z + (c.z - a.z) * (j + 1) / n, { cls: st.cls, sid: st.sid, t0: st.total, R: P.reach(st.cls), road: true });
      st.pieces.push(s); st.total += s.len; reg(s);
    }
  }
  for (const l of lines) for (let i = 1; i < l.pts.length; i++) reg(seg(l.pts[i - 1].x, l.pts[i - 1].z, l.pts[i].x, l.pts[i].z, { R: 3.5, sid: -2, road: false }));
  for (const c of canals) reg({ ...c, R: (c.basin ?? 3.5) + 1, sid: -3, road: true });
  city.inRoad = (x, z, skip) => { for (const s of near(x, z)) if (s.road && s.sid !== skip && toSeg(x, z, s).d <= s.R) return true; return false; };
  const clearOf = (x, z) => { for (const s of near(x, z)) if (toSeg(x, z, s).d <= s.R + 0.5) return false; return true; };
  const zones = [{ x: 0, z: 0, r: 98 }, ...Q.map((q) => ({ x: q.x, z: q.z, r: q.plaza + 2 }))], rects = Q.map((q) => q.SF.bounds(-27, -17, 27, 17));
  city.blocked = (x, z) => zones.some((o) => Math.hypot(x - o.x, z - o.z) <= o.r) || rects.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  const floors = Q.map((q) => q.SF.bounds(-24, -14, 24, 6));
  city.bare = (x, z) => { const r = Math.hypot(x, z); return (r >= GALLERY[0] && r <= GALLERY[1]) || floors.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1); };

  // --- lots: houses stand along the streets, door to the pavement ---------------------------------------------------------
  const lots = [], lotCells = new Map();
  const lotsNear = (b4) => { const out = new Set(); for (let cx = b4[0] >> 5; cx <= b4[2] >> 5; cx++) for (let cz = b4[1] >> 5; cz <= b4[3] >> 5; cz++) for (const l of lotCells.get(cx * 4096 + cz) ?? []) out.add(l); return out; };
  const fits = (b4) => {
    for (let x = b4[0]; x <= b4[2]; x++) for (let z = b4[1]; z <= b4[3]; z++) {
      if (x !== b4[0] && x !== b4[2] && z !== b4[1] && z !== b4[3] && ((x + z) & 3)) continue; // the edge, and a few inside
      if (!city.onPlate(x, z, 5) || city.blocked(x, z) || !clearOf(x, z)) return false;
    }
    for (const l of lotsNear(b4)) if (b4[0] <= l.b4[2] && b4[2] >= l.b4[0] && b4[1] <= l.b4[3] && b4[3] >= l.b4[1]) return false;
    return true;
  };
  const claim = (lot) => { lots.push(lot); for (let cx = lot.b4[0] >> 5; cx <= lot.b4[2] >> 5; cx++) for (let cz = lot.b4[1] >> 5; cz <= lot.b4[3] >> 5; cz++) { const k = cx * 4096 + cz; (lotCells.get(k) ?? lotCells.set(k, []).get(k)).push(lot); } };
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const posAt = (st, T) => { for (const s of st.pieces) if (T <= s.t0 + s.len) return { x: s.ax + s.ux * (T - s.t0), z: s.az + s.uz * (T - s.t0), ux: s.ux, uz: s.uz }; const s = st.pieces[st.pieces.length - 1]; return { x: s.bx, z: s.bz, ux: s.ux, uz: s.uz }; };
  for (const cls of ["avenue", "street", "lane"]) for (const st of streets) {
    if (st.cls !== cls) continue;
    yield;
    for (const side of [-1, 1]) for (let T = 4; T < st.total - 4;) {
      const mid = posAt(st, T + 4), di = district(Math.round(mid.x), Math.round(mid.z)), sty = STYLES[di];
      let kind = "town", roll = rnd(); for (const [k, w] of Object.entries(sty.kinds)) { if (roll < w) { kind = k; break; } roll -= w; }
      const a = kind === "hall" ? 8 + 2 * Math.floor(rnd() * 2) : kind === "tower" ? 3 : kind === "green" ? 4 + Math.floor(rnd() * 3) : di === 3 ? 3 + (rnd() < 0.25 ? 1 : 0) : 3 + Math.floor(rnd() * 3); // canal houses are narrow
      const d = kind === "hall" ? 14 + Math.floor(rnd() * 5) : kind === "tower" ? 7 : kind === "green" ? 10 + Math.floor(rnd() * 7) : 8 + Math.floor(rnd() * 5);
      const pos = posAt(st, T + a + 1), nx = -pos.uz * side, nz = pos.ux * side, dir = dirOf(nx, nz);
      let lot = null;
      for (let off = 0; off <= 3 && !lot; off++) {
        // a house keeps two blocks in front (porch, bay, sign) and one all round (eaves, chimney) to itself
        const L = P.reach(cls) + 3 + off, F = frame(Math.round(pos.x + nx * L), Math.round(pos.z + nz * L), dir), b4 = F.bounds(-a - 1, -2, a + 1, d);
        if (fits(b4)) lot = { kind, F, a, d, b4 };
      }
      if (!lot) { T += 3; continue; }
      const [f0, f1] = sty.floors, floorsN = kind === "tower" ? 5 + Math.floor(rnd() * 4) : f0 + Math.floor(rnd() * (f1 - f0 + 1));
      Object.assign(lot, {
        q: di,
        floors: floorsN, door: 0, shop: kind === "town" && cls !== "lane" && rnd() < 0.55, bay: rnd() < 0.3, pipe: rnd() < 0.35, smoke: rnd() < 0.35, green: rnd() < 0.3,
        roof: kind === "tower" ? "dome" : rnd() < 0.7 ? "gable" : "flat", chimney: 14 + Math.floor(rnd() * 11), lit: Array.from({ length: 9 }, () => rnd() < 0.6),
        st: { wall: pick(sty.walls), base: pick(sty.bases), trim: sty.trim, floor: rnd() < 0.5 ? SPRUCE : DOAK, glass: rnd() < 0.25 ? TINTED : GLASS, roof: pick(sty.roofs), roofBlock: sty.roofBlock, awning: pick(sty.awn) },
      });
      claim(lot); meta.houses++;
      const [dx, dz] = lot.F.p(0, -1); check("door", dx, L0 + 1, dz, 0);
      T += 2 * a + 3 + (rnd() < 0.3 ? 1 + Math.floor(rnd() * 3) : 0);
    }
  }
  for (const s of [shapes[0], ...Q.map((q) => shapes[q.i + 1])]) for (let n = 0; n < s.r * s.r / (s === shapes[0] ? 70 : 14); n++) { // yards: whatever fits the quarter, where room is left
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (s.r - 8), x = Math.round(s.ax + r * Math.cos(a)), z = Math.round(s.az + r * Math.sin(a)), b4 = [x - 3, z - 3, x + 3, z + 3];
    const h = 3 + Math.floor(rnd() * 4);
    if (n % 16 === 0) yield;
    const alongX = rnd() < 0.5, g4 = alongX ? [x - 12, z - 2, x + 12, z + 2] : [x - 2, z - 12, x + 2, z + 12];
    if (n % 3 === 0 && fits(g4)) claim({ kind: "gears", x, z, alongX, big: 6 + (h & 1), b4: g4 });
    else if (fits(b4)) { // the foundry smokes; the other quarters get what their name promises, a tank now and then
      const q = shapes.indexOf(s);
      claim({ kind: q === 2 ? (n % 2 ? "stack" : "tank") : q > 0 && n % 7 !== 1 ? "prop" : "tank", q, x, z, h, alongX, b4 });
    }
  }
  meta.lots = lots.length; meta.yards = {}; for (const l of lots) if (l.q !== undefined) { const k = `${l.q}:${l.kind}`; meta.yards[k] = (meta.yards[k] ?? 0) + 1; }
  meta.fx = Q.map(() => []); // where an awake quarter shows that it lives: sparks, flames, spray, leaves (main.js)
  for (const l of lots) {
    const odd = l.h & 1;
    const y = l.kind === "stack" ? L0 + 26 + l.h * 3 : l.kind !== "prop" ? 0
      : l.q === 1 ? (odd ? 0 : L0 + 8 + l.h) : l.q === 3 ? (odd ? L0 + 3 : 0) : l.q === 4 ? L0 + 5 + (l.h >> 1)
        : l.q === 5 ? (odd ? 0 : L0 + 9 + l.h) : l.q === 6 ? (odd ? L0 + 12 + l.h : 0) : 0;
    if (y) meta.fx[l.q - 1].push([l.x, y, l.z]);
  }

  // --- features, bottom layer first ------------------------------------------------------------------------------------------
  for (const s of shapes) { const wide = { ...s, r: s.r + 44 }; add(0, box(s, wide.r), (b) => P.sea(b, wide)); add(1, box(s, s.r), (b) => P.plate(b, s, city)); }
  const overSea = (s) => !city.onPlate(Math.round((s.ax + s.bx) / 2), Math.round((s.az + s.bz) / 2), 30);
  for (const s of items) if (s.sid !== -3 && overSea(s)) { const wide = { ...s, r: 34 }; add(0, box(s, 34), (b) => P.sea(b, wide)); }
  for (const c of canals) { const s = { ...c, R: c.basin ?? 3.5 }; add(2, box(s, s.R), (b) => LM.canal(b, s)); }
  for (const st of streets) for (const s of st.pieces) {
    add(3, box(s, s.R + 1), (b) => P.pavement(b, s, city)); add(3.5, box(s, s.R), (b) => P.walkway(b, s)); add(4, box(s, s.R), (b) => P.carriageway(b, s)); add(6, box(s, s.R + 2), (b) => P.furniture(b, s, city));
  }
  add(5, [-SQUARE_R, -SQUARE_R, SQUARE_R, SQUARE_R], (b) => LM.square(b, SQUARE_R));
  const gearPair = (b, lot) => { // half sunk into the plate: a big wheel and a small one that meshes with it
    const r = lot.big, o = r + 3 + 1, at = (k) => (lot.alongX ? [lot.x + k, lot.z] : [lot.x, lot.z + k]);
    const [ax, az] = at(-3), [bx, bz] = at(-3 + o);
    LM.bigGear(b, ax, L0 + 3, az, r, lot.alongX, 1, 0); LM.bigGear(b, bx, L0 + 2, bz, 3, lot.alongX, 1, Math.PI);
  };
  const PAINT = { town: P.house, tower: P.house, hall: P.hall, green: P.greenhouse, tank: P.tank, gears: gearPair, prop: LM.yardProp, stack: (b, lot) => LM.smokestack(b, lot.x, lot.z, L0 + 1, 24 + lot.h * 3, 2.3) };
  for (const lot of lots) add(7, [lot.b4[0] - 2, lot.b4[1] - 2, lot.b4[2] + 2, lot.b4[3] + 2], (b) => PAINT[lot.kind](b, lot));
  add(8, [-15, -15, 15, 15], (b, aw) => LM.tower(b, aw), true);
  add(8, [-GALLERY[1] - 9, -GALLERY[1] - 9, GALLERY[1] + 9, GALLERY[1] + 9], (b) => P.gallery(b, city, GALLERY[0], GALLERY[1]));
  const big = (q, r, draw) => add(8, [q.x - r, q.z - r, q.x + r, q.z + r], (b) => draw(b, q.F));
  big(Q[0], 46, LM.weatherWorks); big(Q[1], 40, LM.foundry); big(Q[2], 24, LM.bellBoat); big(Q[3], 24, LM.glassDome); big(Q[4], 8, LM.harbourLight); big(Q[5], 10, LM.pendulumTower);
  for (const u0 of [-88, 88]) add(8, Q[4].F.bounds(u0 - 18, 160, u0 + 18, 232), (b, aw) => LM.airship(b, Q[4].F, u0, 186, aw[4]), true);
  for (const q of Q) {
    add(8, q.SF.bounds(-26, -15, 26, 16), (b) => P.station(b, q.SF));
    add(8, [q.rest.x - 12, q.rest.z - 12, q.rest.x + 12, q.rest.z + 12], (b) => { // a small clock and a bench on each side of the resting place
      for (const s of [-1, 1]) { const x = Math.round(q.rest.x + s * q.rest.px), z = Math.round(q.rest.z + s * q.rest.pz); b.col(x, z, L0 + 1, L0 + 3, CU_CUT); b.set(x, L0 + 4, z, DIAL); b.set(x, L0 + 5, z, LANTERN); b.set(x + 1, L0 + 1, z, SLAB); b.set(x - 1, L0 + 1, z, SLAB); }
    });
  }
  meta.gears = [];
  for (const q of Q) { // beside every bridge two giants stand in the steam and reach up past the street
    const len = Math.hypot(q.rest.px, q.rest.pz), free = (x0, x1, z) => { for (let x = x0; x <= x1; x++) if (!clearOf(x, z) || city.onPlate(x, z, -6)) return false; return true; };
    for (const s of [1, -1]) {
      const r = 24, r2 = 11, gx = Math.round(q.rest.x + s * q.rest.px / len * 34), gz = Math.round(q.rest.z + s * q.rest.pz / len * 34), cy = L0 - 10;
      if (!free(gx - r - 3, gx + r + 3, gz) || !free(gx - r - 3, gx + r + 3, gz + 1) || !free(gx - 20, gx + 20, gz - 3) || !free(gx - 20, gx + 20, gz + 4)) continue;
      const wide = seg(gx - r - 26, gz, gx + r + 26, gz, { r: 18 });
      add(0, box(wide, wide.r), (b) => P.sea(b, wide));
      add(8, [gx - r - 3, gz - 4, gx + r + 3, gz + 5], (b) => LM.bigGear(b, gx, cy, gz, r, true, 2, 0, SEA_Y - 1));
      const side = free(gx + r + 1, gx + r + 2 * r2 + 5, gz) ? 1 : free(gx - r - 2 * r2 - 5, gx - r - 1, gz) ? -1 : 0;
      if (side) { const hx = gx + side * (r + r2 + 2); add(8, [hx - r2 - 16, gz - 4, hx + r2 + 16, gz + 5], (b) => LM.bigGear(b, hx, cy - 6, gz, r2, true, 2, Math.PI, SEA_Y - 1)); }
      meta.gears.push({ x: gx, y: cy, z: gz, r });
      break;
    }
  }
  for (const l of lines) for (let i = 0; i < l.cells.length; i += 32) {
    const i1 = Math.min(l.cells.length, i + 32), part = l.cells.slice(i, i1), xs = part.map((c) => c[0]), zs = part.map((c) => c[1]);
    add(9, [Math.min(...xs) - 3, Math.min(...zs) - 3, Math.max(...xs) + 3, Math.max(...zs) + 3], (b) => P.viaduct(b, l, i, i1, city));
  }
  yield;
  features.sort((a, c) => a.layer - c.layer);
  yield;
  for (const [n, f] of features.entries()) for (let rx = Math.floor(f.x0 / REGION); rx <= Math.floor(f.x1 / REGION); rx++) for (let rz = Math.floor(f.z0 / REGION); rz <= Math.floor(f.z1 / REGION); rz++) {
    const k = `${rx},${rz}`; (city.index.get(k) ?? city.index.set(k, []).get(k)).push(n);
  }

  // --- what the pack needs to know, and what the walking test visits ------------------------------------------------------------
  check("spawn", meta.spawn.x, meta.spawn.y, meta.spawn.z, 0); check("gate home", meta.homeGate.x, meta.homeGate.y, meta.homeGate.z, 0); check("gallery", 0, RAIL, -75); check("clock room", 0, LM.TOWER_STAGE, 7);
  for (let i = 0; i < 6; i++) { const p = polar(0, 0, 30 + i * 60, 4); meta.sockets.push({ quarter: i, x: p.x, y: LM.TOWER_STAGE, z: p.z }); check(`socket ${i}`, p.x, LM.TOWER_STAGE, p.z, 2); }
  const SRC = [[0, -9, 17], [0, -6, 1], [0, 8, 1], [0, 0, 1], [0, -7, 1], [0, 0, 1]];
  for (const q of Q) {
    const [sx, sz] = q.SF.p(-10, -4), [tx, tz] = q.SF.p(-21, -12), [ox, oz] = q.F.p(SRC[q.i][0], SRC[q.i][1]);
    meta.stations.push({ quarter: q.i, name: q.name, x: sx, y: RAIL, z: sz }); check(`station ${q.id}`, sx, RAIL, sz);
    meta.tubes.push({ quarter: q.i, x: tx, y: RAIL, z: tz }); check(`tube ${q.id}`, tx, RAIL, tz, 2);
    meta.sources.push({ quarter: q.i, part: q.part, x: ox, y: L0 + SRC[q.i][2], z: oz }); check(`part ${q.id}`, ox, L0 + SRC[q.i][2], oz, 2);
    meta.landmarks.push({ id: q.id, name: q.name, x: q.x, y: L0 + 1, z: q.z });
    check(`rest ${q.id}`, q.rest.x, L0 + 1, q.rest.z, 3);
  }
  for (const u of PIERS) { const [x, z] = Q[4].F.p(u, 200); check("pier", x, L0 + 1, z, 2); }
  for (const st of streets) for (const p of st.pts) if (!city.blocked(p.x, p.z)) check(`street ${st.sid}`, p.x, L0 + 1, p.z, 3);
  meta.landmarks.unshift({ id: "uhrturm", name: "Großer Uhrturm", x: 0, y: L0 + 1, z: 0 });
  meta.streets = streets.length;
  return city;
}
export function makeCity(seed = 1) {
  const job = planCity(seed);
  for (;;) { const step = job.next(); if (step.done) return step.value; }
}

/** The regions that hold anything, the nearest to the tower first. */
export function regions(city) {
  const mid = (r) => Math.hypot(r[0] * REGION + REGION / 2, r[1] * REGION + REGION / 2);
  return [...city.index.keys()].map((k) => k.split(",").map(Number)).filter((r) => mid(r) <= WORLD_RADIUS + REGION).sort((a, c) => mid(a) - mid(c));
}
// --- sleeping quarters ------------------------------------------------------------------------------------------------
// A quarter whose clock part is missing sleeps: no light, cold fires, and what its name promises is not there yet
// (bare trees, silted canals, no airships). The city is painted awake, then this pass darkens what sleeps. The tower
// is lit from the foot upwards, a few floors for every part that sits in it.
export const SLEEP_R = Q_R + 14;
const TOWER_R = 20, TOWER_LIT = [12, 21, 30, 39, 48, 70];
const REACH = C.REGION * 0.71; // from the middle of a region to its corner
const darkMap = (more = []) => {
  const m = new Uint8Array(256); for (let i = 0; i < 256; i++) m[i] = i;
  for (const [a, b] of [[C.BULB, C.BULB_OFF], [C.LANTERN, C.AIR], [C.LANTERN_H, C.AIR], [C.GLOW, C.TINTED], [C.CAMPFIRE, C.EMBERS], [C.SHROOM, C.BASALT], [C.MAGMA, C.BASALT], ...more]) m[a] = b;
  return m;
};
const DARK = darkMap();
const DARK_Q = [darkMap([[C.SKY_GLASS, C.TINTED]]), DARK, darkMap([[C.WATER, C.MUDDY]]), darkMap([[C.LEAF, C.AIR], [C.LEAF_F, C.AIR], [C.MOSS, C.DIRT]]), DARK, DARK];
export function sleepPass(b, awake) {
  const n = awake.filter(Boolean).length;
  if (n === 6) return b;
  const mx = b.x0 + C.REGION / 2, mz = b.z0 + C.REGION / 2;
  const qs = QUARTERS.map((q, i) => i).filter((i) => !awake[i] && Math.hypot(mx - QUARTERS[i].x, mz - QUARTERS[i].z) <= SLEEP_R + REACH);
  const tower = Math.hypot(mx, mz) <= TOWER_R + REACH;
  if (!qs.length && !tower) return b;
  const lit = L0 + TOWER_LIT[n] - C.Y0, d = b.d;
  for (let lx = 0; lx < C.REGION; lx++) for (let lz = 0; lz < C.REGION; lz++) {
    const x = b.x0 + lx, z = b.z0 + lz;
    let map = null, from = 0;
    for (const i of qs) if (Math.hypot(x - QUARTERS[i].x, z - QUARTERS[i].z) <= SLEEP_R) { map = DARK_Q[i]; break; }
    if (!map && tower && Math.hypot(x, z) <= TOWER_R) { map = DARK; from = lit + 1; }
    if (!map) continue;
    const o = (lx * C.REGION + lz) * C.H;
    for (let y = from; y < C.H; y++) { const v = d[o + y]; if (v) d[o + y] = map[v]; }
  }
  return b;
}
function* paint(city, rx, rz, awake) {
  const b = new Buf(rx, rz);
  for (const n of city.index.get(`${rx},${rz}`) ?? []) { city.features[n].draw(b, awake); yield; }
  return b;
}
/** One region painted: a buffer (core.js: Buf). awake[i]: quarter i has its clock part (default: all of them). */
export function regionBuf(city, rx, rz, awake = city.awake) {
  const job = paint(city, rx, rz, awake);
  for (;;) { const step = job.next(); if (step.done) return sleepPass(step.value, awake); }
}
/** One region as boxes, as a generator that may pause after every feature it painted. */
export function* regionJob(city, rx, rz, awake = city.awake) {
  return sleepPass(yield* paint(city, rx, rz, awake), awake).boxes();
}
/** Can a region look different between two states? (The tower, the airships, and around a quarter that changed.) */
export function touched(city, rx, rz, before, after) {
  const mx = rx * C.REGION + C.REGION / 2, mz = rz * C.REGION + C.REGION / 2;
  if (Math.hypot(mx, mz) <= TOWER_R + REACH) return true;
  if ((city.index.get(`${rx},${rz}`) ?? []).some((n) => city.features[n].dyn)) return true;
  return QUARTERS.some((q, i) => before[i] !== after[i] && Math.hypot(mx - q.x, mz - q.z) <= SLEEP_R + REACH);
}
/** The boxes that turn a region from one state into another - only what differs, so nothing a player built is touched. */
export function* diffJob(city, rx, rz, before, after) {
  const dyn = (city.index.get(`${rx},${rz}`) ?? []).some((n) => city.features[n].dyn);
  const to = yield* paint(city, rx, rz, after);
  let from;
  if (dyn) from = yield* paint(city, rx, rz, before); else { from = new Buf(rx, rz); from.d.set(to.d); }
  sleepPass(from, before); sleepPass(to, after);
  const diff = new Buf(rx, rz);
  let n = 0;
  for (let i = 0; i < to.d.length; i++) if (from.d[i] !== to.d[i]) { diff.d[i] = to.d[i] || C.VOID; n++; }
  return n ? diff.boxes() : [];
}
/** One region as boxes [x0, y0, z0, x1, y1, z1, block index]. */
export const genRegion = (city, rx, rz) => regionBuf(city, rx, rz).boxes();
void E; void S; void W;
