// node --test mcportal/minecraft-pack/mcportal_skybound/tests/elytra.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CRAFTED, DAMAGE, ELYTRA, NAME, RECIPE, fix, rainbow } from "../scripts/elytra.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

test("a rainbow elytra always shows the same wear, whatever happened to it", () => {
  for (const damage of [0, 1, DAMAGE + 1, 200, 431]) assert.equal(fix(true, damage), DAMAGE, `from ${damage}`);
  assert.equal(fix(true, DAMAGE), null, "nothing to do most of the time");
  assert.ok(DAMAGE >= 1 && 432 - DAMAGE > 400, "it can fly: far from broken");
});

test("a plain elytra never stands at that wear, and is left alone otherwise", () => {
  assert.equal(fix(false, DAMAGE), DAMAGE + 1);
  for (const damage of [0, DAMAGE - 1, DAMAGE + 1, 431]) assert.equal(fix(false, damage), null, `at ${damage}`);
});

test("the name: every letter there, in changing colours", () => {
  assert.equal(NAME.replace(/§./g, ""), "Regenbogenelytra");
  assert.ok(new Set(rainbow("abcdefg").match(/§[0-9a-f]/g)).size === 7);
});

test("the pack: the recipe takes an elytra and a sky heart, and the rainbow shimmers for exactly that wear", () => {
  const recipe = read("../recipes/regenbogenelytra.json")["minecraft:recipe_shapeless"];
  assert.equal(recipe.description.identifier, RECIPE);
  assert.deepEqual(recipe.ingredients.map((i) => i.item).sort(), ["mcfs:himmelsherz", ELYTRA]);
  assert.equal(recipe.result.item, CRAFTED);
  assert.equal(read("../items/regenbogenelytra.json")["minecraft:item"].description.identifier, CRAFTED);
  const worn = read("../../mcportal_skybound_rp/attachables/mcfs_elytra.json")["minecraft:attachable"].description;
  assert.equal(worn.identifier, ELYTRA, "it is the elytra of the game with one more picture");
  const own = Object.values(worn.textures).filter((t) => t.includes("mcfs_"));
  assert.ok(own.length > 10, "the shimmer and the pictures of the moving wings");
  for (const path of own) assert.ok(readFileSync(new URL(`../../mcportal_skybound_rp/${path}.png`, import.meta.url)).length > 100, path);
  const draw = Object.values(read("../../mcportal_skybound_rp/render_controllers/mcfs_elytra.render_controllers.json").render_controllers)[0];
  for (const t of draw.textures) assert.deepEqual(t.match(/== (\d+)/g), [`== ${DAMAGE}`, `== ${DAMAGE}`]);
  assert.ok(draw.textures[0].endsWith(": Texture.default"), "every other elytra keeps its wings");
  assert.ok(draw.textures[1].endsWith("? Texture.rainbow : Texture.enchanted"), "every other enchanted elytra keeps its violet shimmer");
});
