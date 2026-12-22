// Draws the Hexenmoor of minecraft-pack/mcportal_hexenmoor/ as PNGs, to look at it before anything is built:
// a map of the whole land, views at an angle from the south, and the hut from the front and cut open.
//   node mcportal/tools/hexenmoor_preview.mjs <out-dir>
// The colours are rough block colours, not textures - shapes and sizes are what these pictures are for.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { BLOCKS, REGION, WORLD_RADIUS, Y0, H, G, makeWorld, regions, regionBuf } from "../minecraft-pack/mcportal_hexenmoor/scripts/plan.js";
import { colourOf, GLOW } from "./hexenmoor_colors.mjs";

const out = process.argv[2] ?? ".";
const missing = new Set();
const ids = BLOCKS.map((entry) => entry.split("|")[0].split(";")[0].replace("minecraft:", ""));
const PALETTE = ids.map((id) => colourOf(id, missing));
const LIT = ids.map((id) => GLOW.test(id));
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
for (const [rx, rz] of regions(world)) { const b = regionBuf(world, rx, rz); bufs.set(`${rx},${rz}`, b); const n = b.boxes().length; boxes += n; most = Math.max(most, n); }
const column = (x, z) => { const b = bufs.get(`${Math.floor(x / REGION)},${Math.floor(z / REGION)}`); return b ? [b, ((x - b.x0) * REGION + (z - b.z0)) * H] : null; };
const blockAt = (x, y, z) => { const c = column(x, z); return c && y >= Y0 && y < Y0 + H ? c[0].d[c[1] + y - Y0] : 0; };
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
    const n = top(x, z - 1), c = shade(PALETTE[t[1]], LIT[t[1]] ? 1 : 0.72 + (t[0] - 60) / 320 + (n ? Math.sign(t[0] - n[0]) * 0.08 : 0));
    for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) { const o = (((z - z0) * s + j) * w + (x - x0) * s + i) * 3; rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2]; }
  }
  png(`${out}/${name}.png`, w, h, rgb);
}

/** At an angle from the south: every block column is drawn as a strip, the far ones first. s pixels per block. */
function view(name, x0, z0, x1, z1, s, yMax) {
  const w = (x1 - x0 + 1) * s, depth = z1 - z0 + 1, h = Math.round((depth * 0.5 + (yMax - 60)) * s) + 8, rgb = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) { rgb[i * 3] = 20; rgb[i * 3 + 1] = 16; rgb[i * 3 + 2] = 34; }
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const c = column(x, z); if (!c) continue;
    for (let y = 0; y < H; y++) {
      const bl = c[0].d[c[1] + y]; if (!bl) continue;
      const above = y + 1 < H ? c[0].d[c[1] + y + 1] : 0;
      const sy = h - 4 - Math.round(((z1 - z) * 0.5 + (y + Y0 - 60)) * s);
      const front = shade(PALETTE[bl], LIT[bl] ? 1 : 0.78), roof = shade(PALETTE[bl], 1.0);
      for (let i = 0; i < s; i++) for (let j = 0; j < s + (above ? 0 : Math.ceil(s / 2)); j++) {
        const py = sy - j, px = (x - x0) * s + i; if (py < 0 || py >= h) continue;
        const col = j >= s ? roof : front, o = (py * w + px) * 3; rgb[o] = col[0]; rgb[o + 1] = col[1]; rgb[o + 2] = col[2];
      }
    }
  }
  png(`${out}/${name}.png`, w, h, rgb);
}

/** Straight from the south (or, with `from`, cut open at that z): the first block met in every row. s pixels per block. */
function front(name, x0, x1, y0, y1, zNear, zFar, s) {
  const w = (x1 - x0 + 1) * s, h = (y1 - y0 + 1) * s, rgb = Buffer.alloc(w * h * 3);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    let c = [22 + (y - y0) / 4, 18 + (y - y0) / 6, 40 + (y - y0) / 3];
    for (let z = zNear; z >= zFar; z--) {
      const bl = blockAt(x, y, z);
      if (bl) { c = shade(PALETTE[bl], LIT[bl] ? 1.05 : Math.max(0.35, 0.95 - (zNear - z) * 0.012) + 0.04 * ((x + y) & 1)); break; }
    }
    for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) { const o = (((y1 - y) * s + j) * w + (x - x0) * s + i) * 3; rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2]; }
  }
  png(`${out}/${name}.png`, w, h, rgb);
}
/** The hut from one side (S, N, W, E), as someone sees it who stands there: left and right as in the game. */
function elev(name, side, a0, a1, y0, y1, s) {
  const w = (a1 - a0 + 1) * s, h = (y1 - y0 + 1) * s, rgb = Buffer.alloc(w * h * 3);
  for (let a = a0; a <= a1; a++) for (let y = y0; y <= y1; y++) {
    let c = [22 + (y - y0) / 4, 18 + (y - y0) / 6, 40 + (y - y0) / 3];
    for (let d = 0; d <= 80; d++) {
      const [x, z] = side === "S" ? [a, 30 - d] : side === "N" ? [-a, -50 + d] : side === "W" ? [-40 + d, a - 10] : [40 - d, -a - 10];
      const bl = blockAt(x, y, z);
      if (bl) { c = shade(PALETTE[bl], LIT[bl] ? 1.05 : Math.max(0.35, 0.95 - d * 0.012) + 0.04 * ((a + y) & 1)); break; }
    }
    for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) { const o = (((y1 - y) * s + j) * w + (a - a0) * s + i) * 3; rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2]; }
  }
  png(`${out}/${name}.png`, w, h, rgb);
}
/** A floor seen from above: everything between two heights, the highest first. */
function floor(name, x0, z0, x1, z1, yTop, yBottom, s) {
  const w = (x1 - x0 + 1) * s, h = (z1 - z0 + 1) * s, rgb = Buffer.alloc(w * h * 3, 14);
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    for (let y = yTop; y >= yBottom; y--) {
      const bl = blockAt(x, y, z); if (!bl) continue;
      const c = shade(PALETTE[bl], LIT[bl] ? 1.05 : 0.6 + (y - yBottom) / (yTop - yBottom + 1) * 0.4);
      for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) { const o = (((z - z0) * s + j) * w + (x - x0) * s + i) * 3; rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2]; }
      break;
    }
  }
  png(`${out}/${name}.png`, w, h, rgb);
}

mkdirSync(out, { recursive: true });
const R = WORLD_RADIUS, P = G + 22;
map("karte", -R, -R, R, R, 2);
view("land", -R, -R, R, R, 2, 180);
view("huette_schraeg", -34, -44, 34, 30, 8, 172);
front("huette_vorn", -32, 32, G - 4, G + 100, 30, -44, 8);
front("musterwand", -17, 17, P - 2, P + 13, 4, -2, 24);       // the south wall of the brew room, close up
for (const side of ["S", "N", "W", "E"]) elev(`seite_${side}`, side, -30, 30, G + 18, G + 62, 14);
front("huette_schnitt", -32, 32, G - 4, G + 100, -10, -44, 8);
floor("stock1_braustube", -20, -30, 24, 12, P + 9, P, 12);
floor("stock2_bibliothek", -20, -30, 24, 12, P + 16, P + 11, 12);
floor("stock2_galerie", -20, -30, 24, 12, P + 22, P + 17, 12);
floor("stock3_sternwarte", -20, -30, 26, 12, P + 33, P + 24, 12);
floor("hut_kammer", -26, -38, 30, 18, P + 44, P + 33, 10);
view("hexenring", -24, 120, 24, 170, 8, 90);
view("baeume", 16, 84, 86, 140, 10, 96);
view("besenschuppen", -24, -168, 2, -146, 20, 90);
front("fernrohr", -24, 30, G + 50, G + 104, 30, -44, 10);
view("pilzhain", 60, -140, 140, -60, 6, 110);
view("kuerbisacker", 90, 0, 160, 70, 6, 90);
console.log(`regions ${bufs.size}, boxes ${boxes} (most in one region: ${most}), ${Date.now() - t0} ms, blocks ${BLOCKS.length}`);
if (missing.size) console.log("no colour for:", [...missing].join(", "));
