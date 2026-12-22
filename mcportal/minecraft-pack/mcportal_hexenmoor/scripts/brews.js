// Hexenmoor (M34) - the brews: what each of them does when it is drunk. Pure: no @minecraft/server.
//
// The chain at the brewing stand is data (recipes/brew_*.json, written by tools/make_hexenmoor.py). Every brew on the
// way is a good potion by itself, each stronger and longer than the one before - whoever drinks one has used the
// bottle up and chooses between the effect now and brewing on.
// effects: [effect id, amplifier (0 = level I)]. minutes: how long all of them last.

export const TRAVEL = "mcfs:hexenflug_trank";

export const BREWS = {
  "mcfs:modriger_sud": {
    key: "modrig", name: "Modriger Sud", minutes: 3, particle: "mcfs:hm_spore",
    effects: [["regeneration", 0]], fed: true,
    say: "§6Modriger Sud§7: Es schmeckt nach Waldboden. Du bist satt, und deine Wunden schließen sich (3 Minuten).",
  },
  "mcfs:dornensud": {
    key: "dorn", name: "Dornensud", minutes: 5, particle: "mcfs:hm_thorn",
    effects: [["resistance", 0]], thorns: 3,
    say: "§cDornensud§7: Deine Haut wird hart und stachelig. Wer dich im Nahkampf trifft, sticht sich selbst (5 Minuten).",
  },
  "mcfs:bitterer_sud": {
    key: "bitter", name: "Bitterer Sud", minutes: 8, particle: "mcfs:hm_ember",
    effects: [["haste", 1], ["speed", 0]],
    say: "§6Bitterer Sud§7: Hellwach! Deine Hände fliegen, deine Füße auch (8 Minuten).",
  },
  "mcfs:glimmender_sud": {
    key: "glimm", name: "Glimmender Sud", minutes: 10, particle: "mcfs:hm_firefly",
    effects: [["fire_resistance", 0], ["night_vision", 0], ["water_breathing", 0]],
    say: "§eGlimmender Sud§7: Glühwürmchen tanzen um dich. Feuer, Dunkelheit und Wasser können dir nichts anhaben (10 Minuten).",
  },
  "mcfs:leuchtender_sud": {
    key: "leucht", name: "Leuchtender Sud", minutes: 15, particle: "mcfs:hm_gold",
    effects: [["strength", 0], ["speed", 1], ["jump_boost", 1], ["absorption", 1]],
    say: "§eLeuchtender Sud§7: Licht fährt durch dich hindurch. Stärke, Tempo, Sprungkraft und vier Extra-Herzen (15 Minuten).",
  },
};

/** The steps of the chain, in order - for /hexenmoor rezept and for the test at the console. */
export const CHAIN = [
  { reagent: "minecraft:nether_wart", what: "Netherwarze", where: "Netherfestung", out: "minecraft:potion", name: "Seltsamer Trank" },
  { reagent: "minecraft:brown_mushroom", what: "Brauner Pilz", where: "Sumpf, dunkler Wald", out: "mcfs:modriger_sud", name: "Modriger Sud" },
  { reagent: "minecraft:sweet_berries", what: "Süßbeeren", where: "Taiga", out: "mcfs:dornensud", name: "Dornensud" },
  { reagent: "minecraft:cocoa_beans", what: "Kakaobohnen", where: "Dschungel", out: "mcfs:bitterer_sud", name: "Bitterer Sud" },
  { reagent: "minecraft:glow_berries", what: "Glühbeeren", where: "üppige Höhlen", out: "mcfs:glimmender_sud", name: "Glimmender Sud" },
  { reagent: "minecraft:glowstone_dust", what: "Glowstonestaub", where: "Nether", out: "mcfs:leuchtender_sud", name: "Leuchtender Sud" },
  { reagent: "minecraft:end_rod", what: "Endstab", where: "Endstadt", out: TRAVEL, name: "Hexenflug-Trank" },
];

/** The recipe as lines for the chat. */
export function recipeText() {
  const lines = CHAIN.map((s, i) => `§7${i + 1}. §f+ ${s.what} §8(${s.where}) §7→ §${i === CHAIN.length - 1 ? "d" : "e"}${s.name}`);
  return ["§dSo braust du den Hexenflug-Trank §7(Braustand, sieben Schritte, immer die Flasche aus dem Schritt davor):", "§7Start: §fWasserflasche", ...lines,
    "§7Jeder Sud auf dem Weg ist selbst ein guter Trank. Wer ihn trinkt, braut mit dieser Flasche nicht weiter."].join("\n");
}

/** What is left of a brew a player drank: { key, until } from the stored text, or null when it is over. */
export function activeBrew(stored, now) {
  if (!stored) return null;
  try {
    const a = JSON.parse(stored);
    return a && typeof a.until === "number" && a.until > now && Object.values(BREWS).some((b) => b.key === a.key) ? a : null;
  } catch { return null; }
}
export const brewByKey = (key) => Object.values(BREWS).find((b) => b.key === key) ?? null;
