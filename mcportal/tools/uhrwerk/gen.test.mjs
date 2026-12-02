// node --test mcportal/tools/uhrwerk/gen.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { BLOCKS, REGION, WORLD_RADIUS, QUARTERS, makeCity, regions, genRegion, railPath, stationOf } from "./gen.js";

const city = makeCity(1);
const volume = (ops) => ops.reduce((n, [x0, y0, z0, x1, y1, z1]) => n + (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1), 0);

test("the same seed gives the same city, another seed another one", () => {
  assert.deepEqual(makeCity(1).ops, city.ops);
  assert.notDeepEqual(makeCity(2).ops, city.ops);
});

test("every box lies inside the world and the build height and names a block", () => {
  for (const [x0, y0, z0, x1, y1, z1, bl] of city.ops) {
    assert.ok(x0 <= x1 && y0 <= y1 && z0 <= z1, "box is the right way round");
    assert.ok(x0 >= -WORLD_RADIUS && x1 < WORLD_RADIUS && z0 >= -WORLD_RADIUS && z1 < WORLD_RADIUS, `inside the world: ${x0},${z0}..${x1},${z1}`);
    assert.ok(y0 >= 0 && y1 <= 255, `inside the height: ${y0}..${y1}`);
    assert.ok(Number.isInteger(bl) && bl >= 0 && bl < BLOCKS.length);
  }
});

test("six quarters, each with station, tube, socket and the place of its clock part", () => {
  assert.equal(QUARTERS.length, 6);
  for (const key of ["stations", "tubes", "sockets", "sources"]) {
    assert.deepEqual(city.meta[key].map((e) => e.quarter).sort(), [0, 1, 2, 3, 4, 5], key);
  }
  assert.equal(city.meta.landmarks.length, 7);
  assert.ok(city.meta.houses > 100);
});

test("the regions together hold exactly the boxes of the city, cut at their edges", () => {
  let sum = 0;
  for (const [rx, rz] of regions()) {
    const ops = genRegion(city, rx, rz);
    for (const [x0, , z0, x1, , z1] of ops) {
      assert.ok(Math.floor(x0 / REGION) === rx && Math.floor(x1 / REGION) === rx && Math.floor(z0 / REGION) === rz && Math.floor(z1 / REGION) === rz);
    }
    sum += volume(ops);
  }
  assert.equal(sum, volume(city.ops));
});

test("a rail path only runs straight or diagonal and joins its ends", () => {
  for (let i = 0; i < 6; i++) {
    const a = stationOf(i), c = stationOf((i + 1) % 6), path = railPath(a, c);
    assert.deepEqual([path[0].x, path[0].z], [a.x, a.z]);
    assert.deepEqual([path.at(-1).x, path.at(-1).z], [c.x, c.z]);
    for (let k = 1; k < path.length; k++) {
      const dx = Math.abs(path[k].x - path[k - 1].x), dz = Math.abs(path[k].z - path[k - 1].z);
      assert.ok(dx === 0 || dz === 0 || dx === dz, `piece ${k}: ${dx},${dz}`);
    }
  }
});
