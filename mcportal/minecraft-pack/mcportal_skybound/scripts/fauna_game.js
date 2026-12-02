// The creatures of the sky world, in the game: every ten seconds the surroundings of the players in the sky are
// filled up to the numbers of fauna.js. Far from every player the game removes them again by itself.
// Costs: one list of the loaded creatures and at most one herd per player, every ten seconds - and nothing at all
// while nobody is in the sky world.
import { system, world, EntityTypes } from "@minecraft/server";
import { FAMILY, KINDS, NEAR, clearOfPlayers, herdSize, pickKind, ringSpot, room } from "./fauna.js";
import { islandColumn, islandsNear, realmAt } from "./gen.js";

const EVERY = 200;            // ticks between two looks
const TRIES = 6;              // columns tried per player and look
const MARK = "mcfs_by_script"; // tag of what this script spawned
const OFF = "sky:fauna_off";  // world: the script spawns nothing

export function startFauna({ log, errText, sky, getLand, DIM, SEED, ready }) {
  const counted = { spawned: {}, other: {} }; // since the last line in the log
  let dirty = false;

  /** Feet position on the island surface of a column, or null: no island, not loaded, or something stands there. */
  function ground(dim, x, z, kind) {
    let top = null;
    for (const isl of islandsNear(getLand(), x, z, 0)) {
      const col = islandColumn(isl, x, z);
      if (col && (top === null || col.top > top)) top = col.top;
    }
    if (top === null) return null;
    try {
      const floor = dim.getBlock({ x, y: top, z });
      if (!floor || floor.isAir || floor.isLiquid) return null;
      for (let h = 1; h <= kind.air + kind.room; h++) if (!dim.getBlock({ x, y: top + h, z })?.isAir) return null;
    } catch { return null; }
    return { x: x + 0.5, y: top + 1 + kind.air, z: z + 0.5 };
  }

  function spawnHerd(dim, key, at, size) {
    const kind = KINDS[key];
    let n = 0;
    for (let i = 0; i < size; i++) {
      const spot = i === 0 ? at : ground(dim, Math.floor(at.x) + Math.floor(Math.random() * 5) - 2, Math.floor(at.z) + Math.floor(Math.random() * 5) - 2, kind);
      if (!spot) continue;
      try { dim.spawnEntity(kind.id, spot).addTag(MARK); n++; } catch (e) { log({ error: errText(e), where: "fauna spawn", kind: key }); return n; }
    }
    if (n) { counted.spawned[key] = (counted.spawned[key] ?? 0) + n; dirty = true; }
    return n;
  }

  function look() {
    if (!ready() || world.getDynamicProperty(OFF) === true) return;
    const players = world.getPlayers().filter((p) => p.dimension.id === DIM);
    if (!players.length) return;
    const dim = sky(), where = players.map((p) => p.location);
    let total = dim.getEntities({ families: [FAMILY] }).length;
    for (const p of players) {
      const l = p.location;
      const near = dim.getEntities({ families: [FAMILY], location: l, maxDistance: NEAR }).length;
      const free = room(near, total);
      if (free <= 0) continue;
      for (let t = 0; t < TRIES; t++) {
        const spot = ringSpot(l.x, l.z, Math.random(), Math.random());
        if (!clearOfPlayers(spot, where)) continue;
        const key = pickKind(realmAt(spot.x, spot.z, SEED), Math.random());
        const at = ground(dim, spot.x, spot.z, KINDS[key]);
        if (!at) continue;
        total += spawnHerd(dim, key, at, herdSize(key, free, Math.random()));
        break;
      }
    }
  }
  system.runInterval(() => { try { look(); } catch (e) { log({ error: errText(e), where: "fauna" }); } }, EVERY);

  // what appears without this script: spawn eggs, /summon (the pack has no spawn rules, see fauna.js)
  world.afterEvents.entitySpawn.subscribe((ev) => {
    const e = ev.entity, cause = ev.cause;
    if (!e?.typeId?.startsWith("mcfs:")) return;
    system.runTimeout(() => {
      try {
        if (!e.isValid || e.hasTag(MARK) || !e.matches({ families: [FAMILY] })) return;
        const key = `${e.typeId.slice(5)} ${cause} ${e.dimension.id.replace("minecraft:", "")}`;
        counted.other[key] = (counted.other[key] ?? 0) + 1;
        dirty = true;
      } catch { /* gone already */ }
    }, 2);
  });

  // one line a minute, and only when something happened
  system.runInterval(() => {
    if (!dirty) return;
    log({ fauna: { ...counted } });
    counted.spawned = {}; counted.other = {}; dirty = false;
  }, 1200);

  function census() {
    const out = {};
    for (const e of sky().getEntities({ families: [FAMILY] })) out[e.typeId.slice(5)] = (out[e.typeId.slice(5)] ?? 0) + 1;
    return out;
  }

  return {
    /** For the selftest: the creatures this server knows. */
    probe: () => Object.values(KINDS).map((k) => { try { return !!EntityTypes.get(k.id); } catch { return false; } }),
    //   scriptevent mcfs:skybound fauna                      how many of each are loaded
    //   scriptevent mcfs:skybound fauna on|off               the script fills the sky / leaves it alone
    //   scriptevent mcfs:skybound fauna herd <kind> <player> a herd four blocks in front of a player (to look at)
    //   scriptevent mcfs:skybound fauna clear                removes all creatures that are not tame
    admin(n) {
      const [what, kind, ...name] = n;
      if (what === "on" || what === "off") world.setDynamicProperty(OFF, what === "off");
      if (what === "clear") {
        let gone = 0;
        for (const e of sky().getEntities({ families: [FAMILY] })) { if (!e.getComponent("minecraft:is_tamed")) { e.remove(); gone++; } }
        return log({ fauna: "cleared", gone });
      }
      if (what === "herd" && KINDS[kind]) {
        const p = world.getPlayers().find((x) => x.name === name.join(" "));
        if (!p) return log({ fauna: "no such player" });
        const d = p.getViewDirection(), l = p.location, k = KINDS[kind];
        let n2 = 0;
        for (let i = 0; i < k.herd[1]; i++) {
          p.dimension.spawnEntity(k.id, { x: l.x + d.x * 4 + i * 1.5 - 1.5, y: l.y + 0.5 + k.air, z: l.z + d.z * 4 }).addTag(MARK);
          n2++;
        }
        return log({ fauna: "herd", kind, n: n2 });
      }
      log({ fauna: "census", off: world.getDynamicProperty(OFF) === true, loaded: census() });
    },
  };
}
