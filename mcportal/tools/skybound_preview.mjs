// Draws the sky dimension of the pack mcportal_skybound as PNGs, because the look cannot be checked on a server
// without a client: a map of the whole world and a view from the south of the start island and of every landmark.
//   node mcportal/tools/skybound_preview.mjs <out-dir> [seed]
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { BLOCKS, REALMS, REGION, WORLD_RADIUS, makeWorld, regions, genRegion } from "../minecraft-pack/mcportal_skybound/scripts/gen.js";

const out = process.argv[2] ?? ".";
const seed = Number(process.argv[3] ?? 1);
const COLORS = {
  "minecraft:grass_block": [106, 170, 64], "minecraft:dirt": [121, 85, 58], "mcfs:sky_stone": [86, 98, 122],
  "mcfs:sky_stone_dark": [52, 58, 82], "mcfs:sky_stone_pale": [141, 150, 168], "mcfs:sky_stone_mossy": [84, 122, 86],
  "mcfs:sky_crystal": [190, 120, 255], "mcfs:cloud": [240, 236, 245], "minecraft:oak_log": [102, 81, 50],
  "minecraft:oak_leaves": [58, 130, 48], "minecraft:cherry_log": [70, 40, 50], "minecraft:cherry_leaves": [236, 160, 205],
  "minecraft:water": [70, 130, 230], "minecraft:short_grass": [120, 185, 75], "minecraft:allium": [180, 110, 230],
  "minecraft:azure_bluet": [230, 235, 240], "minecraft:poplar_log": [92, 70, 52], "minecraft:red_poplar_leaves": [196, 62, 44],
  "minecraft:orange_poplar_leaves": [228, 132, 40], "minecraft:yellow_poplar_leaves": [236, 196, 60],
  "mcfs:cloud_firm": [250, 250, 255], "mcfs:storm_stone": [94, 104, 116], "mcfs:rune_stone": [60, 190, 180],
  "minecraft:birch_log": [216, 215, 210], "minecraft:birch_leaves": [128, 167, 85], "minecraft:podzol": [122, 87, 40],
  "minecraft:moss_block": [89, 109, 45], "minecraft:coarse_dirt": [119, 85, 59], "minecraft:pumpkin": [226, 140, 28],
  "minecraft:pink_petals": [246, 178, 220], "minecraft:dandelion": [250, 220, 60], "minecraft:shroomlight": [250, 170, 90],
  "minecraft:sea_lantern": [200, 235, 230], "minecraft:stone_bricks": [122, 122, 122], "minecraft:mossy_stone_bricks": [110, 124, 100],
  "minecraft:cracked_stone_bricks": [108, 108, 108], "minecraft:chiseled_stone_bricks": [140, 140, 140],
  "minecraft:spruce_planks": [114, 84, 48], "minecraft:spruce_fence": [98, 72, 40], "minecraft:cherry_planks": [226, 178, 172],
  "minecraft:cherry_fence": [210, 160, 156], "minecraft:dark_oak_fence": [66, 43, 20], "minecraft:hay_block": [200, 170, 40],
  "minecraft:lantern": [255, 200, 100], "minecraft:stone_brick_slab": [128, 128, 128],
};
const SOURCE = [255, 60, 60]; // the keepsake blocks: bright red, so they are easy to find in the pictures
const colour = (i) => COLORS[BLOCKS[i].split("|")[0]] ?? (BLOCKS[i].includes("beam_") ? [255, 240, 150] : BLOCKS[i].includes("socket_") ? [70, 76, 96] : SOURCE);
const isAir = (i) => BLOCKS[i] === "minecraft:air";

const t0 = Date.now();
const world = makeWorld(seed);
const made = Date.now() - t0;

function png(path, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const v of buf) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(body)); return Buffer.concat([len, body, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}
const shade = (c, f) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
mkdirSync(out, { recursive: true });

// one pass over all regions: the map (highest block per column, 1 px = 2 blocks) and the windows of the close-ups
const N = WORLD_RADIUS * 2, M = N / 2;
const topY = new Int16Array(N * N).fill(-999), topB = new Uint8Array(N * N);
const WIN = 76, HEIGHT = 200;
const views = [world.islands[0], ...world.mains.slice(1)].map((isl) => ({ isl, y0: isl.y - 80, vox: new Uint8Array((WIN * 2) * HEIGHT * (WIN * 2)) }));
let boxes = 0, maxOps = 0, blocks = 0, minY = 999, maxY = -999, slowest = 0;
const perBlock = new Array(BLOCKS.length).fill(0);
for (const [rx, rz] of regions()) {
  const t1 = Date.now();
  const ops = genRegion(world, rx, rz);
  slowest = Math.max(slowest, Date.now() - t1);
  boxes += ops.length; maxOps = Math.max(maxOps, ops.length);
  for (const [x0, y0, z0, x1, y1, z1, bl] of ops) {
    minY = Math.min(minY, y0); maxY = Math.max(maxY, y1);
    perBlock[bl] += (z1 - z0 + 1) * (y1 - y0 + 1);
    for (let z = z0; z <= z1; z++) {
      const i = (z + WORLD_RADIUS) * N + x0 + WORLD_RADIUS;
      if (isAir(bl)) { if (topY[i] >= y0 && topY[i] <= y1) topY[i] = -999; continue; }
      if (y1 >= topY[i]) { topY[i] = y1; topB[i] = bl; }
    }
    for (const v of views) {
      const lx = x0 - v.isl.x + WIN;
      if (lx < 0 || lx >= WIN * 2) continue;
      for (let z = z0; z <= z1; z++) {
        const lz = z - v.isl.z + WIN;
        if (lz < 0 || lz >= WIN * 2) continue;
        for (let y = Math.max(y0, v.y0); y <= Math.min(y1, v.y0 + HEIGHT - 1); y++) v.vox[(lx * HEIGHT + (y - v.y0)) * WIN * 2 + lz] = isAir(bl) ? 0 : bl + 1;
      }
    }
  }
}
for (let i = 0; i < BLOCKS.length; i++) if (!isAir(i)) blocks += perBlock[i];

const map = Buffer.alloc(M * M * 3);
for (let px = 0; px < M; px++) for (let pz = 0; pz < M; pz++) {
  let best = -999, bl = 0;
  for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) { const i = (pz * 2 + c) * N + px * 2 + a; if (topY[i] > best) { best = topY[i]; bl = topB[i]; } }
  map.set(best === -999 ? [24, 20, 44] : shade(colour(bl), 0.5 + 0.55 * Math.min(1, (best - 30) / 150)), (pz * M + px) * 3);
}
png(`${out}/skybound-karte.png`, M, M, map);

const S = 4;
views.forEach((v, n) => {
  const w = WIN * 2, img = Buffer.alloc(w * S * HEIGHT * S * 3);
  for (let x = 0; x < w; x++) for (let y = 0; y < HEIGHT; y++) {
    let c = [250 - y * 0.6, 180 - y * 0.25, 130 + y * 0.45].map(Math.round);
    for (let z = w - 1; z >= 0; z--) { const bl = v.vox[(x * HEIGHT + y) * w + z]; if (bl) { c = shade(colour(bl - 1), 1.0 - 0.45 * ((w - 1 - z) / w)); break; } }
    for (let sx = 0; sx < S; sx++) for (let sy = 0; sy < S; sy++) img.set(c, (((HEIGHT - 1 - y) * S + sy) * w * S + x * S + sx) * 3);
  }
  png(`${out}/skybound-${n}-${n ? REALMS[n].id : "start"}.png`, w * S, HEIGHT * S, img);
});

const perRealm = REALMS.map((r, i) => `${r.name}: ${world.islands.filter((isl) => isl.realm === i && isl.r >= 6).length}`);
console.log(JSON.stringify({ seed, makeWorldMs: made, slowestRegionMs: slowest, islands: world.islands.length, walkable: world.islands.filter((i) => i.r >= 6).length,
  perRealm, links: world.links, regions: regions().length, boxes, maxOpsPerRegion: maxOps, blocks, y: [minY, maxY], sources: world.sources.slice(1),
  perBlock: Object.fromEntries(BLOCKS.map((id, i) => [id.split("|")[0].replace("minecraft:", ""), perBlock[i]]).filter((e) => e[1])) }));
