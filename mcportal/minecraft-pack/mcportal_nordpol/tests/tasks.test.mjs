// The story's rules, checked without the game:  node --test mcportal/minecraft-pack/mcportal_nordpol/tests/tasks.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  ACHIEVEMENTS, ELVES, NEED, POCKET, TASKS, coldGround, deliver, due, fresh, look, mend, pocket, registration, says, settle, worth,
} from "../scripts/tasks.js";
import { BLOCKS, CLEAR, G, REGION, START, TREE_H, changeBoxes, makeWorld, regionBuf } from "../scripts/plan.js";

test("the workshop takes only what it still needs, the bakery counts pastries by their worth", () => {
  const s = fresh();
  const stacks = [{ slot: 0, typeId: "minecraft:spruce_log", amount: 20 }, { slot: 1, typeId: "minecraft:white_wool", amount: 5 },
    { slot: 2, typeId: "minecraft:charcoal", amount: 64 }, { slot: 3, typeId: "minecraft:cookie", amount: 9 }, { slot: 4, typeId: "minecraft:dirt", amount: 64 }];
  const { take, got } = deliver(s, "span", stacks);
  assert.deepEqual(take, [{ slot: 0, amount: 16 }, { slot: 1, amount: 5 }, { slot: 2, amount: 8 }]);
  assert.deepEqual(got, { log: 16, wool: 5, coal: 8 });
  assert.deepEqual(settle(s), [], "three wool are missing");
  deliver(s, "span", [{ slot: 0, typeId: "minecraft:red_wool", amount: 64 }]);
  assert.deepEqual(settle(s), ["werk"]);
  assert.deepEqual(deliver(s, "span", stacks).take, [], "nothing more is taken");
  assert.deepEqual(deliver(s, "zimt", [{ slot: 0, typeId: "minecraft:cake", amount: 1 }, { slot: 1, typeId: "minecraft:bread", amount: 10 }]).take, [{ slot: 0, amount: 1 }, { slot: 1, amount: 4 }]);
  assert.deepEqual(settle(s), ["back"]);
  assert.equal(s.lit, 2);
  assert.equal(worth("minecraft:stone"), null);
});

test("five tasks light five rings, then the star lies on the peak; the look follows", () => {
  const s = fresh();
  s.letters = [0, 1, 2, 3, 4, 5, 6, 7]; s.gifts = [...Array(NEED.gifts).keys()]; s.stall = NEED.stall; s.baked = NEED.baked;
  assert.deepEqual(settle(s), ["post", "back", "gesch", "stall"]);
  assert.equal(s.star, "none");
  assert.deepEqual(look(s), { lit: 4, dome: false, star: false });
  Object.assign(s, { log: NEED.log, wool: NEED.wool, coal: NEED.coal });
  assert.deepEqual(settle(s), ["werk"]);
  assert.equal(s.star, "peak");
  assert.deepEqual(settle(s), [], "nothing happens twice");
  s.star = "set"; s.dome = true;
  assert.deepEqual(look(s), { lit: TASKS.length, dome: true, star: true });
});

test("a save from the stage before, or a broken one, is mended", () => {
  assert.deepEqual(mend({ lit: 0, dome: false }), fresh());
  assert.deepEqual(mend(null), fresh());
  assert.equal(mend({ done: ["post", "nonsense"], lit: 9 }).lit, 1);
  assert.equal(mend({ star: "set" }).dome, true);
});

test("every elf has something to say in every state, and says how much is missing", () => {
  const states = [fresh(), { ...fresh(), star: "peak", done: [...TASKS], lit: 5 }, { ...fresh(), star: "held" }, { ...fresh(), star: "set", dome: true }];
  for (const s of states) for (const e of ELVES) assert.ok(says(e, s).length > 20, e);
  assert.match(says("span", { ...fresh(), log: 10 }), /6 Baumstämme, 8 Wolle, 8 Kohle/);
  assert.match(says("flocke", fresh()), /0\/5/);
  assert.match(says("huf", { ...fresh(), stall: 3 }), /3 von 8/);
});

test("the trousers: fast on snow and ice only, and the pockets always hold something", () => {
  for (const b of ["snow", "packed_ice", "blue_ice", "ice", "snow_layer", "powder_snow"]) assert.ok(coldGround(`minecraft:${b}`), b);
  for (const b of ["grass_block", "stone", "air", undefined]) assert.ok(!coldGround(b && `minecraft:${b}`), String(b));
  const seen = new Set();
  for (let r = 0; r < 1; r += 0.001) seen.add(pocket(r)[0]);
  assert.equal(seen.size, POCKET.length);
  assert.equal(pocket(0.999999)[0], "minecraft:diamond");
});

test("a gift comes once, a replacement a game day later at the earliest", () => {
  assert.equal(due(undefined, 0), "first");
  assert.equal(due(1, 0), null, "the mark of 0.3.1 was 1: that is day 0");
  assert.equal(due(1, 1), "again");
  assert.equal(due(8, 7), null);
  assert.equal(due(8, 8), "again");
});

test("achievements: named after this pack, titles short enough for the achievements pack", () => {
  assert.ok(ACHIEVEMENTS.length <= 40);
  for (const a of ACHIEVEMENTS) {
    assert.match(a.id, /^nordpol_[a-z]+$/);
    assert.equal(a.counter, a.id);
    assert.ok(a.tiers.length >= 1 && a.tiers.length <= 6);
    let last = 0;
    for (const t of a.tiers) { assert.ok(t.at > last); last = t.at; assert.ok(!t.title || t.title.length <= 24, t.title); }
  }
  const msgs = registration();
  assert.deepEqual(msgs[0], { v: 1, source: "nordpol", forget: true });
  for (const m of msgs) assert.ok(JSON.stringify(m).length < 900, "a script event carries little text");
});

test("a change of look places only what differs - and the way back takes it away again", () => {
  const world = makeWorld(), end = { lit: 5, dome: true, star: true };
  assert.ok(BLOCKS.length < CLEAR, "the marker for 'take away' must not be a block");
  let there = 0, back = 0, clears = 0, ring = 0;
  for (const [rx, rz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
    const a = changeBoxes(world, rx, rz, START, end), b = changeBoxes(world, rx, rz, end, START);
    there += a.length; back += b.length;
    clears += b.filter((box) => box[6] === CLEAR).length;
    ring += changeBoxes(world, rx, rz, START, { ...START, lit: 1 }).length;
    assert.equal(changeBoxes(world, rx, rz, end, end).length, 0);
  }
  assert.ok(there > 500 && there < 12000, `boxes to the end: ${there}`);
  assert.ok(clears > 100, "the dome is taken away again at a reset");
  assert.ok(ring > 10 && ring < 400, `one ring of lights: ${ring}`);
  const top = regionBuf(world, 0, 0, end).get(0, G + 1 + TREE_H + 3, 0);
  assert.equal(BLOCKS[top].split("|")[0], "minecraft:sea_lantern", "the star shines on the tip");
  assert.ok(REGION >= 55, "the four regions around the middle hold the whole dome");
});
