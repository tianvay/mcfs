// How players learn that there is a sky world: a letter, colours flickering in the night sky, a humming amethyst shard.
// No game API in here (node --test). What happens in the game: news_game.js.

export const LETTER = "mcfs:himmelsbrief";

/** The letter: what it says first, and its two pages. Colour codes as in chat. */
export const PAGES = {
  cover: {
    title: "Himmelsbrief",
    body: [
      "§oDieser Brief ist dir vom Himmel vor die Füße gesegelt.§r",
      "",
      "Hoch über den Wolken liegt eine Welt aus schwebenden Inseln. Über ihr stand einst ein §cR§6e§eg§ae§bn§9b§do§cg§6e§en§r – "
      + "aber er ist zerbrochen. Seine sechs Farben sind in sechs Reiche gefallen, und seitdem ist der Himmel dort oben fahl.",
      "",
      "Wer ein §bHimmelstor§r baut, kann hinauf und die Farben zurückbringen.",
    ].join("\n"),
    buttons: ["Wie baue ich ein Himmelstor?", "Was erwartet mich dort?", "Brief zusammenfalten"],
  },
  gate: {
    title: "Das Himmelstor",
    body: [
      "§l1. Himmelstor-Stein§r",
      "Werkbank: 8 §fSteinziegel§r rund um 1 §dAmethystsplitter§r. Das gibt 4 Steine.",
      "",
      "§l2. Der Rahmen§r",
      "Baue aus den Steinen einen Rahmen wie für ein Netherportal: die Öffnung §f2 breit und 3 hoch§r. "
      + "Dafür reichen 10 Steine, die Ecken dürfen fehlen.",
      "",
      "§l3. Himmelsfunke§r",
      "Werkbank: 1 §dAmethystsplitter§r + 1 §fFeder§r + 1 §eGlowstonestaub§r.",
      "",
      "§l4. Entzünden§r",
      "Benutze den Himmelsfunken am Rahmen. Bleib dann einen Moment im Tor stehen.",
      "",
      "§7Amethyst wächst in Geoden unter der Erde. Zurück geht es durch das Tor auf der Startinsel.",
    ].join("\n"),
  },
  world: {
    title: "Über den Wolken",
    body: [
      "Sechs §bReiche§r liegen rund um die Startinsel. In jedem ist eine Farbe des Regenbogens gelandet und steckt in "
      + "einem §6Fundstück§r am Wahrzeichen – folge dem Lichtstrahl.",
      "",
      "Bring die Fundstücke zu den sechs §fSäulen§r der Startinsel. Jede Säule, die leuchtet, gibt dem Himmel eine "
      + "Farbe zurück: Das Reich, aus dem sie kam, ist nicht länger fahl.",
      "",
      "Leuchten alle sechs, steht der Regenbogen wieder über der Startinsel, und in ihrer Mitte erwacht das "
      + "§6Himmelsherz§r. Man sagt, es flüstert dem, der es nimmt, ein Geheimnis zu.",
      "",
      "§7Keine Angst vor dem Abgrund: Wer durch die Wolken fällt, landet wieder auf festem Boden.",
    ].join("\n"),
  },
};

export const CALL_EVERY = 20 * 60;   // ticks between two chances that a colour flickers in the sky of the Overworld
export const CALL_CHANCE = 0.2;      // ... per player; so about every five minutes of a night
export const CALL_TEXT = "§oHoch am Nachthimmel flackert kurz etwas §cb§6u§en§at§be§9s§r§o auf …";
export const SHARD_TEXT = "§dDer Amethystsplitter in deiner Tasche summt leise und zieht nach oben. §7Im Himmelsbrief steht, warum.";

/** Night in the Overworld (time of day 0..23999): the flicker is seen only then. */
export const isNight = (time) => time >= 13000 && time < 23000;

/**
 * Does this player get a letter now? Only who has never been in the sky world, and carries none.
 * @returns {"first"|"again"|null} first: with a greeting; again: they lost it
 */
export function letterDue({ been, carries, got }) {
  if (been || carries) return null;
  return got ? "again" : "first";
}
