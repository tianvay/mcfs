// The rainbow over the start island, in the game: built once when all six pillars are lit, taken away when they sleep
// again. What it means and where it stands: rainbow.js.
import { system, world, BlockPermutation } from "@minecraft/server";
import { ALL, BANDS, BLOCK_PREFIX, arcArea, arcCells } from "./rainbow.js";

const BUILT = "sky:arc";   // world: the arc stands
const AREA = "skybound_arc";
const BATCH = 400;         // blocks a tick

export function startRainbow({ log, errText, sky, loadArea, getLand, lit, DIM, ready }) {
  let busy = false;
  const stands = () => world.getDynamicProperty(BUILT) === true;

  /** Builds the arc (into free air only) or removes it (its own blocks only). */
  async function change(build) {
    const dim = sky(), altar = getLand().altar, cells = arcCells(altar), area = arcArea(altar);
    loadArea(AREA, { dimension: dim, ...area });
    const loaded = () => [area.from.x, altar.x, area.to.x].every((x) => { try { return !!dim.getBlock({ x, y: altar.y, z: altar.z }); } catch { return false; } });
    for (let waited = 0; waited < 400 && !loaded(); waited += 4) await system.waitTicks(4);
    if (!loaded()) return false; // next time
    const perms = BANDS.map((id) => BlockPermutation.resolve(id));
    let n = 0;
    for (let i = 0; i < cells.length; i++) {
      const [x, y, z, band] = cells[i];
      const block = dim.getBlock({ x, y, z });
      if (build ? block?.isAir : block?.typeId?.startsWith(BLOCK_PREFIX)) { block.setPermutation(build ? perms[band] : BlockPermutation.resolve("minecraft:air")); n++; }
      if (i % BATCH === BATCH - 1) await system.waitTicks(1);
    }
    world.setDynamicProperty(BUILT, build);
    try { world.tickingAreaManager.removeTickingArea(AREA); } catch { /* gone already */ }
    log({ rainbow: build ? "stands" : "gone", blocks: n });
    if (build) {
      for (const p of world.getPlayers()) {
        if (p.dimension.id !== DIM) continue;
        p.playSound("random.levelup", { volume: 0.8, pitch: 0.8 });
        p.onScreenDisplay.setTitle("§cD§6e§er §aR§be§9g§de§cn§6b§eo§ag§be§9n", { subtitle: "§fsteht wieder über der Himmelswelt", fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20 });
      }
    }
    return true;
  }

  system.runInterval(() => {
    if (busy || !ready()) return;
    const want = lit() === ALL;
    if (want === stands()) return;
    busy = true;
    change(want).catch((e) => log({ error: errText(e), where: "rainbow" })).finally(() => { busy = false; });
  }, 100);

  return {
    /** The islands were emptied: whatever stood there is gone. */
    forget() { world.setDynamicProperty(BUILT, false); },
    /** For the self test at the console. */
    probe() {
      const r = { stands: stands(), cells: arcCells(getLand().altar).length };
      try { r.blocks = BANDS.every((id) => !!BlockPermutation.resolve(id)); } catch (e) { r.blocks = errText(e); }
      return r;
    },
  };
}
