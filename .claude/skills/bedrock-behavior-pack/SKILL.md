---
name: bedrock-behavior-pack
description: Build, test and install Minecraft Bedrock behavior packs with the Script API (@minecraft/server) for the family server in this repo (mcfs / mcportal), and wire their output into the web portal. Use this whenever the user wants a new in-game feature, statistic, counter, event log, game rule or "something the server should notice" (blocks, deaths, kills, playtime, chat, items, achievements …) on the Bedrock server - even if they never say "behavior pack" or "script" - and whenever an existing pack (e.g. minecraft-pack/mcportal_stats) has to be changed, debugged, moved to a new world or adapted after a Bedrock update.
---

# Bedrock behavior packs for the family server

Bedrock writes almost nothing about gameplay to its log (only joins/leaves). Anything the
portal should know about the game therefore comes from a small **behavior pack with a
script** that runs inside the world and reports via the server log. The block statistic
(`mcportal/minecraft-pack/mcportal_stats`, change M5, `docs/03-block-statistik.md`) is the
reference implementation - read it before building something new; copy its patterns.

The server is in use by a family. Every change to the world follows
Inspect → Backup → Change → Validate → Restart → Verify, and is explained to the user first
(what, why, which files, backup, how to undo).

## Workflow

### 1. Check what the server supports

Script API versions differ per Bedrock release. Ask the server instead of guessing:
run `scripts/test-server.sh` with API version `99.0.0` - the server refuses and prints
`Available versions:`. Use the **newest stable** one (no `-beta`/`-alpha`).
Beta APIs need the "Beta APIs" experiment, and experiments can never be switched off
in a world again, so they are not an option for the family world.

### 2. Scaffold the pack

```bash
python .claude/skills/bedrock-behavior-pack/scripts/new_pack.py mcportal/minecraft-pack/<pack_dir> "<Name>" "<Beschreibung>"
```

It creates `manifest.json` (fresh UUIDs, `@SERVER_API@` placeholder for the version,
filled in at install time) and `scripts/main.js` with the output skeleton.

### 3. Write the script - reporting conventions

- **Output channel:** `console.warn("[mcportal-<feature>] " + JSON.stringify({v: 1, ...}))`.
  It shows up in the journal as `[WARN] [Scripting] [mcportal-<feature>] {...}`.
  Why warn: script output reaches the log only with `content-log-console-output-enabled=true`,
  and the server runs with `content-log-level=warning` to keep content noise out -
  `console.log` (info) is filtered away. M5 already set both; a new pack needs no extra
  server.properties change.
- **Batch:** aggregate in memory and flush every ~20 s (`system.runInterval`), one line per
  flush, only when there is something to report. One log line per event floods the journal.
- **Startup line:** `{"v":1,"started":true}` once via `system.run` - the install script and
  the portal use it as "pack is alive".
- **Version the payload** (`"v": 1`) so the portal can ignore formats it doesn't know.
- Identify players by `player.name` (gamertag). XUIDs are not available in scripts.
- Only stable API events/props; check the event exists in the chosen version before using it
  (the test server reports subscribe errors).

### 4. Test on a throwaway server - never on the family world

```bash
scp -r mcportal/minecraft-pack/<pack_dir> fred@192.168.178.38:~/pack-under-test
ssh fred@192.168.178.38 'bash -s -- ~/pack-under-test <api-version> 30' < .claude/skills/bedrock-behavior-pack/scripts/test-server.sh
```

The script copies the installed server program (not the world) to `~/bds-test`, uses a fresh
world, other ports, no LAN visibility, and the same content-log settings as production.
Check RAM first (`free -m`; the real server uses ~0.9 GB, the laptop has 3.7 GB).
What you can verify there: pack loads, no `[Scripting]` errors, subscriptions work, startup
line appears in the expected format. What you cannot: real player events - nobody can join
(the test server must use raknet; clients only join via nethernet). That part is verified
after installation by the user playing. Delete `~/bds-test` afterwards (≈ 600 MB).

### 5. Install into the world

Use `bash ~/mcportal-src/deploy/world-pack.sh <pack_dir> apply` (generic; `rollback`, `status`).
(`m5-stats-pack.sh` is the older, stats-only variant that also switched on the log output.) It runs as the
unit's user or with sudo:
- **Test phase** (`~/Downloads/bedrock-server-1.21.51.02`, user `fred`): run it yourself as `fred`, no sudo.
- **After the cut-over** (`/opt/minecraft/bedrock`, user `minecraft`, docs/04): `minecraft` cannot read the repo
  in `/home/fred`, so it needs `sudo bash ~/mcportal-src/deploy/world-pack.sh <pack_dir> apply`. You cannot run
  that - give the user the exact command. With sudo, everything it writes is chowned to `minecraft`.
- New world files are readable for the portal through a default ACL (install.sh M3); don't chmod anything.

It:
1. refuses while players are online (`/api/status`),
2. backs up `world_behavior_packs.json` (and anything else it touches) to
   `<home of the Minecraft user>/mcportal-backups/<time>_pre_<change>/` (`~fred/…`, later `/opt/minecraft/…`),
3. copies the pack to `worlds/<level>/behavior_packs/<pack_dir>`, fills in the API version,
   appends `{pack_id, version}` to `world_behavior_packs.json` (edited in place, other entries kept),
4. restarts through the portal (`POST /api/server/restart` - clean stop via console),
5. waits for `Server started.` **and** the pack's startup line, otherwise rolls back automatically.
Give each new change a number (M6, M7, …) and document it like `docs/03-block-statistik.md`.

**Fresh installs must get it too:** add every new pack (behavior and resource) to `mcportal/provision/packs.list`
in the same change, new game rules to `provision/gamerules.list`, new `server.properties` values to
`provision/server.properties.overrides`, and mention it in `docs/15-installation.md`. The one-line install from the
README (`provision/setup.sh --install`) has to set up a server exactly like the running one.

### 6. Wire it into the portal

Follow the stats implementation:
- `app/adapters/bedrock/logparse.py`: a `parse_<feature>(line)` for the tag (exact prefix
  `"[Scripting] [mcportal-<feature>] "` after the Bedrock log prefix).
- `app/services/<feature>.py`: register in `mc.line_listeners`; persist to
  `/var/lib/mcportal/<feature>.json`; dedupe with a cursor (timestamp + hashes of lines at
  that timestamp) and catch up from the journal on startup - otherwise a portal restart
  counts lines twice or loses them. Add a small entry to `mc.extras` so the SSE snapshot
  signals "new data" and the UI can reload.
- `app/main.py`: GET endpoint; `app/web/`: tab/card; reuse existing CSS patterns.
- Tests in `tests/` with real-format lines (see `tests/test_stats.py`), including
  "no double counting across a restart".
- Simulate the pack in `app/adapters/fake.py` so the UI can be developed locally.
Deploying portal code needs `sudo bash ~/mcportal-src/deploy/install.sh` - the user runs it.

### 7. Changing an installed pack

Bump `header.version` and the module version in the manifest, then
`bash ~/mcportal-src/deploy/m5-stats-pack.sh upgrade` (pattern for other packs: move the old
pack into the backup, copy the new one, update the version in `world_behavior_packs.json`,
restart, wait for the new version in the "Pack Stack" line + startup line, else roll back).
Keep the payload backwards compatible in the portal (`parse_*` accepts old and new `v`;
the service fills missing fields for data stored by older versions).

## Pitfalls we already hit

- Dynamic properties (`world.setDynamicProperty`) fail during "early execution" (script load) -
  only use them in events, `system.run` or intervals.
- Keep game rules (thresholds, classification) in a separate pure module without
  `@minecraft/server` imports and test it with `node --test` - player events can't be produced
  on the test server (see `mcportal_achievements/scripts/catalog.js`). `world-pack.sh` leaves `tests/` out.
- Resource packs (textures, e.g. an item icon) are separate packs (`"type": "resources"`), listed in
  `world_resource_packs.json`; `world-pack.sh` handles both kinds. Install several packs with one restart:
  `NO_RESTART=1 world-pack.sh <rp> apply` then `world-pack.sh <bp> apply`. The test server takes a
  comma-separated list of absolute pack paths (`~` is not expanded inside the list).
- Data-driven content (items/, recipes/) needs a `"type": "data"` module next to the script module.
  1.20+ recipes need `"unlock"`; otherwise the server logs `[Recipes] … require unlock data`.
- Custom commands: register in `system.beforeEvents.startup` via `customCommandRegistry`
  (namespace required, e.g. `mcfs:warp`); the callback runs read-only - do world changes in `system.run`.
- Code that only runs for players can still be checked in the engine: put it in its own module and call it
  from a test entry via `scriptevent` on the test server (after `tickingarea add` for the area; stay inside the chunk).
- Stable UI module: `@minecraft/server-ui` 2.2.0 (forms with text fields); `cancelationReason` "UserBusy" = retry later.
- In-game text: Minecraft colour codes (`§6`, `§e`, `§f`, `§7`) work in chat and titles; emojis don't render.

- The version in `world_behavior_packs.json` must equal the manifest version exactly -
  otherwise the server silently loads nothing ("Pack Stack - None"), no error.
- Run a probe pack first to check that every event/property you plan to use exists in the
  stable version (`Object.keys(Object.getPrototypeOf(world.afterEvents))`, getters on
  `Player.prototype`, enums like `EntityInitializationCause`). Player-driven code paths can't
  run on the test server - keep them defensive (`?.`, `isValid`).

- `content-log-console-output-enabled=false` swallows all script output silently.
- With `content-log-level=warning`, the server additionally logs ~6 harmless vanilla
  content ERRORs per start (BiomeRegistry, Structure, FeatureRegistry) - not caused by packs.
- Files edited on Windows with Python text mode get CRLF → bash/JSON on the server break.
  Write with Edit/Write tools or binary mode; the repo enforces LF via `.gitattributes`.
- The repo is public: never commit real gamertags or XUIDs (tests/docs use Steve/Alex/Sunny
  and `25354000000000xx`); `analyse/report.txt` stays local.
- After a Bedrock update, check the startup line still appears. If the pinned API version
  disappeared, the log shows a `[Scripting]` error, the feature pauses, the game runs on -
  bump the version in the installed manifest and restart.

- Mobs spawned 30+ blocks from players **despawn** at random; a `nameTag` set by script does not protect them
  (unlike a real name tag) - and on the test server nobody notices, because without players nothing despawns.
  For mobs that must stay: own entity with `minecraft:persistent` (see below) and/or re-spawn them.
- Mob size/colour can't be changed by script (no `minecraft:scale` component on vanilla mobs, mob equipment only
  via `replaceitem`). Use an own entity: copy of the vanilla behavior JSON with `"runtime_identifier":
  "minecraft:<mob>"` (= vanilla AI), plus `minecraft:scale` / `minecraft:persistent`; client entity in a resource
  pack reusing vanilla geometry/textures, colour via a render controller's `overlay_color` (Molang strings).
  Generator: `mcportal/tools/make_bosses.py` (from Mojang's bedrock-samples). The BP then needs a `data` module.
- Spawn events: `dim.spawnEntity(id, loc, { spawnEvent: "minecraft:as_adult" })` - the old `"id<event>"`
  notation throws in 2.x.

## Learned with the sky world (M27, December 2026)

Looks, colours and anything "does it feel right" are checked in the game - see the skill `mcfs-test-vm`.

**Blocks and worlds**
- `fillBlocks` with a `blockFilter` on `minecraft:air` silently sets nothing in sub-chunks that were never used.
  Filters on own block types work. To fill only free air, look at each block (`getBlock().isAir`).
- A structure that only a script may build or remove gets its own block types (hidden: `menu_category` "none",
  not breakable). Then "set into air only, remove only what is mine" is one filter, and nothing a player built is
  ever touched.
- What a script heals or checks is only what is loaded. After a long build, load the place explicitly once
  (ticking area, wait until `getBlock` answers) instead of trusting that an interval will get to it.
- A structure of thousands of blocks that moves (a step a second) cost 45 ms a step on the VM. That is too much for
  the family laptop. Build things once; show progress with state (fog, a block that changes), not with motion.
- Fog per player: `fog @s push <id> <tag>` / `fog @s remove <tag>`, definitions in the resource pack's `fogs/`.
  Costs nothing. Two states of a place must differ strongly - pastel against light grey was invisible at noon.

**Own models (geo.json): no z-fighting** - the user saw flickering stripes several times (fairy light 1.0.0).
- Never two faces in one plane. A flat part at a wall stays 0.25-0.5 px away from the block edge (0.05 flickers
  from a few blocks away).
- A cube lying on a plane or another cube leaves out that face (`skip` in `box()` of `tools/make_xmas.py`);
  with `alpha_test` Bedrock draws back faces too.
- Neighbouring cubes must not share a side plane - make one a little wider. Check that no cube hides inside another.

**Items**
- A custom item cannot glide (no glider component in 1.26.66). What must behave like an elytra IS a real
  `minecraft:elytra` with a mark: the recipe gives a custom item with its own icon, the script swaps it in the
  inventory. `ItemDurabilityComponent.unbreakable` exists; a dynamic property on the stack is the mark for scripts.
- The resource pack cannot read dynamic properties. To draw one elytra differently, replace the game's attachable
  (same identifier, own render controller) and decide per frame by wear:
  `query.max_durability - query.remaining_durability == N || query.armor_damage_slot(1) == N`. A second attachable
  with `"item": {"minecraft:elytra": "<condition>"}` did NOT take effect. Compare the copy with
  `definitions/attachables/` of the server after a Bedrock update.
- Swapping the base texture shows; the enchantment glint with another texture is too faint to carry a look.
- A recipe that nothing unlocks: `"unlock": [{"item": "<its own result>"}]`, and `player.runCommand("recipe give @s <id>")`
  when the story gives it away.

**Players**
- `player.nameTag` is what OTHER players see above the head. The player never sees their own, and chat shows the
  plain name. It is set again at every spawn; when the portal switches such a pack off, the portal tells the running
  pack to take the tags away (`ON_SWITCH` in `app/services/packs.py`).
- `world.afterEvents.itemUse` fires for plain custom items - enough for "use the letter" (also subscribe
  `playerInteractWithBlock` for a use on a block, with a short debounce).

**Packs working together without needing each other**
- A pack that brings content for another one registers it by message and counts itself; the other pack only shows
  and stores (achievements: `mcfs:ach_ext`, called for with `mcfs:ach_hello` at its start - docs/05-erfolge.md).
  One message per entry: a script event carries little text. Counters are absolute and never go down, so a missed
  message heals itself.
- "Is that pack there?" without a message: `world.getDimension("<its dimension>")` in a try/catch (daily tasks).
- Whatever a portal user can switch must work with one click in the portal - never "first send this to the console".

**The portal knows own blocks now**
- Names of own blocks come from the resource pack's `texts/de_DE.lang`, pictures from the block's material
  (`custom_items` in `app/services/packs.py`). What is in the creative menu can be handed out in the tab "Spenden";
  blocks of game mechanics get `menu_category` "none" so they cannot.

