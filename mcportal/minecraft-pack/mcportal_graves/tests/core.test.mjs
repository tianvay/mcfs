// node --test mcportal/minecraft-pack/mcportal_graves/tests/core.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dimName, equipmentSlot, formatWhen, inscription, listEntry, nameTag, respawnHint, STATE_FULL, STATE_PLAIN,
  STATE_TAKEN, surplus, takenMessage, xpKept,
} from "../scripts/core.js";

const grave = (over = {}) => ({
  id: "-4294967295", owner: "Steve", t: Date.UTC(2026, 11, 3, 16, 42), dim: "minecraft:overworld",
  x: 12.5, y: 64, z: -7.5, state: STATE_FULL, xp: 30, ...over,
});

test("time of death in German time, winter and summer", () => {
  assert.equal(formatWhen(Date.UTC(2026, 11, 3, 16, 42)), "03.12.2026 um 17:42 Uhr");
  assert.equal(formatWhen(Date.UTC(2026, 6, 1, 22, 5)), "02.07.2026 um 00:05 Uhr");
  // the night the clocks change: 00:59 UTC is still winter time, 01:00 UTC summer time
  assert.equal(formatWhen(Date.UTC(2026, 2, 29, 0, 59)), "29.03.2026 um 01:59 Uhr");
  assert.equal(formatWhen(Date.UTC(2026, 2, 29, 1, 0)), "29.03.2026 um 03:00 Uhr");
});

test("half of the experience waits in the stone", () => {
  assert.equal(xpKept(0), 0);
  assert.equal(xpKept(1), 0);
  assert.equal(xpKept(315), 157);
  assert.equal(xpKept(undefined), 0);
  assert.equal(xpKept(-5), 0);
});

test("only the newest five stones of a player stay", () => {
  const list = [];
  for (let i = 1; i <= 7; i++) list.push(grave({ id: `s${i}`, t: i }));
  list.push(grave({ id: "a1", owner: "Alex", t: 0 }));
  assert.deepEqual(surplus(list, "Steve"), ["s2", "s1"]);
  assert.deepEqual(surplus(list, "Alex"), []);
  assert.deepEqual(surplus(list.slice(0, 5), "Steve"), []);
  assert.deepEqual(surplus(list, "Steve", 6), ["s1"]);
});

test("inscription: everybody reads who and when, the rest depends on the state", () => {
  const first = "§7† §fSteve§7 starb hier am §f03.12.2026 um 17:42 Uhr§7.";
  assert.deepEqual(inscription(grave(), true), [first]);
  assert.equal(inscription(grave(), false).length, 2);
  assert.match(inscription(grave(), false)[1], /nur Steve kann sie holen/);
  assert.match(inscription(grave({ state: STATE_TAKEN }), false)[1], /abgeholt/);
  assert.match(inscription(grave({ state: STATE_TAKEN }), true)[1], /abgeholt/);
  assert.deepEqual(inscription(grave({ state: STATE_PLAIN }), false), [first]);
  assert.equal(nameTag(grave()), "§7† §fSteve");
});

test("hint after the respawn names the place", () => {
  assert.match(respawnHint(grave()), /§e12 64 -8§6 \(Oberwelt\)\. Klicke ihn an/);
  assert.doesNotMatch(respawnHint(grave({ state: STATE_PLAIN })), /Klicke/);
  assert.equal(dimName("minecraft:the_end"), "Ende");
  assert.equal(dimName("mcfs:skybound"), "Himmelswelt");
  assert.equal(dimName("other:moon"), "moon");
});

test("message when the things come back", () => {
  assert.equal(takenMessage(0, 0), "§aDu hast deine Sachen zurück.");
  assert.match(takenMessage(157, 0), /\+157 Erfahrung/);
  assert.match(takenMessage(0, 1), /Ein Stapel passte .* liegt vor dir/);
  assert.match(takenMessage(0, 3), /3 Stapel passten .* liegen vor dir/);
});

test("the portal gets whole blocks and no experience", () => {
  assert.deepEqual(listEntry(grave()), {
    id: "-4294967295", owner: "Steve", t: Date.UTC(2026, 11, 3, 16, 42), dim: "minecraft:overworld",
    x: 12, y: 64, z: -8, state: STATE_FULL,
  });
  assert.equal(equipmentSlot(0), 36);
  assert.equal(equipmentSlot(4), 40);
});
