// node --test mcportal/minecraft-pack/mcportal_skybound/tests/gen.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { BLOCKS, CLOUD_Y, FALLBACK, REALMS, REGION, WORLD_RADIUS, genRegion, islandColumn, makeWorld, realmAt, regions, spawnPoint } from "../scripts/gen.js";

const w = makeWorld(1);

test("same seed, same world - a restart continues the same islands", () => {
  const again = makeWorld(1);
  assert.deepEqual(again.islands, w.islands);
  assert.deepEqual(genRegion(again, 0, 0), genRegion(w, 0, 0));
  assert.deepEqual(genRegion(again, 8, 4), genRegion(w, 8, 4), "also far out, with bridges and a landmark nearby");
  assert.notDeepEqual(makeWorld(2).islands, w.islands);
});

test("the start island stands in the middle and the arrival point is on its grass", () => {
  const s = spawnPoint(w);
  const x = Math.floor(s.x), z = Math.floor(s.z);
  const col = islandColumn(w.islands[0], x, z);
  assert.equal(s.y, col.top + 1);
  const ops = genRegion(w, 0, 0);
  const ground = ops.filter((o) => o[0] === x && o[2] <= z && o[5] >= z && o[1] <= col.top && o[4] >= col.top).at(-1);
  assert.equal(BLOCKS[ground[6]], "minecraft:grass_block");
  assert.ok(!ops.some((o) => o[0] === x && o[2] <= z && o[5] >= z && o[1] <= s.y + 1 && o[4] >= s.y), "arrival point is free");
});

test("regions: start first, every box inside its region and inside the build height", () => {
  const list = regions();
  assert.ok(Math.abs(list[0][0] + 0.5) <= 0.5 && Math.abs(list[0][1] + 0.5) <= 0.5, "first region touches the origin");
  let boxes = 0, most = 0;
  for (const [rx, rz] of list) {
    const ops = genRegion(w, rx, rz);
    boxes += ops.length; most = Math.max(most, ops.length);
    for (const [x0, y0, z0, x1, y1, z1, b] of ops) {
      assert.ok(x0 === x1 && x0 >= rx * REGION && x0 < (rx + 1) * REGION, "x inside region");
      assert.ok(z0 <= z1 && z0 >= rz * REGION && z1 < (rz + 1) * REGION, "z inside region");
      assert.ok(y0 <= y1 && y0 >= -16 && y1 < 240, `y ${y0}..${y1} inside what a rebuild empties`);
      assert.ok(BLOCKS[b], "known block");
    }
  }
  assert.ok(boxes > 1_000_000 && boxes < 4_000_000, `${boxes} boxes - the build stays a matter of minutes`);
  assert.ok(most < 40_000, `${most} boxes in the fullest region`);
});

test("islands keep clear of each other and of the edge, clouds lie below them", () => {
  const big = w.islands.filter((i) => i.r >= 6);
  assert.ok(big.length >= 500, `${big.length} islands to walk on`);
  for (const a of big) {
    assert.ok(Math.hypot(a.x, a.z) + a.r < WORLD_RADIUS, "inside the world");
    assert.ok(a.y > CLOUD_Y + 15, "above the clouds");
  }
  // overlap check through a coarse grid instead of every pair
  const cells = new Map();
  for (const a of big) {
    const k = `${Math.floor(a.x / 100)},${Math.floor(a.z / 100)}`;
    cells.set(k, [...(cells.get(k) ?? []), a]);
  }
  for (const a of big) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    for (const c of cells.get(`${Math.floor(a.x / 100) + dx},${Math.floor(a.z / 100) + dz}`) ?? []) {
      if (a !== c) assert.ok(Math.hypot(a.x - c.x, a.z - c.z) >= a.r + c.r, "no overlap");
    }
  }
});

test("six realms around the meadows, each with islands, a landmark and its keepsake", () => {
  assert.equal(REALMS.length, 7);
  assert.equal(realmAt(0, 0, 1), 0, "the start lies in the meadows");
  for (let realm = 1; realm <= 6; realm++) {
    const r = REALMS[realm], main = w.mains[realm], src = w.sources[realm];
    assert.ok(r.item && r.source && r.dir && r.itemName, `${r.id} is complete`);
    assert.equal(realmAt(main.x, main.z, 1), realm, `${r.id}: landmark lies in its own realm`);
    assert.ok(w.islands.filter((i) => i.realm === realm && i.r >= 6).length >= 40, `${r.id} has islands`);
    // the keepsake block really is in the boxes of its region
    const ops = genRegion(w, Math.floor(src.x / REGION), Math.floor(src.z / REGION));
    const at = ops.filter((o) => o[0] === src.x && o[2] <= src.z && o[5] >= src.z && o[1] <= src.y && o[4] >= src.y).at(-1);
    assert.equal(BLOCKS[at[6]], r.source, `${r.id}: keepsake block stands at ${src.x},${src.y},${src.z}`);
    // and nothing is placed on top of it afterwards
    // above it nothing but its beam of light, up into the sky
    const above = ops.filter((o) => o[0] === src.x && o[2] <= src.z && o[5] >= src.z && o[1] <= src.y + 1 && o[4] >= src.y + 1).at(-1);
    assert.equal(BLOCKS[above[6]], `mcfs:beam_${r.id}`, `${r.id}: beam above the keepsake`);
    assert.ok(above[4] >= 230, `${r.id}: the beam reaches the sky`);
  }
  assert.deepEqual(REALMS.slice(1).map((r) => r.dir), ["Nordwesten", "Norden", "Nordosten", "Südosten", "Süden", "Südwesten"]);
  // directions as the game has them: north is -z, east is +x
  assert.ok(w.mains[2].z < -500 && Math.abs(w.mains[2].x) < 50, "Sturmklippen in the north");
  assert.ok(w.mains[5].z > 500, "Herbsthain in the south");
  assert.ok(w.mains[3].x > 400 && w.mains[3].z < 0, "Wolkenbänke in the north-east");
});

test("start island: six pillars with sockets, the altar, and a way into every realm", () => {
  const blockAt = (p) => {
    const ops = genRegion(w, Math.floor(p.x / REGION), Math.floor(p.z / REGION));
    return BLOCKS[ops.filter((o) => o[0] === p.x && o[2] <= p.z && o[5] >= p.z && o[1] <= p.y && o[4] >= p.y).at(-1)[6]];
  };
  for (let realm = 1; realm <= 6; realm++) {
    const p = w.pillars[realm];
    assert.equal(blockAt(p), `mcfs:socket_${REALMS[realm].id}`);
    // the pillar stands on the side of its realm
    assert.ok(Math.hypot(p.x - w.mains[realm].x, p.z - w.mains[realm].z) < Math.hypot(w.mains[realm].x, w.mains[realm].z), `${REALMS[realm].id}: pillar points to its realm`);
  }
  assert.equal(blockAt(w.altar), "mcfs:socket_herz");
  assert.ok(w.links.fromStart >= 6, `${w.links.fromStart} ways leave the start island`);
});

test("most islands can be reached over bridges and stepping stones", () => {
  const walkable = w.islands.filter((i) => i.r >= 6).length;
  assert.ok(w.links.bridges + w.links.stones >= walkable * 0.8, `${w.links.bridges} bridges, ${w.links.stones} stone paths for ${walkable} islands`);
});

test("every stand-in for an unknown block is a block of the list", () => {
  for (const [from, to] of Object.entries(FALLBACK)) assert.ok(BLOCKS[from] && BLOCKS[to]);
  assert.equal(new Set(BLOCKS).size, BLOCKS.length, "no block twice");
});
