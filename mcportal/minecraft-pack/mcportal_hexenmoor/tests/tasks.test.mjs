// The witches' trial and who lives in the moor, without the game:
//   node --test mcportal/minecraft-pack/mcportal_hexenmoor/tests/tasks.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  ACHIEVEMENTS, BOOK_LINES, FOLK, GOODS, NEED, TRIALS, allFour, cleared, deliver, due, fresh, griseldaShows, look, mend, missing, registration,
  ringPassed, says, settle, worth,
} from "../scripts/tasks.js";
import { COMPANIONS, HOSTILE, LIMITS, WHO, pick, safeSpot, zoneOf } from "../scripts/fauna.js";
import { G, PLACES, WORLD_RADIUS, makeWorld, nearWay, placeAt, lakeDepth } from "../scripts/plan.js";

test("a fresh story has nothing done; a broken save is mended", () => {
  const s = fresh();
  assert.deepEqual(settle(s), []);
  assert.equal(look(s).runes, 0);
  const m = mend({ done: ["kraut", "nonsense"], herbs: "x", cats: -3 });
  assert.deepEqual(m.done, ["kraut"]);
  assert.deepEqual(m.herbs, []);
  assert.equal(m.cats, 0);
});

test("each trial lights one rune; three show the head witch; four open the flight; the first apprentice lights the fifth", () => {
  const s = fresh();
  s.herbs = [0, 1, 2, 3, 4, 5, 6];
  assert.deepEqual(settle(s), ["kraut"]);
  assert.deepEqual(settle(s), []);
  s.cats = NEED.cats; s.wisps = NEED.wisps;
  assert.deepEqual(settle(s), ["katzen", "lichter"]);
  assert.equal(look(s).runes, 3);
  assert.ok(griseldaShows(s) && !allFour(s));
  for (const k of GOODS) s[k] = NEED[k];
  assert.deepEqual(settle(s), ["sud"]);
  assert.ok(allFour(s));
  assert.equal(look(s).runes, 4);
  assert.ok(!cleared(s));
  s.apprentices = 1;
  assert.equal(look(s).runes, 5);
  assert.ok(cleared(s));
});

test("Brodel takes only what she still needs, from several players and in several goes", () => {
  const s = fresh();
  let r = deliver(s, [{ slot: 0, typeId: "minecraft:sugar", amount: 5 }, { slot: 1, typeId: "minecraft:dirt", amount: 64 }, { slot: 2, typeId: "minecraft:carved_pumpkin", amount: 9 }]);
  assert.deepEqual(r.take, [{ slot: 0, amount: 5 }, { slot: 2, amount: 4 }]);
  assert.equal(s.sugar, 5);
  r = deliver(s, [{ slot: 3, typeId: "minecraft:sugar", amount: 64 }]);
  assert.deepEqual(r.take, [{ slot: 3, amount: 3 }]);
  assert.equal(worth("minecraft:stone"), null);
  assert.match(missing(s), /8 Spinnenaugen/);
  assert.doesNotMatch(missing(s), /Zucker|Kürbisse/);
});

test("every witch has something to say in every state of the story", () => {
  const states = [fresh(), { ...fresh(), done: ["kraut", "katzen", "lichter"] }, { ...fresh(), done: [...TRIALS] }, { ...fresh(), done: [...TRIALS], apprentices: 1 }];
  for (const s of states) for (const who of FOLK) for (const me of [{}, { rings: 5 }, { apprentice: true }]) {
    const line = says(who, s, me);
    assert.ok(line.length > 30 && !/undefined|NaN/.test(line), `${who}: ${line}`);
  }
  assert.ok(BOOK_LINES.length >= 8);
});

test("a gift comes once; a lost one is replaced a game day later at the earliest", () => {
  assert.equal(due(undefined, 10), "first");
  assert.equal(due(11, 10), null);
  assert.equal(due(11, 11), "again");
});

test("the flight: only the next ring counts, and only close by", () => {
  const rings = [{ x: 0, y: 80, z: 0 }, { x: 40, y: 90, z: 0 }];
  assert.ok(ringPassed({ x: 1, y: 81, z: 2 }, rings, 0));
  assert.ok(!ringPassed({ x: 1, y: 81, z: 2 }, rings, 1));
  assert.ok(!ringPassed({ x: 9, y: 80, z: 0 }, rings, 0));
  assert.ok(!ringPassed({ x: 0, y: 80, z: 0 }, rings, 2));
});

test("achievements: ids are unique, titles fit the name tag (24 characters), one message each", () => {
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  for (const a of ACHIEVEMENTS) for (const t of a.tiers) {
    assert.ok(!t.title || t.title.length <= 24, t.title);
    assert.ok(t.name.length <= 28, t.name);
  }
  const r = registration();
  assert.equal(r.length, ACHIEVEMENTS.length + 1);
  for (const m of r) assert.ok(JSON.stringify(m).length < 1800);
});

test("the story has its places: witches, figures, herbs and rings stand inside the land, the rings rise to the hat", () => {
  const meta = makeWorld().meta;
  assert.deepEqual(meta.folk.map((f) => f.id).sort(), FOLK.filter((f) => f !== "griselda").sort());
  assert.deepEqual(meta.folk.map((f) => f.kind).sort(), [0, 1, 2, 3]);
  assert.equal(meta.herbs.length, NEED.herbs);
  assert.equal(meta.rings.length, NEED.rings);
  for (const h of meta.herbs) {
    assert.ok(Math.hypot(h.x, h.z) < WORLD_RADIUS - 20, "herb inside the hedge");
    assert.equal(lakeDepth(h.x, h.z), 0, "herb not in the lake");
    assert.equal(placeAt(h.x, h.z), null, "herbs grow in the open moor");
  }
  for (let i = 1; i < meta.rings.length; i++) {
    assert.ok(meta.rings[i].y > meta.rings[i - 1].y, "the rings rise");
    assert.ok(Math.hypot(meta.rings[i].x - meta.rings[i - 1].x, meta.rings[i].y - meta.rings[i - 1].y, meta.rings[i].z - meta.rings[i - 1].z) < 75, "the next ring is in reach of the eye");
  }
  assert.ok(Math.hypot(meta.rings[0].x - PLACES.brooms.x, meta.rings[0].z - PLACES.brooms.z) < 40, "the first ring is at the broom meadow");
  assert.ok(meta.rings[11].y > meta.hut.tip.y, "the last ring hangs over the tip of the hat");
  for (const f of meta.figures) assert.ok(Math.hypot(f.x, f.z) < WORLD_RADIUS - 10 && f.y > G, f.id);
});

test("who lives where: hostile ones never at a named place or by the ways, limits hold, the switch keeps them away", () => {
  assert.equal(zoneOf({ place: "Krähenwald" }), "wood");
  assert.equal(zoneOf({ place: null, way: true }), "tame");
  assert.equal(zoneOf({ place: null, ground: "minecraft:mud" }), "mud");
  assert.equal(zoneOf({ place: null, wet: true }), "water");
  assert.equal(zoneOf({ place: null, edge: true }), "edge");
  assert.ok(safeSpot({ place: "Kürbisacker" }) && safeSpot({ way: true }) && !safeSpot({ place: null }) && !safeSpot({ place: "Krähenwald" }));
  const none = { friendly: 0, neutral: 0, hostile: 0, total: 0, kinds: {} };
  for (const zone of Object.keys(WHO)) for (let roll = 0; roll < 1; roll += 0.05) {
    const off = pick(zone, none, false, false, roll), safe = pick(zone, none, true, true, roll);
    assert.ok(!off || !HOSTILE.has(off[0]), `${zone}: a foe although they are switched off`);
    assert.ok(!safe || !HOSTILE.has(safe[0]), `${zone}: a foe at a safe spot`);
    for (const w of [off, safe]) if (w) assert.ok(w[2] >= 1 && w[3] >= w[2]);
  }
  for (const zone of ["tame", "water", "field"]) for (const w of WHO[zone]) assert.ok(!HOSTILE.has(w[0]), `${zone} is safe ground`);
  assert.equal(pick("mud", { ...none, total: LIMITS.total }, true, false, 0.5), null);
  const full = pick("mud", { ...none, hostile: LIMITS.hostile }, true, false, 0.99);
  assert.ok(full && !HOSTILE.has(full[0]));
  assert.equal(pick("moor", { ...none, friendly: LIMITS.friendly, neutral: LIMITS.neutral, hostile: LIMITS.hostile }, true, false, 0.3), null);
  assert.equal(COMPANIONS.length, 3);
  assert.ok(nearWay(0, 100, 12) && !nearWay(120, -120, 12));
});
