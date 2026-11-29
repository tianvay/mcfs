"use strict";
// Tab "Tagesaufgaben" (M24, pack mcportal_daily): everybody's three tasks of today with progress, the streaks and
// the latest done tasks - for everyone. The admin can roll new tasks for a player or mark one as done.
// The tile shows while the pack has reported and is switched on (status.daily.active).
// Loaded before app.js; uses its helpers ($, el, api, toast, dialog, fmtDate, fmtNum, state) only inside functions.

const DAILY_PACK = "mcportal_daily";
const DAILY_TIER = { easy: "leicht", medium: "mittel", hard: "schwer" };
let dailyKey = null;
// a reload on #daily: the tile only appears with the first status, app.js falls back to the overview before
let dailyStart = location.hash === "#daily";

const dailyVisible = () => !$("#tab-daily").hidden;
const dailyOn = (s) => !!(s && s.daily && s.daily.active && !(s.packs && s.packs.off.includes(DAILY_PACK)));

async function loadDaily() {
  try {
    renderDaily(await api("GET", "/api/daily"));
  } catch (e) { toast(e.message, true); }
}

/** line on the overview tile: who has how many of today */
async function dailyHomeLine() {
  if (!dailyOn(state)) return;
  try {
    const data = await api("GET", "/api/daily");
    const today = data.players.filter((p) => p.today);
    $("#tl-daily").textContent = today.length
      ? today.map((p) => `${p.name} ${p.done}/3`).join(" · ")
      : "Jeden Tag drei kleine Aufgaben";
  } catch { /* the tile keeps its plain text */ }
}

function dailyTask(t) {
  const bar = el("span", { className: "bar" });
  // through the CSSOM: the content security policy forbids style attributes
  bar.style.width = `${t.done ? 100 : Math.round((100 * t.progress) / Math.max(t.goal, 1))}%`;
  return el("li", { className: `daily-task ${t.tier}${t.done ? " done" : ""}` },
    bar,
    el("span", { className: "daily-text" },
      el("strong", { textContent: t.text }),
      el("small", { textContent: `${DAILY_TIER[t.tier] || t.tier}${t.theme ? ` · ${t.theme}` : ""}` })),
    el("span", { className: "daily-count", textContent: t.done ? "✓ geschafft" : `${fmtNum(t.progress)} / ${fmtNum(t.goal)}` }),
    el("span", { className: "daily-reward", textContent: t.reward ? `+${t.reward}` : "" }));
}

function dailyStreak(p) {
  if (!p.streak) return p.best ? `beste Serie ${p.best}` : "";
  return `Serie ${p.streak} ${p.streak === 1 ? "Tag" : "Tage"}${p.best > p.streak ? ` · beste ${p.best}` : ""}`;
}

function dailyPlayer(p) {
  return el("li", { className: "daily-player" },
    el("div", { className: "daily-head" },
      Skin.face(p.name),
      el("span", { className: "taler-name" },
        el("strong", { textContent: p.name }),
        el("small", { textContent: [dailyStreak(p), p.swapped ? "heute getauscht" : ""].filter(Boolean).join(" · ") })),
      el("span", { className: `daily-done${p.done === 3 ? " all" : ""}`, textContent: `${p.done} / 3` })),
    el("ol", { className: "daily-tasks" }, ...p.tasks.map(dailyTask)));
}

function renderDaily(data) {
  $("#daily-missing").hidden = !!data.installed;
  $("#daily-body").hidden = !data.installed;
  if (!data.installed) return;

  const r = data.rewards || {};
  $("#daily-note").textContent = "Jeder bekommt jeden Tag drei eigene Aufgaben: eine leichte, eine mittlere und eine "
    + `schwere${r.easy ? ` (${r.easy}, ${r.medium} und ${r.hard} Sterntaler)` : ""}. Wer alle drei schafft, bekommt `
    + `${r.bonus ? `+${r.bonus} Bonus` : "einen Bonus"}. Im Spiel zeigt /aufgaben den Stand, dort kann man auch einmal `
    + "am Tag eine Aufgabe tauschen. Neue Aufgaben gibt es um Mitternacht.";

  const today = data.players.filter((p) => p.today);
  $("#daily-list").replaceChildren(...(today.length ? today.map(dailyPlayer)
    : [el("li", { className: "empty", textContent: "Heute war noch niemand im Spiel." })]));
  const others = data.players.filter((p) => !p.today);
  $("#daily-others").hidden = !others.length;
  $("#daily-others").textContent = others.length
    ? `Heute noch nicht dabei: ${others.map((p) => p.name + (p.total ? ` (${p.total} geschafft)` : "")).join(", ")}`
    : "";

  $("#daily-recent").replaceChildren(...(data.recent.length ? data.recent.map((h) => el("li", {},
    el("span", {}, el("strong", { textContent: h.player }), ` ${h.text}`,
      h.bonus && h.streak ? ` · Serie ${h.streak}` : ""),
    el("span", { className: "taler-delta plus", textContent: h.amount ? `+${h.amount}` : "" }),
    el("small", { textContent: fmtDate(h.at) })))
    : [el("li", { className: "empty", textContent: "Noch keine Aufgabe geschafft." })]));

  if (data.test_date === undefined) return;  // not the admin
  $("#daily-test").hidden = !data.test_date;
  const names = new Set([...data.players.map((p) => p.name), ...((state && state.players) || []).map((p) => p.name)]);
  $("#daily-names").replaceChildren(...[...names].sort().map((n) => el("option", { value: n })));
}

// loaded before app.js (no "$" yet at this point)
document.getElementById("daily-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const player = document.getElementById("daily-player").value.trim();
  const what = document.getElementById("daily-action").value;
  if (!player) { toast("Spieler angeben.", true); return; }
  const slot = what === "reroll" ? null : Number(what);
  const q = slot === null
    ? `Neue Aufgaben für ${player} würfeln?\n\nAufgaben, die ${player} heute schon geschafft hat, bleiben. `
      + "Der Fortschritt der anderen verfällt."
    : `Aufgabe ${slot} von ${player} als geschafft markieren?\n\n${player} bekommt die Sterntaler dafür.`;
  if (!(await dialog(q))) return;
  try {
    await api("POST", "/api/daily/admin", { action: slot === null ? "reroll" : "complete", player, slot });
    toast(slot === null ? `Neue Aufgaben für ${player}` : `Aufgabe ${slot} von ${player} ist geschafft`);
  } catch (e) { toast(e.message, true); }
});

// called from render() in app.js with every status update
function dailyOnState(s) {
  const tile = document.querySelector('.hub-tile[data-tab="daily"]');
  const was = !tile.classList.contains("pack-hidden");
  tile.classList.toggle("pack-hidden", !dailyOn(s));
  if (!dailyOn(s) && dailyVisible()) showTab("home");
  if (!was && dailyOn(s) && dailyStart && currentTab === "home") showTab("daily");
  dailyStart = false;
  const key = `${s.daily && s.daily.updated}|${dailyOn(s)}`;
  if (dailyKey !== key && dailyKey !== null && dailyVisible()) loadDaily();
  if (dailyKey !== key && !$("#tab-home").hidden) dailyHomeLine();
  dailyKey = key;
}
