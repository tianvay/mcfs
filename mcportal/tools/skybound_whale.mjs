// Draws the sky whale of the pack mcportal_skybound as a PNG, because its look cannot be checked on a server without
// a client: from the side, from above and from the front, corrupted (6), half freed (3) and free (0). Prints how
// many blocks it has and how many change per step - that is what the server has to do twice a second.
//   node mcportal/tools/skybound_whale.mjs <out.png> [yaw]
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { makeWorld } from "../minecraft-pack/mcportal_skybound/scripts/gen.js";
import { HIGH, LOW, REACH, WHALE_BLOCKS, diff, dockOf, homePath, makeRoute, shape, unpack } from "../minecraft-pack/mcportal_skybound/scripts/whale.js";

const out = process.argv[2] ?? "skybound-wal.png";
const yaw = Number(process.argv[3] ?? 0);
const COLORS = { "mcfs:whale_skin": [58, 74, 104], "mcfs:whale_back": [40, 52, 78], "mcfs:whale_belly": [150, 168, 190], "mcfs:whale_groove": [104, 122, 150],
  "mcfs:whale_glow": [90, 240, 240], "mcfs:whale_moss": [96, 150, 70], "mcfs:whale_rot": [36, 22, 48], "mcfs:whale_vein": [230, 70, 230], "mcfs:whale_crystal": [150, 90, 220] };
const colour = (block) => COLORS[WHALE_BLOCKS[block - 1]];

function png(path, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const v of buf) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(body)); return Buffer.concat([len, body, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

const S = 5, SPAN = REACH * 2 + 1, TALL = HIGH - LOW + 1, GAP = 6;
const W = (SPAN * 3 + GAP * 4) * S, H = (Math.max(TALL, SPAN) + GAP) * 3 * S + GAP * S;
const img = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) img.set([168, 190, 232], i * 3);
const dot = (px, py, c) => { for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) { const x = px * S + a, y = py * S + b; if (x >= 0 && x < W && y >= 0 && y < H) img.set(c, (y * W + x) * 3); } };
const shade = (c, f) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));

const stats = {};
[6, 3, 0].forEach((level, row) => {
  const t0 = Date.now();
  const cells = shape(yaw, level);
  const ms = Date.now() - t0;
  const oy = GAP + row * (Math.max(TALL, SPAN) + GAP);
  // three views: [first axis across, second axis as depth (nearest wins), up]
  const views = [
    { ox: GAP, pick: (x, y, z) => [x, -z, HIGH - y] },                     // from the south (its right side when it looks east)
    { ox: GAP * 2 + SPAN, pick: (x, y, z) => [x, y, z + REACH] },             // from above
    { ox: GAP * 3 + SPAN * 2, pick: (x, y, z) => [z, x, HIGH - y] },         // from the front
  ];
  for (const v of views) {
    const best = new Map();
    for (const [key, block] of cells) {
      const [x, y, z] = unpack(key);
      const [a, depth, b] = v.pick(x, y, z);
      const k = (a + REACH) * 1000 + b;
      if (!best.has(k) || best.get(k)[0] < depth) best.set(k, [depth, block]);
    }
    for (const [k, [depth, block]] of best) dot(v.ox + Math.floor(k / 1000), oy + (k % 1000), shade(colour(block), 0.8 + 0.25 * (depth / REACH)));
  }
  const count = {};
  for (const block of cells.values()) count[WHALE_BLOCKS[block - 1].slice(11)] = (count[WHALE_BLOCKS[block - 1].slice(11)] ?? 0) + 1;
  const rad = (yaw * Math.PI) / 180, fx = Math.round(Math.cos(rad)), fz = Math.round(Math.sin(rad));
  const step = diff(cells, cells, fx, 0, fz), full = diff(null, cells);
  stats[level] = { ms, blocks: cells.size, count, fullRuns: full.length, stepRuns: step.length, stepBlocks: step.reduce((n, r) => n + r[3] - r[1] + 1, 0),
    turnRuns: diff(cells, shape(yaw + 15, level)).length };
});
png(out, W, H, img);

const world = makeWorld(1), route = makeRoute(world);
let lo = 999, hi = 0;
for (let i = 0; i < route.n; i++) { lo = Math.min(lo, route.y[i]); hi = Math.max(hi, route.y[i]); }
const home = homePath(world, route, 0, route.y[0]);
console.log(JSON.stringify({ yaw, stats, route: { steps: route.n, corners: route.cornerAt, height: [lo, hi] }, dock: dockOf(world), homeFrom0: home.n }, null, 1));
