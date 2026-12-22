// Who lives in the moor without a fixed place. Nothing spawns by itself (the game's spawn rules know no limit in an
// own dimension): every ten seconds this script fills the surroundings of each player, up to small limits, and
// takes away who is far from everybody.
//
// The rules (who lives where, how many) are plain data and functions without the game, so node --test can check them;
// startFauna() at the end plays them.
//
//   friendly   up to 10 around a player      neutral   up to 3      hostile   up to 3      36 in the whole moor
// Hostile ones never appear at a place with a name, on the lake or near the boardwalk and the pier, and one that
// follows a player there goes up in smoke. The portal's switch "Gegner im Moor" (world property hm:foes_off) and the
// game's difficulty "peaceful" keep them away altogether.

export const LIMITS = { friendly: 10, neutral: 3, hostile: 3, total: 36 };
export const NEAR = 56, FAR = 100, KEEP_OFF = 14, SAFE_WAY = 12;
export const MARK = "hm_wild";

// zone -> [type, weight, least, most, class, flies?]
const F = "friendly", N = "neutral", H = "hostile";
export const WHO = {
  // dry ground by the ways and around the hut: cats and toads
  tame: [["mcfs:moorkatze", 5, 1, 1, F], ["mcfs:moorkroete", 3, 1, 2, F], ["mcfs:rabe", 2, 1, 1, F]],
  water: [["mcfs:moorkroete", 6, 1, 3, F], ["mcfs:irrlicht", 3, 1, 1, F, 1], ["mcfs:moorfledermaus", 2, 2, 3, F, 4]],
  mud: [["mcfs:irrlicht", 6, 1, 2, F, 1], ["mcfs:moorkroete", 2, 1, 1, F], ["mcfs:moorschrat", 4, 1, 1, H], ["mcfs:irrwisch", 3, 1, 1, H, 1]],
  field: [["mcfs:rabe", 5, 1, 2, F], ["mcfs:moorkatze", 4, 1, 1, F]],
  wood: [["mcfs:rabe", 5, 1, 2, F], ["mcfs:moorfledermaus", 4, 2, 3, F, 4], ["mcfs:moorhexe", 2, 1, 1, N], ["mcfs:nebelhexe", 4, 1, 1, H]],
  edge: [["mcfs:dornling", 6, 3, 3, H], ["mcfs:nebelhexe", 3, 1, 1, H], ["mcfs:rabe", 2, 1, 1, F]],
  moor: [["mcfs:irrlicht", 5, 1, 1, F, 1], ["mcfs:moorkroete", 3, 1, 2, F], ["mcfs:rabe", 2, 1, 1, F], ["mcfs:moorkatze", 1, 1, 1, F],
    ["mcfs:moorhexe", 1, 1, 1, N], ["mcfs:irrwisch", 2, 1, 1, H, 1]],
};
/** The dark companion a mist witch brings along. */
export const COMPANIONS = ["mcfs:schattenkatze", "mcfs:giftkroete", "mcfs:blutfledermaus"];
export const HOSTILE = new Set(["mcfs:moorschrat", "mcfs:dornling", "mcfs:irrwisch", "mcfs:nebelhexe", ...COMPANIONS]);
/** Not more than this many of a kind around one player (the rest of the room is for the others). */
export const MOST = { "mcfs:moorkatze": 4, "mcfs:moorhexe": 1, "mcfs:nebelhexe": 1, "mcfs:moorschrat": 2, "mcfs:irrwisch": 2, "mcfs:irrlicht": 5, "mcfs:rabe": 4, "mcfs:moorfledermaus": 6 };

/**
 * Which zone a spot belongs to. place: the name of the place there or null; ground: the block one would stand on
 * ("minecraft:mud", ...); wet: water there or right beside; edge: within 26 blocks of the hedge; way: close to the
 * boardwalk or the pier.
 */
export function zoneOf({ place, ground, wet, edge, way }) {
  if (place === "Krähenwald") return "wood";
  if (place === "Kürbisacker") return "field";
  if (way || (place && place !== "Schwarzer See")) return "tame";
  if (wet || place === "Schwarzer See") return "water";
  if (edge) return "edge";
  if (/mud/.test(ground ?? "")) return "mud";
  return "moor";
}
/** Is a hostile one allowed at such a spot? */
export const safeSpot = ({ place, way }) => way || (!!place && place !== "Krähenwald");

/**
 * Who is put at a spot, or null. counts: { friendly, neutral, hostile, total, kinds: {type: n} } around the player
 * (total: in the whole moor); foes: are hostile ones wanted; roll: 0 <= roll < 1.
 */
export function pick(zone, counts, foes, safe, roll) {
  const able = (WHO[zone] ?? []).filter(([type, , , , cls]) => {
    if (cls === H && (!foes || safe)) return false;
    if (counts[cls] >= LIMITS[cls]) return false;
    return (counts.kinds?.[type] ?? 0) < (MOST[type] ?? 99);
  });
  if (!able.length || counts.total >= LIMITS.total) return null;
  let at = roll * able.reduce((sum, w) => sum + w[1], 0);
  for (const w of able) { at -= w[1]; if (at < 0) return w; }
  return able[0];
}

// ---- in the game ---------------------------------------------------------------------------------------------------------

export function startFauna({ world, system, log, errText, moor, here, ready, placeAt, nearWay, G, WORLD_RADIUS, cloud }) {
  const off = () => world.getDynamicProperty("hm:fauna_off") === true;
  const foesOff = () => world.getDynamicProperty("hm:foes_off") === true;
  const classOf = (e) => (e.hasTag("hm_w_h") ? H : e.hasTag("hm_w_n") ? N : F);

  /** The ground at a column: where one stands, what it is, whether there is water. */
  function ground(dim, x, z) {
    try {
      for (let y = G + 6; y >= G - 3; y--) {
        const b = dim.getBlock({ x, y, z });
        if (!b) return null;
        if (b.isAir) continue;
        if (b.isLiquid) return { wet: true, y: y + 1, id: b.typeId };
        if (!/log|leaves|planks|fence|slab|stairs|lantern|wood|roots|web|pumpkin|hay|mushroom|lily|trapdoor|carpet/.test(b.typeId)) {
          const free = dim.getBlock({ x, y: y + 1, z })?.isAir && dim.getBlock({ x, y: y + 2, z })?.isAir;
          return free ? { wet: false, y: y + 1, id: b.typeId } : null;
        }
        return null; // a tree, a walkway, something built: nobody appears on top of it
      }
    } catch { /* not loaded */ }
    return null;
  }
  function spotInfo(dim, x, z) {
    const g = ground(dim, x, z);
    if (!g) return null;
    const beside = [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dz]) => ground(dim, x + dx, z + dz)?.wet);
    const place = placeAt(x, z), way = nearWay(x, z, SAFE_WAY);
    return { g, place, way, wet: g.wet || beside, edge: Math.hypot(x, z) > WORLD_RADIUS - 26, ground: g.id };
  }
  function put(dim, type, cls, at, flies) {
    const e = dim.spawnEntity(type, { x: at.x + 0.5, y: at.y + (flies ?? 0), z: at.z + 0.5 });
    e.addTag(MARK);
    e.addTag(cls === H ? "hm_w_h" : cls === N ? "hm_w_n" : "hm_w_f");
    return e;
  }

  function tend() {
    const players = here();
    if (!players.length || !ready()) return;
    const dim = moor(), all = dim.getEntities({ tags: [MARK] }), foes = !foesOff();
    let total = 0;
    for (const e of all) {
      try {
        const l = e.location, hostile = HOSTILE.has(e.typeId);
        const far = players.every((p) => Math.hypot(p.location.x - l.x, p.location.z - l.z) > FAR);
        // a hostile one that has followed somebody to a safe place, or is no longer wanted, goes up in smoke
        const banned = hostile && (!foes || safeSpot({ place: placeAt(l.x, l.z), way: nearWay(l.x, l.z, SAFE_WAY - 4) }));
        if ((far && !e.nameTag && !e.hasTag("hm_tame")) || banned) {
          if (banned) cloud(dim, "mcfs:hm_spore", l, 16, 0.5, 1.2);
          e.remove();
        } else total++;
      } catch { /* gone already */ }
    }
    if (off()) return;
    for (const p of players) {
      if (total >= LIMITS.total) return;
      const l = p.location, around = dim.getEntities({ tags: [MARK], location: l, maxDistance: NEAR });
      const counts = { friendly: 0, neutral: 0, hostile: 0, total, kinds: {} };
      for (const e of around) { counts[classOf(e)]++; counts.kinds[e.typeId] = (counts.kinds[e.typeId] ?? 0) + 1; }
      for (let t = 0, made = 0; t < 10 && made < 2; t++) {
        const a = Math.random() * Math.PI * 2, r = 22 + Math.random() * 24, x = Math.floor(l.x + r * Math.cos(a)), z = Math.floor(l.z + r * Math.sin(a));
        if (Math.hypot(x, z) > WORLD_RADIUS - 6 || players.some((o) => Math.hypot(o.location.x - x, o.location.z - z) < KEEP_OFF)) continue;
        const info = spotInfo(dim, x, z);
        if (!info) continue;
        const zone = zoneOf(info), who = pick(zone, counts, foes, safeSpot(info), Math.random());
        if (!who) continue;
        const [type, , lo, hi, cls, flies] = who;
        if (info.g.wet && !flies && type !== "mcfs:moorkroete") continue;
        try {
          const n = lo + Math.floor(Math.random() * (hi - lo + 1));
          for (let i = 0; i < n && counts[cls] < LIMITS[cls]; i++) {
            put(dim, type, cls, { x: x + (i ? Math.floor(Math.random() * 5) - 2 : 0), y: info.g.y, z: z + (i ? Math.floor(Math.random() * 5) - 2 : 0) }, flies);
            counts[cls]++; counts.total++; total++;
            counts.kinds[type] = (counts.kinds[type] ?? 0) + 1;
          }
          if (type === "mcfs:nebelhexe" && counts.hostile < LIMITS.hostile) { // she never comes alone
            const mate = COMPANIONS[Math.floor(Math.random() * COMPANIONS.length)];
            put(dim, mate, H, { x: x + 1, y: info.g.y, z }, mate === "mcfs:blutfledermaus" ? 3 : 0);
            counts.hostile++; counts.total++; total++;
          }
          made++;
        } catch (err) { log({ error: errText(err), where: "fauna", kind: type }); return; }
      }
    }
  }
  system.runInterval(() => { try { tend(); } catch (e) { log({ error: errText(e), where: "fauna" }); } }, 200);

  return {
    /** For the console: how many are loaded, by kind. */
    census() {
      const loaded = {};
      try { for (const e of moor().getEntities({ tags: [MARK] })) loaded[e.typeId.replace("mcfs:", "")] = (loaded[e.typeId.replace("mcfs:", "")] ?? 0) + 1; } catch { /* nothing loaded */ }
      return { off: off(), foes: !foesOff(), loaded };
    },
    clear(onlyFoes = false) {
      let gone = 0;
      try { for (const e of moor().getEntities({ tags: [MARK] })) { if (onlyFoes && !HOSTILE.has(e.typeId)) continue; e.remove(); gone++; } } catch { /* nothing loaded */ }
      return gone;
    },
    tend,
  };
}
