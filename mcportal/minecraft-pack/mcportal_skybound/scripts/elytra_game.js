// The rainbow elytra in the game: swaps the crafted item for a marked real elytra, keeps it from wearing out, and
// lets the awakened sky heart give its recipe away. What it is and why it works this way: elytra.js.
import { system, world, EnchantmentTypes, EquipmentSlot, ItemStack } from "@minecraft/server";
import { CRAFTED, DAMAGE, ELYTRA, LORE, MARK, NAME, RECIPE, fix } from "./elytra.js";

const KNOWS = "sky:secret"; // on the player: the heart has told them
const MAX_STEP = 80;        // blocks a second: more is a teleport, not a flight

export function startElytra({ log, errText, made, flown }) {
  const flying = new Map(); // player id -> { x, y, z, rest }: where a flight with the rainbow elytra was a second ago

  /** A new rainbow elytra. */
  function make() {
    const it = new ItemStack(ELYTRA, 1);
    it.nameTag = NAME;
    it.setLore(LORE);
    it.setDynamicProperty(MARK, true);
    mend(it);
    return it;
  }

  /** Sets the wear the elytra should show. Returns whether the item changed. */
  function mend(it) {
    const d = it.getComponent("minecraft:durability");
    if (!d) return false;
    const marked = it.getDynamicProperty(MARK) === true;
    let changed = false;
    if (marked && d.unbreakable === false) { try { d.unbreakable = true; changed = true; } catch { /* older API: the interval below repairs it */ } }
    // Enchanted, so the game lets a shimmer drift over the wings - the graphics pack makes it the rainbow.
    if (marked) {
      try {
        const ench = it.getComponent("minecraft:enchantable");
        if (ench && ench.getEnchantments().length === 0) { ench.addEnchantment({ type: EnchantmentTypes.get("unbreaking"), level: 3 }); changed = true; }
      } catch { /* then without the shimmer of the game */ }
    }
    const to = fix(marked, d.damage);
    if (to !== null) { d.damage = to; changed = true; }
    return changed;
  }

  function look(player) {
    let owns = false;
    const inv = player.getComponent("inventory")?.container;
    for (let i = 0; inv && i < inv.size; i++) {
      const it = inv.getItem(i);
      if (it?.typeId === CRAFTED) { inv.setItem(i, make()); log({ elytra: "rainbow", player: player.name }); }
      else if (it?.typeId === ELYTRA && mend(it)) inv.setItem(i, it);
      if (it?.typeId === CRAFTED || (it?.typeId === ELYTRA && it.getDynamicProperty(MARK) === true)) owns = true;
    }
    const eq = player.getComponent("minecraft:equippable");
    const worn = eq?.getEquipment(EquipmentSlot.Chest);
    if (worn?.typeId === ELYTRA && mend(worn)) eq.setEquipment(EquipmentSlot.Chest, worn);
    const rainbow = worn?.typeId === ELYTRA && worn.getDynamicProperty(MARK) === true;
    if (owns || rainbow) made?.(player);

    // how far they fly with it (for an achievement; the statistics count every elytra by themselves)
    if (!rainbow || !player.isGliding) return flying.delete(player.id);
    const l = player.location, was = flying.get(player.id);
    const now = { x: l.x, y: l.y, z: l.z, rest: was?.rest ?? 0 };
    if (was) {
      const step = Math.hypot(l.x - was.x, l.y - was.y, l.z - was.z);
      if (step < MAX_STEP) now.rest += step;
      const whole = Math.floor(now.rest);
      if (whole > 0) { now.rest -= whole; flown?.(player, whole); }
    }
    flying.set(player.id, now);
  }

  system.runInterval(() => {
    for (const p of world.getAllPlayers()) {
      try { look(p); } catch (e) { log({ error: errText(e), where: "elytra" }); }
    }
  }, 20);

  return {
    /** The player holds a sky heart from the altar: it tells what it is good for. */
    reveal(player) {
      try { player.runCommand(`recipe give @s ${RECIPE}`); } catch (e) { log({ error: errText(e), where: "recipe" }); }
      if (player.getDynamicProperty(KNOWS)) {
        player.onScreenDisplay.setActionBar(`§6Das Himmelsherz flüstert: §fElytra + Himmelsherz = ${NAME}`);
        return;
      }
      player.setDynamicProperty(KNOWS, true);
      player.sendMessage(`§6Das Himmelsherz §fflüstert dir ein Geheimnis zu: Lege es an der Werkbank mit einer §eElytra §fzusammen. Daraus wird die ${NAME}§f – ein Stück Regenbogen zum Tragen, das sich niemals abnutzt.`);
      log({ secret: player.name });
    },
    /** For the self test at the console: can this server make one? */
    probe() {
      const r = {};
      try { r.crafted = new ItemStack(CRAFTED, 1).typeId === CRAFTED; } catch (e) { r.crafted = errText(e); }
      try {
        const it = make(), d = it.getComponent("minecraft:durability");
        Object.assign(r, { damage: d.damage, of: d.maxDurability, unbreakable: d.unbreakable ?? "not in this API", mark: it.getDynamicProperty(MARK), again: mend(it),
          enchanted: it.getComponent("minecraft:enchantable")?.getEnchantments().map((e) => `${e.type.id} ${e.level}`) });
      } catch (e) { r.make = errText(e); }
      return r;
    },
  };
}
