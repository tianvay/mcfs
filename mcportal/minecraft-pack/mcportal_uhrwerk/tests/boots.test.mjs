// node --test mcportal/minecraft-pack/mcportal_uhrwerk/tests/boots.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { existsSync, readdirSync } from "node:fs";
import { BOOTS, FALL_KEPT, JUMP_FORWARD, JUMP_UP, RISING, WORK, isWork, landed, press, push, softened } from "../scripts/boots.js";
import { BLOCKS, GEAR } from "../scripts/core.js";
import { TOWER_STAGE, tower } from "../scripts/landmarks.js";

const air = { wearing: true, onGround: false, vy: -0.4, used: false, gliding: false, inWater: false, flying: false, riding: false, climbing: false, sleeping: false };

test("the jump key: one more jump in the air, once, and only in the boots", () => {
  assert.equal(press(air), "air");
  assert.equal(press({ ...air, wearing: false }), null);
  assert.equal(press({ ...air, used: true }), null, "only one per flight");
  assert.equal(press({ ...air, onGround: true }), "ground");
  assert.equal(press({ ...air, onGround: true, used: true }), "ground", "on the ground the jump is free again");
  assert.equal(press({ ...air, climbing: true }), "ground");
  for (const no of ["inWater", "flying", "riding", "sleeping"]) assert.equal(press({ ...air, [no]: true }), null, no);
});

test("the key press that starts a jump from the ground is not the second jump", () => {
  assert.equal(press({ ...air, vy: 0.42 }), null);
  assert.equal(press({ ...air, vy: RISING + 0.01 }), null);
  assert.equal(press({ ...air, vy: RISING }), "air");
  assert.equal(press({ ...air, vy: 0 }), "air", "at the top of a jump");
  assert.equal(press({ ...air, vy: -3 }), "air", "in a long fall");
});

test("with an elytra the push comes on top of the opening wings, and once while gliding", () => {
  assert.equal(press({ ...air, gliding: true }), "air");
  assert.equal(press({ ...air, gliding: true, used: true }), null);
});

test("the push: flat along the view, always the same strength, never sideways when looking straight up", () => {
  for (const v of [{ x: 1, y: 0, z: 0 }, { x: 0.3, y: -0.9, z: 0.3 }, { x: -2, y: 5, z: 7 }]) {
    const p = push(v);
    assert.ok(Math.abs(Math.hypot(p.x, p.z) - JUMP_FORWARD) < 1e-9, JSON.stringify(v));
    assert.equal(p.up, JUMP_UP);
    assert.ok(Math.sign(p.x) === Math.sign(v.x) && Math.sign(p.z) === Math.sign(v.z));
  }
  assert.deepEqual(push({ x: 0, y: 1, z: 0 }), { x: 0, z: 0, up: JUMP_UP });
  assert.deepEqual(push(undefined), { x: 0, z: 0, up: JUMP_UP });
  assert.ok(JUMP_UP > RISING, "the push itself must not look like a jump from the ground to the next press");
});

test("the jump is free again on the ground, in water, on a ladder, on a mount, in creative flight - not while gliding", () => {
  for (const yes of ["onGround", "inWater", "climbing", "riding", "flying"]) assert.equal(landed({ ...air, [yes]: true }), true, yes);
  assert.equal(landed(air), false);
  assert.equal(landed({ ...air, gliding: true }), false);
});

test("a fall hurts less, never more, never below nothing", () => {
  assert.equal(softened(12), 12 * FALL_KEPT);
  assert.equal(softened(0), 0);
  assert.equal(softened(-3), 0);
  assert.ok(FALL_KEPT >= 0 && FALL_KEPT < 1);
});

test("the gear work in the clock room: exactly the gear blocks the tower builds in its middle", () => {
  // what tower() sets out of gear blocks, block by block (every other call of the builder is ignored)
  const gears = new Set();
  const mark = (x0, y0, z0, x1, y1, z1, bl) => { if (bl !== GEAR) return; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) gears.add(`${x},${y},${z}`); };
  const b = new Proxy({}, { get: (_, name) => name === "box" ? mark : name === "col" ? (x, z, y0, y1, bl) => mark(x, y0, z, x, y1, z, bl) : name === "set" ? (x, y, z, bl) => mark(x, y, z, x, y, z, bl) : () => {} });
  tower(b);
  const near = [...gears].map((k) => k.split(",").map(Number)).filter(([x, y, z]) => Math.abs(x) <= 3 && Math.abs(z) <= 3 && y >= TOWER_STAGE - 1 && y <= TOWER_STAGE + 5);
  assert.equal(near.length, 12, "a column of three and a plate of nine");
  for (const [x, y, z] of near) assert.ok(isWork(x, y, z, TOWER_STAGE), `${x},${y},${z}`);
  let n = 0;
  for (let x = -3; x <= 3; x++) for (let y = TOWER_STAGE - 2; y <= TOWER_STAGE + 6; y++) for (let z = -3; z <= 3; z++) if (isWork(x, y, z, TOWER_STAGE)) n++;
  assert.equal(n, 12, "and nothing else");
  assert.equal(BLOCKS[GEAR], WORK);
});

test("the item: worn on the feet, no durability (never wears out), hidden from the creative menu; no recipe", () => {
  const file = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), "utf8"));
  const item = file("items/federwerk_stiefel.json")["minecraft:item"];
  assert.equal(item.description.identifier, BOOTS);
  assert.equal(item.description.menu_category.category, "none");
  assert.equal(item.components["minecraft:wearable"].slot, "slot.armor.feet");
  assert.ok(!("minecraft:durability" in item.components));
  assert.equal(item.components["minecraft:max_stack_size"], 1);
  // no way to them but the clock room: no recipe makes them
  const recipes = new URL("../recipes/", import.meta.url);
  for (const name of existsSync(recipes) ? readdirSync(recipes) : []) assert.ok(!readFileSync(new URL(name, recipes), "utf8").includes(BOOTS), name);
});
