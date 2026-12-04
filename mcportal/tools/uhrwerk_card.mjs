// Draws the picture of the portal's card "Neu: die Uhrwerkstadt" (mcportal/app/web/uhrwerk-stadt.png): the real city
// as the generator builds it, in the evening, with its lights on.
//   node mcportal/tools/uhrwerk_card.mjs [out.png] [view]
// view: "sued" (default, the one in the portal; the Great Clock Tower and the old town straight from the south, like
// the card of the sky world), "mitte" (the same place at an angle from above), "hafen" (the airship harbour).
// The colours are rough block colours, as in tools/uhrwerk_preview.mjs; lit blocks shine.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { BLOCKS, QUARTERS, L0 } from "../minecraft-pack/mcportal_uhrwerk/scripts/gen.js";
import { survey } from "../minecraft-pack/mcportal_uhrwerk/tests/survey.js";

const out = process.argv[2] ?? new URL("../app/web/uhrwerk-stadt.png", import.meta.url);
const mode = process.argv[3] ?? "sued";
const W = 900, H = 300;

const COLORS = {
  "mcfs:steam": [224, 218, 210], "mcfs:brass_plate": [206, 164, 72], "mcfs:rivet_plate": [104, 100, 104], "mcfs:dial": [240, 232, 208], "mcfs:clock_hand": [24, 22, 26],
  "mcfs:gear": [176, 134, 60], "mcfs:gear_copper": [196, 112, 80], "mcfs:gear_copper_r": [196, 112, 80], "mcfs:clock_socket": [90, 70, 40], "mcfs:clock_part": [255, 196, 90],
  "mcfs:post_tube": [120, 220, 210], "mcfs:gate_frame": [120, 96, 60],
  polished_deepslate: [78, 78, 84], deepslate_bricks: [62, 62, 68], deepslate_tiles: [70, 70, 74], deepslate_tile: [70, 70, 74], cobbled_deepslate: [86, 86, 90],
  stone_bricks: [128, 128, 128], stone_brick: [128, 128, 128], polished_andesite: [138, 142, 140], smooth_basalt: [56, 54, 60], brick_block: [152, 86, 68], brick: [152, 86, 68],
  mud_bricks: [142, 108, 82], polished_blackstone_bricks: [50, 44, 50], calcite: [226, 228, 222], polished_tuff: [100, 108, 100], tuff_bricks: [94, 100, 92],
  waxed_copper: [200, 110, 80], waxed_cut_copper: [190, 106, 78], waxed_exposed_cut_copper: [160, 126, 104], waxed_weathered_cut_copper: [108, 152, 118],
  waxed_oxidized_cut_copper: [80, 164, 142], waxed_chiseled_copper: [186, 102, 74], waxed_copper_grate: [150, 86, 64], iron_block: [216, 216, 216], gold_block: [246, 208, 62],
  redstone_block: [170, 28, 10], lightning_rod: [214, 134, 100], iron_bars: [128, 130, 132], nether_brick_fence: [48, 24, 28],
  glass: [196, 226, 232], glass_pane: [196, 226, 232], tinted_glass: [52, 46, 60], light_blue_stained_glass: [140, 190, 236], cyan_stained_glass: [84, 170, 186],
  sea_lantern: [226, 250, 244], waxed_copper_lantern: [255, 214, 120], waxed_copper_bulb: [255, 200, 110], redstone_lamp: [255, 190, 100], campfire: [255, 150, 60],
  magma: [230, 100, 40], shroomlight: [250, 160, 70], hay_block: [200, 170, 40], barrel: [130, 95, 55],
  coal_block: [25, 25, 28], raw_iron_block: [170, 140, 110], raw_copper_block: [160, 100, 70], coarse_dirt: [120, 86, 60], mud: [60, 58, 62],
  spruce_planks: [114, 84, 48], spruce: [114, 84, 48], dark_oak_planks: [66, 43, 20], dark_oak: [66, 43, 20], white_wool: [234, 236, 236], red_wool: [160, 40, 34],
  yellow_wool: [248, 198, 40], cyan_wool: [22, 138, 146], orange_terracotta: [162, 84, 38], purple_terracotta: [118, 70, 86], white_terracotta: [210, 178, 162],
  cyan_terracotta: [86, 92, 92], azalea_leaves: [90, 124, 50], azalea_leaves_flowered: [150, 120, 130], moss_block: [90, 110, 46], water: [64, 124, 214],
  rail: [160, 150, 130], golden_rail: [220, 180, 70],
};
const LIT = /sea_lantern|copper_lantern|"lit":true|redstone_lamp|shroomlight|magma|^minecraft:campfire$|clock_part/;
const missing = new Set();
const PALETTE = BLOCKS.map((entry) => {
  const id = entry.split("|")[0].replace("minecraft:", "");
  const c = COLORS[id] ?? COLORS[id.replace(/_(stairs|slab|wall|door|fence|bars|log)$/, "")];
  if (!c) missing.add(id);
  return c ?? [120, 110, 110];
});
const GLOWS = BLOCKS.map((entry) => LIT.test(entry) && !entry.includes("extinguished"));
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));

const sv = survey(1);
const img = new Float32Array(W * H * 3), glow = new Float32Array(W * H);

// evening: violet above, amber at the horizon; below it the steam sea the city stands over
function backdrop(horizon) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c;
    if (y < horizon) {
      const t = y / horizon, k = t * t;
      c = [40 + 200 * k, 34 + 116 * k, 78 + 30 * k];
    } else {
      const t = (y - horizon) / Math.max(1, H - horizon), puff = Math.sin(x / 37 + y / 9) * Math.sin(x / 11 - y / 5);
      c = [206 - 96 * t + 10 * puff, 150 - 78 * t + 8 * puff, 126 - 40 * t + 6 * puff];
    }
    img.set(c, (y * W + x) * 3);
  }
}
const fill = (xa, xb, ya, yb, c, lit) => {
  for (let sy = Math.max(0, ya); sy < Math.min(H, yb); sy++) for (let sx = Math.max(0, xa); sx < Math.min(W, xb); sx++) {
    img.set(c, (sy * W + sx) * 3); glow[sy * W + sx] = lit ? 1 : 0;
  }
};

/** At an angle from the south (as tools/uhrwerk_preview.mjs): every column a strip, the far ones first; z squeezed
 *  to a half. x0, z0: north-west corner; top: the height that lies `rise` pixels above the picture's top edge. */
function angled(x0, z0, w, d, scale, yLow, yHigh, crop) {
  for (let pz = 0; pz < d; pz++) for (let px = 0; px < w; px++) {
    const base = (pz / 2 + (yHigh - yLow)) * scale - crop, xa = Math.round(px * scale), xb = Math.max(xa + 1, Math.round((px + 1) * scale));
    for (const [y0, y1, bl] of sv.column(x0 + px, z0 + pz)) {
      if (y1 < yLow) continue;
      const c = PALETTE[bl], lit = GLOWS[bl], dusk = lit ? [1, 1, 1] : [0.82, 0.72, 0.78];
      const from = Math.round(base - (y1 - yLow + 1) * scale), to = Math.round(base - (Math.max(y0, yLow) - yLow) * scale);
      const side = lit ? 1 : 0.6 + 0.08 * ((px + y1) & 1);
      fill(xa, xb, from, to, c.map((v, i) => v * side * dusk[i]), lit);
      fill(xa, xb, from - Math.max(1, Math.round(scale / 2)), from, c.map((v, i) => v * (lit ? 1 : 1.05) * dusk[i]), lit);
    }
  }
}

/** Straight from the south: the nearest block of every row wins, the far ones fade into the evening. */
function elevation(x0, y0, z0, w, h, d, scale) {
  for (let px = 0; px < w; px++) {
    const best = new Int16Array(h).fill(-1), depth = new Int16Array(h);
    for (let pz = 0; pz < d; pz++) for (const [ya, yb, bl] of sv.column(x0 + px, z0 + pz)) {
      for (let y = Math.max(ya, y0); y <= Math.min(yb, y0 + h - 1); y++) { best[y - y0] = bl; depth[y - y0] = pz; }
    }
    for (let k = 0; k < h; k++) {
      if (best[k] < 0) continue;
      const bl = best[k], lit = GLOWS[bl], far = 1 - depth[k] / d, f = lit ? 1 : 0.95 - 0.55 * far;
      const haze = lit ? 0 : 0.35 * far, c = PALETTE[bl].map((v, i) => v * f * (1 - haze) + [150, 96, 110][i] * haze);
      fill(px * scale, (px + 1) * scale, (h - 1 - k) * scale, (h - k) * scale, c, lit);
    }
  }
}

if (mode === "mitte") {
  backdrop(150);
  angled(-225, -150, 450, 262, 2, L0 - 4, L0 + 92, 156);
} else if (mode === "hafen") {
  const q = QUARTERS.find((e) => e.id === "hafen");
  backdrop(120);
  angled(q.x - 225 - 30, q.z - 150, 450, 300, 2, L0 - 30, L0 + 70, 130);
} else {
  backdrop(250);
  elevation(-150, L0 - 6, -140, 300, 100, 280, 3);
}

// the lights shine: a warm halo around every lit pixel
const halo = new Float32Array(W * H), R = 5;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!glow[y * W + x]) continue;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const xx = x + dx, yy = y + dy, dist = Math.hypot(dx, dy);
    if (xx < 0 || xx >= W || yy < 0 || yy >= H || dist > R) continue;
    halo[yy * W + xx] += 0.05 * (1 - dist / R);
  }
}
const rgb = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  const a = Math.min(0.55, halo[i]);
  rgb[i * 3] = clamp(img[i * 3] + (255 - img[i * 3]) * a);
  rgb[i * 3 + 1] = clamp(img[i * 3 + 1] + (200 - img[i * 3 + 1]) * a);
  rgb[i * 3 + 2] = clamp(img[i * 3 + 2] + (120 - img[i * 3 + 2]) * a * 0.8);
}

const crc = (() => { const t = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  return (buf) => { let c = 0xffffffff; for (const b of buf) c = t[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) rgb.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr.set([8, 2, 0, 0, 0], 8);
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
console.log(JSON.stringify({ picture: `${W}x${H}`, view: mode, noColour: [...missing] }));
