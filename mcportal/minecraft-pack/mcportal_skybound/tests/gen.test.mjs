// node --test mcportal/minecraft-pack/mcportal_skybound/tests/
import test from "node:test";
import assert from "node:assert/strict";
import { BLOCKS, CLOUD_Y, REGION, WORLD_RADIUS, genRegion, islandColumn, makeWorld, regions, spawnPoint } from "../scripts/gen.js";

test("same seed, same world - a restart continues the same islands", () => {
  const a = makeWorld(1), b = makeWorld(1);
  assert.deepEqual(a.islands, b.islands);
  assert.deepEqual(genRegion(a, 0, 0), genRegion(b, 0, 0));
  assert.notDeepEqual(makeWorld(2).islands, a.islands);
});

test("the start island stands in the middle and the arrival point is on its grass", () => {
  const w = makeWorld(1), s = spawnPoint(w);
  const col = islandColumn(w.islands[0], 0, 0);
  assert.equal(s.y, col.top + 1);
  const ops = genRegion(w, 0, 0);
  const ground = ops.filter((o) => o[0] === 0 && o[2] <= 0 && o[5] >= 0 && o[1] <= col.top && o[4] >= col.top).at(-1);
  assert.equal(BLOCKS[ground[6]], "minecraft:grass_block");
  // nothing stands where the player arrives
  assert.ok(!ops.some((o) => o[0] === 0 && o[2] <= 0 && o[5] >= 0 && o[1] <= s.y + 1 && o[4] >= s.y), "arrival point is free");
});

test("regions: start first, every box inside its region and inside the build height", () => {
  const w = makeWorld(1), list = regions();
  assert.ok(Math.abs(list[0][0] + 0.5) <= 0.5 && Math.abs(list[0][1] + 0.5) <= 0.5, "first region touches the origin");
  let boxes = 0;
  for (const [rx, rz] of list) {
    for (const [x0, y0, z0, x1, y1, z1, b] of genRegion(w, rx, rz)) {
      boxes++;
      assert.ok(x0 === x1 && x0 >= rx * REGION && x0 < (rx + 1) * REGION, "x inside region");
      assert.ok(z0 <= z1 && z0 >= rz * REGION && z1 < (rz + 1) * REGION, "z inside region");
      assert.ok(y0 <= y1 && y0 > -64 && y1 < 320, `y ${y0}..${y1}`);
      assert.ok(BLOCKS[b], "known block");
    }
  }
  assert.ok(boxes > 100000 && boxes < 600000, `${boxes} boxes - the build stays a matter of minutes`);
});

test("islands keep clear of each other and of the edge, clouds lie below them", () => {
  const w = makeWorld(1);
  const big = w.islands.filter((i) => i.r >= 6);
  assert.ok(big.length >= 30, `${big.length} islands to walk on`);
  for (const a of big) {
    assert.ok(Math.hypot(a.x, a.z) + a.r < WORLD_RADIUS, "inside the world");
    assert.ok(a.y > CLOUD_Y + 15, "above the clouds");
    for (const b of big) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= a.r + b.r, "no overlap");
  }
});
