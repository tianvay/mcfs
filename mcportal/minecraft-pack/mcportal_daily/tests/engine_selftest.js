// Engine check for the test server only (world-pack.sh and setup.sh leave tests/ out):
// copy this file into scripts/ of a COPY of the pack and make it the manifest entry. It loads main.js and logs:
//   api      the events main.js relies on exist (beforeEvents.playerInteractWithEntity is optional)
//   control  test date, complete (with Sterntaler: load mcportal_shop 1.2.0 too -> "booking" reason "daily"),
//            reroll and state through the console commands
import * as mc from "@minecraft/server";
import "./main.js";

const { system, world } = mc;
const out = (o) => console.warn("[mcportal-daily] " + JSON.stringify({ v: 1, event: "test", ...o }));

system.runTimeout(() => {
  const after = Object.keys(Object.getPrototypeOf(world.afterEvents));
  const need = ["playerBreakBlock", "playerPlaceBlock", "entityDie", "itemCompleteUse", "playerInteractWithEntity",
    "entitySpawn", "playerSpawn", "playerLeave"];
  out({
    check: "api",
    ok: need.every((k) => after.includes(k)),
    missing: need.filter((k) => !after.includes(k)),
    before_interact: Object.keys(Object.getPrototypeOf(world.beforeEvents)).includes("playerInteractWithEntity"),
  });

  const run = (cmd) => world.getDimension("overworld").runCommand(`scriptevent mcfs:daily ${cmd}`);
  run("date 2026-12-05");
  run("complete 3 Steve");      // hard task: 5 Sterntaler
  run("complete 3 Steve");      // nothing twice
  run("complete 1 Steve");
  run("complete 2 Steve");      // the third: bonus +5, streak 1
  run("reroll Alex");
  run("complete 4 Alex");       // refused
  run("date 2026-12-06");       // new day: Steve keeps the streak, gets new tasks
  run("complete 1 Steve");
  run("state");
  run("date off");
  out({ check: "control", sent: true });
}, 40);
