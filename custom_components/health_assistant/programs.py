"""Built-in training programs shipped with the integration (data/programs/*.json).

They never appear in the Templates list. Turn one on in Profile → Training program and
"Start workout" cycles through its templates, exactly like a program you built yourself.
Files whose names start with "_" are ignored, so _example_program.json documents the
format without showing up. Edits are picked up without restarting Home Assistant.

    {
      "id": "full_body_3",                 # letters, numbers, _ and -; must be unique
      "name": "Full Body, 3 Days",
      "description": "One line shown in the program picker.",
      "templates": [
        {"id": "a", "name": "Full Body A", "exercises": [
          {"exercise_id": "squat", "rest_s": 150,
           "sets": [{"type": "warmup", "reps": 8}, {"type": "working", "reps": 5}]}
        ]}
      ]
    }
"""
from __future__ import annotations

import json
import logging
import os
import re
import threading
from typing import Callable

from .library import DATA_DIR

_LOGGER = logging.getLogger(__name__)
PROGRAMS_DIR = os.path.join(DATA_DIR, "programs")
PREFIX = "builtin:"
_ID = re.compile(r"^[A-Za-z0-9_-]+$")
SET_TYPES = {"working", "warmup", "drop", "failure", "negative"}


class BuiltinPrograms:
    def __init__(self, library: Callable[[], list[dict]], path: str = PROGRAMS_DIR) -> None:
        self.path = path
        self._library = library
        self._lock = threading.Lock()
        self._stamp: tuple | None = None
        self._items: list[dict] = []

    def _signature(self) -> tuple:
        try:
            names = sorted(n for n in os.listdir(self.path) if n.endswith(".json") and not n.startswith("_"))
        except OSError:
            return ()
        sig = []
        for n in names:
            try:
                sig.append((n, os.stat(os.path.join(self.path, n)).st_mtime))
            except OSError:
                pass
        return tuple(sig)

    def all(self) -> list[dict]:
        """Programs, reloaded when a file is added, removed or edited."""
        sig = self._signature()
        if sig == self._stamp:
            return self._items
        with self._lock:
            if sig != self._stamp:
                self._items = self._load(sig)
                self._stamp = sig
        return self._items

    def _load(self, sig: tuple) -> list[dict]:
        known = {e["id"] for e in self._library()}
        out, seen = [], set()
        for name, _ in sig:
            try:
                with open(os.path.join(self.path, name), encoding="utf-8") as fh:
                    raw = json.load(fh)
                prog = self._validate(raw, known)
            except (OSError, ValueError) as err:
                _LOGGER.warning("Skipping built-in program %s: %s", name, err)
                continue
            if prog["id"] in seen:
                _LOGGER.warning("Skipping built-in program %s: id %s is used twice", name, prog["id"])
                continue
            seen.add(prog["id"])
            out.append(prog)
        return out

    @staticmethod
    def _validate(raw: dict, known: set[str]) -> dict:
        pid = str(raw.get("id") or "")
        if not _ID.match(pid):
            raise ValueError("needs an \"id\" of letters, numbers, _ or -")
        if not str(raw.get("name") or "").strip():
            raise ValueError("needs a \"name\"")
        templates = []
        for i, t in enumerate(raw.get("templates") or []):
            tid = str(t.get("id") or i)
            if not _ID.match(tid):
                raise ValueError(f"template {i + 1} has a bad id")
            exercises = []
            for e in t.get("exercises") or []:
                if e.get("exercise_id") not in known:
                    _LOGGER.warning("Built-in program %s: unknown exercise %s skipped", pid, e.get("exercise_id"))
                    continue
                sets = [{"type": s.get("type") if s.get("type") in SET_TYPES else "working",
                         "reps": s.get("reps"), "weight": s.get("weight")} for s in e.get("sets") or []]
                exercises.append({"exercise_id": e["exercise_id"], "rest_s": e.get("rest_s"),
                                  "superset": e.get("superset"), "sets": sets or [{"type": "working", "reps": None, "weight": None}]})
            if exercises:
                templates.append({"id": f"{PREFIX}{pid}:{tid}", "name": str(t.get("name") or f"Day {i + 1}"),
                                  "notes": t.get("notes") or "", "exercises": exercises, "builtin": True})
        if not templates:
            raise ValueError("has no usable templates")
        return {"id": pid, "key": f"{PREFIX}{pid}", "name": str(raw["name"]).strip(),
                "description": str(raw.get("description") or ""), "templates": templates}
