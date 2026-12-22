// The card "Neu: …" on the start page: one slide for every own dimension that runs, the newest first. With more than
// one slide it moves on by itself every 20 seconds (not while the mouse or the keyboard is on it, not in a hidden
// tab). Every slide can be hidden for this browser.
//
// A NEW DIMENSION gets one entry at the top of WORLD_NEWS and a picture of 900 x 300 in this folder
// (tools/skybound_card.mjs, tools/uhrwerk_card.mjs, tools/nordpol_card.mjs, tools/hexenmoor_card.mjs draw them from the real generator).
// Nothing else.
const WORLD_NEWS = [
  {
    pack: "mcportal_hexenmoor",
    img: "/static/hexenmoor-huette.png",
    alt: "Die Hütte der Oberhexe in der Dämmerung: ein riesiger Hexenhut auf Wurzelbeinen über dem Schwarzen See, mit leuchtenden Fenstern und einem violetten Auge",
    title: "Neu: das Hexenmoor",
    text: "Hinter dem Nebel liegt ein Moor in ewiger Dämmerung, und mitten im Schwarzen See steht auf Wurzelbeinen "
      + "die Hütte der Oberhexe. Hin kommt nur, wer am Braustand in sieben Schritten ihren Hexenflug-Trank braut – "
      + "mit Zutaten aus Sumpf, Taiga, Dschungel, Höhlen, Nether und End. Jeder Sud auf dem Weg ist selbst ein starker Trank.",
  },
  {
    pack: "mcportal_nordpol",
    img: "/static/nordpol-dorf.png",
    alt: "Das Dorf am Nordpol in der Dämmerung: der große Weihnachtsbaum zwischen den Resten der Regenbogenkuppel, dahinter die Eisberge",
    title: "Neu: der Nordpol",
    text: "Die Regenbogenkuppel über dem Dorf des Weihnachtsmanns ist zerbrochen, und seitdem tobt am Nordpol ein "
      + "Schneesturm. Wer eine Schneekugel baut, reist hin und hilft den Elfen: Wunschzettel suchen, Rentiere "
      + "zähmen, den Stern zurück auf den großen Baum fliegen – dann wartet der Weihnachtsmann mit einem Geschenk.",
  },
  {
    pack: "mcportal_uhrwerk",
    img: "/static/uhrwerk-stadt.png",
    alt: "Die Uhrwerkstadt am Abend: der Große Uhrturm mit seinem Zifferblatt über den erleuchteten Häusern der Altstadt",
    title: "Neu: die Uhrwerkstadt",
    text: "Über einem Meer aus Dampf steht eine Stadt aus Messing und Kupfer, und ihre Große Uhr ist stehen geblieben. "
      + "Sechs Viertel schlafen, in jedem liegt ein Teil der Uhr. Wer ein Uhrwerktor baut, kann hinein und die Stadt "
      + "wecken – zum Dank warten oben im Uhrturm die Federwerk-Stiefel.",
  },
  {
    pack: "mcportal_skybound",
    img: "/static/sky-rainbow.png",
    alt: "Die Startinsel der Himmelswelt, darüber ein zerbrochener Regenbogen, dessen Stücke herabfallen",
    title: "Neu: die Himmelswelt",
    text: "Hoch über den Wolken ist der Regenbogen zerbrochen, und seine sechs Farben sind in sechs Reiche aus "
      + "schwebenden Inseln gefallen. Wer ein Himmelstor baut, kann hinauf und sie zurückbringen. Im Spiel erklärt "
      + "dir der Himmelsbrief den Weg.",
    oldKey: "mcfs-sky-hint", // how this card was hidden before there was a second one
  },
];
const WORLD_NEWS_EVERY = 20000;

/** Which entries to show: their pack runs, and this browser has not hidden them. Order as in the list. */
function worldNewsVisible(list, running, hidden) {
  return list.filter((w) => running.includes(w.pack) && !hidden(w));
}

const worldNewsHidden = (w) => {
  try { return localStorage.getItem(`mcfs-world-hint-${w.pack}`) === "off" || (!!w.oldKey && localStorage.getItem(w.oldKey) === "off"); } catch { return false; }
};

let worldNewsTimer = null;
function worldNewsRender(card, slides, goto) {
  clearInterval(worldNewsTimer); worldNewsTimer = null;
  card.replaceChildren();
  card.hidden = !slides.length;
  if (!slides.length) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const many = slides.length > 1;
  let at = 0;
  const stage = el("div", "world-news-stage"), dots = el("div", "world-news-dots");
  const parts = slides.map((w, i) => {
    const slide = el("div", "world-news-slide");
    const img = el("img"); img.src = w.img; img.alt = w.alt; img.width = 900; img.height = 300;
    if (i) img.loading = "lazy";
    const text = el("div", "world-news-text");
    const row = el("div", "world-news-row");
    const more = el("button", "btn primary small", "Rezepte ansehen"); more.type = "button";
    more.addEventListener("click", () => goto("features"));
    const close = el("button", "btn small", "Ausblenden"); close.type = "button";
    close.addEventListener("click", () => {
      try { localStorage.setItem(`mcfs-world-hint-${w.pack}`, "off"); } catch { /* then only for now */ }
      worldNewsRender(card, slides.filter((s) => s !== w), goto);
    });
    row.append(more, close);
    text.append(el("strong", "", w.title), el("span", "", w.text), row);
    slide.append(img, text);
    stage.append(slide);
    const dot = el("button", "world-news-dot"); dot.type = "button"; dot.setAttribute("aria-label", w.title.replace(/^Neu: /, "") + " zeigen");
    dot.addEventListener("click", () => { show(i); restart(); });
    dots.append(dot);
    return { slide, dot };
  });
  function show(i) {
    at = (i + slides.length) % slides.length;
    parts.forEach((p, k) => {
      p.slide.classList.toggle("on", k === at);
      p.slide.inert = k !== at; // the buttons of a slide that is not shown cannot be reached
      p.dot.setAttribute("aria-current", k === at ? "true" : "false");
    });
  }
  const paused = () => document.hidden || card.hidden || card.offsetParent === null || card.matches(":hover") || card.contains(document.activeElement);
  function restart() {
    clearInterval(worldNewsTimer); worldNewsTimer = null;
    if (many) worldNewsTimer = setInterval(() => { if (!paused()) show(at + 1); }, WORLD_NEWS_EVERY);
  }
  card.append(stage);
  if (many) {
    for (const [cls, label, step] of [["prev", "Vorherige Welt", -1], ["next", "Nächste Welt", 1]]) {
      const b = el("button", `world-news-arrow ${cls}`); b.type = "button"; b.append(el("span", "", step < 0 ? "‹" : "›")); b.setAttribute("aria-label", label);
      b.addEventListener("click", () => { show(at + step); restart(); });
      card.append(b);
    }
    card.append(dots);
  }
  show(0);
  restart();
}

/** called by app.js whenever the start page is filled; running: ids of the features that run, goto: opens a tab */
function worldNewsCard(running, goto) {
  worldNewsRender(document.getElementById("home-worlds"), worldNewsVisible(WORLD_NEWS, running, worldNewsHidden), goto);
}

if (typeof module !== "undefined") module.exports = { WORLD_NEWS, worldNewsVisible };
