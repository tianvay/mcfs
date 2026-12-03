// The creatures of the clockwork city: who lives where, and how many there may be.
// No Minecraft imports - runs in the game and in Node (tests/gen.test.mjs). In the game: fauna_game.js.
//
// While a quarter sleeps, foes roam it; once its clock part sits in the tower, only peaceful inhabitants live there.
// The old town around the tower is always awake. Between the quarters (bridges, the ring of the railway) nothing
// appears. The pack has no spawn rules: the game's own spawning would not know the quarters and keeps no limit.
// The game removes a creature far from every player by itself (minecraft:despawn in entities/), so only the
// surroundings of the players are ever filled.

export const FAMILY = "mcfs_uw", FOE = "mcfs_uw_foe", FRIEND = "mcfs_uw_friend", SPARK = "mcfs_uw_spark";
export const NEAR = 48;                // blocks around a player that count as "near"
export const NEAR_MAX = 8;             // creatures near one player
export const WORLD_MAX = 32;           // creatures in the whole city
export const MIN_DIST = 18;            // new ones appear at least this far from the player they are for ...
export const MAX_DIST = 40;            // ... and at most this far
export const PLAYER_GAP = 14;          // and never nearer than this to any player
export const AREA_R = 170;             // a quarter (and the old town) reaches this far from its middle

/** herd: how many appear together; air: blocks above the ground they appear at; room: free blocks they need;
 *  water: appears in water only; look: the event mcfs:look gives it its coat */
const kind = (name, foe, herd, more = {}) => ({ name, foe, herd, air: 0, room: 2, ...more });
export const KINDS = {
  sturmgeist: kind("Sturmgeist", true, [1, 2], { air: 3 }),
  blitzkobold: kind("Blitzkobold", true, [1, 2]),
  schlackenkriecher: kind("Schlackenkriecher", true, [1, 2], { room: 3 }),
  rostgeist: kind("Rostgeist", true, [1, 2]),
  schlammschleicher: kind("Schlammschleicher", true, [1, 2]),
  dornenkriecher: kind("Dornenkriecher", true, [1, 2]),
  uhrwerk_kobold: kind("Uhrwerk-Kobold", true, [2, 3]),
  nebelschwinge: kind("Nebelschwinge", true, [1, 2], { air: 10, room: 3 }),
  funkenkaefer_wild: kind("Wilder Funkenkäfer", true, [3, 4], { room: 1 }),
  aufziehmaus: kind("Aufziehmaus", false, [2, 3], { room: 1 }),
  laternenwaerter: kind("Laternenwärter", false, [1, 1]),
  sturmkraehe: kind("Sturmkrähe", false, [2, 3]),
  wetterhahn: kind("Wetterhahn", false, [1, 2]),
  glutkater: kind("Glutkater", false, [1, 1], { look: true }),
  schmiedegolem: kind("Schmiedegolem", false, [1, 1], { room: 3 }),
  kupferfrosch: kind("Kupferfrosch", false, [1, 2], { room: 1 }),
  kanalotter: kind("Kanalotter", false, [1, 2], { water: true, look: true, room: 1 }),
  messingbiene: kind("Messingbiene", false, [2, 3], { air: 2 }),
  gaertnergolem: kind("Gärtnergolem", false, [1, 1]),
  hafenmoewe: kind("Hafenmöwe", false, [2, 3]),
  lastenlama: kind("Lastenlama", false, [1, 2], { room: 3 }),
  blechkatze: kind("Blechkatze", false, [1, 1], { look: true }),
  funkenkaefer_zahm: kind("Funkenkäfer", false, [2, 3], { room: 1 }),
};
for (const [key, k] of Object.entries(KINDS)) k.id = `mcfs:uw_${key}`;

/** Weights per area: index 0 is the old town, 1-6 the quarters in the order of gen.js QUARTERS. */
export const AREAS = [
  { name: "Altstadt", foes: {}, friends: { aufziehmaus: 3, laternenwaerter: 2 } },
  { name: "Wetterwerk", foes: { sturmgeist: 2, blitzkobold: 3 }, friends: { sturmkraehe: 3, wetterhahn: 3 } },
  { name: "Gießerei", foes: { schlackenkriecher: 3, rostgeist: 3 }, friends: { glutkater: 3, schmiedegolem: 1 } },
  { name: "Kanalviertel", foes: { schlammschleicher: 3, rostgeist: 2 }, friends: { kupferfrosch: 3, kanalotter: 3 } },
  { name: "Glashaus-Garten", foes: { dornenkriecher: 3, uhrwerk_kobold: 2 }, friends: { messingbiene: 3, gaertnergolem: 2 } },
  { name: "Luftschiffhafen", foes: { nebelschwinge: 2, uhrwerk_kobold: 3 }, friends: { hafenmoewe: 3, lastenlama: 2 } },
  { name: "Erfinderviertel", foes: { funkenkaefer_wild: 3, uhrwerk_kobold: 2 }, friends: { blechkatze: 2, funkenkaefer_zahm: 3 } },
];

/** The area a place belongs to: 0 old town, 1-6 a quarter, -1 in between. quarters: [{x, z}] as in gen.js. */
export function areaAt(x, z, quarters) {
  if (Math.hypot(x, z) <= AREA_R) return 0;
  for (let i = 0; i < quarters.length; i++) if (Math.hypot(x - quarters[i].x, z - quarters[i].z) <= AREA_R) return i + 1;
  return -1;
}

/** True when the area is free of foes: the old town always, a quarter once its part sits in the tower. */
export const isFree = (area, awake) => area === 0 || (area > 0 && awake[area - 1] === true);

/** The kind that appears at an area, or null: nothing lives in between; rnd: a number in [0, 1). */
export function pickKind(area, awake, rnd) {
  if (area < 0) return null;
  const weights = Object.entries(isFree(area, awake) ? AREAS[area].friends : AREAS[area].foes);
  if (!weights.length) return null;
  let at = rnd * weights.reduce((sum, [, w]) => sum + w, 0);
  for (const [key, w] of weights) { if ((at -= w) < 0) return key; }
  return weights[weights.length - 1][0];
}

/** May a creature stay where it is? Foes only in a sleeping quarter; peaceful ones anywhere but in a sleeping quarter. */
export function mayStay(foe, area, awake) {
  if (foe) return area > 0 && !isFree(area, awake);
  return area <= 0 || isFree(area, awake);
}

/** How many more creatures may appear near a player. */
export const room = (near, total) => Math.max(0, Math.min(NEAR_MAX - near, WORLD_MAX - total));

/** Size of the herd that appears, never more than there is room for. */
export function herdSize(key, free, rnd) {
  const [min, max] = KINDS[key].herd;
  return Math.min(free, min + Math.floor(rnd * (max - min + 1)));
}

/** A column in the ring around a player where new creatures may appear. */
export function ringSpot(x, z, rndAngle, rndDist) {
  const a = rndAngle * Math.PI * 2, d = MIN_DIST + rndDist * (MAX_DIST - MIN_DIST);
  return { x: Math.floor(x + Math.cos(a) * d), z: Math.floor(z + Math.sin(a) * d) };
}

/** True when the column keeps its distance to every player (players: [{x, z}]). */
export const clearOfPlayers = (spot, players) => players.every((p) => Math.hypot(p.x - spot.x, p.z - spot.z) >= PLAYER_GAP);
