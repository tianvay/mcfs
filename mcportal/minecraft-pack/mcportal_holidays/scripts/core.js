// Feiertage - which holidays there are and the console commands, without @minecraft/server
// (tests/holidays.test.mjs).
//
// Every holiday is a module with the same shape:
//   ID        short name: log lines, dynamic properties, console commands ("advent")
//   TITLE     German name for the game and the portal
//   season(day) -> {year, ...} while the holiday is on, else null  (day = {y, m, d} in German time)
// main.js asks every module on every join and once a minute; a module that is not on does nothing.
// Planned later (only the shape is fixed so far):
//   birthday  dates from the portal's whitelist ("scriptevent mcfs:holiday birthdays Name=MM-DD;..."), stored in the
//             world; on the day: title, cake, firework, "Geburtstagskind" for everyone
//   newyear   31 December / 1 January: firework at midnight German time
//   easter    Easter Sunday (computed per year): egg hunt
import * as advent from "./advent.js";

export const HOLIDAYS = [advent];

export const holiday = (id) => HOLIDAYS.find((h) => h.ID === id);

/** world storage: what a player has of a holiday ("mcfs_hol:advent:<name>") and the day they were greeted */
export const PROP_PREFIX = "mcfs_hol:";
export const propOf = (id, name) => `${PROP_PREFIX}${id}:${name}`;
export const seenProp = (name) => `${PROP_PREFIX}seen:${name}`;

const NAME = /^[A-Za-z0-9](?:[A-Za-z0-9 _-]{0,30}[A-Za-z0-9_-])?(?:#\d{1,4})?$/;

/**
 * console / portal ("scriptevent mcfs:holiday <text>"):
 *   state                         everything into the log
 *   date 2026-12-05 | date off    pretend another day (tests; forgotten at the next start)
 *   reset advent <door> <name>    close a door again, so the player can open it once more
 */
export function parseControl(message) {
  const text = String(message ?? "").trim();
  if (text === "state") return { action: "state" };
  if (text === "date off") return { action: "date", date: null };
  let m = /^date (\S+)$/.exec(text);
  if (m) return { action: "date", date: m[1] };
  m = /^reset ([a-z]+) (\d{1,2}) (.+)$/.exec(text);
  if (m) {
    const h = holiday(m[1]);
    const door = Number(m[2]);
    const name = m[3].trim();
    if (!h || !h.DOORS) return { action: "error", message: `unbekannter Feiertag: ${m[1]}` };
    if (door < 1 || door > h.DOORS) return { action: "error", message: "ungültiges Türchen" };
    if (!NAME.test(name) || name.includes("  ")) return { action: "error", message: "ungültiger Spielername" };
    return { action: "reset", holiday: h.ID, door, name };
  }
  return { action: "error", message: `unbekannt: ${text.slice(0, 40)}` };
}
