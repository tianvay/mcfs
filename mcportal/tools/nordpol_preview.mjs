// Draws the north pole of minecraft-pack/mcportal_nordpol/ as PNGs, to look at it before anything is built:
// a map of the whole land, the village from above, and views at an angle from the south (land, village).
//   node mcportal/tools/nordpol_preview.mjs <out-dir> [dome]     dome: draw the dome whole and the tree lit
// The colours are rough block colours, not textures - shapes and sizes are what these pictures are for.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { BLOCKS, REGION, WORLD_RADIUS, Y0, H, makeWorld, regions, regionBuf } from "../minecraft-pack/mcportal_nordpol/scripts/plan.js";

const out = process.argv[2] ?? ".";
const state = process.argv[3] === "dome" ? { lit: 5, dome: true } : { lit: 0, dome: false };
const COLORS = {
  snow: [244, 247, 252], packed_ice: [150, 180, 232], blue_ice: [110, 160, 240], ice: [160, 200, 250], water: [50, 90, 190], gravel: [130, 126, 124],
  stone_bricks: [128, 128, 128], cobblestone: [112, 112, 112], polished_andesite: [140, 144, 142], brick_block: [152, 86, 68],
  spruce_planks: [114, 84, 48], spruce_log: [70, 48, 28], dark_oak_planks: [66, 43, 20], spruce_fence: [110, 80, 46], spruce_slab: [120, 90, 52], spruce_leaves: [50, 92, 60],
  red_concrete: [176, 32, 36], white_concrete: [236, 238, 240], gold_block: [246, 208, 62], red_nether_brick: [120, 20, 24], dark_prismarine: [44, 100, 80],
  red_wool: [190, 44, 40], yellow_wool: [248, 198, 40], light_blue_wool: [80, 180, 230], white_wool: [234, 236, 236],
  red_stained_glass: [230, 60, 60], orange_stained_glass: [240, 140, 40], yellow_stained_glass: [240, 220, 60], lime_stained_glass: [120, 210, 60],
  light_blue_stained_glass: [90, 180, 240], blue_stained_glass: [60, 80, 220], purple_stained_glass: [150, 70, 210], quartz_block: [236, 230, 222],
  glass_pane: [196, 226, 232], lantern: [255, 214, 120], sea_lantern: [226, 250, 244], hay_block: [200, 170, 40], barrel: [130, 95, 55], crafting_table: [150, 100, 60],
  furnace: [90, 90, 90], smoker: [100, 90, 80], bookshelf: [150, 110, 70], loom: [160, 130, 90], campfire: [90, 70, 50], amethyst_block: [150, 100, 220],
  red_carpet: [180, 40, 40], spruce_door: [100, 74, 44], carved_pumpkin: [220, 130, 30],
  red_nether_brick_stairs: [120, 20, 24], dark_prismarine_stairs: [44, 100, 80], spruce_stairs: [114, 84, 48],
};
const missing = new Set();
const PALETTE = BLOCKS.map((entry) => {
  const id = entry.split("|")[0].replace("minecraft:", "");
  if (!COLORS[id]) missing.add(id);
  return COLORS[id] ?? [255, 0, 255];
});
const shade = (c, f) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));

function png(path, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const crc = (buf) => { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

const world = makeWorld(), bufs = new Map();
let boxes = 0, most = 0;
const t0 = Date.now();
for (const [rx, rz] of regions(world)) { const b = regionBuf(world, rx, rz, state); bufs.set(`${rx},${rz}`, b); const n = b.boxes().length; boxes += n; most = Math.max(most, n); }
const column = (x, z) => { const b = bufs.get(`${Math.floor(x / REGION)},${Math.floor(z / REGION)}`); return b ? [b, ((x - b.x0) * REGION + (z - b.z0)) * H] : null; };
function top(x, z) { // [height, block] of the highest block in a column
  const c = column(x, z);
  if (!c) return null;
  for (let y = H - 1; y >= 0; y--) if (c[0].d[c[1] + y]) return [y + Y0, c[0].d[c[1] + y]];
  return null;
}

/** From straight above; s pixels per block. */
function map(name, x0, z0, x1, z1, s) {
  const w = (x1 - x0 + 1) * s, h = (z1 - z0 + 1) * s, rgb = Buffer.alloc(w * h * 3, 12);
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const t = top(x, z); if (!t) continue;
    const n = top(x, z - 1), c = shade(PALETTE[t[1]], 0.72 + (t[0] - 60) / 260 + (n ? Math.sign(t[0] - n[0]) * 0.08 : 0));
    for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) { const o = (((z - z0) * s + j) * w + (x - x0) * s + i) * 3; rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2]; }
  }
  png(`${out}/${name}.png`, w, h, rgb);
}

/** At an angle from the south: every block column is drawn as a strip, the far ones first. s pixels per block. */
function view(name, x0, z0, x1, z1, s, yMax) {
  const w = (x1 - x0 + 1) * s, depth = z1 - z0 + 1, h = Math.round((depth * 0.5 + (yMax - 60)) * s) + 8, rgb = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) { rgb[i * 3] = 22; rgb[i * 3 + 1] = 28; rgb[i * 3 + 2] = 52; }
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const c = column(x, z); if (!c) continue;
    for (let y = 0; y < H; y++) {
      const bl = c[0].d[c[1] + y]; if (!bl) continue;
      const above = y + 1 < H ? c[0].d[c[1] + y + 1] : 0;
      const sy = h - 4 - Math.round(((z1 - z) * 0.5 + (y + Y0 - 60)) * s);
      const front = shade(PALETTE[bl], 0.78), roof = shade(PALETTE[bl], 1.0);
      for (let i = 0; i < s; i++) for (let j = 0; j < s + (above ? 0 : Math.ceil(s / 2)); j++) {
        const py = sy - j, px = (x - x0) * s + i; if (py < 0 || py >= h) continue;
        const col = j >= s ? roof : front, o = (py * w + px) * 3; rgb[o] = col[0]; rgb[o + 1] = col[1]; rgb[o + 2] = col[2];
      }
    }
  }
  png(`${out}/${name}.png`, w, h, rgb);
}

mkdirSync(out, { recursive: true });
const R = WORLD_RADIUS;
map("karte", -R, -R, R, R, 2);
map("dorf_karte", -70, -70, 70, 95, 6);
view("land", -R, -R, R, R, 2, 150);
view("dorf", -62, -62, 62, 92, 6, 130);
view("stall", 84, 36, 186, 76, 6, 90);
console.log(`regions ${bufs.size}, boxes ${boxes} (most in one region: ${most}), ${Date.now() - t0} ms, blocks ${BLOCKS.length}`);
if (missing.size) console.log("no colour for:", [...missing].join(", "));
