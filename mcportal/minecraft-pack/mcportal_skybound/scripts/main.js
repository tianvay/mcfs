// MCFS Skybound - Himmelswelt: sechs Reiche aus schwebenden Inseln über einem Wolkenmeer
//
// Reports to the server log:
//   [mcportal-skybound] {"v":1,...}
// console.warn on purpose: the server runs with content-log-level=warning.
// Uses only the stable APIs (@minecraft/server, @minecraft/server-ui) - no experiments in the world.
//
// The dimension mcfs:skybound comes from dimensions/skybound.json and is empty ("void"); Bedrock cannot generate
// terrain there. gen.js computes the islands and the cloud sea, this script places them once, region by region.
import {
  system, world, BlockPermutation, BlockVolume, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus,
  ItemStack, Player,
} from "@minecraft/server";
import { startWhale } from "./whale_game.js";
import { startElytra } from "./elytra_game.js";
import { startAch } from "./ach_game.js";
import { startNews } from "./news_game.js";
import { startRainbow } from "./rainbow_game.js";
import { startFauna } from "./fauna_game.js";
import { COLOURS, coloursIn, fogOf } from "./rainbow.js";
import { BEAM_TOP, BLOCKS, CLOUD_Y, FALLBACK, REALMS, REGION, genRegionJob, islandColumn, makeWorld, realmAt, regions, spawnPoint } from "./gen.js";

const TAG = "[mcportal-skybound]";
const DIM = "mcfs:skybound";
const SEED = 1;                    // the world was looked at with this seed (tools/skybound_preview.mjs)
const GEN_VERSION = 7;             // raise when gen.js changes what an existing world would get
const FALL_Y = CLOUD_Y - 16;       // below the clouds the player is put back
const READY_AFTER = 9;             // regions around the start island that must stand before anyone may travel
const BATCH = 1500;                // boxes per tick
const HEART = "mcfs:himmelsherz";

const log = (obj) => console.warn(`${TAG} ${JSON.stringify({ v: 1, ...obj })}`);
const errText = (e) => String(e?.message ?? e).slice(0, 200);
const sky = () => world.getDimension(DIM);
const REGIONS = regions();

// Why the pillars are lit: the broken rainbow (rainbow.js). The sky whale of the versions 2.6-2.9 is switched off -
// moving it cost too much on a small server. Its files (whale.js, whale_game.js) and blocks are still in the pack.
const WHALE = false;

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

/** Asks the server to keep an area loaded. An area of that name may exist already - then it is loaded anyway. */
function loadArea(id, area) {
  try { world.tickingAreaManager.createTickingArea(id, area).catch(() => {}); } catch { /* exists already */ }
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
      loadArea(id, { dimension: dim, from, to });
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
    await settleStart(); // a rebuild put the sleeping sockets back and took the gate of the start island along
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
  loadArea("skybound_start", { dimension: sky(), from: { x: -16, y: 0, z: -16 }, to: { x: 15, y: 0, z: 15 } });
  for (let waited = 0; waited < 60 && !sky().getBlock({ x: 0, y: 0, z: 0 }); waited += 4) await system.waitTicks(4);
  player.teleport(spawnPoint(getLand()), { dimension: sky() });
  player.playSound("portal.travel", { volume: 0.4 });
  player.sendMessage("§bWillkommen in der Himmelswelt. §7Sechs Säulen zeigen zu sechs Reichen. Hole aus jedem Reich sein Fundstück und setze es in seine Säule – jede, die leuchtet, gibt dem fahlen Himmel eine Farbe des zerbrochenen Regenbogens zurück. §f/skybound info §7zeigt den Stand. §7Das Tor im Osten der Insel führt zurück.");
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
  player.playSound("portal.travel", { volume: 0.4 });
  player.sendMessage("§aZurück, wo du aufgebrochen bist.");
  log({ travel: "home", player: player.name, saved: !!back });
}

// ---- the six keepsakes, the six pillars and the sky heart -------------------------------------------------------------
// Every realm's landmark gives its keepsake (to each player, as often as needed). On the start island the keepsake
// goes into the pillar that points to its realm: the pillar wakes and sends a beam into the sky. That is shared by
// everybody on the server (world property sky:lit). When all six shine, the altar in the middle wakes and gives
// the sky heart.

const found = (player) => Number(player.getDynamicProperty("sky:found") ?? 0);
const lit = () => Number(world.getDynamicProperty("sky:lit") ?? 0);
const count = (mask) => [1, 2, 3, 4, 5, 6].filter((r) => mask & (1 << r)).length;
const ALL_LIT = 126; // bits 1-6

function slotOf(player, itemId) {
  const inv = player.getComponent("inventory")?.container;
  for (let i = 0; inv && i < inv.size; i++) if (inv.getItem(i)?.typeId === itemId) return i;
  return -1;
}
const carries = (player, itemId) => slotOf(player, itemId) >= 0;

function give(player, itemId) {
  const inv = player.getComponent("inventory")?.container;
  const stack = new ItemStack(itemId, 1);
  if (inv && inv.emptySlotsCount > 0) inv.addItem(stack); else player.dimension.spawnItem(stack, player.location);
}

function titleAll(title, subtitle) {
  for (const p of world.getPlayers()) {
    if (p.dimension.id === DIM) p.onScreenDisplay.setTitle(title, { subtitle, fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 20 });
  }
}

function beam(dim, at, realmId) {
  dim.fillBlocks(new BlockVolume({ x: at.x, y: at.y + 1, z: at.z }, { x: at.x, y: BEAM_TOP, z: at.z }), `mcfs:beam_${realmId}`);
}

/** Sets pillars and altar to what the world remembers. Returns false while the start island is not loaded. */
function showPillars() {
  const dim = sky(), w = getLand(), mask = lit();
  if (!dim.getBlock(w.altar)) return false;
  for (let realm = 1; realm <= 6; realm++) {
    if (!(mask & (1 << realm))) continue;
    const at = w.pillars[realm], id = REALMS[realm].id;
    if (dim.getBlock(at)?.typeId !== `mcfs:lit_${id}`) { dim.setBlockType(at, `mcfs:lit_${id}`); beam(dim, at, id); }
  }
  if (mask === ALL_LIT && dim.getBlock(w.altar)?.typeId !== "mcfs:source_herz") { dim.setBlockType(w.altar, "mcfs:source_herz"); beam(dim, w.altar, "herz"); }
  return true;
}

/**
 * Puts back key blocks that are missing: the keepsake blocks at the landmarks, the sockets and the altar.
 * In survival they cannot be broken, but creative mode, explosions of other packs or commands can remove them.
 * Looks only at places that are loaded, so it costs next to nothing.
 */
function heal() {
  if (building || built < REGIONS.length) return;
  const dim = sky(), w = getLand(), mask = lit();
  let healed = 0;
  const want = (at, id) => {
    const block = dim.getBlock(at);
    if (block && block.typeId !== id) { dim.setBlockType(at, id); healed++; return true; }
    return false;
  };
  for (let realm = 1; realm <= 6; realm++) {
    const id = REALMS[realm].id, on = mask & (1 << realm);
    want(w.sources[realm], `mcfs:source_${id}`);
    if (want(w.pillars[realm], on ? `mcfs:lit_${id}` : `mcfs:socket_${id}`) && on) beam(dim, w.pillars[realm], id);
  }
  if (want(w.altar, mask === ALL_LIT ? "mcfs:source_herz" : "mcfs:socket_herz") && mask === ALL_LIT) beam(dim, w.altar, "herz");
  if (dim.getBlock(w.altar) && buildHomeGate(dim)) healed++;
  if (healed) log({ healed });
}
system.runInterval(() => { try { heal(); } catch (e) { log({ error: errText(e), where: "heal" }); } }, 200);

/** After the islands were built: the start island as the world remembers it, with its gate home. */
async function settleStart() {
  try {
    const dim = sky();
    loadArea("skybound_start", { dimension: dim, from: { x: -16, y: 0, z: -16 }, to: { x: 15, y: 0, z: 15 } });
    for (let waited = 0; waited < 300 && !dim.getBlock(getLand().altar); waited += 4) await system.waitTicks(4);
    showPillars();
    if (dim.getBlock(getLand().altar) && buildHomeGate(dim)) log({ gate: "home" });
  } catch (e) { log({ error: errText(e), where: "start island" }); }
}

async function restorePillars() {
  if (!lit()) return;
  try {
    loadArea("skybound_start", { dimension: sky(), from: { x: -16, y: 0, z: -16 }, to: { x: 15, y: 0, z: 15 } });
    for (let waited = 0; waited < 200 && !showPillars(); waited += 4) await system.waitTicks(4);
  } catch (e) { log({ error: errText(e), where: "pillars" }); }
}

const lastTouch = new Map(); // the event repeats while the button is held
function touched(player) {
  const now = system.currentTick;
  if (now - (lastTouch.get(player.id) ?? -100) < 15) return true;
  lastTouch.set(player.id, now);
  return false;
}

/** At a landmark: take the keepsake. */
function collect(player, realm) {
  const r = REALMS[realm];
  if (lit() & (1 << realm)) return player.sendMessage(`§7Die Säule dieses Reichs leuchtet schon. §f${r.itemName}§7 wird nicht mehr gebraucht.`);
  if (carries(player, r.item)) return player.sendMessage(`§7Du trägst §f${r.itemName}§7 schon bei dir. Bring es zur Startinsel.`);
  give(player, r.item);
  player.setDynamicProperty("sky:found", found(player) | (1 << realm));
  ach.atLeast(player, "items", count(found(player)));
  player.playSound("random.levelup", { volume: 0.8, pitch: 1.2 });
  try { player.dimension.spawnParticle("minecraft:totem_particle", { x: player.location.x, y: player.location.y + 1, z: player.location.z }); } catch { /* particle not known */ }
  player.onScreenDisplay.setTitle(`§6${r.itemName}`, { subtitle: "§fBring es zu seiner Säule auf der Startinsel", fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 20 });
  player.sendMessage(`§6${r.itemName} §fgefunden. §7Die Säule dafür steht auf der Startinsel und zeigt nach ${r.dir}.`);
  log({ found: r.id, player: player.name });
}

/** On the start island: put the keepsake into its pillar. */
function wake(player, realm) {
  const r = REALMS[realm], mask = lit();
  if (mask & (1 << realm)) return player.sendMessage(`§7Diese Säule leuchtet schon.`);
  const slot = slotOf(player, r.item);
  if (slot < 0) return player.sendMessage(`§7Hier fehlt: §f${r.itemName}§7. Es wartet im Reich §f${r.name}§7, im ${r.dir}. Folge dem Lichtstrahl dort.`);
  player.getComponent("inventory").container.setItem(slot, undefined);
  const next = mask | (1 << realm);
  world.setDynamicProperty("sky:lit", next);
  ach.add(player, "pillars");
  showPillars();
  const n = count(next);
  for (const p of world.getPlayers()) if (p.dimension.id === DIM) p.playSound("beacon.activate", { volume: 1 });
  const c = COLOURS[realm];
  titleAll(`${c.code}${c.name} ist zurück`, n >= 6 ? "§6Alle sechs Farben leuchten" : `§f${n} von 6 Farben leuchten`);
  world.sendMessage(`§b${player.name} §fhat die Säule §b${r.name} §fgeweckt: ${c.code}${c.name} §fkehrt in den Himmel zurück §7(${n} von 6).`);
  log({ lit: r.id, player: player.name, n });
  if (next === ALL_LIT) {
    system.runTimeout(() => {
      for (const p of world.getPlayers()) if (p.dimension.id === DIM) p.playSound("beacon.power", { volume: 1 });
      titleAll("§6Das Himmelsherz ist erwacht", "§fNimm es am Altar in der Mitte der Startinsel");
      world.sendMessage("§6Alle Farben sind zurück: Der Regenbogen wächst wieder über die Startinsel, und das Himmelsherz ist erwacht. §fJeder kann es sich am Altar in der Mitte der Startinsel nehmen."); // the arc: rainbow_game.js
      log({ heart: "awake" });
    }, 80);
  }
}

/** At the altar: take a sky heart once all six pillars shine. */
function altar(player, awake) {
  if (!awake) return player.sendMessage(`§7Der Altar schläft. §f${count(lit())} von 6 §7Säulen leuchten.`);
  if (carries(player, HEART)) { player.sendMessage("§7Du trägst dein Himmelsherz schon bei dir."); return elytra.reveal(player); }
  give(player, HEART);
  ach.flag(player, "heart");
  ach.flag(player, "secret");
  elytra.reveal(player); // the heart tells what it is good for: the recipe of the rainbow elytra
  player.playSound("random.totem", { volume: 0.6 });
  player.onScreenDisplay.setTitle("§6Himmelsherz", { subtitle: "§fEs schlägt in deiner Hand", fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 20 });
  log({ heart: "taken", player: player.name });
}

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const id = ev.block?.typeId;
  if (!id?.startsWith("mcfs:")) return;
  const player = ev.player;
  const run = (fn) => system.run(() => { try { if (!touched(player)) fn(); } catch (e) { log({ error: errText(e), where: "touch" }); } });
  if (id === "mcfs:socket_herz") return run(() => altar(player, false));
  if (id === "mcfs:source_herz") return run(() => altar(player, true));
  const [kind, name] = id.slice(5).split("_");
  const realm = REALMS.findIndex((r) => r.id === name);
  if (realm < 1) return;
  if (kind === "source") run(() => collect(player, realm));
  else if (kind === "socket" || kind === "lit") run(() => wake(player, realm));
});

function info(player) {
  const l = player.location, mask = lit(), inSky = player.dimension.id === DIM;
  const lines = [`§bHimmelswelt §7– ${inSky ? `du bist in: §f${REALMS[realmAt(l.x, l.z, SEED)].name}` : "du bist nicht dort (§f/skybound§7)"}`];
  for (let r = 1; r <= 6; r++) {
    const state = mask & (1 << r) ? "§a✔ Säule leuchtet" : carries(player, REALMS[r].item) ? "§e● du trägst es" : "§8– fehlt noch";
    lines.push(`${state} §7· §f${REALMS[r].itemName} §7aus ${REALMS[r].name}, im ${REALMS[r].dir}`);
  }
  lines.push(mask === ALL_LIT ? "§6Alle Säulen leuchten. Das Himmelsherz wartet am Altar der Startinsel." : "§7In jedem Reich steht ein Lichtstrahl. Dort liegt, was die Säule braucht.");
  lines.push(`§7Regenbogen: ${[4, 5, 3, 6, 2, 1].map((r) => `${mask & (1 << r) ? COLOURS[r].code : "§8"}${COLOURS[r].name}`).join("§7 · ")} §7(${coloursIn(mask)} von 6)`);
  if (whale) lines.push(whale.info(player));
  lines.push(`§8X ${Math.floor(l.x)} Y ${Math.floor(l.y)} Z ${Math.floor(l.z)} · Tageszeit ${world.getTimeOfDay()} · gebaut ${built}/${REGIONS.length}`);
  player.sendMessage(lines.join("\n"));
}

/** Operators may use /skybound to travel without a gate. Where the game does not tell, everybody may. */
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
    return player.sendMessage("§7In die Himmelswelt führt ein §bHimmelstor§7: ein Rahmen aus §fHimmelstor-Stein§7 um eine Öffnung, 2 breit und 3 hoch, entzündet mit einem §fHimmelsfunken§7. Die Rezepte stehen im Portal unter „Funktionen“.");
  }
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

// ---- the sky gate -----------------------------------------------------------------------------------------------------
// A frame of mcfs:portal_frame around an opening 2 wide and 3 high, anywhere, lit with a sky spark. The opening is
// then filled with six mcfs:portal_sheet blocks that together show a picture of the sky realm. Standing in it for
// two seconds travels: from anywhere into the sky, from the sky back to where the player set out.
// The gates of the world are remembered (world property sky:gates) so broken ones can be put out.

const FRAME = "mcfs:portal_frame", SHEET = "mcfs:portal_sheet", SPARK = "mcfs:himmelsfunke";
const gates = () => { try { return JSON.parse(world.getDynamicProperty("sky:gates") ?? "[]"); } catch { return []; } };
const saveGates = (list) => world.setDynamicProperty("sky:gates", JSON.stringify(list.slice(-60)));
const along = (axis) => (axis === "x" ? { x: 1, z: 0 } : { x: 0, z: 1 });

/** The ten blocks around the opening that must be frame stone (corners do not matter). */
function frameBlocks(g) {
  const d = along(g.axis), out = [];
  for (let w = 0; w < 2; w++) out.push({ x: g.x + d.x * w, y: g.y - 1, z: g.z + d.z * w }, { x: g.x + d.x * w, y: g.y + 3, z: g.z + d.z * w });
  for (let h = 0; h < 3; h++) out.push({ x: g.x - d.x, y: g.y + h, z: g.z - d.z }, { x: g.x + d.x * 2, y: g.y + h, z: g.z + d.z * 2 });
  return out;
}
// Which half of the picture sits left depends on the direction of the gate and on the side one looks from. The
// picture is drawn so that this does not matter: nothing in it crosses the seam in the middle.
function opening(g) {
  const d = along(g.axis), out = [];
  for (let h = 0; h < 3; h++) for (let w = 0; w < 2; w++) out.push({ x: g.x + d.x * w, y: g.y + h, z: g.z + d.z * w, tile: (2 - h) * 2 + w });
  return out;
}

/** Finds the gate whose opening contains the air block `at`, for one direction; null if the frame is not complete. */
function findGate(dim, at, axis) {
  const d = along(axis);
  const isAir = (x, y, z) => dim.getBlock({ x, y, z })?.isAir === true;
  let { x, y, z } = at;
  for (let i = 0; i < 3 && isAir(x, y - 1, z); i++) y--;
  for (let i = 0; i < 2 && isAir(x - d.x, y, z - d.z); i++) { x -= d.x; z -= d.z; }
  const g = { d: dim.id, x, y, z, axis };
  if (!opening(g).every((o) => isAir(o.x, o.y, o.z))) return null;
  if (!frameBlocks(g).every((f) => dim.getBlock(f)?.typeId === FRAME)) return null;
  return g;
}

function lightGate(dim, g) {
  for (const o of opening(g)) dim.setBlockPermutation(o, BlockPermutation.resolve(SHEET, { "mcfs:tile": o.tile, "mcfs:axis": g.axis }));
  const list = gates().filter((o) => !(o.d === g.d && o.x === g.x && o.y === g.y && o.z === g.z));
  list.push(g);
  saveGates(list);
}

function ignite(player, block) {
  const dim = block.dimension, l = block.location;
  let gate = null;
  for (const [dx, dy, dz] of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
    const at = { x: l.x + dx, y: l.y + dy, z: l.z + dz };
    if (dim.getBlock(at)?.isAir !== true) continue;
    gate = findGate(dim, at, "x") ?? findGate(dim, at, "z");
    if (gate) break;
  }
  if (!gate) return player.sendMessage("§7Der Funke findet kein Tor. Der Rahmen aus §fHimmelstor-Stein§7 muss eine freie Öffnung umschließen, §f2 breit und 3 hoch§7 – wie ein Netherportal. Die Ecken dürfen fehlen.");
  const slot = slotOf(player, SPARK), inv = player.getComponent("inventory").container;
  const stack = slot >= 0 ? inv.getItem(slot) : undefined;
  if (!stack) return;
  if (stack.amount > 1) { stack.amount -= 1; inv.setItem(slot, stack); } else inv.setItem(slot, undefined);
  lightGate(dim, gate);
  ach.add(player, "gates");
  const mid = { x: gate.x + along(gate.axis).x + 0.0, y: gate.y + 1.5, z: gate.z + along(gate.axis).z + 0.0 };
  dim.playSound("beacon.activate", mid, { volume: 1 });
  for (let i = 0; i < 12; i++) { try { dim.spawnParticle("minecraft:endrod", { x: mid.x + Math.random() - 0.5, y: gate.y + Math.random() * 3, z: mid.z + Math.random() - 0.5 }); } catch { /* particle not known */ } }
  player.sendMessage("§bDas Himmelstor ist offen. §7Bleib einen Moment darin stehen.");
  log({ gate: "lit", player: player.name, dim: dim.id, at: [gate.x, gate.y, gate.z] });
}

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block?.typeId !== FRAME || ev.itemStack?.typeId !== SPARK) return;
  ev.cancel = true;
  const player = ev.player, block = ev.block;
  system.run(() => { try { if (!touched(player)) ignite(player, block); } catch (e) { log({ error: errText(e), where: "ignite" }); } });
});

/** The gate home on the start island, east of the altar. Built by the script, so no rebuild of the world is needed. */
function homeGate() {
  const w = getLand(), x = 12, y = (islandColumn(w.islands[0], 12, 0)?.top ?? w.islands[0].y) + 1;
  return { d: DIM, x, y, z: -1, axis: "z", home: true };
}
function buildHomeGate(dim) {
  const g = homeGate();
  if (dim.getBlock({ x: g.x, y: g.y, z: g.z })?.typeId === SHEET && frameBlocks(g).every((f) => dim.getBlock(f)?.typeId === FRAME)) return false;
  dim.fillBlocks(new BlockVolume({ x: g.x, y: g.y - 1, z: g.z - 1 }, { x: g.x, y: g.y + 3, z: g.z + 2 }), FRAME);
  dim.fillBlocks(new BlockVolume({ x: g.x - 1, y: g.y, z: g.z }, { x: g.x + 1, y: g.y + 4, z: g.z + 1 }), "minecraft:air"); // room to walk through
  dim.fillBlocks(new BlockVolume({ x: g.x, y: g.y + 3, z: g.z }, { x: g.x, y: g.y + 3, z: g.z + 1 }), FRAME);
  for (const z of [g.z - 1, g.z + 2]) dim.setBlockType({ x: g.x, y: g.y + 4, z }, "mcfs:sky_crystal");
  lightGate(dim, g);
  return true;
}

// broken gates go out; lit ones glitter while somebody is near
system.runInterval(() => {
  try {
    const list = gates();
    const keep = list.filter((g) => {
      const dim = world.getDimension(g.d);
      if (!dim.getBlock({ x: g.x, y: g.y, z: g.z })) return true; // not loaded: nothing to say
      if (frameBlocks(g).every((f) => dim.getBlock(f)?.typeId === FRAME)) {
        if (Math.random() < 0.6) { try { const d = along(g.axis); dim.spawnParticle("minecraft:endrod", { x: g.x + 0.5 + d.x * Math.random(), y: g.y + Math.random() * 3, z: g.z + 0.5 + d.z * Math.random() }); } catch { /* fine */ } }
        return true;
      }
      for (const o of opening(g)) if (dim.getBlock(o)?.typeId === SHEET) dim.setBlockType(o, "minecraft:air");
      log({ gate: "out", dim: g.d, at: [g.x, g.y, g.z] });
      return false;
    });
    if (keep.length !== list.length) saveGates(keep);
  } catch (e) { log({ error: errText(e), where: "gates" }); }
}, 40);

// standing in a gate: two seconds, then the journey. After arriving the gate rests until the player has left it.
const inGate = new Map(); // player id -> { ticks, rest }
system.runInterval(() => {
  for (const p of world.getPlayers()) {
    try {
      const l = p.location, at = { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) };
      const inside = p.dimension.getBlock(at)?.typeId === SHEET || p.dimension.getBlock({ x: at.x, y: at.y + 1, z: at.z })?.typeId === SHEET;
      const st = inGate.get(p.id) ?? { ticks: 0, rest: false };
      inGate.set(p.id, st);
      if (!inside) { st.ticks = 0; st.rest = false; continue; }
      if (st.rest) continue;
      if (st.ticks === 0) p.playSound("portal.trigger", { volume: 0.5 });
      st.ticks += 5;
      if (st.ticks < 40) continue;
      st.ticks = 0; st.rest = true;
      if (p.dimension.id === DIM) travelHome(p);
      else travelIn(p).catch((e) => log({ error: errText(e), where: "gate" }));
    } catch (e) { log({ error: errText(e), where: "in gate" }); }
  }
}, 5);

// ---- realms: haze, name on the screen, thunder; and where a player last stood safely -----------------------------------
// The haze of the graphics pack (fogs/mcfs_sky_<realm>_fog_setting.json) lies on the player's fog stack while they
// are in the dimension. It ends before the view distance, so it also colours the sky and hides the edge of the world.

const FOG_ID = "mcfs_skybound";
const where = new Map(); // player id -> realm index they stand in (-1: not in the sky)
const hazed = new Map(); // player id -> the haze that is set for them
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
      if (inSky) news.arrived(p); // no more letters and calls for them (news.js)
      if (inSky) { // achievements (ach.js); also for what happened before they existed
        ach.flag(p, "visit");
        ach.realm(p, realm);
        ach.atLeast(p, "items", count(found(p)));
        if (lit() === ALL_LIT) ach.flag(p, "rainbow");
      }
      // the haze: pale while the colour of this realm is missing (rainbow.js)
      const fog = inSky ? fogOf(REALMS[realm].id, realm, lit()) : null;
      if ((hazed.get(p.id) ?? null) !== fog) {
        hazed.set(p.id, fog);
        p.runCommand(`fog @s remove ${FOG_ID}`);
        if (fog) p.runCommand(`fog @s push ${fog} ${FOG_ID}`);
      }
      if ((where.get(p.id) ?? -1) !== realm) {
        const first = !where.has(p.id) || where.get(p.id) === -1;
        where.set(p.id, realm);
        if (inSky) {
          const r = REALMS[realm];
          const missing = r.item && !(lit() & (1 << realm));
          const hint = !missing ? "" : carries(p, r.item) ? `§7Dem Himmel fehlt hier sein ${COLOURS[realm].name}` : `§7Dem Himmel fehlt sein ${COLOURS[realm].name} – folge dem Lichtstrahl: §f${r.itemName}`;
          if (!first || realm > 0) p.onScreenDisplay.setTitle(`§b${r.name}`, { subtitle: hint, fadeInDuration: 10, stayDuration: 50, fadeOutDuration: 20 });
        }
      }
      if (realm === 2 && Math.random() < 0.04) p.playSound("ambient.weather.thunder", { volume: 0.6, pitch: 0.8 + Math.random() * 0.4 });
    } catch (e) { log({ error: errText(e), where: "realm" }); }
  }
  for (const id of where.keys()) if (!here.has(id)) { where.delete(id); hazed.delete(id); safe.delete(id); } // left the server
}, 20);

// ---- never lose a player to the void ---------------------------------------------------------------------------------

system.runInterval(() => {
  for (const p of world.getPlayers()) {
    if (p.dimension.id !== DIM || p.location.y >= FALL_Y) continue;
    try {
      p.teleport(safe.get(p.id) ?? spawnPoint(getLand()), { dimension: sky() });
      p.addEffect("slow_falling", 60, { showParticles: false });
      p.sendMessage("§7Die Wolken haben dich verschluckt und dort wieder ausgespuckt, wo du zuletzt festen Boden hattest.");
      ach.add(p, "falls");
      log({ caught: p.name });
    } catch (e) { log({ error: errText(e), where: "fall" }); }
  }
}, 10);

/** All pillars sleep again, their beams go out; with that the sky is pale again and the rainbow goes (rainbow_game.js). */
async function sleepAll() {
  world.setDynamicProperty("sky:lit", 0);
  const dim = sky(), w = getLand();
  loadArea("skybound_start", { dimension: dim, from: { x: -16, y: 0, z: -16 }, to: { x: 15, y: 0, z: 15 } });
  for (let waited = 0; waited < 200 && !dim.getBlock(w.altar); waited += 4) await system.waitTicks(4);
  for (const at of [...w.pillars.slice(1), w.altar]) dim.fillBlocks(new BlockVolume({ x: at.x, y: at.y + 1, z: at.z }, { x: at.x, y: BEAM_TOP, z: at.z }), "minecraft:air");
  heal();
}

// ---- for the admin at the console ------------------------------------------------------------------------------------
//   scriptevent mcfs:skybound selftest                    ground, clouds and biome at the start island, the keepsakes
//   scriptevent mcfs:skybound gates                       all gates of the world
//   scriptevent mcfs:skybound wake <realm id>|all         light a pillar without its keepsake; sleep: all dark again
//   scriptevent mcfs:skybound rebuild                     empty and place all regions again (after a change of gen.js)
//   scriptevent mcfs:skybound reset story|world|all       story: pillars asleep, sky pale, rainbow gone; world: islands anew; all: both
//   scriptevent mcfs:skybound clear x0 y0 z0 x1 y1 z1     fill a box with air (one region at most)
//   scriptevent mcfs:skybound ach <player>                what this pack has counted for the achievements of a player
//   scriptevent mcfs:skybound fauna [on|off | herd <kind> <player> | clear]   the creatures: how many are loaded; fauna_game.js
//   scriptevent mcfs:skybound whale [run on|off | goto <pose> | redraw | stride <n>]   the whale: state; move without players
system.afterEvents.scriptEventReceive.subscribe(async (ev) => {
  if (ev.id !== "mcfs:skybound") return;
  const [what, ...n] = ev.message.split(" ");
  const areas = world.tickingAreaManager;
  try {
    if (what === "selftest") {
      const r = { selftest: true, built, of: REGIONS.length, building };
      const dim = sky(), s = spawnPoint(getLand());
      loadArea("skybound_test", { dimension: dim, from: { x: -16, y: 0, z: -16 }, to: { x: 15, y: 0, z: 15 } });
      for (let waited = 0; waited < 100 && !dim.getBlock({ x: 0, y: 0, z: 0 }); waited += 4) await system.waitTicks(4);
      try { r.biome = dim.getBiome({ x: 0, y: s.y, z: 0 })?.id; } catch (e) { r.biome = "?" + errText(e); }
      r.ground = dim.getBlock({ x: Math.floor(s.x), y: s.y - 1, z: Math.floor(s.z) })?.typeId;
      r.above = dim.getBlock({ x: Math.floor(s.x), y: s.y, z: Math.floor(s.z) })?.typeId;
      r.beam = dim.getBlock({ x: getLand().pillars[2].x, y: 200, z: getLand().pillars[2].z })?.typeId;
      r.cloud = dim.getBlock({ x: 60, y: CLOUD_Y, z: 60 })?.typeId ?? "not loaded";
      r.sources = getLand().sources.slice(1).map((p) => `${p.x},${p.y},${p.z}`);
      r.pillars = getLand().pillars.slice(1).map((p) => dim.getBlock(p)?.typeId?.slice(5));
      r.altar = dim.getBlock(getLand().altar)?.typeId;
      r.lit = lit();
      r.homeGate = (() => { const g = homeGate(); return [dim.getBlock({ x: g.x, y: g.y, z: g.z })?.typeId, frameBlocks(g).filter((f) => dim.getBlock(f)?.typeId === FRAME).length, gates().length]; })();
      try { r.spark = new ItemStack(SPARK, 1).typeId; } catch (e) { r.spark = errText(e); }
      r.items = REALMS.slice(1).map((x) => { try { return new ItemStack(x.item, 1).typeId === x.item; } catch { return false; } });
      try { r.heart = new ItemStack(HEART, 1).typeId; } catch (e) { r.heart = errText(e); }
      r.elytra = elytra.probe();
      r.news = news.probe();
      r.rainbow = rainbow.probe();
      r.fauna = fauna.probe();
      try { areas.removeTickingArea("skybound_test"); } catch { /* fine */ }
      return log(r);
    }
    if (what === "whale") return whale ? whale.admin(n) : log({ whale: "off" });
    if (what === "fauna") return fauna.admin(n);
    if (what === "ach") return log({ ach: ach.dump(n.join(" ")) });
    if (what === "gates") return log({ gates: gates().map((g) => `${g.d.replace("minecraft:", "")} ${g.x},${g.y},${g.z} ${g.axis}${g.home ? " home" : ""}`) });
    if (what === "wake") { // light a pillar without a keepsake (for testing): wake <realm id> | all
      const realm = REALMS.findIndex((r) => r.id === n[0]);
      world.setDynamicProperty("sky:lit", n[0] === "all" ? ALL_LIT : realm > 0 ? lit() | (1 << realm) : lit());
      await restorePillars();
      return log({ lit: lit() });
    }
    if (what === "sleep") { // put all pillars to sleep again (for testing); their beams go out
      await sleepAll();
      return log({ lit: 0 });
    }
    if (what === "reset") { // the portal's tab "Welt": reset story | world | all (docs/26-himmelswelt.md)
      if (!["story", "world", "all"].includes(n[0])) return log({ reset: "unknown" });
      if (building) return log({ reset: "busy" });
      const story = n[0] !== "world", islands = n[0] !== "story";
      if (islands) { // nobody stays on islands that are about to vanish
        for (const p of world.getPlayers()) {
          if (p.dimension.id !== DIM) continue;
          try { travelHome(p); p.sendMessage("§7Die Himmelswelt wird neu erschaffen. Du bist wieder dort, wo du aufgebrochen bist."); } catch (e) { log({ error: errText(e), where: "reset" }); }
        }
      }
      if (story) await sleepAll();
      const told = [];
      if (islands) told.push("§bDie Inseln der Himmelswelt werden neu erschaffen. §7Betreten kann man sie gleich wieder, ganz fertig sind sie in etwa 20 Minuten.");
      if (story) told.push("§bÜber den Wolken beginnt alles von vorn: §fDie Säulen schlafen wieder, der Himmel ist wieder fahl, und der Regenbogen muss neu zusammengefügt werden.");
      world.sendMessage(told.join(" "));
      log({ reset: n[0] });
      if (!islands) return;
      world.setDynamicProperty("sky:built", JSON.stringify({ v: GEN_VERSION, done: 0, clean: true }));
      built = 0;
      rainbow.forget();              // emptying the regions takes the rainbow along ...
      await whale?.admin(["redraw"]); // ... and the whale with its pier
      return build();
    }
    if (what === "rebuild") {
      if (building) return log({ rebuild: "busy" });
      world.setDynamicProperty("sky:built", JSON.stringify({ v: GEN_VERSION, done: 0, clean: true }));
      return build();
    }
    if (what === "clear" && n.length === 6 && n.every((v) => Number.isInteger(Number(v)))) {
      const [x0, y0, z0, x1, y1, z1] = n.map(Number);
      const dim = sky();
      loadArea("skybound_clear", { dimension: dim, from: { x: x0, y: 0, z: z0 }, to: { x: x1, y: 0, z: z1 } });
      await system.waitTicks(100);
      dim.fillBlocks(new BlockVolume({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }), "minecraft:air");
      try { areas.removeTickingArea("skybound_clear"); } catch { /* fine */ }
      log({ cleared: n.map(Number) });
    }
  } catch (e) { log({ error: errText(e), where: what }); }
});

// ---- the rainbow, and the rainbow elytra: elytra + sky heart; the awakened heart gives the recipe away -------------------
const news = startNews({ log, errText }); // how players learn of the sky world: letter, colours in the night sky
const rainbow = startRainbow({ log, errText, sky, loadArea, getLand, lit, DIM, ready: () => !building && built >= REGIONS.length });
const ach = startAch({ log, errText });
const fauna = startFauna({ log, errText, sky, getLand, DIM, SEED, ready: () => !building && built >= REGIONS.length });
const elytra = startElytra({ log, errText, made: (player) => ach.flag(player, "elytra"), flown: (player, blocks) => ach.add(player, "flown", blocks) });
const whale = WHALE ? startWhale({ log, errText, sky, loadArea, getLand, lit, count, DIM, SEED, ready: () => !building && built >= REGIONS.length }) : null;

system.run(() => { console.warn(`${TAG} {"v":1,"started":true}`); build().then(restorePillars); });
