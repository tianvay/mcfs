"use strict";
// Skins (M20): the look of the portal, chosen per device. All skins share the same page and functions;
// a skin only sets colours (app.css, [data-skin=...]) and its decoration here: header (sky or aurora),
// walking player figures, icons (pixel art or line icons). Everything is drawn in the browser - no image files.
// Loaded before app.js; app.js calls Skin.walkers() with every status update.

const Skin = (() => {
  const SKINS = [["wiese", "Wiese"], ["mocha", "Mocha"]];
  const THEME_COLOR = { wiese: "#3f8f3a", mocha: "#11111b" };

  // ---------- pixel art ----------
  function tex(f, w = 16, h = w) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = f(x, y, Math.random());
        if (v) { g.fillStyle = v; g.fillRect(x, y, 1, 1); }
      }
    }
    return c;
  }
  const pix = (rows, pal) => tex((x, y) => pal[(rows[y] || "")[x]], 8).toDataURL();
  const dirt = (x, y, r) => ["#866043", "#79553a", "#593d29", "#9b7653"][r * 4 | 0];
  const GRASS = tex((x, y, r) => (y < 4 + ((x * 7) % 5 > 2) ? ["#5fa53a", "#6cb83f", "#4f8f2f"][r * 3 | 0] : dirt(x, y, r))).toDataURL();
  const PASTEL_GROUND = tex((x, y, r) => (y < 3 + ((x * 5) % 4 > 2)
    ? ["#a6e3a1", "#94e2d5", "#8bd5a0"][r * 3 | 0] : ["#313244", "#2a2b3c", "#45475a", "#262637"][r * 4 | 0])).toDataURL();

  const ICONS = {
    stats: pix(["........", "......G.", "......G.", "...Y..G.", "...Y..G.", "B..Y..G.", "B..Y..G.", "KKKKKKKK"],
      { B: "#3a7bd5", Y: "#e8b42a", G: "#4caf3c", K: "#666" }),
    taler: pix(["...YY...", "...YY...", "YYYOYYYY", ".YYYYYY.", "..YYYY..", ".YYYYYY.", ".YY..YY.", "Y......Y"],
      { Y: "#f2c335", O: "#fff6b0" }),
    map: pix(["PPPPPPPP", "PGGBBGGP", "PGBBBGGP", "PGGBGRGP", "PGGGGGGP", "PGRGGBBP", "PGGGBBBP", "PPPPPPPP"],
      { P: "#d8c08a", G: "#5fa53a", B: "#3f7fd8", R: "#d33" }),
    features: pix(["BBBBBBBB", "BDDDDDDB", "BDKDDKDB", "BBBBBBBB", "WWWWWWWW", "WKWWWWKW", "WWWKKWWW", "WWWWWWWW"],
      { B: "#9c6b3a", D: "#c99254", K: "#5a3a1a", W: "#b5834a" }),
    allow: pix([".PPPPPP.", ".PKKKKP.", ".PPPPPP.", ".PKKKPP.", ".PPPPPP.", ".PKKKKP.", ".PPPPPP.", "........"],
      { P: "#f1ead8", K: "#6b6b6b" }),
    events: pix(["RRRRRRRR", "RrRRrRRR", "WWWWWWWW", "WKWKWKKW", "WWWWWWWW", "RRRrRRRR", "RRRRRrRR", "RRRRRRRR"],
      { R: "#d83a2e", r: "#a3261d", W: "#eee", K: "#222" }),
    world: pix(["Y..Y..Y.", ".Y.Y.Y..", "..YYY...", "YYYOYYY.", "..YYY...", ".Y.Y.Y..", "Y..Y..Y.", "........"],
      { Y: "#f2b632", O: "#fff6b0" }),
    donate: pix([".BBBBBB.", "BDDDDDDB", "BDDDDDDB", "BBBGGBBB", "BDDGGDDB", "BDDDDDDB", "BDDDDDDB", "BBBBBBBB"],
      { B: "#5a3a1a", D: "#a8702f", G: "#d8d8d8" }),
    server: pix(["OOOOOOOO", "OBBBBBBO", "OBOOOOBO", "OBOWWOBO", "OBOWWOBO", "OBOOOOBO", "OBBBBBBO", "OOOOOOOO"],
      { O: "#cf8a3c", B: "#6b3a1a", W: "#cfe9ff" }),
    lock: pix(["..KKKK..", ".K....K.", ".K....K.", "YYYYYYYY", "YYYKKYYY", "YYYKKYYY", "YYYYYYYY", "YYYYYYYY"],
      { K: "#777", Y: "#e8b42a" }),
  };
  // line icons (modern skins); 24 x 24, drawn with the tile's colour
  const LINES = {
    stats: '<path d="M3 21h18M6 17v-6M11 17V5M16 17V9"/>',
    taler: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    features: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/>'
      + '<rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    allow: '<path d="M10 6h11M10 12h11M10 18h11"/><path d="M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
    events: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
    world: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    donate: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 12h18M12 8v13M12 8C10 4 6 4 6 6.5S10 8 12 8zM12 8c2-4 6-4 6-1.5S14 8 12 8z"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  };

  /** fills a <span class="ic"> with both icon kinds; the skin's CSS shows one of them */
  function icon(box, id) {
    box.replaceChildren();
    if (!ICONS[id]) return;
    const img = document.createElement("img");
    img.src = ICONS[id]; img.alt = ""; img.className = "px";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = LINES[id];
    box.append(img, svg);
  }

  // ---------- player figures (same name = same look; real skins are not available from Bedrock) ----------
  function hash(name, mul) { let h = 0; for (const ch of name) h = (h * mul + ch.charCodeAt(0)) >>> 0; return h; }

  function figure(name) {
    const c = document.createElement("canvas");
    c.width = 8; c.height = 20;
    const x = c.getContext("2d");
    const h = hash(name, 31);
    x.fillStyle = ["#f0c8a0", "#c68a5a", "#8d5a3a", "#ffd9b3"][h % 4]; x.fillRect(0, 0, 8, 8);
    x.fillStyle = ["#3b2414", "#e0b04a", "#7a3b12", "#222"][(h >> 3) % 4];
    x.fillRect(0, 0, 8, 2); x.fillRect(0, 2, 1, 2); x.fillRect(7, 2, 1, 2);
    x.fillStyle = "#fff"; x.fillRect(1, 4, 2, 1); x.fillRect(5, 4, 2, 1);
    x.fillStyle = ["#3a6fd8", "#3b8b3b", "#6b4a2a"][(h >> 5) % 3]; x.fillRect(2, 4, 1, 1); x.fillRect(5, 4, 1, 1);
    x.fillStyle = "#8a4a3a"; x.fillRect(3, 6, 2, 1);
    const k = hash(name, 17);
    x.fillStyle = ["#2f9fbf", "#c0442f", "#4caf3c", "#8a5bd0", "#e08a2e"][k % 5]; x.fillRect(0, 8, 8, 6);
    x.fillStyle = ["#f0c8a0", "#c68a5a", "#8d5a3a", "#ffd9b3"][h % 4]; x.fillRect(0, 12, 1, 2); x.fillRect(7, 12, 1, 2);
    x.fillStyle = ["#3a3f8f", "#2b2b2b", "#5a4a3a"][(k >> 4) % 3]; x.fillRect(1, 14, 6, 5);
    x.fillStyle = "#555"; x.fillRect(1, 19, 3, 1); x.fillRect(4, 19, 3, 1);
    c.className = "px";
    return c;
  }

  let walkersKey = null;
  /** the online players walk on the ground of the header; a tap names them */
  function walkers(players, onTap) {
    const box = document.getElementById("walkers");
    const key = players.map((p) => p.name).join("\n");
    if (key === walkersKey) return;
    walkersKey = key;
    box.querySelectorAll(".walker").forEach((w) => w.remove());
    const n = players.length;
    const lane = 88 / Math.max(n, 1);
    players.forEach((p, i) => {
      const w = document.createElement("button");
      w.type = "button";
      w.className = "walker" + (n > 4 && i % 2 ? " high" : "");
      w.style.left = `${4 + i * lane}%`;
      w.style.setProperty("--d", `${7 + (hash(p.name, 7) % 6)}s`);
      w.style.setProperty("--dist", `${Math.round(Math.min(60, (lane / 100) * 300))}px`);
      w.style.animationDelay = `-${hash(p.name, 13) % 7}s`;
      w.setAttribute("aria-label", p.name);
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = p.name;
      w.append(tag, figure(p.name));
      w.addEventListener("click", () => onTap && onTap(p.name));
      box.append(w);
    });
  }

  // ---------- header decoration ----------
  function decorate() {
    const hero = document.getElementById("hero");
    const add = (cls, parent = hero) => { const d = document.createElement("div"); d.className = cls; parent.prepend(d); return d; };
    add("grass").style.backgroundImage = `url(${GRASS})`;
    add("ground").style.backgroundImage = `url(${PASTEL_GROUND})`;
    add("hills"); add("sun");
    ["a1", "a2", "a3"].forEach((a) => add(`aurora ${a}`));
    for (let i = 0; i < 4; i++) {
      const c = add("cloud");
      c.style.top = `${14 + i * 22}px`; c.style.width = `${40 + i * 10}px`;
      c.style.animationDuration = `${45 + i * 14}s`; c.style.animationDelay = `-${i * 13}s`;
    }
    for (let i = 0; i < 30; i++) {
      const s = add("star");
      s.style.left = `${Math.random() * 100}%`; s.style.top = `${Math.random() * 70}%`;
      s.style.animationDelay = `${Math.random() * 3}s`;
    }
    // Wiese: night sky between 20 and 7 o'clock (local time of the device)
    const night = () => { const h = new Date().getHours(); hero.classList.toggle("night", h >= 20 || h < 7); };
    night();
    setInterval(night, 5 * 60 * 1000);
  }

  // ---------- choosing ----------
  function apply(skin) {
    document.documentElement.dataset.skin = skin;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = THEME_COLOR[skin];
    document.querySelectorAll("#skin-seg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.skin === skin)));
  }

  function picker() {
    const seg = document.getElementById("skin-seg");
    for (const [id, label] of SKINS) {
      const b = document.createElement("button");
      b.type = "button"; b.dataset.skin = id; b.textContent = label;
      b.addEventListener("click", () => {
        apply(id);
        try { localStorage.setItem("portal-skin", id); } catch (e) { /* then only for this visit */ }
      });
      seg.append(b);
    }
    apply(document.documentElement.dataset.skin || "wiese");
  }

  decorate();
  picker();
  document.querySelectorAll(".ic[data-ic]").forEach((b) => icon(b, b.dataset.ic));
  return { icon, walkers };
})();
