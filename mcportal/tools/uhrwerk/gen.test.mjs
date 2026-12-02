// node --test mcportal/tools/uhrwerk/gen.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { BLOCKS, KIND, REGION, WORLD_RADIUS, Y0, H, QUARTERS, makeCity, regions, genRegion, regionBuf } from "./gen.js";
import { chain, railShape } from "./core.js";
import { survey, walk, railFaults } from "./survey.js";

const sv = survey(1), { city } = sv;

test("the same seed gives the same city, another seed other houses", () => {
  const again = makeCity(1), other = makeCity(2);
  assert.equal(again.meta.houses, city.meta.houses);
  for (const [rx, rz] of [[0, 0], [1, -2], [4, -7], [-8, 0]]) assert.deepEqual(genRegion(again, rx, rz), genRegion(city, rx, rz));
  assert.notDeepEqual(genRegion(other, 1, -2), genRegion(city, 1, -2));
});

test("the list of blocks fits into a byte and every block says how a walker takes it", () => {
  assert.ok(BLOCKS.length < 256);
  assert.equal(new Set(BLOCKS).size, BLOCKS.length);
  assert.equal(KIND.length, BLOCKS.length);
  for (const entry of BLOCKS) { const [id, states] = entry.split("|"); assert.match(id, /^(minecraft|mcfs):[a-z_]+$/); if (states) JSON.parse(states); }
});

test("the boxes of a region are exactly its buffer, stay inside it and inside the world", () => {
  for (const [rx, rz] of [[0, 0], [-1, -1], [4, -6], [6, 0], [-9, 1], [4, 7]]) {
    const b = regionBuf(city, rx, rz), boxes = b.boxes(), back = new Uint8Array(b.d.length);
    for (const [x0, y0, z0, x1, y1, z1, bl] of boxes) {
      assert.ok(x0 >= rx * REGION && x1 < (rx + 1) * REGION && z0 >= rz * REGION && z1 < (rz + 1) * REGION && y0 >= Y0 && y1 < Y0 + H && bl > 0 && bl < BLOCKS.length);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) {
        const i = ((x - rx * REGION) * REGION + (z - rz * REGION)) * H + (y - Y0);
        assert.equal(back[i], 0, "no two boxes share a block"); back[i] = bl;
      }
    }
    assert.deepEqual(back, b.d);
  }
  for (const [rx, rz] of regions(city)) assert.ok(Math.hypot(rx * REGION + 32, rz * REGION + 32) <= WORLD_RADIUS + REGION);
});

test("six quarters, each with a station, a tube, a socket in the tower and the place of its clock part", () => {
  assert.equal(QUARTERS.length, 6);
  for (const key of ["stations", "tubes", "sockets", "sources"]) assert.deepEqual(city.meta[key].map((e) => e.quarter), [0, 1, 2, 3, 4, 5], key);
  assert.equal(city.meta.landmarks.length, 7);
  assert.ok(city.meta.houses > 1000);
});

test("ON FOOT: everything is reached from the spawn without an elytra - also without using the railway's decks", () => {
  for (const opts of [{}, { avoidViaducts: true }]) {
    const w = walk(sv, opts), missed = city.meta.checks.filter((c) => !w.near(c.x, c.y, c.z, c.near));
    assert.deepEqual(missed.map((c) => `${c.what} ${c.x},${c.y},${c.z}`), []);
  }
  const kinds = new Set(city.meta.checks.map((c) => c.what.split(" ")[0]));
  for (const k of ["spawn", "gallery", "clock", "socket", "station", "tube", "part", "rest", "pier", "street", "door"]) assert.ok(kinds.has(k), k);
  assert.ok(city.meta.checks.filter((c) => c.what === "door").length === city.meta.houses);
});

test("RAILWAY: every rail lies on something solid with room above; the ring is closed; lines only run straight or zigzag", () => {
  assert.deepEqual(railFaults(sv), []);
  assert.equal(city.meta.rails.length, 7);
  for (const line of city.meta.rails) {
    const n = line.cells.length, seen = new Set(line.cells.map(([x, z]) => `${x},${z}`));
    assert.equal(seen.size, n, `${line.id} never crosses itself`);
    for (let i = 0; i < n; i++) {
      const next = line.cells[i + 1] ?? (line.closed ? line.cells[0] : null);
      if (next) assert.equal(Math.abs(next[0] - line.cells[i][0]) + Math.abs(next[1] - line.cells[i][1]), 1, `${line.id}[${i}] joins the next cell`);
    }
  }
  const all = new Map();
  for (const line of city.meta.rails) for (const [x, z] of line.cells) { assert.ok(!all.has(`${x},${z}`), "no two lines share a rail"); all.set(`${x},${z}`, line.id); }
  for (const line of city.meta.rails) for (const [x, z] of line.cells) for (const [dx, dz] of [[1, 0], [0, 1]]) { // no rail of another line next to it: rails would join
    const o = all.get(`${x + dx},${z + dz}`); assert.ok(!o || o === line.id, `${line.id} touches ${o} at ${x},${z}`);
  }
});

test("rail shapes: straight, and the four curves of a zigzag", () => {
  const cells = chain([{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 4, z: 2 }, { x: 4, z: 4 }]);
  assert.deepEqual(cells, [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [4, 1], [4, 2], [4, 3], [4, 4]]);
  assert.deepEqual(cells.map((c, i) => railShape(cells[i - 1], c, cells[i + 1])), [1, 1, 1, 7, 9, 7, 0, 0, 0]);
  assert.throws(() => chain([{ x: 0, z: 0 }, { x: 3, z: 1 }]));
});
