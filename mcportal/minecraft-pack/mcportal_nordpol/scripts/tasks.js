// The story of the north pole as rules, without the game (node --test): what has to be done, what counts, what the
// elves say, which achievements there are. quest.js plays it.
//
// Five tasks, in any order. Each one that is done lights one more ring of lights on the great tree:
//   post    the wish letters the storm has scattered are found (walk up to them)
//   werk    the workshop gets wood, wool and coal (talk to Werkmeister Span with the goods in the inventory)
//   back    the bakery gets pastries (talk to Bäckerin Zimt)
//   gesch   the presents at the lake and in the cave are found
//   stall   eight tamed reindeer have been brought to the stable - from then on Stallmeister Huf hands out saddles
// With all five rings alight the star shows on the Star Peak. Whoever picks it up carries it to the top of the tree;
// there the dome builds itself again, the storm ends, and Santa Claus hands out his trousers.

export const TASKS = ["post", "werk", "back", "gesch", "stall"];
export const NEED = { letters: 8, gifts: 10, log: 16, wool: 8, coal: 8, baked: 16, stall: 8 };
export const SADDLE = "mcfs:rentiersattel", HOSE = "mcfs:weihnachtshose";

/** The story at its beginning. star: "none" (not to be seen yet), "peak" (lies on the Star Peak), "held", "set". */
export const fresh = () => ({ lit: 0, dome: false, star: "none", done: [], letters: [], gifts: [], log: 0, wool: 0, coal: 0, baked: 0, stall: 0 });

/** Fills what an older or broken save lacks. */
export function mend(saved) {
  const s = { ...fresh(), ...(saved && typeof saved === "object" ? saved : {}) };
  for (const k of ["done", "letters", "gifts"]) if (!Array.isArray(s[k])) s[k] = [];
  s.done = s.done.filter((t) => TASKS.includes(t));
  s.lit = s.done.length;
  if (s.star === "set") s.dome = true;
  return s;
}

/** What an item is worth to the workshop or the bakery: [kind, amount each] or null. */
export function worth(typeId) {
  const id = typeId.replace("minecraft:", "");
  if (/(_log|_stem|_wood|_hyphae)$/.test(id)) return ["log", 1];
  if (/_wool$/.test(id)) return ["wool", 1];
  if (id === "coal" || id === "charcoal") return ["coal", 1];
  if (id === "cookie") return ["baked", 1];
  if (id === "bread") return ["baked", 2];
  if (id === "pumpkin_pie") return ["baked", 4];
  if (id === "cake") return ["baked", 8];
  return null;
}
const WANTS = { span: ["log", "wool", "coal"], zimt: ["baked"] };
const TASK_OF = { span: "werk", zimt: "back" };

/** An elf takes what it still needs from what the player carries. stacks: [{slot, typeId, amount}].
 *  Returns { take: [{slot, amount}], got: {kind: n} } and changes the story. */
export function deliver(story, elf, stacks) {
  const take = [], got = {};
  for (const st of stacks) {
    const w = worth(st.typeId);
    if (!w || !(WANTS[elf] ?? []).includes(w[0])) continue;
    const [kind, each] = w, left = NEED[kind] - story[kind];
    if (left <= 0) continue;
    const n = Math.min(st.amount, Math.ceil(left / each));
    story[kind] = Math.min(NEED[kind], story[kind] + n * each);
    got[kind] = (got[kind] ?? 0) + n * each;
    take.push({ slot: st.slot, amount: n });
  }
  return { take, got };
}

/** Marks every task as done whose need is met. Returns the tasks that are new - each lights a ring. */
export function settle(story) {
  const met = {
    post: story.letters.length >= NEED.letters,
    werk: story.log >= NEED.log && story.wool >= NEED.wool && story.coal >= NEED.coal,
    back: story.baked >= NEED.baked,
    gesch: story.gifts.length >= NEED.gifts,
    stall: story.stall >= NEED.stall,
  };
  const fresh_ = TASKS.filter((t) => met[t] && !story.done.includes(t));
  story.done.push(...fresh_);
  story.lit = story.done.length;
  if (story.lit >= TASKS.length && story.star === "none") story.star = "peak";
  return fresh_;
}

/** How the world is built for this story: what plan.js paints differently. */
export const look = (story) => ({ lit: story.lit, dome: story.dome, star: story.star === "set" });

const left = (story, kind) => Math.max(0, NEED[kind] - story[kind]);
const NAMES = { flocke: "Oberelf Flocke", span: "Werkmeister Span", siegel: "Postelfe Siegel", zimt: "Bäckerin Zimt", huf: "Stallmeister Huf", glocke: "Elfe Glöckchen" };
export const ELVES = Object.keys(NAMES);

/** What an elf says right now. */
export function says(elf, story) {
  const n = `§f${NAMES[elf] ?? "Elf"}§7: `, done = (t) => story.done.includes(t);
  if (story.star === "set") {
    return n + ({
      flocke: "Die Kuppel steht, der Stern leuchtet – das haben wir euch zu verdanken. Frohe Weihnachten!",
      span: "Hörst du das Hämmern? Die Werkstatt läuft wieder Tag und Nacht.",
      siegel: "Alle Wunschzettel sind sortiert. Dieses Jahr bekommt jedes Kind, was es sich gewünscht hat.",
      zimt: "Nimm dir ein Plätzchen, es sind genug da!",
      huf: "Die Rentiere sind startklar. Guten Flug!",
      glocke: "Sieh nur, wie die Kuppel in allen Farben schimmert!",
    }[elf] ?? "Frohe Weihnachten!");
  }
  switch (elf) {
    case "flocke": {
      if (story.star === "held") return n + "Der Stern ist geborgen! Bringt ihn zur Spitze des großen Baums – dort oben kommt nur an, wer fliegt.";
      if (story.star === "peak") return n + "Alle fünf Ringe leuchten! Jetzt fehlt nur noch der Stern. Er liegt auf dem Sternengipfel im Norden – dorthin trägt dich nur ein Rentier.";
      const open = [
        !done("post") && `Wunschzettel finden (${story.letters.length}/${NEED.letters})`,
        !done("werk") && "der Werkstatt Holz, Wolle und Kohle bringen",
        !done("back") && "der Backstube Gebäck bringen",
        !done("gesch") && `Geschenke am See und in der Kristallhöhle bergen (${story.gifts.length}/${NEED.gifts})`,
        !done("stall") && `Rentiere zähmen und zum Stall führen (${story.stall}/${NEED.stall})`,
      ].filter(Boolean);
      return n + `Die Kuppel ist zerbrochen, und der Sturm hat alles durcheinandergeweht. Für jede Aufgabe, die ihr schafft, leuchtet ein Ring am großen Baum (${story.lit}/${TASKS.length}). Noch zu tun: ${open.join("; ")}.`;
    }
    case "span":
      if (done("werk")) return n + "Holz, Wolle, Kohle – alles da. Die Werkstatt läuft wieder!";
      return n + `Die Werkstatt steht still. Mir fehlen noch ${[left(story, "log") && `${left(story, "log")} Baumstämme`, left(story, "wool") && `${left(story, "wool")} Wolle`, left(story, "coal") && `${left(story, "coal")} Kohle`].filter(Boolean).join(", ")}. Bring sie mir einfach mit.`;
    case "siegel":
      if (done("post")) return n + "Alle Wunschzettel sind wieder da. Danke!";
      return n + `Der Wind hat die Wunschzettel über den ganzen Nordpol verteilt. ${story.letters.length} von ${NEED.letters} sind zurück – sie liegen im Schnee rund um das Dorf, geh einfach zu ihnen hin.`;
    case "zimt":
      if (done("back")) return n + "Der Ofen glüht, die Elfen sind satt. So lässt es sich arbeiten!";
      return n + `Ohne Plätzchen arbeitet hier kein Elf. Bring mir Gebäck – Kekse, Brot, Kürbiskuchen oder Kuchen. Es fehlt noch so viel wie ${left(story, "baked")} Kekse.`;
    case "huf":
      if (done("stall")) return n + "Der Stall ist voll! Jeder, der bei mir vorbeischaut, bekommt einen Rentiersattel – damit fliegen sie.";
      return n + `Meine Rentiere sind in den Wald gelaufen. Zähme sie mit Karotten und führ sie an der Leine in die Koppel. ${story.stall} von ${NEED.stall} sind zurück. Sind es acht, gibt es von mir einen Sattel, mit dem sie fliegen.`;
    default:
      return n + "Siehst du die bunten Scherben im Schnee? Das war einmal unsere Kuppel. Sie hat den Sturm draußen gehalten.";
  }
}

// ---- gifts: the saddle and the trousers --------------------------------------------------------------------------------

/** Is a gift due? mark: what stands at the player (nothing: never got one; else the game day of the last one + 1).
 *  "first": the first one; "again": a lost one may be replaced - a game day later at the earliest; null: not now.
 *  Whether the player still owns one, the caller looks up only for "again". */
export function due(mark, day) {
  if (!mark) return "first";
  return day + 1 > mark ? "again" : null;
}

// ---- the trousers ------------------------------------------------------------------------------------------------------

/** Blocks the trousers make faster on. */
export const coldGround = (typeId) => /^minecraft:(snow|snow_layer|powder_snow|ice|packed_ice|blue_ice|frosted_ice)$/.test(typeId ?? "");

/** What the deep pockets hold: [item, amount, weight, what the line says]. */
export const POCKET = [
  ["minecraft:cookie", 4, 30, "vier Kekse"],
  ["minecraft:sweet_berries", 6, 20, "eine Handvoll süße Beeren"],
  ["minecraft:snowball", 8, 15, "acht Schneebälle"],
  ["minecraft:baked_potato", 3, 12, "drei Ofenkartoffeln"],
  ["minecraft:carrot", 4, 12, "vier Karotten"],
  ["minecraft:golden_carrot", 2, 6, "zwei goldene Karotten"],
  ["minecraft:emerald", 1, 4, "einen Smaragd"],
  ["minecraft:diamond", 1, 1, "einen Diamanten"],
];
/** roll: 0 <= roll < 1. */
export function pocket(roll) {
  let at = roll * POCKET.reduce((sum, p) => sum + p[2], 0);
  for (const p of POCKET) { at -= p[2]; if (at < 0) return p; }
  return POCKET[0];
}

// ---- achievements (shown and kept by the achievements pack, counted here - see docs/05-erfolge.md) ----------------------

export const SOURCE = "nordpol";
const one = (id, name, desc, title) => ({ id, tiers: [{ at: 1, name, desc, ...(title ? { title } : {}) }] });
export const ACHIEVEMENTS = [
  one("visit", "Am Nordpol", "Zum ersten Mal den Nordpol betreten"),
  { id: "elves", tiers: [{ at: ELVES.length, name: "Elfenfreund", desc: `Mit allen ${ELVES.length} Elfen am Nordpol gesprochen`, title: "Elfenfreund" }] },
  { id: "letters", tiers: [
    { at: 1, name: "Post für den Weihnachtsmann", desc: "Einen Wunschzettel im Schnee gefunden" },
    { at: 4, name: "Eilzusteller", desc: "4 Wunschzettel gefunden", title: "Eilzusteller" },
  ] },
  { id: "gifts", tiers: [
    { at: 1, name: "Schön verpackt", desc: "Ein verlorenes Geschenk geborgen" },
    { at: 5, name: "Geschenkejäger", desc: "5 verlorene Geschenke geborgen", title: "Geschenkejäger" },
  ] },
  one("helper", "Fleißiger Wichtel", "Der Werkstatt oder der Backstube etwas gebracht"),
  { id: "tamed", tiers: [
    { at: 1, name: "Rentierfreund", desc: "Ein Rentier mit Karotten gezähmt" },
    { at: 4, name: "Rentierflüsterer", desc: "4 Rentiere gezähmt", title: "Rentierflüsterer" },
  ] },
  one("stall", "Der Stall ist voll", "Am Nordpol gewesen, als das achte Rentier im Stall ankam"),
  one("flight", "Erster Flug", "Auf einem gesattelten Rentier abgehoben"),
  one("peak", "Über allen Gipfeln", "Auf dem Sternengipfel gestanden"),
  one("star", "Sternträger", "Den Stern vom Sternengipfel geholt", "Sternträger"),
  one("xmas", "Frohe Weihnachten", "Am Nordpol gewesen, als der Stern wieder auf dem Baum saß", "Weihnachtsretter"),
  { id: "pocket", tiers: [
    { at: 1, name: "Tiefe Taschen", desc: "Ein Geschenk in der Weihnachtsmannhose gefunden" },
    { at: 12, name: "Immer etwas dabei", desc: "12 Geschenke in der Weihnachtsmannhose gefunden" },
  ] },
].map((a) => ({ ...a, id: `${SOURCE}_${a.id}`, group: "Nordpol", counter: `${SOURCE}_${a.id}` }));

/** The messages that tell the achievements pack what there is (one each: a script event carries little text). */
export function registration() {
  return [{ v: 1, source: SOURCE, forget: true }, ...ACHIEVEMENTS.map((add) => ({ v: 1, source: SOURCE, add }))];
}
