// Clockwork city - builds the whole city in memory and walks it. Only for tests and pictures, not for the pack.
// The walker is deliberately clumsy: one block up or down per step, never through water, never over a fence. What it
// reaches from the spawn, a player reaches on foot without an elytra - and gets back from, the steps work both ways.
import { makeCity, regions, regionBuf, BLOCKS, KIND, REGION, Y0, H, RAIL } from "../scripts/gen.js";

export function survey(seed = 1) {
  const t0 = Date.now(), city = makeCity(seed), planMs = Date.now() - t0;
  const regs = new Map(), perBlock = new Array(BLOCKS.length).fill(0);
  let boxes = 0, maxBoxes = 0, blocks = 0, top = 0, slowest = 0;
  for (const [rx, rz] of regions(city)) {
    const t = Date.now(), b = regionBuf(city, rx, rz), r = b.runs();
    if (!r.runs.length) continue;
    const n = b.boxes().length; slowest = Math.max(slowest, Date.now() - t);
    regs.set(`${rx},${rz}`, r); boxes += n; maxBoxes = Math.max(maxBoxes, n);
    for (let i = 0; i < r.runs.length; i += 3) { const c = r.runs[i + 1] - r.runs[i] + 1; perBlock[r.runs[i + 2]] += c; blocks += c; top = Math.max(top, r.runs[i + 1] + Y0); }
  }
  const column = (x, z) => { // the runs of one column: [y0, y1, block] with real heights
    const rx = Math.floor(x / REGION), rz = Math.floor(z / REGION), r = regs.get(`${rx},${rz}`);
    if (!r) return [];
    const c = (x - rx * REGION) * REGION + (z - rz * REGION), out = [];
    for (let i = r.off[c]; i < r.off[c + 1]; i++) out.push([r.runs[i * 3] + Y0, r.runs[i * 3 + 1] + Y0, r.runs[i * 3 + 2]]);
    return out;
  };
  const blockAt = (x, y, z) => { for (const [y0, y1, bl] of column(x, z)) if (y >= y0 && y <= y1) return bl; return 0; };
  const stats = { seed, planMs, buildMs: Date.now() - t0, slowestRegionMs: slowest, regions: regs.size, boxes, maxBoxesPerRegion: maxBoxes, blocks, top, houses: city.meta.houses, lots: city.meta.lots, streets: city.meta.streets, features: city.features.length, perBlock };
  return { city, regs, column, blockAt, stats };
}

/** Everything a walker reaches from the spawn. Returns has(x, y, z) for feet positions and near(x, y, z, n).
 *  avoidViaducts: the walker may not use the railway's decks between the stations - streets, bridges and stairs only. */
export function walk(sv, { avoidViaducts = false } = {}) {
  const onTrack = new Set();
  if (avoidViaducts) for (const l of sv.city.meta.rails) for (const [x, z] of l.cells) if (!sv.city.bare(x, z)) onTrack.add((x + 2048) * 4096 + z + 2048);
  const stands = new Map();
  const standing = (x, z) => { // feet heights of a column, + 512 when a third block above is free too (room to step up)
    const key = (x + 2048) * 4096 + z + 2048;
    let s = stands.get(key);
    if (s) return s;
    const col = sv.column(x, z), kind = (y) => { for (const [y0, y1, bl] of col) if (y >= y0 && y <= y1) return KIND[bl]; return "p"; };
    s = [];
    for (const [, y1, bl] of col) if (KIND[bl] === "s" && y1 + 2 < Y0 + H && kind(y1 + 1) === "p" && kind(y1 + 2) === "p") s.push(y1 + 1 + (kind(y1 + 3) === "p" ? 512 : 0));
    stands.set(key, s);
    return s;
  };
  const id = (x, y, z) => ((x + 2048) * 4096 + z + 2048) * 256 + (y - Y0);
  const seen = new Set(), { spawn } = sv.city.meta, queue = [[spawn.x, spawn.y, spawn.z, true]];
  if (!standing(spawn.x, spawn.z).some((e) => (e & 511) === spawn.y)) return { size: 0, has: () => false, near: () => false };
  seen.add(id(spawn.x, spawn.y, spawn.z));
  for (let q = 0; q < queue.length; q++) {
    const [x, y, z] = queue[q], roomy = standing(x, z).some((e) => (e & 511) === y && e >= 512);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const e of standing(x + dx, z + dz)) {
      const y2 = e & 511;
      if (Math.abs(y2 - y) > 1 || (y2 > y && !roomy) || (y2 < y && e < 512)) continue;
      if (y2 === RAIL && onTrack.has((x + dx + 2048) * 4096 + z + dz + 2048)) continue;
      const k = id(x + dx, y2, z + dz);
      if (!seen.has(k)) { seen.add(k); queue.push([x + dx, y2, z + dz]); }
    }
  }
  const has = (x, y, z) => seen.has(id(x, y, z));
  const near = (x, y, z, n) => { for (let dx = -n; dx <= n; dx++) for (let dz = -n; dz <= n; dz++) for (let dy = -2; dy <= 2; dy++) if (has(x + dx, y + dy, z + dz)) return true; return false; };
  return { size: seen.size, has, near };
}

/** Rails that would not carry a cart: no rail, nothing solid under it, or something in the way above. */
export function railFaults(sv) {
  const out = [];
  for (const line of sv.city.meta.rails) for (const [i, [x, z]] of line.cells.entries()) {
    const here = BLOCKS[sv.blockAt(x, RAIL, z)], under = KIND[sv.blockAt(x, RAIL - 1, z)];
    if (!here.includes("rail")) out.push(`${line.id}[${i}] ${x},${z}: ${here}`);
    else if (under !== "s") out.push(`${line.id}[${i}] ${x},${z}: nothing solid below`);
    else if (KIND[sv.blockAt(x, RAIL + 1, z)] !== "p" || KIND[sv.blockAt(x, RAIL + 2, z)] !== "p") out.push(`${line.id}[${i}] ${x},${z}: blocked above`);
  }
  return out;
}
