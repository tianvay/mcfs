// Feiertage - the advent calendar (module "advent"), rules without @minecraft/server (tests/holidays.test.mjs).
//
// 1 to 24 December: one door a day, the same gift for everybody. Doors that were missed can be opened until
// 6 January ("late"). The season is named after its December: 6 January 2027 still belongs to season 2026.

export const ID = "advent";
export const TITLE = "Adventskalender";
export const DOORS = 24;
export const CATCH_UP_UNTIL = { m: 1, d: 6 }; // last day to open missed doors

const MC = (id) => `minecraft:${id}`;

/** records the gift can be: one of them at random */
export const DISCS = ["13", "cat", "blocks", "chirp", "far", "mall", "mellohi", "stal", "strad", "ward", "wait"]
  .map((n) => MC(`music_disc_${n}`));

/**
 * The gifts. items: {id, n, name} (name = German, for chat and portal); disc: true = a record from DISCS;
 * ench: {enchantment: level}. taler: Sterntaler - booked by the shop pack (without it they are left out).
 */
export const GIFTS = [
  { day: 1, items: [{ id: MC("cookie"), n: 16, name: "Kekse" }] },
  { day: 2, taler: 5, items: [{ id: MC("bread"), n: 8, name: "Brot" }] },
  { day: 3, items: [{ id: MC("torch"), n: 16, name: "Fackeln" }, { id: MC("lantern"), n: 8, name: "Laternen" }] },
  { day: 4, items: [{ id: MC("saddle"), n: 1, name: "Sattel" }] },
  { day: 5, items: [{ id: MC("ender_pearl"), n: 4, name: "Enderperlen" }] },
  { day: 6, note: "Nikolaus", items: [
    { id: MC("iron_boots"), n: 1, name: "Eisenstiefel mit Schutz I", ench: { protection: 1 } },
    { id: MC("cookie"), n: 16, name: "Kekse" }] },
  { day: 7, items: [{ id: MC("emerald"), n: 10, name: "Smaragde" }] },
  { day: 8, taler: 5, items: [{ id: MC("pumpkin_pie"), n: 8, name: "Kürbiskuchen" }] },
  { day: 9, items: [{ id: MC("cake"), n: 1, name: "Kuchen" }] },
  { day: 10, items: [{ id: MC("diamond"), n: 2, name: "Diamanten" }] },
  { day: 11, items: [{ id: MC("stone_bricks"), n: 32, name: "Steinziegel" }, { id: MC("glass"), n: 16, name: "Glas" }] },
  { day: 12, items: [{ id: MC("experience_bottle"), n: 16, name: "Erfahrungsfläschchen" }] },
  { day: 13, items: [{ id: MC("gold_ingot"), n: 8, name: "Goldbarren" }] },
  { day: 14, items: [{ id: MC("name_tag"), n: 2, name: "Namensschilder" }] },
  { day: 15, taler: 5, items: [{ id: MC("golden_carrot"), n: 8, name: "Goldene Karotten" }] },
  { day: 16, items: [{ id: MC("firework_rocket"), n: 16, name: "Feuerwerksraketen" }] },
  { day: 17, items: [{ id: MC("golden_apple"), n: 2, name: "Goldene Äpfel" }] },
  { day: 18, items: [{ disc: true, n: 1, name: "Schallplatte" }] },
  { day: 19, items: [{ id: MC("diamond"), n: 3, name: "Diamanten" }] },
  { day: 20, taler: 5, items: [{ id: MC("cooked_beef"), n: 16, name: "Steaks" }] },
  { day: 21, items: [{ id: MC("bone_meal"), n: 32, name: "Knochenmehl" }] },
  { day: 22, items: [{ id: MC("glowstone"), n: 16, name: "Leuchtsteine" }] },
  { day: 23, items: [{ id: MC("totem_of_undying"), n: 1, name: "Totem der Unsterblichkeit" }] },
  { day: 24, note: "Heiligabend", items: [
    { id: MC("elytra"), n: 1, name: "Elytren" },
    { id: MC("firework_rocket"), n: 32, name: "Feuerwerksraketen" }] },
];

export const giftOf = (door) => GIFTS.find((g) => g.day === door);

/** "5 Sterntaler + 8 Brot" */
export function giftText(gift) {
  const parts = gift.items.map((i) => (i.n > 1 ? `${i.n} ${i.name}` : i.name));
  if (gift.taler) parts.unshift(`${gift.taler} Sterntaler`);
  return parts.join(" + ");
}

/**
 * Is it advent season on `day`? {year, day} with day = day of December (1..31), 32 after New Year
 * (all doors can be caught up), or null outside 1 December .. 6 January.
 */
export function season(day) {
  if (day.m === 12) return { year: day.y, day: day.d };
  if (day.m === 1 && day.d <= CATCH_UP_UNTIL.d) return { year: day.y - 1, day: 32 };
  return null;
}

/** the season the portal should show outside the calendar time: the last December */
export const lastSeasonYear = (day) => (day.m === 12 ? day.y : day.y - 1);

/** state of one door: open (already opened), today, late (missed, can be caught up), locked (wait = days to go) */
export function doorState(door, today, opened) {
  if (opened.includes(door)) return { state: "open" };
  if (door === today) return { state: "today" };
  if (door < today) return { state: "late" };
  return { state: "locked", wait: door - today };
}

/** doors the player can open now (today's first, then the missed ones in order) */
export function openable(today, opened) {
  const doors = [];
  for (let door = 1; door <= DOORS; door++) if (door <= today && !opened.includes(door)) doors.push(door);
  return doors.sort((a, b) => (b === today) - (a === today) || a - b);
}

/** stored value (dynamic property) -> opened doors of `year`; another year counts as nothing opened */
export function readDoors(raw, year) {
  try {
    const v = JSON.parse(raw);
    if (v?.y !== year || !Array.isArray(v.d)) return [];
    return [...new Set(v.d.filter((n) => Number.isInteger(n) && n >= 1 && n <= DOORS))].sort((a, b) => a - b);
  } catch {
    return [];
  }
}

export const writeDoors = (year, doors) => JSON.stringify({ y: year, d: [...doors].sort((a, b) => a - b) });
