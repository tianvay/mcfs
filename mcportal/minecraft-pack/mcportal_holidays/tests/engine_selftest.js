// Engine check for the test server only (world-pack.sh and setup.sh leave tests/ out):
// copy this file into scripts/ of a COPY of the pack and make it the manifest entry. It loads main.js and logs:
//   items    every gift of the advent calendar can be made (item ids of this Bedrock version), records too
//   ench     the Nikolaus boots get Schutz I (optional API - "false" only means: boots without enchantment)
//   taler    a gift message to the shop pack (load mcportal_shop 1.1.0 too: a "booking" with reason "holiday")
//   control  test date, state and reset through the console commands
import * as mc from "@minecraft/server";
import "./main.js";
import { DISCS, GIFTS } from "./advent.js";

const { ItemStack, system, world } = mc;
const out = (o) => console.warn("[mcportal-holidays] " + JSON.stringify({ v: 1, event: "test", ...o }));

system.runTimeout(() => {
  const bad = [];
  for (const id of [...new Set(GIFTS.flatMap((g) => g.items.filter((i) => !i.disc).map((i) => i.id))), ...DISCS]) {
    try { new ItemStack(id, 1); } catch (e) { bad.push(`${id}: ${e}`); }
  }
  out({ check: "items", ok: bad.length === 0, bad });

  let ench = false;
  try {
    const boots = new ItemStack("minecraft:iron_boots", 1);
    const type = mc.EnchantmentTypes?.get("protection");
    const comp = boots.getComponent("minecraft:enchantable");
    if (type && comp) {
      comp.addEnchantment({ type, level: 1 });
      ench = comp.getEnchantments().some((e) => e.type.id.endsWith("protection") && e.level === 1);
    }
  } catch (e) { out({ check: "ench", error: String(e) }); }
  out({ check: "ench", ok: ench, api: typeof mc.EnchantmentTypes });

  system.sendScriptEvent("mcfs:holiday_news", JSON.stringify({
    v: 1, kind: "gift", holiday: "advent", player: "Steve", amount: 5, detail: "Adventskalender, Türchen 2",
  }));
  out({ check: "taler", sent: true });

  // console commands through the same path as the portal (Server source)
  world.getDimension("overworld").runCommand("scriptevent mcfs:holiday date 2026-12-24");
  world.setDynamicProperty("mcfs_hol:advent:Steve", JSON.stringify({ y: 2026, d: [1, 2, 3] }));
  world.getDimension("overworld").runCommand("scriptevent mcfs:holiday reset advent 2 Steve");
  world.getDimension("overworld").runCommand("scriptevent mcfs:holiday date off");
  out({ check: "control", sent: true });
}, 40);
