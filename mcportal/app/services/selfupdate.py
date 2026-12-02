"""Is there a newer state of mcfs itself (portal + packs) on GitHub? (change M25)

Only looks and tells - nothing is downloaded or installed. The page shows what is new and the commands to update.

Two independent comparisons:
  - commits: the commit deploy/install.sh noted in <app>/installed.json against the main branch
    (GitHub "compare" API, public, no credentials);
  - packs: every pack of provision/packs.list on main (version from its manifest.json) against the pack folders in
    the world. Works without installed.json too, and catches packs that were left behind by a portal update.

installed.json: {"commit": "<40 hex>", "dirty": bool, "source": "git"|"copy", "repo": "owner/name",
                 "src": "/path/to/mcportal", "via": "setup"|"install", "installed_at": unix time}
source "copy" = the code came as a plain copy (family server: scp from the development PC) - then there is no
command to show, the server gets its state from there.
"""
from __future__ import annotations

import asyncio
import json
import logging
import re
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Callable
from urllib.parse import urlparse

from ..adapters.base import MinecraftAdapter
from .minecraft import MinecraftService

log = logging.getLogger("mcportal.selfupdate")

DEFAULT_REPO = "tianvay/mcfs"
BRANCH = "main"
API = "https://api.github.com"
RAW = "https://raw.githubusercontent.com"
ALLOWED_HOSTS = {"api.github.com", "raw.githubusercontent.com"}
USER_AGENT = "mcportal-update-check"
MAX_BYTES = 4 * 1024 * 1024
CHECK_INTERVAL = 6 * 3600
MAX_PACKS = 40
MAX_COMMITS = 20

COMMIT_RE = re.compile(r"[0-9a-f]{40}")
REPO_RE = re.compile(r"[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}")
SRC_RE = re.compile(r"/[A-Za-z0-9_./-]{1,200}")
PACK_RE = re.compile(r"[a-z0-9_]{1,64}")


class NotFound(Exception):
    pass


def fetch(url: str, timeout: float = 20) -> bytes:
    u = urlparse(url)
    if u.scheme != "https" or u.hostname not in ALLOWED_HOSTS:
        raise ValueError(f"Unerwartete Adresse: {url}")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/vnd.github+json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = r.read(MAX_BYTES + 1)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            raise NotFound(url) from e
        if e.code in (403, 429):
            raise RuntimeError("GitHub lässt gerade keine weiteren Anfragen zu – später noch einmal prüfen") from e
        raise RuntimeError(f"GitHub antwortet mit HTTP {e.code}") from e
    if len(data) > MAX_BYTES:
        raise RuntimeError("Antwort von GitHub ist unerwartet groß")
    return data


def read_stamp(path: Path) -> dict:
    """What deploy/install.sh noted; {} when missing or unusable. Every field is checked before it is used."""
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    if not isinstance(raw, dict):
        return {}
    out: dict = {}
    commit = str(raw.get("commit", "")).strip().lower()
    if COMMIT_RE.fullmatch(commit):
        out["commit"] = commit
        out["dirty"] = bool(raw.get("dirty"))
    out["source"] = "git" if raw.get("source") == "git" else "copy"
    repo = str(raw.get("repo", ""))
    out["repo"] = repo if REPO_RE.fullmatch(repo) and ".." not in repo else DEFAULT_REPO
    src = str(raw.get("src", ""))
    if SRC_RE.fullmatch(src) and ".." not in src:
        out["src"] = src.rstrip("/")
    out["via"] = "setup" if raw.get("via") == "setup" else "install"
    if isinstance(raw.get("installed_at"), (int, float)):
        out["installed_at"] = float(raw["installed_at"])
    return out


def parse_packs_list(text: str) -> list[tuple[str, str]]:
    out = []
    for line in text.splitlines():
        parts = line.split()
        # a third word "off": installed but not switched on in a new world (provision/lib.sh) - checked like the others
        if len(parts) in (2, 3) and parts[0] in ("behavior", "resource") and PACK_RE.fullmatch(parts[1]) \
                and parts[2:] in ([], ["off"]):
            out.append((parts[0], parts[1]))
    return out[:MAX_PACKS]


def _version(value) -> list[int] | None:
    if isinstance(value, list) and 1 <= len(value) <= 4 and all(isinstance(x, int) and x >= 0 for x in value):
        return value
    return None


def _label(name: str) -> str:
    for prefix in ("Family Portal ", "mcportal "):
        if name.startswith(prefix):
            return name[len(prefix):]
    return name


def commands(stamp: dict, portal: bool, packs: list[dict]) -> list[str]:
    """The lines to run on the server, in order. Empty for a server that gets its code as a copy."""
    src = stamp.get("src")
    if stamp.get("source") != "git" or not src or not (portal or packs):
        return []
    lines = [f"git -C {src} pull"]
    if portal:
        lines.append(f"sudo bash {src}/provision/setup.sh --install" if stamp.get("via") == "setup"
                     else f"sudo bash {src}/deploy/install.sh")
    # resource packs first (the behavior pack depends on them); only the last one restarts Minecraft
    ordered = sorted(packs, key=lambda p: p["kind"] != "resource")
    for i, p in enumerate(ordered):
        env = "" if i == len(ordered) - 1 else "env NO_RESTART=1 "
        lines.append(f"sudo {env}bash {src}/deploy/world-pack.sh {p['folder']} apply")
    return lines


class SelfUpdateService:
    def __init__(self, adapter: MinecraftAdapter, mc: MinecraftService, stamp_file: Path,
                 fetcher: Callable[[str], bytes] = fetch):
        self.a = adapter
        self.mc = mc
        self.stamp_file = stamp_file
        self.fetch = fetcher
        self.result: dict = {}
        self.checked_at: float | None = None
        self.check_error: str | None = None
        self._tasks: list[asyncio.Task] = []
        self._lock = asyncio.Lock()
        mc.extras["mcfs"] = self.info   # not in PUBLIC_STATUS: admin only

    async def startup(self) -> None:
        self._tasks.append(asyncio.create_task(self._check_loop()))

    async def shutdown(self) -> None:
        for t in self._tasks:
            t.cancel()

    async def _check_loop(self) -> None:
        await asyncio.sleep(20)
        while True:
            await self.check()
            await asyncio.sleep(CHECK_INTERVAL)

    async def check(self) -> dict:
        async with self._lock:
            try:
                self.result = await asyncio.to_thread(self._look)
                self.check_error = None
            except Exception as e:
                log.warning("mcfs check failed: %s", e)
                self.check_error = f"Prüfung fehlgeschlagen: {e}"
            self.checked_at = time.time()
        self.mc.publish()
        return self.info()

    # ---------- blocking (runs in a thread) ----------

    def _json(self, url: str):
        return json.loads(self.fetch(url).decode("utf-8"))

    def _look(self) -> dict:
        stamp = read_stamp(self.stamp_file)
        repo = stamp.get("repo", DEFAULT_REPO)
        out = {"commits": self._commits(repo, stamp.get("commit")), "packs": self._packs(repo)}
        return out

    def _commits(self, repo: str, commit: str | None) -> dict:
        """state: unknown (no stamp) | unpublished (commit not on GitHub) | current | behind."""
        if not commit:
            return {"state": "unknown", "count": 0, "list": []}
        try:
            data = self._json(f"{API}/repos/{repo}/compare/{commit}...{BRANCH}?per_page=100")
        except NotFound:
            return {"state": "unpublished", "count": 0, "list": []}
        count = int(data.get("ahead_by") or 0)
        entries = []
        for c in data.get("commits") or []:
            inner = c.get("commit") or {}
            title = str(inner.get("message", "")).split("\n", 1)[0].strip()[:200]
            entries.append({"sha": str(c.get("sha", ""))[:7], "title": title,
                            "date": str((inner.get("committer") or {}).get("date", ""))[:10]})
        entries.reverse()   # newest first
        latest = entries[0]["sha"] if entries else None
        return {"state": "behind" if count else "current", "count": count, "latest": latest,
                "list": entries[:MAX_COMMITS]}

    def _packs(self, repo: str) -> list[dict]:
        """Packs of packs.list on main that are newer than in the world, or not in the world at all."""
        base = f"{RAW}/{repo}/{BRANCH}/mcportal"
        listed = parse_packs_list(self.fetch(f"{base}/provision/packs.list").decode("utf-8"))
        have = {p["folder"]: p for p in self.a.files.installed_packs()}
        out = []
        for kind, folder in listed:
            try:
                header = self._json(f"{base}/minecraft-pack/{folder}/manifest.json")["header"]
                latest = _version(header["version"])
            except (NotFound, ValueError, KeyError, TypeError):
                continue
            if not latest:
                continue
            mine = have.get(folder)
            if mine and tuple(mine["version"]) >= tuple(latest):
                continue
            out.append({
                "folder": folder, "kind": kind, "name": _label(str(header.get("name", folder)))[:80],
                "installed": ".".join(map(str, mine["version"])) if mine else None,
                "latest": ".".join(map(str, latest)),
            })
        return out

    # ---------- status ----------

    def info(self) -> dict:
        stamp = read_stamp(self.stamp_file)
        commits = self.result.get("commits") or {"state": "unknown", "count": 0, "list": []}
        if commits["state"] != "unknown" and not stamp.get("commit"):
            commits = {"state": "unknown", "count": 0, "list": []}
        packs = self.result.get("packs") or []
        behind = commits["state"] == "behind"
        return {
            "commit": stamp.get("commit", "")[:7] or None,
            "dirty": stamp.get("dirty", False),
            "installed_at": stamp.get("installed_at"),
            "source": stamp.get("source") if stamp else None,
            "repo": stamp.get("repo", DEFAULT_REPO),
            "commits": commits,
            "packs": packs,
            "available": behind or bool(packs),
            "commands": commands(stamp, behind, packs),
            "checked_at": self.checked_at,
            "check_error": self.check_error,
        }
