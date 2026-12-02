// The achievements of the sky world. No game API in here (node --test).
//
// They belong to this pack, not to the achievements pack: this pack says which there are and counts for them, the
// achievements pack (mcportal_achievements 1.5.0 or newer) shows, announces and keeps them. Neither needs the other:
// without the achievements pack nothing is announced - the counting goes on here (ach_game.js) and is handed over as
// soon as it runs; without this pack the achievements pack simply does not know these.
// Everything carries the name of this pack in front, the achievements pack insists on that.

export const SOURCE = "skybound";
const GROUP = "Himmelswelt";
const KM = 1000;

const one = (id, name, desc, title, titleStyle) => ({ id, tiers: [{ at: 1, name, desc, ...(title ? { title } : {}), ...(titleStyle ? { titleStyle } : {}) }] });

/** id = counter. What counts for each: main.js (search for "ach."). A tier with `title` gives a title to wear;
 * titleStyle "rainbow" draws it in the colours of the rainbow (achievements pack 1.6.3). */
export const ACHIEVEMENTS = [
  one("visit", "Über den Wolken", "Zum ersten Mal die Himmelswelt betreten"),
  one("gates", "Torbauer", "Ein Himmelstor gebaut und entzündet"),
  { id: "realms", tiers: [
    { at: 3, name: "Wolkenwanderer", desc: "3 Reiche der Himmelswelt betreten" },
    { at: 6, name: "Sechs auf einen Streich", desc: "Alle 6 Reiche der Himmelswelt betreten", title: "Wolkenwanderer" },
  ] },
  { id: "items", tiers: [
    { at: 1, name: "Fundsache", desc: "Das erste Fundstück an einem Wahrzeichen geholt" },
    { at: 6, name: "Sammler der Lüfte", desc: "Alle 6 Fundstücke der Himmelswelt geholt" },
  ] },
  { id: "pillars", tiers: [
    { at: 1, name: "Lichtbringer", desc: "Eine Säule auf der Startinsel geweckt" },
    { at: 3, name: "Säulen des Himmels", desc: "3 Säulen auf der Startinsel geweckt" },
  ] },
  one("rainbow", "Farbenbringer", "In der Himmelswelt gewesen, als der Regenbogen wieder stand", "Regenbogenhüter", "rainbow"),
  one("heart", "Herz des Himmels", "Ein Himmelsherz vom Altar genommen"),
  one("secret", "Herzgeflüster", "Vom Himmelsherz das Geheimnis der Regenbogenelytra erfahren", "Herzflüsterer"),
  one("elytra", "Regenbogenschmied", "Eine Regenbogenelytra gebaut"),
  { id: "flown", tiers: [
    { at: 1 * KM, name: "Regenbogenflieger", desc: "1 km mit der Regenbogenelytra geflogen" },
    { at: 10 * KM, name: "Irgendwo über dem Regenbogen", desc: "10 km mit der Regenbogenelytra geflogen", title: "Regenbogenreiter", titleStyle: "rainbow" },
  ] },
  { id: "falls", tiers: [
    { at: 1, name: "Wolkenschlucker", desc: "Durch die Wolken gefallen und wieder ausgespuckt worden" },
    { at: 25, name: "Fallobst", desc: "25-mal durch die Wolken gefallen", title: "Fallobst" },
  ] },
].map((a) => ({ id: `${SOURCE}_${a.id}`, group: GROUP, counter: `${SOURCE}_${a.id}`, tiers: a.tiers }));

/** How many of the realms 1..6 a mask names. */
export const realmsIn = (mask) => [1, 2, 3, 4, 5, 6].filter((r) => mask & (1 << r)).length;

/**
 * What is known about a player, and what a new value changes. Counters never go down.
 * @returns {boolean} whether it changed
 */
export function raise(counters, name, value) {
  if (!(value > (counters[name] ?? 0))) return false;
  counters[name] = value;
  return true;
}

/** The messages that tell the achievements pack what there is (one each: a script event carries little text). */
export function registration() {
  return [{ v: 1, source: SOURCE, forget: true }, ...ACHIEVEMENTS.map((add) => ({ v: 1, source: SOURCE, add }))];
}
