// node --test mcportal/minecraft-pack/mcportal_uhrwerk/tests/gen.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { BLOCKS, KIND, REGION, WORLD_RADIUS, Y0, H, QUARTERS, makeCity, regions, genRegion, regionBuf, diffJob, touched } from "../scripts/gen.js";
import { chain, railShape, BULB, LANTERN, LANTERN_H, GLOW, CAMPFIRE, SHROOM, MAGMA, LEAF, WATER, SOCKET, SOURCE, VOID, WOOL_RED, GATE_FRAME, L0 } from "../scripts/core.js";
import { findGate, frameBlocks, opening } from "../scripts/gateplan.js";
import { AREAS, AREA_R, KINDS, NEAR_MAX, areaAt, herdSize, isFree, mayStay, pickKind, room } from "../scripts/fauna.js";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { HAZES, hazeAt, hazeId } from "../scripts/haze.js";
import { survey, walk, railFaults } from "./survey.js";

const sv = survey(1), { city } = sv;

test("the same seed gives the same city, another seed other houses", () => {
  const again = makeCity(1), other = makeCity(2);
  assert.equal(again.meta.houses, city.meta.houses);
  for (const [rx, rz] of [[0, 0], [1, -2], [4, -7], [-8, 0]]) assert.deepEqual(genRegion(again, rx, rz), genRegion(city, rx, rz));
  assert.notDeepEqual(genRegion(other, 1, -2), genRegion(city, 1, -2));
});

test("the list of blocks fits into a byte and every block says how a walker takes it", () => {
  assert.ok(BLOCKS.length < 256);
  assert.equal(new Set(BLOCKS).size, BLOCKS.length);
  assert.equal(KIND.length, BLOCKS.length);
  for (const entry of BLOCKS) { const [id, states] = entry.split("|"); assert.match(id, /^(minecraft|mcfs):[a-z_]+$/); if (states) JSON.parse(states); }
});

test("the boxes of a region are exactly its buffer, stay inside it and inside the world", () => {
  for (const [rx, rz] of [[0, 0], [-1, -1], [4, -6], [6, 0], [-9, 1], [4, 7]]) {
    const b = regionBuf(city, rx, rz), boxes = b.boxes(), back = new Uint8Array(b.d.length);
    for (const [x0, y0, z0, x1, y1, z1, bl] of boxes) {
      assert.ok(x0 >= rx * REGION && x1 < (rx + 1) * REGION && z0 >= rz * REGION && z1 < (rz + 1) * REGION && y0 >= Y0 && y1 < Y0 + H && bl > 0 && bl < BLOCKS.length);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) {
        const i = ((x - rx * REGION) * REGION + (z - rz * REGION)) * H + (y - Y0);
        assert.equal(back[i], 0, "no two boxes share a block"); back[i] = bl;
      }
    }
    assert.deepEqual(back, b.d);
  }
  for (const [rx, rz] of regions(city)) assert.ok(Math.hypot(rx * REGION + 32, rz * REGION + 32) <= WORLD_RADIUS + REGION);
});

test("six quarters, each with a station, a tube, a socket in the tower and the place of its clock part", () => {
  assert.equal(QUARTERS.length, 6);
  for (const key of ["stations", "tubes", "sockets", "sources"]) assert.deepEqual(city.meta[key].map((e) => e.quarter), [0, 1, 2, 3, 4, 5], key);
  assert.equal(city.meta.landmarks.length, 7);
  assert.ok(city.meta.houses > 1000);
});

test("ON FOOT: everything is reached from the spawn without an elytra - also without using the railway's decks", () => {
  for (const opts of [{}, { avoidViaducts: true }]) {
    const w = walk(sv, opts), missed = city.meta.checks.filter((c) => !w.near(c.x, c.y, c.z, c.near));
    assert.deepEqual(missed.map((c) => `${c.what} ${c.x},${c.y},${c.z}`), []);
  }
  const kinds = new Set(city.meta.checks.map((c) => c.what.split(" ")[0]));
  for (const k of ["spawn", "gate", "gallery", "clock", "socket", "station", "tube", "part", "rest", "pier", "street", "door"]) assert.ok(kinds.has(k), k);
  assert.ok(city.meta.checks.filter((c) => c.what === "door").length === city.meta.houses);
});

test("RAILWAY: every rail lies on something solid with room above; the ring is closed; lines only run straight or zigzag", () => {
  assert.deepEqual(railFaults(sv), []);
  assert.equal(city.meta.rails.length, 7);
  for (const line of city.meta.rails) {
    const n = line.cells.length, seen = new Set(line.cells.map(([x, z]) => `${x},${z}`));
    assert.equal(seen.size, n, `${line.id} never crosses itself`);
    for (let i = 0; i < n; i++) {
      const next = line.cells[i + 1] ?? (line.closed ? line.cells[0] : null);
      if (next) assert.equal(Math.abs(next[0] - line.cells[i][0]) + Math.abs(next[1] - line.cells[i][1]), 1, `${line.id}[${i}] joins the next cell`);
    }
  }
  const all = new Map();
  for (const line of city.meta.rails) for (const [x, z] of line.cells) { assert.ok(!all.has(`${x},${z}`), "no two lines share a rail"); all.set(`${x},${z}`, line.id); }
  for (const line of city.meta.rails) for (const [x, z] of line.cells) for (const [dx, dz] of [[1, 0], [0, 1]]) { // no rail of another line next to it: rails would join
    const o = all.get(`${x + dx},${z + dz}`); assert.ok(!o || o === line.id, `${line.id} touches ${o} at ${x},${z}`);
  }
});

test("rail shapes: straight, and the four curves of a zigzag", () => {
  const cells = chain([{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 4, z: 2 }, { x: 4, z: 4 }]);
  assert.deepEqual(cells, [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [4, 1], [4, 2], [4, 3], [4, 4]]);
  assert.deepEqual(cells.map((c, i) => railShape(cells[i - 1], c, cells[i + 1])), [1, 1, 1, 7, 9, 7, 0, 0, 0]);
  assert.throws(() => chain([{ x: 0, z: 0 }, { x: 3, z: 1 }]));
});

// --- sleeping quarters (0.5.0) ------------------------------------------------------------------------------------------
const NONE = [false, false, false, false, false, false], ALL = NONE.map(() => true);
const only = (...on) => NONE.map((_, i) => on.includes(i));
const has = (b, ...blocks) => blocks.some((bl) => b.d.includes(bl));
const run = (job) => { for (;;) { const s = job.next(); if (s.done) return s.value; } };
const mid = (q) => [Math.floor(q.x / REGION), Math.floor(q.z / REGION)];

test("SLEEP: a quarter without its clock part has no light, no fire, no leaves, no water - the old town keeps its lamps", () => {
  for (const q of QUARTERS) {
    const [rx, rz] = mid(q), dark = regionBuf(city, rx, rz, NONE), lit = regionBuf(city, rx, rz, ALL);
    assert.ok(!has(dark, BULB, LANTERN, LANTERN_H, GLOW, CAMPFIRE, SHROOM, MAGMA), q.id);
    assert.ok(has(lit, BULB, LANTERN, LANTERN_H, GLOW, CAMPFIRE, SHROOM, MAGMA), q.id);
    const src = city.meta.sources[QUARTERS.indexOf(q)];
    assert.ok(has(regionBuf(city, Math.floor(src.x / REGION), Math.floor(src.z / REGION), NONE), SOURCE), `${q.id}: the part itself glows and shows the way`);
  }
  assert.ok(!has(regionBuf(city, ...mid(QUARTERS[3]), NONE), LEAF) && has(regionBuf(city, ...mid(QUARTERS[3]), ALL), LEAF));
  assert.ok(!has(regionBuf(city, ...mid(QUARTERS[2]), NONE), WATER) && has(regionBuf(city, ...mid(QUARTERS[2]), ALL), WATER));
  assert.deepEqual(regionBuf(city, 1, 1, NONE).d, regionBuf(city, 1, 1, ALL).d, "old town");
  assert.deepEqual(regionBuf(city, ...mid(QUARTERS[1]), only(1)).d, regionBuf(city, ...mid(QUARTERS[1]), ALL).d, "one quarter awake");
});

test("SLEEP: the tower shows the parts in its sockets and is lit higher with every one; airships come with the harbour", () => {
  const count = (b, bl) => b.d.reduce((n, v) => n + (v === bl), 0);
  let before = -1;
  for (let n = 0; n <= 6; n++) {
    const aw = NONE.map((_, i) => i < n), bufs = [[0, 0], [-1, 0], [0, -1], [-1, -1]].map(([rx, rz]) => regionBuf(city, rx, rz, aw));
    assert.equal(bufs.reduce((s, b) => s + count(b, SOCKET), 0), 6 - n);
    const lights = bufs.reduce((s, b) => s + count(b, GLOW) + count(b, LANTERN), 0);
    assert.ok(lights > before, `lights with ${n} parts`); before = lights;
  }
  const ship = regions(city).filter(([rx, rz]) => Math.hypot(rx * REGION + 32 - QUARTERS[4].x, rz * REGION + 32) > 150 && has(regionBuf(city, rx, rz, ALL), WOOL_RED) && !has(regionBuf(city, rx, rz, NONE), WOOL_RED));
  assert.ok(ship.length >= 2, "regions that hold an airship only when the harbour is awake");
});

test("WAKE: the difference between two states, placed over the old one, is exactly the new one - both ways", () => {
  const apply = (b, boxes) => { for (const [x0, y0, z0, x1, y1, z1, bl] of boxes) b.box(x0, y0, z0, x1, y1, z1, bl === VOID ? 0 : bl); return b; };
  let changed = 0;
  for (const [from, to] of [[NONE, only(4)], [only(4), NONE], [only(0, 1), only(0, 1, 2, 3)], [only(3), ALL]]) {
    for (const [rx, rz] of regions(city)) {
      if (!touched(city, rx, rz, from, to)) { if ((rx + rz) % 7 === 0) assert.deepEqual(regionBuf(city, rx, rz, from).d, regionBuf(city, rx, rz, to).d, `untouched ${rx},${rz}`); continue; }
      if ((rx * 3 + rz) % 4 !== 0 && Math.hypot(rx, rz) > 2) continue; // a sample is enough
      const boxes = run(diffJob(city, rx, rz, from, to));
      changed += boxes.length;
      assert.deepEqual(apply(regionBuf(city, rx, rz, from), boxes).d, regionBuf(city, rx, rz, to).d, `${rx},${rz}`);
    }
  }
  assert.ok(changed > 500);
  assert.equal(run(diffJob(city, 0, 0, ALL, ALL)).length, 0);
});

test("SLEEP: every quarter has places where it shows that it is awake, inside the quarter", () => {
  for (const q of QUARTERS) {
    const fx = city.meta.fx[QUARTERS.indexOf(q)];
    assert.ok(fx.length >= 10, `${q.id} ${fx.length}`);
    for (const [x, y, z] of fx) assert.ok(Math.hypot(x - q.x, z - q.z) < 184 && y > 100 && y < 200);
  }
});

test("GATE: a frame around 2 x 3 is found from any block of its opening, in both directions; a hole in the frame is not a gate", () => {
  for (const axis of ["x", "z"]) {
    const gate = { x: 10, y: 64, z: -7, axis }, key = (p) => `${p.x},${p.y},${p.z}`;
    const frame = new Set(frameBlocks(gate).map(key));
    const isFrame = (x, y, z) => frame.has(key({ x, y, z })), isAir = (x, y, z) => !isFrame(x, y, z) && y >= 64;
    assert.equal(frame.size, 10);
    assert.deepEqual(opening(gate).map((o) => o.tile).sort(), [0, 1, 2, 3, 4, 5]);
    assert.equal(opening(gate).find((o) => o.y === gate.y + 2 && o.x === gate.x && o.z === gate.z).tile, 0, "tile 0 is the top one");
    for (const o of opening(gate)) assert.deepEqual(findGate(isAir, isFrame, o, axis), gate, `${axis} from ${key(o)}`);
    assert.equal(findGate(isAir, isFrame, opening(gate)[0], axis === "x" ? "z" : "x"), null, "the other direction");
    for (const f of frameBlocks(gate)) {
      const holed = (x, y, z) => isFrame(x, y, z) && key({ x, y, z }) !== key(f);
      assert.equal(findGate((x, y, z) => !holed(x, y, z) && y >= 64, holed, opening(gate)[0], axis), null, `hole at ${key(f)}`);
    }
  }
});

test("GATE HOME: the gate on the square is a whole gate with a free opening, and one can walk through it", () => {
  const h = city.meta.homeGate, bufs = new Map();
  const at = (x, y, z) => {
    const rx = Math.floor(x / REGION), rz = Math.floor(z / REGION), k = `${rx},${rz}`;
    if (!bufs.has(k)) bufs.set(k, regionBuf(city, rx, rz, [false, false, false, false, false, false]));
    return bufs.get(k).get(x, y, z);
  };
  const found = findGate((x, y, z) => at(x, y, z) === 0, (x, y, z) => at(x, y, z) === GATE_FRAME, { x: h.x, y: h.y, z: h.z }, h.axis);
  assert.deepEqual(found, { x: h.x, y: h.y, z: h.z, axis: h.axis });
  assert.equal(h.y, L0 + 1);
  for (const dz of [-1, 1]) for (const o of opening(h)) assert.equal(at(o.x, o.y, o.z + dz), 0, "free in front and behind");
});

test("FAUNA: every creature of fauna.js has its files, every file its creature; foes and friends carry the right family", () => {
  const dir = new URL("../entities/", import.meta.url), files = readdirSync(dir).filter((f) => f.startsWith("uw_")).map((f) => f.slice(3, -5)).sort();
  assert.deepEqual(files, Object.keys(KINDS).sort());
  for (const [key, k] of Object.entries(KINDS)) {
    const text = readFileSync(new URL(`uw_${key}.json`, dir), "utf8"), ent = JSON.parse(text)["minecraft:entity"];
    assert.equal(ent.description.identifier, k.id);
    assert.ok(text.includes(k.foe ? '"mcfs_uw_foe"' : '"mcfs_uw_friend"') && !text.includes(k.foe ? '"mcfs_uw_friend"' : '"mcfs_uw_foe"'), key);
    assert.ok(!text.includes("minecraft:transformation") && !text.includes("burns_in_daylight"), `${key} stays what it is, also by day`);
    assert.ok(!!ent.events?.["mcfs:look"] === !!k.look, `${key}: look`);
    assert.ok(existsSync(new URL(`../../mcportal_uhrwerk_rp/entity/uw_${key}.entity.json`, import.meta.url)), `${key}: client entity`);
  }
});

test("FAUNA: foes only where a quarter sleeps, peaceful ones only where it is awake; nothing in between; the old town is always free", () => {
  const NONE = [false, false, false, false, false, false], rnds = [0, 0.2, 0.4, 0.6, 0.8, 0.999];
  assert.equal(AREAS.length, QUARTERS.length + 1);
  assert.equal(areaAt(0, 40, QUARTERS), 0);
  QUARTERS.forEach((q, i) => { assert.equal(areaAt(q.x, q.z, QUARTERS), i + 1); assert.equal(areaAt(q.x / 2, q.z / 2, QUARTERS), -1, "on the bridge"); });
  assert.ok(AREA_R * 2 < Math.hypot(QUARTERS[0].x - QUARTERS[1].x, QUARTERS[0].z - QUARTERS[1].z), "quarters do not overlap");
  for (let area = 0; area < AREAS.length; area++) {
    for (const [list, foe] of [[AREAS[area].foes, true], [AREAS[area].friends, false]]) for (const key of Object.keys(list)) assert.equal(KINDS[key]?.foe, foe, `${AREAS[area].name}: ${key}`);
    if (area > 0) assert.ok(Object.keys(AREAS[area].foes).length >= 1 && Object.keys(AREAS[area].foes).length <= 3 && Object.keys(AREAS[area].friends).length >= 1);
    for (const r of rnds) {
      const asleep = pickKind(area, NONE, r), on = pickKind(area, NONE.map(() => true), r);
      assert.equal(KINDS[on].foe, false);
      if (area === 0) assert.equal(KINDS[asleep].foe, false); else assert.equal(KINDS[asleep].foe, true);
    }
  }
  assert.equal(pickKind(-1, NONE, 0.5), null);
  const used = new Set(AREAS.flatMap((a) => [...Object.keys(a.foes), ...Object.keys(a.friends)]));
  assert.deepEqual([...used].sort(), Object.keys(KINDS).sort(), "every creature lives somewhere");
  const one = NONE.map((_, i) => i === 2);
  assert.ok(isFree(0, NONE) && !isFree(3, NONE) && isFree(3, one) && !isFree(-1, one));
  assert.ok(mayStay(true, 1, one) && !mayStay(true, 3, one) && !mayStay(true, 0, one) && !mayStay(true, -1, one), "foes");
  assert.ok(mayStay(false, 3, one) && mayStay(false, 0, one) && mayStay(false, -1, one) && !mayStay(false, 1, one), "friends");
  assert.equal(room(NEAR_MAX, 0), 0); assert.equal(room(0, 0), NEAR_MAX); assert.equal(herdSize("uhrwerk_kobold", 1, 0.99), 1);
});

test("HAZE: a sleeping quarter has its own haze, an awake one, the old town and the bridges have none; every haze has its file", () => {
  const NONE = QUARTERS.map(() => false);
  assert.deepEqual(Object.keys(HAZES).sort(), QUARTERS.map((q) => q.id).sort());
  assert.equal(hazeAt(0, 40, QUARTERS, NONE), null, "old town");
  QUARTERS.forEach((q, i) => {
    assert.equal(hazeAt(q.x, q.z, QUARTERS, NONE), hazeId(q.id));
    assert.equal(hazeAt(q.x, q.z, QUARTERS, NONE.map((_, j) => j === i)), null, "awake");
    assert.equal(hazeAt(q.x / 2, q.z / 2, QUARTERS, NONE), null, "on the bridge");
    const file = new URL(`../../mcportal_uhrwerk_rp/fogs/mcfs_uhrwerk_${q.id}_fog_setting.json`, import.meta.url);
    const fog = JSON.parse(readFileSync(file, "utf8"))["minecraft:fog_settings"];
    assert.equal(fog.description.identifier, hazeId(q.id));
    assert.equal(fog.distance.air.fog_color, HAZES[q.id].colour);
    assert.equal(fog.distance.air.fog_end, HAZES[q.id].end);
    const [r, g, b] = [1, 3, 5].map((n) => parseInt(HAZES[q.id].colour.slice(n, n + 2), 16));
    assert.ok(Math.max(r, g, b) <= 112, `${q.id}: a pale haze turns the day white`);
  });
});
