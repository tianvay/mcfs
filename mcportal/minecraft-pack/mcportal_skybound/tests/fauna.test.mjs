// node --test mcportal/minecraft-pack/mcportal_skybound/tests/fauna.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { KINDS, MAX_DIST, MIN_DIST, NEAR_MAX, PLAYER_GAP, REALM_FAUNA, WORLD_MAX, clearOfPlayers, herdSize, pickKind, ringSpot, room } from "../scripts/fauna.js";
import { REALMS } from "../scripts/gen.js";

const pack = new URL("../", import.meta.url), rp = new URL("../../mcportal_skybound_rp/", import.meta.url);
const json = (base, path) => JSON.parse(readFileSync(new URL(path, base), "utf8"));

test("every realm has creatures, and only ones that exist", () => {
  assert.equal(REALM_FAUNA.length, REALMS.length);
  for (const weights of REALM_FAUNA) {
    assert.ok(Object.keys(weights).length > 0);
    for (const [kind, w] of Object.entries(weights)) { assert.ok(KINDS[kind], kind); assert.ok(w > 0); }
  }
});

test("pickKind follows the weights and never leaves the realm's list", () => {
  for (let realm = 0; realm < REALM_FAUNA.length; realm++) {
    const seen = new Set();
    for (let i = 0; i < 1000; i++) seen.add(pickKind(realm, i / 1000));
    assert.deepEqual([...seen].sort(), Object.keys(REALM_FAUNA[realm]).sort());
  }
  assert.equal(pickKind(3, 0), "wolkenschaf");
  assert.equal(pickKind(3, 0.999), "glimmfalter");
  assert.ok(KINDS[pickKind(99, 0.5)], "an unknown realm falls back to the meadows");
});

test("never more than the limits allow", () => {
  assert.equal(room(0, 0), NEAR_MAX);
  assert.equal(room(NEAR_MAX, 0), 0);
  assert.equal(room(NEAR_MAX + 3, 0), 0);
  assert.equal(room(0, WORLD_MAX - 2), 2);
  assert.equal(room(0, WORLD_MAX + 5), 0);
  for (const kind of Object.keys(KINDS)) {
    for (const rnd of [0, 0.5, 0.999]) {
      const n = herdSize(kind, NEAR_MAX, rnd);
      assert.ok(n >= KINDS[kind].herd[0] && n <= KINDS[kind].herd[1]);
      assert.equal(herdSize(kind, 1, rnd), 1);
    }
  }
});

test("new creatures appear in the ring around a player, away from all players", () => {
  for (let i = 0; i < 200; i++) {
    const spot = ringSpot(100.5, -40.5, i / 200, (i * 7 % 200) / 200);
    const d = Math.hypot(spot.x + 0.5 - 100.5, spot.z + 0.5 + 40.5);
    assert.ok(d >= MIN_DIST - 1.5 && d <= MAX_DIST + 1.5, `distance ${d}`);
    assert.ok(Number.isInteger(spot.x) && Number.isInteger(spot.z));
  }
  assert.ok(MIN_DIST > PLAYER_GAP);
  assert.equal(clearOfPlayers({ x: 0, z: 0 }, [{ x: 30, z: 0 }, { x: 0, z: PLAYER_GAP }]), true);
  assert.equal(clearOfPlayers({ x: 0, z: 0 }, [{ x: 30, z: 0 }, { x: 5, z: 5 }]), false);
});

test("every creature has behavior, client entity, model, texture and a name; the bones of the animations exist", () => {
  const anims = json(rp, "animations/mcfs_fauna.animation.json").animations;
  const controllers = json(rp, "render_controllers/mcfs_fauna.render_controllers.json").render_controllers;
  const de = readFileSync(new URL("texts/de_DE.lang", rp), "utf8"), en = readFileSync(new URL("texts/en_US.lang", rp), "utf8");
  for (const [key, kind] of Object.entries(KINDS)) {
    const ent = json(pack, `entities/mcfs_${key}.json`)["minecraft:entity"];
    assert.equal(ent.description.identifier, kind.id);
    assert.ok(ent.components["minecraft:type_family"].family.includes("mcfs_sky"));
    const far = ent.components["minecraft:despawn"] ?? ent.component_groups["mcfs:wild"]["minecraft:despawn"];
    assert.ok(far.despawn_from_distance.max_distance <= 64, "vanishes far from players");
    const client = json(rp, `entity/mcfs_${key}.entity.json`)["minecraft:client_entity"].description;
    assert.equal(client.identifier, kind.id);
    const geo = json(rp, `models/entity/mcfs_${key}.geo.json`)["minecraft:geometry"][0];
    assert.equal(geo.description.identifier, client.geometry.default);
    readFileSync(new URL(`${client.textures.default}.png`, rp));
    const bones = new Set(geo.bones.map((b) => b.name));
    for (const name of client.scripts.animate) {
      const anim = anims[client.animations[name]];
      assert.ok(anim, `${key}: animation ${name}`);
      for (const bone of Object.keys(anim.bones)) assert.ok(bones.has(bone), `${key}: bone ${bone}`);
    }
    for (const rc of client.render_controllers) assert.ok(controllers[rc], rc);
    for (const text of [de, en]) assert.ok(text.includes(`entity.${kind.id}.name=`), `${key}: name`);
    assert.ok(de.includes(`entity.${kind.id}.name=${kind.name}\n`));
  }
});

test("only the script puts creatures into the sky: the pack has no spawn rules", () => {
  assert.equal(existsSync(new URL("spawn_rules", pack)), false);
});

test("the stag: wild it fights back and can be tamed, tame it carries a rider and stays", () => {
  const ent = json(pack, "entities/mcfs_himmelshirsch.json")["minecraft:entity"];
  const { "mcfs:wild": wild, "mcfs:angry": angry, "mcfs:tame": tame } = ent.component_groups;
  assert.ok(wild["minecraft:tameable"] && wild["minecraft:behavior.hurt_by_target"] && wild["minecraft:despawn"]);
  assert.ok(angry["minecraft:angry"].duration <= 10, "calms down soon");
  assert.ok(tame["minecraft:rideable"] && tame["minecraft:input_ground_controlled"] && tame["minecraft:persistent"]);
  assert.ok(!tame["minecraft:behavior.hurt_by_target"] && !ent.components["minecraft:behavior.hurt_by_target"], "a tame stag never fights");
  assert.deepEqual(ent.events["mcfs:on_tame"].remove.component_groups, ["mcfs:wild", "mcfs:angry"]);
  assert.deepEqual(ent.events["minecraft:entity_spawned"].add.component_groups, ["mcfs:wild"]);
});
