// The achievements of the clockwork city. No game API in here (node --test).
//
// They belong to this pack, not to the achievements pack: this pack says which there are and counts for them, the
// achievements pack (mcportal_achievements 1.5.0 or newer) shows, announces and keeps them. Neither needs the other:
// without the achievements pack nothing is announced - the counting goes on here (ach_game.js) and is handed over as
// soon as it runs; without this pack the achievements pack simply does not know these.
// Everything carries the name of this pack in front, the achievements pack insists on that.
import { AREAS, KINDS } from "./fauna.js";

export const SOURCE = "uhrwerk";
const GROUP = "Uhrwerkstadt";

/** The kinds of creatures in a fixed order: their place is their bit in what a player has beaten or met. */
export const FOES = Object.keys(KINDS).filter((k) => KINDS[k].foe);
export const FRIENDS = Object.keys(KINDS).filter((k) => !KINDS[k].foe);

const one = (id, name, desc, title) => ({ id, tiers: [{ at: 1, name, desc, ...(title ? { title } : {}) }] });

/** id = counter. What counts for each: main.js (search for "ach."). A tier with `title` gives a title to wear -
 * on purpose there are many: somebody always wears one the others ask about. */
export const ACHIEVEMENTS = [
  one("visit", "Im Takt der Stadt", "Zum ersten Mal die Uhrwerkstadt betreten"),
  one("gates", "Aufgezogen", "Ein Uhrwerktor gebaut und mit dem Aufziehschlüssel geöffnet"),
  { id: "quarters", tiers: [
    { at: 3, name: "Stadtbummel", desc: "3 Gebiete der Uhrwerkstadt betreten" },
    { at: AREAS.length, name: "Einmal ums Zifferblatt", desc: "Die Altstadt und alle 6 Viertel der Uhrwerkstadt betreten", title: "Stadtstreicher" },
  ] },
  { id: "parts", tiers: [
    { at: 1, name: "Fundstück mit Unruh", desc: "Ein Uhrteil selbst im Großen Uhrturm eingesetzt" },
    { at: 3, name: "Uhrmachergeselle", desc: "3 Uhrteile selbst im Großen Uhrturm eingesetzt" },
    { at: 6, name: "Uhrmachermeister", desc: "6 Uhrteile selbst im Großen Uhrturm eingesetzt", title: "Uhrmachermeister" },
  ] },
  one("wake", "Es werde Licht", "In der Uhrwerkstadt gewesen, als ein Viertel erwachte"),
  one("clock", "Die Große Uhr geht wieder", "In der Uhrwerkstadt gewesen, als alle sechs Viertel wach waren", "Hüter der Zeit"),
  { id: "foes", tiers: [
    { at: 1, name: "Rostlöser", desc: "Einen Feind der schlafenden Viertel besiegt" },
    { at: 10, name: "Entroster", desc: "10 Feinde der schlafenden Viertel besiegt" },
    { at: 25, name: "Schrottplatz", desc: "25 Feinde der schlafenden Viertel besiegt", title: "Entroster" },
  ] },
  { id: "kinds", tiers: [{ at: FOES.length, name: "Kobold-Schreck", desc: `Alle ${FOES.length} Arten von Feinden der Uhrwerkstadt besiegt` }] },
  { id: "goblins", tiers: [{ at: 10, name: "Schlüsseldienst", desc: "10 Uhrwerk-Kobolde besiegt" }] },
  one("tamed", "Blechfreund", "Einen Glutkater oder eine Blechkatze gezähmt"),
  { id: "friends", tiers: [{ at: FRIENDS.length, name: "Stadtführer", desc: `Alle ${FRIENDS.length} friedlichen Wesen der Uhrwerkstadt aus der Nähe gesehen`, title: "Uhrwerk-Tierfreund" }] },
  { id: "falls", tiers: [
    { at: 1, name: "Dampfbad", desc: "In den Dampf gefallen und wieder ausgespuckt worden" },
    { at: 25, name: "Dauergast im Dampf", desc: "25-mal in den Dampf gefallen", title: "Dampfnudel" },
  ] },
  one("midnight", "Zeit ist relativ", "Um Mitternacht auf dem Platz vor dem Großen Uhrturm gestanden"),
].map((a) => ({ id: `${SOURCE}_${a.id}`, group: GROUP, counter: `${SOURCE}_${a.id}`, tiers: a.tiers }));

/** How many bits a mask has: gebiete, kinds of foes, kinds of friends. */
export const bitsIn = (mask) => { let n = 0; for (let m = mask; m; m >>>= 1) n += m & 1; return n; };

/** Midnight for "Zeit ist relativ": the game's day has 24000 ticks, midnight is 18000; half an hour either side. */
export const isMidnight = (timeOfDay) => timeOfDay >= 17500 && timeOfDay <= 18500;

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
