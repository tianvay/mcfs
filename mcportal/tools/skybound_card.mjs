// Draws the picture of the portal's card "Neu: die Himmelswelt" (mcportal/app/web/sky-rainbow.png): the real start
// island of the sky world seen from the south, as the generator builds it, and above it the broken rainbow - the arc
// where the script will build it (rainbow.js), with pieces missing and falling.
//   node mcportal/tools/skybound_card.mjs [out.png]
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { BLOCKS, REGION, makeWorld, regions, genRegion } from "../minecraft-pack/mcportal_skybound/scripts/gen.js";
import { arcCells } from "../minecraft-pack/mcportal_skybound/scripts/rainbow.js";

const out = process.argv[2] ?? new URL("../app/web/sky-rainbow.png", import.meta.url);
const W = 300, H = 100, DEPTH = 90, S = 3;   // blocks wide and high, blocks before and behind the altar, pixels a block
const Y0 = 52;                                // lowest row
const COLORS = { // the same colours as tools/skybound_preview.mjs
  "minecraft:grass_block": [106, 170, 64], "minecraft:dirt": [121, 85, 58], "mcfs:sky_stone": [86, 98, 122],
  "mcfs:sky_stone_dark": [52, 58, 82], "mcfs:sky_stone_pale": [141, 150, 168], "mcfs:sky_stone_mossy": [84, 122, 86],
  "mcfs:sky_crystal": [190, 120, 255], "mcfs:cloud": [240, 236, 245], "mcfs:cloud_firm": [250, 250, 255],
  "minecraft:oak_log": [102, 81, 50], "minecraft:oak_leaves": [58, 130, 48], "minecraft:birch_log": [216, 215, 210],
  "minecraft:birch_leaves": [128, 167, 85], "minecraft:water": [70, 130, 230], "minecraft:short_grass": [120, 185, 75],
  "minecraft:allium": [180, 110, 230], "minecraft:azure_bluet": [230, 235, 240], "minecraft:dandelion": [250, 220, 60],
  "minecraft:spruce_planks": [114, 84, 48], "minecraft:spruce_fence": [98, 72, 40], "minecraft:lantern": [255, 200, 100],
  "minecraft:moss_block": [89, 109, 45], "minecraft:stone_bricks": [122, 122, 122],
};
const BANDS = [[255, 72, 72], [255, 150, 48], [255, 226, 70], [92, 212, 96], [78, 150, 255], [172, 104, 242]];
const colour = (i) => COLORS[BLOCKS[i].split("|")[0]] ?? (BLOCKS[i].includes("socket_") ? [70, 76, 96] : [150, 140, 170]);
const isAir = (i) => BLOCKS[i] === "minecraft:air";
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));

const world = makeWorld(1), altar = world.altar;
const X0 = altar.x - W / 2, Z0 = altar.z - DEPTH;
const D = DEPTH * 2 + 1;
const vox = new Uint8Array(W * H * D); // 0 air, block index + 1, or 200 + band of the rainbow

for (const [rx, rz] of regions()) {
  if ((rx + 1) * REGION <= X0 || rx * REGION >= X0 + W || (rz + 1) * REGION <= Z0 || rz * REGION >= Z0 + D) continue;
  for (const [x0, y0, z0, , y1, z1, bl] of genRegion(world, rx, rz)) {
    const lx = x0 - X0;
    if (lx < 0 || lx >= W) continue;
    for (let z = Math.max(z0, Z0); z <= Math.min(z1, Z0 + D - 1); z++) {
      for (let y = Math.max(y0, Y0); y <= Math.min(y1, Y0 + H - 1); y++) vox[(lx * H + (y - Y0)) * D + (z - Z0)] = isAir(bl) ? 0 : bl + 1;
    }
  }
}

// The rainbow where it will stand - but broken: pieces are missing, and some of them are on their way down.
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
const GAPS = [[0.20, 0.31], [0.47, 0.55], [0.71, 0.83]]; // parts of the half circle, from west (0) to east (1)
const falling = [];
for (const [x, y, z, band] of arcCells(altar)) {
  if (z !== altar.z) continue;
  const part = 1 - Math.atan2(y - (altar.y - 20), x - altar.x) / Math.PI;
  const gap = GAPS.find(([a, b], n) => part > a + 0.012 * Math.sin(band * 2 + n) && part < b + 0.012 * Math.cos(band * 3 + n));
  const lx = x - X0, ly = y - Y0;
  if (lx < 0 || lx >= W || ly < 0 || ly >= H) continue;
  if (!gap) { const i = (lx * H + ly) * D + (z - Z0); if (!vox[i]) vox[i] = 200 + band; continue; }
  if (rnd() < 0.16) falling.push({ lx: lx + Math.round((rnd() - 0.5) * 10), ly: ly - 6 - Math.floor(rnd() * 34), band, trail: 3 + Math.floor(rnd() * 6) });
}

const img = Buffer.alloc(W * S * H * S * 3);
const put = (x, y, c) => { for (let sx = 0; sx < S; sx++) for (let sy = 0; sy < S; sy++) img.set(c.map(clamp), (((H - 1 - y) * S + sy) * W * S + x * S + sx) * 3); };
const sky = (x, y) => { // pale and grey in the west, where the colours are still missing; warm in the east
  const t = y / H, e = x / W;
  const pale = [150 - 30 * t, 156 - 28 * t, 176 - 20 * t], warm = [250 - 150 * t, 186 - 76 * t, 140 + 76 * t];
  const k = Math.max(0, Math.min(1, (e - 0.18) / 0.6));
  return pale.map((v, i) => v + (warm[i] - v) * k);
};
const got = [];
for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
  let c = sky(x, y);
  for (let z = D - 1; z >= 0; z--) {
    const v = vox[(x * H + y) * D + z];
    if (!v) continue;
    c = v >= 200 ? BANDS[v - 200] : colour(v - 1).map((u) => u * (1.0 - 0.5 * ((D - 1 - z) / D)));
    if (v >= 200) got.push(x);
    break;
  }
  put(x, y, c);
}
for (const f of falling) { // a piece and the streak it leaves behind
  if (f.lx < 0 || f.lx >= W || f.ly < 1 || f.ly >= H) continue;
  for (let k = 0; k <= f.trail; k++) {
    const y = f.ly + k;
    if (y >= H) break;
    const under = sky(f.lx, y), a = k === 0 ? 1 : 0.55 * (1 - k / (f.trail + 1));
    let free = true;
    for (let z = D - 1; z >= 0 && free; z--) if (vox[(f.lx * H + y) * D + z]) free = false;
    if (free) put(f.lx, y, BANDS[f.band].map((v, i) => under[i] + (v - under[i]) * a));
  }
}

const crc = (() => { const t = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  return (buf) => { let c = 0xffffffff; for (const b of buf) c = t[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
const w = W * S, h = H * S, raw = Buffer.alloc((w * 3 + 1) * h);
for (let y = 0; y < h; y++) img.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 2, 0, 0, 0], 8);
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
console.log(JSON.stringify({ picture: `${w}x${h}`, rainbow: got.length, falling: falling.length }));
