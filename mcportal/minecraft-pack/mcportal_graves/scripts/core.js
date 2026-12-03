// Grabsteine - rules and texts without @minecraft/server (tests/core.test.mjs).

export const GRAVE_ID = "mcfs:grave";
export const PROP_PREFIX = "mcfs_grave:";
/** stones that stay per player; with one more death the oldest goes, with whatever is still in it */
export const KEEP_PER_PLAYER = 5;
/** part of the experience that waits in the stone; the rest is gone */
export const XP_SHARE = 0.5;

// slots of the stone's container: the player's inventory keeps its numbers, then armour and the second hand
export const INVENTORY_SLOTS = 36;
export const EQUIPMENT = ["Head", "Chest", "Legs", "Feet", "Offhand"];
export const equipmentSlot = (i) => INVENTORY_SLOTS + i;

export const STATE_FULL = "full";       // things are waiting
export const STATE_TAKEN = "taken";     // the owner fetched them
export const STATE_PLAIN = "plain";     // there was nothing to keep

const DIM_NAMES = {
  "minecraft:overworld": "Oberwelt", "minecraft:nether": "Nether", "minecraft:the_end": "Ende",
  "mcfs:skybound": "Himmelswelt",
};
export const dimName = (id) => DIM_NAMES[id] ?? String(id).replace(/^[a-z0-9_]+:/, "");

// ---------- German time (the script engine knows only UTC for sure; same rule as the holidays pack) ----------

const HOUR = 3600000;

function lastSundayUtc(year, month0) {
  const d = new Date(Date.UTC(year, month0 + 1, 0));
  return Date.UTC(year, month0, d.getUTCDate() - d.getUTCDay());
}

export function berlinOffset(ms) {
  const y = new Date(ms).getUTCFullYear();
  const summer = ms >= lastSundayUtc(y, 2) + HOUR && ms < lastSundayUtc(y, 9) + HOUR;
  return (summer ? 2 : 1) * HOUR;
}

const pad = (n) => String(n).padStart(2, "0");

/** "03.12.2026 um 17:42 Uhr" */
export function formatWhen(ms) {
  const t = new Date(ms + berlinOffset(ms));
  return `${pad(t.getUTCDate())}.${pad(t.getUTCMonth() + 1)}.${t.getUTCFullYear()} um ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())} Uhr`;
}

// ---------- rules ----------

export const xpKept = (total) => Math.max(0, Math.floor((Number(total) || 0) * XP_SHARE));

/** ids of the stones of `owner` that have to go so that only the newest `keep` stay */
export function surplus(graves, owner, keep = KEEP_PER_PLAYER) {
  return graves.filter((g) => g.owner === owner).sort((a, b) => b.t - a.t).slice(keep).map((g) => g.id);
}

/** what the portal gets: no more than it shows */
export function listEntry(g) {
  return { id: g.id, owner: g.owner, t: g.t, dim: g.dim, x: Math.floor(g.x), y: Math.floor(g.y), z: Math.floor(g.z), state: g.state };
}

// ---------- texts ----------

export const nameTag = (g) => `§7† §f${g.owner}`;

/** lines for whoever uses the stone; `mine` = it is the stone of the one who asks */
export function inscription(g, mine) {
  const lines = [`§7† §f${g.owner}§7 starb hier am §f${formatWhen(g.t)}§7.`];
  if (g.state === STATE_FULL && !mine) lines.push(`§7Die Sachen liegen noch im Stein – nur ${g.owner} kann sie holen.`);
  else if (g.state === STATE_TAKEN) lines.push("§7Der Stein ist leer, die Sachen wurden abgeholt.");
  return lines;
}

export function respawnHint(g) {
  const where = `§e${Math.floor(g.x)} ${Math.floor(g.y)} ${Math.floor(g.z)}§6 (${dimName(g.dim)})`;
  return g.state === STATE_FULL
    ? `§6Dein Grabstein steht bei ${where}. Klicke ihn an, dann bekommst du deine Sachen zurück.`
    : `§6Dein Grabstein steht bei ${where}.`;
}

export function takenMessage(xp, dropped) {
  let text = "§aDu hast deine Sachen zurück.";
  if (xp > 0) text += ` §7(+${xp} Erfahrung)`;
  if (dropped === 1) text += " §6Ein Stapel passte nicht mehr ins Inventar und liegt vor dir.";
  else if (dropped > 1) text += ` §6${dropped} Stapel passten nicht mehr ins Inventar und liegen vor dir.`;
  return text;
}
