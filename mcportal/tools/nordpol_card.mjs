// Draws the picture of the portal's card "Neu: der Nordpol" (mcportal/app/web/nordpol-dorf.png): the real village as
// the plan builds it, seen straight from the south in the polar dusk - the great tree, the houses with their lanterns,
// what is left of the rainbow dome, and the peak behind it.
//   node mcportal/tools/nordpol_card.mjs [out.png] [dome]      dome: the dome whole and the tree lit (the end of the story)
// The colours are rough block colours, as in tools/nordpol_preview.mjs; lit blocks shine, glass lets the sky through.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { BLOCKS, REGION, Y0, H as BUF_H, G, makeWorld, regions, regionBuf } from "../minecraft-pack/mcportal_nordpol/scripts/plan.js";

const out = process.argv[2] ?? new URL("../app/web/nordpol-dorf.png", import.meta.url);
const state = process.argv[3] === "dome" ? { lit: 5, dome: true } : { lit: 0, dome: false };
const W = 900, H = 300, S = 5;

const COLORS = {
  snow: [244, 247, 252], packed_ice: [150, 180, 232], blue_ice: [110, 160, 240], ice: [160, 200, 250], water: [50, 90, 190], gravel: [130, 126, 124],
  stone_bricks: [128, 128, 128], cobblestone: [112, 112, 112], polished_andesite: [140, 144, 142], brick_block: [152, 86, 68],
  spruce_planks: [114, 84, 48], spruce_log: [70, 48, 28], dark_oak_planks: [66, 43, 20], spruce_fence: [110, 80, 46], spruce_slab: [120, 90, 52], spruce_leaves: [50, 92, 60],
  red_concrete: [176, 32, 36], white_concrete: [236, 238, 240], gold_block: [246, 208, 62], red_nether_brick: [120, 20, 24], dark_prismarine: [44, 100, 80],
  red_wool: [190, 44, 40], yellow_wool: [248, 198, 40], light_blue_wool: [80, 180, 230], white_wool: [234, 236, 236],
  red_stained_glass: [230, 60, 60], orange_stained_glass: [240, 140, 40], yellow_stained_glass: [240, 220, 60], lime_stained_glass: [120, 210, 60],
  light_blue_stained_glass: [90, 180, 240], blue_stained_glass: [60, 80, 220], purple_stained_glass: [150, 70, 210], quartz_block: [236, 230, 222],
  glass_pane: [255, 206, 120], lantern: [255, 214, 120], sea_lantern: [226, 250, 244], hay_block: [200, 170, 40], barrel: [130, 95, 55], crafting_table: [150, 100, 60],
  furnace: [90, 90, 90], smoker: [100, 90, 80], bookshelf: [150, 110, 70], loom: [160, 130, 90], campfire: [90, 70, 50], amethyst_block: [150, 100, 220],
  red_carpet: [180, 40, 40], spruce_door: [100, 74, 44], carved_pumpkin: [220, 130, 30],
  red_nether_brick_stairs: [120, 20, 24], dark_prismarine_stairs: [44, 100, 80], spruce_stairs: [114, 84, 48],
};
const missing = new Set();
const ids = BLOCKS.map((entry) => entry.split("|")[0].replace("minecraft:", ""));
const PALETTE = ids.map((id) => { if (!COLORS[id]) missing.add(id); return COLORS[id] ?? [120, 110, 110]; });
const GLOWS = ids.map((id) => /^(lantern|sea_lantern|glass_pane|gold_block)$/.test(id)); // windows shine: the elves are at home
const GLASS = ids.map((id) => id.endsWith("_stained_glass"));
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));

const world = makeWorld(), bufs = new Map();
for (const [rx, rz] of regions(world)) bufs.set(`${rx},${rz}`, regionBuf(world, rx, rz, state));
const column = (x, z) => { const b = bufs.get(`${Math.floor(x / REGION)},${Math.floor(z / REGION)}`); return b ? [b.d, ((x - b.x0) * REGION + (z - b.z0)) * BUF_H] : null; };

// the frame: 180 blocks wide around the village, 60 high from a little below the ground, everything north of z1 behind it
const X0 = -90, YLOW = G - 3, ROWS = H / S, Z0 = -240, Z1 = 96;
const HAZE = [36, 50, 98];

function sky(px, py) { // deep blue above, a pale band of light at the horizon, a few stars
  const t = py / H, k = t * t;
  const c = [14 + 92 * k, 22 + 110 * k, 58 + 120 * k];
  const star = ((px * 73856093) ^ (py * 19349663)) >>> 0;
  if (py < H * 0.62 && star % 397 === 0) { const s = 90 + (star % 120); return [c[0] + s, c[1] + s, c[2] + s]; }
  return c;
}

const img = new Float32Array(W * H * 3), glow = new Float32Array(W * H);
for (let bx = 0; bx < W / S; bx++) {
  const col = new Array(ROWS), lit = new Uint8Array(ROWS);
  for (let k = 0; k < ROWS; k++) col[k] = null;
  for (let z = Z0; z <= Z1; z++) { // far to near: what stands in front covers, glass only tints
    const c = column(X0 + bx, z);
    if (!c) continue;
    const far = (Z1 - z) / (Z1 - Z0), haze = Math.min(0.8, far * 1.15);
    for (let k = 0; k < ROWS; k++) {
      const bl = c[0][c[1] + YLOW - Y0 + k];
      if (!bl) continue;
      const base = PALETTE[bl];
      if (GLASS[bl]) {
        const under = col[k] ?? sky(bx * S, (ROWS - 1 - k) * S);
        col[k] = under.map((v, i) => v * 0.72 + base[i] * 0.28);
        continue;
      }
      if (GLOWS[bl]) { col[k] = base; lit[k] = 1; continue; }
      const above = k + 1 < ROWS ? c[0][c[1] + YLOW - Y0 + k + 1] : 0;
      const f = (above ? 0.50 : 0.66) + 0.04 * ((bx + k) & 1); // dusk: sides darker than what the sky still lights
      col[k] = base.map((v, i) => v * f * [0.80, 0.88, 1.08][i] * (1 - haze) + HAZE[i] * haze);
      lit[k] = 0;
    }
  }
  for (let k = 0; k < ROWS; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const px = bx * S + i, py = (ROWS - 1 - k) * S + j;
    img.set(col[k] ?? sky(px, py), (py * W + px) * 3);
    glow[py * W + px] = col[k] && lit[k] ? 1 : 0;
  }
}

// the lights shine: a warm halo around every lit pixel
const halo = new Float32Array(W * H), R = 6;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!glow[y * W + x]) continue;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const xx = x + dx, yy = y + dy, dist = Math.hypot(dx, dy);
    if (xx < 0 || xx >= W || yy < 0 || yy >= H || dist > R) continue;
    halo[yy * W + xx] += 0.045 * (1 - dist / R);
  }
}
// snow is falling: soft flakes, the same ones at every run
let seed = 20261206;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const flakes = new Float32Array(W * H);
for (let n = 0; n < 230; n++) {
  const fx = rnd() * W, fy = rnd() * H, r = 0.6 + rnd() * 1.3, a = 0.35 + rnd() * 0.5;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const xx = Math.round(fx) + dx, yy = Math.round(fy) + dy, d = Math.hypot(dx, dy);
    if (xx < 0 || xx >= W || yy < 0 || yy >= H || d > r) continue;
    flakes[yy * W + xx] = Math.max(flakes[yy * W + xx], a * (1 - d / (r + 0.5)));
  }
}

const rgb = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  const a = Math.min(0.6, halo[i]), f = flakes[i];
  const r = img[i * 3] + (255 - img[i * 3]) * a, g = img[i * 3 + 1] + (206 - img[i * 3 + 1]) * a, b = img[i * 3 + 2] + (130 - img[i * 3 + 2]) * a * 0.8;
  rgb[i * 3] = clamp(r + (250 - r) * f); rgb[i * 3 + 1] = clamp(g + (252 - g) * f); rgb[i * 3 + 2] = clamp(b + (255 - b) * f);
}

const crc = (() => { const t = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  return (buf) => { let c = 0xffffffff; for (const b of buf) c = t[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) rgb.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr.set([8, 2, 0, 0, 0], 8);
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
console.log(JSON.stringify({ picture: `${W}x${H}`, dome: state.dome, noColour: [...missing] }));
