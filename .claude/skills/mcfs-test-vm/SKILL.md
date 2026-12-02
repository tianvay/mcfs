---
name: mcfs-test-vm
description: Put packs or the portal of this repo (mcfs / mcportal) onto the Hyper-V test VM, drive the Minecraft server there from its console, and look at the result IN THE GAME yourself by taking over Minecraft on the user's PC (computer use). Use this whenever a change to a behavior or resource pack has to be tried out, whenever you would otherwise write "I cannot see the game, please check" (looks, colours, fog, titles, blocks placed by a script, a new dimension), when the user says "teste selbst", "schau es dir an", "nimm die Kontrolle", and before anything goes to the family server. Also when the test VM has to be reset or rebuilt, or when joining the test server fails.
---

# The test VM and looking at the game yourself

The family plays on a laptop that must not be experimented on. Everything is tried on the test VM first
(`mcfs@192.168.178.130`, passwordless sudo, portal on :8080, world "Skybound"). The user's memory file
`test-vm-mcfs-sky` has the VM's facts; this skill is how to work with it.

Two habits this skill exists for:

- **Look yourself.** For years the answer to "does it look right?" was "only you can tell". That is no longer true:
  the user lets you take over Minecraft on their PC. A claim about how something looks should come from a screenshot
  you took, and the report says what you saw and what you could not see.
- **Be quick about it.** The user watches. Batch the steps, wait only as long as loading really takes, and say in a
  line what you are doing.

## 1. Put a change onto the VM

```bash
bash .claude/skills/mcfs-test-vm/scripts/vm-apply.sh mcportal_skybound_rp mcportal_achievements mcportal_skybound
bash .claude/skills/mcfs-test-vm/scripts/vm-apply.sh --portal            # portal code only, no Minecraft restart
```

Resource packs first, then behavior packs, and a pack that receives messages before the one that sends them. Only
the last pack restarts Minecraft. The script refuses while somebody is online and prints the pack stack and any
script or content error since the restart - read that before doing anything else.

- Every change to a pack needs a new version in its manifest (resource pack and behavior pack of a pair together,
  and the dependency between them), otherwise clients keep the old files.
- Only scripts changed and no version bump wanted: `ssh mcfs@192.168.178.130 'bash vm-reload.sh reload "cmd;seconds;cmd"'`
  copies the scripts and sends `reload` - no restart, but not while the user is testing.
- 4 starts in 15 minutes is the limit of the service. Bundle changes.

## 2. Drive the server from its console

```bash
ssh mcfs@192.168.178.130 'F=$(ls /run/minecraft*/console); echo "scriptevent mcfs:skybound selftest" | sudo tee $F >/dev/null'
ssh mcfs@192.168.178.130 'sudo journalctl -u minecraft-bedrock --since "-2min" --no-pager -o cat | grep mcportal-skybound | cut -c1-300'
```

Always filter the log by the pack's tag and cut the lines: other packs write catalogs of many thousand characters.
Things that cost time once:

- **`tp <player> x y z` from the console throws the player into the Overworld** (the console lives there). Keep the
  dimension with `execute as <player> at @s run tp @s x y z <yaw> <pitch>`. "facing" aims from the feet and looks too
  high - give yaw and pitch (yaw 180 = north, pitch positive = down).
- A custom command of a pack as the player: `execute as <player> run skybound`.
- To look around from the air: `effect <player> levitation 600 255 true` (level 255 = hovering), afterwards
  `effect <player> clear`. `time set noon` before judging colours.
- A line that a script would show can be previewed with `tellraw @a {"rawtext":[{"text":"..."}]}`.
- "Waiting for Minecraft services..." in the start log is normal and no reason for a failed join.
- A long job on the VM (a rebuild of the sky world takes 17 minutes): start it, then wait with one background
  command that ends when the log says "done", and tell the user when that will be. Never poll in the foreground.

- What something costs while somebody plays: compare the CPU time of `bedrock_server` (`/proc/<pid>/stat`) over a
  minute without and with it, the player standing still. `scripts/vm-measure-fauna.sh <player>` does that for the
  creatures of the sky world (copy it to the VM, run it there); it is the pattern for other measurements.
- Own creatures (M27, 3.1.x): spawn rules do work in the biome of an own dimension, but know neither a fixed limit
  nor the realms - a script fills the surroundings of the players instead. `summon` from the console only works in
  loaded chunks (`execute as <player> at @s run summon …`). Taming and mounting need a right click, which you
  cannot send: `event entity @e[type=…] <tame event>` and `ride <player> start_riding @e[type=…,c=1]` stand in.

## 3. Look at it in the game (computer use)

Read the `computer-use` skill first. Then:

1. **Access** (one `request_access` call each, the user approves): "Minecraft for Windows", `minecraft.windows.exe`
   (the window itself), `msedgewebview2.exe` (without it the screen "Spielen" is black), and `discord.exe` if Discord
   runs (its overlay blacks out every screenshot after a click). A black screenshot means a window you may not see
   lies on top - find out which (`EnumWindows` in PowerShell lists them front to back) instead of waiting.
2. **Clicks in the menus need a hover first:** `mouse_move` -> wait 0.6 s -> `left_mouse_down` -> wait 0.2 s ->
   `left_mouse_up`. A plain `left_click` is often ignored. Put a whole sequence into one `computer_batch` with a
   screenshot at the end.
3. **Join:** Spielen -> tab "Server" -> "Meine Server" -> "Test Server für neue Dimension" -> Spielen (about 25 s).
   Never one of the two family entries ("Server Zuhause", "Family Server From Outside"). The first join after a
   client restart asks whether to trust 192.168.178.130 - that is the VM.
   If joining fails with "NetherNet"/"Boat" although the server runs: check that the VM answers
   (`Test-NetConnection 192.168.178.130 -Port 19132`), try once more after a minute, and only then ask the user to
   join - on 2026-12-02 six attempts failed for twenty minutes and then it simply worked.
4. **In the game the keyboard works** (Escape, F1 hide HUD, F5 third person, t chat) once the game has focus; the
   mouse does not turn the view reliably and **right clicks do not arrive** - so nothing that needs "use" on a block
   or item can be tested this way (say so in the report). Position, view and time come from the console (section 2).
5. **Screenshots:** `scale 0.4-0.5` for looking, `save_to_disk` for the ones the user should get; copy those into
   `example/` (not versioned) and link them. Compare before and after from the same place.
6. **Leave it tidy:** `effect clear`, the game mode the player had, the story where it was (`sleep`, or tell the
   user what state the VM is in), first-person view. Say what you changed on their PC.

What cannot be seen alone: a player's own name tag (titles) is drawn only for other players, and chat shows the
plain name.

## 4. Before the family server

The laptop is much weaker than the VM (AMD A6-9220, two cores, 3.8 GB RAM, a desktop and other services on it):
plain JavaScript runs about 3.7 times slower there, placing blocks about 2 times. Anything that costs time every
second for as long as somebody plays (a structure of blocks that moves, a scan of many blocks) has to be measured on
the VM and multiplied - and is better not built at all. One-off work of half an hour is fine.

There is no sudo for you on the laptop. Copy the code yourself (`bash mcportal/deploy/stamp-copy.sh`, then
`scp -r mcportal/. fred@192.168.178.38:mcportal-src/`), and give the user each sudo step as one PowerShell block:
`ssh -t fred@192.168.178.38 'sudo bash ~/mcportal-src/deploy/world-pack.sh <pack> apply'`. A whole-world backup
before a change that cannot be undone (a new dimension):
`sudo tar -C /opt/minecraft/bedrock -czf /opt/minecraft/mcportal-backups/<name>.tar.gz worlds` with the server
stopped. The log on the laptop is readable without sudo (`journalctl -u minecraft-bedrock`), so you can follow a
long job there and report progress.
