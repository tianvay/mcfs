// node --test mcportal/minecraft-pack/mcportal_xmas/tests/
import assert from "node:assert/strict";
import { test } from "node:test";

import { berlinDate, parseIso } from "../scripts/calendar.js";
import { candlesOn, firstAdvent, parseControl } from "../scripts/kranz.js";

const day = (iso) => parseIso(iso);

test("first Advent: four Sundays before Christmas, also when the 24th is a Sunday", () => {
  assert.deepEqual(firstAdvent(2026), { y: 2026, m: 11, d: 29 });
  assert.deepEqual(firstAdvent(2027), { y: 2027, m: 11, d: 28 });
  assert.deepEqual(firstAdvent(2028), { y: 2028, m: 12, d: 3 }); // 24.12.2028 is the fourth Advent itself
  assert.deepEqual(firstAdvent(2029), { y: 2029, m: 12, d: 2 });
  assert.deepEqual(firstAdvent(2030), { y: 2030, m: 12, d: 1 });
  assert.deepEqual(firstAdvent(2033), { y: 2033, m: 11, d: 27 }); // earliest possible
});

test("Advent 2026: one more candle every Sunday", () => {
  const expect = {
    "2026-11-01": 0, "2026-11-28": 0, "2026-11-29": 1, "2026-12-05": 1, "2026-12-06": 2, "2026-12-12": 2,
    "2026-12-13": 3, "2026-12-19": 3, "2026-12-20": 4, "2026-12-24": 4, "2026-12-31": 4,
  };
  for (const [iso, n] of Object.entries(expect)) assert.equal(candlesOn(day(iso)), n, iso);
});

test("after Advent all four burn until the end of October, out from 1 November", () => {
  for (const iso of ["2027-01-01", "2027-03-15", "2027-07-31", "2027-10-31"]) assert.equal(candlesOn(day(iso)), 4, iso);
  for (const iso of ["2027-11-01", "2027-11-27"]) assert.equal(candlesOn(day(iso)), 0, iso);
  assert.equal(candlesOn(day("2027-11-28")), 1);
  // a late Advent: still dark in early December
  assert.equal(candlesOn(day("2028-12-02")), 0);
  assert.equal(candlesOn(day("2028-12-03")), 1);
  assert.equal(candlesOn(day("2028-12-24")), 4);
});

test("the candle changes at midnight German time", () => {
  assert.equal(candlesOn(berlinDate(Date.parse("2026-12-05T22:59:00Z"))), 1);
  assert.equal(candlesOn(berlinDate(Date.parse("2026-12-05T23:00:00Z"))), 2);
});

test("console: date for trying it out", () => {
  assert.deepEqual(parseControl("date 2026-12-20"), { date: "2026-12-20" });
  assert.deepEqual(parseControl(" date off "), { date: null });
  for (const bad of ["", "date", "date 20.12.2026", "reset", null]) assert.equal(parseControl(bad), null, String(bad));
});
