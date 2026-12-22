// The witches' trial in the game (rules: tasks.js; where it plays: plan.js, storyPlaces).
//
// What costs time is small on purpose: once a second a look at each player who is in the moor (a few distances and
// two short searches around them), every five seconds the figures and finds near players, and four times a second
// only for those who ride a broom or are falling (rings, the back of a bull toad). Blocks change only when a rune
// lights up.
import { system, world, BlockPermutation, EquipmentSlot, ItemStack, Player } from "@minecraft/server";
import { CLEAR, G, PLACES, REGION, changeBoxes, heightAt } from "./plan.js";
import {
  BOOK_LINES, BROOM, FOLK, HAT, NEED, PRACTICE, SIPS, SOURCE, TRIALS, allFour, cleared, deliver, due, fresh, griseldaShows, look, mend,
  nameOf, registration, ringPassed, says, settle,
} from "./tasks.js";

const FUND = "mcfs:hm_fund", TEACHER = "mcfs:hexe", GRISELDA = "mcfs:oberhexe", RIDE = "mcfs:hexenbesen";
const CAT = "mcfs:moorkatze", WISP = "mcfs:irrlicht", FALSE_WISP = "mcfs:irrwisch", BOOK = "mcfs:flatterbuch";
const UNKE = "mcfs:ochsenunke", SCARECROW = "mcfs:vogelscheuche", MANDRAKE = "mcfs:alraune", MOOR_WITCH = "mcfs:moorhexe", SHADOW = "mcfs:schattenkatze";
const NEWS = "mcfs:ach_ext", HELLO = "mcfs:ach_hello";
const RUNE = ["Die erste Rune", "Die zweite Rune", "Die dritte Rune", "Die vierte Rune"];
const TRIAL_NAMES = { kraut: "Kräuterkunde bestanden", katzen: "Katzenjammer bestanden", lichter: "Irrlichterfang bestanden", sud: "Der große Sud brodelt" };

export function startQuest({ log, errText, moor, here, DIM, LAND, ready, loadArea, place, permutations, spark, cloud, travelIn, travelHome }) {
  const meta = LAND.meta;
  let story = null;
  const get = () => {
    if (!story) { let saved = null; try { saved = JSON.parse(world.getDynamicProperty("hm:story") ?? "null"); } catch { /* start again */ } story = mend(saved); }
    return story;
  };
  const save = () => world.setDynamicProperty("hm:story", JSON.stringify(get()));
  const tell = (text) => { for (const p of here()) { try { p.sendMessage(text); } catch { /* gone */ } } };
  const near = (p, at, r) => Math.hypot(p.location.x - at.x - 0.5, p.location.z - at.z - 0.5) < r;
  const puff = (dim, l, id = "mcfs:hm_violet", n = 14) => cloud(dim, id, { x: l.x, y: l.y + 0.3, z: l.z }, n, 0.5, 1.2);
  // what a player has reached in this round of the story (a reset of the story starts a new round)
  const mine = (player) => {
    let m = null;
    try { m = JSON.parse(player.getDynamicProperty("hm:me") ?? "null"); } catch { /* start again */ }
    if (!m || m.round !== get().round) m = { round: get().round, rings: 0, apprentice: false };
    return m;
  };
  const keepMine = (player, m) => player.setDynamicProperty("hm:me", JSON.stringify(m));

  // ---- achievements: counted here and kept on the player, shown by the achievements pack if it runs ----------------
  const known = new Map(); // player id -> { c: counters, f: folk spoken to (bits), b: brews tasted (bits), dirty, save }
  const of = (player) => {
    let s = known.get(player.id);
    if (!s) {
      let data = {};
      try { data = JSON.parse(player.getDynamicProperty("hm:ach") ?? "{}"); } catch { /* start again */ }
      s = { c: data.c ?? {}, f: data.f ?? 0, b: data.b ?? 0, dirty: new Set(Object.keys(data.c ?? {})), save: false };
      known.set(player.id, s);
    }
    return s;
  };
  const bits = (m) => { let n = 0; for (; m; m >>>= 1) n += m & 1; return n; };
  const ach = {
    set(player, name, value) {
      const s = of(player), counter = `${SOURCE}_${name}`;
      if (!(value > (s.c[counter] ?? 0))) return;
      s.c[counter] = value; s.dirty.add(counter); s.save = true;
    },
    flag(player, name) { this.set(player, name, 1); },
    add(player, name) { this.set(player, name, (of(player).c[`${SOURCE}_${name}`] ?? 0) + 1); },
    bit(player, field, list, id, name) {
      const s = of(player), i = list.indexOf(id);
      if (i < 0 || s[field] & (1 << i)) return;
      s[field] |= 1 << i; s.save = true;
      this.set(player, name, bits(s[field]));
    },
  };
  const register = () => { try { for (const m of registration()) system.sendScriptEvent(NEWS, JSON.stringify(m)); } catch (e) { log({ error: errText(e), where: "achievements" }); } };
  system.runInterval(() => {
    for (const p of world.getAllPlayers()) {
      const s = known.get(p.id);
      if (!s || (!s.dirty.size && !s.save)) continue;
      try {
        if (s.save) { p.setDynamicProperty("hm:ach", JSON.stringify({ c: s.c, f: s.f, b: s.b })); s.save = false; }
        if (s.dirty.size) {
          const counters = Object.fromEntries([...s.dirty].map((name) => [name, s.c[name]]));
          s.dirty.clear();
          system.sendScriptEvent(NEWS, JSON.stringify({ v: 1, source: SOURCE, set: { player: p.name, counters } }));
        }
      } catch (e) { log({ error: errText(e), where: "achievements" }); }
    }
  }, 20);
  system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id !== HELLO) return;
    register();
    for (const s of known.values()) for (const name of Object.keys(s.c)) s.dirty.add(name);
  });
  world.afterEvents.playerLeave.subscribe((ev) => known.delete(ev.playerId));
  system.run(register);

  // ---- the land follows the story: the runes at the circle of stones -----------------------------------------------------
  let painting = Promise.resolve();
  function repaint(from, to) {
    if (from.runes === to.runes) return painting;
    painting = painting.then(async () => {
      if (!ready()) return; // nothing stands yet: the building itself asks how the land looks
      const dim = moor(), perms = permutations(), st = PLACES.stones;
      perms[CLEAR] = BlockPermutation.resolve("minecraft:air");
      loadArea("hexenmoor_story", { dimension: dim, from: { x: st.x - 16, y: 0, z: st.z - 16 }, to: { x: st.x + 16, y: 0, z: st.z + 16 } });
      for (let waited = 0; waited < 300; waited += 4) {
        let ok = false;
        try { ok = !!dim.getBlock({ x: st.x, y: G, z: st.z }); } catch { /* not yet */ }
        if (ok) break;
        await system.waitTicks(4);
      }
      let boxes = 0, left = 0;
      const r0 = Math.floor((st.x - 14) / REGION), r1 = Math.floor((st.x + 14) / REGION), q0 = Math.floor((st.z - 14) / REGION), q1 = Math.floor((st.z + 14) / REGION);
      for (let rx = r0; rx <= r1; rx++) for (let rz = q0; rz <= q1; rz++) {
        let todo = changeBoxes(LAND, rx, rz, from, to);
        boxes += todo.length;
        for (let round = 0; round < 4 && todo.length; round++) {
          if (round) await system.waitTicks(40);
          todo = await place(dim, todo, perms);
        }
        left += todo.length;
      }
      try { world.tickingAreaManager.removeTickingArea("hexenmoor_story"); } catch { /* fine */ }
      log({ repaint: to, boxes, left });
    }).catch((e) => log({ error: errText(e), where: "repaint" }));
    return painting;
  }

  /** After anything that may have passed a trial: light the runes, tell everybody. */
  function progress() {
    const before = look(get()), done = settle(get());
    save();
    if (!done.length) return;
    for (const trial of done) {
      const n = get().done.indexOf(trial);
      tell(`§d${TRIAL_NAMES[trial]}! §7${RUNE[n]} an den Zirkelsteinen leuchtet (${n + 1}/${TRIALS.length}).`);
    }
    for (const p of here()) { try { p.playSound("random.levelup", { volume: 0.6, pitch: 0.8 }); } catch { /* gone */ } }
    if (get().done.length === 3) tell("§7In der Sternwarte der Hütte regt sich etwas: §dOberhexe Griselda§7 zeigt sich.");
    if (allFour(get())) {
      tell("§dAlle vier Runen leuchten! §7Jetzt legt jeder seine Flugprüfung ab: §fBesenbinderin Reisig§7 auf der Besenwiese im Norden verleiht Übungsbesen.");
      for (const p of here()) ach.flag(p, "runes");
    }
    repaint(before, look(get()));
    log({ story: "trial", done, runes: get().done.length });
  }

  function give(player, typeId) {
    const rest = player.getComponent("minecraft:inventory")?.container?.addItem(new ItemStack(typeId, 1));
    if (rest) player.dimension.spawnItem(rest, player.location);
  }
  function owns(player, typeId) {
    const box = player.getComponent("minecraft:inventory")?.container;
    for (let slot = 0; box && slot < box.size; slot++) if (box.getItem(slot)?.typeId === typeId) return true;
    const worn = player.getComponent("minecraft:equippable");
    for (const slot of ["Head", "Offhand"]) if (worn?.getEquipment(slot)?.typeId === typeId) return true;
    return false;
  }
  /** The first gift, or a replacement for a lost one (a game day apart, and only for who has none). */
  function gift(player, prop, typeId, first, again) {
    const d = due(player.getDynamicProperty(prop), world.getDay());
    if (!d || (d === "again" && owns(player, typeId))) return;
    player.setDynamicProperty(prop, world.getDay() + 1);
    give(player, typeId);
    player.sendMessage(d === "first" ? first : again);
    player.playSound(d === "first" ? "random.levelup" : "random.orb", { volume: 0.8 });
    log({ story: "gift", to: player.name, item: typeId, how: d });
  }

  // ---- who and what has a fixed place ---------------------------------------------------------------------------------------
  function freeSpot(dim, at, air = 0) {
    const y0 = at.y ?? (heightAt(at.x, at.z) ?? G) + 1;
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [2, 0], [0, 2], [-2, 0], [0, -2], [2, 2], [-2, -2], [3, 0], [0, 3], [-3, 0], [0, -3]]) {
      for (const dy of [0, 1, -1, 2, -2, 3]) {
        const x = at.x + dx, y = y0 + dy, z = at.z + dz;
        try {
          const below = dim.getBlock({ x, y: y - 1, z });
          if (below && !below.isAir && !below.isLiquid && dim.getBlock({ x, y, z })?.isAir && dim.getBlock({ x, y: y + 1, z })?.isAir) return { x: x + 0.5, y: y + air, z: z + 0.5 };
        } catch { /* not loaded */ }
      }
    }
    return null;
  }
  /** One figure or find is there or not, as the story says. */
  function keep(dim, players, type, tag, at, wanted, setup, reach = 44) {
    if (!players.some((p) => near(p, at, reach))) return;
    try {
      if (!dim.getBlock({ x: at.x, y: G, z: at.z })) return; // not loaded
      const found = dim.getEntities({ type, tags: [tag] });
      for (const extra of found.slice(wanted ? 1 : 0)) extra.remove();
      if (!wanted) return;
      if (found.length) return found[0];
      const spot = at.fly ? { x: at.x + 0.5, y: at.y, z: at.z + 0.5 } : freeSpot(dim, at, at.air ?? 0);
      if (!spot) return;
      const e = dim.spawnEntity(type, spot);
      e.addTag(tag);
      if (setup) setup(e);
      return e;
    } catch (err) { log({ error: errText(err), where: "figures", tag }); }
  }
  function tend() {
    const players = here();
    if (!players.length || !ready()) return;
    const dim = moor(), s = get();
    for (const f of meta.folk) keep(dim, players, TEACHER, `hm_fig_${f.id}`, f, true, (e) => { if (f.kind) e.triggerEvent(`mcfs:v${f.kind}`); e.nameTag = f.name; });
    keep(dim, players, GRISELDA, "hm_fig_griselda", meta.griselda, griseldaShows(s), (e) => { e.nameTag = meta.griselda.name; });
    for (const f of meta.figures) {
      const e = keep(dim, players, f.type, `hm_fig_${f.id}`, f, true, (n) => { if (f.name) n.nameTag = f.name; });
      // a scarecrow that has calmed down goes back to its post
      if (e && f.type === SCARECROW && e.getComponent("minecraft:variant")?.value !== 1 && Math.hypot(e.location.x - f.x - 0.5, e.location.z - f.z - 0.5) > 2.5) {
        const spot = freeSpot(dim, f);
        if (spot) e.teleport(spot);
      }
    }
    meta.herbs.forEach((at, i) => keep(dim, players, FUND, `hm_fund_kraut_${i}`, { ...at, air: 1 }, !s.herbs.includes(i), null, 56));
    meta.rings.forEach((at, i) => keep(dim, players, FUND, `hm_fund_ring_${i}`, { ...at, y: at.y - 1.5, fly: true }, allFour(s), (e) => e.triggerEvent("mcfs:ring"), 150));
    // cats that were fed and have reached the deck of the hut count once
    if (!s.done.includes("katzen") && players.some((p) => near(p, meta.catHome, 60))) {
      try {
        for (const e of dim.getEntities({ type: CAT, tags: ["hm_tame"], excludeTags: ["hm_home"], location: { x: meta.catHome.x, y: meta.catHome.y + 4, z: meta.catHome.z }, maxDistance: 40 })) {
          const l = e.location;
          if (Math.hypot(l.x - meta.catHome.x, l.z - meta.catHome.z) > meta.catHome.r || l.y < meta.catHome.y || s.cats >= NEED.cats) continue;
          e.addTag("hm_home");
          e.triggerEvent("mcfs:home");
          s.cats++;
          const [who] = dim.getPlayers({ location: l, maxDistance: 16, closest: 1 });
          if (who) ach.add(who, "cats");
          tell(`§dEine Katze ist zurück bei der Hütte! §7(${s.cats}/${NEED.cats})`);
        }
        progress();
      } catch (err) { log({ error: errText(err), where: "cats" }); }
    }
    // brooms nobody sits on go
    try {
      for (const b of dim.getEntities({ type: RIDE })) {
        const riders = b.getComponent("minecraft:rideable")?.getRiders() ?? [];
        if (!riders.length && !b.hasTag("hm_new")) b.remove(); else b.removeTag("hm_new");
      }
    } catch (err) { log({ error: errText(err), where: "brooms" }); }
  }
  system.runInterval(() => { try { tend(); } catch (e) { log({ error: errText(e), where: "tend" }); } }, 100);

  function finale(player) {
    const s = get(), before = look(s), m = mine(player);
    m.apprentice = true; m.rings = NEED.rings;
    keepMine(player, m);
    const first = s.apprentices === 0;
    s.apprentices++;
    save();
    repaint(before, look(s));
    ach.flag(player, "apprentice");
    try {
      player.onScreenDisplay.setTitle("§dHexenlehrling!", { subtitle: "§fDie Oberhexe erwartet dich in der Sternwarte", fadeInDuration: 10, stayDuration: 100, fadeOutDuration: 30 });
      player.playSound("ui.toast.challenge_complete", { volume: 0.8 });
    } catch { /* gone */ }
    // sparks rise over the great cauldron
    const c = meta.hut.cauldron, dim = moor();
    let n = 0;
    const run = system.runInterval(() => {
      if (n++ > 40) return system.clearRun(run);
      for (const id of ["mcfs:hm_gold", "mcfs:hm_violet", "mcfs:hm_green"]) cloud(dim, id, { x: c.x, y: c.y + 6 + n, z: c.z }, 8, 5, 4);
    }, 5);
    world.sendMessage(`§d${player.name} hat die Flugprüfung bestanden und ist jetzt Hexenlehrling! §7${first ? "Die fünfte Rune leuchtet, und über dem Moor lichtet sich der Dunst. " : ""}§fOberhexe Griselda§7 hat in der Sternwarte Besen und Hut für jeden Lehrling.`);
    log({ story: "apprentice", by: player.name, n: s.apprentices });
  }

  // ---- once a second: everybody who is in the moor ------------------------------------------------------------------------
  const read = new Map(); // player id -> tick until which the books keep quiet
  system.runInterval(() => {
    const players = here();
    if (!players.length) return;
    const dim = moor(), s = get(), reisig = meta.folk.find((f) => f.id === "reisig");
    for (const p of players) {
      try {
        ach.flag(p, "visit");
        const l = p.location;
        for (const e of dim.getEntities({ type: FUND, location: l, maxDistance: 2.6 })) {
          const tag = e.getTags().find((t) => t.startsWith("hm_fund_kraut_"));
          if (!tag) continue;
          const i = Number(tag.split("_")[3]);
          e.remove();
          if (s.herbs.includes(i)) continue;
          s.herbs.push(i);
          ach.add(p, "herbs");
          p.playSound("random.orb", { volume: 0.8, pitch: 1.3 });
          puff(dim, l, "mcfs:hm_green");
          tell(`§d${p.name} hat ein Moorkraut gefunden. §7(${s.herbs.length}/${NEED.herbs})`);
          progress();
        }
        for (const e of dim.getEntities({ type: WISP, location: l, maxDistance: 1.9 })) {
          puff(dim, e.location, "mcfs:hm_firefly", 20);
          e.remove();
          p.playSound("random.orb", { volume: 0.8, pitch: 1.6 });
          ach.add(p, "wisps");
          if (s.done.includes("lichter")) continue;
          s.wisps = Math.min(NEED.wisps, s.wisps + 1);
          tell(`§d${p.name} hat ein Irrlicht gefangen. §7(${s.wisps}/${NEED.wisps})`);
          progress();
        }
        for (const e of dim.getEntities({ type: FALSE_WISP, location: l, maxDistance: 1.6 })) {
          puff(dim, e.location, "mcfs:hm_spore", 24);
          e.remove();
          p.addEffect("blindness", 60, { showParticles: false });
          p.playSound("mob.witch.celebrate", { volume: 0.6, pitch: 1.5 });
          p.sendMessage("§7Das war kein Irrlicht, sondern ein §eIrrwisch§7. Die echten sind blaugrün.");
          ach.flag(p, "fooled");
        }
        if ((read.get(p.id) ?? 0) < system.currentTick && dim.getEntities({ type: BOOK, location: l, maxDistance: 3.2 }).length) {
          read.set(p.id, system.currentTick + 400);
          p.sendMessage(`§5Ein Flatterbuch liest vor: §7${BOOK_LINES[Math.floor(Math.random() * BOOK_LINES.length)]}`);
          p.playSound("item.book.page_turn", { volume: 1 });
        }
        const me = mine(p);
        // who once got a broom or the hat and has lost them gets new ones - whatever the story's state is by then
        if (near(p, reisig, 6) && !me.apprentice && (allFour(s) || p.getDynamicProperty("hm:pbroom"))) {
          gift(p, "hm:pbroom", PRACTICE,
            "§dBesenbinderin Reisig§7: Hier, ein §fÜbungsbesen§7. Nimm ihn in die Hand und benutze ihn, dann sitzt du auf. Er fliegt, wohin du schaust; die Sprungtaste lässt ihn steigen. Der erste Ring schwebt gleich südlich der Wiese.",
            "§dBesenbinderin Reisig§7: Den Besen verloren? Das hätte ich mir denken können. Hier ist ein neuer.");
        }
        if (near(p, meta.griselda, 7) && (me.apprentice || p.getDynamicProperty("hm:broom"))) {
          gift(p, "hm:broom", BROOM,
            "§dOberhexe Griselda§7: Geflogen bist du also. Nimm diesen §fHexenbesen§7: Im Moor trägt er dich, wohin du schaust. Benutzt du ihn anderswo, bringt er dich hierher – und geduckt benutzt bringt er dich wieder heim. Den Trank brauchst du nicht mehr.",
            "§dOberhexe Griselda§7: Einen Hexenbesen verliert man nicht! … Hier. Es ist der letzte. Das sage ich jedes Mal.");
          gift(p, "hm:hat", HAT,
            "§dOberhexe Griselda§7: Und ein §fHexenhut§7 gehört dazu. Wer ihn trägt, dem schadet kein Gift, und im Dunkeln sieht er wie eine Katze.",
            "§dOberhexe Griselda§7: Der Hut auch noch? Setz ihn fest auf, diesmal.");
        }
      } catch (e) { log({ error: errText(e), where: "quest second" }); }
    }
  }, 20);

  // ---- four times a second: riders (the rings) and whoever falls (the bull toad's back) -----------------------------------
  const rode = new Set(); // player ids that sat on a broom at the last look
  system.runInterval(() => {
    const players = here();
    if (!players.length) { rode.clear(); return; }
    const dim = moor(), s = get();
    for (const p of players) {
      try {
        const mount = p.getComponent("minecraft:riding")?.entityRidingOn;
        if (mount?.typeId === RIDE) {
          rode.add(p.id);
          if (!p.isOnGround) ach.flag(p, "flight");
          const me = mine(p);
          if (!allFour(s) || me.apprentice || me.rings >= NEED.rings) continue;
          const next = meta.rings[me.rings];
          for (let k = 0; k < 6; k++) { const a = Math.random() * Math.PI * 2; spark(dim, "mcfs:hm_gold", next.x + 0.5 + 1.6 * Math.cos(a), next.y + 1.6 * Math.sin(a), next.z + 0.5 + 1.6 * Math.sin(a * 1.7)); }
          if (!ringPassed(p.location, meta.rings.map((r) => ({ x: r.x + 0.5, y: r.y, z: r.z + 0.5 })), me.rings)) continue;
          me.rings++;
          keepMine(p, me);
          ach.set(p, "rings", me.rings);
          p.playSound("random.orb", { volume: 1, pitch: 0.8 + me.rings * 0.08 });
          if (me.rings >= NEED.rings) finale(p);
          else p.onScreenDisplay.setActionBar(`§6Ring ${me.rings} von ${NEED.rings}`);
          continue;
        }
        if (rode.delete(p.id)) p.addEffect("slow_falling", 200, { showParticles: false }); // got off in the air
        const v = p.getVelocity();
        if (v.y > -0.08) continue;
        const [toad] = dim.getEntities({ type: UNKE, location: p.location, maxDistance: 1.7, closest: 1 });
        if (!toad || p.location.y < toad.location.y + 0.4) continue;
        p.applyImpulse({ x: 0, y: 1.05 - v.y, z: 0 });
        p.addEffect("slow_falling", 60, { showParticles: false });
        p.playSound("mob.frog.tongue", { volume: 1, pitch: 0.6 });
        ach.flag(p, "bounce");
      } catch (e) { log({ error: errText(e), where: "quest quick" }); }
    }
  }, 5);

  // ---- the hat, in every world -------------------------------------------------------------------------------------------------
  system.runInterval(() => {
    for (const p of world.getAllPlayers()) {
      try {
        if (p.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Head)?.typeId !== HAT) continue;
        if (p.getEffect("poison")) p.removeEffect("poison");
        p.addEffect("night_vision", 320, { showParticles: false });
      } catch (e) { log({ error: errText(e), where: "hat" }); }
    }
  }, 40);

  // ---- the brooms -----------------------------------------------------------------------------------------------------------------
  const used = new Map(); // player id -> tick of the last use (one click sends several events)
  world.afterEvents.itemUse.subscribe((ev) => {
    try {
      const id = ev.itemStack?.typeId, p = ev.source;
      if ((id !== BROOM && id !== PRACTICE) || !(p instanceof Player)) return;
      if ((used.get(p.id) ?? 0) > system.currentTick) return;
      used.set(p.id, system.currentTick + 20);
      if (p.dimension.id !== DIM) {
        if (id === PRACTICE) return p.sendMessage("§7Der Übungsbesen fliegt nur im Hexenmoor.");
        if (!ready()) return p.sendMessage("§7Das Hexenmoor entsteht gerade. Versuch es gleich noch einmal.");
        return void travelIn(p).catch((e) => log({ error: errText(e), where: "broom travel" }));
      }
      if (id === BROOM && p.isSneaking) return travelHome(p);
      if (p.getComponent("minecraft:riding")) return;
      const l = p.location, b = p.dimension.spawnEntity(RIDE, { x: l.x, y: l.y + 0.3, z: l.z });
      b.addTag("hm_new");
      if (id === PRACTICE) b.triggerEvent("mcfs:practice");
      b.setRotation(p.getRotation());
      b.getComponent("minecraft:rideable")?.addRider(p);
      p.playSound("mob.bat.takeoff", { volume: 0.7, pitch: 0.7 });
    } catch (e) { log({ error: errText(e), where: "broom" }); }
  });

  // ---- what the creatures do when somebody touches them -----------------------------------------------------------------------
  world.afterEvents.dataDrivenEntityTrigger.subscribe((ev) => {
    try {
      const e = ev.entity, type = e.typeId, what = ev.eventId;
      if (!type.startsWith("mcfs:") || e.dimension.id !== DIM) return;
      const [who] = e.dimension.getPlayers({ location: e.location, maxDistance: 8, closest: 1 });
      if (type === CAT && what === "mcfs:on_tame") {
        e.addTag("hm_tame"); e.removeTag("hm_wild");
        if (who) who.sendMessage("§7Die Katze schnurrt und folgt dir. Bring sie auf die Plattform der Hütte.");
      } else if (type === MOOR_WITCH && what === "mcfs:hit") {
        if (who) { who.addEffect("slowness", 200, { amplifier: 1 }); who.sendMessage("§2Moorhexe§7: Rüpel! Da, trink das!"); who.playSound("mob.witch.throw", { volume: 1 }); }
        puff(e.dimension, e.location, "mcfs:hm_spore", 30);
        e.remove();
      } else if (type === UNKE && what === "mcfs:hit") {
        if (who) { who.addEffect("slowness", 100, { amplifier: 1 }); who.sendMessage("§7Die Ochsenunke spuckt dir eine Ladung Schlamm entgegen."); who.playSound("mob.frog.tongue", { volume: 1, pitch: 0.5 }); }
      } else if (type === MANDRAKE && what === "mcfs:pull") {
        for (const p of e.dimension.getPlayers({ location: e.location, maxDistance: 7 })) { p.addEffect("nausea", 140, { showParticles: false }); p.playSound("mob.ghast.scream", { volume: 0.7, pitch: 1.7 }); }
        if (who) ach.flag(who, "scream");
      } else if (type === SCARECROW && what === "mcfs:angry") {
        if (who) { ach.flag(who, "scare"); who.playSound("mob.witch.celebrate", { volume: 0.8, pitch: 0.6 }); }
      }
    } catch (e) { log({ error: errText(e), where: "trigger" }); }
  });
  // who takes a pumpkin next to a scarecrow wakes it
  world.afterEvents.playerBreakBlock.subscribe((ev) => {
    try {
      if (ev.dimension.id !== DIM || !/pumpkin/.test(ev.brokenBlockPermutation.type.id)) return;
      const [crow] = ev.dimension.getEntities({ type: SCARECROW, location: ev.block.location, maxDistance: 7, closest: 1 });
      if (crow) crow.triggerEvent("mcfs:angry");
    } catch (e) { log({ error: errText(e), where: "pumpkin" }); }
  });
  // the shadow cat: one scratch, and it is smoke
  world.afterEvents.entityHurt.subscribe((ev) => {
    try {
      const cat = ev.damageSource?.damagingEntity;
      if (cat?.typeId !== SHADOW || !(ev.hurtEntity instanceof Player) || !cat.isValid) return;
      puff(cat.dimension, cat.location, "mcfs:hm_violet", 24);
      cat.remove();
    } catch (e) { log({ error: errText(e), where: "shadow" }); }
  });

  return {
    story: get,
    look: () => look(get()),
    cleared: () => cleared(get()),
    /** A brew was drunk (main.js): the taster's achievement. */
    sipped(player, key) { ach.bit(player, "b", SIPS, key, "sips"); },
    /** A player speaks to a witch: Brodel takes what she needs from the inventory; everybody says how things stand. */
    talk(player, id) {
      const s = get();
      ach.bit(player, "f", FOLK, id, "folk");
      if (id === "brodel" && !s.done.includes("sud")) {
        const box = player.getComponent("minecraft:inventory")?.container, stacks = [];
        for (let slot = 0; box && slot < box.size; slot++) { const it = box.getItem(slot); if (it) stacks.push({ slot, typeId: it.typeId, amount: it.amount }); }
        const { take, got } = deliver(s, stacks);
        for (const t of take) {
          const it = box.getItem(t.slot);
          if (it.amount <= t.amount) box.setItem(t.slot, undefined); else { it.amount -= t.amount; box.setItem(t.slot, it); }
        }
        if (take.length) {
          ach.flag(player, "helper");
          player.sendMessage("§aBrodel nimmt, was du mitgebracht hast, und wirft es in den Kessel.");
          log({ story: "deliver", by: player.name, got });
          progress();
        }
      }
      player.sendMessage(says(id, get(), mine(player)));
    },
    /** Which witch is this entity? */
    whoIs(entity) {
      if (entity.typeId === GRISELDA) return "griselda";
      if (entity.typeId !== TEACHER) return null;
      return meta.folk.find((f) => entity.hasTag(`hm_fig_${f.id}`))?.id ?? "hexe";
    },
    /** The portal's "Geschichte neu starten": everything as at the beginning; what players own stays theirs. */
    reset(paint = true) {
      const before = look(get()), round = (get().round ?? 0) + 1;
      story = { ...fresh(), round };
      save();
      try {
        const dim = moor();
        for (const type of [FUND, GRISELDA]) for (const e of dim.getEntities({ type })) e.remove();
        for (const e of dim.getEntities({ type: CAT, tags: ["hm_home"] })) e.remove();
      } catch { /* nobody there, nothing loaded */ }
      if (paint) repaint(before, look(get()));
    },
    /** For the admin at the console (main.js: scriptevent mcfs:hexenmoor story ...). */
    admin(what, args, player) {
      const s = get();
      if (what === "trial" && TRIALS.includes(args[0])) {
        if (args[0] === "kraut") s.herbs = meta.herbs.map((_, i) => i);
        if (args[0] === "katzen") s.cats = NEED.cats;
        if (args[0] === "lichter") s.wisps = NEED.wisps;
        if (args[0] === "sud") for (const k of ["spider_eye", "sugar", "pumpkin", "redstone", "slime_ball"]) s[k] = NEED[k];
        progress();
      } else if (what === "rings" && player) { const m = mine(player); m.rings = Math.max(0, Math.min(NEED.rings - 1, Number(args[0]) || 0)); m.apprentice = false; keepMine(player, m); }
      else if (what === "finale" && player) finale(player);
      else if (what === "talk" && player) this.talk(player, args[0]);
      else if (what === "give" && player) give(player, args[0] === "hut" ? HAT : args[0] === "uebung" ? PRACTICE : BROOM);
      else if (what === "wear" && player) player.getComponent("minecraft:equippable")?.setEquipment("Head", new ItemStack(HAT, 1)); // for a look at it: a click cannot be sent
      else if (what === "ride" && player) { // for a look at it: a click cannot be sent
        const l = player.location, b = player.dimension.spawnEntity(RIDE, { x: l.x, y: l.y + 0.3, z: l.z });
        b.addTag("hm_new");
        if (args[0] === "uebung") b.triggerEvent("mcfs:practice");
        b.getComponent("minecraft:rideable")?.addRider(player);
      }
      return { story: s, ...(player ? { player: player.name, me: mine(player), ach: of(player).c } : {}) };
    },
    nameOf,
  };
}
