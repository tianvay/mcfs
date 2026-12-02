// How players learn that there is a sky world, in the game: the letter (given once, read with a form), a flicker of
// colour in the night sky of the Overworld, and an amethyst shard that hums. All of it stops for a player who has been up there.
// Texts and rules: news.js.
import { system, world, ItemStack } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { CALL_CHANCE, CALL_EVERY, CALL_TEXT, LETTER, PAGES, SHARD_TEXT, isNight, letterDue } from "./news.js";

const BEEN = "sky:been";      // on the player: has stood in the sky world
const GOT = "sky:letter";     // ... has been given the letter
const SHARD = "sky:shard";    // ... has been told about the amethyst
const GREET_DELAY = 20 * 16;  // after spawning; the other packs greet earlier
const FORM_RETRIES = 15;

export function startNews({ log, errText, DIM }) {
  const been = new Set();     // player ids, so the property is read once
  const lastRead = new Map(); // player id -> tick, one form at a time

  const hasBeen = (player) => {
    if (been.has(player.id)) return true;
    if (player.getDynamicProperty(BEEN) !== true) return false;
    been.add(player.id);
    return true;
  };

  function carries(player, itemId) {
    const inv = player.getComponent("inventory")?.container;
    for (let i = 0; inv && i < inv.size; i++) if (inv.getItem(i)?.typeId === itemId) return true;
    return false;
  }

  function giveLetter(player) {
    const due = letterDue({ been: hasBeen(player), carries: carries(player, LETTER), got: player.getDynamicProperty(GOT) === true });
    if (!due) return;
    const inv = player.getComponent("inventory")?.container;
    if (!inv || inv.emptySlotsCount === 0) return; // next time
    inv.addItem(new ItemStack(LETTER, 1));
    player.setDynamicProperty(GOT, true);
    if (due === "first") {
      player.playSound("random.orb", { volume: 0.7, pitch: 0.7 });
      player.sendMessage("§bEin Brief ist dir vom Himmel vor die Füße gesegelt. §7Er liegt in deinem Inventar: Nimm ihn in die Hand und benutze ihn.");
      log({ letter: "given", player: player.name });
    }
  }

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

  function page(player, which) {
    const p = PAGES[which];
    const form = new ActionFormData().title(p.title).body(p.body).button("Zurück zum Brief");
    show(form, player, FORM_RETRIES, () => read(player));
  }

  function read(player) {
    if (!player.isValid) return;
    const form = new ActionFormData().title(PAGES.cover.title).body(PAGES.cover.body);
    for (const b of PAGES.cover.buttons) form.button(b);
    show(form, player, FORM_RETRIES, (res) => {
      if (res.selection === 0) page(player, "gate");
      else if (res.selection === 1) page(player, "world");
    });
  }

  function open(player) {
    const now = system.currentTick;
    if (now - (lastRead.get(player.id) ?? -100) < 20) return;
    lastRead.set(player.id, now);
    system.run(() => { try { read(player); } catch (e) { log({ error: errText(e), where: "letter" }); } });
  }

  // the letter in the hand: used in the air, or on a block
  world.afterEvents.itemUse.subscribe((ev) => { if (ev.itemStack?.typeId === LETTER) open(ev.source); });
  world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
    if (ev.itemStack?.typeId !== LETTER) return;
    ev.cancel = true;
    if (ev.isFirstEvent !== false) open(ev.player);
  });

  world.afterEvents.playerSpawn.subscribe((ev) => {
    if (!ev.initialSpawn) return;
    const player = ev.player;
    system.runTimeout(() => { try { if (player.isValid) giveLetter(player); } catch (e) { log({ error: errText(e), where: "letter" }); } }, GREET_DELAY);
  });
  world.afterEvents.playerLeave.subscribe((ev) => { been.delete(ev.playerId); lastRead.delete(ev.playerId); });

  // colours flicker in the night sky, and amethyst hums - for everybody in the Overworld who has not been up there yet
  system.runInterval(() => {
    let night = false;
    try { night = isNight(world.getTimeOfDay()); } catch { /* then no call */ }
    for (const p of world.getAllPlayers()) {
      try {
        if (p.dimension.id !== "minecraft:overworld" || hasBeen(p)) continue;
        if (night && Math.random() < CALL_CHANCE) {
          p.playSound("random.orb", { volume: 0.35, pitch: 0.5 });
          p.onScreenDisplay.setActionBar(CALL_TEXT);
        }
        if (p.getDynamicProperty(SHARD) !== true && carries(p, "minecraft:amethyst_shard")) {
          p.setDynamicProperty(SHARD, true);
          p.sendMessage(SHARD_TEXT);
        }
      } catch (e) { log({ error: errText(e), where: "call" }); }
    }
  }, CALL_EVERY);

  return {
    /** The player stands in the sky world: no more hints from now on. */
    arrived(player) {
      if (been.has(player.id)) return;
      been.add(player.id);
      if (player.getDynamicProperty(BEEN) !== true) player.setDynamicProperty(BEEN, true);
    },
    /** For the self test at the console. */
    probe() {
      const r = {};
      try { r.letter = new ItemStack(LETTER, 1).typeId === LETTER; } catch (e) { r.letter = errText(e); }
      try { r.form = typeof new ActionFormData().title("x").body("y").button("z").show === "function"; } catch (e) { r.form = errText(e); }
      try { r.time = world.getTimeOfDay(); } catch (e) { r.time = errText(e); }
      return r;
    },
  };
}
