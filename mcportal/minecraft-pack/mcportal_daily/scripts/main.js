// Minecraft Family Portal - Tagesaufgaben (behavior pack, change M24, docs/23-tagesaufgaben.md)
//
//  * Every player gets three tasks a day (German time): easy, medium, hard - rules and catalog in tasks.js.
//  * First join of the day: the tasks in the chat (no form popping up - in December the advent calendar does that).
//    Progress briefly in the action bar, title + sound when a task is done, bonus when all three are.
//  * /aufgaben (mcfs:aufgaben) shows the tasks; one task a day may be swapped there.
//  * The record of each player lives in the world (dynamic property "mcfs_daily:<name>", survives restarts).
//  * Sterntaler: the shop pack books them (system.sendScriptEvent "mcfs:daily_news", shop 1.2.0); without it the
//    tasks work all the same, only without Sterntaler.
//  * Console / portal: /scriptevent mcfs:daily state | reroll <name> | complete <1-3> <name> | date <YYYY-MM-DD> | date off
//  * Log lines for the portal: [mcportal-daily] {"v":1,"event":...}: catalog and state at every start, state at the
//    change of the day, progress (every 20 s if something moved), done, bonus, swap, reroll.
// Uses only stable APIs (@minecraft/server, @minecraft/server-ui) - no experiments in the world.
// console.warn on purpose: the server runs with content-log-level=warning.
import * as mc from "@minecraft/server";
import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { berlinDate, isoDate, parseIso } from "./calendar.js";
import * as T from "./tasks.js";

const { CommandPermissionLevel, CustomCommandStatus, EntityInitializationCause, Player, ScriptEventSource, system, world } = mc;

const TAG = "[mcportal-daily]";
const SAMPLE_TICKS = 20;          // distance / XP: every second
const BIOME_TICKS = 20 * 5;       // biome: every 5 s
const SAVE_TICKS = 20 * 10;       // write changed records to the world
const REPORT_TICKS = 20 * 20;     // progress line for the portal
const GREET_DELAY = 20 * 12;      // after spawning (the advent greeting comes at 8 s)
const BAR_GAP_MS = 2000;          // action bar at most every 2 s per player
const FORM_RETRIES = 15;
const MAX_STEP = 60;              // blocks per second; more is a teleport/respawn, not travel
const BREED_WINDOW_MS = 60_000;
const BREED_RADIUS = 16;
const TIER_COLOR = ["§a", "§e", "§c"];

let dateOverride = null;          // console "date ...": pretend another day (not stored)
const today = () => isoDate(dateOverride ?? berlinDate(Date.now()));

function report(event, data) {
  console.warn(`${TAG} ${JSON.stringify({ v: 1, event, ...data })}`);
}

// ---------- records ----------

/** name -> record (tasks.readPlayer shape); loaded on first use */
const records = new Map();
const dirty = new Set();
const moved = new Set();          // progress since the last report line
let rerolls = 0;

function load(name) {
  let rec = records.get(name);
  if (!rec) {
    rec = T.readPlayer(world.getDynamicProperty(T.PROP_PREFIX + name));
    records.set(name, rec);
  }
  return rec;
}

function save(name) {
  const rec = records.get(name);
  if (rec) world.setDynamicProperty(T.PROP_PREFIX + name, T.writePlayer(rec));
  dirty.delete(name);
}

/** the record of `name` with today's tasks (chosen now if the day is new) */
function recOf(name) {
  const rec = load(name);
  if (T.ensureDay(rec, name, today()).changed) {
    dirty.add(name);
    moved.add(name);
  }
  return rec;
}

// ---------- telling the player ----------

function taskLine(s, i) {
  const t = T.task(s.id);
  const mark = s.ok ? "§2[geschafft] §7" : TIER_COLOR[i];
  return `${mark}${i + 1}. ${t?.text ?? s.id} §7(${T.reward(i)} Sterntaler)`;
}

const greeted = new Map();        // name -> day the tasks were last shown in the chat (until the next restart)

/** the tasks in the chat, once per day and player (first join, new day while online) */
function greetOnce(player) {
  if (!player.isValid) return;
  const rec = recOf(player.name);
  if (greeted.get(player.name) === rec.d) return;
  greet(player);
}

function greet(player) {
  if (!player.isValid) return;
  const rec = recOf(player.name);
  greeted.set(player.name, rec.d);
  player.sendMessage(`§6[Tagesaufgaben] §fDeine Aufgaben für heute (§e/aufgaben§f):\n`
    + rec.t.map(taskLine).join("\n"));
  try { player.playSound("note.pling"); } catch { /* left */ }
}

const barAt = new Map();

function bar(player, rec, slots) {
  const now = Date.now();
  if (now - (barAt.get(player.name) ?? 0) < BAR_GAP_MS) return;
  barAt.set(player.name, now);
  try { player.onScreenDisplay.setActionBar(`§e${T.progressText(rec.t[slots[0]])}`); } catch { /* left */ }
}

function pay(name, amount, kind, detail) {
  system.sendScriptEvent("mcfs:daily_news", JSON.stringify({ v: 1, kind, player: name, amount, detail }));
}

/** rewards, titles and log lines for the result of tasks.advance / complete */
function settle(name, rec, r, player, how = "game") {
  for (const i of r.done) {
    const t = T.task(rec.t[i].id);
    pay(name, T.reward(i), "done", t.text);
    report("done", { player: name, date: rec.d, slot: i + 1, id: t.id, amount: T.reward(i), how });
    if (player?.isValid && !r.bonus) {
      try {
        player.onScreenDisplay.setTitle("§6Aufgabe geschafft!", {
          subtitle: `§e${t.text}`, fadeInDuration: 10, stayDuration: 50, fadeOutDuration: 15,
        });
        player.playSound("random.levelup");
      } catch { /* left */ }
      player.sendMessage(`§6[Tagesaufgaben] §fGeschafft: §e${t.text}`);
    }
  }
  if (r.bonus) {
    pay(name, T.REWARDS.bonus, "bonus", "alle drei Tagesaufgaben");
    report("bonus", { player: name, date: rec.d, amount: T.REWARDS.bonus, streak: rec.s, best: rec.b });
    if (player?.isValid) {
      try {
        player.onScreenDisplay.setTitle("§6Alle Aufgaben geschafft!", {
          subtitle: `§eBonus +${T.REWARDS.bonus} · ${rec.s} ${rec.s === 1 ? "Tag" : "Tage"} in Folge`,
          fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 20,
        });
        player.playSound("firework.launch");
        player.playSound("random.levelup");
      } catch { /* left */ }
      player.sendMessage(`§6[Tagesaufgaben] §fAlle drei geschafft! Serie: §e${rec.s}`);
    }
  }
  if (r.done.length || r.progressed.length || r.flags.length) {
    dirty.add(name);
    moved.add(name);
  }
}

/** one game event of a player */
function handle(player, ev) {
  if (!player?.isValid) return;
  const name = player.name;
  const rec = recOf(name);
  const r = T.advance(rec, ev);
  if (r.progressed.length && !r.done.length) bar(player, rec, r.progressed);
  settle(name, rec, r, player);
}

// ---------- game events ----------

world.afterEvents.playerBreakBlock.subscribe((ev) => {
  const perm = ev.brokenBlockPermutation;
  let states;
  try { states = perm.getAllStates(); } catch { states = {}; }
  handle(ev.player, { kind: "break", id: perm.type.id, states });
});

world.afterEvents.playerPlaceBlock.subscribe((ev) => {
  handle(ev.player, { kind: "place", id: ev.block.typeId });
});

world.afterEvents.entityDie.subscribe((ev) => {
  const killer = ev.damageSource.damagingEntity;
  if (killer instanceof Player) handle(killer, { kind: "kill", id: ev.deadEntity.typeId });
});

world.afterEvents.itemCompleteUse.subscribe((ev) => {
  if (ev.source instanceof Player && ev.itemStack) handle(ev.source, { kind: "eat", id: ev.itemStack.typeId });
});

// breeding as in the statistics: a baby is credited to the player who fed an animal of its type nearby
let feeds = [];
// shearing: a sheep that was not sheared before the interaction and is sheared one tick later
const wasSheared = new Map();     // entity id -> sheared before the interaction (beforeEvents, if available)

function holdsShears(player) {
  try {
    const inv = player.getComponent("minecraft:inventory")?.container;
    return inv?.getItem(player.selectedSlotIndex)?.typeId === "minecraft:shears";
  } catch { return false; }
}

const sheared = (e) => { try { return !!e.getComponent("minecraft:is_sheared"); } catch { return false; } };

try {
  world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
    const t = ev.target;
    if (t?.typeId === "minecraft:sheep") wasSheared.set(t.id, sheared(t));
  });
} catch { /* not in this API version: then only "sheared afterwards" counts, see below */ }

const shearCounted = new Map();   // entity id -> time, fallback without beforeEvents

world.afterEvents.playerInteractWithEntity.subscribe((ev) => {
  const t = ev.target;
  if (!t || !t.isValid) return;
  const player = ev.player;
  const l = t.location;
  feeds.push({ name: player.name, type: t.typeId, x: l.x, z: l.z, dim: t.dimension.id, at: Date.now() });
  if (feeds.length > 200) feeds = feeds.slice(-100);
  if (t.typeId !== "minecraft:sheep") return;
  const shears = ev.itemStack?.typeId === "minecraft:shears" || ev.beforeItemStack?.typeId === "minecraft:shears"
    || holdsShears(player);
  if (!shears) return;
  const before = wasSheared.has(t.id) ? wasSheared.get(t.id) : undefined;
  wasSheared.delete(t.id);
  system.runTimeout(() => {
    if (!t.isValid || !sheared(t)) return;
    if (before === true) return;
    if (before === undefined) {   // no beforeEvents: count each sheep at most every 5 minutes
      const last = shearCounted.get(t.id) ?? 0;
      if (Date.now() - last < 300_000) return;
      shearCounted.set(t.id, Date.now());
    }
    handle(player, { kind: "shear", id: t.typeId });
  }, 1);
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
  if (!best) return;
  const player = world.getAllPlayers().find((p) => p.name === best.name);
  if (player) handle(player, { kind: "breed", id: baby.typeId });
});

// ---------- distance, XP, biome (sampled) ----------

const last = new Map();           // name -> {x, y, z, dim, xp}

function mode(p) {
  const riding = p.getComponent("minecraft:riding")?.entityRidingOn;
  if (riding) {
    const t = riding.typeId;
    if (t.includes("boat") || t.includes("raft")) return "boat";
    if (t.includes("minecart")) return "minecart";
    if (t === "minecraft:horse" || t === "minecraft:donkey" || t === "minecraft:mule"
        || t.endsWith("skeleton_horse") || t.endsWith("zombie_horse")) return "horse";
    return "ride";
  }
  if (p.isGliding) return "elytra";
  if (p.isFlying) return "fly";
  if (p.isSwimming || p.isInWater) return "swim";
  return "walk";
}

function sample() {
  for (const p of world.getAllPlayers()) {
    try {
      const loc = p.location;
      const dim = p.dimension.id;
      const xp = p.getTotalXp();
      const prev = last.get(p.name);
      last.set(p.name, { x: loc.x, y: loc.y, z: loc.z, dim, xp });
      if (!prev) continue;
      if (prev.dim === dim) {
        const step = Math.hypot(loc.x - prev.x, loc.y - prev.y, loc.z - prev.z);
        if (step > 0.05 && step < MAX_STEP) handle(p, { kind: "dist", mode: mode(p), dim, blocks: step });
      }
      if (xp > prev.xp) handle(p, { kind: "xp", amount: xp - prev.xp });
    } catch { /* player left in between */ }
  }
}

function sampleBiomes() {
  for (const p of world.getAllPlayers()) {
    try {
      const id = p.dimension.getBiome(p.location)?.id;
      if (id) handle(p, { kind: "biome", id });
    } catch { /* no biome there (or no getBiome in this version) */ }
  }
}

// ---------- the form: /aufgaben ----------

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

function openTasks(player, retries = FORM_RETRIES) {
  if (!player.isValid) return;
  const rec = recOf(player.name);
  const streak = rec.s ? `Serie: §e${rec.s} ${rec.s === 1 ? "Tag" : "Tage"}§r (beste: ${rec.b})` : "Noch keine Serie.";
  const swapText = rec.sw ? "Heute schon getauscht." : "Tippe eine Aufgabe an, um sie einmal am Tag zu tauschen.";
  const form = new ActionFormData()
    .title("Tagesaufgaben")
    .body(`Alle drei: Bonus +${T.REWARDS.bonus} Sterntaler.\n${streak}\n§7${swapText}`);
  rec.t.forEach((s, i) => {
    const t = T.task(s.id);
    form.button(s.ok
      ? `§2${t.text}\n§2geschafft`
      : `${TIER_COLOR[i]}${t.text}\n§8${Math.floor(s.p)} / ${t.goal} · ${T.reward(i)} Sterntaler`);
  });
  show(form, player, retries, (res) => {
    const i = res.selection;
    const s = rec.t[i];
    if (!s) return;
    if (s.ok) return player.sendMessage("§6[Tagesaufgaben] §fDie hast du heute schon geschafft.");
    if (rec.sw) return player.sendMessage("§6[Tagesaufgaben] §fDu hast heute schon einmal getauscht.");
    askSwap(player, i);
  });
}

function askSwap(player, i) {
  const rec = recOf(player.name);
  const t = T.task(rec.t[i].id);
  const form = new MessageFormData()
    .title("Aufgabe tauschen?")
    .body(`„${t.text}“ gegen eine andere ${T.TIER_TEXT[T.TIERS[i]]}e Aufgabe tauschen?\n`
      + "Das geht nur einmal am Tag, der Fortschritt verfällt.")
    .button1("Tauschen")
    .button2("Lieber nicht");
  show(form, player, FORM_RETRIES, (res) => {
    if (res.selection !== 0) return;
    const from = rec.t[i].id;
    const id = T.swap(rec, player.name, i);
    if (!id) return player.sendMessage("§6[Tagesaufgaben] §fTauschen geht gerade nicht.");
    dirty.add(player.name);
    moved.add(player.name);
    report("swap", { player: player.name, date: rec.d, slot: i + 1, from, to: id });
    player.sendMessage(`§6[Tagesaufgaben] §fNeue Aufgabe: ${TIER_COLOR[i]}${T.task(id).text}`);
  });
}

// ---------- log lines for the portal ----------

const playerOut = (rec) => ({ d: rec.d, t: rec.t.map(T.slotOut), sw: rec.sw, s: rec.s, b: rec.b, n: rec.n });

function reportState() {
  const players = {};
  for (const id of world.getDynamicPropertyIds()) {
    if (!id.startsWith(T.PROP_PREFIX)) continue;
    const name = id.slice(T.PROP_PREFIX.length);
    const rec = records.get(name) ?? T.readPlayer(world.getDynamicProperty(id));
    if (rec.t.length === 3) players[name] = playerOut(rec);
  }
  for (const [name, rec] of records) {
    if (rec.t.length === 3) players[name] = playerOut(rec);
  }
  report("state", { date: today(), test_date: dateOverride !== null, players });
}

function reportProgress() {
  if (!moved.size) return;
  const players = {};
  for (const name of moved) {
    const rec = records.get(name);
    if (rec?.t.length === 3) players[name] = playerOut(rec);
  }
  moved.clear();
  if (Object.keys(players).length) report("progress", { players });
}

// ---------- timers ----------

system.runInterval(sample, SAMPLE_TICKS);
system.runInterval(sampleBiomes, BIOME_TICKS);
system.runInterval(() => { for (const name of [...dirty]) save(name); }, SAVE_TICKS);
system.runInterval(reportProgress, REPORT_TICKS);

// a new day while people are online (midnight, or a test date): new tasks for them
let lastDay = null;
system.runInterval(() => {
  const iso = today();
  if (lastDay !== null && iso !== lastDay) {
    for (const p of world.getAllPlayers()) greetOnce(p);
    reportState();
  }
  lastDay = iso;
}, 20 * 60);

world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn) return;
  const player = ev.player;
  system.runTimeout(() => greetOnce(player), GREET_DELAY);
});

world.afterEvents.playerLeave.subscribe((ev) => {
  last.delete(ev.playerName);
  barAt.delete(ev.playerName);
  if (dirty.has(ev.playerName)) save(ev.playerName);
});

// ---------- console / portal ----------

system.afterEvents.scriptEventReceive.subscribe((ev) => {
  // only scripts and the console (Server source); typed by a player it does nothing
  if (ev.id !== "mcfs:daily" || ev.sourceType !== ScriptEventSource.Server) return;
  const cmd = T.parseControl(ev.message);
  const online = (name) => world.getAllPlayers().find((p) => p.name === name);
  if (cmd.action === "state") {
    reportState();
  } else if (cmd.action === "date") {
    if (cmd.date !== null && !parseIso(cmd.date)) return report("control", { error: "ungültiges Datum" });
    dateOverride = cmd.date === null ? null : parseIso(cmd.date);
    for (const p of world.getAllPlayers()) greetOnce(p);
    reportState();
  } else if (cmd.action === "reroll") {
    const player = online(cmd.name);
    const rec = recOf(cmd.name);
    const from = rec.t.map((s) => s.id);
    T.reroll(rec, cmd.name, String(++rerolls) + Date.now());
    dirty.add(cmd.name);
    moved.add(cmd.name);
    save(cmd.name);
    report("reroll", { player: cmd.name, date: rec.d, from, to: rec.t.map((s) => s.id) });
    if (player) greet(player);
  } else if (cmd.action === "complete") {
    const player = online(cmd.name);
    const rec = recOf(cmd.name);
    settle(cmd.name, rec, T.complete(rec, cmd.slot), player, "admin");
    save(cmd.name);
  } else {
    report("control", { error: cmd.message });
  }
});

system.beforeEvents.startup.subscribe((ev) => {
  ev.customCommandRegistry.registerCommand({
    name: "mcfs:aufgaben",
    description: "Tagesaufgaben: deine drei Aufgaben für heute",
    permissionLevel: CommandPermissionLevel.Any,
  }, (origin) => {
    const player = origin.sourceEntity;
    if (!(player instanceof Player)) {
      return { status: CustomCommandStatus.Failure, message: "Nur für Spieler." };
    }
    // command callbacks run read-only; open the form in the next tick
    system.run(() => openTasks(player));
    return { status: CustomCommandStatus.Success };
  });
});

system.run(() => {
  // exactly this form: world-pack.sh and setup.sh wait for it
  console.warn(`${TAG} {"v":1,"started":true}`);
  // Is there a sky world (pack mcportal_skybound)? Then its task is in the draw; without it nobody gets that task.
  try { if (world.getDimension(T.SKY_DIM)) T.WORLD.skyworld = 1; } catch { /* no such dimension in this world */ }
  report("world", { skyworld: !!T.WORLD.skyworld });
  report("catalog", { tasks: T.catalog(), rewards: T.REWARDS, tiers: T.TIERS, prefix: T.PROP_PREFIX });
  reportState();
});
