// The creatures of the clockwork city, in the game: every ten seconds the surroundings of the players in the city
// are filled up to the numbers of fauna.js, and whatever stands where it may not be (a foe in a freed quarter, a
// peaceful one in a sleeping quarter) is taken away. Far from every player the game removes creatures by itself.
// Costs: one list of the loaded creatures and at most one herd per player, every ten seconds - and nothing at all
// while nobody is in the city.
import { system, world, EntityTypes } from "@minecraft/server";
import { AREAS, FAMILY, FOE, KINDS, NEAR, SPARK, areaAt, clearOfPlayers, herdSize, mayStay, pickKind, ringSpot, room } from "./fauna.js";
import { L0, QUARTERS } from "./gen.js";

const EVERY = 200;             // ticks between two looks
const TRIES = 8;               // columns tried per player and look
const MARK = "mcfs_by_script"; // tag of what this script spawned
const SHOW = "mcfs_show";      // tag of what was put somewhere from the console to look at: it stays where it is
const OFF = "uw:fauna_off";    // world: the script spawns nothing

export function startFauna({ log, errText, town, DIM, awake, ready }) {
  const counted = { spawned: {}, removed: 0 }; // since the last line in the log
  let dirty = false;

  /** Feet position for a creature in a column, or null: not loaded, no floor at street level, or no room. */
  function ground(dim, x, z, kind) {
    try {
      if (kind.water) { // the canals lie a little below the streets
        for (let y = L0; y >= L0 - 5; y--) {
          const b = dim.getBlock({ x, y, z });
          if (!b) return null;
          if (b.typeId === "minecraft:water") return { x: x + 0.5, y: y + 0.2, z: z + 0.5 };
          if (!b.isAir) return null;
        }
        return null;
      }
      const floor = dim.getBlock({ x, y: L0, z });
      if (!floor || floor.isAir || floor.isLiquid) return null;
      for (let h = 1; h <= kind.air + kind.room; h++) if (!dim.getBlock({ x, y: L0 + h, z })?.isAir) return null;
      return { x: x + 0.5, y: L0 + 1 + kind.air, z: z + 0.5 };
    } catch { return null; }
  }

  function spawnOne(dim, key, spot) {
    const e = dim.spawnEntity(KINDS[key].id, spot);
    e.addTag(MARK);
    if (KINDS[key].look) e.triggerEvent("mcfs:look");
    return e;
  }

  function spawnHerd(dim, key, at, size) {
    let n = 0;
    for (let i = 0; i < size; i++) {
      const spot = i === 0 ? at : ground(dim, Math.floor(at.x) + Math.floor(Math.random() * 5) - 2, Math.floor(at.z) + Math.floor(Math.random() * 5) - 2, KINDS[key]);
      if (!spot) continue;
      try { spawnOne(dim, key, spot); n++; } catch (e) { log({ error: errText(e), where: "fauna spawn", kind: key }); return n; }
    }
    if (n) { counted.spawned[key] = (counted.spawned[key] ?? 0) + n; dirty = true; }
    return n;
  }

  function puff(dim, at, id) {
    try { for (let i = 0; i < 4; i++) dim.spawnParticle(id, { x: at.x + Math.random() - 0.5, y: at.y + 0.5 + Math.random(), z: at.z + Math.random() - 0.5 }); } catch { /* not known */ }
  }

  /** Takes away what may not be where it is; tame animals and named ones stay. Returns how many went. */
  function sweep(dim, list, state) {
    let gone = 0;
    for (const e of list) {
      try {
        if (e.hasTag(SHOW)) continue;
        const l = e.location, foe = e.matches({ families: [FOE] });
        if (mayStay(foe, areaAt(l.x, l.z, QUARTERS), state)) continue;
        if (!foe && (e.getComponent("minecraft:is_tamed") || e.nameTag)) continue;
        puff(dim, l, foe ? "minecraft:electric_spark_particle" : "minecraft:endrod");
        e.remove();
        gone++;
      } catch { /* gone already */ }
    }
    if (gone) { counted.removed += gone; dirty = true; }
    return gone;
  }

  function look() {
    if (!ready()) return;
    const players = world.getPlayers().filter((p) => p.dimension.id === DIM);
    if (!players.length) return;
    const dim = town(), where = players.map((p) => p.location), state = awake();
    const all = dim.getEntities({ families: [FAMILY] });
    let total = all.length - sweep(dim, all, state);
    if (world.getDynamicProperty(OFF) === true) return;
    for (const p of players) {
      const l = p.location;
      const near = dim.getEntities({ families: [FAMILY], location: l, maxDistance: NEAR }).length;
      const free = room(near, total);
      if (free <= 0) continue;
      for (let t = 0; t < TRIES; t++) {
        const spot = ringSpot(l.x, l.z, Math.random(), Math.random());
        if (!clearOfPlayers(spot, where)) continue;
        const key = pickKind(areaAt(spot.x, spot.z, QUARTERS), state, Math.random());
        if (!key) continue;
        const at = ground(dim, spot.x, spot.z, KINDS[key]);
        if (!at) continue;
        total += spawnHerd(dim, key, at, herdSize(key, free, Math.random()));
        break;
      }
    }
  }
  system.runInterval(() => { try { look(); } catch (e) { log({ error: errText(e), where: "fauna" }); } }, EVERY);

  // sparks around the creatures that carry lightning, near players only
  system.runInterval(() => {
    try {
      for (const p of world.getPlayers()) {
        if (p.dimension.id !== DIM) continue;
        for (const e of p.dimension.getEntities({ families: [SPARK], location: p.location, maxDistance: 24 })) {
          const l = e.location;
          try { p.dimension.spawnParticle("minecraft:electric_spark_particle", { x: l.x, y: l.y + 0.4, z: l.z }); } catch { /* not known */ }
        }
      }
    } catch (e) { log({ error: errText(e), where: "fauna sparks" }); }
  }, 30);

  // one line a minute, and only when something happened
  system.runInterval(() => {
    if (!dirty) return;
    log({ fauna: { ...counted } });
    counted.spawned = {}; counted.removed = 0; dirty = false;
  }, 1200);

  function census() {
    const out = {};
    for (const e of town().getEntities({ families: [FAMILY] })) out[e.typeId.slice(8)] = (out[e.typeId.slice(8)] ?? 0) + 1;
    return out;
  }

  return {
    /** For the selftest: which of the creatures this server knows (1) and which not (0), in the order of KINDS. */
    probe: () => Object.values(KINDS).map((k) => { try { return EntityTypes.get(k.id) ? 1 : 0; } catch { return 0; } }).join(""),
    /** A quarter woke up or fell asleep: what may not stay there goes at once (what is loaded; the rest at the next look). */
    changed() { try { sweep(town(), town().getEntities({ families: [FAMILY] }), awake()); } catch (e) { log({ error: errText(e), where: "fauna changed" }); } },
    //   scriptevent mcfs:uhrwerk fauna                      how many of each are loaded
    //   scriptevent mcfs:uhrwerk fauna on|off               the script fills the city / leaves it alone
    //   scriptevent mcfs:uhrwerk fauna herd <kind> <player> a herd four blocks in front of a player (to look at)
    //   scriptevent mcfs:uhrwerk fauna row <foes|friends> <player>   one of each in a row in front of a player
    //   scriptevent mcfs:uhrwerk fauna clear                removes all creatures that are not tame
    admin(n) {
      const [what, arg, ...name] = n;
      if (what === "on" || what === "off") world.setDynamicProperty(OFF, what === "off");
      if (what === "clear") {
        let gone = 0;
        for (const e of town().getEntities({ families: [FAMILY] })) { if (!e.getComponent("minecraft:is_tamed")) { e.remove(); gone++; } }
        return log({ fauna: "cleared", gone });
      }
      if (what === "herd" || what === "row") {
        const p = world.getPlayers().find((x) => x.name === name.join(" "));
        if (!p) return log({ fauna: "no such player" });
        const d = p.getViewDirection(), l = p.location, flat = Math.hypot(d.x, d.z) || 1, fx = d.x / flat, fz = d.z / flat;
        const keys = what === "herd" ? Array(KINDS[arg]?.herd[1] ?? 0).fill(arg) : Object.keys(KINDS).filter((k) => KINDS[k].foe === (arg === "foes"));
        const done = [], failed = {};
        keys.forEach((key, i) => {
          const side = (i - (keys.length - 1) / 2) * 2.2; // a row across the view, five blocks ahead
          try { spawnOne(p.dimension, key, { x: l.x + fx * 5 - fz * side, y: l.y + 0.5 + Math.min(KINDS[key].air, 2), z: l.z + fz * 5 + fx * side }).addTag(SHOW); done.push(key); } catch (e) { failed[key] = errText(e); }
        });
        return log({ fauna: what, done, failed });
      }
      log({ fauna: "census", off: world.getDynamicProperty(OFF) === true, areas: AREAS.length, loaded: census() });
    },
  };
}
