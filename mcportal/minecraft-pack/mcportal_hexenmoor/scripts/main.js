// Hexenmoor (M34) - a fourth own dimension: a moor in the dusk with the hut of the head witch in its middle.
//
// Reports to the server log:
//   [mcportal-hexenmoor] {"v":1,...}
// console.warn on purpose: the server runs with content-log-level=warning.
// Uses only the stable API (@minecraft/server) - no experiments in the world.
//
// The dimension mcfs:hexenmoor comes from dimensions/hexenmoor.json and is empty ("void"). plan.js plans the land
// (moor, lake, boardwalk, the places around) and hut.js the hut; this script places all of it once, region by region,
// in the background.
// The way in is brewed: seven steps at the brewing stand end in the Hexenflug-Trank (recipes/brew_*.json); drinking it
// takes its owner to the witches' ring. The cauldron there leads home. The five brews on the way are potions of their
// own: brews.js says what they do, this script gives the effects and paints the particles.
// Who lives in the moor: fauna.js (the wild ones) and quest.js (the witches and everybody with a fixed place).
// The story - four trials for everybody, the flight for each one, broom and hat - is played by quest.js (rules: tasks.js).
import {
  system, world, BlockPermutation, BlockVolume, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, ItemStack, Player,
} from "@minecraft/server";
import { BLOCKS, G, PLACES, REGION, WORLD_RADIUS, makeWorld, nearWay, regionJob, regions, placeAt } from "./plan.js";
import { startQuest } from "./quest.js";
import { startFauna } from "./fauna.js";
import { BREWS, CHAIN, TRAVEL, activeBrew, brewByKey, recipeText } from "./brews.js";

const TAG = "[mcportal-hexenmoor]";
const DIM = "mcfs:hexenmoor";
const GEN_VERSION = 8;             // raise when plan.js changes what an existing world would get
const FALL_Y = 30;                 // below the land the player is put back
const READY_AFTER = 8;             // the regions from the witches' ring to the hut must stand before anyone may travel
const BATCH = 1500;                // boxes per tick
const SLICE_MS = 12;               // how long painting may take per tick
const FALLBACK = "minecraft:mud";

const log = (obj) => console.warn(`${TAG} ${JSON.stringify({ v: 1, ...obj })}`);
const errText = (e) => String(e?.message ?? e).slice(0, 200);
const moor = () => world.getDimension(DIM);
const LAND = makeWorld(), REGIONS = regions(LAND);
const state = () => quest.look();  // which runes glow (the story is started further down, when all it needs exists)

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

// ---- building the land -------------------------------------------------------------------------------------------------

let built = 0, building = false;
const unknown = [];

function permutations() {
  return BLOCKS.map((entry) => {
    const [ids, states] = entry.split("|");
    for (const id of ids.split(";")) { // a block may be known under an older name
      try { return states ? BlockPermutation.resolve(id, JSON.parse(states)) : BlockPermutation.resolve(id); } catch { /* try the next name */ }
    }
    unknown.push(entry);
    return BlockPermutation.resolve(FALLBACK);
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
    const saved = JSON.parse(world.getDynamicProperty("hm:built") ?? "null");
    built = saved?.v === GEN_VERSION ? saved.done : 0;
    if (built >= REGIONS.length) return;
    // An older plan built this world: empty every region first. That also removes what players built there - so
    // GEN_VERSION only changes while the pack is in development.
    const clean = !!saved && (saved.v !== GEN_VERSION || saved.clean === true);
    const dim = moor(), perms = permutations(), areas = world.tickingAreaManager, t0 = Date.now(), held = [];
    let attempt = 0, boxes = 0;
    log({ build: "start", from: built, of: REGIONS.length, clean });
    while (built < REGIONS.length) {
      const [rx, rz] = REGIONS[built], id = `hexenmoor_b${attempt++}`;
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
      world.setDynamicProperty("hm:built", JSON.stringify({ v: GEN_VERSION, done: built, clean: clean && built < REGIONS.length }));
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

// ---- particles -----------------------------------------------------------------------------------------------------------
// They are drawn by the players' devices; the server only says where. Every shape is a handful of points per tick.

function spark(dim, id, x, y, z) { try { dim.spawnParticle(id, { x, y, z }); return true; } catch { return false; } }
function cloud(dim, id, at, n, rx, ry = rx) {
  for (let i = 0; i < n; i++) if (!spark(dim, id, at.x + (Math.random() - 0.5) * 2 * rx, at.y + Math.random() * ry, at.z + (Math.random() - 0.5) * 2 * rx)) return;
}
/** Runs fn(step) once a tick for `ticks` ticks; stops when the player is gone. */
function animate(player, ticks, fn) {
  let step = 0;
  const run = system.runInterval(() => {
    try { if (!player.isValid || step >= ticks) return system.clearRun(run); fn(step++); } catch { system.clearRun(run); }
  }, 1);
}
/** A helix winding up around the player. */
function helix(player, id, ticks, { radius = 0.9, height = 2.4, turns = 3, strands = 2 } = {}) {
  animate(player, ticks, (s) => {
    const l = player.location, t = s / ticks;
    for (let k = 0; k < strands; k++) {
      const a = t * turns * Math.PI * 2 + k * Math.PI * 2 / strands;
      spark(player.dimension, id, l.x + radius * Math.cos(a), l.y + 0.1 + t * height, l.z + radius * Math.sin(a));
    }
  });
}
/** A ring on the ground that grows outwards. */
function ringOut(player, id, ticks, reach, points = 18) {
  animate(player, ticks, (s) => {
    const l = player.location, r = 0.4 + reach * s / ticks;
    for (let k = 0; k < points; k++) { const a = k * Math.PI * 2 / points + s * 0.3; spark(player.dimension, id, l.x + r * Math.cos(a), l.y + 0.15, l.z + r * Math.sin(a)); }
  });
}
/** A pillar of light from the feet into the sky - other players see it from far away. */
function pillar(player, ticks, height) {
  const at = { ...player.location }, dim = player.dimension;
  animate(player, ticks, (s) => {
    const topNow = Math.min(height, 6 + s * 4);
    for (let k = 0; k < 14; k++) { const y = Math.random() * topNow; spark(dim, "mcfs:hm_beam", at.x + (Math.random() - 0.5) * 0.5, at.y + y, at.z + (Math.random() - 0.5) * 0.5); }
    for (let k = 0; k < 4; k++) { const a = Math.random() * Math.PI * 2; spark(dim, "mcfs:hm_gold", at.x + 1.2 * Math.cos(a), at.y + Math.random() * 3, at.z + 1.2 * Math.sin(a)); }
  });
}

// ---- the brews -----------------------------------------------------------------------------------------------------------
// Player property hm:brew = {key, until}: which brew works and until when (clock time, so it survives a restart as
// the effects of the game do).

const active = new Map(); // player id -> {key, until}
function activeOf(player) {
  if (!active.has(player.id)) active.set(player.id, activeBrew(player.getDynamicProperty("hm:brew"), Date.now()));
  const a = active.get(player.id);
  if (a && a.until <= Date.now()) { active.set(player.id, null); player.setDynamicProperty("hm:brew", undefined); return null; }
  return a;
}
function entrance(player, key) { // what one sees in the moment of drinking
  const dim = player.dimension, l = player.location;
  if (key === "modrig") { ringOut(player, "mcfs:hm_spore", 30, 3.2); helix(player, "mcfs:hm_spore", 40, { turns: 2, radius: 1.1 }); player.playSound("dig.moss", { volume: 1, pitch: 0.7 }); }
  if (key === "dorn") { helix(player, "mcfs:hm_thorn", 36, { turns: 4, strands: 3, radius: 0.8 }); ringOut(player, "mcfs:hm_thorn", 14, 2.2, 14); player.playSound("block.sweet_berry_bush.hurt", { volume: 1, pitch: 0.8 }); }
  if (key === "bitter") { animate(player, 30, () => cloud(dim, "mcfs:hm_ember", { x: player.location.x, y: player.location.y + 0.8, z: player.location.z }, 6, 0.7, 0.8)); ringOut(player, "mcfs:hm_ember", 20, 3, 14); player.playSound("fire.ignite", { volume: 1, pitch: 1.3 }); }
  if (key === "glimm") { helix(player, "mcfs:hm_ember", 44, { turns: 5, strands: 2, radius: 1.0, height: 3.2 }); cloud(dim, "mcfs:hm_firefly", { x: l.x, y: l.y + 0.5, z: l.z }, 30, 2.2, 2.5); player.playSound("mob.blaze.shoot", { volume: 0.5, pitch: 1.4 }); }
  if (key === "leucht") { pillar(player, 60, 56); ringOut(player, "mcfs:hm_gold", 30, 5, 24); player.playSound("beacon.activate", { volume: 1, pitch: 1.2 }); system.runTimeout(() => { try { player.playSound("random.levelup", { volume: 0.7, pitch: 0.8 }); } catch { /* gone */ } }, 30); }
}
function drink(player, brew) {
  const ticks = brew.minutes * 60 * 20;
  for (const [id, amplifier] of brew.effects) {
    try { player.addEffect(id, ticks, { amplifier, showParticles: false }); } catch (e) { log({ error: errText(e), where: "effect", effect: id }); }
  }
  if (brew.fed) { try { player.addEffect("saturation", 10, { amplifier: 1, showParticles: false }); } catch { /* fine */ } }
  const a = { key: brew.key, until: Date.now() + brew.minutes * 60000 };
  active.set(player.id, a);
  player.setDynamicProperty("hm:brew", JSON.stringify(a));
  player.sendMessage(brew.say);
  entrance(player, brew.key);
  quest.sipped(player, brew.key);
  log({ brew: brew.key, player: player.name });
}
world.afterEvents.itemCompleteUse.subscribe((ev) => {
  try {
    const player = ev.source, id = ev.itemStack?.typeId;
    if (!(player instanceof Player) || !id) return;
    if (id === TRAVEL) return flight(player);
    if (BREWS[id]) drink(player, BREWS[id]);
  } catch (e) { log({ error: errText(e), where: "drink" }); }
});

// Every half second: what surrounds a player whose brew still works.
let beat = 0;
system.runInterval(() => {
  beat++;
  for (const p of world.getPlayers()) {
    try {
      const a = activeOf(p);
      if (!a) continue;
      const l = p.location, dim = p.dimension, v = p.getVelocity(), moving = Math.hypot(v.x, v.z) > 0.06;
      if (a.key === "modrig") cloud(dim, "mcfs:hm_spore", { x: l.x, y: l.y + 0.3, z: l.z }, 2, 0.7, 1.6);
      if (a.key === "dorn") for (let k = 0; k < 2; k++) { const ang = beat * 0.9 + k * Math.PI; spark(dim, "mcfs:hm_thorn", l.x + 0.7 * Math.cos(ang), l.y + 0.4 + ((beat + k * 3) % 6) * 0.25, l.z + 0.7 * Math.sin(ang)); }
      if (a.key === "bitter") cloud(dim, "mcfs:hm_ember", { x: l.x, y: l.y + (moving ? 0.05 : 0.9), z: l.z }, moving ? 4 : 1, moving ? 0.3 : 0.5, 0.3);
      if (a.key === "glimm") for (let k = 0; k < 3; k++) { const ang = Math.random() * Math.PI * 2; spark(dim, "mcfs:hm_firefly", l.x + 1.2 * Math.cos(ang), l.y + 1.3 + Math.random() * 0.9, l.z + 1.2 * Math.sin(ang)); }
      if (a.key === "leucht") { cloud(dim, "mcfs:hm_gold", { x: l.x, y: l.y + 0.2, z: l.z }, 2, 0.6, 1.8); if (!p.isOnGround) cloud(dim, "mcfs:hm_gold", { x: l.x, y: l.y - 0.2, z: l.z }, 6, 0.25, 0.3); }
    } catch (e) { log({ error: errText(e), where: "aura" }); }
  }
}, 10);
// Thorn skin: who hits the drinker in close combat is stung.
world.afterEvents.entityHurt.subscribe((ev) => {
  try {
    const victim = ev.hurtEntity, attacker = ev.damageSource?.damagingEntity;
    if (!(victim instanceof Player) || !attacker || attacker.id === victim.id || ev.damageSource.cause !== "entityAttack") return;
    const a = activeOf(victim), brew = a && brewByKey(a.key);
    if (!brew?.thorns || !attacker.isValid) return;
    attacker.applyDamage(brew.thorns, { cause: "thorns", damagingEntity: victim });
    const l = victim.location;
    for (let k = 0; k < 16; k++) { const ang = k * Math.PI / 8; spark(victim.dimension, "mcfs:hm_thorn", l.x + 1.1 * Math.cos(ang), l.y + 1, l.z + 1.1 * Math.sin(ang)); }
  } catch (e) { log({ error: errText(e), where: "thorns" }); }
});
world.afterEvents.entityDie.subscribe((ev) => { // death ends the game's effects, so it ends the brew
  try { if (ev.deadEntity instanceof Player) { active.set(ev.deadEntity.id, null); ev.deadEntity.setDynamicProperty("hm:brew", undefined); } } catch { /* gone */ }
});
world.afterEvents.playerLeave?.subscribe((ev) => { active.delete(ev.playerId); });

// ---- travel: the Hexenflug-Trank in, the cauldron home -------------------------------------------------------------------

const ready = () => built >= Math.min(READY_AFTER, REGIONS.length);
const percent = () => Math.floor(built * 100 / REGIONS.length);
const here = () => world.getPlayers().filter((p) => p.dimension.id === DIM);
const spawnPoint = () => ({ x: LAND.meta.spawn.x + 0.5, y: LAND.meta.spawn.y, z: LAND.meta.spawn.z + 0.5 });

async function travelIn(player) {
  if (player.dimension.id !== DIM) {
    const l = player.location;
    player.setDynamicProperty("hm:return", JSON.stringify({ d: player.dimension.id, x: l.x, y: l.y, z: l.z }));
  }
  const s = spawnPoint(), at = { x: Math.floor(s.x), y: s.y - 1, z: Math.floor(s.z) };
  loadArea("hexenmoor_start", { dimension: moor(), from: { x: -16, y: 0, z: 136 }, to: { x: 15, y: 0, z: 167 } });
  for (let waited = 0; waited < 60 && !moor().getBlock(at); waited += 4) await system.waitTicks(4);
  player.teleport(s, { dimension: moor(), facingLocation: { x: PLACES.hut.x + 0.5, y: s.y + 30, z: PLACES.hut.z + 0.5 } });
  try { player.removeEffect("levitation"); } catch { /* had none */ }
  player.playSound("portal.travel", { volume: 0.4 });
  player.sendMessage("§dDas Hexenmoor. §7Du stehst im Hexenring. Der Steg mit den blauen Laternen führt zum Schwarzen See – dort draußen, auf Wurzelbeinen, wohnt die Oberhexe. Der Kessel hinter dir bringt dich heim.");
  if (built < REGIONS.length) player.sendMessage(`§7Weiter draußen wächst das Moor noch (${percent()} %).`);
  if (!quest.cleared()) player.sendMessage("§7Wer Hexenlehrling werden will, fragt oben auf der Plattform der Hütte §dKatzenmutter Mau§7.");
  system.runTimeout(() => { try { if (player.isValid) ringOut(player, "mcfs:hm_violet", 24, 4, 20); } catch { /* gone */ } }, 10);
  log({ travel: "in", player: player.name });
}
function travelHome(player) {
  let back = null;
  try { back = JSON.parse(player.getDynamicProperty("hm:return") ?? "null"); } catch { /* use spawn */ }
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

const flying = new Map(); // player id -> tick until which a journey is under way
/** The potion was drunk: three seconds of violet haze, then the journey. In the moor it leads home. */
function flight(player) {
  if ((flying.get(player.id) ?? 0) > system.currentTick) return;
  if (player.dimension.id !== DIM && !ready()) { // not yet there to travel to: the potion is not lost
    build();
    try { player.getComponent("inventory").container.addItem(new ItemStack(TRAVEL, 1)); } catch (e) { log({ error: errText(e), where: "give back" }); }
    return player.sendMessage(`§7Das Hexenmoor entsteht gerade (${percent()} %). Dein Trank ist wieder in der Flasche – versuch es gleich noch einmal.`);
  }
  flying.set(player.id, system.currentTick + 80);
  helix(player, "mcfs:hm_violet", 60, { turns: 5, strands: 3, radius: 1.1, height: 3 });
  animate(player, 60, (s) => { if (s % 3 === 0) cloud(player.dimension, "mcfs:hm_green", player.location, 3, 1.4, 0.4); });
  try { player.addEffect("levitation", 60, { amplifier: 0, showParticles: false }); player.addEffect("slow_falling", 120, { showParticles: false }); } catch { /* fine */ }
  player.playSound("mob.witch.celebrate", { volume: 1, pitch: 0.8 });
  system.runTimeout(() => {
    try {
      if (!player.isValid) return;
      if (player.dimension.id === DIM) travelHome(player);
      else travelIn(player).catch((e) => log({ error: errText(e), where: "flight" }));
    } catch (e) { log({ error: errText(e), where: "flight" }); }
  }, 60);
}

// The cauldron in the witches' ring: use it, or step into it.
const isHomeCauldron = (l) => Math.floor(l.x) === LAND.meta.cauldron.x && Math.floor(l.y) === LAND.meta.cauldron.y && Math.floor(l.z) === LAND.meta.cauldron.z;
const leaving = new Map();
function leave(player) {
  if ((leaving.get(player.id) ?? 0) > system.currentTick) return;
  leaving.set(player.id, system.currentTick + 60);
  helix(player, "mcfs:hm_green", 20, { turns: 2, radius: 0.8 });
  system.runTimeout(() => { try { if (player.isValid && player.dimension.id === DIM) travelHome(player); } catch (e) { log({ error: errText(e), where: "cauldron" }); } }, 20);
}
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  try {
    if (ev.player.dimension.id !== DIM || !isHomeCauldron(ev.block.location)) return;
    ev.cancel = true;
    const player = ev.player;
    system.run(() => leave(player));
  } catch { /* not ours */ }
});

// ---- the story and who lives here -----------------------------------------------------------------------------------------
const quest = startQuest({ log, errText, moor, here, DIM, LAND, ready, loadArea, place, permutations, spark, cloud, travelIn, travelHome });
const fauna = startFauna({ world, system, log, errText, moor, here, ready, placeAt, nearWay, G, WORLD_RADIUS, cloud });

const spoke = new Map(); // player id -> tick of the last word (one click sends several events)
world.afterEvents.playerInteractWithEntity?.subscribe((ev) => {
  try {
    const who = quest.whoIs(ev.target);
    if (!who) return;
    if ((spoke.get(ev.player.id) ?? 0) > system.currentTick) return;
    spoke.set(ev.player.id, system.currentTick + 30);
    if (who === "hexe") ev.player.sendMessage("§dHexe§7: Hihihi."); else quest.talk(ev.player, who);
    ev.player.playSound("mob.witch.ambient", { volume: 0.7, pitch: who === "griselda" ? 0.6 : 1.1 });
  } catch (e) { log({ error: errText(e), where: "talk" }); }
});

function isOperator(player) {
  try {
    const level = player.playerPermissionLevel;
    if (typeof level === "number") return level >= 2;
    if (typeof level === "string") return level !== "Visitor" && level !== "Member";
  } catch { /* not in this API version */ }
  return true;
}
const HOWTO = () => `${recipeText()}\n§7Trink ihn, und du stehst im Hexenmoor. Der Kessel im Hexenring bringt dich zurück.`;
async function handle(player, what) {
  if (what === "" || what === "hin") {
    if (!isOperator(player)) return player.sendMessage(HOWTO());
    if (!ready()) { build(); return player.sendMessage(`§7Das Hexenmoor entsteht gerade (${percent()} %).`); }
    return travelIn(player);
  }
  if (what === "rezept" || what === "trank") return player.sendMessage(HOWTO());
  if (what === "heim" || what === "home") return travelHome(player);
  if (what === "info") {
    const l = player.location, there = player.dimension.id === DIM, a = activeOf(player);
    return player.sendMessage(`§dHexenmoor §7– ${there ? `du bist hier: §f${placeAt(l.x, l.z) ?? "Im Moor"}` : "du bist nicht dort"}`
      + (a ? `\n§7In dir wirkt: §f${brewByKey(a.key).name} §7(noch ${Math.ceil((a.until - Date.now()) / 60000)} min)` : "")
      + `\n§8X ${Math.floor(l.x)} Y ${Math.floor(l.y)} Z ${Math.floor(l.z)} · gebaut ${built}/${REGIONS.length}`);
  }
  player.sendMessage("§7/hexenmoor §frezept §7(so kommst du hin) | §fheim §7| §finfo");
}
system.beforeEvents.startup.subscribe((ev) => {
  ev.customCommandRegistry.registerCommand({
    name: "mcfs:hexenmoor",
    description: "Hexenmoor: /hexenmoor rezept | heim | info",
    permissionLevel: CommandPermissionLevel.Any,
    optionalParameters: [{ name: "befehl", type: CustomCommandParamType.String }],
  }, (origin, what) => {
    const player = origin.sourceEntity;
    if (!(player instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Nur für Spieler." };
    system.run(() => handle(player, String(what ?? "").toLowerCase()).catch((e) => {
      player.sendMessage(`§cHexenmoor: ${errText(e)}`);
      log({ error: errText(e), cmd: what ?? "" });
    }));
    return { status: CustomCommandStatus.Success };
  });
});

// ---- the air of the moor, and never losing a player over the edge ----------------------------------------------------------
// Once a second for everybody who is there: fireflies around them, steam over the great cauldron and the chimney when
// they are near the hut, the name of a place when they enter it, and the cauldron home when they step into it.

const safe = new Map();  // player id -> last place on solid ground
const where = new Map(); // player id -> name of the place they are at
const HUT = LAND.meta.hut;
system.runInterval(() => {
  const seen = new Set();
  for (const p of world.getPlayers()) {
    seen.add(p.id);
    try {
      if (p.dimension.id !== DIM) { where.delete(p.id); continue; }
      const l = p.location, dim = p.dimension;
      if (p.isOnGround && l.y > FALL_Y + 10) safe.set(p.id, { x: l.x, y: l.y + 0.2, z: l.z });
      if (isHomeCauldron({ x: l.x, y: l.y - 0.2, z: l.z }) || isHomeCauldron(l)) leave(p);
      for (let k = 0; k < 5; k++) spark(dim, "mcfs:hm_firefly", l.x + (Math.random() - 0.5) * 22, l.y + 0.5 + Math.random() * 3.5, l.z + (Math.random() - 0.5) * 22);
      if (l.y < G + 12) for (let k = 0, n = quest.cleared() ? 2 : 7; k < n; k++) { // veils of mist over the ground; fewer once there is an apprentice
        const a = Math.random() * Math.PI * 2, d = 4 + Math.random() * 22;
        spark(dim, "mcfs:hm_mist", l.x + d * Math.cos(a), G + 0.4 + Math.random() * 4.6, l.z + d * Math.sin(a));
      }
      const dh = Math.hypot(l.x - PLACES.hut.x, l.z - PLACES.hut.z);
      if (dh < 90) { // the brew bubbles and steams, the chimney smokes green, the lantern at the tip of the hat glitters
        cloud(dim, "mcfs:hm_green", HUT.cauldron, 8, 5, 1.5);
        for (let k = 0; k < 3; k++) spark(dim, "mcfs:hm_green", HUT.cauldron.x + 9.5, G + 1 + Math.random() * 11, HUT.cauldron.z + 0.5); // the spout drips into the lake
        for (let k = 0; k < 4; k++) { const t = Math.random() * 16; spark(dim, k ? "mcfs:hm_gold" : "mcfs:hm_violet", HUT.lens.x + (Math.random() - 0.5) * 0.8, HUT.lens.y + t, HUT.lens.z + t); } // the telescope looks at the stars
        cloud(dim, "mcfs:hm_green", { x: HUT.cauldron.x, y: HUT.cauldron.y + 9, z: HUT.cauldron.z }, 3, 2.5, 2);
        cloud(dim, "mcfs:hm_green", HUT.chimney, 4, 0.6, 1);
        cloud(dim, "mcfs:hm_violet", HUT.tip, 2, 0.4, 0.5);
      }
      const name = placeAt(l.x, l.z);
      if (where.get(p.id) !== name) {
        where.set(p.id, name);
        if (name) p.onScreenDisplay.setTitle(`§d${name}`, { fadeInDuration: 10, stayDuration: 50, fadeOutDuration: 20 });
      }
    } catch (e) { log({ error: errText(e), where: "air" }); }
  }
  for (const id of safe.keys()) if (!seen.has(id)) { safe.delete(id); where.delete(id); }
}, 20);

system.runInterval(() => {
  for (const p of world.getPlayers()) {
    if (p.dimension.id !== DIM || p.location.y >= FALL_Y) continue;
    try {
      p.teleport(safe.get(p.id) ?? spawnPoint(), { dimension: moor() });
      p.addEffect("slow_falling", 60, { showParticles: false });
      p.sendMessage("§7Hinter der Dornenhecke endet die Welt. Der Nebel hat dich dorthin zurückgetragen, wo du zuletzt festen Boden hattest.");
      log({ caught: p.name });
    } catch (e) { log({ error: errText(e), where: "fall" }); }
  }
}, 10);

// Everybody is told once how the way to the moor works (player property hm:told).
world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn) return;
  const player = ev.player;
  active.delete(player.id);
  system.runTimeout(() => {
    try {
      if (!player.isValid || player.getDynamicProperty("hm:told")) return;
      player.setDynamicProperty("hm:told", 1);
      player.sendMessage(`§dNeu: das Hexenmoor. §7Irgendwo hinter dem Nebel wohnt die Oberhexe aller Hexen. Hin kommt nur, wer ihren Trank braut.\n${recipeText()}\n§8/hexenmoor rezept zeigt das noch einmal.`);
    } catch (e) { log({ error: errText(e), where: "told" }); }
  }, 420);
});

// ---- for the admin at the console ------------------------------------------------------------------------------------
//   scriptevent mcfs:hexenmoor selftest                  the ground at the ring, the numbers of the plan, what the server knows
//   scriptevent mcfs:hexenmoor rebuild                   empty and place all regions again (after a change of the plan)
//   scriptevent mcfs:hexenmoor go <player>               take a player to the moor (as the potion does)
//   scriptevent mcfs:hexenmoor tp <player> <x> <y> <z>   put a player somewhere in the moor (for looking at it)
//   scriptevent mcfs:hexenmoor reset story|world|all     story: the trials from the beginning; world: the land anew (the portal's tab "Welt")
//   scriptevent mcfs:hexenmoor story [<player>] trial kraut|katzen|lichter|sud | rings <n> | finale | talk <witch> | give besen|uebung|hut | wear | ride
//   scriptevent mcfs:hexenmoor fauna [on|off|clear]      the wild ones: how many are loaded / fill up or leave alone / remove
//   scriptevent mcfs:hexenmoor foes on|off               hostile ones in the moor (the portal's switch "Gegner im Moor")
//   scriptevent mcfs:hexenmoor summon <player> <type>    put one creature in front of a player (for looking at it)
//   scriptevent mcfs:hexenmoor brewtest                  runs the whole chain in a brewing stand in the moor and reports
//   scriptevent mcfs:hexenmoor brew <player> <key>       lets a brew work as if it had been drunk (modrig|dorn|bitter|glimm|leucht|flug)

/** Brews the chain in a real brewing stand: proves that the stand takes the brews as input and gives them as output. */
async function brewTest() {
  const dim = moor(), at = { x: 5, y: G + 1, z: 160 }, steps = [];
  loadArea("hexenmoor_brew", { dimension: dim, from: { x: 0, y: 0, z: 144 }, to: { x: 15, y: 0, z: 175 } });
  for (let waited = 0; waited < 200 && !dim.getBlock(at); waited += 4) await system.waitTicks(4);
  dim.runCommand(`setblock ${at.x} ${at.y} ${at.z} brewing_stand`);
  await system.waitTicks(10);
  const box = () => dim.getBlock(at).getComponent("inventory").container;
  box().setItem(4, new ItemStack("minecraft:blaze_powder", 8));
  for (const slot of [1, 2, 3]) dim.runCommand(`replaceitem block ${at.x} ${at.y} ${at.z} slot.container ${slot} potion 1 0`); // water bottles
  let ok = true;
  for (const step of CHAIN) {
    box().setItem(0, new ItemStack(step.reagent, 1));
    let got = [];
    for (let waited = 0; waited < 700; waited += 20) { // one step takes twenty seconds
      await system.waitTicks(20);
      got = [1, 2, 3].map((s) => box().getItem(s)?.typeId ?? null);
      if (!box().getItem(0)) break;
    }
    const done = got.every((id) => id === step.out) && !box().getItem(0);
    steps.push({ add: step.reagent.replace("minecraft:", ""), want: step.out, got, ok: done });
    if (!done) { ok = false; break; }
  }
  dim.runCommand(`setblock ${at.x} ${at.y} ${at.z} air`);
  try { world.tickingAreaManager.removeTickingArea("hexenmoor_brew"); } catch { /* fine */ }
  log({ brewtest: ok ? "ok" : "failed", steps });
}

system.afterEvents.scriptEventReceive.subscribe(async (ev) => {
  if (ev.id !== "mcfs:hexenmoor") return;
  const [what, ...n] = ev.message.split(" ");
  try {
    const player = () => world.getPlayers().find((p) => p.name === n[0]);
    if (what === "selftest") {
      const dim = moor(), s = LAND.meta.spawn, c = LAND.meta.cauldron, r = { selftest: true, built, of: REGIONS.length, building, blocks: BLOCKS.length };
      loadArea("hexenmoor_test", { dimension: dim, from: { x: -16, y: 0, z: 136 }, to: { x: 15, y: 0, z: 167 } });
      for (let waited = 0; waited < 100 && !dim.getBlock({ x: s.x, y: s.y, z: s.z }); waited += 4) await system.waitTicks(4);
      try { r.biome = dim.getBiome({ x: s.x, y: s.y, z: s.z })?.id; } catch (e) { r.biome = "?" + errText(e); }
      r.ground = dim.getBlock({ x: s.x, y: s.y - 1, z: s.z })?.typeId;
      r.above = dim.getBlock({ x: s.x, y: s.y, z: s.z })?.typeId;
      r.cauldron = dim.getBlock(c)?.typeId;
      permutations(); r.unknown = [...new Set(unknown)];
      try { r.items = [TRAVEL, ...Object.keys(BREWS)].map((id) => new ItemStack(id, 1).typeId).length; } catch (e) { r.items = "?" + errText(e); }
      try { world.tickingAreaManager.removeTickingArea("hexenmoor_test"); } catch { /* fine */ }
      return log(r);
    }
    if (what === "rebuild") {
      if (building) return log({ rebuild: "busy" });
      world.setDynamicProperty("hm:built", JSON.stringify({ v: GEN_VERSION, done: 0, clean: true }));
      return build();
    }
    if (what === "reset") { // the portal's tab "Welt"
      if (!["story", "world", "all"].includes(n[0])) return log({ reset: "unknown" });
      if (building) return log({ reset: "busy" });
      log({ reset: n[0] });
      if (n[0] !== "world") quest.reset(n[0] === "story"); // with a new land the building itself paints the beginning
      if (n[0] === "story") return world.sendMessage("§dIm Hexenmoor beginnt die Hexenprüfung von vorn. §7Besen und Hüte bleiben bei ihren Besitzern.");
      for (const p of here()) { try { travelHome(p); p.sendMessage("§7Das Hexenmoor wird neu errichtet. Du bist wieder dort, wo du aufgebrochen bist."); } catch (e) { log({ error: errText(e), where: "reset" }); } }
      world.sendMessage("§dDas Hexenmoor wird neu errichtet. §7Betreten kann man es gleich wieder, ganz fertig ist es in ein paar Minuten.");
      world.setDynamicProperty("hm:built", JSON.stringify({ v: GEN_VERSION, done: 0, clean: true }));
      return build();
    }
    if (what === "story") {
      const p = player();
      return log({ admin: (p ? n[1] : n[0]) ?? "story", ...quest.admin(p ? n[1] : n[0], n.slice(p ? 2 : 1), p) });
    }
    if (what === "fauna") {
      if (n[0] === "on" || n[0] === "off") world.setDynamicProperty("hm:fauna_off", n[0] === "off");
      if (n[0] === "clear") return log({ fauna: "cleared", gone: fauna.clear() });
      if (n[0] === "now") fauna.tend();
      return log({ fauna: "census", ...fauna.census() });
    }
    if (what === "foes") {
      if (n[0] !== "on" && n[0] !== "off") return log({ foes: "unknown" });
      world.setDynamicProperty("hm:foes_off", n[0] === "off");
      const gone = n[0] === "off" ? fauna.clear(true) : 0;
      world.sendMessage(n[0] === "off" ? "§dIm Hexenmoor lauern keine Gegner mehr." : "§dIm Hexenmoor lauern abseits der Wege wieder Gegner.");
      return log({ foes: n[0], gone });
    }
    if (what === "summon") {
      const p = player();
      if (!p) return log({ summon: "no such player" });
      const l = p.location, v = p.getViewDirection();
      const e = p.dimension.spawnEntity(n[1].includes(":") ? n[1] : `mcfs:${n[1]}`, { x: l.x + v.x * 3, y: l.y + 0.2, z: l.z + v.z * 3 });
      if (n[2]) e.triggerEvent(n[2]);
      e.addTag("hm_wild");
      return log({ summon: e.typeId });
    }
    if (what === "brewtest") return brewTest();
    if (what === "brew") {
      const p = player();
      if (!p) return log({ brew: "no such player" });
      if (n[1] === "flug") return flight(p);
      const brew = brewByKey(n[1]);
      return brew ? drink(p, brew) : log({ brew: "unknown", keys: Object.values(BREWS).map((b) => b.key) });
    }
    if (what === "go") { const p = player(); return p ? travelIn(p) : log({ go: "no such player" }); }
    if (what === "tp" && n.length === 4) {
      const p = player();
      if (!p) return log({ tp: "no such player" });
      const [x, y, z] = n.slice(1).map(Number);
      loadArea("hexenmoor_tp", { dimension: moor(), from: { x: x - 16, y: 0, z: z - 16 }, to: { x: x + 16, y: 0, z: z + 16 } });
      await system.waitTicks(40);
      if (p.dimension.id !== DIM) { const l = p.location; p.setDynamicProperty("hm:return", JSON.stringify({ d: p.dimension.id, x: l.x, y: l.y, z: l.z })); }
      p.teleport({ x: x + 0.5, y, z: z + 0.5 }, { dimension: moor() });
      try { world.tickingAreaManager.removeTickingArea("hexenmoor_tp"); } catch { /* fine */ }
      return log({ tp: [x, y, z] });
    }
  } catch (e) { log({ error: errText(e), where: what }); }
});

void WORLD_RADIUS;
system.run(() => { console.warn(`${TAG} {"v":1,"started":true}`); build(); });
