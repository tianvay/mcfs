// The broken rainbow: why the pillars are lit. No game API in here (node --test).
//
// A rainbow once stood over the sky world. It broke, and each of its six colours fell into one realm - with the
// keepsake there. While a realm's pillar sleeps, its sky is pale; when the pillar is lit, the colour is back. With all
// six the rainbow stands over the start island again, the altar wakes, and from the sky heart and an elytra comes the
// rainbow elytra. Nothing of this moves or costs time: a haze per player, and one arc of blocks built once.

/** Realm (1..6, as in gen.js REALMS) -> its colour and its place in the arc (0 = outermost). */
export const COLOURS = [
  null,
  { id: "violett", name: "Violett", code: "§5", band: 5 },   // Kristallriff
  { id: "blau", name: "Blau", code: "§9", band: 4 },         // Sturmklippen
  { id: "gelb", name: "Gelb", code: "§e", band: 2 },         // Wolkenbänke
  { id: "rot", name: "Rot", code: "§c", band: 0 },           // Kirschgärten
  { id: "orange", name: "Orange", code: "§6", band: 1 },     // Herbsthain
  { id: "gruen", name: "Grün", code: "§a", band: 3 },        // Versunkene Ruinen
];
export const ALL = 126; // bits 1-6: every pillar is lit
export const BLOCK_PREFIX = "mcfs:rainbow_";
/** The blocks of the arc, outermost first. */
export const BANDS = [...COLOURS.slice(1)].sort((a, b) => a.band - b.band).map((c) => `${BLOCK_PREFIX}${c.id}`);

/** How many of the six colours are back. */
export const coloursIn = (mask) => [1, 2, 3, 4, 5, 6].filter((r) => mask & (1 << r)).length;

/**
 * The haze a player sees (fogs/ of the graphics pack): pale while the colour of the realm is missing. The start
 * island (realm 0) has its colours when all six are back.
 */
export function fogOf(realmId, realm, mask) {
  const back = realm === 0 ? mask === ALL : !!(mask & (1 << realm));
  return `mcfs:sky_${realmId}${back ? "" : "_fahl"}`;
}

export const ARC = { inner: 52, thick: 2, depth: 2, sink: 20 }; // blocks; the middle lies `sink` below the altar

/**
 * The rainbow over the start island: half a ring across the altar, from west to east, six bands.
 * @returns {[number, number, number, number][]} x, y, z, band (index into BANDS)
 */
export function arcCells(altar) {
  const cy = altar.y - ARC.sink, outer = ARC.inner + ARC.thick * BANDS.length;
  const cells = [];
  for (let dx = -outer; dx <= outer; dx++) {
    for (let dy = 0; dy <= outer; dy++) {
      const band = Math.floor((outer - Math.hypot(dx, dy)) / ARC.thick);
      if (band < 0 || band >= BANDS.length) continue;
      for (let dz = 0; dz < ARC.depth; dz++) cells.push([altar.x + dx, cy + dy, altar.z + dz, band]);
    }
  }
  return cells;
}

/** The area that must be loaded to build or remove the arc. */
export function arcArea(altar) {
  const outer = ARC.inner + ARC.thick * BANDS.length;
  return { from: { x: altar.x - outer, y: 0, z: altar.z }, to: { x: altar.x + outer, y: 0, z: altar.z + ARC.depth - 1 } };
}
