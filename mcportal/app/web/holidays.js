"use strict";
// Tab "Adventskalender" (M23, pack mcportal_holidays): the 24 doors with the heads of everybody who opened them,
// for everyone; what is inside shows once the door's day has passed (no spoilers). The admin can close a door again.
// The tile only shows from 1 December to 6 January (status.holidays.active) and while the pack is switched on.
// Loaded before app.js; uses its helpers ($, el, api, toast, dialog, fmtDate, state) only inside functions.

const HOLIDAYS_PACK = "mcportal_holidays";
let adventKey = null;
// a reload on #advent: the tile only appears with the first status, app.js falls back to the overview before
let adventStart = location.hash === "#advent";

const adventVisible = () => !$("#tab-advent").hidden;
const adventOn = (s) => !!(s && s.holidays && s.holidays.active.includes("advent")
  && !(s.packs && s.packs.off.includes(HOLIDAYS_PACK)));

async function loadAdvent() {
  try {
    renderAdvent(await api("GET", "/api/holidays"));
  } catch (e) { toast(e.message, true); }
}

const adventOf = (data) => (data.holidays || []).find((h) => h.id === "advent");

/** line on the overview tile */
async function adventHomeLine() {
  if (!adventOn(state)) return;
  try {
    const adv = adventOf(await api("GET", "/api/holidays"));
    if (!adv) return;
    const badge = $("#tl-advent-badge");
    badge.hidden = !(adv.day >= 1 && adv.day <= 24);
    const door = adv.doors[adv.day - 1];
    $("#tl-advent").textContent = adv.day <= 24
      ? `Heute Türchen ${adv.day}${door && door.opened_by.length ? ` · offen bei ${door.opened_by.join(", ")}` : ""}`
      : "Verpasste Türchen bis 6. Januar";
  } catch { /* the tile keeps its plain text */ }
}

function doorItem(d) {
  return el("li", { className: `advent-door ${d.state}` },
    el("span", { className: "num", textContent: String(d.door) }),
    d.note ? el("span", { className: "advent-tag", textContent: d.note }) : "",
    d.state === "today" ? el("span", { className: "advent-tag", textContent: "heute" }) : "",
    d.gift ? el("span", { className: "gift", textContent: d.gift }) : "",
    el("span", { className: "faces" }, ...d.opened_by.map((n) => Skin.face(n))));
}

function renderAdvent(data) {
  const adv = adventOf(data);
  $("#advent-missing").hidden = !!(data.installed && adv);
  $("#advent-body").hidden = !(data.installed && adv);
  if (!data.installed || !adv) return;

  $("#advent-note").textContent = !adv.active ? `Der Kalender ${adv.season} ist vorbei – er kommt am 1. Dezember wieder.`
    : adv.day <= 24 ? `Heute ist Türchen ${adv.day} dran. Im Spiel öffnet man es mit /advent – beim ersten `
      + "Einloggen am Tag geht der Kalender von selbst auf. Verpasste Türchen kann man bis zum 6. Januar nachholen."
    : "Alle Türchen sind dran. Wer welche verpasst hat, kann sie im Spiel mit /advent noch bis zum 6. Januar öffnen.";
  $("#advent-doors").replaceChildren(...adv.doors.map(doorItem));

  $("#advent-rank").replaceChildren(...(adv.players.length ? adv.players.map((p, i) => el("li", {},
    el("span", { className: "taler-place", textContent: `${i + 1}.` }),
    Skin.face(p.name),
    el("span", { className: "taler-name" }, el("strong", { textContent: p.name })),
    el("span", { className: "taler-balance", textContent: `${p.opened} / 24` })))
    : [el("li", { className: "empty", textContent: "Noch hat niemand ein Türchen geöffnet." })]));

  $("#advent-recent").replaceChildren(...(adv.recent.length ? adv.recent.map((o) => el("li", {},
    el("span", {}, el("strong", { textContent: o.player }), ` Türchen ${o.door}: ${o.gift}`),
    el("span", {}),
    el("small", { textContent: fmtDate(o.at) })))
    : [el("li", { className: "empty", textContent: "Noch nichts geöffnet." })]));

  if (data.test_date === undefined) return;  // not the admin
  $("#advent-test").hidden = !data.test_date;
  const names = new Set([...adv.players.map((p) => p.name), ...((state && state.players) || []).map((p) => p.name)]);
  $("#advent-names").replaceChildren(...[...names].sort().map((n) => el("option", { value: n })));
}

// loaded before app.js (no "$" yet at this point)
document.getElementById("advent-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const player = $("#advent-player").value.trim();
  const door = Number($("#advent-door").value);
  if (!player || !Number.isInteger(door) || door < 1 || door > 24) { toast("Spieler und Türchen (1–24) angeben.", true); return; }
  if (!(await dialog(`Türchen ${door} für ${player} wieder schließen?\n\n${player} kann es danach noch einmal `
    + "öffnen und bekommt das Geschenk erneut."))) return;
  try {
    await api("POST", "/api/holidays/reset", { holiday: "advent", door, player });
    toast(`Türchen ${door} für ${player} ist wieder zu`);
    $("#advent-door").value = "";
  } catch (e) { toast(e.message, true); }
});

// called from render() in app.js with every status update
function adventOnState(s) {
  const tile = document.querySelector('.hub-tile[data-tab="advent"]');
  const was = !tile.classList.contains("pack-hidden");
  tile.classList.toggle("pack-hidden", !adventOn(s));
  if (!adventOn(s) && adventVisible()) showTab("home");
  if (!was && adventOn(s) && adventStart && currentTab === "home") showTab("advent");
  adventStart = false;
  const key = `${s.holidays && s.holidays.updated}|${adventOn(s)}`;
  if (adventKey !== key && adventKey !== null && adventVisible()) loadAdvent();
  if (adventKey !== key && !$("#tab-home").hidden) adventHomeLine();
  adventKey = key;
}
