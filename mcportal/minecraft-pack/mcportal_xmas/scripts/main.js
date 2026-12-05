// Weihnachtsdeko (M31): Lichterketten, Adventskranz, Türkranz.
//
// Almost everything is data (blocks/, items/, recipes/ and the graphics pack). The script does one thing: the
// Advent wreath lights its candles by the real date (kranz.js). Every wreath looks at the date when it is placed and
// then once a minute (its own block tick, only while its chunk is loaded) and changes its state only when the number
// of candles is a different one. The light of the wreath is always the same, whatever burns.
//
// Console (not for players): scriptevent mcfs:xmas date 2026-12-20  /  date off   - try a day out, until the restart.

import { ScriptEventSource, system } from "@minecraft/server";
import { berlinDate, isoDate, parseIso } from "./calendar.js";
import { candlesOn, parseControl } from "./kranz.js";

const TAG = "[mcportal-xmas]";
const STATE = "mcfs:kerzen";

let dateOverride = null;
const today = () => dateOverride ?? berlinDate(Date.now());

function report(kind, data = {}) {
  console.warn(TAG + " " + JSON.stringify({ v: 1, [kind]: true, ...data }));
}

function lightUp(block) {
  try {
    if (!block?.isValid) return;
    const perm = block.permutation;
    const n = candlesOn(today());
    if (perm.getState(STATE) !== n) block.setPermutation(perm.withState(STATE, n));
  } catch {
    // block gone or unloaded in between - the next tick or placement does it
  }
}

system.beforeEvents.startup.subscribe((ev) => {
  ev.blockComponentRegistry.registerCustomComponent("mcfs:kerzen_nach_datum", {
    onPlace: (e) => system.run(() => lightUp(e.block)),
    onTick: (e) => lightUp(e.block),
  });
});

system.afterEvents.scriptEventReceive.subscribe((ev) => {
  // only scripts and the console (Server source); typed by a player it does nothing
  if (ev.id !== "mcfs:xmas" || ev.sourceType !== ScriptEventSource.Server) return;
  const cmd = parseControl(ev.message);
  if (!cmd) return report("control", { error: "unbekannt" });
  if (cmd.date !== null && !parseIso(cmd.date)) return report("control", { error: "ungültiges Datum" });
  dateOverride = cmd.date === null ? null : parseIso(cmd.date);
  report("date", { day: isoDate(today()), candles: candlesOn(today()), test: dateOverride !== null });
});

system.run(() => {
  console.warn(`${TAG} {"v":1,"started":true}`); // exactly this: world-pack.sh and the portal wait for it
  report("date", { day: isoDate(today()), candles: candlesOn(today()), test: false });
});
