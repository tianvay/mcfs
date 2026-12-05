// Feiertage - dates in German time, without @minecraft/server (tests/holidays.test.mjs).
//
// The script engine knows only UTC for sure, so German time is computed here: CET (UTC+1), and CEST (UTC+2) from
// the last Sunday in March 01:00 UTC to the last Sunday in October 01:00 UTC. A day is {y, m, d}, month 1..12.

const HOUR = 3600 * 1000;

function lastSundayUtc(year, month0) {
  const d = new Date(Date.UTC(year, month0 + 1, 0)); // last day of the month
  return Date.UTC(year, month0, d.getUTCDate() - d.getUTCDay());
}

/** offset of German time to UTC at the moment `ms`, in milliseconds */
export function berlinOffset(ms) {
  const y = new Date(ms).getUTCFullYear();
  const summer = ms >= lastSundayUtc(y, 2) + HOUR && ms < lastSundayUtc(y, 9) + HOUR;
  return summer ? 2 * HOUR : HOUR;
}

/** the day in Germany at the moment `ms` */
export function berlinDate(ms) {
  const t = new Date(ms + berlinOffset(ms));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

const pad = (n) => String(n).padStart(2, "0");
export const isoDate = (day) => `${day.y}-${pad(day.m)}-${pad(day.d)}`;

/** "2026-12-05" -> {y, m, d}; null for anything that is not a real day */
export function parseIso(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text ?? "").trim());
  if (!m) return null;
  const day = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  const t = new Date(Date.UTC(day.y, day.m - 1, day.d));
  return t.getUTCMonth() === day.m - 1 && t.getUTCDate() === day.d ? day : null;
}
