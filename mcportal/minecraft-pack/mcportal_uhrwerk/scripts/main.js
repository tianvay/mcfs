// MCFS Uhrwerkstadt (M29) - a second own dimension: a city like a clock face above a sea of steam.
//
// Reports to the server log:
//   [mcportal-uhrwerk] {"v":1,...}
// console.warn on purpose: the server runs with content-log-level=warning.
// Uses only the stable API (@minecraft/server) - no experiments in the world.
//
// The dimension mcfs:uhrwerk comes from dimensions/uhrwerk.json and is empty ("void"). gen.js plans the city (plates,
// streets, railway, houses), this script places it once, region by region, in the background.
// The six quarters sleep (dark and cold) until their clock part is carried into the tower and set into its
// socket; then the quarter wakes: light, fire, water, leaves, airships, and small things in the air.
// A gate everybody can build leads into the city (a frame of mcfs:gate_frame, opened with a wind-up key).
// Foes roam a sleeping quarter; once it is awake only peaceful creatures live there (fauna.js, fauna_game.js).
// Achievements of its own (ach.js, ach_game.js) are handed to the achievements pack, if that one runs.
// Once all six quarters are awake, the gear work in the clock room gives the spring-work boots (boots.js, boots_game.js).
// Pneumatic post and trains come later.
import {
  system, world, BlockPermutation, BlockVolume, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, ItemStack, Player,
} from "@minecraft/server";
import { along, findGate, frameBlocks, opening } from "./gateplan.js";
import { isMidnight } from "./ach.js";
import { startAch } from "./ach_game.js";
import { FRIEND, KINDS, areaAt } from "./fauna.js";
import { startFauna } from "./fauna_game.js";
import { WORK, isWork } from "./boots.js";
import { startBoots } from "./boots_game.js";
import { TOWER_STAGE } from "./landmarks.js";
import { HAZE_TAG, hazeAt } from "./haze.js";
import { BLOCKS, L0, QUARTERS, REGION, SEA_Y, SLEEP_R, SQUARE_R, diffJob, planCity, regionJob, regions, touched } from "./gen.js";

const TAG = "[mcportal-uhrwerk]";
const DIM = "mcfs:uhrwerk";
const SEED = 1;                    // the city was looked at with this seed (tools/uhrwerk_preview.mjs)
const GEN_VERSION = 9;             // raise when gen.js changes what an existing world would get
const FALL_Y = SEA_Y - 6;          // below the steam the player is put back
const READY_AFTER = 9;             // regions around the tower that must stand before anyone may travel
const BATCH = 1500;                // boxes per tick
const SLICE_MS = 12;               // how long planning and painting may take per tick
const FALLBACK = "minecraft:stone_bricks";

const log = (obj) => console.warn(`${TAG} ${JSON.stringify({ v: 1, ...obj })}`);
const errText = (e) => String(e?.message ?? e).slice(0, 200);
const town = () => world.getDimension(DIM);

/** Runs a generator a few milliseconds per tick, so the game does not stutter. */
async function inSlices(job) {
  for (;;) {
    const t = Date.now();
    let step;
    do { step = job.next(); } while (!step.done && Date.now() - t < SLICE_MS);
    if (step.done) return step.value;
    await system.waitTicks(1);
  }
}

// The plan of the city is computed once after the start: about half a second of work, spread over many ticks.
let city = null, REGIONS = [], planning = null;
function getCity() {
  planning ??= (async () => {
    const t0 = Date.now();
    const c = await inSlices(planCity(SEED));
    REGIONS = regions(c);
    city = c;
    log({ city: "planned", ms: Date.now() - t0, houses: c.meta.houses, streets: c.meta.streets, regions: REGIONS.length });
    return c;
  })();
  return planning;
}

// ---- which quarters are awake ------------------------------------------------------------------------------------------
// World property uw:parts: bit i is set when the clock part of quarter i sits in the tower.
let awake = null, fauna = null; // fauna: set at the end of this file
function state() {
  if (!awake) { const bits = Number(world.getDynamicProperty("uw:parts") ?? 0); awake = QUARTERS.map((_, i) => !!(bits & (1 << i))); }
  return awake;
}
function saveState(next) {
  awake = next;
  world.setDynamicProperty("uw:parts", next.reduce((sum, on, i) => sum | (on ? 1 << i : 0), 0));
  system.run(() => fauna?.changed());
}

function loadArea(id, area) {
  try { world.tickingAreaManager.createTickingArea(id, area).catch(() => {}); } catch { /* exists already */ }
}

// ---- building the city -----------------------------------------------------------------------------------------------

let built = 0;          // regions that stand (world property uw:built)
let building = false;
const unknown = [];     // blocks this server does not know (older Bedrock) - stone bricks stand in

function permutations() {
  return BLOCKS.map((entry) => {
    const [id, states] = entry.split("|");
    try { return states ? BlockPermutation.resolve(id, JSON.parse(states)) : BlockPermutation.resolve(id); } catch {
      unknown.push(entry);
      return BlockPermutation.resolve(FALLBACK);
    }
  });
}

/** Empties a region before it is built again, so nothing of an older generator version is left over. */
async function wipe(dim, rx, rz) {
  for (let y = 32; y < 256; y += 8) {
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

function regionLoaded(dim, rx, rz) {
  for (let cx = 0; cx < REGION; cx += 16) for (let cz = 0; cz < REGION; cz += 16) {
    try { if (!dim.getBlock({ x: rx * REGION + cx + 8, y: L0, z: rz * REGION + cz + 8 })) return false; } catch { return false; }
  }
  return true;
}

async function build() {
  if (building) return;
  building = true;
  try {
    const c = await getCity();
    const saved = JSON.parse(world.getDynamicProperty("uw:built") ?? "null");
    built = saved?.v === GEN_VERSION ? saved.done : 0;
    if (built >= REGIONS.length) return;
    // An older generator version built this world: empty every region first. This also removes what players
    // built there - so GEN_VERSION only changes while the pack is in development.
    const clean = !!saved && (saved.v !== GEN_VERSION || saved.clean === true);
    const dim = town(), perms = permutations(), areas = world.tickingAreaManager;
    const t0 = Date.now();
    let attempt = 0, slow = 0, boxes = 0;
    const held = [];
    log({ build: "start", from: built, of: REGIONS.length, clean });
    while (built < REGIONS.length) {
      const [rx, rz] = REGIONS[built];
      const from = { x: rx * REGION, y: 0, z: rz * REGION }, to = { x: rx * REGION + REGION - 1, y: 0, z: rz * REGION + REGION - 1 };
      // Ask the chunks instead of the promise of createTickingArea; finished areas stay loaded for a few more
      // regions (learned with the sky world: unloading at once takes chunks of the neighbour along).
      const id = `uhrwerk_b${attempt++}`;
      loadArea(id, { dimension: dim, from, to });
      let waited = 0;
      for (; waited < 300 && !regionLoaded(dim, rx, rz); waited += 4) await system.waitTicks(4);
      if (waited >= 100) slow++;
      held.push(id);
      while (held.length > 4) { try { areas.removeTickingArea(held.shift()); } catch { /* fine */ } }
      if (clean) await wipe(dim, rx, rz);
      let todo = await inSlices(regionJob(c, rx, rz, state()));
      boxes += todo.length;
      for (let round = 0; round < 5 && todo.length; round++) {
        if (round) await system.waitTicks(40);
        todo = await place(dim, todo, perms);
      }
      if (todo.length) { log({ build: "retry", region: built, left: todo.length }); boxes -= todo.length; await system.waitTicks(100); continue; }
      built++;
      world.setDynamicProperty("uw:built", JSON.stringify({ v: GEN_VERSION, done: built, clean: clean && built < REGIONS.length }));
      if (built === READY_AFTER || built % 25 === 0) log({ build: "progress", done: built, of: REGIONS.length, s: Math.round((Date.now() - t0) / 1000), slow, boxes });
    }
    for (const id of held) { try { areas.removeTickingArea(id); } catch { /* fine */ } }
    log({ build: "done", regions: built, s: Math.round((Date.now() - t0) / 1000), slow, boxes, clean, unknown: [...new Set(unknown)] });
  } catch (e) {
    log({ build: "error", error: errText(e), done: built });
  } finally {
    building = false;
  }
}

// ---- a quarter wakes or falls asleep: place only what differs ----------------------------------------------------------

let PERMS = null, relighting = Promise.resolve();
/** Brings the built city from one state to another, the regions nearest to (cx, cz) first - so light spreads from there. */
function relight(before, after, cx, cz, again = false) {
  // What is under way is written down (uw:relight), so a restart in the middle does not leave a quarter half lit.
  const bits = (list) => list.reduce((sum, on, i) => sum | (on ? 1 << i : 0), 0), job = [bits(before), bits(after), cx, cz];
  if (!again) world.setDynamicProperty("uw:relight", JSON.stringify([...pending(), job]));
  relighting = relighting.then(() => doRelight(before, after, cx, cz)).catch((e) => log({ relight: "error", error: errText(e) }))
    .then(() => world.setDynamicProperty("uw:relight", JSON.stringify(pending().filter((j) => j.join() !== job.join()))));
  return relighting;
}
function pending() {
  try { return JSON.parse(world.getDynamicProperty("uw:relight") ?? "[]"); } catch { return []; }
}
/** After a start: finish what a restart interrupted. */
function resume() {
  const from = (bits) => QUARTERS.map((_, i) => !!(bits & (1 << i)));
  for (const [b, a, cx, cz] of pending()) { log({ relight: "resume", from: b, to: a }); relight(from(b), from(a), cx, cz, true); }
}
async function doRelight(before, after, cx, cz) {
  const c = await getCity(), dim = town(), areas = world.tickingAreaManager, t0 = Date.now(), held = [];
  PERMS ??= permutations();
  const far = ([rx, rz]) => Math.hypot(rx * REGION + REGION / 2 - cx, rz * REGION + REGION / 2 - cz);
  const list = REGIONS.filter(([rx, rz]) => touched(c, rx, rz, before, after)).sort((a, b) => far(a) - far(b));
  let n = 0, boxes = 0, missed = 0;
  for (const [rx, rz] of list) {
    let todo = await inSlices(diffJob(c, rx, rz, before, after));
    if (!todo.length) continue;
    const id = `uhrwerk_w${n++}`;
    loadArea(id, { dimension: dim, from: { x: rx * REGION, y: 0, z: rz * REGION }, to: { x: rx * REGION + REGION - 1, y: 0, z: rz * REGION + REGION - 1 } });
    for (let waited = 0; waited < 300 && !regionLoaded(dim, rx, rz); waited += 4) await system.waitTicks(4);
    held.push(id);
    while (held.length > 4) { try { areas.removeTickingArea(held.shift()); } catch { /* fine */ } }
    boxes += todo.length;
    for (let round = 0; round < 4 && todo.length; round++) {
      if (round) await system.waitTicks(40);
      todo = await place(dim, todo, PERMS);
    }
    missed += todo.length;
    await system.waitTicks(2);
  }
  for (const id of held) { try { areas.removeTickingArea(id); } catch { /* fine */ } }
  log({ relight: "done", regions: n, boxes, missed, s: Math.round((Date.now() - t0) / 1000) });
}

// ---- clock parts and sockets -------------------------------------------------------------------------------------------
// The part lies in its quarter as a glowing block. Using it gives the player the part as an item (again and again, as
// long as the quarter sleeps - so a lost part is no dead end). Used on a socket in the tower it is set in.

const PART = "mcfs:clock_part", SOCKET = "mcfs:clock_socket";
// what an awake quarter shows (p: particle at its places, n: how many, r: how far apart) and lets hear (s, now and then)
const FX = [
  { p: "minecraft:electric_spark_particle", n: 12, r: 2.4, s: "ambient.weather.thunder", vol: 0.25, often: 0.02, wake: "ambient.weather.thunder" },
  { p: "minecraft:lava_particle", n: 4, r: 1.2, s: "fire.fire", vol: 0.9, often: 0.15, wake: "random.anvil_use" },
  { p: "minecraft:water_splash_particle", n: 8, r: 1.4, s: "random.splash", vol: 0.25, often: 0.08, wake: "block.bell.hit" },
  { p: "minecraft:villager_happy", n: 4, r: 2.6, s: "block.azalea_leaves.break", vol: 0.5, often: 0.05, wake: "dig.grass" },
  { p: "minecraft:endrod", n: 3, r: 1.5, s: "elytra.loop", vol: 0.15, often: 0.03, wake: "horn.call.0" },
  { p: "minecraft:electric_spark_particle", n: 12, r: 1.8, s: "block.copper_bulb.turn_on", vol: 0.8, often: 0.12, wake: "beacon.power" },
];
const inTown = () => world.getPlayers().filter((p) => p.dimension.id === DIM);
function puff(dim, id, x, y, z, n, r) {
  for (let k = 0; k < n; k++) {
    try { dim.spawnParticle(id, { x: x + (Math.random() - 0.5) * 2 * r, y: y + (Math.random() - 0.5) * r, z: z + (Math.random() - 0.5) * 2 * r }); } catch { return; /* not loaded, or the game does not know it */ }
  }
}
const partOf = (item) => (item?.typeId === PART ? QUARTERS.findIndex((q) => (item.nameTag ?? "").includes(q.part)) : -1);
const missing = () => QUARTERS.filter((q, i) => !state()[i]).map((q) => `§f${q.part} §7(${q.name})`).join("§7, ");

function givePart(player, i) {
  const q = QUARTERS[i], inv = player.getComponent("inventory").container;
  if (state()[i]) return player.sendMessage(`§7Hier lag §f${q.part}§7. Das Teil sitzt wieder in der Großen Uhr.`);
  for (let s = 0; s < inv.size; s++) {
    if (partOf(inv.getItem(s)) === i) return player.sendMessage(`§7Du trägst §f${q.part}§7 schon bei dir. Bring das Teil in den Großen Uhrturm, hinauf in die Uhrstube.`);
  }
  const item = new ItemStack(PART, 1);
  item.nameTag = `§6${q.part}`;
  item.setLore([`§r§7Uhrteil aus: ${q.name}`, "§r§7Gehört in einen Sockel im Großen Uhrturm"]);
  item.keepOnDeath = true;
  const left = inv.addItem(item);
  if (left) player.dimension.spawnItem(left, player.location);
  player.playSound("random.orb", { volume: 0.8, pitch: 0.7 });
  puff(player.dimension, "minecraft:totem_particle", player.location.x, player.location.y + 1.2, player.location.z, 3, 0.4);
  player.sendMessage(`§6${q.part} §7– du hast das Uhrteil des Viertels §f${q.name}§7. Bring es in den Großen Uhrturm, hinauf in die Uhrstube, und setz es in einen Sockel.`);
  log({ part: "taken", quarter: q.id, player: player.name });
}

function insertPart(player) {
  const inv = player.getComponent("inventory").container;
  let slot = player.selectedSlotIndex, i = partOf(inv.getItem(slot));
  for (let s = 0; i < 0 && s < inv.size; s++) { i = partOf(inv.getItem(s)); if (i >= 0) slot = s; }
  if (i < 0) {
    const m = missing();
    return player.sendMessage(m ? `§7Ein leerer Sockel. Es fehlen noch: ${m}§7.` : "§7Alle sechs Teile sitzen. Die Große Uhr geht.");
  }
  inv.setItem(slot, undefined);
  if (wake(i, player.name)) ach.add(player, "parts");
  else player.sendMessage(`§f${QUARTERS[i].part} §7sitzt schon in der Uhr.`);
}

function setSocket(i, on) {
  const s = city.meta.sockets[i];
  try { town().setBlockPermutation({ x: s.x, y: s.y, z: s.z }, BlockPermutation.resolve(on ? PART : SOCKET)); } catch { /* not loaded: relight sets it */ }
}

/** The part of quarter i is in the tower. Returns false when it was there already. */
function wake(i, by) {
  const before = state();
  if (!city || before[i]) return false;
  const after = before.slice(); after[i] = true;
  saveState(after);
  const q = QUARTERS[i], n = after.filter(Boolean).length, s = city.meta.sockets[i];
  setSocket(i, true);
  puff(town(), "minecraft:totem_particle", s.x + 0.5, s.y + 1.5, s.z + 0.5, 6, 0.8);
  for (const p of inTown()) {
    p.onScreenDisplay.setTitle(`§6${q.name} erwacht`, { subtitle: `§f${q.part} §7sitzt wieder in der Großen Uhr · §f${n} §7von 6`, fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 30 });
    ach.flag(p, "wake");
    p.playSound("beacon.activate", { volume: 1 });
    try { p.playSound(FX[i].wake, { volume: 0.8 }); } catch { /* sound not known */ }
  }
  if (n === 6) finale();
  relight(before, after, q.x, q.z);
  log({ part: "set", quarter: q.id, by, parts: n });
  return true;
}

function finale() {
  for (let k = 0; k < 6; k++) system.runTimeout(() => {
    for (const p of inTown()) { try { p.playSound("block.bell.hit", { volume: 1, pitch: 0.6 }); } catch { /* fine */ } }
    puff(town(), "minecraft:totem_particle", 0.5, city.meta.sockets[0].y + 3, 0.5, 8, 4);
  }, 120 + k * 30);
  system.runTimeout(() => {
    for (const p of inTown()) p.onScreenDisplay.setTitle("§6Die Große Uhr geht wieder", { subtitle: "§7Alle sechs Viertel sind erwacht", fadeInDuration: 20, stayDuration: 120, fadeOutDuration: 40 });
  }, 120);
}

/** For trying it out: a quarter falls asleep again (i < 0: all of them). */
function sleep(i) {
  const before = state(), after = before.map((on, k) => on && i >= 0 && k !== i);
  saveState(after);
  for (let k = 0; k < 6; k++) if (before[k] !== after[k]) setSocket(k, false);
  const q = QUARTERS[i] ?? { x: 0, z: 0 };
  return relight(before, after, q.x, q.z);
}

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const { block, player, itemStack } = ev;
  if (block.typeId === FRAME && itemStack?.typeId === KEY) { // the wind-up key in a gate stone
    ev.cancel = true;
    if (ev.isFirstEvent) system.run(() => { try { turnKey(player, block); } catch (e) { log({ error: errText(e), where: "key" }); } });
    return;
  }
  const holds = itemStack?.typeId === PART;
  if (holds) ev.cancel = true; // a clock part is never placed as a block
  if (block.dimension.id !== DIM || !city) return;
  const at = block.location;
  if (block.typeId === PART) {
    const src = city.meta.sources.find((s) => s.x === at.x && s.y === at.y && s.z === at.z);
    ev.cancel = true;
    if (!ev.isFirstEvent) return;
    system.run(() => { try { src ? givePart(player, src.quarter) : player.sendMessage("§7Das Teil sitzt fest in seinem Sockel."); } catch (e) { log({ error: errText(e), where: "take" }); } });
  } else if (block.typeId === SOCKET) {
    ev.cancel = true;
    if (!ev.isFirstEvent) return;
    system.run(() => { try { insertPart(player); } catch (e) { log({ error: errText(e), where: "insert" }); } });
  } else if (block.typeId === WORK && isWork(at.x, at.y, at.z, TOWER_STAGE)) { // the gear work in the clock room gives the boots
    ev.cancel = true;
    if (!ev.isFirstEvent) return;
    system.run(() => { try { boots.fetch(player, state().filter(Boolean).length); } catch (e) { log({ error: errText(e), where: "boots" }); } });
  } else if (holds && ev.isFirstEvent) {
    system.run(() => player.sendMessage("§7Das Uhrteil gehört in einen Sockel im Großen Uhrturm."));
  }
});

// What lives in an awake quarter: a few particles at its places near every player, now and then a sound. A sleeping
// quarter only shows a glint where its part lies. Once a second; particles cost the server next to nothing.
system.runInterval(() => {
  if (!city) return;
  const aw = state();
  for (const p of inTown()) {
    try {
      const l = p.location, dim = p.dimension;
      for (let i = 0; i < 6; i++) {
        const q = QUARTERS[i];
        if (Math.hypot(l.x - q.x, l.z - q.z) > SLEEP_R + 48) continue;
        const near = (s, r) => Math.abs(s[0] - l.x) < r && Math.abs(s[2] - l.z) < r;
        const src = city.meta.sources[i];
        if (!aw[i]) { if (near([src.x, 0, src.z], 56)) puff(dim, "minecraft:endrod", src.x + 0.5, src.y + 1.3, src.z + 0.5, 3, 0.7); continue; }
        const spots = city.meta.fx[i].filter((s) => near(s, 48)), fx = FX[i];
        for (let k = 0; k < 6 && spots.length; k++) {
          const s = spots.splice((Math.random() * spots.length) | 0, 1)[0];
          puff(dim, fx.p, s[0] + 0.5, s[1], s[2] + 0.5, fx.n, fx.r);
          if (k === 0 && Math.random() < fx.often) { try { p.playSound(fx.s, { location: { x: s[0], y: s[1], z: s[2] }, volume: fx.vol, pitch: 0.8 + Math.random() * 0.4 }); } catch { /* sound not known */ } }
        }
      }
    } catch (e) { log({ error: errText(e), where: "ambience" }); }
  }
}, 20);

// ---- travel ---------------------------------------------------------------------------------------------------------

const percent = () => (REGIONS.length ? Math.floor(built * 100 / REGIONS.length) : 0);
const spawnPoint = () => ({ x: city.meta.spawn.x + 0.5, y: city.meta.spawn.y, z: city.meta.spawn.z + 0.5 });

async function travelIn(player) {
  if (!city || built < Math.min(READY_AFTER, REGIONS.length)) {
    build();
    return player.sendMessage(`§7Die Uhrwerkstadt entsteht gerade (${percent()} %). Versuch es gleich noch einmal.`);
  }
  if (player.dimension.id !== DIM) {
    const l = player.location;
    player.setDynamicProperty("uw:return", JSON.stringify({ d: player.dimension.id, x: l.x, y: l.y, z: l.z }));
  }
  const s = spawnPoint(), at = { x: Math.floor(s.x), y: s.y - 1, z: Math.floor(s.z) };
  loadArea("uhrwerk_start", { dimension: town(), from: { x: -16, y: 0, z: 16 }, to: { x: 15, y: 0, z: 47 } });
  for (let waited = 0; waited < 60 && !town().getBlock(at); waited += 4) await system.waitTicks(4);
  player.teleport(s, { dimension: town(), facingLocation: { x: 0.5, y: s.y + 20, z: 0.5 } });
  player.playSound("portal.travel", { volume: 0.4 });
  player.sendMessage("§6Willkommen in der Uhrwerkstadt. §7Vor dir steht der Große Uhrturm, sechs Alleen führen wie Zeiger in sechs Viertel. Die Viertel schlafen, bis ihr Uhrteil wieder im Turm sitzt. §7Hinter dir steht das §fTor nach Hause§7. §f/uhrwerk info §7zeigt, wo du bist.");
  if (built < REGIONS.length) player.sendMessage(`§7Weiter draußen wird noch gebaut (${percent()} %).`);
  log({ travel: "in", player: player.name });
}

function travelHome(player) {
  let back = null;
  try { back = JSON.parse(player.getDynamicProperty("uw:return") ?? "null"); } catch { /* use spawn */ }
  if (back) {
    player.teleport({ x: back.x, y: back.y, z: back.z }, { dimension: world.getDimension(back.d) });
  } else {
    const s = world.getDefaultSpawnLocation();
    player.teleport({ x: s.x + 0.5, y: s.y > 300 ? 100 : s.y, z: s.z + 0.5 }, { dimension: world.getDimension("overworld") });
  }
  player.playSound("portal.travel", { volume: 0.4 });
  player.sendMessage("§aZurück, wo du aufgebrochen bist.");
  log({ travel: "home", player: player.name, saved: !!back });
}

/** The quarter a place belongs to: the old town around the tower, or the nearest of the six. */
function quarterAt(x, z) {
  if (Math.hypot(x, z) <= 170) return { name: "Altstadt am Uhrturm", part: null };
  let best = QUARTERS[0], bd = Infinity;
  for (const q of QUARTERS) { const d = Math.hypot(x - q.x, z - q.z); if (d < bd) { bd = d; best = q; } }
  return best;
}

function info(player) {
  const l = player.location, here = player.dimension.id === DIM;
  const lines = [`§6Uhrwerkstadt §7– ${here ? `du bist in: §f${quarterAt(l.x, l.z).name}` : "du bist nicht dort"}`];
  QUARTERS.forEach((q, i) => lines.push(state()[i] ? `§7· §a${q.name} §7– erwacht, §f${q.part} §7sitzt in der Uhr` : `§7· §8${q.name} §7– schläft; dort liegt: §f${q.part} §8(X ${q.x}, Z ${q.z})`));
  lines.push(`§8X ${Math.floor(l.x)} Y ${Math.floor(l.y)} Z ${Math.floor(l.z)} · gebaut ${built}/${REGIONS.length}`);
  player.sendMessage(lines.join("\n"));
}

/** Operators may also travel with /uhrwerk; everybody else builds a gate. Where the game does not tell, everybody may. */
function isOperator(player) {
  try {
    const level = player.playerPermissionLevel;
    if (typeof level === "number") return level >= 2;
    if (typeof level === "string") return level !== "Visitor" && level !== "Member";
    if (typeof player.isOp === "function") return player.isOp();
  } catch { /* not in this API version */ }
  return true;
}

async function handle(player, what) {
  if (what === "" || what === "hin") {
    if (isOperator(player)) return travelIn(player);
    return player.sendMessage(HOWTO);
  }
  if (what === "tor") return player.sendMessage(HOWTO);
  if (what === "heim" || what === "home") return travelHome(player);
  if (what === "info") return info(player);
  player.sendMessage("§7/uhrwerk §ftor §7(so baust du ein Tor) | §fheim §7| §finfo");
}

system.beforeEvents.startup.subscribe((ev) => {
  ev.customCommandRegistry.registerCommand({
    name: "mcfs:uhrwerk",
    description: "Uhrwerkstadt: /uhrwerk tor | heim | info",
    permissionLevel: CommandPermissionLevel.Any,
    optionalParameters: [{ name: "befehl", type: CustomCommandParamType.String }],
  }, (origin, what) => {
    const player = origin.sourceEntity;
    if (!(player instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Nur für Spieler." };
    system.run(() => handle(player, String(what ?? "").toLowerCase()).catch((e) => {
      player.sendMessage(`§cUhrwerk: ${errText(e)}`);
      log({ error: errText(e), cmd: what ?? "" });
    }));
    return { status: CustomCommandStatus.Success };
  });
});

// ---- the gate ----------------------------------------------------------------------------------------------------------
// A frame of mcfs:gate_frame around an opening 2 wide and 3 high, anywhere, opened with a wind-up key. The opening is
// then filled with six mcfs:gate_sheet blocks that together show the city at dusk. Standing in it for two seconds
// travels: from anywhere into the city, from the city back to where the player set out.
// The gates of the world are remembered (world property uw:gates) so broken ones can go out. The gate home on the
// square of the city belongs to the city: it is always open, and its frame grows back.

const FRAME = "mcfs:gate_frame", SHEET = "mcfs:gate_sheet", KEY = "mcfs:aufziehschluessel";
const HOWTO = "§6So kommst du in die Uhrwerkstadt:\n"
  + "§71. §fUhrwerktor-Rahmen §7an der Werkbank: 8 Kupferbarren rundum, 1 Goldbarren in die Mitte (ergibt 4, du brauchst 10).\n"
  + "§72. Baue daraus einen Rahmen um eine freie Öffnung, §f2 breit und 3 hoch §7– wie ein Netherportal, die Ecken dürfen fehlen.\n"
  + "§73. §fAufziehschlüssel §7an der Werkbank: Kupferbarren, Goldbarren und eine Uhr.\n"
  + "§74. Mit dem Schlüssel in der Hand einen Rahmenstein benutzen – das Tor zieht sich auf. Stell dich hinein.";
const gates = () => { try { return JSON.parse(world.getDynamicProperty("uw:gates") ?? "[]"); } catch { return []; } };
const saveGates = (list) => world.setDynamicProperty("uw:gates", JSON.stringify(list.slice(-60)));
const homeGate = () => (city ? { d: DIM, ...city.meta.homeGate, home: true } : null);
const gateMid = (g) => ({ x: g.x + 0.5 + along(g.axis).x * 0.5, y: g.y + 1.5, z: g.z + 0.5 + along(g.axis).z * 0.5 });
const sound = (dim, id, at, opts) => { try { dim.playSound(id, at, opts); } catch { /* not known to this server */ } };
const frameWhole = (dim, g) => frameBlocks(g).every((f) => dim.getBlock(f)?.typeId === FRAME);
function sparks(dim, g, n, id = "minecraft:electric_spark_particle") {
  const d = along(g.axis);
  for (let i = 0; i < n; i++) { try { dim.spawnParticle(id, { x: g.x + (d.x ? Math.random() * 2 : 0.5), y: g.y + Math.random() * 3, z: g.z + (d.z ? Math.random() * 2 : 0.5) }); } catch { /* not known */ } }
}
function setSheets(dim, g) {
  for (const o of opening(g)) dim.setBlockPermutation(o, BlockPermutation.resolve(SHEET, { "mcfs:tile": o.tile, "mcfs:axis": g.axis }));
}
function remember(g) {
  const list = gates().filter((o) => !(o.d === g.d && o.x === g.x && o.y === g.y && o.z === g.z));
  list.push({ d: g.d, x: g.x, y: g.y, z: g.z, axis: g.axis });
  saveGates(list);
}

/** The key turns three times, each click a little higher; then the picture stands in the opening and a bell strikes. */
function openGate(dim, g, by) {
  const mid = gateMid(g);
  for (let k = 0; k < 3; k++) system.runTimeout(() => { sound(dim, "random.click", mid, { volume: 1, pitch: 0.8 + k * 0.25 }); sparks(dim, g, 4); }, k * 8);
  system.runTimeout(() => {
    try {
      if (!frameWhole(dim, g)) return;
      setSheets(dim, g);
      if (!g.home) remember(g);
      sound(dim, "beacon.activate", mid, { volume: 1 });
      sound(dim, "block.bell.hit", mid, { volume: 0.9, pitch: 0.7 });
      sparks(dim, g, 18); sparks(dim, g, 10, "minecraft:endrod");
      log({ gate: "open", player: by, dim: dim.id, at: [g.x, g.y, g.z] });
    } catch (e) { log({ error: errText(e), where: "open gate" }); }
  }, 26);
}

function takeKey(player) {
  const inv = player.getComponent("inventory")?.container;
  if (!inv) return false;
  for (const slot of [player.selectedSlotIndex, ...Array.from({ length: inv.size }, (_, i) => i)]) {
    const stack = inv.getItem(slot);
    if (stack?.typeId !== KEY) continue;
    if (stack.amount > 1) { stack.amount -= 1; inv.setItem(slot, stack); } else inv.setItem(slot, undefined);
    return true;
  }
  return false;
}

const winding = new Set(); // players whose key is turning right now (one use of the key sends several events)
function turnKey(player, block) {
  if (winding.has(player.id)) return;
  const dim = block.dimension, l = block.location;
  const isAir = (x, y, z) => dim.getBlock({ x, y, z })?.isAir === true, isFrame = (x, y, z) => dim.getBlock({ x, y, z })?.typeId === FRAME;
  let gate = null, open = false;
  for (const [dx, dy, dz] of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
    const at = { x: l.x + dx, y: l.y + dy, z: l.z + dz };
    if (dim.getBlock(at)?.typeId === SHEET) open = true;
    if (!isAir(at.x, at.y, at.z)) continue;
    gate = findGate(isAir, isFrame, at, "x") ?? findGate(isAir, isFrame, at, "z");
    if (gate) break;
  }
  if (!gate) return player.sendMessage(open ? "§7Dieses Tor ist schon aufgezogen. Stell dich hinein." : "§7Der Schlüssel dreht leer. Der Rahmen aus §fUhrwerktor-Rahmen§7 muss eine freie Öffnung umschließen, §f2 breit und 3 hoch§7 – wie ein Netherportal. Die Ecken dürfen fehlen.");
  if (!takeKey(player)) return;
  gate.d = dim.id;
  winding.add(player.id);
  system.runTimeout(() => winding.delete(player.id), 30);
  try { player.onScreenDisplay.setActionBar("§6Das Uhrwerk läuft an …"); } catch { /* fine */ }
  openGate(dim, gate, player.name);
  ach.flag(player, "gates");
  system.runTimeout(() => {
    try { player.sendMessage(dim.id === DIM ? "§6Das Uhrwerktor ist offen. §7Bleib einen Moment darin stehen: Es bringt dich dorthin zurück, wo du aufgebrochen bist." : "§6Das Uhrwerktor ist offen. §7Bleib einen Moment darin stehen: Es bringt dich in die Uhrwerkstadt."); } catch { /* left */ }
  }, 30);
}

// Every two seconds: an open gate ticks and throws a spark now and then; a gate whose frame was broken goes out.
let tock = false;
function tendGate(g) { // false: the gate is gone
  let dim;
  try { dim = world.getDimension(g.d); } catch { return true; } // a dimension of a pack that is switched off
  if (!dim.getBlock({ x: g.x, y: g.y, z: g.z })) return true;   // not loaded: nothing to say
  if (!frameWhole(dim, g)) {
    if (!g.home) {
      for (const o of opening(g)) if (dim.getBlock(o)?.typeId === SHEET) dim.setBlockType(o, "minecraft:air");
      sound(dim, "random.fizz", gateMid(g), { volume: 0.6 });
      log({ gate: "out", dim: g.d, at: [g.x, g.y, g.z] });
      return false;
    }
    for (const f of frameBlocks(g)) if (dim.getBlock(f)?.typeId !== FRAME) dim.setBlockType(f, FRAME);
  }
  if (g.home && opening(g).some((o) => dim.getBlock(o)?.typeId !== SHEET)) setSheets(dim, g);
  sound(dim, "random.click", gateMid(g), { volume: 0.25, pitch: tock ? 1.7 : 1.3 });
  if (Math.random() < 0.5) sparks(dim, g, 1);
  return true;
}
system.runInterval(() => {
  try {
    tock = !tock;
    const list = gates(), keep = list.filter(tendGate), home = homeGate();
    if (keep.length !== list.length) saveGates(keep);
    if (home && built >= Math.min(READY_AFTER, REGIONS.length)) tendGate(home);
  } catch (e) { log({ error: errText(e), where: "gates" }); }
}, 40);

// Standing in a gate: the works wind up for two seconds, then the journey. After arriving a gate rests until the
// player has left it.
const inGate = new Map(); // player id -> { ticks, rest }
system.runInterval(() => {
  for (const p of world.getPlayers()) {
    try {
      const l = p.location, at = { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) };
      const range = p.dimension.heightRange; // above or below the world there is no block to ask for
      if (at.y < range.min || at.y + 1 >= range.max) { inGate.delete(p.id); continue; }
      const inside = p.dimension.getBlock(at)?.typeId === SHEET || p.dimension.getBlock({ x: at.x, y: at.y + 1, z: at.z })?.typeId === SHEET;
      const st = inGate.get(p.id) ?? { ticks: 0, rest: false };
      inGate.set(p.id, st);
      if (!inside) { st.ticks = 0; st.rest = false; continue; }
      if (st.rest) continue;
      if (st.ticks === 0) p.playSound("portal.trigger", { volume: 0.4 });
      if (st.ticks % 10 === 0) p.playSound("random.click", { volume: 0.8, pitch: 0.9 + st.ticks / 40 });
      st.ticks += 5;
      if (st.ticks < 40) continue;
      st.ticks = 0; st.rest = true;
      if (p.dimension.id === DIM) travelHome(p);
      else travelIn(p).catch((e) => log({ error: errText(e), where: "gate" }));
    } catch (e) { log({ error: errText(e), where: "in gate" }); }
  }
}, 5);

// Everybody is told once how the way into the city works (player property uw:told).
world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn) return;
  const player = ev.player;
  system.runTimeout(() => {
    try {
      if (!player.isValid || player.getDynamicProperty("uw:told")) return;
      player.setDynamicProperty("uw:told", 1);
      player.sendMessage(`§6Neu: die Uhrwerkstadt. §7Eine Stadt wie ein Zifferblatt über einem Meer aus Dampf – und das Tor dorthin baust du selbst.\n${HOWTO}\n§8/uhrwerk tor zeigt das noch einmal.`);
    } catch (e) { log({ error: errText(e), where: "told" }); }
  }, 300);
});

// ---- quarters: their name on the screen, their haze; and where a player last stood safely -----------------------------
// A sleeping quarter lies under a dense haze of its own colour (haze.js; the files are in fogs/ of the graphics pack).
// It is one entry on the player's fog stack, set when it changes - the server does nothing in between.

const where = new Map(); // player id -> name of the quarter they stand in
const hazed = new Map(); // player id -> the haze that is set for them (null: the haze of the dimension)
const safe = new Map();  // player id -> last place on solid ground in the city

system.runInterval(() => {
  const here = new Set();
  for (const p of world.getPlayers()) {
    here.add(p.id);
    try {
      const inTownNow = p.dimension.id === DIM;
      const haze = inTownNow ? hazeAt(p.location.x, p.location.z, QUARTERS, state()) : null;
      if (!hazed.has(p.id) || hazed.get(p.id) !== haze) { // also once for everybody who comes in: nothing is left over
        hazed.set(p.id, haze);
        p.runCommand(`fog @s remove ${HAZE_TAG}`);
        if (haze) p.runCommand(`fog @s push ${haze} ${HAZE_TAG}`);
      }
      if (!inTownNow) { where.delete(p.id); continue; }
      const l = p.location, q = quarterAt(l.x, l.z), qi = QUARTERS.indexOf(q), on = qi >= 0 && state()[qi];
      if (p.isOnGround && l.y > SEA_Y + 4) safe.set(p.id, { x: l.x, y: l.y + 0.2, z: l.z });
      // achievements (ach.js); also for what happened before they existed
      ach.flag(p, "visit");
      ach.area(p, areaAt(l.x, l.z, QUARTERS));
      if (state().every(Boolean)) { ach.flag(p, "clock"); boots.hint(p); }
      if (Math.hypot(l.x, l.z) <= SQUARE_R && isMidnight(world.getTimeOfDay())) ach.flag(p, "midnight");
      if (!ach.metAll(p)) for (const e of p.dimension.getEntities({ location: l, maxDistance: 5, families: [FRIEND] })) ach.met(p, e.typeId.slice(PREFIX.length));
      if (where.get(p.id) !== q.name) {
        where.set(p.id, q.name);
        p.onScreenDisplay.setTitle(`§6${q.name}`, { subtitle: !q.part ? "" : on ? `§aerwacht §7· §f${q.part} §7sitzt in der Uhr` : `§8schläft §7· hier liegt: §f${q.part}`, fadeInDuration: 10, stayDuration: 50, fadeOutDuration: 20 });
      }
    } catch (e) { log({ error: errText(e), where: "quarter" }); }
  }
  for (const id of where.keys()) if (!here.has(id)) { where.delete(id); safe.delete(id); } // left the server
  for (const id of hazed.keys()) if (!here.has(id)) hazed.delete(id);
}, 20);

// ---- never lose a player to the steam ----------------------------------------------------------------------------------

system.runInterval(() => {
  for (const p of world.getPlayers()) {
    if (p.dimension.id !== DIM || p.location.y >= FALL_Y) continue;
    try {
      p.teleport(safe.get(p.id) ?? (city ? spawnPoint() : { x: 0.5, y: L0 + 1, z: 34.5 }), { dimension: town() });
      p.addEffect("slow_falling", 60, { showParticles: false });
      p.sendMessage("§7Der Dampf hat dich verschluckt und dort wieder ausgespuckt, wo du zuletzt festen Boden hattest.");
      ach.add(p, "falls");
      log({ caught: p.name });
    } catch (e) { log({ error: errText(e), where: "fall" }); }
  }
}, 10);

// ---- achievements that come from the creatures ---------------------------------------------------------------------------

const PREFIX = "mcfs:uw_"; // every creature of the city: mcfs:uw_<key of fauna.js KINDS>

// A foe of a sleeping quarter is beaten: it counts for the player who struck the last blow (or shot the arrow).
world.afterEvents.entityDie.subscribe((ev) => {
  try {
    const dead = ev.deadEntity, by = ev.damageSource?.damagingEntity;
    if (!(by instanceof Player) || !dead.typeId.startsWith(PREFIX)) return;
    const kind = dead.typeId.slice(PREFIX.length);
    if (KINDS[kind]?.foe) ach.beaten(by, kind);
  } catch (e) { log({ error: errText(e), where: "beaten" }); }
});

// A cat of the city is tamed. The event does not say by whom: the creature knows its owner a moment later;
// if not, it was the player next to it.
world.afterEvents.dataDrivenEntityTrigger.subscribe((ev) => {
  if (ev.eventId !== "minecraft:on_tame" || !ev.entity.typeId.startsWith(PREFIX)) return;
  const cat = ev.entity;
  system.runTimeout(() => {
    try {
      if (!cat.isValid) return;
      const owner = cat.getComponent("minecraft:tameable")?.tamedToPlayer ?? cat.dimension.getPlayers({ location: cat.location, maxDistance: 8, closest: 1 })[0];
      if (owner) ach.flag(owner, "tamed");
    } catch (e) { log({ error: errText(e), where: "tamed" }); }
  }, 2);
});

// ---- for the admin at the console ------------------------------------------------------------------------------------
//   scriptevent mcfs:uhrwerk selftest     the ground at the spawn, a few own blocks, the numbers of the plan
//   scriptevent mcfs:uhrwerk rebuild      empty and place all regions again (after a change of gen.js)
//   scriptevent mcfs:uhrwerk tp <player> <x> <y> <z>   put a player somewhere in the city (for looking at it)
//   scriptevent mcfs:uhrwerk give <player> <1-6>       hand out the clock part of a quarter
//   scriptevent mcfs:uhrwerk insert <1-6>              set the part of a quarter into the tower: the quarter wakes
//   scriptevent mcfs:uhrwerk sleep <1-6|all>           a quarter falls asleep again (for trying it out)
//   scriptevent mcfs:uhrwerk fx <player> <particle>    show a particle in front of a player
//   scriptevent mcfs:uhrwerk gate <player>             build a gate in front of a player and open it
//   scriptevent mcfs:uhrwerk fauna ...                 the creatures: see fauna_game.js
//   scriptevent mcfs:uhrwerk ach <player>              what is counted for a player's achievements
//   scriptevent mcfs:uhrwerk reset story|world|all     story: all quarters asleep, the parts lie in their quarters again;
//                                                      world: the city anew; all: both (the portal's tab "Welt")
system.afterEvents.scriptEventReceive.subscribe(async (ev) => {
  if (ev.id !== "mcfs:uhrwerk") return;
  const [what, ...n] = ev.message.split(" ");
  try {
    if (what === "selftest") {
      const c = await getCity(), dim = town(), s = c.meta.spawn;
      const r = { selftest: true, built, of: REGIONS.length, building, houses: c.meta.houses, blocks: BLOCKS.length };
      loadArea("uhrwerk_test", { dimension: dim, from: { x: -16, y: 0, z: 16 }, to: { x: 15, y: 0, z: 47 } });
      for (let waited = 0; waited < 100 && !dim.getBlock({ x: s.x, y: s.y, z: s.z }); waited += 4) await system.waitTicks(4);
      try { r.biome = dim.getBiome({ x: s.x, y: s.y, z: s.z })?.id; } catch (e) { r.biome = "?" + errText(e); }
      r.ground = dim.getBlock({ x: s.x, y: s.y - 1, z: s.z })?.typeId;
      r.above = dim.getBlock({ x: s.x, y: s.y, z: s.z })?.typeId;
      r.own = BLOCKS.filter((b) => b.startsWith("mcfs:")).map((b) => { try { BlockPermutation.resolve(b); return 1; } catch { return 0; } }).join("");
      r.unknown = [...new Set(unknown)];
      r.awake = state().map((on) => (on ? 1 : 0)).join("");
      try { r.item = new ItemStack(PART, 1).typeId; } catch (e) { r.item = "?" + errText(e); }
      r.fauna = fauna?.probe();
      try {
        const h = homeGate();
        r.gate = { key: new ItemStack(KEY, 1).typeId, frame: BlockPermutation.resolve(FRAME).type.id, sheet: BlockPermutation.resolve(SHEET, { "mcfs:tile": 5, "mcfs:axis": "z" }).type.id,
          home: [frameBlocks(h).filter((f) => dim.getBlock(f)?.typeId === FRAME).length, opening(h).filter((o) => dim.getBlock(o)?.typeId === SHEET).length], known: gates().length };
      } catch (e) { r.gate = "?" + errText(e); }
      try { world.tickingAreaManager.removeTickingArea("uhrwerk_test"); } catch { /* fine */ }
      return log(r);
    }
    if (what === "rebuild") {
      if (building) return log({ rebuild: "busy" });
      world.setDynamicProperty("uw:built", JSON.stringify({ v: GEN_VERSION, done: 0, clean: true }));
      return build();
    }
    if (what === "ach") return log({ ach: ach.dump(n.join(" ")) });
    if (what === "reset") { // the portal's tab "Welt": reset story | world | all (docs/28-uhrwerkstadt.md)
      if (!["story", "world", "all"].includes(n[0])) return log({ reset: "unknown" });
      if (building) return log({ reset: "busy" });
      await getCity();
      const story = n[0] !== "world", anew = n[0] !== "story";
      if (anew) { // nobody stays in a city that is about to be emptied
        for (const p of world.getPlayers()) {
          if (p.dimension.id !== DIM) continue;
          try { travelHome(p); p.sendMessage("§7Die Uhrwerkstadt wird neu errichtet. Du bist wieder dort, wo du aufgebrochen bist."); } catch (e) { log({ error: errText(e), where: "reset" }); }
        }
      }
      await relighting; // a quarter that is just waking or falling asleep finishes first
      if (story && anew) saveState(QUARTERS.map(() => false)); // the new city is built asleep
      else if (story) await sleep(-1);
      const told = [];
      if (anew) told.push("§6Die Uhrwerkstadt wird neu errichtet. §7Betreten kann man sie gleich wieder, ganz fertig ist sie in ein paar Minuten.");
      if (story) told.push("§6In der Uhrwerkstadt beginnt alles von vorn: §fAlle sechs Viertel schlafen wieder, und die Uhrteile liegen wieder in ihren Vierteln.");
      world.sendMessage(told.join(" "));
      log({ reset: n[0] });
      if (!anew) return;
      world.setDynamicProperty("uw:built", JSON.stringify({ v: GEN_VERSION, done: 0, clean: true }));
      return build();
    }
    const qi = Number(n[n.length - 1]) - 1;
    if (what === "give" && n.length === 2 && QUARTERS[qi]) {
      const player = world.getPlayers().find((p) => p.name === n[0]);
      return player ? givePart(player, qi) : log({ give: "no such player" });
    }
    if (what === "insert" && QUARTERS[qi]) { await getCity(); return log({ insert: QUARTERS[qi].id, done: wake(qi, "console") }); }
    if (what === "sleep" && (QUARTERS[qi] || n[0] === "all")) { await getCity(); await sleep(n[0] === "all" ? -1 : qi); return log({ sleep: n[0] }); }
    if (what === "fx" && n.length === 2) {
      const player = world.getPlayers().find((p) => p.name === n[0]);
      if (!player) return log({ fx: "no such player" });
      const l = player.location, v = player.getViewDirection();
      try { for (let k = 0; k < 12; k++) player.dimension.spawnParticle(n[1], { x: l.x + v.x * 4 + Math.random() - 0.5, y: l.y + 1.6 + v.y * 4 + Math.random() - 0.5, z: l.z + v.z * 4 + Math.random() - 0.5 }); return log({ fx: n[1], ok: true }); } catch (e) { return log({ fx: n[1], error: errText(e) }); }
    }
    if (what === "fauna") return fauna.admin(n);
    if (what === "boots") return boots.admin(n);
    if (what === "gate" && n.length === 1) { // a gate in front of a player, opened as if with a key (a key cannot be used from the console)
      const player = world.getPlayers().find((p) => p.name === n[0]);
      if (!player) return log({ gate: "no such player" });
      const l = player.location, v = player.getViewDirection(), dim = player.dimension, east = Math.abs(v.x) > Math.abs(v.z);
      const g = { d: dim.id, axis: east ? "z" : "x", x: Math.floor(l.x) + (east ? Math.sign(v.x) * 4 : -1), y: Math.floor(l.y), z: Math.floor(l.z) + (east ? -1 : Math.sign(v.z) * 4) };
      for (const o of opening(g)) dim.setBlockType(o, "minecraft:air");
      for (const f of frameBlocks(g)) dim.setBlockType(f, FRAME);
      openGate(dim, g, "console");
      return log({ gate: "built", at: [g.x, g.y, g.z], axis: g.axis });
    }
    if (what === "tp" && n.length === 4) {
      const player = world.getPlayers().find((p) => p.name === n[0]);
      if (!player) return log({ tp: "no such player" });
      const [x, y, z] = n.slice(1).map(Number);
      loadArea("uhrwerk_tp", { dimension: town(), from: { x: x - 16, y: 0, z: z - 16 }, to: { x: x + 16, y: 0, z: z + 16 } });
      await system.waitTicks(40);
      if (player.dimension.id !== DIM) { const l = player.location; player.setDynamicProperty("uw:return", JSON.stringify({ d: player.dimension.id, x: l.x, y: l.y, z: l.z })); }
      player.teleport({ x: x + 0.5, y, z: z + 0.5 }, { dimension: town() });
      try { world.tickingAreaManager.removeTickingArea("uhrwerk_tp"); } catch { /* fine */ }
      return log({ tp: [x, y, z] });
    }
  } catch (e) { log({ error: errText(e), where: what }); }
});

const ach = startAch({ log, errText });
const boots = startBoots({ log, errText });
fauna = startFauna({ log, errText, town, DIM, awake: state, ready: () => !!city && built >= Math.min(READY_AFTER, REGIONS.length) });

system.run(() => { console.warn(`${TAG} {"v":1,"started":true}`); build().then(resume); });
