// The creatures of the sky world: who lives in which realm, and how many there may be.
// No Minecraft imports - runs in the game and in Node (tests/fauna.test.mjs). In the game: fauna_game.js.
//
// The game removes a creature that is far from every player by itself (minecraft:despawn in entities/). So only the
// surroundings of the players are ever filled, and the numbers below are all the creatures there are.
// The pack has no spawn rules: the game's own spawning would not know the realms and keeps no fixed limit.

export const FAMILY = "mcfs_sky";      // type family of all creatures of this pack
export const NEAR = 48;                // blocks around a player that count as "near"
export const NEAR_MAX = 6;             // creatures near one player
export const WORLD_MAX = 24;           // creatures in the whole sky world
export const MIN_DIST = 20;            // new ones appear at least this far from the player they are for ...
export const MAX_DIST = 40;            // ... and at most this far
export const PLAYER_GAP = 14;          // and never nearer than this to any player

/** herd: how many appear together; air: blocks above the ground they appear at; room: free blocks they need */
export const KINDS = {
  wolkenschaf: { id: "mcfs:wolkenschaf", name: "Wolkenschaf", herd: [2, 3], air: 0, room: 2 },
  himmelshirsch: { id: "mcfs:himmelshirsch", name: "Himmelshirsch", herd: [1, 2], air: 0, room: 3 },
  glimmfalter: { id: "mcfs:glimmfalter", name: "Glimmfalter", herd: [2, 3], air: 2, room: 3 },
};

/** Weights per realm (index as in gen.js REALMS): what one mostly meets there. */
export const REALM_FAUNA = [
  { wolkenschaf: 5, himmelshirsch: 3, glimmfalter: 1 },   // Himmelswiesen
  { glimmfalter: 5, himmelshirsch: 1 },                   // Kristallriff
  { himmelshirsch: 3, glimmfalter: 1 },                   // Sturmklippen
  { wolkenschaf: 6, glimmfalter: 1 },                     // Wolkenbänke
  { glimmfalter: 4, wolkenschaf: 3, himmelshirsch: 2 },   // Kirschgärten
  { himmelshirsch: 5, glimmfalter: 2 },                   // Herbsthain
  { glimmfalter: 4, himmelshirsch: 2 },                   // Versunkene Ruinen
];

/** The kind that appears in a realm; rnd: a number in [0, 1). */
export function pickKind(realm, rnd) {
  const weights = Object.entries(REALM_FAUNA[realm] ?? REALM_FAUNA[0]);
  let at = rnd * weights.reduce((sum, [, w]) => sum + w, 0);
  for (const [kind, w] of weights) { if ((at -= w) < 0) return kind; }
  return weights[weights.length - 1][0];
}

/** How many more creatures may appear near a player. */
export function room(near, total) {
  return Math.max(0, Math.min(NEAR_MAX - near, WORLD_MAX - total));
}

/** Size of the herd that appears, never more than there is room for. */
export function herdSize(kind, free, rnd) {
  const [min, max] = KINDS[kind].herd;
  return Math.min(free, min + Math.floor(rnd * (max - min + 1)));
}

/** A column in the ring around a player where new creatures may appear. */
export function ringSpot(x, z, rndAngle, rndDist) {
  const a = rndAngle * Math.PI * 2, d = MIN_DIST + rndDist * (MAX_DIST - MIN_DIST);
  return { x: Math.floor(x + Math.cos(a) * d), z: Math.floor(z + Math.sin(a) * d) };
}

/** True when the column keeps its distance to every player (players: [{x, z}]). */
export function clearOfPlayers(spot, players) {
  return players.every((p) => Math.hypot(p.x - spot.x, p.z - spot.z) >= PLAYER_GAP);
}
