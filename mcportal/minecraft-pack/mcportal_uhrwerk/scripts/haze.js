// The haze over the sleeping quarters: each has its own colour, dense and near. A quarter that is awake, the old
// town and the bridges in between keep the wide, warm haze of the dimension (fogs/mcfs_uhrwerk_fog_setting.json of
// the graphics pack). No Minecraft imports - runs in the game and in Node (tests/gen.test.mjs).
import { areaAt, isFree } from "./fauna.js";

/** Tag of the haze on a player's fog stack: one entry, replaced whenever the haze changes. */
export const HAZE_TAG = "mcfs_uhrwerk";

/** Colour and reach (blocks) of the haze per quarter id (near enough to be plain without Vibrant Visuals too:
 *  at 60 blocks it only looked like a hazy day); the graphics pack has one fog file for each. The colours
 *  are dark on purpose: a haze that ends before the view distance also colours the sky, and a pale one turns the
 *  whole picture white by day (seen in 0.5.0). */
export const HAZES = {
  wetterwerk: { colour: "#46566e", start: 1, end: 44 }, // blue-grey, like the cloud before a storm
  giesserei: { colour: "#38302e", start: 0, end: 38 },  // soot
  kanal: { colour: "#3f5446", start: 0, end: 40 },      // the green murk of standing water
  glashaus: { colour: "#6b6a52", start: 2, end: 46 },   // pale and sallow, like dry leaves
  hafen: { colour: "#5c626c", start: 1, end: 42 },      // sea fog
  erfinder: { colour: "#44375e", start: 1, end: 42 },   // violet, where the machines went wrong
};

export const hazeId = (quarterId) => `mcfs:uhrwerk_${quarterId}`;

/** The haze a player at (x, z) sees, or null for the haze of the dimension. quarters: gen.js QUARTERS; awake: [bool]. */
export function hazeAt(x, z, quarters, awake) {
  const area = areaAt(x, z, quarters);
  if (area <= 0 || isFree(area, awake)) return null;
  return hazeId(quarters[area - 1].id);
}
