// Nordpol (M33) - a third own dimension: the village of Santa Claus under the remains of a rainbow dome.
//
// Reports to the server log:
//   [mcportal-nordpol] {"v":1,...}
// console.warn on purpose: the server runs with content-log-level=warning.
// Uses only the stable API (@minecraft/server) - no experiments in the world.
//
// The dimension mcfs:nordpol comes from dimensions/nordpol.json and is empty ("void"). plan.js plans the land (snow,
// village, great tree, stable, lake, cave, peak), this script places it once, region by region, in the background.
// The dome is broken, so a snow storm blows: a dense haze and snow in the air for everybody who is there.
// A snow globe (item mcfs:schneekugel, crafted) takes its owner to the Pole and back.
// Elves stand at their workplaces; reindeer, hares, foxes and polar bears are put around the players (the game's own
// spawning knows no limit there). The reindeer itself is data: entities/mcfs_rentier.json.
// The tasks, the star, the dome that builds itself again and the rewards come in the next stage.
import {
  system, world, BlockPermutation, BlockVolume, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, Player,
} from "@minecraft/server";
import { BLOCKS, G, PLACES, REGION, START, WORLD_RADIUS, heightAt, makeWorld, regionJob, regions, zoneAt } from "./plan.js";

const TAG = "[mcportal-nordpol]";
const DIM = "mcfs:nordpol";
const GEN_VERSION = 1;             // raise when plan.js changes what an existing world would get
const FALL_Y = 30;                 // below the land the player is put back
const READY_AFTER = 12;            // regions around the village that must stand before anyone may travel
const BATCH = 1500;                // boxes per tick
const SLICE_MS = 12;               // how long painting may take per tick
const FALLBACK = "minecraft:snow";
const GLOBE = "mcfs:schneekugel";
const STORM_FOG = "mcfs:nordpol_sturm", FOG_TAG = "mcfs_nordpol";

const log = (obj) => console.warn(`${TAG} ${JSON.stringify({ v: 1, ...obj })}`);
const errText = (e) => String(e?.message ?? e).slice(0, 200);
const pole = () => world.getDimension(DIM);
const here = () => world.getPlayers().filter((p) => p.dimension.id === DIM);
const LAND = makeWorld(), REGIONS = regions(LAND);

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

// ---- the story so far: how the world looks (world property np:story) -----------------------------------------------
let story = null;
function state() {
  if (!story) { try { story = { ...START, ...JSON.parse(world.getDynamicProperty("np:story") ?? "{}") }; } catch { story = { ...START }; } }
  return story;
}
const storm = () => !state().dome; // the storm blows until the dome stands again

// ---- building the land -------------------------------------------------------------------------------------------------

let built = 0, building = false;
const unknown = [];

function permutations() {
  return BLOCKS.map((entry) => {
    const [id, states] = entry.split("|");
    try { return states ? BlockPermutation.resolve(id, JSON.parse(states)) : BlockPermutation.resolve(id); } catch {
      unknown.push(entry);
      return BlockPermutation.resolve(FALLBACK);
    }
  });
}
function loadArea(id, area) {
  try { world.tickingAreaManager.createTickingArea(id, area).catch(() => {}); } catch { /* exists already */ }
}
function regionLoaded(dim, rx, rz) {
  for (let cx = 0; cx < REGION; cx += 16) for (let cz = 0; cz < REGION; cz += 16) {
    try { if (!dim.getBlock({ x: rx * REGION + cx + 8, y: G, z: rz * REGION + cz + 8 })) return false; } catch { return false; }
  }
  return true;
}
async function wipe(dim, rx, rz) {
  for (let y = 32; y < 256; y += 8) {
    try {
      dim.fillBlocks(new BlockVolume({ x: rx * REGION, y, z: rz * REGION }, { x: rx * REGION + REGION - 1, y: y + 7, z: rz * REGION + REGION - 1 }), "minecraft:air");
    } catch { /* chunk not there: the placing after it notices and repeats the region */ }
    if (y % 32 === 0) await system.waitTicks(1);
  }
}
async function place(dim, ops, perms) {
  const failed = [];
  for (let i = 0; i < ops.length; i++) {
    const [x0, y0, z0, x1, y1, z1, b] = ops[i];
    try { dim.fillBlocks(new BlockVolume({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }), perms[b]); } catch { failed.push(ops[i]); }
    if (i % BATCH === BATCH - 1) await system.waitTicks(1);
  }
  return failed;
}

async function build() {
  if (building) return;
  building = true;
  try {
    const saved = JSON.parse(world.getDynamicProperty("np:built") ?? "null");
    built = saved?.v === GEN_VERSION ? saved.done : 0;
    if (built >= REGIONS.length) return;
    // An older plan built this world: empty every region first. That also removes what players built there - so
    // GEN_VERSION only changes while the pack is in development.
    const clean = !!saved && (saved.v !== GEN_VERSION || saved.clean === true);
    const dim = pole(), perms = permutations(), areas = world.tickingAreaManager, t0 = Date.now(), held = [];
    let attempt = 0, boxes = 0;
    log({ build: "start", from: built, of: REGIONS.length, clean });
    while (built < REGIONS.length) {
      const [rx, rz] = REGIONS[built], id = `nordpol_b${attempt++}`;
      loadArea(id, { dimension: dim, from: { x: rx * REGION, y: 0, z: rz * REGION }, to: { x: rx * REGION + REGION - 1, y: 0, z: rz * REGION + REGION - 1 } });
      for (let waited = 0; waited < 300 && !regionLoaded(dim, rx, rz); waited += 4) await system.waitTicks(4);
      held.push(id);
      while (held.length > 4) { try { areas.removeTickingArea(held.shift()); } catch { /* fine */ } }
      if (clean) await wipe(dim, rx, rz);
      let todo = await inSlices(regionJob(LAND, rx, rz, state()));
      boxes += todo.length;
      for (let round = 0; round < 5 && todo.length; round++) {
        if (round) await system.waitTicks(40);
        todo = await place(dim, todo, perms);
      }
      if (todo.length) { log({ build: "retry", region: built, left: todo.length }); boxes -= todo.length; await system.waitTicks(100); continue; }
      built++;
      world.setDynamicProperty("np:built", JSON.stringify({ v: GEN_VERSION, done: built, clean: clean && built < REGIONS.length }));
      if (built === READY_AFTER || built % 20 === 0) log({ build: "progress", done: built, of: REGIONS.length, s: Math.round((Date.now() - t0) / 1000), boxes });
    }
    for (const id of held) { try { areas.removeTickingArea(id); } catch { /* fine */ } }
    log({ build: "done", regions: built, s: Math.round((Date.now() - t0) / 1000), boxes, clean, unknown: [...new Set(unknown)] });
  } catch (e) {
    log({ build: "error", error: errText(e), done: built });
  } finally {
    building = false;
  }
}

// ---- travel: the snow globe ----------------------------------------------------------------------------------------------

const ready = () => built >= Math.min(READY_AFTER, REGIONS.length);
const percent = () => Math.floor(built * 100 / REGIONS.length);
const spawnPoint = () => ({ x: LAND.meta.spawn.x + 0.5, y: LAND.meta.spawn.y, z: LAND.meta.spawn.z + 0.5 });
const HOWTO = "§6So kommst du zum Nordpol:\n"
  + "§7Bau an der Werkbank eine §fSchneekugel§7: oben und an den Seiten 5 Glas, in die Mitte 1 Schneeball, unten 3 Fichtenbretter.\n"
  + "§7Nimm sie in die Hand und benutze sie – ein Schütteln, und du stehst am Pol. Noch einmal schütteln bringt dich zurück.";

async function travelIn(player) {
  if (!ready()) {
    build();
    return player.sendMessage(`§7Der Nordpol entsteht gerade (${percent()} %). Versuch es gleich noch einmal.`);
  }
  if (player.dimension.id !== DIM) {
    const l = player.location;
    player.setDynamicProperty("np:return", JSON.stringify({ d: player.dimension.id, x: l.x, y: l.y, z: l.z }));
  }
  const s = spawnPoint(), at = { x: Math.floor(s.x), y: s.y - 1, z: Math.floor(s.z) };
  loadArea("nordpol_start", { dimension: pole(), from: { x: -16, y: 0, z: 64 }, to: { x: 15, y: 0, z: 95 } });
  for (let waited = 0; waited < 60 && !pole().getBlock(at); waited += 4) await system.waitTicks(4);
  player.teleport(s, { dimension: pole(), facingLocation: { x: 0.5, y: s.y + 12, z: 0.5 } });
  player.playSound("portal.travel", { volume: 0.4 });
  player.sendMessage(storm()
    ? "§bWillkommen am Nordpol. §7Hinter dir steht der Pol, vor dir liegt das Weihnachtsdorf – oder was der Sturm davon übrig gelassen hat: Die Regenbogenkuppel ist zerbrochen. Such §fOberelf Flocke§7 am großen Baum."
    : "§bWillkommen am Nordpol. §7Die Kuppel steht, der Stern leuchtet. Frohe Weihnachten!");
  if (built < REGIONS.length) player.sendMessage(`§7Weiter draußen wird noch gebaut (${percent()} %).`);
  log({ travel: "in", player: player.name });
}

function travelHome(player) {
  let back = null;
  try { back = JSON.parse(player.getDynamicProperty("np:return") ?? "null"); } catch { /* use spawn */ }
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

const shaking = new Map(); // player id -> tick until which the globe rests (one use sends several events)
function shake(player) {
  if ((shaking.get(player.id) ?? 0) > system.currentTick) return;
  shaking.set(player.id, system.currentTick + 60);
  const dim = player.dimension, l = player.location;
  try { for (let k = 0; k < 24; k++) dim.spawnParticle("minecraft:snowflake_particle", { x: l.x + (Math.random() - 0.5) * 2, y: l.y + Math.random() * 2, z: l.z + (Math.random() - 0.5) * 2 }); } catch { /* not known */ }
  player.playSound("random.glass", { volume: 0.5, pitch: 1.6 });
  system.runTimeout(() => {
    try {
      if (!player.isValid) return;
      if (player.dimension.id === DIM) travelHome(player);
      else travelIn(player).catch((e) => log({ error: errText(e), where: "globe" }));
    } catch (e) { log({ error: errText(e), where: "globe" }); }
  }, 12);
}
world.afterEvents.itemUse.subscribe((ev) => {
  if (ev.itemStack?.typeId === GLOBE && ev.source instanceof Player) shake(ev.source);
});

function isOperator(player) {
  try {
    const level = player.playerPermissionLevel;
    if (typeof level === "number") return level >= 2;
    if (typeof level === "string") return level !== "Visitor" && level !== "Member";
  } catch { /* not in this API version */ }
  return true;
}
function placeAt(x, z) {
  let best = null, bd = 1e9;
  for (const p of Object.values(PLACES)) { const d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; best = p; } }
  return bd <= (best.r ?? 0) + 60 ? best.name : "Im Schnee";
}
async function handle(player, what) {
  if (what === "" || what === "hin") return isOperator(player) ? travelIn(player) : player.sendMessage(HOWTO);
  if (what === "kugel") return player.sendMessage(HOWTO);
  if (what === "heim" || what === "home") return travelHome(player);
  if (what === "info") {
    const l = player.location, there = player.dimension.id === DIM;
    return player.sendMessage(`§bNordpol §7– ${there ? `du bist hier: §f${placeAt(l.x, l.z)}` : "du bist nicht dort"}\n§7${storm() ? "Die Kuppel ist zerbrochen, der Sturm tobt." : "Die Kuppel steht."}\n§8X ${Math.floor(l.x)} Y ${Math.floor(l.y)} Z ${Math.floor(l.z)} · gebaut ${built}/${REGIONS.length}`);
  }
  player.sendMessage("§7/nordpol §fkugel §7(so kommst du hin) | §fheim §7| §finfo");
}
system.beforeEvents.startup.subscribe((ev) => {
  ev.customCommandRegistry.registerCommand({
    name: "mcfs:nordpol",
    description: "Nordpol: /nordpol kugel | heim | info",
    permissionLevel: CommandPermissionLevel.Any,
    optionalParameters: [{ name: "befehl", type: CustomCommandParamType.String }],
  }, (origin, what) => {
    const player = origin.sourceEntity;
    if (!(player instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Nur für Spieler." };
    system.run(() => handle(player, String(what ?? "").toLowerCase()).catch((e) => {
      player.sendMessage(`§cNordpol: ${errText(e)}`);
      log({ error: errText(e), cmd: what ?? "" });
    }));
    return { status: CustomCommandStatus.Success };
  });
});

// ---- the storm, and never losing a player over the edge --------------------------------------------------------------------
// Once a second: the haze of the storm is one entry on the player's fog stack, set when it changes. Snow in the air
// is a handful of particles around each player - they cost the server next to nothing.

const hazed = new Map(); // player id -> the haze that is set for them (null: none)
const safe = new Map();  // player id -> last place on solid ground
const where = new Map(); // player id -> name of the place they are at
system.runInterval(() => {
  const seen = new Set();
  for (const p of world.getPlayers()) {
    seen.add(p.id);
    try {
      const there = p.dimension.id === DIM, haze = there && storm() ? STORM_FOG : null;
      if (!hazed.has(p.id) || hazed.get(p.id) !== haze) { // also once for everybody who comes in: nothing is left over
        hazed.set(p.id, haze);
        p.runCommand(`fog @s remove ${FOG_TAG}`);
        if (haze) p.runCommand(`fog @s push ${haze} ${FOG_TAG}`);
      }
      if (!there) { where.delete(p.id); continue; }
      const l = p.location;
      if (p.isOnGround && l.y > FALL_Y + 10) safe.set(p.id, { x: l.x, y: l.y + 0.2, z: l.z });
      if (haze && !(Math.hypot(l.x - PLACES.cave.x, l.z - PLACES.cave.z) < 16 && l.y < G + 12)) { // no snow falls inside the cave
        for (let k = 0; k < 14; k++) {
          try { p.dimension.spawnParticle("minecraft:snowflake_particle", { x: l.x + (Math.random() - 0.5) * 16, y: l.y + Math.random() * 6, z: l.z + (Math.random() - 0.5) * 16 }); } catch { break; }
        }
      }
      const name = placeAt(l.x, l.z);
      if (where.get(p.id) !== name) {
        where.set(p.id, name);
        if (name !== "Im Schnee") p.onScreenDisplay.setTitle(`§b${name}`, { fadeInDuration: 10, stayDuration: 50, fadeOutDuration: 20 });
      }
    } catch (e) { log({ error: errText(e), where: "storm" }); }
  }
  for (const id of hazed.keys()) if (!seen.has(id)) { hazed.delete(id); safe.delete(id); where.delete(id); }
}, 20);

system.runInterval(() => {
  for (const p of world.getPlayers()) {
    if (p.dimension.id !== DIM || p.location.y >= FALL_Y) continue;
    try {
      p.teleport(safe.get(p.id) ?? spawnPoint(), { dimension: pole() });
      p.addEffect("slow_falling", 60, { showParticles: false });
      p.sendMessage("§7Hinter den Eisbergen endet die Welt. Der Wind hat dich dorthin zurückgetragen, wo du zuletzt festen Boden hattest.");
      log({ caught: p.name });
    } catch (e) { log({ error: errText(e), where: "fall" }); }
  }
}, 10);

// ---- the elves -----------------------------------------------------------------------------------------------------------
// Each elf has a workplace (plan.js: meta.elves). Every five seconds: where a player is near a workplace and its elf
// is missing, a new one is put there. Elves cannot be hurt and do not wander off (entities/mcfs_elf.json).

const ELF = "mcfs:elf", elfTag = (e) => `np_elf_${e.id}`;
const SAYS = {
  flocke: "§fOberelf Flocke§7: Da bist du ja! Die Kuppel ist zerbrochen, der Sturm hat uns alles durcheinandergeweht – Geschenke, Wunschzettel, die Rentiere, sogar den Stern vom Baum. Sieh dich erst einmal um. Bald haben wir Arbeit für dich.",
  span: "§fWerkmeister Span§7: Die Werkstatt steht still. Kein Holz, keine Wolle, keine Kohle – und so kurz vor Weihnachten!",
  siegel: "§fPostelfe Siegel§7: Alle Fächer leer! Die Wunschzettel hat der Wind über den ganzen Nordpol verteilt.",
  zimt: "§fBäckerin Zimt§7: Der Ofen ist kalt. Ohne Plätzchen arbeitet hier kein Elf, das sage ich dir.",
  huf: "§fStallmeister Huf§7: Meine Rentiere sind in den Wald gelaufen. Mit Karotten kommen sie zu dir – und wer mir acht zurückbringt, bekommt einen Sattel, mit dem sie fliegen.",
  glocke: "§fElfe Glöckchen§7: Siehst du die bunten Scherben im Schnee? Das war einmal unsere Kuppel. Sie hat den Sturm draußen gehalten.",
};
function tendElves() {
  const players = here();
  if (!players.length || !ready()) return;
  const dim = pole();
  for (const e of LAND.meta.elves) {
    if (!players.some((p) => Math.hypot(p.location.x - e.x, p.location.z - e.z) < 40)) continue;
    try {
      if (!dim.getBlock({ x: e.x, y: e.y - 1, z: e.z })) continue; // not loaded
      const found = dim.getEntities({ type: ELF, tags: [elfTag(e)] });
      for (const extra of found.slice(1)) extra.remove();
      if (found.length) continue;
      const elf = dim.spawnEntity(ELF, { x: e.x + 0.5, y: e.y, z: e.z + 0.5 });
      elf.addTag(elfTag(e));
      elf.nameTag = e.name;
    } catch (err) { log({ error: errText(err), where: "elves", elf: e.id }); }
  }
}
system.runInterval(tendElves, 100);

const spoke = new Map(); // player id -> tick of the last word (one click sends several events)
world.afterEvents.playerInteractWithEntity?.subscribe((ev) => {
  try {
    if (ev.target?.typeId !== ELF) return;
    if ((spoke.get(ev.player.id) ?? 0) > system.currentTick) return;
    spoke.set(ev.player.id, system.currentTick + 30);
    const e = LAND.meta.elves.find((x) => ev.target.hasTag(elfTag(x)));
    ev.player.sendMessage(SAYS[e?.id] ?? "§fElf§7: Frohe Weihnachten!");
    ev.player.playSound("note.bell", { volume: 0.6, pitch: 1.4 });
  } catch (e) { log({ error: errText(e), where: "elf talk" }); }
});

// ---- the animals ---------------------------------------------------------------------------------------------------------
// Every ten seconds the surroundings of each player at the north pole are filled up: reindeer in the forest, hares and
// polar foxes on open snow, polar bears at the lake. Wild reindeer vanish by themselves far from players; the game's
// own animals would stay for ever, so the script takes away those that are far from everybody.

const MARK = "mcfs_np_wild", NEAR = 56, NEAR_MAX = 8, TOTAL_MAX = 28, FAR = 96;
const HERDS = {
  forest: [["mcfs:rentier", 0.6, 2, 3], ["minecraft:rabbit", 1, 1, 2]],
  open: [["mcfs:polarfuchs", 0.45, 1, 2], ["minecraft:rabbit", 0.8, 2, 3], ["mcfs:rentier", 1, 1, 2]],
  lake: [["minecraft:polar_bear", 0.55, 1, 1], ["mcfs:polarfuchs", 1, 1, 2]],
};
const faunaOff = () => world.getDynamicProperty("np:fauna_off") === true;
function standAt(dim, x, z) {
  const h = heightAt(x, z);
  if (h === null) return null;
  try {
    const floor = dim.getBlock({ x, y: h, z });
    if (!floor || floor.isAir || !dim.getBlock({ x, y: h + 1, z })?.isAir || !dim.getBlock({ x, y: h + 2, z })?.isAir) return null;
    return { x: x + 0.5, y: h + 1, z: z + 0.5 };
  } catch { return null; }
}
function spawnHerd(dim, id, at, n) {
  let done = 0;
  for (let i = 0; i < n; i++) {
    const spot = i === 0 ? at : standAt(dim, Math.floor(at.x) + Math.floor(Math.random() * 7) - 3, Math.floor(at.z) + Math.floor(Math.random() * 7) - 3);
    if (!spot) continue;
    try {
      const e = dim.spawnEntity(id, spot);
      e.addTag(MARK);
      if (id === "minecraft:rabbit") e.triggerEvent("in_snow"); // a white coat
      done++;
    } catch (err) { log({ error: errText(err), where: "fauna", kind: id }); return done; }
  }
  return done;
}
function tendFauna() {
  const players = here();
  if (!players.length || !ready()) return;
  const dim = pole(), all = dim.getEntities({ tags: [MARK] });
  let total = all.length;
  for (const e of all) { // wild animals far from everybody go (a tamed reindeer no longer carries the mark)
    try {
      if (e.nameTag) continue;
      const l = e.location;
      if (players.every((p) => Math.hypot(p.location.x - l.x, p.location.z - l.z) > FAR)) { e.remove(); total--; }
    } catch { /* gone already */ }
  }
  if (faunaOff()) return;
  for (const p of players) {
    if (total >= TOTAL_MAX) return;
    const l = p.location;
    if (dim.getEntities({ tags: [MARK], location: l, maxDistance: NEAR }).length >= NEAR_MAX) continue;
    for (let t = 0; t < 8; t++) {
      const a = Math.random() * Math.PI * 2, r = 24 + Math.random() * 20, x = Math.floor(l.x + r * Math.cos(a)), z = Math.floor(l.z + r * Math.sin(a));
      const zone = zoneAt(x, z);
      if (!zone || players.some((o) => Math.hypot(o.location.x - x, o.location.z - z) < 16)) continue;
      const at = standAt(dim, x, z);
      if (!at) continue;
      const roll = Math.random(), [id, , lo, hi] = HERDS[zone].find((h) => roll < h[1]);
      total += spawnHerd(dim, id, at, lo + Math.floor(Math.random() * (hi - lo + 1)));
      break;
    }
  }
}
system.runInterval(() => { try { tendFauna(); } catch (e) { log({ error: errText(e), where: "fauna" }); } }, 200);
// A tamed reindeer no longer counts as wild.
world.afterEvents.dataDrivenEntityTrigger.subscribe((ev) => {
  if (ev.eventId === "mcfs:on_tame" && ev.entity.typeId === "mcfs:rentier") { try { ev.entity.removeTag(MARK); } catch { /* gone */ } }
});

// Everybody is told once how the way to the north pole works (player property np:told).
world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn) return;
  const player = ev.player;
  system.runTimeout(() => {
    try {
      if (!player.isValid || player.getDynamicProperty("np:told")) return;
      player.setDynamicProperty("np:told", 1);
      player.sendMessage(`§bNeu: der Nordpol. §7Das Dorf des Weihnachtsmanns liegt im Schneesturm, seit die Regenbogenkuppel zerbrochen ist.\n${HOWTO}\n§8/nordpol kugel zeigt das noch einmal.`);
    } catch (e) { log({ error: errText(e), where: "told" }); }
  }, 360);
});

// ---- for the admin at the console ------------------------------------------------------------------------------------
//   scriptevent mcfs:nordpol selftest                  the ground at the Pole, the numbers of the plan, what the server knows
//   scriptevent mcfs:nordpol rebuild                   empty and place all regions again (after a change of plan.js)
//   scriptevent mcfs:nordpol go <player>               take a player to the Pole (as the snow globe does)
//   scriptevent mcfs:nordpol tp <player> <x> <y> <z>   put a player somewhere at the north pole (for looking at it)
//   scriptevent mcfs:nordpol fauna [on|off|clear]      the animals: how many are loaded / fill up or leave alone / remove
//   scriptevent mcfs:nordpol reset story|world|all     story: everything from the start; world: the land anew; all: both
system.afterEvents.scriptEventReceive.subscribe(async (ev) => {
  if (ev.id !== "mcfs:nordpol") return;
  const [what, ...n] = ev.message.split(" ");
  try {
    const player = () => world.getPlayers().find((p) => p.name === n[0]);
    if (what === "selftest") {
      const dim = pole(), s = LAND.meta.spawn, r = { selftest: true, built, of: REGIONS.length, building, blocks: BLOCKS.length, storm: storm() };
      loadArea("nordpol_test", { dimension: dim, from: { x: -16, y: 0, z: 64 }, to: { x: 15, y: 0, z: 95 } });
      for (let waited = 0; waited < 100 && !dim.getBlock({ x: s.x, y: s.y, z: s.z }); waited += 4) await system.waitTicks(4);
      try { r.biome = dim.getBiome({ x: s.x, y: s.y, z: s.z })?.id; } catch (e) { r.biome = "?" + errText(e); }
      r.ground = dim.getBlock({ x: s.x, y: s.y - 1, z: s.z })?.typeId;
      r.above = dim.getBlock({ x: s.x, y: s.y, z: s.z })?.typeId;
      r.post = dim.getBlock({ x: PLACES.pole.x, y: G + 1, z: PLACES.pole.z })?.typeId;
      permutations(); r.unknown = [...new Set(unknown)];
      r.elves = dim.getEntities({ type: ELF }).length;
      r.wild = dim.getEntities({ tags: [MARK] }).length;
      try { world.tickingAreaManager.removeTickingArea("nordpol_test"); } catch { /* fine */ }
      return log(r);
    }
    if (what === "rebuild") {
      if (building) return log({ rebuild: "busy" });
      world.setDynamicProperty("np:built", JSON.stringify({ v: GEN_VERSION, done: 0, clean: true }));
      return build();
    }
    if (what === "reset") { // the portal's tab "Welt"
      if (!["story", "world", "all"].includes(n[0])) return log({ reset: "unknown" });
      if (building) return log({ reset: "busy" });
      const anew = n[0] !== "story";
      if (anew) {
        for (const p of here()) { try { travelHome(p); p.sendMessage("§7Der Nordpol wird neu errichtet. Du bist wieder dort, wo du aufgebrochen bist."); } catch (e) { log({ error: errText(e), where: "reset" }); } }
      }
      if (n[0] !== "world") { story = { ...START }; world.setDynamicProperty("np:story", JSON.stringify(story)); }
      world.sendMessage(anew ? "§bDer Nordpol wird neu errichtet. §7Betreten kann man ihn gleich wieder, ganz fertig ist er in ein paar Minuten." : "§bAm Nordpol beginnt alles von vorn.");
      log({ reset: n[0] });
      if (!anew) return;
      world.setDynamicProperty("np:built", JSON.stringify({ v: GEN_VERSION, done: 0, clean: true }));
      return build();
    }
    if (what === "go") { const p = player(); return p ? travelIn(p) : log({ go: "no such player" }); }
    if (what === "tp" && n.length === 4) {
      const p = player();
      if (!p) return log({ tp: "no such player" });
      const [x, y, z] = n.slice(1).map(Number);
      loadArea("nordpol_tp", { dimension: pole(), from: { x: x - 16, y: 0, z: z - 16 }, to: { x: x + 16, y: 0, z: z + 16 } });
      await system.waitTicks(40);
      if (p.dimension.id !== DIM) { const l = p.location; p.setDynamicProperty("np:return", JSON.stringify({ d: p.dimension.id, x: l.x, y: l.y, z: l.z })); }
      p.teleport({ x: x + 0.5, y, z: z + 0.5 }, { dimension: pole() });
      try { world.tickingAreaManager.removeTickingArea("nordpol_tp"); } catch { /* fine */ }
      return log({ tp: [x, y, z] });
    }
    if (what === "fauna") {
      if (n[0] === "on" || n[0] === "off") world.setDynamicProperty("np:fauna_off", n[0] === "off");
      if (n[0] === "clear") { let gone = 0; for (const e of pole().getEntities({ tags: [MARK] })) { e.remove(); gone++; } return log({ fauna: "cleared", gone }); }
      const loaded = {};
      for (const e of pole().getEntities({ tags: [MARK] })) loaded[e.typeId] = (loaded[e.typeId] ?? 0) + 1;
      return log({ fauna: "census", off: faunaOff(), loaded });
    }
  } catch (e) { log({ error: errText(e), where: what }); }
});

void WORLD_RADIUS;
system.run(() => { console.warn(`${TAG} {"v":1,"started":true}`); build(); });
