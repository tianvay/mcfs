// node --test mcportal/minecraft-pack/mcportal_daily/tests/
import assert from "node:assert/strict";
import { test } from "node:test";

import { berlinDate, isoDate } from "../scripts/calendar.js";
import {
  advance, catalog, complete, ensureDay, parseControl, pick, readPlayer, reroll, REWARDS, reward, swap, task, TASKS,
  TIERS, WORLD, writePlayer,
} from "../scripts/tasks.js";

const days = (n, from = "2026-12-01") => {
  const out = [];
  const t = Date.parse(`${from}T12:00:00Z`);
  for (let i = 0; i < n; i++) out.push(new Date(t + i * 86400000).toISOString().slice(0, 10));
  return out;
};
const fresh = (name, iso, flags = {}) => ensureDay({ ...readPlayer(null), f: flags }, name, iso).rec;
const ev = {
  brk: (id, states) => ({ kind: "break", id: `minecraft:${id}`, states }),
  place: (id) => ({ kind: "place", id: `minecraft:${id}` }),
  kill: (id) => ({ kind: "kill", id: id.includes(":") ? id : `minecraft:${id}` }),
  eat: (id) => ({ kind: "eat", id: `minecraft:${id}` }),
  dist: (mode, blocks, dim = "minecraft:overworld") => ({ kind: "dist", mode, blocks, dim }),
};

test("catalog: every tier has tasks of several themes, ids unique, rewards as in the docs", () => {
  assert.equal(new Set(TASKS.map((t) => t.id)).size, TASKS.length);
  for (const tier of TIERS) {
    const themes = new Set(TASKS.filter((t) => t.tier === tier && !t.needs).map((t) => t.theme));
    assert.ok(themes.size >= 3, `${tier}: ${[...themes]}`);
  }
  assert.deepEqual(REWARDS, { easy: 2, medium: 3, hard: 5, bonus: 5 });
  assert.equal(reward(0) + reward(1) + reward(2) + REWARDS.bonus, 15);
  for (const c of catalog()) assert.ok(c.text && c.goal > 0 && c.theme_text, c.id);
  // no task counts playtime
  assert.ok(!TASKS.some((t) => /Minute|online|Spielzeit/.test(t.text)));
});

test("choosing: one per tier, three themes, none of yesterday, same input = same tasks", () => {
  for (const name of ["Steve", "Alex", "Sunny"]) {
    let yesterday = [];
    for (const iso of days(60)) {
      const ids = pick(name, iso, {}, yesterday);
      assert.deepEqual(ids.map((id) => task(id).tier), TIERS, `${name} ${iso}`);
      assert.equal(new Set(ids.map((id) => task(id).theme)).size, 3, `${name} ${iso}: ${ids}`);
      for (const id of ids) assert.ok(!yesterday.includes(id), `${name} ${iso}: ${id} again`);
      assert.deepEqual(pick(name, iso, {}, yesterday), ids);
      yesterday = ids;
    }
  }
  // different players, different tasks (at least on most days)
  const same = days(30).filter((iso) => pick("Steve", iso).join() === pick("Alex", iso).join()).length;
  assert.ok(same < 5, `same tasks on ${same} days`);
});

test("choosing: Nether and diamond only after the first visit / the first iron ore", () => {
  const seen = (flags) => new Set(days(200).flatMap((iso) => pick("Steve", iso, flags)));
  const none = seen({});
  assert.ok(!none.has("nether") && !none.has("diamond"));
  const all = seen({ iron: 1, nether: 1 });
  assert.ok(all.has("nether") && all.has("diamond"));
  // in 200 days every allowed task comes at least once
  for (const t of TASKS) if (t.needs !== "skyworld") assert.ok(all.has(t.id), t.id);
});

test("choosing: the task of the sky world only while that world exists (pack mcportal_skybound)", () => {
  const seen = () => new Set(days(200).flatMap((iso) => pick("Steve", iso, { iron: 1, nether: 1 })));
  assert.ok(!seen().has("sky"), "without the sky world nobody gets it");
  WORLD.skyworld = 1;
  try {
    assert.ok(seen().has("sky"));
    const rec = readPlayer(undefined);
    rec.d = "2026-12-05"; rec.t = [{ id: "sky", p: 0, ok: 0 }];
    const walk = (dim, blocks) => advance(rec, { kind: "dist", mode: "walk", dim, blocks });
    walk("minecraft:overworld", 500);
    assert.equal(rec.t[0].p, 0, "only steps up there count");
    walk("mcfs:skybound", 60);
    assert.deepEqual(walk("mcfs:skybound", 60).done, [0]);
  } finally { delete WORLD.skyworld; }
});

test("counting: each task counts only its own events", () => {
  const cases = [
    ["wood", [ev.brk("oak_log"), ev.brk("crimson_stem"), ev.brk("pale_oak_log")], [ev.brk("stripped_oak_log"), ev.brk("pumpkin_stem"), ev.brk("oak_planks")]],
    ["stone", [ev.brk("stone"), ev.brk("deepslate"), ev.brk("tuff")], [ev.brk("stone_bricks"), ev.place("stone")]],
    ["saplings", [ev.place("oak_sapling"), ev.place("mangrove_propagule")], [ev.brk("oak_sapling"), ev.place("oak_log")]],
    ["harvest", [ev.brk("wheat", { growth: 7 }), ev.brk("beetroot", { growth: 7 })], [ev.brk("wheat", { growth: 3 }), ev.brk("carrots")]],
    ["cane", [ev.brk("reeds")], [ev.place("reeds")]],
    ["torches", [ev.place("torch"), ev.place("soul_torch")], [ev.place("redstone_torch"), ev.brk("torch")]],
    ["place", [ev.place("dirt")], [ev.brk("dirt")]],
    ["coal", [ev.brk("coal_ore"), ev.brk("deepslate_coal_ore")], [ev.brk("coal_block")]],
    ["iron", [ev.brk("iron_ore"), ev.brk("deepslate_iron_ore")], [ev.brk("raw_iron_block")]],
    ["zombies", [ev.kill("zombie"), ev.kill("husk"), ev.kill("mcfs:boss_zombie")], [ev.kill("skeleton")]],
    ["skeletons", [ev.kill("stray"), ev.kill("bogged")], [ev.kill("wither_skeleton")]],
    ["monsters", [ev.kill("creeper"), ev.kill("mcfs:coven_witch"), ev.kill("zombie")], [ev.kill("cow"), ev.kill("villager_v2")]],
    ["breed", [{ kind: "breed", id: "minecraft:cow" }], [ev.kill("cow")]],
    ["shear", [{ kind: "shear", id: "minecraft:sheep" }], [{ kind: "shear", id: "minecraft:mooshroom" }]],
    ["cooked", [ev.eat("cooked_beef"), ev.eat("baked_potato")], [ev.eat("beef"), ev.eat("bread")]],
    ["creeper", [ev.kill("creeper")], [ev.kill("zombie")]],
    ["spiders", [ev.kill("cave_spider"), ev.kill("mcfs:boss_spider")], [ev.kill("silverfish")]],
    ["gold", [ev.brk("nether_gold_ore")], [ev.brk("gold_block")]],
    ["redstone", [ev.brk("lit_redstone_ore")], [ev.brk("redstone_block")]],
    ["diamond", [ev.brk("deepslate_diamond_ore")], [ev.brk("diamond_block")]],
  ];
  for (const [id, yes, no] of cases) {
    const t = task(id);
    for (const e of yes) assert.equal(t.count(e), 1, `${id} ${e.id}`);
    for (const e of no) assert.equal(t.count(e), 0, `${id} not ${e.id}`);
  }
  assert.equal(task("walk").count(ev.dist("boat", 12)), 12);
  assert.equal(task("walk").count(ev.dist("fly", 12)), 0);
  assert.equal(task("ride").count(ev.dist("horse", 5)), 5);
  assert.equal(task("ride").count(ev.dist("walk", 5)), 0);
  assert.equal(task("nether").count(ev.dist("walk", 7, "minecraft:nether")), 7);
  assert.equal(task("nether").count(ev.dist("walk", 7)), 0);
  assert.equal(task("xp").count({ kind: "xp", amount: 9 }), 9);
});

test("progress: done at the goal, rewards per tier, bonus and streak once", () => {
  const rec = fresh("Steve", "2026-12-05");
  rec.t = [{ id: "wood", p: 0, ok: 0 }, { id: "zombies", p: 0, ok: 0 }, { id: "creeper", p: 0, ok: 0 }];
  for (let i = 0; i < 31; i++) advance(rec, ev.brk("oak_log"));
  assert.equal(rec.t[0].p, 31);
  let r = advance(rec, ev.brk("oak_log"));
  assert.deepEqual(r.done, [0]);
  assert.equal(rec.t[0].ok, 1);
  assert.deepEqual(advance(rec, ev.brk("oak_log")).progressed, []); // done stays done
  for (let i = 0; i < 10; i++) advance(rec, ev.kill("zombie"));
  advance(rec, ev.kill("creeper"));
  advance(rec, ev.kill("creeper"));
  r = advance(rec, ev.kill("creeper"));
  assert.deepEqual(r.done, [2]);
  assert.equal(r.bonus, true);
  assert.deepEqual([rec.s, rec.b, rec.n, rec.bo], [1, 1, 3, 1]);
  assert.equal(complete(rec, 1).done.length, 0); // nothing twice
});

test("progress: a monster kill can finish two tasks at once; distance does not overshoot", () => {
  const rec = fresh("Alex", "2026-12-05");
  rec.t = [{ id: "food3", p: 0, ok: 0 }, { id: "monsters", p: 14, ok: 0 }, { id: "creeper", p: 2, ok: 0 }];
  const r = advance(rec, ev.kill("creeper"));
  assert.deepEqual(r.done, [1, 2]);
  rec.t[1] = { id: "walk", p: 990, ok: 0 };
  rec.t[1].ok = 0;
  advance(rec, ev.dist("walk", 25));
  assert.deepEqual([rec.t[1].p, rec.t[1].ok], [1000, 1]);
});

test("distinct tasks: three different foods / biomes, the same one counts once", () => {
  const rec = fresh("Steve", "2026-12-05");
  rec.t = [{ id: "food3", p: 0, ok: 0 }, { id: "biomes", p: 0, ok: 0 }, { id: "gold", p: 0, ok: 0 }];
  advance(rec, ev.eat("bread"));
  advance(rec, ev.eat("bread"));
  assert.equal(rec.t[0].p, 1);
  advance(rec, ev.eat("apple"));
  assert.equal(advance(rec, ev.eat("cooked_beef")).done[0], 0);
  for (const b of ["plains", "plains", "forest"]) advance(rec, { kind: "biome", id: `minecraft:${b}` });
  assert.equal(rec.t[1].p, 2);
  // the seen ids are kept in the record and survive a save
  const back = readPlayer(writePlayer(rec));
  assert.deepEqual(back.t[1].x, ["minecraft:plains", "minecraft:forest"]);
  advance(back, { kind: "biome", id: "minecraft:forest" });
  assert.equal(back.t[1].p, 2);
  advance(back, { kind: "biome", id: "minecraft:desert" });
  assert.equal(back.t[1].ok, 1);
});

test("flags: the first iron ore and the first Nether step unlock tasks", () => {
  const rec = fresh("Steve", "2026-12-05");
  assert.deepEqual(advance(rec, ev.brk("iron_ore")).flags, ["iron"]);
  assert.deepEqual(advance(rec, ev.brk("iron_ore")).flags, []);
  assert.deepEqual(advance(rec, ev.dist("walk", 3, "minecraft:nether")).flags, ["nether"]);
  assert.deepEqual(readPlayer(writePlayer(rec)).f, { iron: 1, nether: 1 });
});

test("new day: tasks change, streak ends only on a day played without all three", () => {
  let rec = fresh("Steve", "2026-12-05");
  rec.t.forEach((_, i) => complete(rec, i));
  assert.equal(rec.s, 1);
  // 6th not played at all, 7th: the streak goes on
  let r = ensureDay(rec, "Steve", "2026-12-07");
  assert.equal(r.fresh, true);
  rec = r.rec;
  assert.equal(rec.s, 1);
  assert.deepEqual(rec.y, pick("Steve", "2026-12-05"));
  assert.equal(rec.sw + rec.bo, 0);
  rec.t.forEach((_, i) => complete(rec, i));
  assert.deepEqual([rec.s, rec.b], [2, 2]);
  // 8th played, only one task: the streak ends on the 9th, the best stays
  rec = ensureDay(rec, "Steve", "2026-12-08").rec;
  complete(rec, 0);
  rec = ensureDay(rec, "Steve", "2026-12-09").rec;
  assert.deepEqual([rec.s, rec.b, rec.n], [0, 2, 7]);
  // same day again: nothing changes
  const before = writePlayer(rec);
  r = ensureDay(rec, "Steve", "2026-12-09");
  assert.equal(r.fresh, false);
  assert.equal(writePlayer(r.rec), before);
});

test("new pack version: a task that no longer exists is replaced by one of the same tier", () => {
  const rec = fresh("Steve", "2026-12-05");
  rec.t[1] = { id: "fishing_that_is_gone", p: 4, ok: 0 };
  const r = ensureDay(rec, "Steve", "2026-12-05");
  assert.equal(r.changed, true);
  assert.equal(task(rec.t[1].id).tier, "medium");
  assert.equal(new Set(rec.t.map((s) => task(s.id).theme)).size, 3);
});

test("swap: once a day, same tier, never a task done or one of today's", () => {
  const rec = fresh("Steve", "2026-12-05");
  const before = rec.t.map((s) => s.id);
  const id = swap(rec, "Steve", 1);
  assert.ok(id && !before.includes(id));
  assert.equal(task(id).tier, "medium");
  assert.equal(new Set(rec.t.map((s) => task(s.id).theme)).size, 3);
  assert.equal(swap(rec, "Steve", 2), null); // used
  const rec2 = fresh("Alex", "2026-12-05");
  complete(rec2, 0);
  assert.equal(swap(rec2, "Alex", 0), null); // done
  assert.ok(swap(rec2, "Alex", 0) === null && swap(rec2, "Alex", 2));
});

test("reroll: only tasks not done yet, swap free again", () => {
  const rec = fresh("Steve", "2026-12-05");
  complete(rec, 0);
  rec.sw = 1;
  const first = rec.t[0].id;
  reroll(rec, "Steve", "1");
  assert.equal(rec.t[0].id, first);
  assert.equal(rec.t[0].ok, 1);
  assert.equal(rec.sw, 0);
  assert.deepEqual(rec.t.map((s) => task(s.id).tier), TIERS);
});

test("storage: broken or old data reads as an empty record", () => {
  for (const raw of [undefined, null, "", "{", "[]", 42, '{"t":[1,2]}']) {
    const r = readPlayer(raw);
    assert.deepEqual([r.d, r.t.length, r.s, r.n], ["", 0, 0, 0], String(raw));
  }
  const r = readPlayer('{"d":"2026-12-05","t":[{"id":"wood","p":-3},{"id":"coal","p":2,"ok":1},{}],"s":-1,"f":{"iron":true,"evil":1}}');
  assert.deepEqual(r.t.map((s) => [s.id, s.p, s.ok]), [["wood", 0, 0], ["coal", 2, 1], ["", 0, 0]]);
  assert.deepEqual([r.s, r.f], [0, { iron: 1 }]);
});

test("the day changes at midnight German time", () => {
  assert.equal(isoDate(berlinDate(Date.parse("2026-12-04T22:59:59Z"))), "2026-12-04");
  assert.equal(isoDate(berlinDate(Date.parse("2026-12-04T23:00:00Z"))), "2026-12-05");
});

test("console commands: fixed words, checked names and numbers", () => {
  assert.deepEqual(parseControl("state"), { action: "state" });
  assert.deepEqual(parseControl("reroll Steve"), { action: "reroll", name: "Steve" });
  assert.deepEqual(parseControl("complete 3 Alex Two"), { action: "complete", slot: 2, name: "Alex Two" });
  assert.deepEqual(parseControl("date 2026-12-05"), { action: "date", date: "2026-12-05" });
  assert.deepEqual(parseControl("date off"), { action: "date", date: null });
  for (const bad of ["complete 4 Steve", "complete 0 Steve", "reroll @a", "complete 1 @s", "reroll ", "give Steve", ""]) {
    assert.equal(parseControl(bad).action, "error", bad);
  }
});
