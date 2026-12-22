// The plan of the Hexenmoor, checked without the game:
//   node --test mcportal/minecraft-pack/mcportal_hexenmoor/tests/plan.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { BLOCKS, KIND, G, P, HAT, PLACES, REGION, WORLD_RADIUS, Y0, H, heightAt, isWet, makeWorld, regionBuf, regions, changeBoxes, START, placeAt } from "../scripts/plan.js";

const world = makeWorld(), all = regions(world), bufs = new Map();
const buf = (rx, rz, state) => {
  if (state) return regionBuf(world, rx, rz, state);
  const k = `${rx},${rz}`;
  if (!bufs.has(k)) bufs.set(k, regionBuf(world, rx, rz));
  return bufs.get(k);
};
const index = (x, y, z, state) => (y < Y0 || y >= Y0 + H ? 0 : Math.max(0, buf(Math.floor(x / REGION), Math.floor(z / REGION), state).get(x, y, z)));
const block = (x, y, z, state) => BLOCKS[index(x, y, z, state)].split("|")[0].split(";")[0].replace("minecraft:", "");

test("every region paints, none needs more boxes than the game places in a few seconds, one byte holds every block", () => {
  let most = 0, sum = 0;
  for (const [rx, rz] of all) { const n = buf(rx, rz).boxes().length; most = Math.max(most, n); sum += n; }
  assert.ok(all.length >= 36 && all.length <= 49, `regions: ${all.length}`);
  assert.ok(most < 30000, `most boxes in one region: ${most}`);
  assert.ok(sum < 400000, `boxes in all: ${sum}`);
  assert.ok(BLOCKS.length < 255, `blocks: ${BLOCKS.length}`);
});

test("the arrival and the way to the hut are built first", () => {
  const first = all.slice(0, 8).map((r) => r.join());
  for (const need of ["0,2", "-1,2", "0,1", "-1,1", "0,0", "-1,0", "0,-1", "-1,-1"]) assert.ok(first.includes(need), need);
});

test("where a player arrives there is ground under the feet, air to stand in, and the cauldron home in front", () => {
  const s = world.meta.spawn, c = world.meta.cauldron;
  assert.notEqual(block(s.x, s.y - 1, s.z), "air");
  assert.equal(block(s.x, s.y, s.z), "air");
  assert.equal(block(s.x, s.y + 1, s.z), "air");
  assert.equal(block(c.x, c.y, c.z), "cauldron");
  assert.ok(c.z < s.z, "the cauldron lies to the north, towards the hut");
});

test("the land ends at the hedge, and the hedge is too high to climb", () => {
  assert.equal(heightAt(WORLD_RADIUS + 1, 0), null);
  for (const [x, z] of [[WORLD_RADIUS - 3, 0], [0, WORLD_RADIUS - 3], [-140, -140]]) {
    let top = 0;
    for (let y = G + 30; y > G; y--) if (block(x, y, z) !== "air") { top = y; break; }
    assert.ok(top >= G + 6, `hedge at ${x}/${z}: ${top - G}`);
  }
});

test("water stays where it is put: next to every column of water the ground is at least as high", () => {
  for (const [x, z] of [[40, 60], [-60, 30], [130, -60], [-150, 60], [60, 150]]) {
    for (let dx = -20; dx <= 20; dx++) for (let dz = -20; dz <= 20; dz++) {
      const xx = x + dx, zz = z + dz;
      if (heightAt(xx, zz) === null) continue;
      for (let y = G - 3; y <= G; y++) {
        if (block(xx, y, zz) !== "water") continue;
        for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.notEqual(block(xx + ax, y, zz + az), "air", `water would run out at ${xx}/${y}/${zz}`);
      }
    }
  }
});

// ---- on foot: from the arrival into every storey of the hut ---------------------------------------------------------------
// A walker stands on the top of a block. Steps up to half a block are walked (slabs), stairs carry a whole block up,
// down it may go three blocks. Two blocks of air (or something one walks through) are needed to stand.
const id = (x, y, z) => block(x, y, z);
const THROUGH = /^(air|.*carpet|red_mushroom|brown_mushroom|hanging_roots|spore_blossom|.*door|waterlily)$/;
const NO_FLOOR = /^(air|water|web|.*fence|.*lantern|.*candle|iron_chain|.*carpet|red_mushroom|brown_mushroom|hanging_roots|spore_blossom|.*door|waterlily|brewing_stand|amethyst_cluster|campfire|soul_campfire)$/;
function surfaces(x, z, lo, hi) { // heights (in half blocks) a walker can stand at in this column
  const found = [];
  for (let y = lo; y <= hi; y++) {
    const here = id(x, y, z);
    if (NO_FLOOR.test(here)) continue;
    const half = /_slab$/.test(here) && BLOCKS[index(x, y, z)].includes('"bottom"');
    const s = y * 2 + (half ? 1 : 2), feet = Math.floor(s / 2);
    const free = (yy) => THROUGH.test(id(x, yy, z));
    if ((half ? free(y + 1) && free(y + 2) : free(y + 1) && free(y + 2)) && feet >= y) found.push({ s, stair: /_stairs$/.test(here) });
  }
  return found;
}
function reachable(from, targets) {
  const key = (x, z, s) => `${x},${z},${s}`, seen = new Set(), queue = [];
  const start = surfaces(from.x, from.z, from.y - 2, from.y).pop();
  queue.push([from.x, from.z, start.s, start.stair]); seen.add(key(from.x, from.z, start.s));
  const got = new Set();
  while (queue.length) {
    const [x, z, s, stair] = queue.shift();
    for (const t of targets) if (t.x === x && t.z === z && Math.abs(s - t.y * 2) <= 1) got.add(t.name);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (Math.hypot(nx, nz) > WORLD_RADIUS - 12) continue;
      for (const n of surfaces(nx, nz, Math.floor(s / 2) - 4, Math.floor(s / 2) + 1)) {
        const up = n.s - s;
        if (up > (n.stair || stair ? 2 : 1) || up < -6) continue;
        const k = key(nx, nz, n.s);
        if (!seen.has(k)) { seen.add(k); queue.push([nx, nz, n.s, n.stair]); }
      }
    }
  }
  return got;
}

test("ON FOOT: from the witches' ring over boardwalk, pier and spiral stair into every storey of the hut, and out onto the brim", () => {
  const h = world.meta.hut;
  const targets = ["pierEnd", "deck", "brewRoom", "library", "gallery", "observatory", "balcony", "chamber", "brim"].map((name) => ({ name, ...h[name] }));
  for (const t of targets) { // each target is a place to stand
    assert.notEqual(id(t.x, t.y - 1, t.z), "air", `${t.name}: nothing under the feet`);
    assert.ok(THROUGH.test(id(t.x, t.y, t.z)) && THROUGH.test(id(t.x, t.y + 1, t.z)), `${t.name}: no room to stand (${id(t.x, t.y, t.z)}, ${id(t.x, t.y + 1, t.z)})`);
  }
  const got = reachable(world.meta.spawn, targets);
  for (const t of targets) assert.ok(got.has(t.name), `cannot walk to: ${t.name}`);
});

test("the hut: a hat above three storeys, the eye in the library wall, the great cauldron glowing under the deck", () => {
  const z0 = PLACES.hut.z;
  assert.equal(block(HAT.cx, HAT.y + 2, z0 - 15), "orange_concrete", "the hat band");
  let tip = 0;
  for (let y = HAT.y + HAT.kh + 4; y > HAT.y; y--) if (block(Math.round(HAT.cx + 14), y, z0) !== "air") { tip = y; break; }
  assert.ok(tip - G > 90, `the tip of the hat: ${tip - G} above the water`);
  assert.equal(block(-2, P + 18, z0 + 15), "black_concrete", "the pupil");
  assert.equal(block(-4, P + 18, z0 + 15), "purple_stained_glass", "the eye");
  assert.equal(block(0, G + 12, z0), "lime_stained_glass", "the brew");
  assert.equal(block(0, P, z0), "waxed_copper_grate", "the grate over the cauldron");
  assert.equal(block(0, P + 1, z0 + 11), "spruce_door");
  assert.equal(block(-10, P + 2, z0 - 10), "brewing_stand");
});

test("what hangs has something to hang on, what stands has something to stand on", () => {
  const hangs = /^(iron_chain|hanging_roots|spore_blossom)$/;
  const stands = /^(brewing_stand|.*candle|.*carpet|red_mushroom|brown_mushroom|amethyst_cluster|campfire|soul_campfire|spruce_fence|dark_oak_fence)$/;
  let bad = [];
  for (const [rx, rz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
    const b = buf(rx, rz);
    for (let lx = 0; lx < REGION; lx++) for (let lz = 0; lz < REGION; lz++) for (let y = Y0 + 1; y < Y0 + H - 1; y++) {
      const x = b.x0 + lx, z = b.z0 + lz, i = b.get(x, y, z);
      if (!i || KIND[i] === "s") continue;
      const name = block(x, y, z);
      const lamp = /lantern$/.test(name) ? (BLOCKS[i].includes('"hanging":true') ? "hang" : "stand") : null;
      if ((hangs.test(name) || lamp === "hang") && block(x, y + 1, z) === "air") bad.push(`${name} hangs on nothing at ${x}/${y}/${z}`);
      if ((stands.test(name) || lamp === "stand") && /^(air|water)$/.test(block(x, y - 1, z)) && !/fence$/.test(name)) bad.push(`${name} stands on nothing at ${x}/${y}/${z}`);
    }
  }
  assert.deepEqual(bad.slice(0, 12), []);
});

test("the circle of stones: five dark runes at the start, each trial lights one, and only those blocks change", () => {
  const p = PLACES.stones, rx = Math.floor(p.x / REGION), rz = Math.floor(p.z / REGION);
  let dark = 0;
  const b = buf(rx, rz);
  for (let lx = 0; lx < REGION; lx++) for (let lz = 0; lz < REGION; lz++) if (block(b.x0 + lx, G + 5, b.z0 + lz) === "crying_obsidian") dark++;
  assert.equal(dark, 5);
  let changed = 0;
  for (const [ax, az] of all) changed += changeBoxes(world, ax, az, START, { runes: 2 }).length;
  assert.equal(changed, 2);
});

test("places have names, the open moor has none; the lake is wet", () => {
  assert.equal(placeAt(0, 150), "Hexenring");
  assert.equal(placeAt(0, -10), "Die Hütte der Oberhexe");
  assert.equal(placeAt(60, 130), null);
  assert.ok(isWet(30, -10));
  assert.ok(!isWet(0, 150));
});
