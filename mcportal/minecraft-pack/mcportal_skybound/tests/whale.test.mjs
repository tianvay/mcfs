// node --test mcportal/minecraft-pack/mcportal_skybound/tests/whale.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { BLOCKS, genRegion, islandColumn, islandsNear, makeWorld, realmAt } from "../scripts/gen.js";
import { HIGH, LEVELS, LOW, REACH, WHALE_BLOCKS, diff, dockOf, homePath, makeRoute, pierBlocks, shape, turnSteps, unpack } from "../scripts/whale.js";

const w = makeWorld(1), route = makeRoute(w), dock = dockOf(w);
const count = (cells, name) => [...cells.values()].filter((b) => WHALE_BLOCKS[b - 1] === `mcfs:whale_${name}`).length;

test("the whale: same blocks every time, inside its box, in every direction", () => {
  for (const yaw of [0, 15, 30, 90, 150, 270]) {
    const cells = shape(yaw, LEVELS);
    assert.deepEqual([...shape(yaw, LEVELS)], [...cells], "a restart draws the same whale");
    assert.ok(cells.size > 8000 && cells.size < 12000, `${cells.size} blocks at ${yaw}`);
    for (const [key, block] of cells) {
      const [x, y, z] = unpack(key);
      assert.ok(Math.abs(x) <= REACH && Math.abs(z) <= REACH && y >= LOW && y <= HIGH, `cell ${x},${y},${z} inside the box`);
      assert.ok(WHALE_BLOCKS[block - 1], "known block");
    }
  }
  const middle = [...shape(270, 0)].find(([key]) => unpack(key).every((v) => v === 0));
  assert.equal(WHALE_BLOCKS[middle[1] - 1], "mcfs:whale_skin", "its middle is skin - the script looks there to see whether it still stands");
});

test("corruption: every lit pillar takes some of it, the free whale has none and wears moss", () => {
  let before = Infinity;
  for (let level = LEVELS; level >= 0; level--) {
    const cells = shape(0, level), bad = count(cells, "rot") + count(cells, "vein") + count(cells, "crystal");
    assert.ok(bad < before, `level ${level}: ${bad} blocks of corruption, less than before`);
    before = bad;
    if (level === 0) { assert.equal(bad, 0); assert.ok(count(cells, "moss") > 200); } else assert.equal(count(cells, "moss"), 0);
  }
  assert.ok(count(shape(0, LEVELS), "glow") > 40, "even the fully corrupted whale still shows some of its lights");
});

test("a step changes exactly what differs between two poses", () => {
  const apply = (world, runs, at) => {
    for (const [x, y0, z, y1, block] of runs) for (let y = y0; y <= y1; y++) {
      const k = `${at[0] + x},${at[1] + y},${at[2] + z}`;
      if (block) world.set(k, block); else world.delete(k);
    }
  };
  const expected = (cells, at) => new Map([...cells].map(([key, block]) => { const [x, y, z] = unpack(key); return [`${at[0] + x},${at[1] + y},${at[2] + z}`, block]; }));
  const sorted = (m) => [...m].sort();
  const world = new Map();
  let cells = shape(30, 6), at = [100, 150, -40];
  apply(world, diff(null, cells), at);
  assert.deepEqual(sorted(world), sorted(expected(cells, at)), "drawn from nothing");
  for (const [yaw, level, move] of [[30, 6, [2, 0, 1]], [30, 6, [2, 1, 1]], [45, 6, [0, 0, 0]], [45, 3, [0, 0, 0]], [45, 3, [-1, -2, 2]], [270, 0, [0, 0, -2]]]) {
    const next = shape(yaw, level), to = at.map((v, i) => v + move[i]);
    const runs = diff(cells, next, ...move);
    apply(world, runs, to);
    assert.deepEqual(sorted(world), sorted(expected(next, to)), `after ${yaw}/${level}/${move}`);
    cells = next; at = to;
  }
  const step = diff(shape(0, 6), shape(0, 6), 2, 0, 0);
  assert.ok(step.length < 3200, `${step.length} columns for a plain step - the server does this every second`);
});

test("the round: closed, gentle, through all six realms and above every island", () => {
  const realms = new Set();
  for (let i = 0; i < route.n; i++) {
    const j = (i + 1) % route.n;
    assert.ok(Math.abs(route.x[j] - route.x[i]) <= 1 && Math.abs(route.z[j] - route.z[i]) <= 1 && Math.abs(route.y[j] - route.y[i]) <= 1, `step ${i} is one block at most`);
    assert.ok(route.y[i] + HIGH < 236 && route.y[i] + LOW > 60, `height ${route.y[i]} at ${i}`);
    realms.add(realmAt(route.x[i], route.z[i], 1));
  }
  assert.deepEqual([...realms].sort(), [1, 2, 3, 4, 5, 6]);
  assert.ok([...route.yaw].every((y) => y % 15 === 0), "straight legs");
  let near = Infinity;
  for (let i = 0; i < route.n; i++) near = Math.min(near, Math.hypot(route.x[i], route.z[i]));
  assert.ok(near < 240 && near > 150, `comes within ${Math.round(near)} blocks of the start island - in sight, through the haze`);
  for (let realm = 1; realm <= 6; realm++) {
    const i = route.cornerAt[realm - 1], d = Math.hypot(route.x[i] - w.mains[realm].x, route.z[i] - w.mains[realm].z);
    assert.ok(d < 140 && d > 100, `passes the landmark of realm ${realm} at ${Math.round(d)} blocks`);
  }
  for (let i = 0; i < route.n; i += 7) {
    for (const key of shape(route.yaw[i], 6).keys()) {
      const [dx, dy, dz] = unpack(key);
      if ((dx * 7 + dz * 3) % 11) continue; // a sample of its blocks is enough
      const x = route.x[i] + dx, z = route.z[i] + dz;
      for (const isl of islandsNear(w, x, z, 0)) {
        const col = islandColumn(isl, x, z);
        assert.ok(!col || route.y[i] + dy > col.top + 2, `pose ${i}: clear of the island at ${isl.x},${isl.z}`);
      }
    }
  }
});

test("the way home: from anywhere on the round to the pier, the short way round, without touching an island", () => {
  const north = shape(270, 0);
  for (const from of [0, 300, 900, 1500, route.cornerAt[4], 2000, route.n - 1]) {
    const h = homePath(w, route, from, route.y[from]), last = h.n - 1;
    assert.deepEqual([h.x[0], h.y[0], h.z[0]], [route.x[from], route.y[from], route.z[from]], "starts where the whale is");
    assert.deepEqual([h.x[last], h.y[last], h.z[last], h.yaw[last]], [dock.x, dock.y, dock.z, dock.yaw], "ends at the pier");
    assert.ok(h.n <= route.n / 2 + 440, `${h.n} poses from ${from}`);
    for (let i = 1; i < h.n; i++) assert.ok(Math.abs(h.x[i] - h.x[i - 1]) <= 1 && Math.abs(h.z[i] - h.z[i - 1]) <= 1 && Math.abs(h.y[i] - h.y[i - 1]) <= 1, `step ${i} from ${from}`);
    for (let i = h.n - 300; i < h.n; i += 3) { // the glide down past the islands south of the start
      for (const key of north.keys()) {
        const [dx, dy, dz] = unpack(key);
        if (i < last && (dx * 7 + dz * 3) % 5) continue;
        const x = h.x[i] + dx, y = h.y[i] + dy, z = h.z[i] + dz;
        for (const isl of islandsNear(w, x, z, 0)) {
          const col = islandColumn(isl, x, z);
          assert.ok(!col || y > col.top + 12 || y < col.bottom - 1, `pose ${i} from ${from}: clear of the island at ${isl.x},${isl.z}`);
        }
      }
    }
  }
});

test("the pier: on the south rim of the start island, in free air, and the docked whale touches nothing", () => {
  const pier = pierBlocks(w);
  const there = new Map(); // what the generator puts around the pier
  for (const [rx, rz] of [[0, 0], [0, 1], [-1, 0], [-1, 1]]) {
    for (const [x0, y0, z0, , y1, z1, b] of genRegion(w, rx, rz)) {
      if (x0 < -30 || x0 > 50 || z1 < 20 || y1 < 60 || y0 > 125) continue;
      for (let z = Math.max(z0, 20); z <= z1; z++) for (let y = Math.max(y0, 60); y <= Math.min(y1, 125); y++) {
        if (BLOCKS[b] === "minecraft:air") there.delete(`${x0},${y},${z}`); else there.set(`${x0},${y},${z}`, BLOCKS[b]);
      }
    }
  }
  const deck = pier.boxes[0];
  assert.equal(deck[1], dock.deck);
  let onLand = 0, cells = 0;
  const mine = new Set();
  for (const [x0, y0, z0, x1, y1, z1] of pier.boxes) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
    cells++; mine.add(`${x},${y},${z}`);
    if (there.has(`${x},${y},${z}`)) onLand++;
  }
  assert.ok(onLand >= 1 && onLand <= 9, `the deck begins on the island (${onLand} blocks) ...`);
  assert.ok(cells - onLand > 150, "... and reaches out into the air");
  const [cx0, cy0, cz0, cx1, cy1, cz1] = pier.clear;
  for (let x = cx0; x <= cx1; x++) for (let y = cy0; y <= cy1; y++) for (let z = cz0; z <= cz1; z++) {
    assert.ok(!/log|stone|grass_block|dirt/.test(there.get(`${x},${y},${z}`) ?? ""), `nothing solid stands on the deck at ${x},${y},${z}`);
  }
  let top = -999;
  for (const key of shape(dock.yaw, 0).keys()) {
    const [dx, dy, dz] = unpack(key), k = `${dock.x + dx},${dock.y + dy},${dock.z + dz}`;
    assert.ok(!there.has(k), `the docked whale is clear of the world at ${k}`);
    assert.ok(!mine.has(k), `... and of the pier at ${k}`);
    if (dx === 0) top = Math.max(top, dock.y + dy);
  }
  assert.equal(top, dock.deck - 1, "from the gangway it is one step down onto its back");
});

test("turning goes the short way round, a step at a time", () => {
  assert.deepEqual(turnSteps(30, 90), [45, 60, 75, 90]);
  assert.deepEqual(turnSteps(30, 330), [15, 0, 345, 330]);
  assert.deepEqual(turnSteps(270, 270), []);
  assert.equal(turnSteps(90, 270).length, 12);
});
