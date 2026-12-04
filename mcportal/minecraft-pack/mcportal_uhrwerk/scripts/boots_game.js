// The spring-work boots in the game (rules: boots.js).
//
// Nothing here runs all the time: the second jump starts from the event "jump key pressed", and only while somebody
// is in the air after such a jump a short watch runs that ends when they land.
import * as mc from "@minecraft/server";
import { BOOTS, TOLD, landed, press, push, softened } from "./boots.js";

const { system, world, EquipmentSlot, ItemStack } = mc;

const WAIT = 300; // ticks between "all quarters awake" and the line about the reward
const HOW = "Zieh sie an: Ein zweiter Druck auf die Sprungtaste in der Luft gibt dir noch einen Sprung (mit Elytra einen Schub beim Abheben), und Stürze tun nur halb so weh. Sie gehen nie kaputt.";
const LORE = ["§r§7Ein zweiter Sprung in der Luft", "§r§7Federn Stürze ab · gehen nie kaputt"];

export function startBoots({ log, errText }) {
  const used = new Set(); // ids of players who have spent their jump in the air
  const told = new Set(); // ids of players who are known to have been told about the reward (saves reading the property)
  let watch = null, debug = false;
  const track = new Map(); // debug only: where the jump in the air began and how high it went

  const worn = (player) => {
    try { const item = player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Feet); return item?.typeId === BOOTS ? item : undefined; } catch { return undefined; }
  };
  const wearing = (player) => !!worn(player);

  const stateOf = (player) => ({
    wearing: wearing(player), onGround: player.isOnGround, vy: player.getVelocity().y, used: used.has(player.id),
    gliding: player.isGliding, inWater: player.isInWater || player.isSwimming, flying: player.isFlying,
    riding: !!player.getComponent("minecraft:riding")?.entityRidingOn, climbing: player.isClimbing, sleeping: player.isSleeping,
  });

  function watchLanding() {
    if (watch !== null) return;
    watch = system.runInterval(() => {
      for (const id of used) {
        let p;
        try { p = world.getEntity(id); } catch { p = undefined; }
        try {
          if (debug && p?.isValid) { const t = track.get(id); if (t) { t.top = Math.max(t.top, p.location.y); t.n++; } }
          if (!p?.isValid || landed(stateOf(p))) {
            used.delete(id);
            const t = track.get(id);
            if (debug && t) { const l = p.location; log({ boots: "landed", rise: +(t.top - t.y).toFixed(2), far: +Math.hypot(l.x - t.x, l.z - t.z).toFixed(2), drop: +(t.y - l.y).toFixed(2), ticks: t.n * 2 }); track.delete(id); }
          }
        } catch { used.delete(id); }
      }
      if (!used.size) { system.clearRun(watch); watch = null; }
    }, 2);
  }

  function jump(player) {
    const s = stateOf(player), what = press(s);
    if (debug) log({ boots: "press", what, ...s, vy: Math.round(s.vy * 100) / 100 });
    if (debug) system.runTimeout(() => { try { log({ boots: "later", gliding: player.isGliding, onGround: player.isOnGround, vy: +player.getVelocity().y.toFixed(2) }); } catch { /* gone */ } }, 12);
    if (what === "ground") return void used.delete(player.id);
    if (what !== "air") return;
    const p = push(player.getViewDirection());
    used.add(player.id);
    watchLanding();
    if (debug) track.set(player.id, { x: player.location.x, y: player.location.y, z: player.location.z, top: player.location.y, n: 0 });
    // The fall is taken out first: the push is the same from a hop and from a long fall.
    let how = "impulse";
    try { player.applyImpulse({ x: p.x, y: p.up - s.vy, z: p.z }); } catch { how = "knockback"; player.applyKnockback({ x: p.x, z: p.z }, p.up - s.vy / 2); }
    if (debug) system.runTimeout(() => { try { const v = player.getVelocity(); log({ boots: "pushed", how, vx: +v.x.toFixed(2), vy: +v.y.toFixed(2), vz: +v.z.toFixed(2) }); } catch { /* gone */ } }, 1);
    const l = player.location, dim = player.dimension;
    try { dim.playSound("random.fizz", l, { volume: 0.5, pitch: 1.5 }); dim.playSound("piston.out", l, { volume: 0.35, pitch: 1.6 }); } catch { /* sound not known */ }
    try { for (let i = 0; i < 6; i++) dim.spawnParticle("minecraft:white_smoke_particle", { x: l.x + (Math.random() - 0.5) * 0.6, y: l.y + 0.1, z: l.z + (Math.random() - 0.5) * 0.6 }); } catch { /* not known */ }
  }

  try {
    world.afterEvents.playerButtonInput.subscribe((ev) => {
      if (ev.button !== mc.InputButton.Jump || ev.newButtonState !== mc.ButtonState.Pressed) return;
      try { jump(ev.player); } catch (e) { log({ error: errText(e), where: "boots jump" }); }
    }, { buttons: [mc.InputButton.Jump], state: mc.ButtonState.Pressed });
  } catch (e) { log({ error: errText(e), where: "boots subscribe" }); }

  // A fall in the boots hurts less: the harm is cut before it arrives (no enchantment, so no shimmer on the boots).
  try {
    world.beforeEvents.entityHurt.subscribe((ev) => {
      try {
        if (ev.damageSource?.cause !== "fall") return;
        const player = ev.hurtEntity;
        if (player?.typeId !== "minecraft:player" || !wearing(player)) return;
        const before = ev.damage;
        ev.damage = softened(before);
        if (debug) log({ boots: "fall", before, after: ev.damage, keys: Object.keys(Object.getPrototypeOf(ev)) });
      } catch (e) { log({ error: errText(e), where: "boots fall" }); }
    });
  } catch (e) { log({ error: errText(e), where: "boots subscribe fall" }); }

  const carries = (player) => {
    if (wearing(player)) return true;
    const inv = player.getComponent("inventory").container;
    for (let k = 0; k < inv.size; k++) if (inv.getItem(k)?.typeId === BOOTS) return true;
    return false;
  };

  /** The boots are fetched in the clock room of the tower: a use on the gear work in its middle (main.js). It gives
   *  them once the city is free (parts: how many of the six sit in the clock). Whoever carries a pair gets no second
   *  one; a lost pair is fetched again the same way. */
  function fetch(player, parts = 6) {
    if (parts < 6) return player.sendMessage(`§7Das Uhrwerk steht still. §f${parts} von 6 §7Uhrteilen sitzen in ihren Sockeln.`);
    if (carries(player)) return player.sendMessage("§7Deine Federwerk-Stiefel trägst du schon bei dir. Geht ein Paar verloren, bekommst du am Uhrwerk ein neues.");
    const item = new ItemStack(BOOTS, 1);
    item.keepOnDeath = true;
    item.setLore(LORE);
    const left = player.getComponent("inventory").container.addItem(item);
    if (left) player.dimension.spawnItem(left, player.location);
    try { for (let i = 0; i < 10; i++) player.dimension.spawnParticle("minecraft:totem_particle", { x: 0.5 + (Math.random() - 0.5) * 2, y: player.location.y + 1 + Math.random() * 2, z: 0.5 + (Math.random() - 0.5) * 2 }); } catch { /* not known */ }
    player.onScreenDisplay.setTitle("§6Federwerk-Stiefel", { subtitle: "§7Die Uhrwerkstadt dankt dir", fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20 });
    player.playSound("random.levelup", { volume: 0.8, pitch: 0.8 });
    player.sendMessage(`§6Die Federwerk-Stiefel gehören dir. §7${HOW}`);
    log({ boots: "fetched" });
  }

  /** Called for everybody who is in the city while all six quarters are awake: told once (TOLD) where the reward
   *  waits - a few seconds later, so it does not fall into the title of the last quarter waking up. */
  function hint(player) {
    const id = player.id;
    if (told.has(id)) return;
    told.add(id);
    if (player.getDynamicProperty(TOLD)) return;
    system.runTimeout(() => {
      try {
        if (player.isValid) {
          player.setDynamicProperty(TOLD, 1);
          return player.sendMessage("§6Die Große Uhr geht wieder, und die Stadt hat ein Geschenk für dich. §7Steig in den Großen Uhrturm, hinauf in die Uhrstube, zum Uhrwerk in der Mitte: Dort warten die §fFederwerk-Stiefel§7.");
        }
      } catch (e) { log({ error: errText(e), where: "boots hint" }); }
      told.delete(id); // gone in the meantime, or it failed: next time
    }, WAIT);
  }

  function probe() {
    const has = (o, k) => { try { return k in o; } catch { return false; } };
    const r = { boots: "probe" };
    r.after = ["playerButtonInput", "entityHurt", "playerInputModeChanged"].filter((k) => has(world.afterEvents, k));
    r.before = Object.keys(Object.getPrototypeOf(world.beforeEvents));
    r.enums = { InputButton: Object.keys(mc.InputButton ?? {}), ButtonState: Object.keys(mc.ButtonState ?? {}) };
    r.player = ["applyKnockback", "applyImpulse", "clearVelocity", "isOnGround", "isGliding", "isFlying", "isClimbing", "isInWater", "isFalling", "isJumping", "inputInfo"].filter((k) => has(mc.Player.prototype, k));
    try {
      const it = new ItemStack(BOOTS, 1);
      r.item = { id: it.typeId, comps: it.getComponents().map((c) => c.typeId), max: it.maxAmount };
    } catch (e) { r.item = "?" + errText(e); }
    log(r);
  }

  function admin(n) {
    if (n[0] === "probe") return probe();
    if (n[0] === "debug") { debug = !debug; return log({ boots: "debug", on: debug }); }
    const player = world.getPlayers().find((p) => p.name === n[0]);
    if (!player) return log({ boots: "no such player" });
    if (n[1] === "forget") { player.setDynamicProperty(TOLD, undefined); told.delete(player.id); return log({ boots: "forgotten" }); }
    if (n[1] === "state") return log({ boots: "state", told: !!player.getDynamicProperty(TOLD), carries: carries(player), ...stateOf(player) });
    if (n[1] === "wear") { // a right click cannot be sent from outside the game
      player.getComponent("minecraft:equippable").setEquipment(EquipmentSlot.Feet, new ItemStack(n[2] ?? BOOTS, 1));
      return log({ boots: "worn" });
    }
    if (n[1] === "fetch") return fetch(player, Number(n[2] ?? 6)); // what a use on the gear work in the tower does (with so many parts set)
    if (n[1] === "strip") { // takes every pair away again (the boots are unknown to the commands give and clear)
      const inv = player.getComponent("inventory").container;
      let gone = wearing(player) ? 1 : 0;
      if (gone) player.getComponent("minecraft:equippable").setEquipment(EquipmentSlot.Feet, undefined);
      for (let k = 0; k < inv.size; k++) if (inv.getItem(k)?.typeId === BOOTS) { inv.setItem(k, undefined); gone++; }
      return log({ boots: "stripped", gone });
    }
    log({ boots: "unknown" });
  }

  return { fetch, hint, admin };
}
