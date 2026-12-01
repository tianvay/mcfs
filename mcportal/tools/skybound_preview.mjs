// Draws the sky dimension of the pack mcportal_skybound as PNGs (top view and view from the south),
// because the look cannot be checked on a server without a client.
//   node mcportal/tools/skybound_preview.mjs <out-dir> [seed]
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { BLOCKS, WORLD_RADIUS, makeWorld, regions, genRegion } from "../minecraft-pack/mcportal_skybound/scripts/gen.js";

const out = process.argv[2] ?? ".";
const seed = Number(process.argv[3] ?? 1);
const COLORS = {
  "minecraft:grass_block": [106, 170, 64], "minecraft:dirt": [121, 85, 58], "mcfs:sky_stone": [86, 98, 122],
  "mcfs:sky_stone_dark": [52, 58, 82], "mcfs:sky_stone_pale": [141, 150, 168], "mcfs:sky_stone_mossy": [84, 122, 86],
  "mcfs:sky_crystal": [190, 120, 255], "mcfs:cloud": [240, 236, 245], "minecraft:oak_log": [102, 81, 50],
  "minecraft:oak_leaves": [58, 130, 48], "minecraft:cherry_log": [70, 40, 50], "minecraft:cherry_leaves": [236, 160, 205],
  "minecraft:water": [70, 130, 230], "minecraft:short_grass": [120, 185, 75], "minecraft:allium": [180, 110, 230],
  "minecraft:azure_bluet": [230, 235, 240], "minecraft:air": [0, 0, 0], "minecraft:poplar_log": [92, 70, 52],
  "minecraft:red_poplar_leaves": [196, 62, 44], "minecraft:orange_poplar_leaves": [228, 132, 40], "minecraft:yellow_poplar_leaves": [236, 196, 60],
};
const N = WORLD_RADIUS * 2, Y0 = 20, H = 200;
const vox = new Uint8Array(N * H * N); // 0 = air, else block index + 1
const world = makeWorld(seed);
let boxes = 0, blocks = 0, maxOps = 0;
const count = new Array(BLOCKS.length).fill(0);
for (const [rx, rz] of regions()) {
  const ops = genRegion(world, rx, rz);
  boxes += ops.length; maxOps = Math.max(maxOps, ops.length);
  for (const [x0, y0, z0, x1, y1, z1, b] of ops) {
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) {
      const i = ((x + WORLD_RADIUS) * H + (y - Y0)) * N + (z + WORLD_RADIUS);
      if (y < Y0 || y >= Y0 + H) throw new Error(`y ${y} out of range`);
      if (BLOCKS[b] === "minecraft:air") { vox[i] = 0; continue; }
      if (!vox[i]) blocks++;
      vox[i] = b + 1;
      count[b]++;
    }
  }
}
const at = (x, y, z) => vox[(x * H + y) * N + z];

function png(path, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(body)); return Buffer.concat([len, body, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}
const shade = (c, f) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));

mkdirSync(out, { recursive: true });
// top view: highest block per column, lighter the higher it is
const top = Buffer.alloc(N * N * 3);
for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
  let c = [24, 20, 44];
  for (let y = H - 1; y >= 0; y--) { const b = at(x, y, z); if (b) { c = shade(COLORS[BLOCKS[b - 1]], 0.55 + 0.6 * (y / H)); break; } }
  top.set(c, (z * N + x) * 3);
}
png(`${out}/skybound-oben.png`, N, N, top);
// view from the south: first block along z, darker with distance
const S = 2, side = Buffer.alloc(N * S * H * S * 3);
for (let x = 0; x < N; x++) for (let y = 0; y < H; y++) {
  let c = [255 - y, 170 - y / 2, 120 + y / 3].map(Math.round); // sunset sky
  for (let z = N - 1; z >= 0; z--) { const b = at(x, y, z); if (b) { c = shade(COLORS[BLOCKS[b - 1]], 1.0 - 0.55 * ((N - 1 - z) / N)); break; } }
  for (let sx = 0; sx < S; sx++) for (let sy = 0; sy < S; sy++) side.set(c, (((H - 1 - y) * S + sy) * N * S + x * S + sx) * 3);
}
png(`${out}/skybound-sued.png`, N * S, H * S, side);
// close-up of the start island from the south (cut through z >= -8), 6 px per block
const C = 6, cw = 120, ch = 90, cx0 = WORLD_RADIUS - 60, cy0 = 96 - Y0 - 60, close = Buffer.alloc(cw * C * ch * C * 3);
for (let x = 0; x < cw; x++) for (let y = 0; y < ch; y++) {
  let c = [250 - y, 180 - y / 2, 130 + y / 2].map(Math.round);
  for (let z = WORLD_RADIUS + 60; z >= WORLD_RADIUS - 60; z--) { const b = at(cx0 + x, cy0 + y, z); if (b) { c = shade(COLORS[BLOCKS[b - 1]], 1.0 - 0.4 * ((WORLD_RADIUS + 60 - z) / 120)); break; } }
  for (let sx = 0; sx < C; sx++) for (let sy = 0; sy < C; sy++) close.set(c, (((ch - 1 - y) * C + sy) * cw * C + x * C + sx) * 3);
}
png(`${out}/skybound-startinsel.png`, cw * C, ch * C, close);

console.log(JSON.stringify({ seed, islands: world.islands.length, regions: regions().length, boxes, maxOpsPerRegion: maxOps, blocks,
  perBlock: Object.fromEntries(BLOCKS.map((b, i) => [b, count[i]]).filter((e) => e[1])) }, null, 1));
