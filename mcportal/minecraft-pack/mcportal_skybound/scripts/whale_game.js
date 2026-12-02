// MCFS Skybound - the sky whale in the game: draws the whale of whale.js into the sky dimension and moves it.
//
// While it is corrupted it travels a ring through all six realms. Every pillar that is lit on the start island
// takes a sixth of the corruption off it. When all six shine it is free, flies to the pier south of the start
// island and stays there.
//
// The whale is blocks. "Moving" means: set the blocks that are new at the next place, clear those that are left
// behind - a few hundred columns per step, not the whole animal. What stands in the world is remembered
// (world property sky:whale); after a restart, or when something went wrong, the place is wiped and drawn afresh.
// Whale blocks are set only into air and cleared only where they are whale blocks, so islands and whatever players
// build in its way are never harmed. (Asked block by block: a fill with a filter does not find air where a part
// of the world has never held a block - measured on 1.26.66, it set a third of the whale.)
// The whale only moves while somebody is in the sky dimension. A loaded area travels with it, because blocks can
// only be set where the world is loaded.
import { system, world, BlockPermutation, BlockVolume } from "@minecraft/server";
import { REALMS, realmAt } from "./gen.js";
import { HIGH, LEVELS, LOW, REACH, WHALE_BLOCKS, diffJob, dockOf, homePath, makeRoute, pierBlocks, shapeJob, turnSteps, unpack } from "./whale.js";

const STRIDE = 2;        // blocks per step
const PACE = 20;         // ticks between two steps while it roams ...
const PACE_HOME = 10;    // ... and on its way home
const BATCH = 1000;      // columns per tick
const AREA = 56;         // the loaded area reaches this far from its middle
const MARGIN = REACH + 3;
const PLANTS = ["minecraft:short_grass", "minecraft:allium", "minecraft:azure_bluet", "minecraft:dandelion", "minecraft:oak_leaves", "minecraft:birch_leaves"];

/** env: what main.js shares - log, errText, sky, loadArea, getLand, lit, count, ready, DIM, SEED. */
export function startWhale(env) {
  const { log, errText, sky, getLand, DIM } = env;
  const ONLY_WHALE = { blockFilter: { includeTypes: WHALE_BLOCKS } };
  let perms = null, route = null, home = null, dock = null;
  let st = null;          // { mode: roam|home|dock, i: pose on the ring, k: pose on the way home, from, pose: {x,y,z,yaw,lvl}, ghost, areas }
  let dirty = true;       // what stands in the world may differ from st.pose
  let busy = false, force = false, idle = 0, beat = 0, stride = STRIDE, pace = 0;
  const newStats = () => ({ steps: 0, runs: 0, work: 0, waits: 0, since: Date.now(), tick: system.currentTick });
  let stats = null;
  const shapes = new Map(), moves = new Map();

  const save = () => world.setDynamicProperty("sky:whale", JSON.stringify(st));
  const level = () => LEVELS - env.count(env.lit());

  /** Runs a job of whale.js a few milliseconds per tick. */
  async function work(job) {
    for (;;) {
      const t = Date.now();
      let step;
      do { step = job.next(); } while (!step.done && Date.now() - t < 8);
      if (step.done) return step.value;
      await system.waitTicks(1);
    }
  }
  async function shapeOf(yaw, lvl) {
    const key = `${yaw}|${lvl}`;
    let cells = shapes.get(key);
    if (!cells) {
      cells = await work(shapeJob(yaw, lvl));
      if (shapes.size >= 6) shapes.delete(shapes.keys().next().value);
      shapes.set(key, cells);
    }
    return cells;
  }
  /** The columns that turn the whale at pose a into the whale at pose b. Plain steps come back often: remembered. */
  async function change(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const plain = a.yaw === b.yaw && a.lvl === b.lvl;
    const key = `${b.yaw}|${b.lvl}|${dx},${dy},${dz}`;
    if (plain && moves.has(key)) return moves.get(key);
    const runs = await work(diffJob(await shapeOf(a.yaw, a.lvl), await shapeOf(b.yaw, b.lvl), dx, dy, dz));
    if (plain) { if (moves.size >= 48) moves.clear(); moves.set(key, runs); }
    return runs;
  }

  async function apply(runs, at) {
    const dim = sky();
    let failed = 0, t = Date.now();
    for (let i = 0; i < runs.length; i++) {
      const [dx, y0, dz, y1, block] = runs[i];
      try {
        if (block) {
          for (let y = y0; y <= y1; y++) {
            const b = dim.getBlock({ x: at.x + dx, y: at.y + y, z: at.z + dz });
            if (!b) { failed++; break; }
            if (b.isAir || b.typeId.startsWith("mcfs:whale_")) b.setPermutation(perms[block - 1]);
          }
        } else dim.fillBlocks(new BlockVolume({ x: at.x + dx, y: at.y + y0, z: at.z + dz }, { x: at.x + dx, y: at.y + y1, z: at.z + dz }), "minecraft:air", ONLY_WHALE);
      } catch { failed++; }
      if (i % BATCH === BATCH - 1) { stats.work += Date.now() - t; await system.waitTicks(1); t = Date.now(); }
    }
    stats.work += Date.now() - t;
    return failed;
  }
  /** Removes every whale block around a place. False when a part of it is not loaded. */
  async function wipe(at) {
    const dim = sky();
    try {
      for (let y = at.y + LOW - 3; y <= at.y + HIGH + 3; y += 5) {
        dim.fillBlocks(new BlockVolume({ x: at.x - MARGIN, y, z: at.z - MARGIN }, { x: at.x + MARGIN, y: Math.min(y + 4, at.y + HIGH + 3), z: at.z + MARGIN }), "minecraft:air", ONLY_WHALE);
        await system.waitTicks(1);
      }
      return true;
    } catch { return false; }
  }
  /** True when every chunk the whale touches at a place answers. An area loads chunk by chunk, so all are asked. */
  function loaded(at) {
    const dim = sky();
    try {
      for (let dx = -MARGIN; dx <= MARGIN; dx += 13) for (let dz = -MARGIN; dz <= MARGIN; dz += 13) {
        if (!dim.getBlock({ x: at.x + dx, y: at.y, z: at.z + dz })) return false;
      }
      return true;
    } catch { return false; }
  }

  // The loaded area that travels with the whale. A new one is asked for a little ahead, the one before stays until
  // the next: giving an area up at once takes chunks of its neighbour with it (docs/26-himmelswelt.md).
  function hold(at, ahead) {
    const last = st.areas.at(-1), safe = AREA - MARGIN;
    // asked for six blocks before the whale would leave the last one, so the new one has time to load
    if (last && Math.abs(at.x - last.x) <= safe - 6 && Math.abs(at.z - last.z) <= safe - 6) return;
    const reach = safe - 2, rad = ((ahead ?? at.yaw) * Math.PI) / 180;
    const x = Math.round(at.x + (ahead === null ? 0 : Math.cos(rad) * reach)), z = Math.round(at.z + (ahead === null ? 0 : Math.sin(rad) * reach));
    const id = `skybound_whale_${(st.areaNo = ((st.areaNo ?? 0) + 1) % 1000)}`;
    env.loadArea(id, { dimension: sky(), from: { x: x - AREA, y: 0, z: z - AREA }, to: { x: x + AREA, y: 0, z: z + AREA } });
    st.areas.push({ id, x, z });
    while (st.areas.length > 2) release(st.areas.shift().id);
    save();
  }
  const release = (id) => { try { world.tickingAreaManager.removeTickingArea(id); } catch { /* gone already */ } };
  function releaseAll() {
    if (!st.areas.length) return;
    for (const a of st.areas) release(a.id);
    st.areas = [];
    save();
  }

  function tell(text) { world.sendMessage(text); }
  function title(main, sub) {
    for (const p of world.getPlayers()) if (p.dimension.id === DIM) p.onScreenDisplay.setTitle(main, { subtitle: sub, fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20 });
  }

  // ---- the pier ---------------------------------------------------------------------------------------------------------

  /** Builds the pier where it is missing. Only into air, so it never cuts into the island or the whale. */
  function pier() {
    if (!dock) return;
    const dim = sky(), p = pierBlocks(getLand());
    for (let z = p.clear[2]; z <= p.clear[5] + 15; z += 16) { // every chunk it crosses must be there, or only a part is built
      if (!dim.getBlock({ x: p.clear[0], y: p.clear[1], z: Math.min(z, p.clear[5]) }) || !dim.getBlock({ x: dock.x, y: p.clear[1], z: Math.min(z, p.clear[5]) })) return;
    }
    let set = 0;
    try {
      const c = p.clear;
      dim.fillBlocks(new BlockVolume({ x: c[0], y: c[1], z: c[2] }, { x: c[3], y: c[4], z: c[5] }), "minecraft:air", { blockFilter: { includeTypes: PLANTS } });
      for (const [x0, y0, z0, x1, y1, z1, id] of p.boxes) {
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
          const b = dim.getBlock({ x, y, z });
          if (b?.isAir) { b.setType(id); set++; }
        }
      }
    } catch (e) { return log({ error: errText(e), where: "pier" }); }
    if (set) log({ pier: "built", blocks: set });
  }

  // ---- one step ---------------------------------------------------------------------------------------------------------

  function load() {
    try { st = JSON.parse(world.getDynamicProperty("sky:whale") ?? "null"); } catch { st = null; }
    st ??= { mode: "roam", i: 0, k: 0, from: null, pose: null, ghost: null, lvl: LEVELS };
    st.areas ??= [];
    for (const a of st.areas) release(a.id); // areas of before the restart
    st.areas = [];
    perms = WHALE_BLOCKS.map((id) => BlockPermutation.resolve(id));
    stats = newStats();
    route = makeRoute(getLand());
    dock = dockOf(getLand());
    st.i %= route.n;
    log({ whale: "ready", mode: st.mode, at: st.pose ? [st.pose.x, st.pose.y, st.pose.z] : null, route: route.n, level: level() });
  }
  const way = () => (st.mode === "roam" ? route : (home ??= homePath(getLand(), route, st.from.i, st.from.y)));
  const poseOn = (p, n, lvl) => ({ x: p.x[n], y: p.y[n], z: p.z[n], yaw: p.yaw[n], lvl });

  async function advance() {
    if (!st) load();
    const lvl = level(), free = lvl === 0;
    if (lvl !== st.lvl) {
      if (lvl < st.lvl && !free) tell(`§dDie Verderbnis weicht vom Himmelswal. §7Noch ${lvl} von ${LEVELS} Säulen fehlen.`);
      st.lvl = lvl;
      moves.clear();
      save();
    }
    if (free && st.mode === "roam") {
      st.mode = "home"; st.k = 0; home = null;
      st.from = { i: st.i, y: st.pose?.y ?? route.y[st.i] };
      save();
      system.runTimeout(() => {
        title("§bDer Himmelswal ist frei", "§fEr kommt zum Steg im Süden der Startinsel");
        tell("§bDer Himmelswal ist frei. §fDie Verderbnis ist von ihm abgefallen. Er macht sich auf den Weg zum Steg im Süden der Startinsel.");
      }, 170);
      log({ whale: "free", from: st.i });
    } else if (!free && st.mode !== "roam") { // the pillars were put to sleep again (admin): back onto the ring
      st.mode = "roam"; st.from = null; home = null;
      st.ghost = st.pose; st.pose = null; dirty = true;
      save();
      log({ whale: "roams again" });
    }
    if (st.mode === "dock" && !dirty) {
      if (++beat % 10 === 0 && loaded(dock)) { // still there? (somebody in creative mode, a command, ...)
        if (sky().getBlock(dock)?.typeId !== WHALE_BLOCKS[0]) { dirty = true; log({ whale: "damaged" }); }
        pier();
      }
      return;
    }
    const active = force || world.getPlayers().some((p) => p.dimension.id === DIM);
    if (!active) { if (++idle === 30) releaseAll(); return; }
    idle = 0;
    const p = way(), n = st.mode === "roam" ? st.i : st.k;
    // The whale stands somewhere else than its way says (a newer pack with another route): take it away there.
    if (st.pose && Math.max(Math.abs(st.pose.x - p.x[n]), Math.abs(st.pose.y - p.y[n]), Math.abs(st.pose.z - p.z[n])) > 24) { st.ghost = st.pose; st.pose = null; }

    if (st.ghost) { // a whale stands where it no longer belongs
      hold(st.ghost, null);
      if (!loaded(st.ghost)) { stats.waits++; return; }
      if (!(await wipe(st.ghost))) return;
      st.ghost = null; save();
    }
    if (!st.pose || dirty) { // draw it afresh
      const want = { ...(st.pose ?? poseOn(p, n, lvl)), lvl };
      hold(want, null);
      if (!loaded(want)) { stats.waits++; return; }
      if (!(await wipe(want))) return;
      const failed = await apply(await work(diffJob(null, await shapeOf(want.yaw, want.lvl))), want);
      if (failed) return log({ whale: "draw failed", failed });
      st.pose = want; dirty = false; save();
      if (st.mode === "dock") { pier(); releaseAll(); }
      return log({ whale: "drawn", at: [want.x, want.y, want.z], yaw: want.yaw, level: lvl, mode: st.mode });
    }

    // where next: shed corruption, turn, or swim on
    const cur = st.pose;
    let next, m = n;
    if (cur.lvl !== lvl) next = { ...cur, lvl };
    else {
      m = st.mode === "roam" ? (n + stride) % p.n : Math.min(p.n - 1, n + stride);
      const yaw = p.yaw[m];
      if (yaw !== cur.yaw) { next = { ...cur, yaw: turnSteps(cur.yaw, yaw)[0] }; m = n; }
      else if (m !== n) next = poseOn(p, m, lvl);
      else { // the end of the way home
        st.mode = "dock"; save();
        pier();
        releaseAll();
        title("§bDer Himmelswal ist da", "§fEr liegt am Steg im Süden der Startinsel");
        tell("§bDer Himmelswal hat am Steg der Startinsel angelegt. §fGeh über den Steg auf seinen Rücken und berühre ihn – er hat ein Geheimnis für dich.");
        return log({ whale: "docked" });
      }
    }
    hold(next, cur.yaw);
    if (!loaded(next)) { stats.waits++; return; }
    const runs = await change(cur, next);
    const failed = await apply(runs, next);
    stats.steps++; stats.runs += runs.length;
    st.pose = next;
    if (st.mode === "roam") st.i = m; else st.k = m;
    if (failed) { dirty = true; log({ whale: "step failed", failed }); }
    save();
  }

  system.runInterval(() => {
    if (busy || !env.ready()) return;
    if (++pace * 10 < (st?.mode === "home" ? PACE_HOME : PACE)) return;
    pace = 0;
    busy = true;
    advance().catch((e) => log({ error: errText(e), where: "whale" })).finally(() => { busy = false; });
  }, 10);

  // the pier stands from the beginning: it shows where the whale will lie one day
  system.runInterval(() => { try { if (env.ready() && st?.mode !== "dock") pier(); } catch (e) { log({ error: errText(e), where: "pier" }); } }, 200);

  // its song, for everybody it passes
  system.runInterval(() => {
    if (!st?.pose || dirty) return;
    for (const p of world.getPlayers()) {
      if (p.dimension.id !== DIM) continue;
      const d = Math.hypot(p.location.x - st.pose.x, p.location.z - st.pose.z);
      if (d > 260) continue;
      try { p.playSound(st.lvl > 0 ? "mob.elderguardian.curse" : "mob.dolphin.idle", { volume: 0.25 + 0.5 * (1 - d / 260), pitch: st.lvl > 0 ? 0.6 : 0.5 }); } catch { /* sound not known */ }
    }
  }, 900);

  world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
    if (!ev.block?.typeId?.startsWith("mcfs:whale_") || st?.mode !== "dock" || ev.isFirstEvent === false) return;
    const player = ev.player, at = ev.block.location;
    system.run(() => {
      try {
        player.dimension.spawnParticle("minecraft:heart_particle", { x: at.x + 0.5, y: at.y + 1.6, z: at.z + 0.5 });
        player.playSound("mob.dolphin.idle", { volume: 0.7, pitch: 0.5 });
        if (env.secret) env.secret(player); // the recipe of the rainbow elytra (elytra_game.js)
        else player.onScreenDisplay.setActionBar("§bDer Himmelswal brummt zufrieden.");
      } catch (e) { log({ error: errText(e), where: "whale touched" }); }
    });
  });

  return {
    /** How far the corrupted whale is from this player (Infinity: it is not out there). */
    distance(player) {
      if (!st?.pose || st.mode !== "roam" || st.lvl < 1 || player.dimension.id !== DIM) return Infinity;
      const l = player.location;
      return Math.hypot(l.x - st.pose.x, l.y - st.pose.y, l.z - st.pose.z);
    },
    /** A line for /skybound info. */
    info(player) {
      if (!st?.pose) return "§7Der Himmelswal ist noch nicht zu sehen.";
      if (st.mode === "dock") return "§bDer Himmelswal §7liegt frei am Steg im Süden der Startinsel. Berühre ihn – er verrät dir ein Geheimnis.";
      const l = player.location, dx = st.pose.x - l.x, dz = st.pose.z - l.z;
      const dirs = ["Osten", "Südosten", "Süden", "Südwesten", "Westen", "Nordwesten", "Norden", "Nordosten"];
      const where = `${Math.round(Math.hypot(dx, dz))} Blöcke im ${dirs[((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) % 8) + 8) % 8]}`;
      if (st.mode === "home") return `§bDer Himmelswal §7ist frei und auf dem Weg zum Steg der Startinsel (${where}).`;
      return `§dDer Himmelswal §7zieht befallen durch ${REALMS[realmAt(st.pose.x, st.pose.z, env.SEED)].name}, ${where}. Verderbnis: §f${st.lvl} von ${LEVELS}§7 – jede leuchtende Säule nimmt ihm ein Stück.`;
    },
    /** scriptevent mcfs:skybound whale [run on|off | goto <pose> | redraw | stride <n> | check] */
    async admin(args) {
      if (!st) load();
      if (args[0] === "run") force = args[1] === "on";
      else if (args[0] === "goto" && Number.isInteger(Number(args[1])) && st.mode === "roam") { st.ghost = st.pose; st.pose = null; st.i = ((Number(args[1]) % route.n) + route.n) % route.n; dirty = true; save(); }
      else if (args[0] === "redraw") dirty = true;
      else if (args[0] === "stride" && Number(args[1]) >= 1) { stride = Math.min(8, Math.floor(Number(args[1]))); moves.clear(); }
      const tam = world.tickingAreaManager;
      // stats: steps and columns since the last call, milliseconds of work for them, and the ticks a second the server made
      const tps = Math.round(((system.currentTick - stats.tick) * 10000) / Math.max(1, Date.now() - stats.since)) / 10;
      const out = { whale: st.mode, i: st.i, k: st.k, of: way().n, pose: st.pose, level: level(), dirty, force, stride, areas: st.areas.map((a) => a.id),
        stats: { steps: stats.steps, runs: stats.runs, work: stats.work, waits: stats.waits, tps } };
      try { out.chunks = [tam.chunkCount, tam.maxChunkCount]; } catch { /* not in this API version */ }
      if (args[0] === "check" && st.pose) { // compare the world with the plan, block by block
        while (busy) await system.waitTicks(1);
        busy = true;
        try {
          const dim = sky(), at = st.pose;
          hold(at, null);
          for (let waited = 0; waited < 200 && !loaded(at); waited += 4) await system.waitTicks(4);
          let wrong = 0, n = 0;
          const found = {}, where = {};
          const cells = await shapeOf(at.yaw, at.lvl);
          for (const [key, block] of cells) {
            const [dx, dy, dz] = unpack(key);
            const is = dim.getBlock({ x: at.x + dx, y: at.y + dy, z: at.z + dz })?.typeId;
            if (is !== WHALE_BLOCKS[block - 1]) { wrong++; const k = `${is}`; found[k] = (found[k] ?? 0) + 1; const c = `${(at.x + dx) >> 4},${(at.z + dz) >> 4}`; where[c] = (where[c] ?? 0) + 1; }
            if (++n % 1500 === 0) await system.waitTicks(1);
          }
          out.check = { blocks: cells.size, wrong, found, where };
          try { // whale blocks around it that do not belong to it: a trail it left behind
            let all = 0;
            for (let y = at.y + LOW - 3; y <= at.y + HIGH + 3; y += 5) {
              all += dim.getBlocks(new BlockVolume({ x: at.x - MARGIN, y, z: at.z - MARGIN }, { x: at.x + MARGIN, y: Math.min(y + 4, at.y + HIGH + 3), z: at.z + MARGIN }), { includeTypes: WHALE_BLOCKS }, true).getCapacity();
            }
            out.check.around = all;
          } catch (e) { out.check.around = errText(e); }
          if (loaded(dock)) {
            out.check.pier = pierBlocks(getLand()).boxes.map(([x0, y0, z0, x1, y1, z1, id]) => {
              let ok = 0;
              for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) if (dim.getBlock({ x, y, z })?.typeId === id) ok++;
              return `${ok}/${(x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1)}`;
            });
          }
          if (st.mode === "dock") releaseAll();
        } finally { busy = false; }
      }
      stats = newStats();
      log(out);
    },
  };
}
