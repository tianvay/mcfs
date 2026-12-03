// node --test mcportal/minecraft-pack/mcportal_uhrwerk/tests/ach.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { ACHIEVEMENTS, FOES, FRIENDS, SOURCE, bitsIn, isMidnight, raise, registration } from "../scripts/ach.js";
import { AREAS, KINDS } from "../scripts/fauna.js";
// Only this test knows both packs: it checks that the achievements pack takes what this pack sends.
import { CATALOG, evaluate, extCounters, flatCatalog, forget, register } from "../../mcportal_achievements/scripts/catalog.js";
// ... and that the sky world, which registers in the same way, uses no name of ours.
import { ACHIEVEMENTS as SKY } from "../../mcportal_skybound/scripts/ach.js";

test("the achievements: own names in front, tiers rising, no name twice - also not among the others", () => {
  const names = new Set([...CATALOG, ...SKY].flatMap((a) => a.tiers.map((t) => t.name)));
  for (const a of ACHIEVEMENTS) {
    assert.ok(a.id.startsWith(`${SOURCE}_`) && a.counter === a.id && a.group === "Uhrwerkstadt", a.id);
    for (let i = 0; i < a.tiers.length; i++) {
      const t = a.tiers[i];
      assert.ok(i === 0 || t.at > a.tiers[i - 1].at, `${a.id}: tiers rise`);
      assert.ok(t.name && t.desc && !t.name.includes("§") && !names.has(t.name), `${a.id}: "${t.name}"`);
      names.add(t.name);
    }
  }
  assert.equal(ACHIEVEMENTS.length, 13);
  assert.deepEqual(ACHIEVEMENTS.flatMap((a) => a.tiers).filter((t) => t.title).map((t) => t.title),
    ["Stadtstreicher", "Uhrmachermeister", "Hüter der Zeit", "Entroster", "Uhrwerk-Tierfreund", "Dampfnudel"]);
});

test("what is counted fits the city: seven areas, nine kinds of foes, fourteen peaceful ones, fights end at 25", () => {
  const top = (id) => ACHIEVEMENTS.find((a) => a.id === `${SOURCE}_${id}`).tiers.at(-1).at;
  assert.equal(top("quarters"), AREAS.length);
  assert.equal(top("kinds"), FOES.length);
  assert.equal(top("friends"), FRIENDS.length);
  assert.equal(top("foes"), 25);
  assert.deepEqual([FOES.length, FRIENDS.length, FOES.length + FRIENDS.length], [9, 14, Object.keys(KINDS).length]);
  // every kind that counts really lives somewhere, otherwise an achievement could never be reached
  for (const k of FOES) assert.ok(AREAS.some((a) => a.foes[k]), k);
  for (const k of FRIENDS) assert.ok(AREAS.some((a) => a.friends[k]), k);
  assert.ok(FOES.includes("uhrwerk_kobold"));
});

test("a counter never goes down; masks count their bits; midnight is an hour long", () => {
  const c = {};
  assert.ok(raise(c, "x", 2));
  assert.ok(!raise(c, "x", 2) && !raise(c, "x", 1) && c.x === 2);
  assert.ok(raise(c, "x", 3) && c.x === 3);
  assert.deepEqual([bitsIn(0), bitsIn(0b1001011), bitsIn((1 << 14) - 1)], [0, 4, 14]);
  assert.deepEqual([17499, 17500, 18000, 18500, 18501, 6000].map(isMidnight), [false, true, true, true, false, false]);
});

test("every message fits a script event and the achievements pack takes them all", () => {
  const before = flatCatalog().length, all = ACHIEVEMENTS.reduce((n, a) => n + a.tiers.length, 0);
  for (const m of registration()) {
    assert.ok(JSON.stringify(m).length < 1000, "a script event carries little text");
    if (m.forget) forget(m.source); else assert.ok(register(m.source, m.add), m.add.id);
  }
  assert.equal(flatCatalog().length, before + all);
  for (const m of registration()) if (m.add) register(m.source, m.add); // told twice: nothing doubles
  assert.equal(flatCatalog().length, before + all);

  const counters = {}, unlocked = {};
  Object.assign(counters, extCounters(SOURCE, counters, { uhrwerk_quarters: 7, uhrwerk_foes: 12, kills: 5000, uhrwerk_nonsense: 1 }));
  assert.deepEqual(counters, { uhrwerk_quarters: 7, uhrwerk_foes: 12 }, "only counters of its own achievements");
  assert.deepEqual(evaluate(counters, unlocked).map((a) => a.name), ["Stadtbummel", "Einmal ums Zifferblatt", "Rostlöser", "Entroster"]);
  assert.equal(extCounters(SOURCE, counters, { uhrwerk_foes: 2 }), null, "never down");
  forget(SOURCE);
  assert.equal(flatCatalog().length, before, "without this pack the achievements pack does not know them");
  assert.deepEqual(evaluate({ uhrwerk_falls: 30 }, {}), []);
});
