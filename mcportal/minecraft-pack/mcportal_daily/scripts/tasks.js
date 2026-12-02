// Tagesaufgaben - the rules, without @minecraft/server (tests/daily.test.mjs).
//
// Every player gets three tasks a day (German time): one easy, one medium, one hard, from three different themes,
// none of yesterday's. The choice comes from a small random generator seeded with name + date, so it is the same
// after a restart and can be checked in tests. main.js turns game events into plain events
//   {kind: "break"|"place", id, states}   {kind: "kill"|"breed"|"shear"|"eat", id}
//   {kind: "dist", mode, dim, blocks}      {kind: "xp", amount}      {kind: "biome", id}
// and asks advance() how far each task gets.

export const PROP_PREFIX = "mcfs_daily:"; // + player name -> JSON, see readPlayer()
export const TIERS = ["easy", "medium", "hard"];
export const TIER_TEXT = { easy: "leicht", medium: "mittel", hard: "schwer" };
export const REWARDS = { easy: 2, medium: 3, hard: 5, bonus: 5 };

const mc = (...ids) => new Set(ids.map((id) => (id.includes(":") ? id : `minecraft:${id}`)));

const FOODS = mc(
  "apple", "golden_apple", "enchanted_golden_apple", "bread", "cookie", "pumpkin_pie",
  "carrot", "golden_carrot", "potato", "baked_potato", "poisonous_potato", "beetroot", "melon_slice",
  "sweet_berries", "glow_berries", "chorus_fruit", "dried_kelp", "honey_bottle",
  "beef", "cooked_beef", "porkchop", "cooked_porkchop", "chicken", "cooked_chicken", "mutton", "cooked_mutton",
  "rabbit", "cooked_rabbit", "cod", "cooked_cod", "salmon", "cooked_salmon", "tropical_fish", "pufferfish",
  "rotten_flesh", "spider_eye", "mushroom_stew", "rabbit_stew", "beetroot_soup", "suspicious_stew",
);
const ZOMBIES = mc("zombie", "husk", "drowned", "zombie_villager", "zombie_villager_v2", "mcfs:boss_zombie");
const SKELETONS = mc("skeleton", "stray", "bogged", "mcfs:boss_skeleton");
const SPIDERS = mc("spider", "cave_spider", "mcfs:boss_spider");
const MONSTERS = new Set([
  ...ZOMBIES, ...SKELETONS, ...SPIDERS,
  ...mc("creeper", "witch", "enderman", "slime", "phantom", "pillager", "vindicator", "evocation_illager", "ravager",
    "vex", "silverfish", "blaze", "ghast", "magma_cube", "wither_skeleton", "piglin_brute", "hoglin", "zoglin",
    "guardian", "elder_guardian", "shulker", "endermite", "breeze", "creaking", "parched", "zombie_pigman", "warden",
    "mcfs:coven_witch"),
]);
const STONE = mc("stone", "cobblestone", "deepslate", "cobbled_deepslate", "granite", "diorite", "andesite", "tuff");
const CROPS = mc("wheat", "carrots", "potatoes", "beetroot");
const TORCHES = mc("torch", "soul_torch", "copper_torch");
const NOT_WOOD = mc("pumpkin_stem", "melon_stem", "mushroom_stem");
const WALK_MODES = new Set(["walk", "swim", "boat", "minecart", "horse", "ride", "elytra"]); // not "fly"
const RIDE_MODES = new Set(["boat", "horse"]);

// The sky world of the pack mcportal_skybound. Its task is offered only while that dimension exists in the world
// (main.js looks and sets WORLD.skyworld) - the daily tasks do not need that pack.
export const SKY_DIM = "mcfs:skybound";
/** What the world offers right now, next to what a player has earned (flags): unlocks tasks with `needs`. */
export const WORLD = {};

const isWood = (id) => /^minecraft:(?!stripped_)[a-z_]+_(log|stem)$/.test(id) && !NOT_WOOD.has(id);
const isSapling = (id) => id.endsWith("_sapling") || id === "minecraft:mangrove_propagule";

/**
 * The catalog. `count(ev)` -> how far this event gets the task (0 = not at all). A task with `distinct` counts
 * different ids only (food3, biomes). `needs` = a flag the player must have (see FLAGS).
 */
export const TASKS = [
  // easy
  { id: "wood", tier: "easy", theme: "mining", goal: 32, text: "32 Holzstämme fällen",
    count: (e) => +(e.kind === "break" && isWood(e.id)) },
  { id: "stone", tier: "easy", theme: "mining", goal: 64, text: "64 Stein abbauen",
    count: (e) => +(e.kind === "break" && STONE.has(e.id)) },
  { id: "saplings", tier: "easy", theme: "farming", goal: 10, text: "10 Setzlinge pflanzen",
    count: (e) => +(e.kind === "place" && isSapling(e.id)) },
  { id: "harvest", tier: "easy", theme: "farming", goal: 20, text: "20 reife Feldfrüchte ernten",
    count: (e) => +(e.kind === "break" && CROPS.has(e.id) && Number(e.states?.growth) >= 7) },
  { id: "cane", tier: "easy", theme: "farming", goal: 10, text: "10 Zuckerrohr ernten",
    count: (e) => +(e.kind === "break" && e.id === "minecraft:reeds") },
  { id: "torches", tier: "easy", theme: "building", goal: 16, text: "16 Fackeln aufstellen",
    count: (e) => +(e.kind === "place" && TORCHES.has(e.id)) },
  { id: "place", tier: "easy", theme: "building", goal: 100, text: "100 Blöcke setzen",
    count: (e) => +(e.kind === "place") },
  { id: "food3", tier: "easy", theme: "food", goal: 3, text: "3 verschiedene Lebensmittel essen", distinct: true,
    count: (e) => +(e.kind === "eat" && FOODS.has(e.id)) },
  // medium
  { id: "coal", tier: "medium", theme: "mining", goal: 20, text: "20 Kohle-Erz abbauen",
    count: (e) => +(e.kind === "break" && mc("coal_ore", "deepslate_coal_ore").has(e.id)) },
  { id: "iron", tier: "medium", theme: "mining", goal: 10, text: "10 Eisen-Erz abbauen",
    count: (e) => +(e.kind === "break" && isIronOre(e.id)) },
  { id: "zombies", tier: "medium", theme: "fighting", goal: 10, text: "10 Zombies besiegen",
    count: (e) => +(e.kind === "kill" && ZOMBIES.has(e.id)) },
  { id: "skeletons", tier: "medium", theme: "fighting", goal: 5, text: "5 Skelette besiegen",
    count: (e) => +(e.kind === "kill" && SKELETONS.has(e.id)) },
  { id: "monsters", tier: "medium", theme: "fighting", goal: 15, text: "15 Monster besiegen",
    count: (e) => +(e.kind === "kill" && MONSTERS.has(e.id)) },
  { id: "breed", tier: "medium", theme: "animals", goal: 2, text: "2 Tiere züchten",
    count: (e) => +(e.kind === "breed") },
  { id: "shear", tier: "medium", theme: "animals", goal: 5, text: "5 Schafe scheren",
    count: (e) => +(e.kind === "shear" && e.id === "minecraft:sheep") },
  { id: "walk", tier: "medium", theme: "travel", goal: 1000, text: "1000 Blöcke zurücklegen",
    count: (e) => (e.kind === "dist" && WALK_MODES.has(e.mode) ? e.blocks : 0) },
  { id: "sky", tier: "medium", theme: "travel", goal: 100, text: "100 Blöcke in der Himmelswelt zurücklegen", needs: "skyworld",
    count: (e) => (e.kind === "dist" && e.dim === SKY_DIM && WALK_MODES.has(e.mode) ? e.blocks : 0) },
  { id: "biomes", tier: "medium", theme: "travel", goal: 3, text: "3 verschiedene Biome besuchen", distinct: true,
    count: (e) => +(e.kind === "biome") },
  { id: "xp", tier: "medium", theme: "xp", goal: 30, text: "30 Erfahrungspunkte sammeln",
    count: (e) => (e.kind === "xp" ? e.amount : 0) },
  { id: "cooked", tier: "medium", theme: "food", goal: 5, text: "5-mal etwas Gebratenes essen",
    count: (e) => +(e.kind === "eat" && (e.id.startsWith("minecraft:cooked_") || e.id === "minecraft:baked_potato")) },
  // hard
  { id: "creeper", tier: "hard", theme: "fighting", goal: 3, text: "3 Creeper besiegen",
    count: (e) => +(e.kind === "kill" && e.id === "minecraft:creeper") },
  { id: "spiders", tier: "hard", theme: "fighting", goal: 5, text: "5 Spinnen besiegen",
    count: (e) => +(e.kind === "kill" && SPIDERS.has(e.id)) },
  { id: "gold", tier: "hard", theme: "mining", goal: 6, text: "6 Gold-Erz abbauen",
    count: (e) => +(e.kind === "break" && mc("gold_ore", "deepslate_gold_ore", "nether_gold_ore").has(e.id)) },
  { id: "redstone", tier: "hard", theme: "mining", goal: 10, text: "10 Redstone-Erz abbauen",
    count: (e) => +(e.kind === "break" && mc("redstone_ore", "lit_redstone_ore", "deepslate_redstone_ore",
      "lit_deepslate_redstone_ore").has(e.id)) },
  { id: "diamond", tier: "hard", theme: "mining", goal: 1, text: "1 Diamant-Erz abbauen", needs: "iron",
    count: (e) => +(e.kind === "break" && mc("diamond_ore", "deepslate_diamond_ore").has(e.id)) },
  { id: "ride", tier: "hard", theme: "travel", goal: 300, text: "300 Blöcke mit Boot oder Pferd",
    count: (e) => (e.kind === "dist" && RIDE_MODES.has(e.mode) ? e.blocks : 0) },
  { id: "nether", tier: "hard", theme: "travel", goal: 200, text: "200 Blöcke im Nether zurücklegen", needs: "nether",
    count: (e) => (e.kind === "dist" && e.dim === "minecraft:nether" && WALK_MODES.has(e.mode) ? e.blocks : 0) },
];

export const THEME_TEXT = {
  mining: "Abbauen", farming: "Landwirtschaft", building: "Bauen", food: "Essen", fighting: "Kämpfen",
  animals: "Tiere", travel: "Unterwegs", xp: "Erfahrung",
};

const BY_ID = new Map(TASKS.map((t) => [t.id, t]));
export const task = (id) => BY_ID.get(id);

function isIronOre(id) {
  return id === "minecraft:iron_ore" || id === "minecraft:deepslate_iron_ore";
}

/** flags a player earns once and keeps: they unlock tasks (`needs`) */
export function flagsFrom(ev) {
  if (ev.kind === "break" && isIronOre(ev.id)) return ["iron"];
  if (ev.kind === "dist" && ev.dim === "minecraft:nether") return ["nether"];
  return [];
}

// ---------- choosing ----------

/** FNV-1a, 32 bit */
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** mulberry32: small, good enough, the same in every engine */
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One task of `tier`: allowed by the flags, not in `exclude` (ids), not of a theme in `themes`. If nothing is left,
 * first yesterday's tasks (`soft`) are allowed again, then any theme. null only if the tier has no allowed task at all.
 */
function pickOne(rnd, tier, flags, exclude, themes, soft) {
  const allowed = TASKS.filter((t) => t.tier === tier && (!t.needs || flags[t.needs] || WORLD[t.needs]) && !exclude.has(t.id));
  const tries = [
    allowed.filter((t) => !soft.has(t.id) && !themes.has(t.theme)),
    allowed.filter((t) => !themes.has(t.theme)),
    allowed,
  ];
  for (const list of tries) {
    if (list.length) return list[Math.floor(rnd() * list.length)];
  }
  return null;
}

/**
 * Today's three task ids for `name` on `iso` ("2026-12-05"), in the order easy, medium, hard.
 * flags: {iron: 1, nether: 1}; yesterday: ids of the day before (not again today).
 */
export function pick(name, iso, flags = {}, yesterday = []) {
  const rnd = random(hash(`${name}|${iso}`));
  const themes = new Set();
  const chosen = {};
  // the hard tier has the fewest themes, so it chooses first
  for (const tier of ["hard", "medium", "easy"]) {
    const t = pickOne(rnd, tier, flags, new Set(), themes, new Set(yesterday));
    chosen[tier] = t.id;
    themes.add(t.theme);
  }
  return TIERS.map((tier) => chosen[tier]);
}

/** another task for slot `slot` (0-2) instead of the current one: same tier, none of today's, other themes */
export function swapPick(name, iso, slot, current, flags = {}, yesterday = [], salt = "swap") {
  const tier = TIERS[slot];
  const rnd = random(hash(`${name}|${iso}|${salt}|${slot}`));
  const themes = new Set(current.filter((_, i) => i !== slot).map((id) => task(id)?.theme));
  const t = pickOne(rnd, tier, flags, new Set(current), themes, new Set(yesterday));
  return t ? t.id : null;
}

// ---------- the player's record ----------

/**
 * World storage per player ("mcfs_daily:<name>"):
 *   d   day of the tasks ("2026-12-05")
 *   t   [{id, p: progress, ok: 1 when done, x: [seen ids] for distinct tasks}] - easy, medium, hard
 *   sw  1 = the swap of the day is used     bo  1 = bonus of the day paid
 *   y   ids of the previous day's tasks     f   flags {iron: 1, nether: 1}
 *   s   streak (days in a row with all three; days without playing don't count)   b  best streak   n  tasks done
 */
export function readPlayer(raw) {
  let o;
  try { o = typeof raw === "string" ? JSON.parse(raw) : null; } catch { o = null; }
  if (!o || typeof o !== "object") o = {};
  const int = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
  const t = Array.isArray(o.t) && o.t.length === 3 ? o.t.map((s) => ({
    id: typeof s?.id === "string" ? s.id : "",
    p: Number.isFinite(s?.p) && s.p > 0 ? s.p : 0,
    ok: s?.ok ? 1 : 0,
    ...(Array.isArray(s?.x) ? { x: s.x.filter((v) => typeof v === "string").slice(0, 50) } : {}),
  })) : [];
  return {
    d: typeof o.d === "string" ? o.d : "",
    t,
    sw: o.sw ? 1 : 0,
    bo: o.bo ? 1 : 0,
    y: Array.isArray(o.y) ? o.y.filter((v) => typeof v === "string").slice(0, 3) : [],
    f: o.f && typeof o.f === "object" ? { ...(o.f.iron ? { iron: 1 } : {}), ...(o.f.nether ? { nether: 1 } : {}) } : {},
    s: int(o.s),
    b: int(o.b),
    n: int(o.n),
  };
}

export const writePlayer = (rec) => JSON.stringify(rec);

const allDone = (rec) => rec.t.length === 3 && rec.t.every((s) => s.ok);

/**
 * Make sure `rec` holds the tasks of `iso`. Returns {rec, fresh}: fresh = the tasks were just chosen (greet the
 * player). A day that was played without all three ends the streak; days without playing are no record at all.
 * Tasks that no longer exist (newer pack version) are replaced.
 */
export function ensureDay(rec, name, iso) {
  if (rec.d === iso && rec.t.length === 3) {
    let changed = false;
    rec.t.forEach((s, i) => {
      if (!task(s.id) || task(s.id).tier !== TIERS[i]) {
        const id = swapPick(name, iso, i, rec.t.map((x) => x.id), rec.f, rec.y, "repair");
        rec.t[i] = { id, p: 0, ok: 0 };
        changed = true;
      }
    });
    return { rec, fresh: false, changed };
  }
  const played = rec.t.length === 3;
  if (played && !allDone(rec)) rec.s = 0;
  rec.y = played ? rec.t.map((s) => s.id) : [];
  rec.d = iso;
  rec.t = pick(name, iso, rec.f, rec.y).map((id) => ({ id, p: 0, ok: 0 }));
  rec.sw = 0;
  rec.bo = 0;
  return { rec, fresh: true, changed: true };
}

/**
 * Apply one game event. Returns {done: [slot...], bonus: bool, progressed: [slot...], flags: [new flag...]}.
 * Changes `rec`. Rewards: REWARDS[tier] per done slot, REWARDS.bonus once when all three are done.
 */
export function advance(rec, ev) {
  const out = { done: [], bonus: false, progressed: [], flags: [] };
  for (const f of flagsFrom(ev)) {
    if (!rec.f[f]) { rec.f[f] = 1; out.flags.push(f); }
  }
  rec.t.forEach((s, i) => {
    const t = task(s.id);
    if (!t || s.ok) return;
    const n = t.count(ev);
    if (!n) return;
    if (t.distinct) {
      const key = ev.id;
      s.x = s.x ?? [];
      if (s.x.includes(key)) return;
      s.x.push(key);
      s.p = s.x.length;
    } else {
      s.p += n;
    }
    out.progressed.push(i);
    if (s.p >= t.goal) finish(rec, i, out);
  });
  return out;
}

function finish(rec, i, out) {
  const s = rec.t[i];
  s.p = task(s.id).goal;
  s.ok = 1;
  delete s.x;
  rec.n += 1;
  out.done.push(i);
  if (allDone(rec) && !rec.bo) {
    rec.bo = 1;
    rec.s += 1;
    rec.b = Math.max(rec.b, rec.s);
    out.bonus = true;
  }
}

/** console "complete": mark slot `i` done as if the player had made it */
export function complete(rec, i) {
  const out = { done: [], bonus: false, progressed: [], flags: [] };
  if (rec.t[i] && !rec.t[i].ok) finish(rec, i, out);
  return out;
}

/** the player's swap of the day for slot `i`; returns the new id or null (used, done, nothing else possible) */
export function swap(rec, name, i) {
  if (rec.sw || !rec.t[i] || rec.t[i].ok) return null;
  const id = swapPick(name, rec.d, i, rec.t.map((s) => s.id), rec.f, rec.y);
  if (!id) return null;
  rec.t[i] = { id, p: 0, ok: 0 };
  rec.sw = 1;
  return id;
}

/** console "reroll": new tasks for every slot not done yet (the swap is free again) */
export function reroll(rec, name, salt) {
  const current = rec.t.map((s) => s.id);
  rec.t.forEach((s, i) => {
    if (s.ok) return;
    const id = swapPick(name, rec.d, i, current, rec.f, rec.y, `reroll${salt}`);
    if (id) { rec.t[i] = { id, p: 0, ok: 0 }; current[i] = id; }
  });
  rec.sw = 0;
}

export const reward = (slot) => REWARDS[TIERS[slot]];

/** "Zombies 7/10" style progress, "10 Zombies besiegen 7 / 10" */
export function progressText(s) {
  const t = task(s.id);
  if (!t) return "";
  return `${t.text}: ${Math.floor(s.p)} / ${t.goal}`;
}

/** what the portal needs to know about the catalog */
export const catalog = () => TASKS.map((t) => ({
  id: t.id, tier: t.tier, theme: t.theme, theme_text: THEME_TEXT[t.theme], goal: t.goal, text: t.text,
  ...(t.needs ? { needs: t.needs } : {}),
}));

/** for log lines: a slot without the seen ids, progress as whole number */
export const slotOut = (s) => ({ id: s.id, p: Math.floor(s.p), ok: s.ok });

// ---------- console ----------

const NAME = /^[A-Za-z0-9](?:[A-Za-z0-9 _-]{0,30}[A-Za-z0-9_-])?(?:#\d{1,4})?$/;
const validName = (name) => NAME.test(name) && !name.includes("  ");

/**
 * console / portal ("scriptevent mcfs:daily <text>"):
 *   state                         everything into the log
 *   reroll <name>                 new tasks for today (only the ones not done yet)
 *   complete <1-3> <name>         mark a task as done (rewards included)
 *   date 2026-12-05 | date off    pretend another day (tests; forgotten at the next start)
 */
export function parseControl(message) {
  const text = String(message ?? "").trim();
  if (text === "state") return { action: "state" };
  if (text === "date off") return { action: "date", date: null };
  let m = /^date (\S+)$/.exec(text);
  if (m) return { action: "date", date: m[1] };
  m = /^reroll (.+)$/.exec(text);
  if (m) {
    const name = m[1].trim();
    return validName(name) ? { action: "reroll", name } : { action: "error", message: "ungültiger Spielername" };
  }
  m = /^complete (\d{1,2}) (.+)$/.exec(text);
  if (m) {
    const slot = Number(m[1]);
    const name = m[2].trim();
    if (slot < 1 || slot > 3) return { action: "error", message: "ungültige Aufgabe" };
    if (!validName(name)) return { action: "error", message: "ungültiger Spielername" };
    return { action: "complete", slot: slot - 1, name };
  }
  return { action: "error", message: `unbekannt: ${text.slice(0, 40)}` };
}
