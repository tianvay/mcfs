// The plan of the north pole, checked without the game:  node --test mcportal/minecraft-pack/mcportal_nordpol/tests/
import test from "node:test";
import assert from "node:assert/strict";
import { BLOCKS, DOME_R, G, PLACES, REGION, WORLD_RADIUS, heightAt, makeWorld, regionBuf, regions, zoneAt } from "../scripts/plan.js";

const world = makeWorld(), all = regions(world);
const block = (x, y, z, state) => BLOCKS[regionBuf(world, Math.floor(x / REGION), Math.floor(z / REGION), state).get(x, y, z)].split("|")[0];

test("every region paints, and none needs more boxes than the game places in a few ticks", () => {
  let most = 0;
  for (const [rx, rz] of all) most = Math.max(most, regionBuf(world, rx, rz).boxes().length);
  assert.ok(all.length >= 50 && all.length <= 64, `regions: ${all.length}`);
  assert.ok(most < 8000, `most boxes in one region: ${most}`);
  assert.ok(BLOCKS.length < 256, "a buffer holds one byte per block");
});

test("the nearest regions come first, so the village stands before anyone arrives", () => {
  const first = all.slice(0, 12).map((r) => r.join());
  for (const need of ["0,0", "-1,-1", "0,1", "-1,1"]) assert.ok(first.includes(need), need);
});

test("where a player arrives there is ground under the feet and air to stand in", () => {
  const s = world.meta.spawn;
  assert.notEqual(block(s.x, s.y - 1, s.z), "minecraft:air");
  assert.equal(block(s.x, s.y, s.z), "minecraft:air");
  assert.equal(block(s.x, s.y + 1, s.z), "minecraft:air");
  assert.equal(block(PLACES.pole.x, G + 1, PLACES.pole.z), "minecraft:red_concrete", "the striped post");
});

test("every elf has a floor to stand on and room above it", () => {
  for (const e of world.meta.elves) {
    assert.notEqual(block(e.x, e.y - 1, e.z), "minecraft:air", e.id);
    assert.equal(block(e.x, e.y, e.z), "minecraft:air", e.id);
    assert.equal(block(e.x, e.y + 1, e.z), "minecraft:air", e.id);
  }
});

test("the land ends at the wall of mountains, and the peak cannot be walked up", () => {
  assert.equal(heightAt(WORLD_RADIUS + 1, 0), null);
  assert.ok(heightAt(WORLD_RADIUS - 2, 0) > G + 30, "the wall");
  const p = PLACES.peak;
  for (let d = p.r - 1; d > p.r - 12; d--) assert.ok(heightAt(p.x, p.z + d - 1) - heightAt(p.x, p.z + d) >= 2, `step at ${d}`);
  assert.equal(heightAt(p.x, p.z), p.top);
});

test("the dome: broken at the start, whole and closed over the tree at the end, a gate towards the Pole in both", () => {
  const whole = { lit: 5, dome: true };
  assert.equal(block(0, G + DOME_R, 0, whole), "minecraft:quartz_block", "the crown: the ribs meet");
  assert.equal(block(6, G + DOME_R - 1, 5, whole), "minecraft:purple_stained_glass", "violet at the top");
  assert.equal(block(0, G + DOME_R, 0), "minecraft:air", "open sky while it is broken");
  assert.equal(block(0, G + 2, DOME_R, whole), "minecraft:air", "the gate");
  assert.equal(block(0, G + 23, 0, whole), "minecraft:spruce_log", "the tree stands under it");
});

test("animals: none in the village or on the peak, bears only at the lake", () => {
  assert.equal(zoneAt(0, 0), null);
  assert.equal(zoneAt(PLACES.peak.x, PLACES.peak.z), null);
  assert.equal(zoneAt(PLACES.lake.x, PLACES.lake.z), "lake");
  assert.ok(["forest", "open"].includes(zoneAt(150, -100)));
});
