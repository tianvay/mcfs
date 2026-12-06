// The story of the north pole in the game (rules: tasks.js; what the land looks like for it: plan.js).
//
// What costs time is small on purpose: once a second a look at each player who is at the north pole (a handful of
// distances and one search for finds two blocks around them), every five seconds the finds, Santa and the stable near
// players, and once a second for everybody a look at what they wear on their legs. Nothing moves blocks all the time:
// a ring of lights, the star and the dome are placed once when the story reaches them.
import { system, world, BlockPermutation, EquipmentSlot, ItemStack } from "@minecraft/server";
import { CLEAR, G, PLACES, REGION, changeBoxes, heightAt } from "./plan.js";
import {
  ELVES, HOSE, NEED, SADDLE, SOURCE, TASKS, coldGround, deliver, due, fresh, look, mend, pocket, registration, says, settle,
} from "./tasks.js";

const FUND = "mcfs:fund", SANTA = "mcfs:weihnachtsmann", REINDEER = "mcfs:rentier";
const TAME = "np_tame";               // on every reindeer that was tamed while this pack ran
const NEWS = "mcfs:ach_ext", HELLO = "mcfs:ach_hello";
const KINDS = { letter: { list: "letters", event: null, found: "Wunschzettel", ach: "letters" }, gift: { list: "gifts", event: "mcfs:gift", found: "Geschenk", ach: "gifts" } };
const RING = ["Der erste Ring", "Der zweite Ring", "Der dritte Ring", "Der vierte Ring", "Der fünfte Ring"];
const TASK_NAMES = { post: "Alle Wunschzettel sind zurück im Postamt", werk: "Die Werkstatt läuft wieder", back: "Die Backstube duftet wieder", gesch: "Alle Geschenke sind geborgen", stall: "Der Stall ist voll" };

export function startQuest({ log, errText, pole, here, LAND, DIM, ready, loadArea, place, permutations }) {
  const meta = LAND.meta;
  let story = null;
  const get = () => {
    if (!story) { let saved = null; try { saved = JSON.parse(world.getDynamicProperty("np:story") ?? "null"); } catch { /* start again */ } story = mend(saved); }
    return story;
  };
  const save = () => world.setDynamicProperty("np:story", JSON.stringify(get()));
  const tell = (text) => { for (const p of here()) { try { p.sendMessage(text); } catch { /* gone */ } } };
  const near = (p, at, r) => Math.hypot(p.location.x - at.x - 0.5, p.location.z - at.z - 0.5) < r;

  // ---- achievements: counted here and kept on the player, shown by the achievements pack if it runs ----------------
  const known = new Map(); // player id -> { c: counters, e: elves spoken to (bits), dirty, save }
  const of = (player) => {
    let s = known.get(player.id);
    if (!s) {
      let data = {};
      try { data = JSON.parse(player.getDynamicProperty("np:ach") ?? "{}"); } catch { /* start again */ }
      s = { c: data.c ?? {}, e: data.e ?? 0, dirty: new Set(Object.keys(data.c ?? {})), save: false };
      known.set(player.id, s);
    }
    return s;
  };
  const ach = {
    set(player, name, value) {
      const s = of(player), counter = `${SOURCE}_${name}`;
      if (!(value > (s.c[counter] ?? 0))) return;
      s.c[counter] = value; s.dirty.add(counter); s.save = true;
    },
    flag(player, name) { this.set(player, name, 1); },
    add(player, name) { this.set(player, name, (of(player).c[`${SOURCE}_${name}`] ?? 0) + 1); },
    elf(player, id) {
      const s = of(player), bit = 1 << ELVES.indexOf(id);
      if (ELVES.indexOf(id) < 0 || s.e & bit) return;
      s.e |= bit; s.save = true;
      let n = 0; for (let m = s.e; m; m >>>= 1) n += m & 1;
      this.set(player, "elves", n);
    },
  };
  const register = () => { try { for (const m of registration()) system.sendScriptEvent(NEWS, JSON.stringify(m)); } catch (e) { log({ error: errText(e), where: "achievements" }); } };
  system.runInterval(() => {
    for (const p of world.getAllPlayers()) {
      const s = known.get(p.id);
      if (!s || (!s.dirty.size && !s.save)) continue;
      try {
        if (s.save) { p.setDynamicProperty("np:ach", JSON.stringify({ c: s.c, e: s.e })); s.save = false; }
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

  // ---- the land follows the story: a ring of lights, the star, the dome -----------------------------------------------
  let painting = Promise.resolve();
  function repaint(from, to) {
    painting = painting.then(async () => {
      if (!ready()) return; // nothing stands yet: the building itself asks how the land looks
      const dim = pole(), perms = permutations(), t0 = Date.now();
      perms[CLEAR] = BlockPermutation.resolve("minecraft:air");
      loadArea("nordpol_story", { dimension: dim, from: { x: -REGION, y: 0, z: -REGION }, to: { x: REGION - 1, y: 0, z: REGION - 1 } });
      const corners = [[-60, -60], [-60, 60], [60, -60], [60, 60], [0, 0]];
      for (let waited = 0; waited < 300; waited += 4) {
        let ok = true;
        for (const [x, z] of corners) { try { if (!dim.getBlock({ x, y: G, z })) ok = false; } catch { ok = false; } }
        if (ok) break;
        await system.waitTicks(4);
      }
      let boxes = 0, left = 0;
      for (const [rx, rz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
        let todo = changeBoxes(LAND, rx, rz, from, to);
        boxes += todo.length;
        await system.waitTicks(1);
        for (let round = 0; round < 4 && todo.length; round++) {
          if (round) await system.waitTicks(40);
          todo = await place(dim, todo, perms);
        }
        left += todo.length;
      }
      try { world.tickingAreaManager.removeTickingArea("nordpol_story"); } catch { /* fine */ }
      log({ repaint: to, boxes, left, ms: Date.now() - t0 });
    }).catch((e) => log({ error: errText(e), where: "repaint" }));
    return painting;
  }

  /** After anything that may have completed a task: light the rings, tell everybody. */
  function progress() {
    const before = look(get()), starWas = get().star, done = settle(get());
    save();
    if (!done.length) return;
    for (const task of done) {
      const n = get().done.indexOf(task);
      tell(`§b${TASK_NAMES[task]}! §7${RING[n]} am großen Baum leuchtet (${n + 1}/${TASKS.length}).`);
      if (task === "stall") {
        tell("§7Stallmeister Huf hat für jeden einen §fRentiersattel§7 – schau bei ihm am Stall vorbei.");
        for (const p of here()) ach.flag(p, "stall");
      }
    }
    for (const p of here()) { try { p.playSound("random.levelup", { volume: 0.6, pitch: 1.2 }); } catch { /* gone */ } }
    if (starWas === "none" && get().star === "peak") tell("§6Alle fünf Ringe leuchten! §7Auf dem §fSternengipfel§7 im Norden glitzert etwas: der Stern des Baums. Dorthin trägt dich nur ein gesatteltes Rentier.");
    repaint(before, look(get()));
    log({ story: "task", done, lit: get().lit, star: get().star });
  }

  function give(player, typeId) {
    const stack = new ItemStack(typeId, 1);
    const rest = player.getComponent("minecraft:inventory")?.container?.addItem(stack);
    if (rest) player.dimension.spawnItem(rest, player.location);
  }

  /** Does the player still have one? In the inventory or worn; a saddle also counts on a reindeer close by. */
  function owns(player, typeId) {
    const box = player.getComponent("minecraft:inventory")?.container;
    for (let slot = 0; box && slot < box.size; slot++) if (box.getItem(slot)?.typeId === typeId) return true;
    const worn = player.getComponent("minecraft:equippable");
    for (const slot of ["Legs", "Offhand"]) if (worn?.getEquipment(slot)?.typeId === typeId) return true;
    if (typeId !== SADDLE) return false;
    return player.dimension.getEntities({ type: REINDEER, location: player.location, maxDistance: 48 }).some((e) => e.getProperty("mcfs:saddled"));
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

  // ---- finds: wish letters, presents, the star ---------------------------------------------------------------------------
  const fundTag = (kind, i) => `np_fund_${kind}_${i}`;
  function freeSpot(dim, at) {
    const y0 = at.y ?? (heightAt(at.x, at.z) ?? G) + 1;
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [2, 0], [0, 2], [-2, 0], [0, -2], [2, 2], [-2, -2], [3, 0], [0, 3]]) {
      for (const dy of [0, 1, -1, 2]) {
        const x = at.x + dx, y = y0 + dy, z = at.z + dz;
        try {
          const below = dim.getBlock({ x, y: y - 1, z });
          if (below && !below.isAir && !below.isLiquid && dim.getBlock({ x, y, z })?.isAir && dim.getBlock({ x, y: y + 1, z })?.isAir) return { x: x + 0.5, y, z: z + 0.5 };
        } catch { /* not loaded */ }
      }
    }
    return null;
  }
  /** One find is there or not, as the story says. */
  function keep(dim, players, tag, at, wanted, event) {
    if (!players.some((p) => near(p, at, 48))) return;
    try {
      if (!dim.getBlock({ x: at.x, y: G, z: at.z })) return; // not loaded
      const found = dim.getEntities({ type: FUND, tags: [tag] });
      for (const extra of found.slice(wanted ? 1 : 0)) extra.remove();
      if (!wanted || found.length) return;
      const spot = freeSpot(dim, at);
      if (!spot) return;
      const e = dim.spawnEntity(FUND, spot);
      e.addTag(tag);
      if (event) e.triggerEvent(event);
    } catch (err) { log({ error: errText(err), where: "finds", tag }); }
  }
  const stableBox = meta.stable;
  function tend() {
    const players = here();
    if (!players.length || !ready()) return;
    const dim = pole(), s = get();
    for (const [kind, k] of Object.entries(KINDS)) {
      meta[k.list].forEach((at, i) => keep(dim, players, fundTag(kind, i), at, !s[k.list].includes(i), k.event));
    }
    keep(dim, players, fundTag("star", 0), meta.starLies, s.star === "peak", "mcfs:star");
    // Santa Claus stands at the tree once the star is set
    if (players.some((p) => near(p, meta.santa, 48))) {
      try {
        if (dim.getBlock({ x: meta.santa.x, y: G, z: meta.santa.z })) {
          const found = dim.getEntities({ type: SANTA });
          for (const extra of found.slice(s.star === "set" ? 1 : 0)) extra.remove();
          if (s.star === "set" && !found.length) dim.spawnEntity(SANTA, { x: meta.santa.x + 0.5, y: meta.santa.y, z: meta.santa.z + 0.5 }).nameTag = "Weihnachtsmann";
        }
      } catch (err) { log({ error: errText(err), where: "santa" }); }
    }
    // tamed reindeer that have reached the stable count once
    if (!s.done.includes("stall") && players.some((p) => near(p, meta.elves.find((e) => e.id === "huf"), 64))) {
      try {
        const mark = `np_stalled_${s.round ?? 0}`;
        const mid = { x: (stableBox.x0 + stableBox.x1) / 2, y: G + 2, z: (stableBox.z0 + stableBox.z1) / 2 };
        for (const e of dim.getEntities({ type: REINDEER, tags: [TAME], excludeTags: [mark], location: mid, maxDistance: 40 })) {
          const l = e.location;
          if (l.x < stableBox.x0 || l.x > stableBox.x1 + 1 || l.z < stableBox.z0 || l.z > stableBox.z1 + 1 || s.stall >= NEED.stall) continue;
          e.addTag(mark);
          s.stall++;
          tell(`§bEin Rentier ist zurück im Stall! §7(${s.stall}/${NEED.stall})`);
        }
        progress();
      } catch (err) { log({ error: errText(err), where: "stable" }); }
    }
  }
  system.runInterval(() => { try { tend(); } catch (e) { log({ error: errText(e), where: "tend" }); } }, 100);

  function pick(player, e) {
    const tag = e.getTags().find((t) => t.startsWith("np_fund_"));
    if (!tag) return;
    const [, , kind, n] = tag.split("_"), i = Number(n), s = get();
    if (kind === "star") {
      if (s.star !== "peak") return void e.remove();
      s.star = "held";
      save();
      e.remove();
      ach.flag(player, "star");
      player.playSound("random.orb", { volume: 0.8 });
      tell(`§6${player.name} hat den Stern geborgen! §7Bringt ihn zur Spitze des großen Baums – dort oben kommt nur an, wer fliegt.`);
      return log({ story: "star", by: player.name });
    }
    const k = KINDS[kind];
    if (!k || s[k.list].includes(i)) return void e.remove();
    s[k.list].push(i);
    e.remove();
    ach.add(player, k.ach);
    player.playSound("random.orb", { volume: 0.8, pitch: 1.3 });
    tell(`§b${player.name} hat ein${kind === "gift" ? "" : "en"} ${k.found} gefunden. §7(${s[k.list].length}/${NEED[k.list]})`);
    progress();
  }

  function finale(player) {
    const s = get(), before = look(s);
    s.star = "set";
    s.dome = true;
    save();
    repaint(before, look(s));
    for (const p of here()) {
      try {
        ach.flag(p, "xmas");
        p.onScreenDisplay.setTitle("§6Frohe Weihnachten!", { subtitle: "§fDer Stern sitzt wieder auf dem Baum", fadeInDuration: 10, stayDuration: 100, fadeOutDuration: 30 });
        p.playSound("ui.toast.challenge_complete", { volume: 0.8 });
      } catch { /* gone */ }
    }
    world.sendMessage(`§6${player.name} hat den Stern auf den großen Baum gesetzt! §7Die Regenbogenkuppel am Nordpol baut sich wieder auf, der Sturm legt sich. §fDer Weihnachtsmann wartet am Baum – er hat für jeden etwas.`);
    log({ story: "finale", by: player.name });
  }

  // once a second: everybody who is at the north pole
  system.runInterval(() => {
    const players = here();
    if (!players.length) return;
    const dim = pole(), s = get(), huf = meta.elves.find((e) => e.id === "huf"), flocke = meta.elves.find((e) => e.id === "flocke");
    for (const p of players) {
      try {
        ach.flag(p, "visit");
        const l = p.location;
        for (const e of dim.getEntities({ type: FUND, location: l, maxDistance: 2.4 })) pick(p, e);
        if (Math.hypot(l.x - PLACES.peak.x, l.z - PLACES.peak.z) < 12 && l.y >= PLACES.peak.top) ach.flag(p, "peak");
        if (!p.isOnGround && p.getComponent("minecraft:riding")?.entityRidingOn?.typeId === REINDEER) ach.flag(p, "flight");
        if (s.star === "held" && Math.hypot(l.x - meta.treeTop.x, l.y - meta.treeTop.y, l.z - meta.treeTop.z) < 10) finale(p);
        // who once got a saddle or the trousers and has lost them gets new ones - whatever the story's state is by then
        if (near(p, huf, 6) && (s.done.includes("stall") || p.getDynamicProperty("np:saddle"))) {
          gift(p, "np:saddle", SADDLE,
            "§fStallmeister Huf§7: Hier, dein §fRentiersattel§7! Leg ihn einem zahmen Rentier auf und steig auf – es fliegt dorthin, wohin du schaust, mit der Sprungtaste steigt es.",
            "§fStallmeister Huf§7: Den Sattel verloren? Das passiert den Besten. Hier ist ein neuer §fRentiersattel§7 – pass gut auf ihn auf.");
        }
        if (s.star === "set" ? near(p, meta.santa, 7) : (p.getDynamicProperty("np:hose") && near(p, flocke, 5))) {
          gift(p, "np:hose", HOSE,
            "§fWeihnachtsmann§7: Ho ho ho! Ihr habt Weihnachten gerettet. Nimm meine zweite §fHose§7 – sie macht dich auf Schnee und Eis schnell, und in ihren tiefen Taschen findet sich jeden Tag eine Kleinigkeit.",
            s.star === "set" ? "§fWeihnachtsmann§7: Ho ho ho, die Hose ist weg? Gut, dass die Elfen mir immer mehrere nähen. Hier ist eine neue §fHose§7."
              : "§fOberelf Flocke§7: Du hast die Hose verloren? Der Weihnachtsmann hat für solche Fälle eine bei mir gelassen. Hier, bitte!");
        }
      } catch (e) { log({ error: errText(e), where: "quest second" }); }
    }
  }, 20);

  // ---- the trousers, in every world -----------------------------------------------------------------------------------------
  system.runInterval(() => {
    let day = -1;
    for (const p of world.getAllPlayers()) {
      try {
        if (p.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Legs)?.typeId !== HOSE) continue;
        const l = p.location, dim = p.dimension;
        let cold = false;
        try { cold = coldGround(dim.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y - 0.2), z: Math.floor(l.z) })?.typeId) || coldGround(dim.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) })?.typeId); } catch { /* outside the world */ }
        if (cold) p.addEffect("speed", 50, { amplifier: 1, showParticles: false });
        if (day < 0) day = world.getDay();
        const last = p.getDynamicProperty("np:pocket");
        if (typeof last === "number" && last >= day) continue;
        p.setDynamicProperty("np:pocket", day);
        const [item, amount, , words] = pocket(Math.random());
        const rest = p.getComponent("minecraft:inventory")?.container?.addItem(new ItemStack(item, amount));
        if (rest) dim.spawnItem(rest, l);
        ach.add(p, "pocket");
        p.sendMessage(`§7In der Tasche deiner Weihnachtsmannhose steckt etwas: §f${words}§7.`);
        p.playSound("random.pop", { volume: 0.7 });
      } catch (e) { log({ error: errText(e), where: "trousers" }); }
    }
  }, 20);

  world.afterEvents.dataDrivenEntityTrigger.subscribe((ev) => {
    if (ev.eventId !== "mcfs:on_tame" || ev.entity.typeId !== REINDEER) return;
    try {
      ev.entity.addTag(TAME);
      const [who] = ev.entity.dimension.getPlayers({ location: ev.entity.location, maxDistance: 8, closest: 1 });
      if (who) ach.add(who, "tamed");
    } catch (e) { log({ error: errText(e), where: "tame" }); }
  });

  return {
    story: get,
    look: () => look(get()),
    storm: () => !get().dome,
    /** A player speaks to an elf: it takes what it needs from the inventory and says how things stand. */
    talk(player, id) {
      const s = get();
      ach.elf(player, id);
      if ((id === "span" || id === "zimt") && s.star !== "set") {
        const box = player.getComponent("minecraft:inventory")?.container, stacks = [];
        for (let slot = 0; box && slot < box.size; slot++) { const it = box.getItem(slot); if (it) stacks.push({ slot, typeId: it.typeId, amount: it.amount }); }
        const { take, got } = deliver(s, id, stacks);
        for (const t of take) {
          const it = box.getItem(t.slot);
          if (it.amount <= t.amount) box.setItem(t.slot, undefined); else { it.amount -= t.amount; box.setItem(t.slot, it); }
        }
        if (take.length) {
          ach.flag(player, "helper");
          player.sendMessage(`§a${id === "span" ? "Werkmeister Span" : "Bäckerin Zimt"} nimmt, was du mitgebracht hast. Danke!`);
          log({ story: "deliver", by: player.name, got });
          progress();
        }
      }
      player.sendMessage(says(id, get()));
    },
    /** The portal's "Geschichte neu starten": everything as at the beginning; what players own stays theirs. */
    reset(paint = true) {
      const before = look(get()), round = (get().round ?? 0) + 1;
      story = { ...fresh(), round };
      save();
      try { for (const e of pole().getEntities({ type: FUND })) e.remove(); for (const e of pole().getEntities({ type: SANTA })) e.remove(); } catch { /* nobody there, nothing loaded */ }
      if (paint) repaint(before, look(get()));
    },
    /** For the admin at the console (main.js: scriptevent mcfs:nordpol story ...). */
    admin(what, args, player) {
      const s = get();
      if (what === "task" && TASKS.includes(args[0])) {
        if (args[0] === "post") s.letters = meta.letters.map((_, i) => i);
        if (args[0] === "gesch") s.gifts = meta.gifts.map((_, i) => i);
        if (args[0] === "werk") { s.log = NEED.log; s.wool = NEED.wool; s.coal = NEED.coal; }
        if (args[0] === "back") s.baked = NEED.baked;
        if (args[0] === "stall") s.stall = NEED.stall;
        progress();
      } else if (what === "star" && ["peak", "held"].includes(args[0])) { s.star = args[0]; save(); }
      else if (what === "finale" && player) finale(player);
      else if (what === "talk" && player) this.talk(player, args[0]);
      else if (what === "day" && player) player.setDynamicProperty("np:pocket", undefined);
      else if (what === "give" && player) give(player, args[0] === "hose" ? HOSE : SADDLE);
      else if (what === "wear" && player) player.getComponent("minecraft:equippable")?.setEquipment("Legs", new ItemStack(HOSE, 1)); // for a look at them: a click cannot be sent
      return { story: s, ...(player ? { player: player.name, ach: of(player).c, elves: of(player).e } : {}) };
    },
  };
}
