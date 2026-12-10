"""The fixed vocabulary for exercises: muscle tags, what a set tracks (kind), and the unit
cardio is measured in. The library, custom exercises and the migration all go through here,
so every exercise ends up described the same way.

No Home Assistant imports, so it can be unit tested directly.
"""
from __future__ import annotations

import re

# Muscle tags, in the order the panel lists them. Matching ignores case, spaces, dashes and
# underscores, so "Upper Chest", "upper chest" and "upper_chest" are all the same tag. "view" is where the muscle shows on the
# body graphic: front, back or both (calves show on both sides). The ids are also the
# data-muscle values in the body graphic (frontend/muscles.svg), so don't rename them.
MUSCLES: dict[str, dict] = {
    "upper_chest": {"label": "Upper chest", "region": "Chest",     "view": "front"},
    "lower_chest": {"label": "Lower chest", "region": "Chest",     "view": "front"},
    "front_delts": {"label": "Front delts", "region": "Shoulders", "view": "front"},
    "side_delts":  {"label": "Side delts",  "region": "Shoulders", "view": "both"},
    "rear_delts":  {"label": "Rear delts",  "region": "Shoulders", "view": "back"},
    "traps":       {"label": "Traps",       "region": "Back",      "view": "both"},
    "lats":        {"label": "Lats",        "region": "Back",      "view": "back"},
    "upper_back":  {"label": "Upper back",  "region": "Back",      "view": "back"},
    "lower_back":  {"label": "Lower back",  "region": "Back",      "view": "back"},
    "biceps":      {"label": "Biceps",      "region": "Arms",      "view": "front"},
    "triceps":     {"label": "Triceps",     "region": "Arms",      "view": "back"},
    "forearms":    {"label": "Forearms",    "region": "Arms",      "view": "both"},
    "abs":         {"label": "Abs",         "region": "Core",      "view": "front"},
    "obliques":    {"label": "Obliques",    "region": "Core",      "view": "front"},
    "glutes":      {"label": "Glutes",      "region": "Legs",      "view": "back"},
    "quads":       {"label": "Quads",       "region": "Legs",      "view": "front"},
    "hamstrings":  {"label": "Hamstrings",  "region": "Legs",      "view": "back"},
    "adductors":   {"label": "Adductors",   "region": "Legs",      "view": "front"},
    "abductors":   {"label": "Abductors",   "region": "Legs",      "view": "both"},
    "calves":      {"label": "Calves",      "region": "Legs",      "view": "both"},
}

# Other names people use. Keys are compared lowercased with spaces, dashes and underscores
# removed, so "Front Delts", "front-delt" and "frontdelts" all match.
_ALIASES = {
    "bicep": "biceps", "bis": "biceps", "tricep": "triceps", "tris": "triceps",
    "forearm": "forearms", "grip": "forearms",
    "upperpec": "upper_chest", "upperpecs": "upper_chest", "inclinechest": "upper_chest", "clavicularpec": "upper_chest",
    "lowerpec": "lower_chest", "lowerpecs": "lower_chest", "declinechest": "lower_chest", "sternalpec": "lower_chest",
    "frontdelt": "front_delts", "anteriordelts": "front_delts", "anteriordeltoid": "front_delts",
    "sidedelt": "side_delts", "lateraldelts": "side_delts", "lateraldeltoid": "side_delts",
    "reardelt": "rear_delts", "posteriordelts": "rear_delts", "posteriordeltoid": "rear_delts",
    "trap": "traps", "trapezius": "traps",
    "lat": "lats", "latissimus": "lats", "latissimusdorsi": "lats",
    "rhomboids": "upper_back", "midback": "upper_back", "middleback": "upper_back", "teres": "upper_back",
    "lowback": "lower_back", "erectors": "lower_back", "spinalerectors": "lower_back",
    "ab": "abs", "abdominals": "abs", "core": "abs", "rectusabdominis": "abs",
    "oblique": "obliques",
    "glute": "glutes", "gluteus": "glutes", "butt": "glutes",
    "quad": "quads", "quadriceps": "quads",
    "hamstring": "hamstrings", "hams": "hamstrings",
    "adductor": "adductors", "innerthigh": "adductors", "innerthighs": "adductors",
    "abductor": "abductors", "outerthigh": "abductors", "outerhip": "abductors", "hipabductors": "abductors",
    "calf": "calves",
}
# Whole areas expand to the muscles in them ("Shoulders" → all three delts).
_CHEST = ["upper_chest", "lower_chest"]
_GROUPS = {
    "chest": _CHEST, "pec": _CHEST, "pecs": _CHEST, "pectorals": _CHEST,
    "shoulders": ["front_delts", "side_delts", "rear_delts"], "delts": ["front_delts", "side_delts", "rear_delts"],
    "back": ["lats", "upper_back"], "arms": ["biceps", "triceps"],
    "legs": ["quads", "hamstrings", "glutes", "calves"],
    "fullbody": [*_CHEST, "lats", "quads", "glutes", "abs"],
}
_KEY = {re.sub(r"[\s_\-]", "", k): v for k, v in {**{m: m for m in MUSCLES}, **_ALIASES}.items()}

# Muscle groups used for the filter chips in the exercise picker. Strength exercises get
# theirs from their first muscle; the rest are set directly.
REGIONS = ["Chest", "Back", "Shoulders", "Arms", "Core", "Legs", "Cardio", "Mobility", "Sports", "Other"]

# What a set records.
KINDS = {
    "weight_reps":     "Weight & reps",
    "bodyweight_reps": "Bodyweight & reps (optional added weight)",
    "assisted_reps":   "Assisted (machine weight helps you)",
    "duration":        "Time only (planks, holds)",
    "cardio":          "Cardio (time plus distance or a count)",
}
LEGACY_KINDS = {"distance": "cardio"}  # before 1.4.5

# What cardio is measured in. "auto" picks miles or km, "auto_short" yards or meters, from
# the profile's units. Distances are always stored in meters; counts as plain numbers.
MEASURES: dict[str, dict] = {
    "auto":       {"type": "distance", "label": "Miles or km (your units)"},
    "auto_short": {"type": "distance", "label": "Yards or meters (your units)"},
    "mi":   {"type": "distance", "label": "Miles", "m": 1609.344},
    "km":   {"type": "distance", "label": "Kilometers", "m": 1000.0},
    "yd":   {"type": "distance", "label": "Yards", "m": 0.9144},
    "m":    {"type": "distance", "label": "Meters", "m": 1.0},
    "floors": {"type": "count", "label": "Floors"},
    "steps":  {"type": "count", "label": "Steps"},
    "levels": {"type": "count", "label": "Levels"},
    "laps":   {"type": "count", "label": "Laps"},
    "none":   {"type": "none", "label": "Time only"},
}
STRENGTH_KINDS = {"weight_reps", "bodyweight_reps", "assisted_reps"}


def parse_muscles(value) -> tuple[list[str], list[str]]:
    """Muscle tags from "biceps; forearms" or ["biceps", "forearms"]. Returns
    (known tags in order, without repeats; the words that didn't match a tag)."""
    if value in (None, ""):
        return [], []
    parts = value if isinstance(value, (list, tuple)) else re.split(r"[;,]", str(value))
    out: list[str] = []
    unknown: list[str] = []
    for p in parts:
        raw = str(p).strip()
        if not raw:
            continue
        key = re.sub(r"[\s_\-]", "", raw.lower())
        tags = _GROUPS.get(key) or ([_KEY[key]] if key in _KEY else None)
        if not tags:
            unknown.append(raw)
            continue
        for t in tags:
            if t not in out:
                out.append(t)
    return out, unknown


def normalize_kind(kind) -> str:
    kind = LEGACY_KINDS.get(kind, kind)
    return kind if kind in KINDS else "weight_reps"


def normalize_measure(measure, kind: str) -> str | None:
    if kind != "cardio":
        return None
    return measure if measure in MEASURES else "auto"


def region_for(muscles: list[str], kind: str, fallback=None) -> str:
    """The filter-chip group: the given one if it's valid, else the first muscle's region."""
    if fallback in REGIONS and fallback != "Other":
        return fallback
    if kind == "cardio":
        return "Cardio"
    if muscles:
        return MUSCLES[muscles[0]]["region"]
    return fallback if fallback in REGIONS else "Other"


def migrate_custom(ex: dict) -> dict:
    """Bring a custom exercise from before 1.4.5 into the new shape. Muscles are guessed
    from its old free-text muscle group and secondary list; anything that can't be guessed
    is left empty and the exercise is flagged so the panel can ask for it."""
    out = dict(ex)
    name = f'{ex.get("id", "")} {ex.get("name", "")}'.lower()
    kind = normalize_kind(ex.get("kind"))
    if kind == "weight_reps" and "assist" in name:
        kind = "assisted_reps"
    out["kind"] = kind
    out["measure"] = normalize_measure(ex.get("measure"), kind)
    guessed = False
    if "muscles" in ex:
        muscles, _ = parse_muscles(ex["muscles"])
    else:
        muscles, _ = parse_muscles([ex.get("muscle") or "", *(ex.get("secondary") or [])])
        # "Chest" (upper + lower) is a safe guess; "Legs" becoming quads + hamstrings + glutes
        # + calves isn't.
        guessed = len(muscles) > 1 and not set(muscles) <= set(_CHEST)
    out["muscles"] = muscles
    old = (ex.get("muscle") or "").strip().title()
    out["muscle"] = region_for(muscles, kind, old if old in REGIONS else None)
    out["needs_review"] = kind in STRENGTH_KINDS and (not muscles or guessed)
    return out


def schema() -> dict:
    """Everything the panel needs to draw the muscle picker and the kind/unit menus."""
    return {
        "muscles": [{"id": k, **v} for k, v in MUSCLES.items()],
        "regions": REGIONS,
        "kinds": [{"id": k, "label": v} for k, v in KINDS.items()],
        "measures": [{"id": k, "label": v["label"], "type": v["type"], "m": v.get("m")} for k, v in MEASURES.items()],
    }
