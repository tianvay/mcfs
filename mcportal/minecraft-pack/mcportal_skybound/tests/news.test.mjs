// node --test mcportal/minecraft-pack/mcportal_skybound/tests/news.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CALL_CHANCE, CALL_EVERY, LETTER, PAGES, isNight, letterDue } from "../scripts/news.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

test("the letter: given once, again only to who lost it, never to who has been up there", () => {
  assert.equal(letterDue({ been: false, carries: false, got: false }), "first");
  assert.equal(letterDue({ been: false, carries: false, got: true }), "again");
  assert.equal(letterDue({ been: false, carries: true, got: true }), null);
  assert.equal(letterDue({ been: true, carries: false, got: false }), null);
  assert.equal(letterDue({ been: true, carries: false, got: true }), null);
  assert.equal(read("../items/himmelsbrief.json")["minecraft:item"].description.identifier, LETTER);
});

test("the letter tells the recipes as they are in the pack", () => {
  const frame = read("../recipes/portal_frame.json")["minecraft:recipe_shaped"];
  assert.equal(frame.pattern.join("").split("S").length - 1, 8);
  assert.deepEqual([frame.key.S.item, frame.key.A.item, frame.result.count], ["minecraft:stone_bricks", "minecraft:amethyst_shard", 4]);
  const spark = read("../recipes/himmelsfunke.json")["minecraft:recipe_shapeless"];
  assert.deepEqual(spark.ingredients.map((i) => i.item).sort(), ["minecraft:amethyst_shard", "minecraft:feather", "minecraft:glowstone_dust"]);
  const gate = PAGES.gate.body.replace(/§./g, "");
  for (const word of ["8 Steinziegel", "1 Amethystsplitter", "4 Steine", "2 breit und 3 hoch", "Feder", "Glowstonestaub"]) {
    assert.ok(gate.includes(word), word);
  }
  assert.equal(PAGES.cover.buttons.length, 3);
  for (const p of Object.values(PAGES)) assert.ok(p.title && p.body.length > 100 && p.body.length < 1200, p.title);
});

test("the whale is heard at night only, and not all the time", () => {
  assert.ok(!isNight(0) && !isNight(6000) && !isNight(12999) && !isNight(23000));
  assert.ok(isNight(13000) && isNight(18000) && isNight(22999));
  const perNight = (10000 / CALL_EVERY) * CALL_CHANCE; // a night lasts 10000 ticks
  assert.ok(perNight >= 1 && perNight <= 3, `${perNight} calls a night`);
});
