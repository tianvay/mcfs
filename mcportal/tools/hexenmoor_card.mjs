// Draws the picture of the portal's card "Neu: das Hexenmoor" (mcportal/app/web/hexenmoor-huette.png): the real hut as
// the plan builds it, seen straight from the south across the Black Lake in the dusk - the hat, the eye, the glowing
// windows and the great cauldron under the deck, the trees of the moor left and right.
//   node mcportal/tools/hexenmoor_card.mjs [out.png]
// The colours are rough block colours (tools/hexenmoor_colors.mjs); lit blocks shine, the lake mirrors.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { BLOCKS, REGION, Y0, H as BUF_H, G, makeWorld, regions, regionBuf } from "../minecraft-pack/mcportal_hexenmoor/scripts/plan.js";
import { colourOf, GLOW } from "./hexenmoor_colors.mjs";

const out = process.argv[2] ?? new URL("../app/web/hexenmoor-huette.png", import.meta.url);
const W = 900, H = 300, S = 3;
const ids = BLOCKS.map((entry) => entry.split("|")[0].split(";")[0].replace("minecraft:", ""));
const PALETTE = ids.map((id) => colourOf(id));
const GLOWS = ids.map((id) => GLOW.test(id) && id !== "crying_obsidian");
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));

const world = makeWorld(), bufs = new Map();
for (const [rx, rz] of regions(world)) bufs.set(`${rx},${rz}`, regionBuf(world, rx, rz));
const column = (x, z) => { const b = bufs.get(`${Math.floor(x / REGION)},${Math.floor(z / REGION)}`); return b ? [b.d, ((x - b.x0) * REGION + (z - b.z0)) * BUF_H] : null; };

// the frame: 300 blocks wide around the hut, 92 high above 8 rows of mirror; everything north of z1 lies behind
const X0 = -150, ROWS = H / S, WATER_ROWS = 5, YLOW = G + 4, Z0 = -200, Z1 = 75;
const HAZE = [46, 36, 74];

function sky(px, py) { // violet above, a pale greenish band at the horizon, a few stars, a moon
  const t = py / (H - WATER_ROWS * S), k = t * t;
  const c = [20 + 70 * k, 14 + 62 * k, 44 + 70 * k];
  const m = Math.hypot(px - 700, py - 62);
  if (m < 20) return [226, 222, 190];
  if (m < 46) { const f = (46 - m) / 26 * 0.35; return [c[0] + 200 * f, c[1] + 196 * f, c[2] + 150 * f]; }
  const star = ((px * 73856093) ^ (py * 19349663)) >>> 0;
  if (py < H * 0.6 && star % 431 === 0) { const s = 80 + (star % 120); return [c[0] + s, c[1] + s, c[2] + s]; }
  return c;
}

const img = new Float32Array(W * H * 3), glow = new Float32Array(W * H * 3);
const rowsUp = ROWS - WATER_ROWS;
for (let bx = 0; bx < W / S; bx++) {
  const col = new Array(rowsUp).fill(null), lit = new Array(rowsUp).fill(null);
  for (let z = Z0; z <= Z1; z++) { // far to near
    const c = column(X0 + bx, z);
    if (!c) continue;
    const far = (Z1 - z) / (Z1 - Z0), haze = Math.min(0.86, 0.12 + far * 1.25);
    for (let k = 0; k < rowsUp; k++) {
      const bl = c[0][c[1] + YLOW - Y0 + k];
      if (!bl) continue;
      const p = PALETTE[bl];
      if (GLOWS[bl]) { col[k] = p.map((v) => v * 1.05); lit[k] = p; continue; }
      const shade = 0.5 + 0.035 * ((X0 + bx + k) & 1) + k / rowsUp * 0.18;
      col[k] = p.map((v, i) => v * shade * (1 - haze) + HAZE[i] * haze);
      lit[k] = null;
    }
  }
  for (let k = 0; k < rowsUp; k++) for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
    const px = bx * S + i, py = (rowsUp - 1 - k) * S + j, o = (py * W + px) * 3, c = col[k] ?? sky(px, py);
    img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2];
    if (lit[k]) { glow[o] = lit[k][0]; glow[o + 1] = lit[k][1]; glow[o + 2] = lit[k][2]; }
  }
}
// what is lit shines into its surroundings: two passes of a box blur over the lights
function blur(src, r) {
  const tmp = new Float32Array(src.length), dst = new Float32Array(src.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let ch = 0; ch < 3; ch++) {
    let s = 0; for (let d = -r; d <= r; d++) { const xx = Math.max(0, Math.min(W - 1, x + d)); s += src[(y * W + xx) * 3 + ch]; }
    tmp[(y * W + x) * 3 + ch] = s / (2 * r + 1);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let ch = 0; ch < 3; ch++) {
    let s = 0; for (let d = -r; d <= r; d++) { const yy = Math.max(0, Math.min(H - 1, y + d)); s += tmp[(yy * W + x) * 3 + ch]; }
    dst[(y * W + x) * 3 + ch] = s / (2 * r + 1);
  }
  return dst;
}
const halo = blur(blur(glow, 6), 6);
const top = (H / S - WATER_ROWS) * S;
for (let i = 0; i < top * W * 3; i++) img[i] += halo[i] * 2.2;
// the lake: a dark mirror of what stands above it, rippled
for (let py = top; py < H; py++) for (let px = 0; px < W; px++) {
  const d = py - top, sx = Math.max(0, Math.min(W - 1, px + Math.round(Math.sin(py * 1.7 + px * 0.05) * 2))), sy = Math.max(0, top - 1 - d * 3);
  const o = (py * W + px) * 3, m = (sy * W + sx) * 3;
  for (let ch = 0; ch < 3; ch++) img[o + ch] = [8, 16, 18][ch] + img[m + ch] * 0.42;
}

const rgb = Buffer.alloc(W * H * 3);
for (let i = 0; i < rgb.length; i++) rgb[i] = clamp(img[i]);
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) rgb.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
const crc = (buf) => { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
console.log(`${W} x ${H} -> ${out}`);
