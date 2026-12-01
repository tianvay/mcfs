// MCFS Skybound - Himmelsdimension (Stufe 0: Machbarkeitsprobe)
//
// Reports to the server log:
//   [mcportal-skybound] {"v":1,...}
// console.warn on purpose: the server runs with content-log-level=warning.
// Uses only the stable @minecraft/server API - no experiments in the world.
import {
  system, world, BlockVolume, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, Player,
} from "@minecraft/server";

const TAG = "[mcportal-skybound]";
const DIM = "mcfs:skybound";
const START = { x: 0, y: 100, z: 0 };        // top of the start platform
const FALL_Y = 20;                           // below this the player is put back
const PROBES = [48, 96, 160, 256];           // distances of the placeholder cubes (blocks east of the platform)

const log = (obj) => console.warn(`${TAG} ${JSON.stringify({ v: 1, ...obj })}`);
const errText = (e) => String(e?.message ?? e).slice(0, 200);

// ---- dimension ------------------------------------------------------------------------------------------------------

system.beforeEvents.startup.subscribe((ev) => {
  // The dimension itself comes from dimensions/skybound.json (works on 1.26.66 without experiments).

  ev.customCommandRegistry.registerCommand({
    name: "mcfs:skybound",
    description: "Himmelsdimension: /skybound | heim | probe | drache | info",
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

const sky = () => world.getDimension(DIM);

async function loadArea(id, from, to) {
  const dimension = sky();
  const mgr = world.tickingAreaManager;
  if (mgr?.createTickingArea) {
    try { await mgr.createTickingArea(id, { dimension, from, to }); return "api"; } catch (e) {
      if (/exist|already/i.test(errText(e))) return "api-exists";
      log({ tickingArea: errText(e), id });
    }
  }
  dimension.runCommand(`tickingarea add ${from.x} ${from.y} ${from.z} ${to.x} ${to.y} ${to.z} ${id} true`);
  await system.waitTicks(40);
  return "command";
}

async function ensureStart() {
  const how = await loadArea("skybound_start", { x: -32, y: 0, z: -32 }, { x: 32, y: 0, z: 32 });
  const dim = sky();
  if (dim.getBlock({ x: 0, y: START.y - 1, z: 0 })?.typeId !== "minecraft:glowstone") {
    dim.fillBlocks(new BlockVolume({ x: -4, y: START.y - 1, z: -4 }, { x: 4, y: START.y - 1, z: 4 }), "minecraft:stone_bricks");
    dim.fillBlocks(new BlockVolume({ x: 0, y: START.y - 1, z: 0 }, { x: 0, y: START.y - 1, z: 0 }), "minecraft:glowstone");
  }
  return how;
}

// ---- travel ---------------------------------------------------------------------------------------------------------

async function travelIn(player) {
  if (player.dimension.id !== DIM) {
    const l = player.location;
    player.setDynamicProperty("sky:return", JSON.stringify({ d: player.dimension.id, x: l.x, y: l.y, z: l.z }));
  }
  await ensureStart();
  player.teleport({ x: START.x + 0.5, y: START.y, z: START.z + 0.5 }, { dimension: sky() });
  player.sendMessage("§bWillkommen in der Himmelsdimension. §7Zurück: §f/skybound heim");
  log({ travel: "in", player: player.name });
}

function travelHome(player) {
  let back = null;
  try { back = JSON.parse(player.getDynamicProperty("sky:return") ?? "null"); } catch { /* use spawn */ }
  if (back) {
    player.teleport({ x: back.x, y: back.y, z: back.z }, { dimension: world.getDimension(back.d) });
  } else {
    const s = world.getDefaultSpawnLocation();
    const over = world.getDimension("overworld");
    player.teleport({ x: s.x + 0.5, y: s.y > 300 ? 100 : s.y, z: s.z + 0.5 }, { dimension: over });
  }
  player.sendMessage("§aZurück in der Oberwelt.");
  log({ travel: "home", player: player.name, saved: !!back });
}

// ---- placeholder cubes for the whale's viewing distance --------------------------------------------------------------

async function spawnProbes(type) {
  await ensureStart();
  await loadArea("skybound_probe", { x: 33, y: 0, z: -16 }, { x: 288, y: 0, z: 56 });
  const dim = sky();
  for (const e of dim.getEntities({ type })) e.remove();
  let n = 0;
  PROBES.forEach((dist, i) => {
    // the dragon row stands 40 blocks further south, so both rows can be told apart
    const e = dim.spawnEntity(type, { x: dist + 0.5, y: START.y + 10 + i * 12, z: type.endsWith("dragon") ? 40.5 : 0.5 });
    e.setProperty("mcfs:idx", i);
    n++;
  });
  return n;
}

async function handle(player, what) {
  if (what === "" || what === "hin") return travelIn(player);
  if (what === "heim" || what === "home") return travelHome(player);
  if (what === "probe" || what === "drache") {
    const n = await spawnProbes(what === "drache" ? "mcfs:sky_probe_dragon" : "mcfs:sky_probe");
    player.sendMessage(`§b${n} Würfel gesetzt, Richtung Osten (+X): §crot 48§7, §egelb 96§7, §agrün 160§7, §9blau 256§7 Blöcke.`);
    return log({ probes: n, kind: what, player: player.name });
  }
  if (what === "info") {
    const l = player.location;
    return player.sendMessage(`§7Dimension §f${player.dimension.id}§7, Y §f${Math.floor(l.y)}§7, Tageszeit §f${world.getTimeOfDay()}`);
  }
  player.sendMessage("§7/skybound §f(hin) §7| §fheim §7| §fprobe §7| §fdrache §7| §finfo");
}

// ---- never lose a player to the void ---------------------------------------------------------------------------------

system.runInterval(() => {
  for (const p of world.getPlayers()) {
    if (p.dimension.id !== DIM || p.location.y >= FALL_Y) continue;
    try {
      p.teleport({ x: START.x + 0.5, y: START.y, z: START.z + 0.5 }, { dimension: sky() });
      p.addEffect("slow_falling", 60, { showParticles: false });
      p.sendMessage("§7Die Wolken haben dich aufgefangen.");
      log({ caught: p.name });
    } catch (e) { log({ error: errText(e), where: "fall" }); }
  }
}, 10);

// ---- what the engine does on its own (logged for the probe) ----------------------------------------------------------

world.afterEvents.playerSpawn?.subscribe((ev) => {
  if (!ev.initialSpawn) log({ respawn: ev.player.name, dim: ev.player.dimension.id, y: Math.floor(ev.player.location.y) });
});
world.afterEvents.entityDie?.subscribe((ev) => {
  if (ev.deadEntity instanceof Player) log({ died: ev.deadEntity.name, dim: ev.deadEntity.dimension.id, cause: ev.damageSource?.cause });
});
world.afterEvents.playerDimensionChange?.subscribe((ev) => {
  log({ change: ev.player.name, from: ev.fromDimension.id, to: ev.toDimension.id });
});

// ---- self test without players: scriptevent mcfs:skybound selftest ----------------------------------------------------

system.afterEvents.scriptEventReceive.subscribe(async (ev) => {
  if (ev.id !== "mcfs:skybound" || ev.message !== "selftest") return;
  const r = { selftest: true };
  try {
    const dim = sky();
    r.dim = dim.id;
    r.height = dim.heightRange;
    r.area = await ensureStart();
    r.block = dim.getBlock({ x: 0, y: START.y - 1, z: 0 })?.typeId;
    r.edge = dim.getBlock({ x: 4, y: START.y - 1, z: 4 })?.typeId;
    r.below = dim.getBlock({ x: 0, y: 0, z: 0 })?.typeId;
    r.probes = await spawnProbes("mcfs:sky_probe");
    r.dragons = await spawnProbes("mcfs:sky_probe_dragon");
    r.entities = dim.getEntities({ families: ["mcfs_sky"] }).length;
    r.far = dim.getEntities({ type: "mcfs:sky_probe" }).map((e) => Math.round(e.location.x));
    r.dragonsAt = dim.getEntities({ type: "mcfs:sky_probe_dragon" }).map((e) => [Math.round(e.location.x), Math.round(e.location.y), Math.round(e.location.z)]);
    r.time = world.getTimeOfDay();
    r.areas = world.tickingAreaManager ? "manager" : "none";
  } catch (e) { r.error = errText(e); }
  log(r);
});

system.run(() => log({ started: true }));
