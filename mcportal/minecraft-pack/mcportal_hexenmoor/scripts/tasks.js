// The witches' trial as rules, without the game (node --test): what has to be done, what counts, what the witches
// say, which achievements there are. quest.js plays it.
//
// Four trials belong to everybody together, in any order. Each one that is passed lights a rune at the circle of stones:
//   kraut    seven moor herbs are found (walk up to them)
//   katzen   seven black cats are fed with fish and brought to the deck of the hut
//   lichter  twelve will-o'-the-wisps are caught (get close before they dodge)
//   sud      Kesselmeisterin Brodel gets what the great brew needs (talk to her with the goods in the inventory)
// With three runes alight the head witch shows herself. With all four, Besenbinderin Reisig lends practice brooms.
// The fifth trial everybody takes alone: fly through twelve rings from the broom meadow around the lake to the tip
// of the hat. Whoever passes the last ring is an apprentice; the head witch has a broom and a hat for them. The first
// apprentice lights the fifth rune, and the mist of the moor draws back.

export const TRIALS = ["kraut", "katzen", "lichter", "sud"];
export const GOODS = ["spider_eye", "sugar", "pumpkin", "redstone", "slime_ball"];
export const NEED = { herbs: 7, cats: 7, wisps: 12, spider_eye: 8, sugar: 8, pumpkin: 4, redstone: 8, slime_ball: 4, rings: 12 };
export const BROOM = "mcfs:hexenbesen", PRACTICE = "mcfs:uebungsbesen", HAT = "mcfs:hexenhut";

/** The story at its beginning. */
export const fresh = () => ({ done: [], herbs: [], cats: 0, wisps: 0, spider_eye: 0, sugar: 0, pumpkin: 0, redstone: 0, slime_ball: 0, apprentices: 0, round: 0 });

/** Fills what an older or broken save lacks. */
export function mend(saved) {
  const s = { ...fresh(), ...(saved && typeof saved === "object" ? saved : {}) };
  for (const k of ["done", "herbs"]) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ["cats", "wisps", "apprentices", "round", ...GOODS]) if (!(s[k] >= 0)) s[k] = 0;
  s.done = TRIALS.filter((t) => s.done.includes(t));
  return s;
}

/** What an item is worth to the great brew: the kind, or null. */
export function worth(typeId) {
  const id = String(typeId ?? "").replace("minecraft:", "");
  if (id === "pumpkin" || id === "carved_pumpkin") return "pumpkin";
  return GOODS.includes(id) ? id : null;
}

/** Brodel takes what she still needs from what the player carries. stacks: [{slot, typeId, amount}].
 *  Returns { take: [{slot, amount}], got: {kind: n} } and changes the story. */
export function deliver(story, stacks) {
  const take = [], got = {};
  for (const st of stacks) {
    const kind = worth(st.typeId);
    if (!kind) continue;
    const left = NEED[kind] - story[kind];
    if (left <= 0) continue;
    const n = Math.min(st.amount, left);
    story[kind] += n;
    got[kind] = (got[kind] ?? 0) + n;
    take.push({ slot: st.slot, amount: n });
  }
  return { take, got };
}

/** Marks every trial as passed whose need is met. Returns the trials that are new - each lights a rune. */
export function settle(story) {
  const met = {
    kraut: story.herbs.length >= NEED.herbs,
    katzen: story.cats >= NEED.cats,
    lichter: story.wisps >= NEED.wisps,
    sud: GOODS.every((k) => story[k] >= NEED[k]),
  };
  const fresh_ = TRIALS.filter((t) => met[t] && !story.done.includes(t));
  story.done.push(...fresh_);
  return fresh_;
}

export const allFour = (story) => story.done.length >= TRIALS.length;
/** The head witch shows herself from the third rune on. */
export const griseldaShows = (story) => story.done.length >= 3;
/** How the world is built for this story: what plan.js paints differently. */
export const look = (story) => ({ runes: Math.min(5, story.done.length + (allFour(story) && story.apprentices > 0 ? 1 : 0)) });
/** The mist draws back once there is an apprentice. */
export const cleared = (story) => story.apprentices > 0;

/** The flight: is the next ring passed? at: where the rider is, rings: [{x,y,z}], next: index of the ring that counts. */
export function ringPassed(at, rings, next, reach = 4.5) {
  const r = rings[next];
  return !!r && Math.hypot(at.x - r.x, at.y - r.y, at.z - r.z) <= reach;
}

const NAMES = { mau: "Katzenmutter Mau", salbei: "Kräuterhexe Salbei", brodel: "Kesselmeisterin Brodel", reisig: "Besenbinderin Reisig", griselda: "Oberhexe Griselda" };
export const FOLK = Object.keys(NAMES);
export const nameOf = (id) => NAMES[id] ?? "Hexe";
const GOOD_NAMES = { spider_eye: "Spinnenaugen", sugar: "Zucker", pumpkin: "Kürbisse", redstone: "Redstone", slime_ball: "Schleimbälle" };
const left = (story, kind) => Math.max(0, NEED[kind] - story[kind]);
export const missing = (story) => GOODS.filter((k) => left(story, k) > 0).map((k) => `${left(story, k)} ${GOOD_NAMES[k]}`).join(", ");

/** What a witch says right now. me: { apprentice, rings } - how far the player who asks has come in the flight. */
export function says(who, story, me = {}) {
  const n = `§d${nameOf(who)}§7: `, done = (t) => story.done.includes(t), four = allFour(story);
  switch (who) {
    case "mau": {
      if (me.apprentice) return n + "Sieh an, ein Lehrling! Meine Katzen haben es gleich gewusst.";
      const open = [
        !done("kraut") && `Kräuterkunde – sieben Moorkräuter finden (${story.herbs.length}/${NEED.herbs})`,
        !done("katzen") && `Katzenjammer – meine sieben Katzen heimbringen (${story.cats}/${NEED.cats})`,
        !done("lichter") && `Irrlichterfang – zwölf Irrlichter fangen (${story.wisps}/${NEED.wisps})`,
        !done("sud") && "Der große Sud – Brodel in der Braustube die Zutaten bringen",
      ].filter(Boolean);
      const cats = done("katzen") ? "Alle sieben sind wieder da. Du hast ein Händchen für Katzen."
        : `Meine Katzen streunen im Moor. Gib einer rohen Fisch, dann folgt sie dir – bring sie hier herauf auf die Plattform. ${story.cats} von ${NEED.cats} sind zurück.`;
      if (four) return n + `${cats} Alle vier Runen leuchten! Jetzt fehlt nur noch deine Flugprüfung – geh zu Reisig auf die Besenwiese im Norden.`;
      return n + `Du willst Hexe werden? Dann zeig, was du kannst. Vier Prüfungen legt ihr gemeinsam ab, jede lässt eine Rune an den Zirkelsteinen leuchten (${story.done.length}/${TRIALS.length}). Noch offen: ${open.join("; ")}. ${cats}`;
    }
    case "salbei": {
      const herbs = done("kraut") ? "Alle sieben Moorkräuter sind beisammen."
        : `Sieben Moorkräuter wachsen im Moor verstreut. Sie leuchten grün und schweben in Handhöhe – geh einfach zu ihnen hin. ${story.herbs.length} von ${NEED.herbs} sind gefunden.`;
      const wisps = done("lichter") ? "Und Irrlichter habe ich nun genug für alle Laternen."
        : `Und fang mir Irrlichter für die Laternen: die blaugrünen über dem Schlamm. Du musst nah heran, bevor sie ausweichen. ${story.wisps} von ${NEED.wisps}. Die fahlgelben lass in Ruhe – das sind Irrwische.`;
      return n + `${herbs} ${wisps}`;
    }
    case "brodel":
      if (done("sud")) return n + "Der große Sud brodelt, wie er soll. Riechst du das? Nein? Besser so.";
      return n + `Für den großen Sud fehlen mir noch ${missing(story)}. Bring sie einfach mit – ich nehme, was ich brauche, auch in mehreren Gängen.`;
    case "reisig":
      if (me.apprentice) return n + "Dein eigener Besen fliegt besser als meine Übungsbesen, was? Hab ich doch gesagt.";
      if (!four) return n + `Besen verleihe ich erst, wenn alle vier Runen leuchten (${story.done.length}/${TRIALS.length}). Vorher fliegt mir hier keiner.`;
      return n + `Nimm den Übungsbesen in die Hand und benutze ihn – schon sitzt du drauf. Er fliegt, wohin du schaust; mit der Sprungtaste steigt er. Flieg durch die zwölf Ringe, von hier um den See bis zur Hutspitze. Du bist bei Ring ${Math.min(NEED.rings, (me.rings ?? 0) + 1)} von ${NEED.rings}. Zeit hast du, so viel du willst.`;
    case "griselda":
      if (me.apprentice) return n + "Lehrling bist du nun – Hexe wirst du erst, wenn du dreihundert Jahre geübt hast. Besen und Hut hast du von mir. Verlierst du sie, komm wieder.";
      if (!four) return n + `Hm. Drei Runen. Ich habe schon Schlechtere gesehen. Bringt die vierte zum Leuchten, dann reden wir über das Fliegen.`;
      return n + "Vier Runen. Nicht übel. Jetzt die Flugprüfung: Reisig auf der Besenwiese leiht dir einen Besen. Wer durch alle zwölf Ringe fliegt, den nehme ich als Lehrling.";
    default:
      return n + "Hihihi.";
  }
}

/** Lines the fluttering books read out: the way in, and a little of the story. */
export const BOOK_LINES = [
  "„Wasser, Netherwarze, dann der braune Pilz: So beginnt jeder Flug.“",
  "„Süßbeeren machen den Sud dornig, Kakao macht ihn bitter.“",
  "„Leuchtbeeren, dann Glowstonestaub – erst wenn er leuchtet, trägt er.“",
  "„Der Endstab ist das Letzte. Ohne ihn bleibt jede Hexe am Boden.“",
  "„Griselda wohnt seit siebenhundert Jahren unter diesem Hut. Sie sagt, es seien dreihundert.“",
  "„Ein Irrwisch ist fahlgelb. Wer ihm folgt, sieht drei Atemzüge lang gar nichts mehr.“",
  "„Wer einer Ochsenunke auf den Rücken springt, fliegt höher als mancher Besen.“",
  "„Die Alraune schreit, wenn man sie zieht. Mit Knochenmehl gefüttert, schweigt sie.“",
  "„Vogelscheuchen schlafen nur, solange niemand ihre Kürbisse anrührt.“",
  "„Nebelhexen waren einmal Lehrlinge. Sie haben die Flugprüfung nie bestanden.“",
];

// ---- gifts: brooms and hat ----------------------------------------------------------------------------------------------

/** Is a gift due? mark: what stands at the player (nothing: never got one; else the game day of the last one + 1).
 *  "first": the first one; "again": a lost one may be replaced - a game day later at the earliest; null: not now. */
export function due(mark, day) {
  if (!mark) return "first";
  return day + 1 > mark ? "again" : null;
}

// ---- achievements (shown and kept by the achievements pack, counted here - see docs/05-erfolge.md) ----------------------

export const SOURCE = "hexenmoor";
export const SIPS = ["modrig", "dorn", "bitter", "glimm", "leucht"];
const one = (id, name, desc, title) => ({ id, tiers: [{ at: 1, name, desc, ...(title ? { title } : {}) }] });
export const ACHIEVEMENTS = [
  one("visit", "Im Hexenmoor", "Zum ersten Mal das Hexenmoor betreten"),
  { id: "folk", tiers: [{ at: FOLK.length, name: "Hexenbekanntschaft", desc: `Mit allen ${FOLK.length} Hexen der Hütte gesprochen`, title: "Hexenfreund" }] },
  { id: "sips", tiers: [{ at: SIPS.length, name: "Vorkoster", desc: "Jeden der fünf Zwischensude getrunken", title: "Vorkoster" }] },
  { id: "herbs", tiers: [
    { at: 1, name: "Moorkraut", desc: "Ein Moorkraut gefunden" },
    { at: 4, name: "Kräuterhexe", desc: "4 Moorkräuter gefunden", title: "Kräuterhexe" },
  ] },
  { id: "cats", tiers: [
    { at: 1, name: "Miez, miez", desc: "Eine schwarze Katze zur Hütte gebracht" },
    { at: 3, name: "Katzenflüsterer", desc: "3 schwarze Katzen zur Hütte gebracht", title: "Katzenflüsterer" },
  ] },
  { id: "wisps", tiers: [
    { at: 1, name: "Gefangen!", desc: "Ein Irrlicht gefangen" },
    { at: 6, name: "Irrlichtfänger", desc: "6 Irrlichter gefangen", title: "Irrlichtfänger" },
  ] },
  one("helper", "Zutatenbote", "Brodel etwas für den großen Sud gebracht"),
  one("runes", "Vier Runen", "Im Hexenmoor gewesen, als die vierte Rune aufleuchtete"),
  one("fooled", "Geblendet", "Einem Irrwisch zu nahe gekommen"),
  one("bounce", "Hoch hinaus", "Von einer Ochsenunke in die Luft gefedert"),
  one("scream", "Ohrenbetäubend", "Eine Alraune aus dem Beet gezogen"),
  one("scare", "Kürbisdieb", "Eine Vogelscheuche geweckt"),
  one("flight", "Abgehoben", "Zum ersten Mal auf einem Besen geflogen"),
  { id: "rings", tiers: [
    { at: 1, name: "Erster Ring", desc: "Durch den ersten Ring der Flugprüfung geflogen" },
    { at: NEED.rings, name: "Besenpilot", desc: "Durch alle zwölf Ringe geflogen", title: "Besenpilot" },
  ] },
  one("apprentice", "Hexenlehrling", "Von der Oberhexe zum Lehrling ernannt", "Hexenlehrling"),
].map((a) => ({ ...a, id: `${SOURCE}_${a.id}`, group: "Hexenmoor", counter: `${SOURCE}_${a.id}` }));

/** The messages that tell the achievements pack what there is (one each: a script event carries little text). */
export function registration() {
  return [{ v: 1, source: SOURCE, forget: true }, ...ACHIEVEMENTS.map((add) => ({ v: 1, source: SOURCE, add }))];
}
