"""Adapter for a Bedrock Dedicated Server managed by systemd."""
from __future__ import annotations

from collections.abc import AsyncIterator

from . import commands, console, journal, systemd
from .files import ServerFiles
from .logparse import LogLine
from .systemd import UnitState
from .updater import BedrockUpdater


class BedrockAdapter:
    def __init__(self, unit: str, server_dir: str, console_fifo: str):
        self.unit = unit
        self.fifo = console_fifo
        self.files = ServerFiles(server_dir)
        self.updater = BedrockUpdater(server_dir)

    def announce_update(self) -> None:
        console.send(self.fifo, commands.say_update())

    def unit_state(self) -> UnitState:
        return systemd.show(self.unit)

    def control(self, verb: str) -> tuple[bool, str]:
        return systemd.control(self.unit, verb)

    def read_log(self, since: float | None = None) -> list[LogLine]:
        return journal.read(self.unit, since)

    def follow_log(self) -> AsyncIterator[LogLine]:
        return journal.follow(self.unit)

    def console_available(self) -> bool:
        return console.available(self.fifo)

    def request_player_list(self) -> None:
        console.send(self.fifo, commands.list_players())

    def allowlist_add_live(self, name: str) -> None:
        console.send(self.fifo, commands.allowlist_add(name))

    def allowlist_remove_live(self, name: str) -> None:
        console.send(self.fifo, commands.allowlist_remove(name))

    def permissions_reload_live(self) -> None:
        console.send(self.fifo, commands.permission_reload())

    def set_survival_live(self, name: str) -> None:
        console.send(self.fifo, commands.gamemode_survival(name))

    def tell_operator_status_live(self, name: str, granted: bool) -> None:
        console.send(self.fifo, commands.tell_operator_status(name, granted))

    def give_live(self, name: str, item_id: str, count: int) -> None:
        console.send(self.fifo, commands.give(name, item_id, count))

    def tell_gift_live(self, name: str, item_name: str, count: int) -> None:
        console.send(self.fifo, commands.tell_gift(name, item_name, count))

    def shop_grant_live(self, name: str, amount: int) -> None:
        console.send(self.fifo, commands.shop_grant(name, amount))

    def shop_seed_live(self, name: str, amount: int) -> None:
        console.send(self.fifo, commands.shop_seed(name, amount))

    def holiday_state_live(self) -> None:
        console.send(self.fifo, commands.holiday_state())

    def holiday_reset_live(self, holiday: str, door: int, name: str) -> None:
        console.send(self.fifo, commands.holiday_reset(holiday, door, name))

    def skybound_reset_live(self, mode: str) -> None:
        console.send(self.fifo, commands.skybound_reset(mode))

    def uhrwerk_reset_live(self, mode: str) -> None:
        console.send(self.fifo, commands.uhrwerk_reset(mode))

    def nordpol_reset_live(self, mode: str) -> None:
        console.send(self.fifo, commands.nordpol_reset(mode))

    def hexenmoor_reset_live(self, mode: str) -> None:
        console.send(self.fifo, commands.hexenmoor_reset(mode))

    def hexenmoor_foes_live(self, on: bool) -> None:
        console.send(self.fifo, commands.hexenmoor_foes(on))

    def achievement_titles_live(self, on: bool) -> None:
        console.send(self.fifo, commands.achievement_titles(on))

    def keep_inventory_live(self, on: bool) -> None:
        console.send(self.fifo, commands.keep_inventory(on))

    def daily_state_live(self) -> None:
        console.send(self.fifo, commands.daily_state())

    def daily_reroll_live(self, name: str) -> None:
        console.send(self.fifo, commands.daily_reroll(name))

    def daily_complete_live(self, slot: int, name: str) -> None:
        console.send(self.fifo, commands.daily_complete(slot, name))

    def event_undo_live(self, undo_id: str) -> None:
        console.send(self.fifo, commands.event_undo(undo_id))

    def event_register_live(self, keys: list[str]) -> None:
        console.send(self.fifo, commands.event_register(keys))

    def world_control_live(self, kind: str, value: str) -> None:
        console.send(self.fifo, commands.world_control(kind, value))

    def event_control_live(self, action: str, event_type: str | None = None) -> None:
        console.send(self.fifo, commands.event_control(action, event_type))

    def event_every_live(self, minutes: int) -> None:
        console.send(self.fifo, commands.event_every(minutes))

    def world_save_live(self, step: str) -> None:
        console.send(self.fifo, commands.world_save(step))
