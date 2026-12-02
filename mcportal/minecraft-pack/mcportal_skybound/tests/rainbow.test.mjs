// node --test mcportal/minecraft-pack/mcportal_skybound/tests/rainbow.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { REALMS, makeWorld } from "../scripts/gen.js";
import { ALL, ARC, BANDS, COLOURS, arcArea, arcCells, coloursIn, fogOf } from "../scripts/rainbow.js";

const file = (path) => new URL(path, import.meta.url);

test("six realms, six colours, six bands - each once, and a block for each", () => {
  assert.equal(COLOURS.length, REALMS.length);
  assert.deepEqual(COLOURS.slice(1).map((c) => c.band).sort(), [0, 1, 2, 3, 4, 5]);
  assert.equal(new Set(COLOURS.slice(1).map((c) => c.name)).size, 6);
  assert.deepEqual(BANDS.map((b) => b.replace("mcfs:rainbow_", "")), ["rot", "orange", "gelb", "gruen", "blau", "violett"], "red outside, violet inside");
  for (const id of BANDS) {
    const block = JSON.parse(readFileSync(file(`../blocks/${id.replace("mcfs:", "")}.json`), "utf8"))["minecraft:block"];
    assert.equal(block.description.identifier, id);
    assert.equal(block.description.menu_category.category, "none", "only the script sets it");
  }
  assert.equal(coloursIn(0), 0);
  assert.equal(coloursIn(ALL), 6);
  assert.equal(coloursIn(0b0010101), 2, "bit 0 is no realm");
});

test("the haze: pale until the colour of the realm is back; the start island when all are", () => {
  assert.equal(fogOf("kristall", 1, 0), "mcfs:sky_kristall_fahl");
  assert.equal(fogOf("kristall", 1, 1 << 1), "mcfs:sky_kristall");
  assert.equal(fogOf("sturm", 2, 1 << 1), "mcfs:sky_sturm_fahl", "another realm's pillar does not help");
  assert.equal(fogOf("wiesen", 0, ALL & ~(1 << 3)), "mcfs:sky_wiesen_fahl");
  assert.equal(fogOf("wiesen", 0, ALL), "mcfs:sky_wiesen");
  for (let realm = 0; realm < REALMS.length; realm++) {
    for (const mask of [0, ALL]) {
      const id = fogOf(REALMS[realm].id, realm, mask);
      const path = file(`../../mcportal_skybound_rp/fogs/${id.replace("mcfs:", "mcfs_")}_fog_setting.json`);
      assert.ok(existsSync(path), id);
      assert.equal(JSON.parse(readFileSync(path, "utf8"))["minecraft:fog_settings"].description.identifier, id);
    }
  }
});

test("the arc: half a ring over the altar, the same on both sides, every band, not too many blocks", () => {
  const altar = makeWorld(1).altar, cells = arcCells(altar);
  assert.ok(cells.length > 3000 && cells.length < 9000, `${cells.length} blocks, built once`);
  const key = (c) => c.join(",");
  const all = new Set(cells.map(key));
  assert.equal(all.size, cells.length, "no block twice");
  const perBand = [0, 0, 0, 0, 0, 0];
  let top = -Infinity;
  for (const [x, y, z, band] of cells) {
    perBand[band]++;
    top = Math.max(top, y);
    assert.ok(y >= altar.y - ARC.sink && y < 236, `height ${y}`);
    assert.ok(all.has(key([2 * altar.x - x, y, z, band])), "mirrored at the altar");
    const area = arcArea(altar);
    assert.ok(x >= area.from.x && x <= area.to.x && z >= area.from.z && z <= area.to.z, "inside the area that is loaded");
  }
  assert.ok(perBand.every((n, i) => n > 400 && (i === 0 || n < perBand[i - 1])), `outer bands are longer: ${perBand}`);
  assert.ok(top > altar.y + 40, "well above the island");
  assert.equal(cells.filter(([x, y]) => x === altar.x && y === top)[0][3], 0, "red on top");
});
