// Weihnachtsdeko - how many candles of the Advent wreath burn on a day; without @minecraft/server
// (tests/kranz.test.mjs). A day is {y, m, d} in German time (calendar.js), month 1..12.
//
// From the first Advent on one more candle every Sunday; after the fourth Advent all four burn - through Christmas
// and the whole next year up to the end of October. On 1 November they go out and wait for the next first Advent.

const DAY = 24 * 3600 * 1000;

const utc = (day) => Date.UTC(day.y, day.m - 1, day.d);

/** the first Sunday of Advent of `year`: four Sundays before Christmas, the fourth on or before 24 December */
export function firstAdvent(year) {
  const eve = new Date(Date.UTC(year, 11, 24));
  const fourth = 24 - eve.getUTCDay(); // getUTCDay: 0 = Sunday
  const t = new Date(Date.UTC(year, 11, fourth - 21));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** burning candles on `day`: 0..4 */
export function candlesOn(day) {
  if (day.m <= 10) return 4;
  const since = utc(day) - utc(firstAdvent(day.y));
  if (since < 0) return 0;
  return Math.min(4, 1 + Math.floor(since / (7 * DAY)));
}

/** "date 2026-12-20" / "date off" from the console (for trying it out) -> {date: "2026-12-20" | null} or null */
export function parseControl(message) {
  const m = /^date\s+(off|\d{4}-\d{2}-\d{2})$/.exec(String(message ?? "").trim());
  if (!m) return null;
  return { date: m[1] === "off" ? null : m[1] };
}
