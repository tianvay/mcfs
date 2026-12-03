// Draws the clockwork city of minecraft-pack/mcportal_uhrwerk/ as PNGs, to look at it before anything is built: a map, the whole city
// at an angle from the south, and close-ups (old town, a street, a station, a bridge, every quarter).
// Prints the numbers and what the walking test says.
//   node mcportal/tools/uhrwerk_preview.mjs <out-dir> [seed]
// The colours are rough block colours, not textures - shapes and sizes are what these pictures are for.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { BLOCKS, QUARTERS, WORLD_RADIUS, SEA_Y, L0 } from "../minecraft-pack/mcportal_uhrwerk/scripts/gen.js";
import { survey, walk, railFaults } from "../minecraft-pack/mcportal_uhrwerk/tests/survey.js";

const out = process.argv[2] ?? ".";
const seed = Number(process.argv[3] ?? 1);
const COLORS = {
  "mcfs:steam": [224, 218, 210], "mcfs:brass_plate": [206, 164, 72], "mcfs:rivet_plate": [104, 100, 104], "mcfs:dial": [240, 232, 208], "mcfs:clock_hand": [24, 22, 26],
  "mcfs:gear": [176, 134, 60], "mcfs:clock_socket": [90, 70, 40], "mcfs:clock_part": [255, 60, 60], "mcfs:post_tube": [120, 220, 210],
  polished_deepslate: [78, 78, 84], deepslate_bricks: [62, 62, 68], deepslate_tiles: [70, 70, 74], cobbled_deepslate: [86, 86, 90], stone_bricks: [128, 128, 128],
  polished_andesite: [138, 142, 140], smooth_basalt: [56, 54, 60], brick_block: [152, 86, 68], mud_bricks: [142, 108, 82], polished_blackstone_bricks: [50, 44, 50],
  calcite: [226, 228, 222], polished_tuff: [100, 108, 100], tuff_bricks: [94, 100, 92],
  waxed_copper: [200, 110, 80], waxed_cut_copper: [190, 106, 78], waxed_exposed_cut_copper: [160, 126, 104], waxed_weathered_cut_copper: [108, 152, 118],
  waxed_oxidized_cut_copper: [80, 164, 142], waxed_chiseled_copper: [186, 102, 74], waxed_copper_grate: [150, 86, 64], iron_block: [216, 216, 216], gold_block: [246, 208, 62],
  redstone_block: [170, 28, 10], lightning_rod: [214, 134, 100], iron_bars: [128, 130, 132], nether_brick_fence: [48, 24, 28],
  glass: [196, 226, 232], tinted_glass: [52, 46, 60], light_blue_stained_glass: [140, 190, 236], cyan_stained_glass: [84, 170, 186],
  sea_lantern: [226, 250, 244], waxed_copper_lantern: [255, 214, 120], campfire: [255, 150, 60], magma: [200, 80, 30], shroomlight: [250, 150, 60], hay_block: [200, 170, 40], barrel: [130, 95, 55],
  coal_block: [25, 25, 28], raw_iron_block: [170, 140, 110], raw_copper_block: [160, 100, 70],
  spruce_planks: [114, 84, 48], dark_oak_planks: [66, 43, 20], spruce_slab: [120, 90, 52], white_wool: [234, 236, 236], red_wool: [160, 40, 34], yellow_wool: [248, 198, 40], cyan_wool: [22, 138, 146],
  orange_terracotta: [162, 84, 38], purple_terracotta: [118, 70, 86], white_terracotta: [210, 178, 162], cyan_terracotta: [86, 92, 92],
  azalea_leaves: [90, 124, 50], azalea_leaves_flowered: [140, 120, 110], moss_block: [90, 110, 46], water: [64, 124, 214], rail: [160, 150, 130], golden_rail: [220, 180, 70],
};
const stairs = { stone_brick: "stone_bricks", brick: "brick_block", deepslate_tile: "deepslate_tiles", dark_oak: "dark_oak_planks", waxed_cut_copper: "waxed_cut_copper", waxed_exposed_cut_copper: "waxed_exposed_cut_copper", waxed_weathered_cut_copper: "waxed_weathered_cut_copper", waxed_oxidized_cut_copper: "waxed_oxidized_cut_copper" };
const missing = new Set();
const PALETTE = BLOCKS.map((entry) => {
  let id = entry.split("|")[0].replace("minecraft:", "");
  if (id.endsWith("_stairs")) id = stairs[id.slice(0, -7)] ?? id;
  if (!COLORS[id]) missing.add(id);
  return COLORS[id] ?? [255, 0, 255];
});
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

const sv = survey(seed);
mkdirSync(out, { recursive: true });

/** From above: the highest block of every column, lighter the higher it lies. step: blocks per pixel, scale: pixels per block. */
function map(name, x0, z0, size, { scale = 1, step = 1 } = {}) {
  const n = Math.floor(size / step) * scale, img = Buffer.alloc(n * n * 3);
  for (let px = 0; px < n; px++) for (let pz = 0; pz < n; pz++) {
    const col = sv.column(x0 + Math.floor(px / scale) * step, z0 + Math.floor(pz / scale) * step), top = col[col.length - 1];
    img.set(top ? shade(PALETTE[top[2]], 0.7 + 0.45 * Math.min(1, Math.max(0, (top[1] - SEA_Y) / (L0 + 40 - SEA_Y)))) : [26, 22, 30], (pz * n + px) * 3);
  }
  png(`${out}/${name}.png`, n, n, img);
}

/** At an angle from the south: every column a strip, the far ones first; z is squeezed to a half. */
function view(name, x0, z0, w, d, scale, yLow = SEA_Y - 2, yHigh = sv.stats.top + 4) {
  const W = Math.round(w * scale), H = Math.ceil((d / 2 + (yHigh - yLow)) * scale) + 2, img = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) { const sky = [34 + y * 60 / H, 30 + y * 44 / H, 46 + y * 30 / H].map(Math.round); for (let x = 0; x < W; x++) img.set(sky, (y * W + x) * 3); }
  const fill = (xa, xb, ya, yb, c) => { for (let sy = Math.max(0, ya); sy < Math.min(H, yb); sy++) for (let sx = Math.max(0, xa); sx < Math.min(W, xb); sx++) img.set(c, (sy * W + sx) * 3); };
  for (let pz = 0; pz < d; pz++) for (let px = 0; px < w; px++) {
    const base = (pz / 2 + (yHigh - yLow)) * scale, xa = Math.round(px * scale), xb = Math.max(xa + 1, Math.round((px + 1) * scale));
    for (const [y0, y1, bl] of sv.column(x0 + px, z0 + pz)) {
      if (y1 < yLow) continue;
      const c = PALETTE[bl], from = Math.round(base - (y1 - yLow + 1) * scale), to = Math.round(base - (Math.max(y0, yLow) - yLow) * scale);
      fill(xa, xb, from, to, shade(c, 0.64 + 0.1 * ((px + y1) & 1)));
      fill(xa, xb, from - Math.max(1, Math.round(scale / 2)), from, shade(c, 1.12));
    }
  }
  png(`${out}/${name}.png`, W, H, img);
}

const R = WORLD_RADIUS;
map("uhrwerk-karte", -R, -R, 2 * R, { step: 1 });
view("uhrwerk-stadt", -R, -R, 2 * R, 2 * R, 1);
map("uhrwerk-mitte-karte", -160, -160, 320, { scale: 3 });
view("uhrwerk-mitte", -160, -160, 320, 320, 3, L0 - 8);
view("uhrwerk-strasse", 215, 345, 90, 80, 10, L0 - 2, L0 + 40);
view("uhrwerk-bahnhof", 345, -50, 110, 100, 8, L0 - 4, L0 + 34);
view("uhrwerk-bruecke", 150, -40, 200, 80, 5, SEA_Y - 2, L0 + 24);
for (const [i, q] of QUARTERS.entries()) {
  const far = i === 4 ? 70 : 0; // the harbour with its piers
  view(`uhrwerk-viertel-${i + 1}-${q.id}`, q.x - 180 - far, q.z - 180, 360 + far, 360, 2.5, SEA_Y - 2);
  map(`uhrwerk-viertel-${i + 1}-${q.id}-karte`, q.x - 180 - far, q.z - 180, 360 + far, { scale: 2 });
}

const w = walk(sv), w2 = walk(sv, { avoidViaducts: true }), missed = (ww) => sv.city.meta.checks.filter((c) => !ww.near(c.x, c.y, c.z, c.near)).map((c) => `${c.what} ${c.x},${c.y},${c.z}`);
const rails = sv.city.meta.rails.map((l) => `${l.name}: ${l.cells.length}`);
const { perBlock, ...numbers } = sv.stats;
console.log(JSON.stringify({
  ...numbers, blockKinds: BLOCKS.length, rails, railFaults: railFaults(sv),
  walk: { places: w.size, checks: sv.city.meta.checks.length, missed: missed(w), missedWithoutViaducts: missed(w2) },
  noColour: [...missing],
  perBlock: Object.fromEntries(BLOCKS.map((id, i) => [id.replace("minecraft:", ""), perBlock[i]]).filter((e) => e[1]).sort((a, c) => c[1] - a[1]).slice(0, 25)),
}, null, 1));
