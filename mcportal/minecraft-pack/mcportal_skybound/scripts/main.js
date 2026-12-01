// MCFS Skybound - Himmelsdimension mit schwebenden Inseln über einem Wolkenmeer
//
// Reports to the server log:
//   [mcportal-skybound] {"v":1,...}
// console.warn on purpose: the server runs with content-log-level=warning.
// Uses only the stable @minecraft/server API - no experiments in the world.
//
// The dimension mcfs:skybound comes from dimensions/skybound.json and is empty ("void"); Bedrock cannot generate
// terrain there. gen.js computes the islands and the cloud sea, this script places them once, region by region.
import {
  system, world, BlockPermutation, BlockVolume, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, Player,
} from "@minecraft/server";
import { BLOCKS, CLOUD_Y, FALLBACK, REGION, genRegion, makeWorld, regions, spawnPoint } from "./gen.js";

const TAG = "[mcportal-skybound]";
const DIM = "mcfs:skybound";
const SEED = 1;                    // the islands were looked at with this seed (tools/skybound_preview.mjs)
const GEN_VERSION = 5;             // raise when gen.js changes what an existing world would get
const FALL_Y = CLOUD_Y - 16;       // below the clouds the player is put back
const READY_AFTER = 9;             // regions around the start island that must stand before anyone may travel

const log = (obj) => console.warn(`${TAG} ${JSON.stringify({ v: 1, ...obj })}`);
const errText = (e) => String(e?.message ?? e).slice(0, 200);
const sky = () => world.getDimension(DIM);
const land = makeWorld(SEED);
const REGIONS = regions();

// ---- building the world ----------------------------------------------------------------------------------------------

let built = 0;          // regions that stand (world property sky:built)
let building = false;

const unknown = [];     // blocks this server does not know (older Bedrock) - a similar one stands in

function permutations() {
  const resolve = (id) => {
    if (id.endsWith("_leaves")) { try { return BlockPermutation.resolve(id, { persistent_bit: true }); } catch { /* without the state */ } }
    return BlockPermutation.resolve(id);
  };
  return BLOCKS.map((id, i) => {
    try { return resolve(id); } catch {
      unknown.push(id);
      return resolve(BLOCKS[FALLBACK[i]]);
    }
  });
}

/** Empties a region before it is built again, so nothing of an older generator version is left over. */
async function wipe(dim, rx, rz) {
  for (let y = CLOUD_Y - 24; y < 232; y += 8) {
    try {
      dim.fillBlocks(new BlockVolume({ x: rx * REGION, y, z: rz * REGION }, { x: rx * REGION + REGION - 1, y: y + 7, z: rz * REGION + REGION - 1 }), "minecraft:air");
    } catch { /* chunk not there: the placing after it notices and repeats the region */ }
    if (y % 32 === 0) await system.waitTicks(1);
  }
}

const BATCH = 1500;                // boxes per tick; a tick stays well under 50 ms with this on the family laptop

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

async function build() {
  if (building) return;
  building = true;
  try {
    const state = JSON.parse(world.getDynamicProperty("sky:built") ?? "null");
    built = state?.v === GEN_VERSION ? state.done : 0;
    // An older generator version built this world: empty every region first. This also removes what players
    // built there - so GEN_VERSION only changes while the pack is in development.
    const clean = !!state && (state.v !== GEN_VERSION || state.clean === true);
    if (built >= REGIONS.length) return;
    const dim = sky(), perms = permutations(), areas = world.tickingAreaManager;
    const t0 = Date.now();
    let attempt = 0, slow = 0;
    log({ build: "start", from: built, of: REGIONS.length });
    while (built < REGIONS.length) {
      const [rx, rz] = REGIONS[built];
      const from = { x: rx * REGION, y: 0, z: rz * REGION }, to = { x: rx * REGION + REGION - 1, y: 0, z: rz * REGION + REGION - 1 };
      // The promise of createTickingArea sometimes never settles, although the chunks arrive - so ask the chunks.
      const id = `skybound_b${attempt++}`;
      areas.createTickingArea(id, { dimension: dim, from, to }).catch((e) => log({ build: "area", error: errText(e) }));
      let waited = 0;
      while (!regionLoaded(dim, rx, rz) && waited < 400) { await system.waitTicks(5); waited += 5; }
      if (waited >= 100) slow++;
      if (clean) await wipe(dim, rx, rz);
      let todo = genRegion(land, rx, rz);
      for (let round = 0; round < 5 && todo.length; round++) {
        if (round) await system.waitTicks(40);
        todo = await place(dim, todo, perms);
      }
      try { areas.removeTickingArea(id); } catch { /* was never created */ }
      if (todo.length) { log({ build: "retry", region: built, left: todo.length }); await system.waitTicks(100); continue; }
      built++;
      world.setDynamicProperty("sky:built", JSON.stringify({ v: GEN_VERSION, done: built, clean: clean && built < REGIONS.length }));
      if (built === READY_AFTER || built % 15 === 0) log({ build: "progress", done: built, of: REGIONS.length, s: Math.round((Date.now() - t0) / 1000), slow });
    }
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
  try {
    await world.tickingAreaManager.createTickingArea("skybound_start", { dimension: sky(), from: { x: -16, y: 0, z: -16 }, to: { x: 15, y: 0, z: 15 } });
  } catch { /* stands since the first journey */ }
  player.teleport(spawnPoint(land), { dimension: sky() });
  player.sendMessage("§bWillkommen in der Himmelswelt. §7Zurück: §f/skybound heim");
  if (built < REGIONS.length) player.sendMessage(`§7Am Rand wird noch gebaut (${Math.floor(built * 100 / REGIONS.length)} %).`);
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

async function handle(player, what) {
  if (what === "" || what === "hin") return travelIn(player);
  if (what === "heim" || what === "home") return travelHome(player);
  if (what === "info") {
    const l = player.location;
    return player.sendMessage(`§7Dimension §f${player.dimension.id}§7, X §f${Math.floor(l.x)}§7 Y §f${Math.floor(l.y)}§7 Z §f${Math.floor(l.z)}§7, Tageszeit §f${world.getTimeOfDay()}§7, gebaut §f${built}/${REGIONS.length}`);
  }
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

// ---- haze ------------------------------------------------------------------------------------------------------------
// The fog of the graphics pack (fogs/mcfs_skybound_fog_setting.json) lies on the player's fog stack while they are
// in the dimension. The client biome asks for the same fog, but that did not arrive on the clients (1.26.66).

const FOG = "mcfs:skybound", FOG_ID = "mcfs_skybound";
const hazy = new Set(); // player ids that carry the fog

system.runInterval(() => {
  const here = new Set();
  for (const p of world.getPlayers()) {
    here.add(p.id);
    const inSky = p.dimension.id === DIM;
    if (inSky === hazy.has(p.id)) continue;
    try {
      p.runCommand(`fog @s remove ${FOG_ID}`);
      if (inSky) { p.runCommand(`fog @s push ${FOG} ${FOG_ID}`); hazy.add(p.id); } else hazy.delete(p.id);
    } catch (e) { log({ error: errText(e), where: "fog" }); }
  }
  for (const id of hazy) if (!here.has(id)) hazy.delete(id); // left the server: the fog goes on again when they return
}, 20);

// ---- never lose a player to the void ---------------------------------------------------------------------------------

system.runInterval(() => {
  for (const p of world.getPlayers()) {
    if (p.dimension.id !== DIM || p.location.y >= FALL_Y) continue;
    try {
      p.teleport(spawnPoint(land), { dimension: sky() });
      p.addEffect("slow_falling", 60, { showParticles: false });
      p.sendMessage("§7Die Wolken haben dich verschluckt und auf der Startinsel wieder ausgespuckt.");
      log({ caught: p.name });
    } catch (e) { log({ error: errText(e), where: "fall" }); }
  }
}, 10);

// ---- self test without players: scriptevent mcfs:skybound selftest ----------------------------------------------------

system.afterEvents.scriptEventReceive.subscribe(async (ev) => {
  if (ev.id !== "mcfs:skybound" || ev.message !== "selftest") return;
  const r = { selftest: true, built, of: REGIONS.length, building };
  try {
    const dim = sky(), s = spawnPoint(land);
    await world.tickingAreaManager.createTickingArea("skybound_test", { dimension: dim, from: { x: -16, y: 0, z: -16 }, to: { x: 15, y: 0, z: 15 } });
    try { r.biome = dim.getBiome({ x: 0, y: s.y, z: 0 })?.id; } catch (e) { r.biome = "?" + errText(e); }
    r.ground = dim.getBlock({ x: 0, y: s.y - 1, z: 0 })?.typeId;
    r.above = dim.getBlock({ x: 0, y: s.y, z: 0 })?.typeId;
    r.cloud = [CLOUD_Y + 8, CLOUD_Y, CLOUD_Y - 8].map((y) => dim.getBlock({ x: 0, y, z: 0 })?.typeId);
    world.tickingAreaManager.removeTickingArea("skybound_test");
  } catch (e) { r.error = errText(e); }
  log(r);
});

// ---- for the admin at the console ------------------------------------------------------------------------------------
//   scriptevent mcfs:skybound rebuild                     place all regions again (after a change of gen.js)
//   scriptevent mcfs:skybound clear x0 y0 z0 x1 y1 z1     fill a box with air (one region at most)
system.afterEvents.scriptEventReceive.subscribe(async (ev) => {
  if (ev.id !== "mcfs:skybound") return;
  const [what, ...n] = ev.message.split(" ");
  try {
    if (what === "rebuild") {
      if (building) return log({ rebuild: "busy" });
      world.setDynamicProperty("sky:built", JSON.stringify({ v: GEN_VERSION, done: 0, clean: true }));
      return build();
    }
    if (what === "clear" && n.length === 6 && n.every((v) => Number.isInteger(Number(v)))) {
      const [x0, y0, z0, x1, y1, z1] = n.map(Number);
      const dim = sky(), areas = world.tickingAreaManager;
      areas.createTickingArea("skybound_clear", { dimension: dim, from: { x: x0, y: 0, z: z0 }, to: { x: x1, y: 0, z: z1 } }).catch(() => {});
      await system.waitTicks(100);
      dim.fillBlocks(new BlockVolume({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }), "minecraft:air");
      try { areas.removeTickingArea("skybound_clear"); } catch { /* fine */ }
      log({ cleared: n.map(Number) });
    }
  } catch (e) { log({ error: errText(e), where: what }); }
});

system.run(() => { console.warn(`${TAG} {"v":1,"started":true}`); build(); });
