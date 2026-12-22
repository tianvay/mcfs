"use strict";
// Tab "Funktionen" (M17): everyone sees the features that run, with the recipes of their own items;
// the admin also sees the switched-off ones and switches them. Uses helpers from app.js.

const PACK_STATE = {
  on: ["✓ an", "on"],
  off: ["aus", "off"],
  pending_on: ["⏳ an nach Neustart", "pending"],
  pending_off: ["⏳ aus nach Neustart", "pending"],
  failed: ["✗ nicht gestartet", "failed"],
};
let packsKey = null;
let packsShop = null;   // what the Sterntaler shop sells, shown with its feature

function packsVisible() { return !$("#tab-features").hidden; }

async function loadPacks() {
  const err = $("#packs-error");
  try {
    packsShop = await api("GET", "/api/sterntaler").catch(() => null);
    if (admin) renderPacks(await api("GET", "/api/packs"));
    else renderPacks({ ...(await api("GET", "/api/features")), writable: true, restart_needed: false, public: true });
  } catch (e) {
    err.hidden = false;
    err.textContent = e.message;
  }
}

function itemPicture(item, cls) {
  const box = el("div", { className: cls, title: item.name });
  if (item.icon) {
    const img = el("img", { src: item.icon, alt: item.name, loading: "lazy" });
    // no picture (offline, unknown texture): the name instead
    img.addEventListener("error", () => img.replaceWith(el("span", { className: "ph", textContent: item.name })));
    box.append(img);
  } else {
    box.append(el("span", { className: "ph", textContent: item.name }));
  }
  return box;
}

let recipeTimer = null;
const recipeTurns = new Set();   // functions that show the next variant of a changing recipe

function recipeView(r) {
  if (!r.variants) return recipeCard(r);
  // one card for recipes alike but in one cell (a dye) and the result: they take turns
  // all cards are built at once and only shown in turn: no picture has to load (and flash) at a change
  let k = 0;
  const cards = r.variants.map((v, i) => {
    const grid = r.grid.map((row, y) => row.map((c, x) => (y === v.cell[0] && x === v.cell[1] ? v.item : c)));
    const card = recipeCard({ ...r, grid, result: v.result }, ` · ${i + 1} von ${r.variants.length}, wechselt`);
    card.querySelectorAll("img").forEach((img) => { img.loading = "eager"; });
    card.hidden = i !== 0;
    return card;
  });
  const box = el("div", { className: "recipe-turns" }, ...cards);
  const show = () => cards.forEach((c, i) => { c.hidden = i !== k; });
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const turn = () => { if (!box.isConnected) { recipeTurns.delete(turn); return; }
      if (box.matches(":hover")) return; k = (k + 1) % r.variants.length; show(); };
    recipeTurns.add(turn);
    recipeTimer ??= setInterval(() => {
      if (document.hidden || !packsVisible()) return;
      recipeTurns.forEach((t) => t());
      if (!recipeTurns.size) { clearInterval(recipeTimer); recipeTimer = null; }
    }, 1400);
  } else {
    box.addEventListener("click", () => { k = (k + 1) % r.variants.length; show(); });
  }
  return box;
}

function recipeCard(r, note = "") {
  const cells = [];
  const counts = new Map();
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) {
      const it = (r.grid[y] || [])[x] || null;
      cells.push(it ? itemPicture(it, "recipe-cell") : el("div", { className: "recipe-cell" }));
      if (it) counts.set(it.name, (counts.get(it.name) || 0) + 1);
    }
  }
  const result = itemPicture(r.result, "recipe-result");
  if (r.result.count > 1) result.append(el("span", { className: "recipe-count", textContent: r.result.count }));
  const legend = [...counts].map(([name, n]) => `${n}× ${name}`).join(", ");
  return el("div", { className: "recipe" },
    el("div", { className: "recipe-grid", role: "img", ariaLabel: `Rezept für ${r.result.name}` }, ...cells),
    el("span", { className: "recipe-arrow", textContent: "→" }),
    result,
    el("p", { className: "recipe-legend" },
      el("strong", { textContent: `${r.result.count > 1 ? `${r.result.count}× ` : ""}${r.result.name}` }),
      `${r.shapeless ? " (Anordnung egal)" : ""}: ${legend}${note}`));
}

function renderPacks(data) {
  const err = $("#packs-error");
  err.hidden = data.writable;
  err.textContent = data.writable ? "" : "Das Portal darf die Pack-Listen der Welt nicht ändern. Einmal auf dem "
    + "Server ausführen: sudo bash ~/mcfs/mcportal/deploy/install.sh";
  $("#packs-restart").hidden = !data.restart_needed;
  const ul = $("#packs-list");
  if (!data.features.length) {
    ul.replaceChildren(el("li", { className: "empty", textContent: data.public
      ? "Gerade läuft reines Minecraft, ohne Erweiterungen." : "Keine Packs in der Welt." }));
    return;
  }
  ul.replaceChildren(...data.features.map((f) => {
    const title = el("div", { className: "pack-title" }, el("strong", { textContent: f.name }));
    const main = el("div", { className: "pack-main" }, title, el("small", { textContent: f.description }));
    const li = el("li", { className: "pack" }, main);
    if (!data.public) {
      const [text, cls] = PACK_STATE[f.state] || [f.state, ""];
      title.append(el("span", { className: `pack-state ${cls}`, textContent: text }));
      const versions = f.packs.map((p) => `${p.kind === "resource" ? "Grafik " : ""}${p.version}`).join(" · ");
      const warn = [];
      if (f.items) warn.push("eigene Gegenstände");
      if (f.entities) warn.push("eigene Kreaturen");
      main.append(el("small", { className: "pack-meta", textContent: `Version ${versions}${warn.length ? ` · ${warn.join(", ")}` : ""}` }));
      const btn = el("button", {
        className: `btn small${f.enabled ? "" : " primary"}`, type: "button",
        textContent: f.enabled ? "Ausschalten" : "Einschalten", disabled: !data.writable,
      });
      btn.addEventListener("click", () => switchPack(f, !f.enabled));
      title.append(btn);   // in the title row, so a recipe keeps the full width
    }
    if (f.recipes && f.recipes.length) main.append(el("div", { className: "recipes" }, ...f.recipes.map(recipeView)));
    // the shop's items have no recipe: they are bought with Sterntaler (/shop in the game)
    if (f.id === SHOP_PACK && packsShop && packsShop.items.length && (data.public || f.state === "on" || f.state === "pending_off")) {
      main.append(el("p", { className: "recipe-legend", textContent: "Gekauft wird im Spiel mit /shop:" }),
        shopOffer(packsShop.items, packsShop.currency));
    }
    return li;
  }));
}

// ---------- the sky world from the beginning (admin, tab "Welt") ----------

const SKY_FEATURE = "mcportal_skybound";
const SKY_PARTS = {
  story: "Alle Säulen schlafen wieder, der Himmel ist wieder fahl und der Regenbogen verschwindet. "
    + "Die Fundstücke können neu geholt werden.",
  world: "⚠ Alle Inseln werden geleert und neu gesetzt: Was Spieler dort oben gebaut oder in Truhen gelegt haben, ist "
    + "danach weg. Wer gerade oben ist, wird zurückgeholt. Das dauert etwa 20 Minuten; betreten kann man die Welt "
    + "schon nach wenigen Sekunden wieder.",
};

/** Each of the four cards is there only while its world runs. */
async function loadWorldSky() {
  const sky = $("#world-sky"), uw = $("#world-uw"), np = $("#world-np"), hm = $("#world-hm");
  try {
    const data = await api("GET", "/api/features");
    sky.hidden = !data.features.some((f) => f.id === SKY_FEATURE);
    uw.hidden = !data.features.some((f) => f.id === UW_FEATURE);
    np.hidden = !data.features.some((f) => f.id === NP_FEATURE);
    hm.hidden = !data.features.some((f) => f.id === HM_FEATURE);
  } catch { sky.hidden = true; uw.hidden = true; np.hidden = true; hm.hidden = true; }
}

function skyChosen() {
  const story = $("#sky-story").checked, islands = $("#sky-world").checked;
  return story && islands ? "all" : story ? "story" : islands ? "world" : null;
}

function skySwitched() {
  $("#sky-run").disabled = !skyChosen();
}

async function skyRun() {
  const mode = skyChosen();
  if (!mode) return;
  const parts = [];
  if (mode !== "world") parts.push(`Geschichte neu starten: ${SKY_PARTS.story}`);
  if (mode !== "story") parts.push(`Inseln neu aufbauen: ${SKY_PARTS.world}`);
  parts.push("Erfolge, Titel, Fundstücke und Regenbogenelytren der Spieler bleiben.");
  if (!(await dialog(`Himmelswelt zurücksetzen?\n\n${parts.join("\n\n")}`))) return;
  $("#sky-run").disabled = true;
  try {
    await api("POST", "/api/skybound/reset", { mode });
    $("#sky-story").checked = false;
    $("#sky-world").checked = false;
    toast(mode === "story" ? "Die Geschichte der Himmelswelt beginnt von vorn" : "Die Inseln der Himmelswelt werden neu aufgebaut (etwa 20 Minuten)");
  } catch (e) { toast(e.message, true); }
  skySwitched();
}

// this file is loaded before app.js, so without its $ helper here
document.getElementById("sky-story").addEventListener("change", skySwitched);
document.getElementById("sky-world").addEventListener("change", skySwitched);
document.getElementById("sky-run").addEventListener("click", skyRun);

// ---------- the clockwork city from the beginning (admin, tab "Welt") ----------

const UW_FEATURE = "mcportal_uhrwerk";
const UW_PARTS = {
  story: "Alle sechs Viertel schlafen wieder, die Uhrteile liegen wieder in ihren Vierteln und müssen neu in den "
    + "Großen Uhrturm getragen werden. In den Vierteln sind wieder Feinde unterwegs.",
  world: "⚠ Die ganze Stadt wird geleert und neu gesetzt: Was Spieler dort gebaut oder in Truhen gelegt haben, ist "
    + "danach weg – auch Uhrwerktore, die in der Stadt stehen. Wer gerade dort ist, wird zurückgeholt. Das dauert "
    + "etwa 5 bis 10 Minuten; betreten kann man die Stadt schon nach wenigen Sekunden wieder.",
};

function uwChosen() {
  const story = $("#uw-story").checked, city = $("#uw-world").checked;
  return story && city ? "all" : story ? "story" : city ? "world" : null;
}

function uwSwitched() {
  $("#uw-run").disabled = !uwChosen();
}

async function uwRun() {
  const mode = uwChosen();
  if (!mode) return;
  const parts = [];
  if (mode !== "world") parts.push(`Geschichte neu starten: ${UW_PARTS.story}`);
  if (mode !== "story") parts.push(`Stadt neu aufbauen: ${UW_PARTS.world}`);
  parts.push("Erfolge und Titel der Spieler bleiben.");
  if (!(await dialog(`Uhrwerkstadt zurücksetzen?\n\n${parts.join("\n\n")}`))) return;
  $("#uw-run").disabled = true;
  try {
    await api("POST", "/api/uhrwerk/reset", { mode });
    $("#uw-story").checked = false;
    $("#uw-world").checked = false;
    toast(mode === "story" ? "Die Geschichte der Uhrwerkstadt beginnt von vorn" : "Die Uhrwerkstadt wird neu aufgebaut (etwa 5 bis 10 Minuten)");
  } catch (e) { toast(e.message, true); }
  uwSwitched();
}

document.getElementById("uw-story").addEventListener("change", uwSwitched);
document.getElementById("uw-world").addEventListener("change", uwSwitched);
document.getElementById("uw-run").addEventListener("click", uwRun);

// ---------- the north pole from the beginning (admin, tab "Welt") ----------

const NP_FEATURE = "mcportal_nordpol";
const NP_PARTS = {
  story: "Der Schneesturm ist wieder da, die Regenbogenkuppel ist wieder zerbrochen, der große Baum dunkel und ohne "
    + "Stern. Alle fünf Aufgaben sind wieder offen, Wunschzettel und Geschenke liegen wieder im Schnee.",
  world: "⚠ Das ganze Land wird geleert und neu gesetzt: Was Spieler dort gebaut oder in Truhen gelegt haben, ist "
    + "danach weg. Wer gerade dort ist, wird zurückgeholt. Das dauert etwa 2 bis 5 Minuten; betreten kann man den "
    + "Nordpol schon nach wenigen Sekunden wieder.",
};

function npChosen() {
  const story = $("#np-story").checked, land = $("#np-world").checked;
  return story && land ? "all" : story ? "story" : land ? "world" : null;
}

function npSwitched() {
  $("#np-run").disabled = !npChosen();
}

async function npRun() {
  const mode = npChosen();
  if (!mode) return;
  const parts = [];
  if (mode !== "world") parts.push(`Geschichte neu starten: ${NP_PARTS.story}`);
  if (mode !== "story") parts.push(`Nordpol neu aufbauen: ${NP_PARTS.world}`);
  parts.push("Schneekugeln, Rentiersättel, Weihnachtsmannhosen und Erfolge der Spieler bleiben.");
  if (!(await dialog(`Nordpol zurücksetzen?\n\n${parts.join("\n\n")}`))) return;
  $("#np-run").disabled = true;
  try {
    await api("POST", "/api/nordpol/reset", { mode });
    $("#np-story").checked = false;
    $("#np-world").checked = false;
    toast(mode === "story" ? "Die Geschichte des Nordpols beginnt von vorn" : "Der Nordpol wird neu aufgebaut (etwa 2 bis 5 Minuten)");
  } catch (e) { toast(e.message, true); }
  npSwitched();
}

document.getElementById("np-story").addEventListener("change", npSwitched);
document.getElementById("np-world").addEventListener("change", npSwitched);
document.getElementById("np-run").addEventListener("click", npRun);

// ---------- the Hexenmoor from the beginning (admin, tab "Welt") ----------
// The story (the witches' trial), the land, or both; and the hostile creatures on or off at once.

const HM_FEATURE = "mcportal_hexenmoor";
const HM_PARTS = {
  story: "Die Runen an den Zirkelsteinen erlöschen, Kräuter, Katzen, Irrlichter und der große Sud sind wieder offen, "
    + "Oberhexe Griselda zieht sich zurück, und jeder muss die Flugprüfung neu fliegen.",
  world: "⚠ Das ganze Land wird geleert und neu gesetzt: Was Spieler dort gebaut oder in Truhen gelegt haben, ist "
    + "danach weg. Wer gerade dort ist, wird zurückgeholt. Das dauert etwa 1 bis 3 Minuten; betreten kann man das "
    + "Hexenmoor schon nach wenigen Sekunden wieder.",
};

function hmChosen() {
  const story = $("#hm-story").checked, land = $("#hm-world").checked;
  return story && land ? "all" : story ? "story" : land ? "world" : null;
}

function hmSwitched() {
  $("#hm-run").disabled = !hmChosen();
}

async function hmRun() {
  const mode = hmChosen();
  if (!mode) return;
  const parts = [];
  if (mode !== "world") parts.push(`Geschichte neu starten: ${HM_PARTS.story}`);
  if (mode !== "story") parts.push(`Hexenmoor neu aufbauen: ${HM_PARTS.world}`);
  parts.push("Sude, Tränke, Hexenbesen, Hexenhüte und Erfolge der Spieler bleiben.");
  if (!(await dialog(`Hexenmoor zurücksetzen?\n\n${parts.join("\n\n")}`))) return;
  $("#hm-run").disabled = true;
  try {
    await api("POST", "/api/hexenmoor/reset", { mode });
    $("#hm-story").checked = false;
    $("#hm-world").checked = false;
    toast(mode === "story" ? "Die Hexenprüfung beginnt von vorn" : "Das Hexenmoor wird neu aufgebaut (etwa 1 bis 3 Minuten)");
  } catch (e) { toast(e.message, true); }
  hmSwitched();
}

async function hmFoes(on) {
  try {
    await api("POST", "/api/hexenmoor/foes", { on });
    toast(on ? "Im Hexenmoor lauern abseits der Wege wieder Gegner" : "Im Hexenmoor gibt es keine Gegner mehr");
  } catch (e) { toast(e.message, true); }
}

document.getElementById("hm-story").addEventListener("change", hmSwitched);
document.getElementById("hm-world").addEventListener("change", hmSwitched);
document.getElementById("hm-run").addEventListener("click", hmRun);
document.getElementById("hm-foes-off").addEventListener("click", () => hmFoes(false));
document.getElementById("hm-foes-on").addEventListener("click", () => hmFoes(true));

function packWarning(f) {
  const lines = [`„${f.name}“ ausschalten?`];
  if (f.items) {
    lines.push(`⚠ Alle Gegenstände von „${f.name}“ – in Inventaren, Truhen und auf dem Boden – werden von Minecraft `
      + "gelöscht, sobald sie geladen werden. Sie kommen auch beim Wiedereinschalten nicht zurück.");
  }
  if (f.entities) lines.push("Laufende Events enden, Bosse und andere eigene Kreaturen verschwinden.");
  lines.push("Was das Pack in der Welt gespeichert hat, bleibt erhalten. Wirksam nach dem nächsten Neustart.");
  return lines.join("\n\n");
}

async function switchPack(f, enabled) {
  if (!enabled && !(await dialog(packWarning(f)))) return;
  try {
    renderPacks(await api("PUT", `/api/packs/${encodeURIComponent(f.id)}`, { enabled }));
    toast(`${f.name}: ${enabled ? "eingeschaltet" : "ausgeschaltet"} – wirksam nach dem Neustart`);
  } catch (e) { toast(e.message, true); }
}

// loaded before app.js (no "$" yet at this point)
document.getElementById("packs-restart-btn").addEventListener("click", async () => {
  const n = state ? state.players.length : 0;
  let question = "Server jetzt neu starten?";
  if (n) question += `\n\n${n} Spieler ${n === 1 ? "ist" : "sind"} gerade online und ${n === 1 ? "wird" : "werden"} getrennt.`;
  if (!(await dialog(question))) return;
  try {
    await api("POST", "/api/server/restart");
    toast("Neustart gestartet …");
  } catch (e) { toast(e.message, true); }
});

// called from render() in app.js with every status update
function packsOnState(s) {
  const p = s.packs || { off: [], restart_needed: false };
  // no events pack running: the whole area (its tile) disappears
  const eventsTab = document.querySelector('.hub-tile[data-tab="events"]');
  eventsTab.classList.toggle("pack-hidden", p.off.includes("mcportal_events"));
  if (eventsTab.classList.contains("pack-hidden") && !$("#tab-events").hidden) showTab("home");
  const key = `${p.off.join(",")}|${p.restart_needed}|${s.status}|${s.busy}`;
  if (packsKey !== key && packsKey !== null && packsVisible()) loadPacks();
  packsKey = key;
}
