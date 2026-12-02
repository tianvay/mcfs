// Draws the clockwork city of tools/uhrwerk/gen.js as PNGs, to look at it before anything is built:
// a map from above, the whole city seen at an angle from the south, close-ups of the tower, the weather works and the
// canal quarter, and the lower town of the canal quarter from above. Prints the numbers (boxes, blocks, regions).
//   node mcportal/tools/uhrwerk_preview.mjs <out-dir> [seed]
// The colours are rough block colours, not textures - shapes and sizes are what these pictures are for.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { BLOCKS, QUARTERS, REGION, WORLD_RADIUS, SEA_Y, PLATE_Y, makeCity, regions, genRegion, quarterCentre } from "./uhrwerk/gen.js";

const out = process.argv[2] ?? ".";
const seed = Number(process.argv[3] ?? 1);
const COLORS = {
  "mcfs:steam": [222, 216, 208], "minecraft:polished_deepslate": [72, 72, 78], "minecraft:deepslate_bricks": [58, 58, 64],
  "minecraft:stone_bricks": [124, 124, 124], "minecraft:bricks": [150, 84, 66], "minecraft:mud_bricks": [140, 106, 80],
  "minecraft:polished_blackstone_bricks": [48, 42, 48], "minecraft:smooth_basalt": [74, 72, 78], "minecraft:calcite": [226, 228, 222],
  "minecraft:waxed_copper_block": [196, 108, 78], "minecraft:waxed_cut_copper": [188, 104, 76], "minecraft:waxed_exposed_cut_copper": [158, 124, 102],
  "minecraft:waxed_weathered_cut_copper": [108, 152, 118], "minecraft:waxed_oxidized_cut_copper": [80, 162, 140],
  "minecraft:waxed_copper_grate": [176, 100, 74], "minecraft:waxed_copper_bulb": [150, 96, 70],
  "mcfs:brass_plate": [200, 158, 70], "mcfs:rivet_plate": [142, 132, 120], "mcfs:dial": [240, 232, 208], "mcfs:clock_hand": [24, 22, 26],
  "mcfs:gear": [170, 130, 58], "mcfs:clock_socket": [90, 70, 40], "mcfs:clock_part": [255, 60, 60], "mcfs:post_tube": [120, 220, 210],
  "minecraft:tinted_glass": [52, 46, 60], "minecraft:glass": [196, 226, 232], "minecraft:light_blue_stained_glass": [140, 190, 236],
  "minecraft:sea_lantern": [226, 250, 244], "minecraft:spruce_planks": [114, 84, 48], "minecraft:dark_oak_planks": [66, 43, 20],
  "minecraft:white_wool": [234, 236, 236], "minecraft:water": [64, 124, 214], "minecraft:rail": [150, 140, 120],
  "minecraft:iron_block": [214, 214, 214], "minecraft:iron_bars": [128, 130, 132], "minecraft:gold_block": [246, 208, 62],
  "minecraft:lightning_rod": [210, 130, 96], "minecraft:orange_terracotta": [162, 84, 38], "minecraft:purple_terracotta": [118, 70, 86],
  "minecraft:azalea_leaves": [90, 120, 50],
};
const AIR = BLOCKS.indexOf("minecraft:air");
const colour = (i) => COLORS[BLOCKS[i]] ?? [255, 0, 255];
const shade = (c, f) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));

function png(path, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const v of buf) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(body)); return Buffer.concat([len, body, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

const t0 = Date.now();
const city = makeCity(seed);
const made = Date.now() - t0;
mkdirSync(out, { recursive: true });

// every column: its solid stretches [y0, y1, block], as the boxes leave them (later boxes replace earlier ones)
const N = WORLD_RADIUS * 2;
const cols = new Array(N * N);
const perBlock = new Array(BLOCKS.length).fill(0);
let minY = 999, maxY = -999;
for (const [x0, y0, z0, x1, y1, z1, bl] of city.ops) {
  minY = Math.min(minY, y0); maxY = Math.max(maxY, y1);
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const i = (z + WORLD_RADIUS) * N + x + WORLD_RADIUS;
    const list = cols[i] ?? (cols[i] = []);
    for (let k = list.length - 1; k >= 0; k--) { // cut what the new box replaces
      const s = list[k];
      if (s[1] < y0 || s[0] > y1) continue;
      list.splice(k, 1);
      if (s[0] < y0) list.push([s[0], y0 - 1, s[2]]);
      if (s[1] > y1) list.push([y1 + 1, s[1], s[2]]);
    }
    if (bl !== AIR) list.push([y0, y1, bl]);
  }
}
let blocks = 0;
for (const list of cols) if (list) { list.sort((a, c) => a[0] - c[0]); for (const [y0, y1, bl] of list) { perBlock[bl] += y1 - y0 + 1; blocks += y1 - y0 + 1; } }
const at = (x, z) => cols[(z + WORLD_RADIUS) * N + x + WORLD_RADIUS];

/** From above: the highest block of every column not above `ceiling`, lighter the higher it lies. */
function map(name, x0, z0, size, scale, ceiling = 999, floor = SEA_Y) {
  const img = Buffer.alloc(size * scale * size * scale * 3);
  for (let px = 0; px < size; px++) for (let pz = 0; pz < size; pz++) {
    const list = at(x0 + px, z0 + pz);
    let c = [26, 22, 30];
    if (list) for (let k = list.length - 1; k >= 0; k--) {
      const s = list[k];
      if (s[0] > ceiling) continue;
      const y = Math.min(s[1], ceiling);
      c = shade(colour(s[2]), 0.62 + 0.5 * Math.min(1, Math.max(0, (y - floor) / (PLATE_Y + 60 - floor))));
      break;
    }
    for (let a = 0; a < scale; a++) for (let d = 0; d < scale; d++) img.set(c, ((pz * scale + d) * size * scale + px * scale + a) * 3);
  }
  png(`${out}/${name}.png`, size * scale, size * scale, img);
}

/** At an angle from the south: every column a strip, the far ones first. z is squeezed to a half. */
function view(name, x0, z0, w, d, scale, yLow = SEA_Y - 2, yHigh = maxY + 4) {
  const W = w * scale, H = Math.ceil((d / 2 + (yHigh - yLow)) * scale) + scale;
  const img = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) { const sky = [34 + y * 60 / H, 30 + y * 44 / H, 46 + y * 30 / H].map(Math.round); for (let x = 0; x < W; x++) img.set(sky, (y * W + x) * 3); }
  const put = (sx, sy, c) => { if (sx >= 0 && sx < W && sy >= 0 && sy < H) img.set(c, (sy * W + sx) * 3); };
  for (let pz = 0; pz < d; pz++) for (let px = 0; px < w; px++) {
    const list = at(x0 + px, z0 + pz);
    if (!list) continue;
    const base = (pz / 2 + (yHigh - yLow)) * scale; // screen row of height yLow in this column
    for (const [y0, y1, bl] of list) {
      if (y1 < yLow) continue;
      const c = colour(bl), side = shade(c, 0.66 + 0.2 * (px % 2)), top = shade(c, 1.12);
      const from = Math.round(base - (y1 - yLow + 1) * scale), to = Math.round(base - (Math.max(y0, yLow) - yLow) * scale);
      for (let sx = px * scale; sx < (px + 1) * scale; sx++) {
        for (let sy = from; sy < to; sy++) put(sx, sy, side);
        for (let sy = from - Math.ceil(scale / 2); sy < from; sy++) put(sx, sy, top);
      }
    }
  }
  png(`${out}/${name}.png`, W, H, img);
}

map("uhrwerk-karte", -WORLD_RADIUS, -WORLD_RADIUS, N, 1);
view("uhrwerk-stadt", -WORLD_RADIUS, -WORLD_RADIUS, N, N, 2);
view("uhrwerk-uhrturm", -80, -80, 160, 160, 5, PLATE_Y - 6);
const wetter = quarterCentre(0), kanal = quarterCentre(2);
view("uhrwerk-wetterwerk", wetter.x - 110, wetter.z - 110, 220, 220, 4, SEA_Y - 2);
view("uhrwerk-kanalviertel", kanal.x - 110, kanal.z - 110, 220, 220, 4, SEA_Y - 2);
map("uhrwerk-kanal-unterstadt", kanal.x - 100, kanal.z - 100, 200, 4, PLATE_Y - 4, 80);
map("uhrwerk-kanal-oben", kanal.x - 100, kanal.z - 100, 200, 4);

let boxes = 0, maxOps = 0, used = 0;
for (const [rx, rz] of regions()) { const n = genRegion(city, rx, rz).length; boxes += n; maxOps = Math.max(maxOps, n); if (n) used++; }
console.log(JSON.stringify({
  seed, makeCityMs: made, boxes: city.ops.length, boxesInRegions: boxes, regions: regions().length, regionsUsed: used, maxOpsPerRegion: maxOps,
  blocks, y: [minY, maxY], houses: city.meta.houses, quarters: QUARTERS.map((q) => `${q.name}${q.detail ? "" : " (Platzhalter)"}`),
  landmarks: city.meta.landmarks.map((m) => `${m.id} ${m.x},${m.y},${m.z}${m.top ? ` top ${m.top}` : ""}`),
  perBlock: Object.fromEntries(BLOCKS.map((id, i) => [id.replace("minecraft:", ""), perBlock[i]]).filter((e) => e[1]).sort((a, c) => c[1] - a[1])),
}, null, 1));
void REGION;
