"use strict";
// Skins (M20): the look of the portal, chosen per device. All skins share the same page and functions;
// a skin only sets colours (app.css, [data-skin=...]) and its decoration here: header (sky or aurora),
// walking player figures, icons (pixel art or line icons). Everything is drawn in the browser - no image files.
// Loaded before app.js; app.js calls Skin.walkers(), Skin.scene() and Skin.sky() with every status update.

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
    advent: pix(["...GG...", "RRRGGRRR", "RRRGGRRR", "GGGGGGGG", "RRRGGRRR", "RRRGGRRR", "RRRGGRRR", "RRRGGRRR"],
      { R: "#c62f3a", G: "#f2c335" }),
    daily: pix(["..KKKK..", "PPPPPPPP", "PGPKKKKP", "PPPPPPPP", "PGPKKKKP", "PPPPPPPP", "PWPKKKKP", "PPPPPPPP"],
      { P: "#f1ead8", K: "#8a8a8a", G: "#3f9f3a", W: "#c9c2b0" }),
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
    advent: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M3 12h18M12 8v13M12 8C10 4 6 4 6 6.5S10 8 12 8zM12 8c2-4 6-4 6-1.5S14 8 12 8z"/>',
    daily: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 9l1.5 1.5L12 8M8 15l1.5 1.5L12 14M14 9h3M14 15h3"/>',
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

  /** just the head of a player's figure (8 x 8), e.g. for the advent calendar */
  function face(name) {
    const c = document.createElement("canvas");
    c.width = 8; c.height = 8;
    c.getContext("2d").drawImage(figure(name), 0, 0, 8, 8, 0, 0, 8, 8);
    c.className = "px";
    c.title = name;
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

  // ---------- events in the header (M21): mobs on the ground, effects in the sky ----------
  // The status gives `scene.active` for everyone (no login): type, phase, boss name, meteor down, witches left,
  // chest found. Night events show nothing but the label while they wait for the night.
  function sprite(rows, pal) {
    const c = tex((x, y) => pal[(rows[y] || "")[x]], rows[0].length, rows.length);
    c.className = "px";
    return c;
  }
  const ZOMBIE = ["gGgggGgg", "gggGgggg", "gGgggggG", "gggggggg", "gKKggKKg", "gggggggg", "ggdddggg", "gggggggg",
    "CCCCCCCC", "CCCCCCCC", "CCCCCCCC", "CCCCCCCC", "gCCCCCCg", "gCCCCCCg",
    ".PPPPPP.", ".PPPPPP.", ".PPPPPP.", ".PP..PP.", ".PP..PP.", ".SS..SS."];
  const ZPAL = { g: "#5f9c48", G: "#4a7d38", K: "#1b1b1b", d: "#3d6a2c", C: "#2fa6a6", P: "#3b3ba0", S: "#4a4a4a" };
  const SKELETON = ["WWWWWWWW", "WWWWWWWW", "WKKWWKKW", "WKKWWKKW", "WWWKKWWW", "WWWWWWWW", "WKWKWKWW", "WWWWWWWW",
    "..WWWW..", "W.wWWw.W", "W.WWWW.W", "W.wWWw.W", "W.WWWW.W", "...WW...",
    "..W..W..", "..W..W..", "..W..W..", "..W..W..", "..W..W..", "..w..w.."];
  const SPAL = { W: "#d9d9d9", w: "#a8a8a8", K: "#2b2b2b" };
  const SPIDER = ["................", "...BBBBB........", "..BBBBBBBHHHH...", ".BBBBBBBBHRHRH..",
    ".BBBBBBBBHHHHH..", "..LLBBBBLLHHL...", ".L..L..L..L..L..", "L..L..L..L..L..L"];
  const CREEPER = ["gGggGggg", "ggGgggGg", "gKKggKKg", "gKKggKKg", "gggKKggg", "ggKKKKgg", "ggKggKgg", "gGgggggG",
    ".gGggGg.", ".ggGggg.", ".gggGgg.", ".gGgggg.", ".ggggGg.", ".gGgggg.", ".ggGggg.", ".gggggg.",
    "gGgggGgg", "gggGgggG", "gGg..gGg", "ggg..ggg"];
  const CPAL = { g: "#5bc24a", G: "#3e8f33", K: "#111" };
  const WITCH = ["...KK...", "..KKKK..", "..KGKK..", "KKKKKKKK", "ssssssss", "sKssssKs", "sssNNsss", "sssNNsss",
    "PPPPPPPP", "PPPPPPPP", "sPPPPPPs", "sPPPPPPs", "PPPPPPPP", "PPPPPPPP", "PPPPPPPP", "PPPPPPPP",
    "PPPPPPPP", "PPPPPPPP", ".PP..PP.", ".KK..KK."];
  const WPAL = { K: "#1d1a24", G: "#5bc24a", s: "#c79a7a", N: "#6fa84f", P: "#5a2a7a" };
  const GHOST = [".WWWWWW.", "WWWWWWWW", "WKKWWKKW", "WKKWWKKW", "WWWWWWWW", "WWWKKWWW", "WWWWWWWW", "WWWWWWWW",
    "WWWWWWWW", "W.WW.WW."];
  const CHEST = ["BBBBBBBB", "BDDDDDDB", "BDDDDDDB", "BBBGGBBB", "BDDGGDDB", "BDDDDDDB", "BDDDDDDB", "BBBBBBBB"];
  const CHEST_OPEN = ["BBBBBBBB", "BDDDDDDB", "BBBBBBBB", "........", "BYYOYYYB", "BDDGGDDB", "BDDDDDDB", "BBBBBBBB"];
  const CHPAL = { B: "#5a3a1a", D: "#a8702f", G: "#d8d8d8", Y: "#f2c335", O: "#fff6b0" };
  const ORE = ["SSsSSSsS", "SCSSsSCS", "SSSsSSSS", "sSSCCSSs", "SSSCSSsS", "SsSSSSSS", "SCSSsSCS", "SSSSSSsS"];
  const OPAL = { S: "#8a8a8a", s: "#6f6f6f", C: "#5ee1e0" };
  const CLOVER = ["..GG.GG.", ".GGGGGGG", ".GGGgGGG", "..GGGGG.", ".GGGgGGG", ".GGGGGGG", "..GG.GG.", "....g..."];
  const KLEE = { G: "#3fbf3a", g: "#2a8a28" };

  // the three bosses of "Kopfgeld" (events pack core.js BOSSES), recognised by their name
  const BOSSES = [
    [/zombie/i, () => sprite(["DDDDDDDD", "DdDDDDdD", "D.gggg.D", ...ZOMBIE.slice(3)], { ...ZPAL, D: "#5ee1e0", d: "#2fb4b3" })],
    [/skelett/i, () => sprite(["YYYYYYYY", "YyYYYYyY", ...SKELETON.slice(2)], { ...SPAL, Y: "#f2c335", y: "#c99a1e" })],
    [/spinne/i, () => sprite(SPIDER, { B: "#7a1616", H: "#4a1010", R: "#ff3b3b", L: "#3a0d0d" })],
  ];

  function mob(canvas, cls, left, i) {
    const m = document.createElement("div");
    m.className = `mob ${cls}`;
    m.style.left = `${left}%`;
    m.style.setProperty("--d", `${6 + (i * 1.7) % 5}s`);
    m.style.animationDelay = `-${(i * 2.3) % 6}s`;
    m.append(canvas);
    return m;
  }
  function fx(cls, n = 1, style) {
    return Array.from({ length: n }, (_, i) => {
      const d = document.createElement("div");
      d.className = `fx ${cls}`;
      if (style) style(d, i);
      return d;
    });
  }
  const row = (n, from, to, make) => Array.from({ length: n }, (_, i) => make(i, from + i * ((to - from) / Math.max(1, n - 1))));

  const NIGHT = ["blood_moon", "zombie_invasion", "haunted", "creeper_chaos", "witch_coven", "shooting_stars"];
  const PICTURES = {
    storm: () => ({ sky: [...fx("rain"), ...fx("flash")] }),
    blood_moon: () => ({ sky: fx("moon"),
      mobs: row(3, 12, 70, (i, x) => mob(i === 1 ? sprite(SKELETON, SPAL) : sprite(ZOMBIE, ZPAL), "", x, i)) }),
    zombie_invasion: () => ({ mobs: row(5, 4, 80, (i, x) => mob(sprite(ZOMBIE, ZPAL), "", x, i)) }),
    creeper_chaos: () => ({ mobs: row(3, 14, 72, (i, x) => mob(sprite(CREEPER, CPAL), "", x, i)) }),
    witch_coven: (a) => ({ mobs: row(a.left ?? 3, 10, 78, (i, x) => mob(sprite(WITCH, WPAL), "", x, i)) }),
    haunted: () => ({ mobs: row(3, 14, 72, (i, x) => mob(sprite(GHOST, { W: "#f4f4ff", K: "#3a3a55" }), "ghost", x, i)) }),
    bounty: (a) => {
      const b = a.boss && BOSSES.find(([re]) => re.test(a.boss));
      if (!b) return {};
      const m = mob(b[1](), /spinne/i.test(a.boss) ? "boss wide" : "boss", 55, 1);
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = `👑 ${a.boss}`;
      m.prepend(tag);
      return { mobs: [m] };
    },
    meteor: (a) => (a.impacted
      ? { mobs: [...fx("crater"), ...fx("smoke", 3, (d, i) => { d.style.animationDelay = `-${i}s`; d.style.marginLeft = `${i * 10 - 10}px`; })] }
      : { sky: fx("meteor") }),
    shooting_stars: () => ({ sky: fx("shoot", 3, (d, i) => {
      d.style.top = `${8 + i * 14}%`; d.style.left = `${15 + i * 28}%`; d.style.animationDelay = `-${i * 1.3}s`;
    }) }),
    treasure: (a) => ({ mobs: [mob(sprite(a.found ? CHEST_OPEN : CHEST, CHPAL), "still chest", 46, 0)],
      sky: fx("sparkle", 3, (d, i) => { d.style.left = `calc(46% + ${i * 9}px)`; d.style.animationDelay = `-${i * .6}s`; }) }),
    mining_rush: () => ({ mobs: row(3, 14, 64, (i, x) => mob(sprite(ORE, OPAL), "still ore", x, i)),
      sky: row(3, 14, 64, (i, x) => fx("sparkle", 1, (d) => { d.style.left = `calc(${x}% + 6px)`; d.style.animationDelay = `-${i * .5}s`; })[0]) }),
    lucky_day: () => ({ sky: fx("rainbow"), mobs: row(3, 20, 74, (i, x) => mob(sprite(CLOVER, KLEE), "clover", x, i)) }),
  };

  let sceneKey = null;
  /** draws the running events into the header; `active` from status.scene (empty list: nothing) */
  function scene(active) {
    const key = JSON.stringify(active);
    if (key === sceneKey) return;
    sceneKey = key;
    const hero = document.getElementById("hero");
    const sky = document.getElementById("scene-sky");
    const mobs = document.getElementById("scene-mobs");
    sky.replaceChildren(); mobs.replaceChildren();
    [...hero.classList].filter((c) => c.startsWith("ev-")).forEach((c) => hero.classList.remove(c));
    for (const a of active) {
      if (a.phase === "waiting" || !PICTURES[a.type]) continue;
      hero.classList.add(`ev-${a.type}`);
      if (NIGHT.includes(a.type)) hero.classList.add("ev-night");
      const pic = PICTURES[a.type](a);
      sky.append(...(pic.sky || []));
      mobs.append(...(pic.mobs || []));
    }
  }

  // ---------- sky (M22): sun and moon follow the time of day in Minecraft ----------
  // status.sky from the stats pack 2.1.0: {t: 0-23999 (0 = 6 o'clock, 6000 = noon, 18000 = midnight), m: moon phase
  // 0-7 (0 = full moon), stop: daylight cycle off, at: when}. The pack reports every 20 s while somebody plays;
  // in between the time runs on here (20 ticks a second, only while somebody is online - the world stands still
  // otherwise). Without it (pack off or older, server off) the device clock decides day and night as before.
  const MOON = ["Vollmond", "abnehmender Mond", "Halbmond (abnehmend)", "abnehmende Sichel", "Neumond",
    "zunehmende Sichel", "Halbmond (zunehmend)", "zunehmender Mond"];
  let mcSky = null;
  let skyNow = () => Date.now() / 1000;

  /** Minecraft time of day now */
  function skyTicks() {
    const run = mcSky.moving && !mcSky.stop ? Math.max(0, skyNow() - mcSky.at) * 20 : 0;
    return Math.floor(mcSky.t + run) % 24000;
  }
  const skyPart = (t) => (t >= 23000 || t < 500 ? "dawn" : t < 11500 ? "day" : t < 13000 ? "dusk" : "night");

  // the pack reports every 20 s while somebody plays; nothing for 90 s although somebody is there = pack gone
  const SKY_STALE = 90;
  const skyStale = () => mcSky && mcSky.moving && skyNow() - mcSky.at > SKY_STALE;

  function drawSky() {
    const hero = document.getElementById("hero");
    const label = document.getElementById("mc-clock");
    if (skyStale()) mcSky = null;
    hero.classList.toggle("mc-sky", !!mcSky);
    if (!mcSky) {
      hero.classList.remove("day", "dawn", "dusk", "moon-up");
      label.textContent = "";
      deviceNight();
      return;
    }
    const t = skyTicks();
    const part = skyPart(t);
    for (const c of ["day", "dawn", "dusk", "night"]) hero.classList.toggle(c, c === part);
    // sun from 0 (rising, left) to 12000 (setting, right), then the moon from 12000 to 24000, on half an ellipse
    const p = (t % 12000) / 12000;
    const a = Math.PI * p;
    hero.style.setProperty("--orb-x", `${(50 - 44 * Math.cos(a)).toFixed(2)}%`);
    hero.style.setProperty("--orb-y", `${Math.round(32 + 90 * (1 - Math.sin(a)))}px`);
    hero.style.setProperty("--orb-ys", `${Math.round(14 + 40 * (1 - Math.sin(a)))}px`);
    const isMoon = t >= 12000;
    hero.classList.toggle("moon-up", isMoon);
    // moon phase: share of the dark side; waning (1-3) dark on the right, waxing (5-7) dark on the left
    const m = mcSky.m;
    const shade = m <= 4 ? m / 4 : (8 - m) / 4;
    hero.style.setProperty("--shade", String(shade));
    hero.style.setProperty("--shade-l", m > 4 ? "0" : "auto");
    hero.style.setProperty("--shade-r", m > 4 ? "auto" : "0");
    const h = (Math.floor(t / 1000) + 6) % 24;
    const min = Math.floor((t % 1000) * 0.06);
    const time = `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
    label.textContent = `${isMoon ? "🌙" : "☀️"} ${time} in Minecraft`;
    label.title = isMoon ? `Uhrzeit in Minecraft · ${MOON[m]}` : "Uhrzeit in Minecraft";
  }

  /** `sky` from the status (or null), `moving`: the world runs (online, somebody there), `nowFn`: server time */
  function sky(data, moving, nowFn) {
    mcSky = data && Number.isInteger(data.t) ? { ...data, moving } : null;
    if (nowFn) skyNow = nowFn;
    drawSky();
  }
  setInterval(() => { if (mcSky) drawSky(); }, 5000);
  // a tap tells the moon phase (no tooltips on the iPad)
  document.getElementById("mc-clock").addEventListener("click", (e) => {
    if (e.currentTarget.title && typeof toast === "function") toast(e.currentTarget.title);
  });

  // Wiese without Minecraft time: night sky between 20 and 7 o'clock (local time of the device)
  function deviceNight() {
    const h = new Date().getHours();
    document.getElementById("hero").classList.toggle("night", h >= 20 || h < 7);
  }

  // ---------- header decoration ----------
  function decorate() {
    const hero = document.getElementById("hero");
    const add = (cls, parent = hero) => { const d = document.createElement("div"); d.className = cls; parent.prepend(d); return d; };
    add("grass").style.backgroundImage = `url(${GRASS})`;
    add("ground").style.backgroundImage = `url(${PASTEL_GROUND})`;
    add("hills"); add("sun"); add("orbit"); add("orb");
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
    deviceNight();
    setInterval(() => { if (!mcSky) deviceNight(); }, 5 * 60 * 1000);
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
  return { icon, walkers, scene, sky, face };
})();
