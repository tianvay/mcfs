// The achievements of the clockwork city in the game: counts per player (kept on the player, so nothing is lost while
// the achievements pack is off) and hands the numbers to the achievements pack. Which there are, and why the two
// packs do not need each other: ach.js.
import { system, world } from "@minecraft/server";
import { FOES, FRIENDS, SOURCE, bitsIn, raise, registration } from "./ach.js";

const KEY = "uw:ach";        // on the player: JSON {c: counters, q: areas seen, k: kinds of foes beaten, f: friends met}
const NEWS = "mcfs:ach_ext"; // to the achievements pack
const HELLO = "mcfs:ach_hello"; // from the achievements pack, at its start

export function startAch({ log, errText }) {
  const known = new Map(); // player id -> { c, q, k, f, dirty: counters to send, save }

  function of(player) {
    let s = known.get(player.id);
    if (!s) {
      let data = {};
      try { data = JSON.parse(player.getDynamicProperty(KEY) ?? "{}"); } catch { /* start again */ }
      s = { c: data.c ?? {}, q: data.q ?? 0, k: data.k ?? 0, f: data.f ?? 0, dirty: new Set(Object.keys(data.c ?? {})), save: false };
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

  /** One more bit in one of the three masks; the counter is the number of bits. */
  function mark(player, field, bit, name) {
    const s = of(player);
    if (bit < 0 || s[field] & (1 << bit)) return;
    s[field] |= 1 << bit;
    s.save = true;
    set(player, name, bitsIn(s[field]));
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
        if (s.save) { p.setDynamicProperty(KEY, JSON.stringify({ c: s.c, q: s.q, k: s.k, f: s.f })); s.save = false; }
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
    /** The player stands in this area (0 old town, 1-6 a quarter; -1 in between counts for nothing). */
    area(player, area) { mark(player, "q", area, "quarters"); },
    /** The player has beaten a foe of this kind (key of fauna.js KINDS). */
    beaten(player, kind) {
      this.add(player, "foes");
      if (kind === "uhrwerk_kobold") this.add(player, "goblins");
      mark(player, "k", FOES.indexOf(kind), "kinds");
    },
    /** The player has met a peaceful creature of this kind from close by. */
    met(player, kind) { mark(player, "f", FRIENDS.indexOf(kind), "friends"); },
    /** Nothing left to meet: the look around the player can be skipped. */
    metAll(player) { return bitsIn(of(player).f) >= FRIENDS.length; },
    /** For the admin at the console. */
    dump(name) {
      const p = world.getAllPlayers().find((x) => x.name === name);
      return p ? { player: name, ...of(p), dirty: undefined, save: undefined } : { player: name, online: false };
    },
  };
}
