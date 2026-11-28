// node --test mcportal/minecraft-pack/mcportal_holidays/tests/
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DISCS, DOORS, doorState, giftOf, GIFTS, giftText, lastSeasonYear, openable, readDoors, season, writeDoors,
} from "../scripts/advent.js";
import { berlinDate, isoDate, parseIso } from "../scripts/calendar.js";
import { HOLIDAYS, parseControl, propOf, seenProp } from "../scripts/core.js";

const at = (iso) => Date.parse(iso);

test("German time: the day changes at midnight in Berlin, not in UTC", () => {
  // winter (CET, UTC+1)
  assert.deepEqual(berlinDate(at("2026-11-30T22:59:59Z")), { y: 2026, m: 11, d: 30 });
  assert.deepEqual(berlinDate(at("2026-11-30T23:00:00Z")), { y: 2026, m: 12, d: 1 });
  assert.deepEqual(berlinDate(at("2026-12-31T23:00:00Z")), { y: 2027, m: 1, d: 1 });
  // summer (CEST, UTC+2), switch on the last Sundays of March and October at 01:00 UTC
  assert.deepEqual(berlinDate(at("2026-07-14T22:00:00Z")), { y: 2026, m: 7, d: 15 });
  assert.deepEqual(berlinDate(at("2026-03-29T00:59:00Z")), { y: 2026, m: 3, d: 29 });
  assert.deepEqual(berlinDate(at("2026-03-28T22:30:00Z")), { y: 2026, m: 3, d: 28 }); // still CET: 23:30
  assert.deepEqual(berlinDate(at("2026-10-24T22:30:00Z")), { y: 2026, m: 10, d: 25 }); // still CEST: 00:30
  assert.deepEqual(berlinDate(at("2026-10-25T22:30:00Z")), { y: 2026, m: 10, d: 25 }); // CET again: 23:30
});

test("dates: ISO text in and out, impossible days refused", () => {
  assert.equal(isoDate({ y: 2026, m: 12, d: 5 }), "2026-12-05");
  assert.deepEqual(parseIso("2026-12-05"), { y: 2026, m: 12, d: 5 });
  for (const bad of ["2026-02-30", "2026-13-01", "26-12-05", "", null, "2026-12-5"]) assert.equal(parseIso(bad), null, bad);
});

test("season: 1 December to 6 January, named after its December", () => {
  assert.equal(season({ y: 2026, m: 11, d: 30 }), null);
  assert.deepEqual(season({ y: 2026, m: 12, d: 1 }), { year: 2026, day: 1 });
  assert.deepEqual(season({ y: 2026, m: 12, d: 31 }), { year: 2026, day: 31 });
  assert.deepEqual(season({ y: 2027, m: 1, d: 6 }), { year: 2026, day: 32 });
  assert.equal(season({ y: 2027, m: 1, d: 7 }), null);
  assert.equal(lastSeasonYear({ y: 2027, m: 3, d: 1 }), 2026);
  assert.equal(lastSeasonYear({ y: 2026, m: 12, d: 3 }), 2026);
});

test("doors: today, missed ones, locked ones with the days to go", () => {
  assert.deepEqual(doorState(5, 5, []), { state: "today" });
  assert.deepEqual(doorState(3, 5, []), { state: "late" });
  assert.deepEqual(doorState(3, 5, [3]), { state: "open" });
  assert.deepEqual(doorState(8, 5, []), { state: "locked", wait: 3 });
  // after Christmas and after New Year every door that is left can be caught up
  assert.deepEqual(doorState(24, 27, []), { state: "late" });
  assert.deepEqual(doorState(24, 32, []), { state: "late" });
});

test("openable: today's door first, then the missed ones in order", () => {
  assert.deepEqual(openable(5, [2]), [5, 1, 3, 4]);
  assert.deepEqual(openable(5, [1, 2, 3, 4, 5]), []);
  assert.deepEqual(openable(1, []), [1]);
  assert.equal(openable(32, []).length, DOORS);
});

test("storage: only the doors of the same season count", () => {
  const raw = writeDoors(2026, [3, 1, 2]);
  assert.deepEqual(readDoors(raw, 2026), [1, 2, 3]);
  assert.deepEqual(readDoors(raw, 2027), []);          // next December starts from the beginning
  assert.deepEqual(readDoors(undefined, 2026), []);
  assert.deepEqual(readDoors("kaputt", 2026), []);
  assert.deepEqual(readDoors(JSON.stringify({ y: 2026, d: [0, 25, 4, 4, "5"] }), 2026), [4]);
});

test("gifts: one per door, items with amount and German name, Elytra on Christmas Eve", () => {
  assert.equal(GIFTS.length, DOORS);
  for (let door = 1; door <= DOORS; door++) {
    const g = giftOf(door);
    assert.ok(g, `door ${door}`);
    assert.ok(g.items.length >= 1);
    for (const i of g.items) {
      assert.ok(i.disc || /^minecraft:[a-z_]+$/.test(i.id), `${door}: ${i.id}`);
      assert.ok(Number.isInteger(i.n) && i.n >= 1 && i.n <= 64, `${door}: ${i.n}`);
      assert.ok(i.name.length > 1);
    }
    assert.ok(g.taler === undefined || (Number.isInteger(g.taler) && g.taler <= 10));
  }
  assert.ok(giftOf(24).items.some((i) => i.id === "minecraft:elytra"));
  assert.equal(giftText(giftOf(2)), "5 Sterntaler + 8 Brot");
  assert.equal(giftText(giftOf(4)), "Sattel");
  assert.ok(DISCS.every((d) => d.startsWith("minecraft:music_disc_")));
});

test("holidays: every module has id, title and season; storage keys", () => {
  for (const h of HOLIDAYS) {
    assert.match(h.ID, /^[a-z]+$/);
    assert.equal(typeof h.TITLE, "string");
    assert.equal(typeof h.season, "function");
  }
  assert.equal(propOf("advent", "Steve"), "mcfs_hol:advent:Steve");
  assert.equal(seenProp("Alex"), "mcfs_hol:seen:Alex");
});

test("console commands: fixed words, checked numbers and names", () => {
  assert.deepEqual(parseControl("state"), { action: "state" });
  assert.deepEqual(parseControl("date 2026-12-05"), { action: "date", date: "2026-12-05" });
  assert.deepEqual(parseControl("date off"), { action: "date", date: null });
  assert.deepEqual(parseControl("reset advent 5 Sunny Day"), { action: "reset", holiday: "advent", door: 5, name: "Sunny Day" });
  assert.equal(parseControl("reset advent 25 Steve").action, "error");
  assert.equal(parseControl("reset advent 0 Steve").action, "error");
  assert.equal(parseControl("reset easter 1 Steve").action, "error");
  assert.equal(parseControl("reset advent 1 @a").action, "error");
  assert.equal(parseControl("give me diamonds").action, "error");
});
