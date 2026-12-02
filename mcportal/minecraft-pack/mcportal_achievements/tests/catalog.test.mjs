// node --test mcportal/minecraft-pack/mcportal_achievements/tests/catalog.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  armorCounters, CATALOG, deathCounters, evaluate, EVENT_CATEGORIES, EVENT_WAVES, eventCounters, flatCatalog, invasionKill, isDiamondOre, isOre,
  isSapling,
  killCounters, cleanEntry, extCounters, forget, register, nameWith, titleOf, titlesFor, titleStyleOf, rainbowText,
} from "../scripts/catalog.js";

test("catalog is consistent", () => {
  const ids = new Set();
  for (const a of CATALOG) {
    assert.ok(!ids.has(a.id), `duplicate id ${a.id}`);
    ids.add(a.id);
    assert.ok(a.tiers.length > 0);
    for (let i = 1; i < a.tiers.length; i++) assert.ok(a.tiers[i].at > a.tiers[i - 1].at, `${a.id} tiers ascending`);
    for (const t of a.tiers) assert.ok(t.name && t.desc && !t.name.includes("§"));
  }
  const names = flatCatalog().map((e) => e.name);
  assert.equal(new Set(names).size, names.length, "achievement names are unique");
});

test("tiers unlock one after another, each only once", () => {
  const unlocked = {};
  assert.deepEqual(evaluate({ ores: 99 }, unlocked), []);
  assert.deepEqual(evaluate({ ores: 100 }, unlocked).map((a) => a.name), ["Kumpel"]);
  assert.deepEqual(evaluate({ ores: 500 }, unlocked), []);
  // a big jump unlocks all tiers in between, in order
  assert.deepEqual(evaluate({ ores: 20000 }, unlocked).map((a) => [a.name, a.tier]), [["Bergarbeiter", 2], ["Glück auf!", 3]]);
  assert.deepEqual(evaluate({ ores: 99999 }, unlocked), []);
  assert.equal(unlocked.ores, 3);
});

test("the wished-for achievements exist with the right thresholds", () => {
  const first = (counters) => evaluate(counters, {}).map((a) => a.name);
  assert.ok(first({ ores: 1000 }).includes("Bergarbeiter"));
  assert.deepEqual(first({ diamonds: 1 }), ["Diamant!"]);
  assert.deepEqual(first({ armor_diamond: 1 }), ["Strahlend"]);
  assert.ok(first({ saplings: 100 }).includes("Förster"));
  assert.deepEqual(first({ deaths: 1 }), ["Anfängerfehler"]);
});

test("block classification", () => {
  for (const ore of ["minecraft:coal_ore", "minecraft:deepslate_iron_ore", "minecraft:nether_quartz_ore",
    "minecraft:lit_redstone_ore", "minecraft:ancient_debris"]) assert.ok(isOre(ore), ore);
  assert.ok(!isOre("minecraft:stone") && !isOre("minecraft:diamond_block"));
  assert.ok(isDiamondOre("minecraft:deepslate_diamond_ore") && !isDiamondOre("minecraft:diamond_block"));
  assert.ok(isSapling("minecraft:cherry_sapling") && isSapling("minecraft:mangrove_propagule"));
  assert.ok(!isSapling("minecraft:oak_leaves"));
});

test("kills and deaths map to counters", () => {
  assert.deepEqual(killCounters("minecraft:husk"), ["kills", "kills_zombie"]);
  assert.deepEqual(killCounters("minecraft:creeper"), ["kills", "kills_creeper"]);
  assert.deepEqual(killCounters("minecraft:cow"), [], "animals are not monsters");
  assert.deepEqual(killCounters("minecraft:wither"), ["kills", "kill_wither"]);
  assert.deepEqual(deathCounters("entityExplosion", "minecraft:creeper"), ["deaths", "death_creeper"]);
  assert.deepEqual(deathCounters("lava", undefined), ["deaths", "death_lava"]);
  assert.deepEqual(deathCounters("fall", undefined), ["deaths", "death_fall"]);
});

test("armor sets need all four pieces", () => {
  const dia = ["minecraft:diamond_helmet", "minecraft:diamond_chestplate", "minecraft:diamond_leggings", "minecraft:diamond_boots"];
  assert.deepEqual(armorCounters(dia), ["armor_diamond"]);
  assert.deepEqual(armorCounters([...dia.slice(0, 3), "minecraft:iron_boots"]), []);
  assert.deepEqual(armorCounters([undefined, undefined, undefined, undefined]), []);
  assert.deepEqual(armorCounters(dia.map((id) => id.replace("diamond", "netherite"))), ["armor_netherite"]);
});

test("events: 5/20/50 taken part, every wave-1 event once, the special ones", () => {
  let c = {};
  const take = (type) => { c = { ...c, ...eventCounters(c, type) }; };
  for (let i = 0; i < 4; i++) take("storm");
  assert.equal(c.events, 4);
  assert.equal(c.seen_wave1, 1, "the same event four times is still one kind");
  take("mining_rush");
  assert.deepEqual(evaluate(c, {}).map((a) => a.name), ["Mittendrin statt nur dabei"]);
  take("lucky_day");
  assert.equal(c.seen_wave1, 3);
  assert.ok(evaluate(c, {}).map((a) => a.name).includes("Hab ich alles schon gesehen"));
  for (let i = 0; i < 44; i++) take("storm");
  assert.ok(evaluate(c, {}).map((a) => a.name).includes("Partylöwe"));
  assert.equal(eventCounters({}, "meteor").seen_wave1, undefined, "types of later waves don't touch wave 1");
  const first = (counters) => evaluate(counters, {}).map((a) => a.name);
  assert.deepEqual(first({ rush_ores: 100 }), ["Goldrausch"]);
  assert.deepEqual(first({ lucky_xp: 1000 }), ["Glückspilz"]);
  assert.deepEqual(first({ lightning_survived: 1 }), ["Geistesblitz"]);
  assert.equal(CATALOG.find((a) => a.id === "seen_wave1").tiers[0].at, EVENT_WAVES[1].length);
});

test("wave 2, night dangers and together", () => {
  let c = {};
  const take = (type, n = 1) => { c = { ...c, ...eventCounters(c, type, n) }; };
  take("storm");
  take("blood_moon");
  take("zombie_invasion");
  assert.equal(c.seen_wave1, 1);
  assert.equal(c.seen_wave2, 2);
  take("bounty", 3);
  assert.equal(c.seen_wave2, 3);
  const names = evaluate(c, {}).map((a) => a.name);
  assert.ok(names.includes("Hab ich alles schon gesehen II"));
  assert.ok(names.includes("Gemeinsam stark"), "the bounty had 3 hunters");
  assert.ok(!names.includes("Hab ich alles schon gesehen"), "wave 1 is not complete");
  assert.equal(CATALOG.find((a) => a.id === "seen_wave2").tiers[0].at, EVENT_WAVES[2].length);
  // invasion: the best single night counts, not the sum
  let k = {};
  for (let i = 0; i < 15; i++) k = { ...k, ...invasionKill(k) };
  k.inv_now = 0; // next night
  for (let i = 0; i < 12; i++) k = { ...k, ...invasionKill(k) };
  assert.deepEqual([k.inv_now, k.invasion_best], [12, 15]);
  assert.deepEqual(evaluate(k, {}), []);
  for (let i = 0; i < 8; i++) k = { ...k, ...invasionKill(k) };
  assert.deepEqual(evaluate(k, {}).map((a) => a.name), ["Hirn-Rissig"]);
  const first = (counters) => evaluate(counters, {}).map((a) => a.name);
  assert.deepEqual(first({ blood_wolves: 10 }), ["Wer hat Angst vorm bösen Wolf?"]);
  assert.deepEqual(first({ bounties: 1 }), ["Kopfgeldjäger"]);
});

test("wave 3, the world-changing specials and the meta achievements", () => {
  let c = {};
  const take = (type, n = 1) => { c = { ...c, ...eventCounters(c, type, n) }; };
  for (const t of ["meteor", "shooting_stars", "treasure"]) take(t);
  assert.equal(c.seen_wave3, 3);
  take("haunted");
  let names = evaluate(c, {}).map((a) => a.name);
  assert.ok(names.includes("Hab ich alles schon gesehen III"));
  assert.ok(!names.includes("Wetterfest und Weltenbummler"), "storm still missing");
  take("storm");
  names = evaluate(c, {}).map((a) => a.name);
  assert.ok(names.includes("Wetterfest und Weltenbummler"));
  for (const t of ["mining_rush", "lucky_day"]) take(t);
  for (const t of ["blood_moon", "zombie_invasion", "bounty"]) take(t);
  names = evaluate(c, {}).map((a) => a.name);
  assert.ok(names.includes("Schatzkammer") && names.includes("Nachtwache"));
  // categories cover every event exactly once, and match the waves
  const all = Object.values(EVENT_CATEGORIES).flat().sort();
  assert.deepEqual(all, Object.values(EVENT_WAVES).flat().sort());
  for (const [cat, types] of Object.entries(EVENT_CATEGORIES)) {
    assert.equal(CATALOG.find((a) => a.id === `cat_${cat}`).tiers.at(-1).at, types.length, `${cat}: last tier = all events`);
  }
  assert.equal(CATALOG.find((a) => a.id === "seen_wave3").tiers[0].at, EVENT_WAVES[3].length);
  const first = (counters) => evaluate(counters, {}).map((a) => a.name);
  assert.deepEqual(first({ meteor_hit: 1 }), ["Volltreffer"]);
  assert.deepEqual(first({ stars: 10 }), ["Sterntaler"]);
  assert.deepEqual(first({ treasures: 1 }), ["Schatzsucher"]);
  assert.deepEqual(first({ curses: 1 }), ["Geisterjäger"]);
  assert.deepEqual(first({ together: 10 }), ["Gemeinsam stark", "Unzertrennlich"]);
});

test("wave 4: creepers and witches, mob category in two tiers", () => {
  let c = {};
  const take = (type) => { c = { ...c, ...eventCounters(c, type) }; };
  for (const t of ["blood_moon", "zombie_invasion", "bounty", "haunted"]) take(t);
  let names = evaluate(c, {}).map((a) => a.name);
  assert.ok(names.includes("Nachtwache") && !names.includes("Herr der Nacht"));
  take("creeper_chaos");
  take("witch_coven");
  names = evaluate(c, {}).map((a) => a.name);
  assert.ok(names.includes("Herr der Nacht") && names.includes("Hab ich alles schon gesehen IV"));
  const first = (counters) => evaluate(counters, {}).map((a) => a.name);
  assert.deepEqual(first({ chaos_creepers: 10 }), ["Knallhart"]);
  assert.deepEqual(first({ charged_creepers: 1 }), ["Entschärft"]);
  assert.deepEqual(first({ covens: 1 }), ["Hexenmeister"]);
});

test("achievements of another pack: checked, under its own name only, gone when it is forgotten", () => {
  const entry = { id: "demo_first", group: "Demo", counter: "demo_first", tiers: [{ at: 1, name: "Demo eins", desc: "Zum Testen" }, { at: 5, name: "Demo fünf", desc: "Zum Testen" }] };
  const before = flatCatalog().length;
  assert.deepEqual(cleanEntry("demo", { ...entry, extra: 1 }), entry, "copied, nothing else taken along");
  for (const bad of [
    { ...entry, id: "kills" }, { ...entry, counter: "kills" }, { ...entry, id: "other_first" }, { ...entry, group: "" },
    { ...entry, tiers: [] }, { ...entry, tiers: [{ at: 5, name: "a", desc: "b" }, { at: 5, name: "c", desc: "d" }] },
    { ...entry, tiers: [{ at: "1", name: "a", desc: "b" }] }, { ...entry, tiers: [{ at: 1, name: "a" }] }, null, "x",
  ]) assert.equal(register("demo", bad), false, JSON.stringify(bad));
  assert.equal(register("Demo!", entry), false, "the name of the pack: small letters only");
  assert.equal(flatCatalog().length, before);

  assert.ok(register("demo", entry));
  assert.ok(register("demo", entry), "again: replaced, not doubled");
  assert.equal(flatCatalog().length, before + 2);
  assert.deepEqual(flatCatalog().at(-1), { id: "demo_first", tier: 2, tiers: 2, group: "Demo", name: "Demo fünf", desc: "Zum Testen" });

  const counters = { kills: 3, demo_first: 2 };
  assert.deepEqual(extCounters("demo", counters, { demo_first: 5, kills: 99, demo_other: 1, time: 1e9 }), { demo_first: 5 });
  assert.equal(extCounters("demo", counters, { demo_first: 2 }), null);
  assert.equal(extCounters("nobody", counters, { demo_first: 9 }), null);
  const unlocked = {};
  assert.deepEqual(evaluate({ demo_first: 5 }, unlocked).map((a) => a.name), ["Demo eins", "Demo fünf"]);

  assert.ok(forget("demo"));
  assert.equal(flatCatalog().length, before);
  assert.deepEqual(evaluate({ demo_first: 99 }, {}), [], "its achievements are not known any more");
  assert.deepEqual(unlocked, { demo_first: 2 }, "what was reached stays reached");
});

test("titles: a few special tiers give one, and a player may wear only what they reached", () => {
  const titled = flatCatalog().filter((e) => e.title);
  assert.ok(titled.length >= 10 && titled.length <= 25, `${titled.length} titles`);
  assert.equal(new Set(titled.map((e) => e.title)).size, titled.length, "no title twice");
  for (const e of titled) assert.ok(e.title.length <= 24 && !e.title.includes("§"), e.title);

  assert.equal(titleOf("kill_dragon:1"), "Drachenbezwinger");
  assert.equal(titleOf("kills:1"), null, "the first tier of many has none");
  assert.equal(titleOf("nothing:1"), null);
  assert.equal(titleOf(undefined), null);
  assert.deepEqual(titlesFor({}), []);
  assert.deepEqual(titlesFor({ kills: 2, kill_dragon: 1 }).map((t) => t.title), ["Drachenbezwinger"]);
  assert.deepEqual(titlesFor({ kills: 3, kill_dragon: 1 }).map((t) => t.key), ["kills:3", "kill_dragon:1"]);
  assert.equal(evaluate({ kill_dragon: 1 }, {})[0].title, "Drachenbezwinger");
  assert.equal(evaluate({ kills: 10 }, {})[0].title, undefined);

  assert.equal(nameWith("Steve", "Urgestein"), "§6[Urgestein]§r Steve");
  assert.equal(nameWith("Steve", null), "Steve");
});

test("titles of another pack: taken along, and gone with it", () => {
  const entry = { id: "demo_x", group: "Demo", counter: "demo_x", tiers: [{ at: 1, name: "Demo-Titel", desc: "Zum Testen", title: "Testperson" }] };
  assert.equal(register("demo", { ...entry, tiers: [{ ...entry.tiers[0], title: "§4Rot" }] }), false, "no colours in a title");
  assert.equal(register("demo", { ...entry, tiers: [{ ...entry.tiers[0], title: "x".repeat(25) }] }), false);
  assert.ok(register("demo", entry));
  assert.equal(titleOf("demo_x:1"), "Testperson");
  assert.deepEqual(titlesFor({ demo_x: 1 }), [{ key: "demo_x:1", title: "Testperson", name: "Demo-Titel" }]);
  forget("demo");
  assert.equal(titleOf("demo_x:1"), null, "the name is plain again while that pack is off");
});

test("a title in the colours of the rainbow: only where a tier asks for it", () => {
  assert.equal(rainbowText("abc"), "§ca§6b§ec");
  assert.equal(rainbowText("Regenbogenhüter").replace(/§./g, ""), "Regenbogenhüter");
  assert.equal(nameWith("Steve", "Hüter", "rainbow"), "§6[§cH§6ü§et§ae§br§6]§r Steve");
  assert.equal(nameWith("Steve", "Urgestein", null), "§6[Urgestein]§r Steve");
  assert.equal(nameWith("Steve", null, "rainbow"), "Steve");
  const entry = { id: "demo_r", group: "Demo", counter: "demo_r", tiers: [
    { at: 1, name: "Demo bunt", desc: "Zum Testen", title: "Bunt", titleStyle: "rainbow" },
    { at: 2, name: "Demo schlicht", desc: "Zum Testen", title: "Schlicht", titleStyle: "blink" },
    { at: 3, name: "Demo ohne", desc: "Zum Testen", titleStyle: "rainbow" }] };
  assert.ok(register("demo", entry));
  assert.equal(titleStyleOf("demo_r:1"), "rainbow");
  assert.equal(titleStyleOf("demo_r:2"), null, "an unknown style is dropped");
  assert.equal(titleStyleOf("demo_r:3"), null, "no title, no style");
  assert.equal(titleStyleOf("kill_dragon:1"), null);
  assert.deepEqual(titlesFor({ demo_r: 2 }).map((t) => t.style), ["rainbow", undefined]);
  assert.equal(evaluate({ demo_r: 1 }, {})[0].titleStyle, "rainbow");
  forget("demo");
});
