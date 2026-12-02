// The rainbow elytra: what it is and how the script tells it from a plain one. No game API in here (node --test).
//
// Bedrock lets only the real minecraft:elytra glide - an item of our own cannot. So the rainbow elytra IS a real
// elytra: the recipe (elytra + sky heart) gives the item mcfs:regenbogenelytra, and the script swaps that for an elytra
// that carries a mark. Because it is a real elytra, flying with it counts as "elytra" in the statistics, the
// achievements and the daily tasks, like any other.
//
// Two marks, for two readers:
//   - the script reads a property on the item (MARK) - that is the truth;
//   - the graphics pack cannot read properties. It sees the wear of the item only, so a rainbow elytra always shows
//     exactly DAMAGE points of wear and the pack draws the shimmering wings for that number. A plain elytra that
//     happens to stand at this number is pushed one point further.

export const ELYTRA = "minecraft:elytra";
export const CRAFTED = "mcfs:regenbogenelytra";   // what the recipe gives; never stays in an inventory for long
export const RECIPE = "mcfs:regenbogenelytra";
export const MARK = "mcfs:rainbow";
export const DAMAGE = 7;                          // of 432: the bar stays full to the eye

const COLOURS = ["c", "6", "e", "a", "b", "9", "d"];
/** A word in the colours of the rainbow, letter by letter. */
export const rainbow = (text) => "§r" + [...text].map((ch, i) => `§${COLOURS[i % COLOURS.length]}${ch}`).join("");

export const NAME = rainbow("Regenbogenelytra");
export const LORE = ["§r§7Aus einem Himmelsherz geboren.", "§r§7Nutzt sich niemals ab."];

/** The wear an elytra should show instead of `damage`, or null if it is fine as it is. */
export function fix(marked, damage) {
  if (marked) return damage === DAMAGE ? null : DAMAGE;
  return damage === DAMAGE ? DAMAGE + 1 : null;
}
