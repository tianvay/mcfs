// The achievements of the sky world in the game: counts per player (kept on the player, so nothing is lost while the
// achievements pack is off) and hands the numbers to the achievements pack. Which there are, and why the two packs
// do not need each other: ach.js.
import { system, world } from "@minecraft/server";
import { SOURCE, raise, realmsIn, registration } from "./ach.js";

const KEY = "sky:ach";       // on the player: JSON {c: counters, r: mask of the realms seen}
const NEWS = "mcfs:ach_ext"; // to the achievements pack
const HELLO = "mcfs:ach_hello"; // from the achievements pack, at its start

export function startAch({ log, errText }) {
  const known = new Map(); // player id -> { c, r, dirty: counters to send, save }

  function of(player) {
    let s = known.get(player.id);
    if (!s) {
      let data = {};
      try { data = JSON.parse(player.getDynamicProperty(KEY) ?? "{}"); } catch { /* start again */ }
      s = { c: data.c ?? {}, r: data.r ?? 0, dirty: new Set(Object.keys(data.c ?? {})), save: false };
      known.set(player.id, s);
    }
    return s;
  }

  function set(player, name, value) {
    const s = of(player), counter = `${SOURCE}_${name}`;
    if (!raise(s.c, counter, value)) return;
    s.dirty.add(counter);
    s.save = true;
  }

  function register() {
    try {
      for (const m of registration()) system.sendScriptEvent(NEWS, JSON.stringify(m));
    } catch (e) { log({ error: errText(e), where: "achievements" }); }
  }

  // hand over what changed, once a second
  system.runInterval(() => {
    for (const p of world.getAllPlayers()) {
      const s = known.get(p.id);
      if (!s || (!s.dirty.size && !s.save)) continue;
      try {
        if (s.save) { p.setDynamicProperty(KEY, JSON.stringify({ c: s.c, r: s.r })); s.save = false; }
        if (s.dirty.size) {
          const counters = Object.fromEntries([...s.dirty].map((name) => [name, s.c[name]]));
          s.dirty.clear();
          system.sendScriptEvent(NEWS, JSON.stringify({ v: 1, source: SOURCE, set: { player: p.name, counters } }));
        }
      } catch (e) { log({ error: errText(e), where: "achievements" }); }
    }
  }, 20);

  // The achievements pack has (re)started: tell it everything again.
  system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id !== HELLO) return;
    register();
    for (const s of known.values()) for (const name of Object.keys(s.c)) s.dirty.add(name);
  });
  world.afterEvents.playerLeave.subscribe((ev) => known.delete(ev.playerId));
  system.run(register);

  return {
    /** Once is enough. */
    flag(player, name) { set(player, name, 1); },
    /** n more. */
    add(player, name, n = 1) { set(player, name, (of(player).c[`${SOURCE}_${name}`] ?? 0) + n); },
    /** At least this many. */
    atLeast(player, name, value) { set(player, name, value); },
    /** The player stands in this realm (1..6). */
    realm(player, realm) {
      const s = of(player);
      if (realm < 1 || s.r & (1 << realm)) return;
      s.r |= 1 << realm;
      s.save = true;
      set(player, "realms", realmsIn(s.r));
    },
    /** For the admin at the console. */
    dump(name) {
      const p = world.getAllPlayers().find((x) => x.name === name);
      return p ? { player: name, ...of(p), dirty: undefined, save: undefined } : { player: name, online: false };
    },
  };
}
