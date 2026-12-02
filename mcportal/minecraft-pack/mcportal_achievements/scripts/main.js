// Minecraft Family Portal - achievements (behavior pack, change M7)
//
// Counts per player what the catalog (catalog.js) needs, keeps the progress in a
// world dynamic property per player (survives restarts), and announces unlocks:
// title + level-up sound for the player, chat message for everyone, and one log line
//   [mcportal-ach] {"v":1,"unlocked":[{"player":"Steve","id":"diamonds","tier":1,"name":"Diamant!"}]}
// for the portal. At startup the catalog is written once: [mcportal-ach] {"v":1,"catalog":[...]}.
// Event achievements (1.1.0, 1.2.0) come from the events pack via system.sendScriptEvent("mcfs:event_news", json):
// started / ended (with participants) / state (running types) / lightning_survived / kill / bounty /
// meteor_hit / star / treasure_found / curse_broken (1.3.0) / coven_defeated (1.4.0).
// Achievements of other packs (1.5.0): a pack brings its own and counts for them itself, via
// system.sendScriptEvent("mcfs:ach_ext", json) - {v:1, source, forget:true} / {v:1, source, add:<catalog entry>} /
// {v:1, source, set:{player, counters}}. At its start this pack calls for them with "mcfs:ach_hello". The catalog
// line is written again whenever it changed. Neither pack needs the other (catalog.js, docs/05-erfolge.md).
// Titles (1.6.0): some tiers give a title. The player wears one in front of the name (name tag), chooses with /titel,
// and the portal reads who wears what: [mcportal-ach] {"v":1,"titles":{"Steve":"Drachenbezwinger"}} ("" = none).
// Uses only the stable APIs (@minecraft/server, @minecraft/server-ui) - no experiments in the world.
// console.warn on purpose: the server runs with content-log-level=warning.
import {
  CommandPermissionLevel, CustomCommandStatus, EntityInitializationCause, EquipmentSlot, Player, ScriptEventSource, system, world,
} from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import {
  armorCounters, deathCounters, evaluate, eventCounters, extCounters, flatCatalog, forget, invasionKill, isDiamondOre,
  isOre, isSapling, isSource, killCounters, nameWith, register, titleOf, titleStyleOf, titleText, titlesFor,
} from "./catalog.js";

const TAG = "[mcportal-ach]";
const KEY = "mcfs_ach:"; // + player name -> JSON {c: counters, u: unlocked tiers, t: the title worn ("id:tier", "" = none)}
const FORM_RETRIES = 15;
const SAMPLE_TICKS = 20; // 1 s
const SAVE_TICKS = 20 * 10; // 10 s
const MAX_STEP = 60;
const BREED_WINDOW_MS = 60_000;
const BREED_RADIUS = 16;

/** name -> {c, u, dirty} */
const state = new Map();
/** name -> {x,y,z,dim,xp} */
const last = new Map();
/** name -> {walk, elytra, boat} fractional blocks */
const distRest = new Map();
let feeds = [];
/** event types running right now (from the events pack) */
let eventsRunning = new Set();
/** id of the current invasion night - zombie kills are counted per night */
let invasionNight = null;

// ---------- progress storage ----------

function load(name) {
  let s = state.get(name);
  if (!s) {
    let data = { c: {}, u: {} };
    try {
      const raw = world.getDynamicProperty(KEY + name);
      if (typeof raw === "string") data = JSON.parse(raw);
    } catch (e) {
      console.warn(`${TAG} {"v":1,"error":${JSON.stringify(`load ${name}: ${e}`)}}`);
    }
    s = { c: data.c ?? {}, u: data.u ?? {}, t: data.t, dirty: false };
    state.set(name, s);
  }
  return s;
}

function save(name, s) {
  world.setDynamicProperty(KEY + name, JSON.stringify({ c: s.c, u: s.u, t: s.t }));
  s.dirty = false;
}

function saveDirty() {
  for (const [name, s] of state) {
    if (s.dirty) save(name, s);
  }
}

// ---------- counting ----------

function add(player, counter, n = 1) {
  const s = load(player.name);
  s.c[counter] = (s.c[counter] ?? 0) + n;
  s.dirty = true;
  check(player, s);
}

function flag(player, counter) {
  const s = load(player.name);
  if (s.c[counter]) return;
  s.c[counter] = 1;
  s.dirty = true;
  check(player, s);
}

/** counters for a player who may be offline: stored now, announced when online (else at the next check) */
function setByName(name, values) {
  const s = load(name);
  Object.assign(s.c, values);
  s.dirty = true;
  const player = world.getAllPlayers().find((p) => p.name === name);
  if (player) check(player, s);
  else save(name, s);
}

function check(player, s) {
  const fresh = evaluate(s.c, s.u);
  if (!fresh.length) return;
  // the first title is put on right away; later ones are chosen with /titel
  const titled = fresh.filter((a) => a.title);
  if (titled.length && s.t === undefined) s.t = `${titled[0].id}:${titled[0].tier}`;
  save(player.name, s);
  for (const a of fresh) announce(player, a);
  for (const a of titled) {
    try { player.sendMessage(`§6[Titel] §fNeuer Titel: ${titleText(a.title, a.titleStyle)}§f. Mit §e/titel§f wählst du, welchen du trägst.`); } catch { /* left */ }
  }
  if (titled.length) wear(player, s);
  const unlocked = fresh.map((a) => ({ player: player.name, id: a.id, tier: a.tier, name: a.name }));
  console.warn(`${TAG} ${JSON.stringify({ v: 1, unlocked })}`);
}

function announce(player, a) {
  try {
    player.onScreenDisplay.setTitle("§6Erfolg!", {
      subtitle: `§e${a.name}`, fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 20,
    });
  } catch { /* player may have left */ }
  try {
    player.playSound("random.levelup");
  } catch { /* ignore */ }
  world.sendMessage(`§6[Erfolg] §f${player.name} hat §e»${a.name}«§f erreicht §7– ${a.desc}`);
}

// ---------- titles ----------

const shown = new Map(); // name -> title the portal knows about
// The portal switches this pack off (tab "Funktionen"): from that click on nobody wears a title any more, although
// the scripts run until the next restart. Not stored - if the pack is switched on again, they are back with it.
let titlesOff = false;

/** Puts the chosen title in front of the player's name (or takes it away) and tells the portal. */
function wear(player, s) {
  const title = s.t && !titlesOff ? titleOf(s.t) : null;
  try {
    const tag = nameWith(player.name, title, title ? titleStyleOf(s.t) : null);
    if (player.nameTag !== tag) player.nameTag = tag;
  } catch { /* player may have left */ }
  if (shown.get(player.name) !== (title ?? "")) {
    shown.set(player.name, title ?? "");
    console.warn(`${TAG} ${JSON.stringify({ v: 1, titles: { [player.name]: title ?? "" } })}`);
  }
}

function showForm(form, player, retries, then) {
  form.show(player).then((res) => {
    if (res.canceled) {
      if (res.cancelationReason === "UserBusy" && retries > 0) {
        system.runTimeout(() => { if (player.isValid) showForm(form, player, retries - 1, then); }, 20);
      }
      return;
    }
    then(res);
  }).catch(() => { /* player left */ });
}

function chooseTitle(player) {
  if (!player.isValid) return;
  if (titlesOff) return player.sendMessage("§6[Titel] §fDie Titel sind gerade ausgeschaltet.");
  const s = load(player.name);
  const mine = titlesFor(s.u);
  if (!mine.length) {
    return player.sendMessage("§6[Titel] §fDu hast noch keinen Titel. Besondere Erfolge bringen einen mit.");
  }
  const form = new ActionFormData().title("Titel")
    .body("Welchen Titel möchtest du vor deinem Namen tragen?");
  for (const t of mine) {
    const worn = t.key === s.t;
    form.button(`${t.style === "rainbow" ? titleText(t.title, t.style) : `${worn ? "§2" : ""}${t.title}`}${worn ? " §2✔" : ""}\n§8Erfolg: ${t.name}`);
  }
  form.button(`${s.t ? "" : "§2"}Kein Titel`);
  showForm(form, player, FORM_RETRIES, (res) => {
    const pick = mine[res.selection];
    s.t = pick ? pick.key : "";
    save(player.name, s);
    wear(player, s);
    player.sendMessage(pick ? `§6[Titel] §fDu trägst jetzt: ${titleText(pick.title, pick.style)}` : "§6[Titel] §fDu trägst keinen Titel mehr.");
  });
}

system.beforeEvents.startup.subscribe((ev) => {
  ev.customCommandRegistry.registerCommand({
    name: "mcfs:titel",
    description: "Titel: wähle, welchen deiner freigespielten Titel du trägst",
    permissionLevel: CommandPermissionLevel.Any,
  }, (origin) => {
    const player = origin.sourceEntity;
    if (!(player instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Nur für Spieler." };
    system.run(() => chooseTitle(player)); // command callbacks run read-only
    return { status: CustomCommandStatus.Success };
  });
});

world.afterEvents.playerSpawn.subscribe((ev) => {
  if (ev.initialSpawn) wear(ev.player, load(ev.player.name));
});

// ---------- events ----------

world.afterEvents.playerBreakBlock.subscribe((ev) => {
  const id = ev.brokenBlockPermutation.type.id;
  if (isOre(id)) add(ev.player, "ores");
  if (isOre(id) && eventsRunning.has("mining_rush")) add(ev.player, "rush_ores");
  if (isDiamondOre(id)) add(ev.player, "diamonds");
  if (id === "minecraft:ancient_debris") add(ev.player, "debris");
});

world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  const id = ev.block.typeId;
  add(ev.player, "placed");
  if (isSapling(id)) add(ev.player, "saplings");
  if (id === "minecraft:dirt") add(ev.player, "dirt_placed");
});

world.afterEvents.entityDie.subscribe((ev) => {
  const dead = ev.deadEntity;
  const src = ev.damageSource;
  const killer = src.damagingEntity?.isValid ? src.damagingEntity : undefined;
  if (dead instanceof Player) {
    for (const c of deathCounters(src.cause, killer?.typeId)) add(dead, c);
  }
  if (killer instanceof Player) {
    for (const c of killCounters(dead.typeId)) add(killer, c);
  } else if (dead.typeId === "minecraft:ender_dragon") {
    // the final blow often comes from an end crystal or arrow without an owner:
    // everybody who fought in the End gets it
    for (const p of world.getAllPlayers()) {
      if (p.dimension.id === "minecraft:the_end") add(p, "kill_dragon");
    }
  }
});

world.afterEvents.itemCompleteUse.subscribe((ev) => {
  const item = ev.itemStack;
  if (!item || !item.getComponent("minecraft:food")) return;
  add(ev.source, "food");
  if (item.typeId === "minecraft:golden_apple" || item.typeId === "minecraft:enchanted_golden_apple") {
    add(ev.source, "eat_golden_apple");
  }
  if (item.typeId === "minecraft:rotten_flesh") add(ev.source, "eat_rotten_flesh");
});

world.afterEvents.playerDimensionChange.subscribe((ev) => {
  if (ev.toDimension.id === "minecraft:nether") flag(ev.player, "nether");
  if (ev.toDimension.id === "minecraft:the_end") flag(ev.player, "end");
});

// breeding: credited to the player who fed an animal of the same type nearby (the game names no breeder)
world.afterEvents.playerInteractWithEntity.subscribe((ev) => {
  const t = ev.target;
  if (!t || !t.isValid) return;
  const l = t.location;
  feeds.push({ player: ev.player, type: t.typeId, x: l.x, z: l.z, dim: t.dimension.id, at: Date.now() });
  if (feeds.length > 200) feeds = feeds.slice(-100);
});

world.afterEvents.entitySpawn.subscribe((ev) => {
  if (ev.cause !== EntityInitializationCause.Born) return;
  const baby = ev.entity;
  if (!baby || !baby.isValid) return;
  const now = Date.now();
  const l = baby.location;
  let best;
  let bestD = BREED_RADIUS * BREED_RADIUS;
  for (const f of feeds) {
    if (f.type !== baby.typeId || f.dim !== baby.dimension.id || now - f.at > BREED_WINDOW_MS) continue;
    const d = (f.x - l.x) ** 2 + (f.z - l.z) ** 2;
    if (d <= bestD) { best = f; bestD = d; }
  }
  if (best && best.player.isValid) {
    add(best.player, "bred");
    if (baby.typeId === "minecraft:cow") add(best.player, "bred_cow");
  }
});

world.afterEvents.playerLeave.subscribe((ev) => {
  last.delete(ev.playerName);
  const s = state.get(ev.playerName);
  if (s?.dirty) save(ev.playerName, s);
});

// ---------- sampled: playtime, XP, distance, armor ----------

function travelMode(p) {
  const riding = p.getComponent("minecraft:riding")?.entityRidingOn;
  if (riding) return riding.typeId.includes("boat") || riding.typeId.includes("raft") ? "boat" : undefined;
  if (p.isGliding) return "elytra";
  if (p.isFlying || p.isSwimming || p.isInWater) return undefined;
  return "walk";
}

function sample() {
  for (const p of world.getAllPlayers()) {
    const name = p.name;
    const loc = p.location;
    const dim = p.dimension.id;
    const xp = p.getTotalXp();
    const prev = last.get(name);
    add(p, "time", SAMPLE_TICKS / 20);
    if (prev) {
      if (xp > prev.xp) add(p, "xp", xp - prev.xp);
      if (xp > prev.xp && eventsRunning.has("lucky_day")) add(p, "lucky_xp", xp - prev.xp);
      if (prev.dim === dim) {
        const step = Math.hypot(loc.x - prev.x, loc.y - prev.y, loc.z - prev.z);
        const m = step > 0.05 && step < MAX_STEP ? travelMode(p) : undefined;
        if (m) {
          const rest = distRest.get(name) ?? {};
          rest[m] = (rest[m] ?? 0) + step;
          const whole = Math.floor(rest[m]);
          if (whole > 0) {
            add(p, m, whole);
            rest[m] -= whole;
          }
          distRest.set(name, rest);
        }
      }
    }
    last.set(name, { x: loc.x, y: loc.y, z: loc.z, dim, xp });

    const eq = p.getComponent("minecraft:equippable");
    if (eq) {
      const worn = [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet]
        .map((slot) => eq.getEquipment(slot)?.typeId);
      for (const c of armorCounters(worn)) flag(p, c);
    }
  }
}

// ---------- achievements of other packs ----------

let catalogChanged = false;

function extension(message) {
  let n;
  try {
    n = JSON.parse(message);
  } catch {
    return;
  }
  if (n?.v !== 1 || !isSource(n.source)) return;
  if (n.forget && forget(n.source)) catalogChanged = true;
  if (n.add) {
    if (register(n.source, n.add)) catalogChanged = true;
    else console.warn(`${TAG} ${JSON.stringify({ v: 1, error: `achievement of ${n.source} not usable: ${String(n.add?.id).slice(0, 60)}` })}`);
  }
  if (n.set && typeof n.set.player === "string") {
    const values = extCounters(n.source, load(n.set.player).c, n.set.counters);
    if (values) setByName(n.set.player, values);
  }
}

// the catalog for the portal again, once what other packs bring has settled
system.runInterval(() => {
  if (!catalogChanged) return;
  catalogChanged = false;
  console.warn(`${TAG} ${JSON.stringify({ v: 1, catalog: flatCatalog() })}`);
  for (const p of world.getAllPlayers()) {
    const s = load(p.name);
    check(p, s);
    wear(p, s); // a title of that pack is known now (or not any more)
  }
}, 40);

// ---------- news from the events pack ----------

system.afterEvents.scriptEventReceive.subscribe((ev) => {
  // only the events pack (script = Server source); /scriptevent by a player can't fake it
  if (ev.sourceType !== ScriptEventSource.Server) return;
  if (ev.id === "mcfs:ach_ext") return extension(ev.message);
  if (ev.id === "mcfs:ach" && /^titles (on|off)$/.test(ev.message.trim())) {
    // the portal, when this pack is switched off or on again: plain names at once, or the titles back
    titlesOff = ev.message.trim() === "titles off";
    for (const p of world.getAllPlayers()) wear(p, load(p.name));
    console.warn(`${TAG} ${JSON.stringify({ v: 1, titles_off: titlesOff })}`);
    return;
  }
  if (ev.id === "mcfs:ach" && ev.message.startsWith("dump ")) {
    // console: show one player's counters and unlocked tiers (troubleshooting)
    const name = ev.message.slice(5).trim();
    const s = load(name);
    console.warn(`${TAG} ${JSON.stringify({ v: 1, dump: { name, c: s.c, u: s.u, t: s.t, titles: titlesFor(s.u).map((t) => t.title) } })}`);
    return;
  }
  if (ev.id !== "mcfs:event_news") return;
  let n;
  try {
    n = JSON.parse(ev.message);
  } catch {
    return;
  }
  if (n.event === "state" && Array.isArray(n.active)) {
    eventsRunning = new Set(n.active);
    if (eventsRunning.has("zombie_invasion") && !invasionNight) invasionNight = `resumed-${system.currentTick}`;
  } else if (n.event === "started") {
    eventsRunning.add(n.type);
    if (n.type === "zombie_invasion") invasionNight = `night-${system.currentTick}`;
  } else if (n.event === "ended") {
    eventsRunning.delete(n.type);
    const who = (n.participants ?? []).filter((x) => typeof x === "string");
    for (const name of who) setByName(name, eventCounters(load(name).c, n.type, who.length));
  } else if (n.event === "lightning_survived" && typeof n.player === "string") {
    if (!load(n.player).c.lightning_survived) setByName(n.player, { lightning_survived: 1 });
  } else if (n.event === "kill" && typeof n.player === "string") {
    const c = load(n.player).c;
    if (n.kind === "blood_wolf") setByName(n.player, { blood_wolves: (c.blood_wolves ?? 0) + 1 });
    if (n.kind === "chaos_creeper" || n.kind === "charged_creeper") {
      const extra = n.kind === "charged_creeper" ? { charged_creepers: (c.charged_creepers ?? 0) + 1 } : {};
      setByName(n.player, { chaos_creepers: (c.chaos_creepers ?? 0) + 1, ...extra });
    }
    if (n.kind === "invasion_zombie") {
      // count per invasion night: start again at 0 in a new night
      const base = c.inv_id === invasionNight ? c : { ...c, inv_now: 0 };
      setByName(n.player, { ...invasionKill(base), inv_id: invasionNight });
    }
  } else if (n.event === "bounty" && Array.isArray(n.hunters)) {
    for (const name of n.hunters) {
      if (typeof name === "string") setByName(name, { bounties: (load(name).c.bounties ?? 0) + 1 });
    }
  } else if (n.event === "meteor_hit" || n.event === "curse_broken" || n.event === "coven_defeated") {
    const counter = { meteor_hit: "meteor_hit", curse_broken: "curses", coven_defeated: "covens" }[n.event];
    for (const name of n.players ?? []) {
      if (typeof name === "string") setByName(name, { [counter]: (load(name).c[counter] ?? 0) + 1 });
    }
  } else if ((n.event === "star" || n.event === "treasure_found") && typeof n.player === "string") {
    const counter = n.event === "star" ? "stars" : "treasures";
    setByName(n.player, { [counter]: (load(n.player).c[counter] ?? 0) + 1 });
  }
});

system.runInterval(sample, SAMPLE_TICKS);
system.runInterval(saveDirty, SAVE_TICKS);

system.run(() => {
  console.warn(`${TAG} ${JSON.stringify({ v: 1, catalog: flatCatalog() })}`);
  console.warn(`${TAG} {"v":1,"started":true}`);
  system.sendScriptEvent("mcfs:ach_hello", "1"); // packs with achievements of their own send them now
  for (const p of world.getAllPlayers()) wear(p, load(p.name)); // after a reload of the scripts
});
