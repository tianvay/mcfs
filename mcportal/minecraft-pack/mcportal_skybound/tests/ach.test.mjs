// node --test mcportal/minecraft-pack/mcportal_skybound/tests/ach.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { ACHIEVEMENTS, SOURCE, raise, realmsIn, registration } from "../scripts/ach.js";
// Only this test knows both packs: it checks that the achievements pack takes what this pack sends.
import { CATALOG, evaluate, extCounters, flatCatalog, forget, register } from "../../mcportal_achievements/scripts/catalog.js";

test("the achievements: own names in front, tiers rising, no name twice - also not among the others", () => {
  const names = new Set(CATALOG.flatMap((a) => a.tiers.map((t) => t.name)));
  for (const a of ACHIEVEMENTS) {
    assert.ok(a.id.startsWith(`${SOURCE}_`) && a.counter === a.id && a.group === "Himmelswelt", a.id);
    for (let i = 0; i < a.tiers.length; i++) {
      const t = a.tiers[i];
      assert.ok(i === 0 || t.at > a.tiers[i - 1].at, `${a.id}: tiers rise`);
      assert.ok(t.name && t.desc && !t.name.includes("§") && !names.has(t.name), `${a.id}: "${t.name}"`);
      names.add(t.name);
    }
  }
});

test("a counter never goes down", () => {
  const c = {};
  assert.ok(raise(c, "x", 2));
  assert.ok(!raise(c, "x", 2) && !raise(c, "x", 1) && c.x === 2);
  assert.ok(raise(c, "x", 3) && c.x === 3);
  assert.equal(realmsIn(0b1001011), 3, "bit 0 is the start island, not a realm");
});

test("every message fits a script event and the achievements pack takes them all", () => {
  const before = flatCatalog().length;
  for (const m of registration()) {
    assert.ok(JSON.stringify(m).length < 1000, "a script event carries little text");
    if (m.forget) forget(m.source); else assert.ok(register(m.source, m.add), m.add.id);
  }
  assert.equal(flatCatalog().length, before + ACHIEVEMENTS.reduce((n, a) => n + a.tiers.length, 0));
  for (const m of registration()) if (m.add) register(m.source, m.add); // told twice: nothing doubles
  assert.equal(flatCatalog().length, before + ACHIEVEMENTS.reduce((n, a) => n + a.tiers.length, 0));

  const counters = {}, unlocked = {};
  Object.assign(counters, extCounters(SOURCE, counters, { skybound_realms: 6, skybound_flown: 1200, kills: 5000, skybound_nonsense: 1 }));
  assert.deepEqual(counters, { skybound_realms: 6, skybound_flown: 1200 }, "only counters of its own achievements");
  assert.deepEqual(evaluate(counters, unlocked).map((a) => a.name), ["Wolkenwanderer", "Sechs auf einen Streich", "Regenbogenflieger"]);
  assert.equal(extCounters(SOURCE, counters, { skybound_realms: 2 }), null, "never down");
  forget(SOURCE);
  assert.equal(flatCatalog().length, before, "without this pack the achievements pack does not know them");
  assert.deepEqual(evaluate({ skybound_falls: 30 }, {}), []);
});
