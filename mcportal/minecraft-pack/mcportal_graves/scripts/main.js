// Minecraft Family Portal - Grabsteine (behavior pack, change M28)
//
//  * A player dies -> a gravestone (entity "mcfs:grave") appears where it happened. It takes everything the
//    player carried (inventory, armour, second hand) and half of the experience. It cannot be broken, pushed
//    or blown up, and one can walk through it (so it never blocks a tunnel).
//  * Using the stone (right click / LT / tap): everybody reads who died there and when; the one who died gets
//    the things back, once, into the same slots where they are free.
//  * Per player the newest five stones stay (also emptied ones). With the sixth death the oldest goes - with
//    whatever is still in it.
//  * The game rule keepInventory is what keeps the things from falling out before the script can take them:
//    the pack switches it on at every start. Switching it off again is the portal's job when the pack is
//    switched off (app/services/packs.py, ON_SWITCH) - a pack that no longer runs cannot do that.
//  * Log lines for the portal: [mcportal-graves] {"v":1,"event":...}; after every change and at startup the
//    complete list: {"v":1,"event":"list","graves":[{id, owner, t, dim, x, y, z, state}]}
// Uses only the stable API (@minecraft/server) - no experiments in the world.
import { Player, system, world } from "@minecraft/server";
import {
  EQUIPMENT, equipmentSlot, GRAVE_ID, INVENTORY_SLOTS, inscription, listEntry, nameTag, PROP_PREFIX, respawnHint,
  STATE_FULL, STATE_PLAIN, STATE_TAKEN, surplus, takenMessage, xpKept,
} from "./core.js";

const TAG = "[mcportal-graves]";
const GONE_PROP = "mcfs_grave_gone";    // ids of stones that have to go but were not loaded when it was decided
const OWN_PROP = "mcfs:grave";          // the stone carries its own entry too (if the world's list is ever lost)
const SAFE_TICKS = 40;                  // how often "where did this player last stand" is noted
const USE_DEBOUNCE_TICKS = 10;
const LAVA = new Set(["minecraft:lava", "minecraft:flowing_lava"]);

/** entity id -> {id, owner, t, dim, x, y, z, state, xp}; loaded lazily (no dynamic properties in early execution) */
let cache;
let gone;
/** player id -> {dim, x, y, z}: last place with ground under the feet (for a death in the void) */
const lastSafe = new Map();
/** player name -> text for the next spawn */
const hints = new Map();
const lastUse = new Map();

function report(event, data) {
  console.warn(`${TAG} ${JSON.stringify({ v: 1, event, ...data })}`);
}

// ---------- storage ----------

function graves() {
  if (!cache) {
    cache = new Map();
    for (const id of world.getDynamicPropertyIds()) {
      if (!id.startsWith(PROP_PREFIX)) continue;
      try {
        const g = JSON.parse(String(world.getDynamicProperty(id)));
        cache.set(g.id, g);
      } catch { /* ignore broken entries */ }
    }
    try {
      gone = new Set(JSON.parse(String(world.getDynamicProperty(GONE_PROP) ?? "[]")));
    } catch {
      gone = new Set();
    }
  }
  return cache;
}

let listQueued = false;

function queueList() {
  if (listQueued) return;
  listQueued = true;
  system.run(() => {
    listQueued = false;
    report("list", { graves: [...graves().values()].map(listEntry) });
  });
}

function store(g) {
  graves().set(g.id, g);
  world.setDynamicProperty(PROP_PREFIX + g.id, JSON.stringify(g));
  queueList();
}

function forget(id) {
  if (!graves().delete(id)) return false;
  world.setDynamicProperty(PROP_PREFIX + id, undefined);
  queueList();
  return true;
}

function saveGone() {
  world.setDynamicProperty(GONE_PROP, gone.size ? JSON.stringify([...gone]) : undefined);
}

/** take a stone out of the world; if it is not loaded now, it goes as soon as it is */
function removeStone(id) {
  let stone;
  try { stone = world.getEntity(id); } catch { /* not loaded */ }
  if (stone?.isValid) {
    stone.remove();
    if (gone.delete(id)) saveGone();
  } else if (!gone.has(id)) {
    gone.add(id);
    saveGone();
  }
}

// ---------- where the stone goes ----------

function blockAt(dim, x, y, z) {
  try { return dim.getBlock({ x, y, z }); } catch { return undefined; }
}

/** the block the feet are in: a player standing on a block is reported a hair below its top (98.9999 for 99) */
const feet = (y) => Math.floor(y + 0.1);

/** {dim, x, y, z} for the stone of a player who died just now, or null if there is no place */
function restingPlace(player) {
  const dim = player.dimension;
  const { min, max } = dim.heightRange;
  const l = player.location;
  const fallback = () => {
    const s = lastSafe.get(player.id);
    return s ? { dim: world.getDimension(s.dim), x: s.x, y: s.y, z: s.z } : null;
  };
  if (l.y < min) return fallback();   // fell out of the world
  const x = Math.floor(l.x), z = Math.floor(l.z);
  let y = Math.min(feet(l.y), max - 1);
  let block = blockAt(dim, x, y, z);
  // never inside something solid (died in a wall, under falling sand): up to the first free block
  for (let i = 0; i < 4 && y < max - 1 && block && !block.isAir && !block.isLiquid; i++) block = blockAt(dim, x, ++y, z);
  if (block && LAVA.has(block.typeId)) {
    // up to the surface, where one can reach it
    for (let i = 0; i < 48 && y < max - 1 && block && LAVA.has(block.typeId); i++) block = blockAt(dim, x, ++y, z);
  } else if (block?.isAir) {
    // down to whatever is below: ground, or the surface of water or lava
    for (;;) {
      if (y <= min) return fallback() ?? { dim, x: x + 0.5, y: feet(l.y), z: z + 0.5 };
      const below = blockAt(dim, x, y - 1, z);
      if (!below || !below.isAir) break;
      y--;
    }
  }
  return { dim, x: x + 0.5, y, z: z + 0.5 };
}

system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    try {
      if (!p.isOnGround) continue;
      const l = p.location;
      lastSafe.set(p.id, { dim: p.dimension.id, x: Math.floor(l.x) + 0.5, y: feet(l.y), z: Math.floor(l.z) + 0.5 });
    } catch { /* player is leaving */ }
  }
}, SAFE_TICKS);

world.afterEvents.playerLeave.subscribe((ev) => {
  lastSafe.delete(ev.playerId);
  lastUse.delete(ev.playerId);
});

// ---------- death ----------

function vanishes(item) {
  try { return item.getComponent("minecraft:enchantable")?.hasEnchantment("vanishing") === true; } catch { return false; }
}

function bury(player) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  const eq = player.getComponent("minecraft:equippable");
  // [slot in the stone, item, how to take it from the player]
  const things = [];
  if (inv) {
    for (let i = 0; i < Math.min(inv.size, INVENTORY_SLOTS); i++) {
      const item = inv.getItem(i);
      if (item) things.push([i, item, () => inv.setItem(i, undefined)]);
    }
  }
  if (eq) {
    EQUIPMENT.forEach((slot, i) => {
      const item = eq.getEquipment(slot);
      if (item) things.push([equipmentSlot(i), item, () => eq.setEquipment(slot, undefined)]);
    });
  }
  let total = 0;
  try { total = player.getTotalXp(); } catch { /* keep 0 */ }
  const xp = xpKept(total);

  const place = restingPlace(player);
  let stone;
  if (place) {
    const at = { x: place.x, y: place.y, z: place.z };
    try {
      stone = place.dim.spawnEntity(GRAVE_ID, at, { initialRotation: player.getRotation().y });
    } catch {
      try { stone = place.dim.spawnEntity(GRAVE_ID, at); } catch { /* no place */ }
    }
  }
  const box = stone?.getComponent("minecraft:inventory")?.container;
  if (!stone || !box) {
    // nothing is taken away: with keepInventory the player simply keeps everything
    try { stone?.remove(); } catch { /* gone already */ }
    hints.set(player.name, "§6Für einen Grabstein war hier kein Platz – du behältst deine Sachen.");
    report("kept", { player: player.name });
    return;
  }

  let kept = 0;
  for (const [slot, item, take] of things) {
    if (!vanishes(item)) {
      box.setItem(slot, item);
      kept++;
    }
    take();
  }
  if (total > 0) {
    try { player.resetLevel(); } catch { /* the experience stays */ }
  }

  const l = stone.location;
  const g = {
    id: stone.id, owner: player.name, t: Date.now(), dim: stone.dimension.id, x: l.x, y: l.y, z: l.z,
    state: kept > 0 || xp > 0 ? STATE_FULL : STATE_PLAIN, xp,
  };
  dress(stone, g);
  store(g);
  hints.set(player.name, respawnHint(g));
  report("grave", { player: g.owner, id: g.id, state: g.state, items: kept, xp, dim: g.dim,
    x: Math.floor(g.x), y: Math.floor(g.y), z: Math.floor(g.z) });

  for (const id of surplus([...graves().values()], g.owner)) {
    const old = graves().get(id);
    forget(id);
    removeStone(id);
    report("expired", { player: g.owner, id, lost: old?.state === STATE_FULL });
  }
}

/** what the stone itself shows and carries */
function dress(stone, g) {
  stone.nameTag = nameTag(g);
  stone.setProperty("mcfs:empty", g.state !== STATE_FULL);
  stone.setDynamicProperty(OWN_PROP, JSON.stringify(g));
}

world.afterEvents.entityDie.subscribe((ev) => {
  const dead = ev.deadEntity;
  try {
    if (dead instanceof Player) bury(dead);
    else if (dead.typeId === GRAVE_ID && forget(dead.id)) report("removed", { id: dead.id }); // an operator's /kill
  } catch (e) {
    console.warn(`${TAG} ${JSON.stringify({ v: 1, event: "error", where: "die", error: String(e) })}`);
  }
});

world.afterEvents.playerSpawn.subscribe((ev) => {
  const text = hints.get(ev.player.name);
  if (!text) return;
  hints.delete(ev.player.name);
  const player = ev.player;
  system.runTimeout(() => {
    try { player.sendMessage(text); } catch { /* left again */ }
  }, 20);
});

// ---------- using a stone ----------

world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  if (ev.target.typeId !== GRAVE_ID) return;
  ev.cancel = true;
  const { player, target } = ev;
  system.run(() => {
    try {
      const last = lastUse.get(player.id) ?? -USE_DEBOUNCE_TICKS;
      if (system.currentTick - last < USE_DEBOUNCE_TICKS) return;
      lastUse.set(player.id, system.currentTick);
      use(player, target);
    } catch (e) {
      console.warn(`${TAG} ${JSON.stringify({ v: 1, event: "error", where: "use", error: String(e) })}`);
    }
  });
});

function use(player, stone) {
  if (!stone.isValid) return;
  let g = graves().get(stone.id);
  if (!g) {
    if (gone.has(stone.id)) return removeStone(stone.id);
    try {
      // the world's list does not know it (lost?) - the stone says what it is
      g = JSON.parse(String(stone.getDynamicProperty(OWN_PROP)));
      g.id = stone.id;
      store(g);
    } catch {
      return player.sendMessage("§7Ein Grabstein ohne Inschrift.");
    }
  }
  const mine = g.owner === player.name;
  if (mine && g.state === STATE_FULL) return take(player, stone, g);
  for (const line of inscription(g, mine)) player.sendMessage(line);
}

function take(player, stone, g) {
  const box = stone.getComponent("minecraft:inventory")?.container;
  const inv = player.getComponent("minecraft:inventory")?.container;
  const eq = player.getComponent("minecraft:equippable");
  if (!box || !inv) return;
  let dropped = 0;
  const stow = (item) => {
    const rest = inv.addItem(item);
    if (rest) {
      player.dimension.spawnItem(rest, player.location);
      dropped++;
    }
  };
  for (let i = 0; i < INVENTORY_SLOTS; i++) {
    const item = box.getItem(i);
    if (!item) continue;
    if (!inv.getItem(i)) inv.setItem(i, item);
    else stow(item);
    box.setItem(i, undefined);
  }
  EQUIPMENT.forEach((slot, i) => {
    const item = box.getItem(equipmentSlot(i));
    if (!item) return;
    if (eq && !eq.getEquipment(slot)) eq.setEquipment(slot, item);
    else stow(item);
    box.setItem(equipmentSlot(i), undefined);
  });
  const xp = g.xp > 0 ? g.xp : 0;
  if (xp > 0) player.addExperience(xp);
  const next = { ...g, state: STATE_TAKEN, xp: 0 };
  dress(stone, next);
  store(next);
  try { player.playSound("random.levelup"); } catch { /* sound id may vary */ }
  for (const line of inscription(next, true)) player.sendMessage(line);
  player.sendMessage(takenMessage(xp, dropped));
  report("taken", { player: player.name, id: g.id, xp, dropped });
}

// Console: "scriptevent mcfs:graves use <player>" uses the nearest stone (6 blocks) as that player - for tests and
// for helping somebody whose device will not click it; "scriptevent mcfs:graves list" sends the list again.
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "mcfs:graves") return;
  try {
    const [action, ...rest] = ev.message.trim().split(/\s+/);
    if (action === "list") return queueList();
    if (action !== "use") return;
    const name = rest.join(" ").replace(/^"|"$/g, "");
    const player = world.getAllPlayers().find((p) => p.name === name);
    if (!player) return report("error", { where: "console", error: "no such player" });
    const [stone] = player.dimension.getEntities({ type: GRAVE_ID, location: player.location, maxDistance: 6, closest: 1 });
    if (!stone) return report("error", { where: "console", error: "no stone within 6 blocks" });
    use(player, stone);
  } catch (e) {
    report("error", { where: "console", error: String(e) });
  }
}, { namespaces: ["mcfs"] });

// a stone that had to go while nobody was near goes when it shows up again
world.afterEvents.entityLoad.subscribe((ev) => {
  try {
    if (ev.entity.typeId !== GRAVE_ID) return;
    graves();
    if (gone.has(ev.entity.id)) removeStone(ev.entity.id);
  } catch { /* unloaded again */ }
});

// ---------- start ----------

function keepInventoryOn() {
  try {
    world.gameRules.keepInventory = true;
  } catch {
    try { world.getDimension("overworld").runCommand("gamerule keepinventory true"); } catch { /* reported below */ }
  }
  let on = null;
  try { on = world.gameRules.keepInventory === true; } catch { /* unknown */ }
  return on;
}

system.run(() => {
  graves();
  console.warn(`${TAG} {"v":1,"started":true}`);
  report("loaded", { count: cache.size, keepinventory: keepInventoryOn() });
  queueList();
});
