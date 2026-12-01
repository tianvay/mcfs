// MCFS Skybound - Himmelswelt: sechs Reiche aus schwebenden Inseln über einem Wolkenmeer
//
// Reports to the server log:
//   [mcportal-skybound] {"v":1,...}
// console.warn on purpose: the server runs with content-log-level=warning.
// Uses only the stable @minecraft/server API - no experiments in the world.
//
// The dimension mcfs:skybound comes from dimensions/skybound.json and is empty ("void"); Bedrock cannot generate
// terrain there. gen.js computes the islands and the cloud sea, this script places them once, region by region.
import {
  system, world, BlockPermutation, BlockVolume, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus,
  ItemStack, Player,
} from "@minecraft/server";
import { BLOCKS, CLOUD_Y, FALLBACK, REALMS, REGION, genRegionJob, makeWorld, realmAt, regions, spawnPoint } from "./gen.js";

const TAG = "[mcportal-skybound]";
const DIM = "mcfs:skybound";
const SEED = 1;                    // the world was looked at with this seed (tools/skybound_preview.mjs)
const GEN_VERSION = 6;             // raise when gen.js changes what an existing world would get
const FALL_Y = CLOUD_Y - 16;       // below the clouds the player is put back
const READY_AFTER = 9;             // regions around the start island that must stand before anyone may travel
const BATCH = 1500;                // boxes per tick
const HEART = "mcfs:himmelsherz";

const log = (obj) => console.warn(`${TAG} ${JSON.stringify({ v: 1, ...obj })}`);
const errText = (e) => String(e?.message ?? e).slice(0, 200);
const sky = () => world.getDimension(DIM);
const REGIONS = regions();

// The world is computed once, after the start: islands, bridges and landmarks of all realms.
let land = null;
function getLand() {
  if (!land) {
    const t0 = Date.now();
    land = makeWorld(SEED);
    log({ world: "computed", ms: Date.now() - t0, islands: land.islands.length, links: land.links });
  }
  return land;
}

// ---- building the world ----------------------------------------------------------------------------------------------

let built = 0;          // regions that stand (world property sky:built)
let building = false;
const unknown = [];     // blocks this server does not know (older Bedrock) - a similar one stands in

function permutations() {
  const resolve = (entry) => {
    const [id, states] = entry.split("|");
    if (states) return BlockPermutation.resolve(id, JSON.parse(states));
    if (id.endsWith("_leaves")) { try { return BlockPermutation.resolve(id, { persistent_bit: true }); } catch { /* without the state */ } }
    return BlockPermutation.resolve(id);
  };
  return BLOCKS.map((entry, i) => {
    try { return resolve(entry); } catch {
      unknown.push(entry);
      return resolve(BLOCKS[FALLBACK[i] ?? 1]);
    }
  });
}

/** Empties a region before it is built again, so nothing of an older generator version is left over. */
async function wipe(dim, rx, rz) {
  for (let y = -16; y < 240; y += 8) {
    try {
      dim.fillBlocks(new BlockVolume({ x: rx * REGION, y, z: rz * REGION }, { x: rx * REGION + REGION - 1, y: y + 7, z: rz * REGION + REGION - 1 }), "minecraft:air");
    } catch { /* chunk not there: the placing after it notices and repeats the region */ }
    if (y % 32 === 0) await system.waitTicks(1);
  }
}

/** Places boxes, a batch per tick. Returns the boxes that could not be placed (chunk not loaded). */
async function place(dim, ops, perms) {
  const failed = [];
  for (let i = 0; i < ops.length; i++) {
    const [x0, y0, z0, x1, y1, z1, b] = ops[i];
    try {
      dim.fillBlocks(new BlockVolume({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }), perms[b]);
    } catch { failed.push(ops[i]); }
    if (i % BATCH === BATCH - 1) await system.waitTicks(1);
  }
  return failed;
}

/** True when all 16 chunks of a region answer. */
function regionLoaded(dim, rx, rz) {
  for (let cx = 0; cx < REGION; cx += 16) for (let cz = 0; cz < REGION; cz += 16) {
    try { if (!dim.getBlock({ x: rx * REGION + cx + 8, y: 0, z: rz * REGION + cz + 8 })) return false; } catch { return false; }
  }
  return true;
}

/** Computes the boxes of a region, a few milliseconds per tick, so the game does not stutter while it builds. */
async function compute(rx, rz) {
  const job = genRegionJob(getLand(), rx, rz);
  for (;;) {
    const t = Date.now();
    let step;
    do { step = job.next(); } while (!step.done && Date.now() - t < 12);
    if (step.done) return step.value;
    await system.waitTicks(1);
  }
}

async function build() {
  if (building) return;
  building = true;
  try {
    const state = JSON.parse(world.getDynamicProperty("sky:built") ?? "null");
    built = state?.v === GEN_VERSION ? state.done : 0;
    if (built >= REGIONS.length) return;
    // An older generator version built this world: empty every region first. This also removes what players
    // built there - so GEN_VERSION only changes while the pack is in development.
    const clean = !!state && (state.v !== GEN_VERSION || state.clean === true);
    const dim = sky(), perms = permutations(), areas = world.tickingAreaManager;
    const t0 = Date.now();
    let attempt = 0, slow = 0;
    const held = [];
    log({ build: "start", from: built, of: REGIONS.length, clean });
    while (built < REGIONS.length) {
      const [rx, rz] = REGIONS[built];
      const from = { x: rx * REGION, y: 0, z: rz * REGION }, to = { x: rx * REGION + REGION - 1, y: 0, z: rz * REGION + REGION - 1 };
      // Ask the chunks instead of the promise of createTickingArea - it sometimes never settles. Finished areas stay
      // loaded for a few more regions: unloading one at once takes chunks of the neighbouring region with it,
      // and those then refuse to load for half a minute.
      const id = `skybound_b${attempt++}`;
      areas.createTickingArea(id, { dimension: dim, from, to }).catch(() => {});
      let waited = 0;
      for (; waited < 300 && !regionLoaded(dim, rx, rz); waited += 4) await system.waitTicks(4);
      if (waited >= 100) slow++;
      held.push(id);
      while (held.length > 4) { try { areas.removeTickingArea(held.shift()); } catch { /* fine */ } }
      if (clean) await wipe(dim, rx, rz);
      let todo = await compute(rx, rz);
      for (let round = 0; round < 5 && todo.length; round++) {
        if (round) await system.waitTicks(40);
        todo = await place(dim, todo, perms);
      }
      if (todo.length) { log({ build: "retry", region: built, left: todo.length }); await system.waitTicks(100); continue; }
      built++;
      world.setDynamicProperty("sky:built", JSON.stringify({ v: GEN_VERSION, done: built, clean: clean && built < REGIONS.length }));
      if (built === READY_AFTER || built % 50 === 0) log({ build: "progress", done: built, of: REGIONS.length, s: Math.round((Date.now() - t0) / 1000), slow });
    }
    for (const id of held) { try { areas.removeTickingArea(id); } catch { /* fine */ } }
    log({ build: "done", regions: built, s: Math.round((Date.now() - t0) / 1000), slow, clean, unknown: [...new Set(unknown)] });
  } catch (e) {
    log({ build: "error", error: errText(e), done: built });
  } finally {
    building = false;
  }
}

// ---- travel ---------------------------------------------------------------------------------------------------------

async function travelIn(player) {
  if (built < Math.min(READY_AFTER, REGIONS.length)) {
    build();
    return player.sendMessage(`§7Die Himmelswelt entsteht gerade (${Math.floor(built * 100 / REGIONS.length)} %). Versuch es gleich noch einmal.`);
  }
  if (player.dimension.id !== DIM) {
    const l = player.location;
    player.setDynamicProperty("sky:return", JSON.stringify({ d: player.dimension.id, x: l.x, y: l.y, z: l.z }));
  }
  world.tickingAreaManager.createTickingArea("skybound_start", { dimension: sky(), from: { x: -16, y: 0, z: -16 }, to: { x: 15, y: 0, z: 15 } }).catch(() => {});
  for (let waited = 0; waited < 60 && !sky().getBlock({ x: 0, y: 0, z: 0 }); waited += 4) await system.waitTicks(4);
  player.teleport(spawnPoint(getLand()), { dimension: sky() });
  player.sendMessage("§bWillkommen in der Himmelswelt. §7Sechs Wegsteine zeigen zu den sechs Reichen. §f/skybound info §7zeigt, was du schon gefunden hast.");
  if (built < REGIONS.length) player.sendMessage(`§7In der Ferne wird noch gebaut (${Math.floor(built * 100 / REGIONS.length)} %).`);
  log({ travel: "in", player: player.name });
}

function travelHome(player) {
  let back = null;
  try { back = JSON.parse(player.getDynamicProperty("sky:return") ?? "null"); } catch { /* use spawn */ }
  if (back) {
    player.teleport({ x: back.x, y: back.y, z: back.z }, { dimension: world.getDimension(back.d) });
  } else {
    const s = world.getDefaultSpawnLocation();
    player.teleport({ x: s.x + 0.5, y: s.y > 300 ? 100 : s.y, z: s.z + 0.5 }, { dimension: world.getDimension("overworld") });
  }
  player.sendMessage("§aZurück in der Oberwelt.");
  log({ travel: "home", player: player.name, saved: !!back });
}

// ---- the six keepsakes and the sky heart ------------------------------------------------------------------------------

const found = (player) => Number(player.getDynamicProperty("sky:found") ?? 0);
const count = (mask) => [1, 2, 3, 4, 5, 6].filter((r) => mask & (1 << r)).length;

function carries(player, itemId) {
  const inv = player.getComponent("inventory")?.container;
  for (let i = 0; inv && i < inv.size; i++) if (inv.getItem(i)?.typeId === itemId) return true;
  return false;
}

const lastTouch = new Map(); // the event repeats while the button is held

function collect(player, realm) {
  const now = system.currentTick;
  if (now - (lastTouch.get(player.id) ?? -100) < 20) return;
  lastTouch.set(player.id, now);
  const r = REALMS[realm];
  if (carries(player, r.item)) return player.sendMessage(`§7Du trägst §f${r.itemName}§7 schon bei dir.`);
  if (carries(player, HEART)) return player.sendMessage("§7Dein Himmelsherz ist schon vollständig.");
  const inv = player.getComponent("inventory")?.container;
  const stack = new ItemStack(r.item, 1);
  if (inv && inv.emptySlotsCount > 0) inv.addItem(stack); else player.dimension.spawnItem(stack, player.location);
  const mask = found(player) | (1 << realm);
  player.setDynamicProperty("sky:found", mask);
  player.playSound("random.levelup", { volume: 0.8, pitch: 1.2 });
  try { player.dimension.spawnParticle("minecraft:totem_particle", { x: player.location.x, y: player.location.y + 1, z: player.location.z }); } catch { /* particle not known */ }
  const n = count(mask);
  player.onScreenDisplay.setTitle(`§6${r.itemName}`, { subtitle: `§f${n} von 6 gefunden`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 20 });
  player.sendMessage(n >= 6
    ? "§6Du hast alle sechs gefunden! §fLege sie an der Werkbank zusammen: Daraus wird das §bHimmelsherz§f."
    : `§6${r.itemName} §fgefunden §7(${n} von 6).`);
  log({ found: r.id, player: player.name, n });
}

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const id = ev.block?.typeId;
  if (!id?.startsWith("mcfs:source_")) return;
  const realm = REALMS.findIndex((r) => r.source === id);
  const player = ev.player;
  if (realm > 0) system.run(() => { try { collect(player, realm); } catch (e) { log({ error: errText(e), where: "collect" }); } });
});

function info(player) {
  const l = player.location, mask = found(player), inSky = player.dimension.id === DIM;
  const lines = [`§bHimmelswelt §7– ${inSky ? `du bist in: §f${REALMS[realmAt(l.x, l.z, SEED)].name}` : "du bist nicht dort (§f/skybound§7)"}`];
  for (let r = 1; r <= 6; r++) {
    lines.push(`${mask & (1 << r) ? "§a✔" : "§8–"} §f${REALMS[r].itemName} §7· ${REALMS[r].name}, im ${REALMS[r].dir}`);
  }
  lines.push(count(mask) >= 6 ? "§6Alle sechs an der Werkbank ergeben das Himmelsherz." : "§7Jedes Reich hat ein Wahrzeichen. Dort leuchtet, was du suchst.");
  lines.push(`§8X ${Math.floor(l.x)} Y ${Math.floor(l.y)} Z ${Math.floor(l.z)} · Tageszeit ${world.getTimeOfDay()} · gebaut ${built}/${REGIONS.length}`);
  player.sendMessage(lines.join("\n"));
}

async function handle(player, what) {
  if (what === "" || what === "hin") return travelIn(player);
  if (what === "heim" || what === "home") return travelHome(player);
  if (what === "info") return info(player);
  player.sendMessage("§7/skybound §f(hin) §7| §fheim §7| §finfo");
}

system.beforeEvents.startup.subscribe((ev) => {
  ev.customCommandRegistry.registerCommand({
    name: "mcfs:skybound",
    description: "Himmelswelt: /skybound | heim | info",
    permissionLevel: CommandPermissionLevel.Any,
    optionalParameters: [{ name: "befehl", type: CustomCommandParamType.String }],
  }, (origin, what) => {
    const player = origin.sourceEntity;
    if (!(player instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Nur für Spieler." };
    system.run(() => handle(player, String(what ?? "").toLowerCase()).catch((e) => {
      player.sendMessage(`§cSkybound: ${errText(e)}`);
      log({ error: errText(e), cmd: what ?? "" });
    }));
    return { status: CustomCommandStatus.Success };
  });
});

// ---- realms: haze, name on the screen, thunder; and where a player last stood safely -----------------------------------
// The haze of the graphics pack (fogs/mcfs_sky_<realm>_fog_setting.json) lies on the player's fog stack while they
// are in the dimension. It ends before the view distance, so it also colours the sky and hides the edge of the world.

const FOG_ID = "mcfs_skybound";
const where = new Map(); // player id -> realm index the haze is set for (-1: not in the sky)
const safe = new Map();  // player id -> last place on solid ground in the sky

system.runInterval(() => {
  const here = new Set();
  for (const p of world.getPlayers()) {
    here.add(p.id);
    try {
      const inSky = p.dimension.id === DIM;
      const l = p.location;
      const realm = inSky ? realmAt(l.x, l.z, SEED) : -1;
      if (inSky && p.isOnGround && l.y > CLOUD_Y + 8) safe.set(p.id, { x: l.x, y: l.y + 0.2, z: l.z });
      if ((where.get(p.id) ?? -1) !== realm) {
        const first = !where.has(p.id) || where.get(p.id) === -1;
        where.set(p.id, realm);
        p.runCommand(`fog @s remove ${FOG_ID}`);
        if (inSky) {
          p.runCommand(`fog @s push mcfs:sky_${REALMS[realm].id} ${FOG_ID}`);
          const r = REALMS[realm];
          const hint = r.item && !(found(p) & (1 << realm)) ? `§7Hier wartet: §f${r.itemName}` : "";
          if (!first || realm > 0) p.onScreenDisplay.setTitle(`§b${r.name}`, { subtitle: hint, fadeInDuration: 10, stayDuration: 50, fadeOutDuration: 20 });
        }
      }
      if (realm === 2 && Math.random() < 0.04) p.playSound("ambient.weather.thunder", { volume: 0.6, pitch: 0.8 + Math.random() * 0.4 });
    } catch (e) { log({ error: errText(e), where: "realm" }); }
  }
  for (const id of where.keys()) if (!here.has(id)) { where.delete(id); safe.delete(id); } // left the server
}, 20);

// ---- never lose a player to the void ---------------------------------------------------------------------------------

system.runInterval(() => {
  for (const p of world.getPlayers()) {
    if (p.dimension.id !== DIM || p.location.y >= FALL_Y) continue;
    try {
      p.teleport(safe.get(p.id) ?? spawnPoint(getLand()), { dimension: sky() });
      p.addEffect("slow_falling", 60, { showParticles: false });
      p.sendMessage("§7Die Wolken haben dich verschluckt und dort wieder ausgespuckt, wo du zuletzt festen Boden hattest.");
      log({ caught: p.name });
    } catch (e) { log({ error: errText(e), where: "fall" }); }
  }
}, 10);

// ---- for the admin at the console ------------------------------------------------------------------------------------
//   scriptevent mcfs:skybound selftest                    ground, clouds and biome at the start island, the keepsakes
//   scriptevent mcfs:skybound rebuild                     empty and place all regions again (after a change of gen.js)
//   scriptevent mcfs:skybound clear x0 y0 z0 x1 y1 z1     fill a box with air (one region at most)
system.afterEvents.scriptEventReceive.subscribe(async (ev) => {
  if (ev.id !== "mcfs:skybound") return;
  const [what, ...n] = ev.message.split(" ");
  const areas = world.tickingAreaManager;
  try {
    if (what === "selftest") {
      const r = { selftest: true, built, of: REGIONS.length, building };
      const dim = sky(), s = spawnPoint(getLand());
      areas.createTickingArea("skybound_test", { dimension: dim, from: { x: -16, y: 0, z: -16 }, to: { x: 15, y: 0, z: 15 } }).catch(() => {});
      for (let waited = 0; waited < 100 && !dim.getBlock({ x: 0, y: 0, z: 0 }); waited += 4) await system.waitTicks(4);
      try { r.biome = dim.getBiome({ x: 0, y: s.y, z: 0 })?.id; } catch (e) { r.biome = "?" + errText(e); }
      r.ground = dim.getBlock({ x: 0, y: s.y - 1, z: 0 })?.typeId;
      r.above = dim.getBlock({ x: 0, y: s.y, z: 0 })?.typeId;
      r.cloud = dim.getBlock({ x: 60, y: CLOUD_Y, z: 60 })?.typeId ?? "not loaded";
      r.sources = getLand().sources.slice(1).map((p) => `${p.x},${p.y},${p.z}`);
      r.items = REALMS.slice(1).map((x) => { try { return new ItemStack(x.item, 1).typeId === x.item; } catch { return false; } });
      try { r.heart = new ItemStack(HEART, 1).typeId; } catch (e) { r.heart = errText(e); }
      try { areas.removeTickingArea("skybound_test"); } catch { /* fine */ }
      return log(r);
    }
    if (what === "rebuild") {
      if (building) return log({ rebuild: "busy" });
      world.setDynamicProperty("sky:built", JSON.stringify({ v: GEN_VERSION, done: 0, clean: true }));
      return build();
    }
    if (what === "clear" && n.length === 6 && n.every((v) => Number.isInteger(Number(v)))) {
      const [x0, y0, z0, x1, y1, z1] = n.map(Number);
      const dim = sky();
      areas.createTickingArea("skybound_clear", { dimension: dim, from: { x: x0, y: 0, z: z0 }, to: { x: x1, y: 0, z: z1 } }).catch(() => {});
      await system.waitTicks(100);
      dim.fillBlocks(new BlockVolume({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }), "minecraft:air");
      try { areas.removeTickingArea("skybound_clear"); } catch { /* fine */ }
      log({ cleared: n.map(Number) });
    }
  } catch (e) { log({ error: errText(e), where: what }); }
});

system.run(() => { console.warn(`${TAG} {"v":1,"started":true}`); build(); });
