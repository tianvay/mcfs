"""The only console commands the portal can build. Never pass user input through unchecked."""
from __future__ import annotations

import json
import re

# Xbox gamertags: letters, digits, spaces (not leading/trailing), optional #1234 suffix.
_NAME_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9 _-]{0,30}[A-Za-z0-9_-])?(?:#\d{1,4})?$")


def valid_player_name(name: str) -> bool:
    return bool(_NAME_RE.match(name)) and "  " not in name


def _name_arg(name: str) -> str:
    if not valid_player_name(name):
        raise ValueError("Ungültiger Spielername")
    return f'"{name}"' if " " in name else name


def list_players() -> str:
    return "list"


def allowlist_add(name: str) -> str:
    return f"allowlist add {_name_arg(name)}"


def say_update() -> str:
    # fixed text - no user input reaches the console
    return "say Der Server wird gleich für ein Update neu gestartet (ca. 1 Minute)."


def gamemode_survival(name: str) -> str:
    return f"gamemode survival {_name_arg(name)}"


# fixed texts - only the validated player name comes from outside
OPERATOR_MESSAGES = {True: "§6Du bist jetzt Operator.", False: "§6Du bist nicht mehr Operator."}


def tell_operator_status(name: str, granted: bool) -> str:
    raw = json.dumps({"rawtext": [{"text": OPERATOR_MESSAGES[granted]}]}, ensure_ascii=False)
    return f"tellraw {_name_arg(name)} {raw}"


def permission_reload() -> str:
    # re-read permissions.json (documented in bedrock_server_how_to.html)
    return "permission reload"


SAVE_STEPS = ("hold", "query", "resume")


def world_save(step: str) -> str:
    # consistent copy of the running world (documented in bedrock_server_how_to.html)
    if step not in SAVE_STEPS:
        raise ValueError("unknown save step")
    return f"save {step}"


# timed events (pack mcportal_events): fixed words only
EVENT_TYPES = ("storm", "mining_rush", "lucky_day", "blood_moon", "zombie_invasion", "bounty",
               "meteor", "shooting_stars", "treasure", "haunted", "creeper_chaos", "witch_coven")
_UNDO_ID = re.compile(r"^[a-z_]+-\d{1,10}$")


def event_undo(undo_id: str) -> str:
    """Put back the blocks an event changed (meteor crater ...); only ids the events pack reported."""
    if not _UNDO_ID.match(undo_id):
        raise ValueError("invalid undo id")
    return f"scriptevent mcfs:event undo {undo_id}"


# weather and time of day from the portal: fixed values only
WEATHER = {"clear": "weather clear", "rain": "weather rain", "thunder": "weather thunder"}
DAYTIME = {"morning": 1000, "noon": 6000, "evening": 12000, "night": 13000, "midnight": 18000}


_REGISTER_KEY = re.compile(r"^[one]-?\d{1,7},-?\d{1,7}$")
REGISTER_BATCH = 100  # keys per console command (the pack accepts up to 200)


def event_register(keys: list[str]) -> str:
    """Chunks with builds (from the map reader) for the events pack's build register."""
    if not keys or len(keys) > REGISTER_BATCH or not all(_REGISTER_KEY.match(k) for k in keys):
        raise ValueError("invalid register keys")
    return "scriptevent mcfs:event register " + ";".join(keys)


def world_control(kind: str, value: str) -> str:
    if kind == "weather" and value in WEATHER:
        return WEATHER[value]
    if kind == "time" and value in DAYTIME:
        return f"time set {DAYTIME[value]}"
    raise ValueError("unknown world setting")


EVERY_MIN, EVERY_MAX = 60, 240  # one automatic event every 60-240 minutes of shared online time


def event_every(minutes: int) -> str:
    """How often automatic events come (minutes of shared online time); same range as the events pack."""
    if type(minutes) is not int or not EVERY_MIN <= minutes <= EVERY_MAX:
        raise ValueError("invalid event interval")
    return f"scriptevent mcfs:event every {minutes}"


def event_control(action: str, event_type: str | None = None) -> str:
    if action in ("start", "stop"):
        if event_type not in EVENT_TYPES:
            raise ValueError("unknown event type")
        return f"scriptevent mcfs:event {action} {event_type}"
    if action in ("auto_on", "auto_off"):
        return f"scriptevent mcfs:event auto {action[5:]}"
    if action == "state":
        return "scriptevent mcfs:event state"
    raise ValueError("unknown event action")


# tab "Spenden": the service only passes ids from its catalog or of own items of a running pack ("mcfs:waypoint");
# checked here once more
_ITEM_ID = re.compile(r"^(?:[a-z0-9_]{1,32}:)?[a-z0-9_]{1,64}$")
GIFT_MAX = 999


def _target(name: str) -> str:
    return "@a" if name == "@a" else _name_arg(name)


def give(name: str, item_id: str, count: int) -> str:
    if not _ITEM_ID.match(item_id) or not 1 <= count <= GIFT_MAX:
        raise ValueError("invalid gift")
    return f"give {_target(name)} {item_id} {count}"


def tell_gift(name: str, item_name: str, count: int) -> str:
    """Chat line for the receiver; item_name is the German catalog name (fixed text)."""
    if not 1 <= count <= GIFT_MAX or not re.match(r"^[\w .'()&+!-]{1,60}$", item_name):
        raise ValueError("invalid gift text")
    raw = json.dumps({"rawtext": [{"text": f"§6Geschenk vom Admin: §e{count}x {item_name}"}]}, ensure_ascii=False)
    return f"tellraw {_target(name)} {raw}"


# Sterntaler (pack mcportal_shop): the amount is a checked number, the name a checked gamertag - no free text
SHOP_GRANT_MAX = 999


def _shop_name(name: str) -> str:
    # the pack takes the rest of the line as the name, so no quotes here
    if not valid_player_name(name):
        raise ValueError("Ungültiger Spielername")
    return name


def shop_grant(name: str, amount: int) -> str:
    """Give (or with a negative amount take) Sterntaler by hand."""
    if type(amount) is not int or amount == 0 or abs(amount) > SHOP_GRANT_MAX:
        raise ValueError("invalid amount")
    return f"scriptevent mcfs:shop grant {amount} {_shop_name(name)}"


def shop_seed(name: str, amount: int) -> str:
    """Start credit for events from before the shop; the pack books it once per player."""
    if type(amount) is not int or not 1 <= amount <= SHOP_GRANT_MAX:
        raise ValueError("invalid amount")
    return f"scriptevent mcfs:shop seed {amount} {_shop_name(name)}"


# Feiertage (pack mcportal_holidays, M23): fixed words, a checked door number and a checked gamertag
HOLIDAY_DOORS = {"advent": 24}


def holiday_state() -> str:
    return "scriptevent mcfs:holiday state"


def holiday_reset(holiday: str, door: int, name: str) -> str:
    """Close a door again, so the player can open it once more."""
    if holiday not in HOLIDAY_DOORS:
        raise ValueError("unknown holiday")
    if type(door) is not int or not 1 <= door <= HOLIDAY_DOORS[holiday]:
        raise ValueError("invalid door")
    return f"scriptevent mcfs:holiday reset {holiday} {door} {_shop_name(name)}"


# Tagesaufgaben (pack mcportal_daily, M24): fixed words, a checked slot number and a checked gamertag
DAILY_SLOTS = 3


SKYBOUND_RESETS = ("story", "world", "all")


def skybound_reset(mode: str) -> str:
    """The sky world from the beginning. story: the pillars sleep again and the whale is corrupted; world: the islands
    are emptied and built anew (what players built up there is gone); all: both."""
    if mode not in SKYBOUND_RESETS:
        raise ValueError("unknown reset")
    return f"scriptevent mcfs:skybound reset {mode}"


UHRWERK_RESETS = ("story", "world", "all")


def uhrwerk_reset(mode: str) -> str:
    """The clockwork city from the beginning. story: all six quarters sleep again and their clock parts lie in the
    quarters; world: the city is emptied and built anew (what players built there is gone); all: both."""
    if mode not in UHRWERK_RESETS:
        raise ValueError("unknown reset")
    return f"scriptevent mcfs:uhrwerk reset {mode}"


NORDPOL_RESETS = ("story", "world", "all")


def nordpol_reset(mode: str) -> str:
    """The north pole from the beginning. story: the storm is back, the dome broken and the tree dark; world: the
    land is emptied and built anew (what players built there is gone); all: both."""
    if mode not in NORDPOL_RESETS:
        raise ValueError("unknown reset")
    return f"scriptevent mcfs:nordpol reset {mode}"


HEXENMOOR_RESETS = ("story", "world", "all")


def hexenmoor_reset(mode: str) -> str:
    """The Hexenmoor from the beginning. story: the trials of the head witch are open again; world: the land is
    emptied and built anew (what players built there is gone); all: both."""
    if mode not in HEXENMOOR_RESETS:
        raise ValueError("unknown reset")
    return f"scriptevent mcfs:hexenmoor reset {mode}"


def hexenmoor_foes(on: bool) -> str:
    """Hostile creatures off the ways of the Hexenmoor: on or off at once, without a restart. Off also removes the
    ones that are there."""
    if not isinstance(on, bool):
        raise ValueError("on or off")
    return f"scriptevent mcfs:hexenmoor foes {'on' if on else 'off'}"


def achievement_titles(on: bool) -> str:
    """Titles in front of the players' names: off at once when the achievements pack is switched off (it runs on
    until the restart), on again when it is switched back on."""
    return f"scriptevent mcfs:ach titles {'on' if on else 'off'}"


def keep_inventory(on: bool) -> str:
    """Game rule of the gravestones pack: the pack switches it on at its start; off again is up to the portal when
    the pack is switched off (a pack that no longer runs cannot do it)."""
    return f"gamerule keepinventory {'true' if on else 'false'}"


def daily_state() -> str:
    return "scriptevent mcfs:daily state"


def daily_reroll(name: str) -> str:
    """New tasks for today (only the ones not done yet)."""
    return f"scriptevent mcfs:daily reroll {_shop_name(name)}"


def daily_complete(slot: int, name: str) -> str:
    """Mark task 1-3 of today as done, with its Sterntaler."""
    if type(slot) is not int or not 1 <= slot <= DAILY_SLOTS:
        raise ValueError("invalid slot")
    return f"scriptevent mcfs:daily complete {slot} {_shop_name(name)}"


def allowlist_remove(name: str) -> str:
    return f"allowlist remove {_name_arg(name)}"
