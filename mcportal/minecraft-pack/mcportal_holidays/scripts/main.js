// Minecraft Family Portal - Feiertage (behavior pack, change M23)
//
//  * Holidays are modules (core.HOLIDAYS); so far the advent calendar (advent.js): 1 to 24 December one door a
//    day with a gift, missed doors until 6 January. Birthdays, New Year, Easter come later as further modules.
//  * First join of the day while a door is waiting: title + sound, then the calendar opens by itself.
//    /advent (mcfs:advent) opens it any time.
//  * Opened doors live in the world (dynamic property "mcfs_hol:advent:<name>" = {y: season, d: [doors]}).
//  * Sterntaler in a gift: the shop pack books them (system.sendScriptEvent "mcfs:holiday_news"); without it
//    they are left out, the items come anyway.
//  * Console / portal: /scriptevent mcfs:holiday state | date <YYYY-MM-DD> | date off | reset advent <door> <name>
//  * Log lines for the portal: [mcportal-holidays] {"v":1,"event":"opened","holiday":"advent","season":..,
//    "player":..,"door":..,"gift":..}; at every start "catalog" (doors and gifts) and "state" (all players).
// Uses only stable APIs (@minecraft/server, @minecraft/server-ui) - no experiments in the world.
// console.warn on purpose: the server runs with content-log-level=warning.
import * as mc from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import * as advent from "./advent.js";
import { berlinDate, isoDate, parseIso } from "./calendar.js";
import { HOLIDAYS, parseControl, propOf, PROP_PREFIX, seenProp } from "./core.js";

const { CommandPermissionLevel, CustomCommandStatus, ItemStack, Player, ScriptEventSource, system, world } = mc;

const TAG = "[mcportal-holidays]";
const FORM_RETRIES = 15;       // a form can't open while the chat (where /advent was typed) is still open
const GREET_RETRIES = 40;      // after joining the loading screen may take a while
const GREET_DELAY = 20 * 8;    // ticks after spawning before the greeting
let dateOverride = null;       // console "date ...": pretend another day (not stored)

function report(event, data) {
  console.warn(`${TAG} ${JSON.stringify({ v: 1, event, ...data })}`);
}

const today = () => dateOverride ?? berlinDate(Date.now());

// ---------- advent: storage ----------

function doorsOf(name, year) {
  return advent.readDoors(world.getDynamicProperty(propOf(advent.ID, name)), year);
}

function saveDoors(name, year, doors) {
  world.setDynamicProperty(propOf(advent.ID, name), advent.writeDoors(year, doors));
}

function reportCatalog() {
  report("catalog", {
    holiday: advent.ID, title: advent.TITLE, doors: advent.DOORS,
    catch_up_until: advent.CATCH_UP_UNTIL,
    gifts: advent.GIFTS.map((g) => ({ door: g.day, gift: advent.giftText(g), note: g.note })),
  });
}

function reportState() {
  const day = today();
  const year = advent.season(day)?.year ?? advent.lastSeasonYear(day);
  const players = {};
  const prefix = propOf(advent.ID, "");
  for (const id of world.getDynamicPropertyIds()) {
    if (!id.startsWith(prefix)) continue;
    const doors = advent.readDoors(world.getDynamicProperty(id), year);
    if (doors.length) players[id.slice(prefix.length)] = doors;
  }
  report("state", { holiday: advent.ID, season: year, date: isoDate(day), test_date: dateOverride !== null, players });
}

// ---------- forms ----------

/** show a form; while the player is busy (chat or loading screen) try again for a while */
function show(form, player, retries, then) {
  form.show(player).then((res) => {
    if (res.canceled) {
      if (res.cancelationReason === "UserBusy" && retries > 0) {
        system.runTimeout(() => { if (player.isValid) show(form, player, retries - 1, then); }, 20);
      }
      return;
    }
    then(res);
  }).catch(() => { /* player left */ });
}

function doorLabel(door, st) {
  const gift = advent.giftOf(door);
  if (st.state === "open") return `§7Türchen ${door}\n§8${advent.giftText(gift)}`;
  if (st.state === "today") return `§2§lTürchen ${door}\n§r§2heute – öffnen!`;
  if (st.state === "late") return `§6Türchen ${door}\n§6nachholen`;
  return `§8Türchen ${door}\n§8noch ${st.wait} ${st.wait === 1 ? "Tag" : "Tage"}`;
}

function openCalendar(player, retries = FORM_RETRIES) {
  const s = advent.season(today());
  if (!s) {
    player.sendMessage("§6[Adventskalender] §fDer Kalender kommt am 1. Dezember wieder.");
    return;
  }
  const opened = doorsOf(player.name, s.year);
  const states = [];
  for (let door = 1; door <= advent.DOORS; door++) states.push(advent.doorState(door, s.day, opened));
  const head = s.day <= advent.DOORS ? `Heute ist der ${s.day}. Dezember.`
    : s.day <= 26 ? "Frohe Weihnachten!" : "Frohes neues Jahr!";
  const late = s.day > advent.DOORS ? "\nVerpasste Türchen kannst du bis zum 6. Januar öffnen." : "";
  const form = new ActionFormData()
    .title("Adventskalender")
    .body(`${head} Geöffnet: §6${opened.length} von ${advent.DOORS}§r${late}`);
  states.forEach((st, i) => form.button(doorLabel(i + 1, st)));
  show(form, player, retries, (res) => {
    const door = res.selection + 1;
    const st = states[res.selection];
    if (!st) return;
    if (st.state === "locked") {
      player.sendMessage(`§6[Adventskalender] §fTürchen ${door} ist erst in ${st.wait} `
        + `${st.wait === 1 ? "Tag" : "Tagen"} dran.`);
    } else if (st.state === "open") {
      player.sendMessage(`§6[Adventskalender] §fIn Türchen ${door} war: §e${advent.giftText(advent.giftOf(door))}`);
    } else {
      openDoor(player, door);
    }
  });
}

// ---------- opening a door ----------

function itemStack(item) {
  const id = item.disc ? advent.DISCS[Math.floor(Math.random() * advent.DISCS.length)] : item.id;
  const stack = new ItemStack(id, item.n);
  for (const [ench, level] of Object.entries(item.ench ?? {})) {
    try {   // optional API: without it the gift comes without the enchantment
      const type = mc.EnchantmentTypes?.get(ench);
      if (type) stack.getComponent("minecraft:enchantable")?.addEnchantment({ type, level });
    } catch (e) {
      report("error", { error: `enchant ${id} ${ench}: ${e}` });
    }
  }
  return stack;
}

function celebrate(player, big) {
  const dim = player.dimension;
  const at = player.location;
  try { dim.spawnParticle("minecraft:totem_particle", { x: at.x, y: at.y + 1, z: at.z }); } catch { /* id may vary */ }
  if (!big) return;
  for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
    try { dim.spawnEntity("minecraft:fireworks_rocket", { x: at.x + dx, y: at.y, z: at.z + dz }); } catch { /* no room */ }
  }
}

function openDoor(player, door) {
  if (!player.isValid) return;
  const s = advent.season(today());
  if (!s) return;
  const opened = doorsOf(player.name, s.year);
  const st = advent.doorState(door, s.day, opened);
  if (st.state !== "today" && st.state !== "late") return;   // two menus at once: the door is gone already
  saveDoors(player.name, s.year, [...opened, door]);         // first mark, then give - never twice
  const gift = advent.giftOf(door);
  const text = advent.giftText(gift);
  const container = player.getComponent("minecraft:inventory")?.container;
  for (const item of gift.items) {
    try {
      const rest = container?.addItem(itemStack(item));
      if (rest) player.dimension.spawnItem(rest, player.location); // inventory full: it lies at the feet
    } catch (e) {
      report("error", { error: `gift ${door} ${item.id ?? "disc"}: ${e}` });
    }
  }
  if (gift.taler) {
    system.sendScriptEvent("mcfs:holiday_news", JSON.stringify({
      v: 1, kind: "gift", holiday: advent.ID, player: player.name, amount: gift.taler,
      detail: `${advent.TITLE}, Türchen ${door}`,
    }));
  }
  report("opened", { holiday: advent.ID, season: s.year, player: player.name, door, gift: text });
  const last = door === advent.DOORS;
  try {
    player.onScreenDisplay.setTitle(`§6Türchen ${door}`, {
      subtitle: `§e${text}`, fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 20,
    });
    player.playSound("random.levelup");
  } catch { /* left */ }
  player.sendMessage(`§6[Adventskalender] §fTürchen ${door}: §e${text}`);
  celebrate(player, last);
  if (last) world.sendMessage(`§6Frohe Weihnachten, ${player.name}!`);
}

// ---------- greeting: first join of the day ----------

function greet(player) {
  if (!player.isValid) return;
  const day = today();
  const s = advent.season(day);
  if (!s) return;
  const iso = isoDate(day);
  if (world.getDynamicProperty(seenProp(player.name)) === iso) return;
  world.setDynamicProperty(seenProp(player.name), iso);
  const waiting = advent.openable(s.day, doorsOf(player.name, s.year));
  if (!waiting.length) return;
  const title = waiting[0] === s.day ? `Türchen ${s.day} wartet auf dich!`
    : `${waiting.length} ${waiting.length === 1 ? "Türchen wartet" : "Türchen warten"} auf dich!`;
  try {
    player.onScreenDisplay.setTitle("§6Adventskalender", {
      subtitle: `§e${title}`, fadeInDuration: 10, stayDuration: 50, fadeOutDuration: 10,
    });
    player.playSound("note.bell");
  } catch { /* left */ }
  system.runTimeout(() => { if (player.isValid) openCalendar(player, GREET_RETRIES); }, 40);
}

world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn) return;
  const player = ev.player;
  system.runTimeout(() => greet(player), GREET_DELAY);
});

// a new day while people are online (midnight, or a test date): greet them again
let lastDay = null;
system.runInterval(() => {
  const iso = isoDate(today());
  if (lastDay !== null && iso !== lastDay) {
    for (const p of world.getAllPlayers()) greet(p);
    reportState();
  }
  lastDay = iso;
}, 20 * 60);

// ---------- console / portal ----------

system.afterEvents.scriptEventReceive.subscribe((ev) => {
  // only scripts and the console (Server source); typed by a player it does nothing
  if (ev.id !== "mcfs:holiday" || ev.sourceType !== ScriptEventSource.Server) return;
  const cmd = parseControl(ev.message);
  if (cmd.action === "state") {
    reportState();
  } else if (cmd.action === "date") {
    if (cmd.date !== null && !parseIso(cmd.date)) return report("control", { error: "ungültiges Datum" });
    dateOverride = cmd.date === null ? null : parseIso(cmd.date);
    reportState();
  } else if (cmd.action === "reset") {
    const day = today();
    const year = advent.season(day)?.year ?? advent.lastSeasonYear(day);
    saveDoors(cmd.name, year, doorsOf(cmd.name, year).filter((d) => d !== cmd.door));
    world.setDynamicProperty(seenProp(cmd.name), undefined);   // greet again at the next join
    report("reset", { holiday: cmd.holiday, season: year, player: cmd.name, door: cmd.door });
    reportState();
  } else {
    report("control", { error: cmd.message });
  }
});

system.beforeEvents.startup.subscribe((ev) => {
  ev.customCommandRegistry.registerCommand({
    name: "mcfs:advent",
    description: "Adventskalender: heute ein Türchen öffnen",
    permissionLevel: CommandPermissionLevel.Any,
  }, (origin) => {
    const player = origin.sourceEntity;
    if (!(player instanceof Player)) {
      return { status: CustomCommandStatus.Failure, message: "Nur für Spieler." };
    }
    // command callbacks run read-only; open the form in the next tick
    system.run(() => openCalendar(player));
    return { status: CustomCommandStatus.Success };
  });
});

system.run(() => {
  // exactly this form: world-pack.sh and setup.sh wait for it
  console.warn(`${TAG} {"v":1,"started":true}`);
  report("holidays", { holidays: HOLIDAYS.map((h) => ({ id: h.ID, title: h.TITLE })), prefix: PROP_PREFIX });
  reportCatalog();
  reportState();
});
