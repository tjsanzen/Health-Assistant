"""Health Assistant data model.

All user data for one profile lives in a single dict persisted by Home
Assistant's Store helper. Everything is stored in metric units (kg, cm, g);
the frontend converts for display.

This module has no Home Assistant imports so it can be unit tested directly.
"""
from __future__ import annotations

import math
import re
import copy
import uuid
from datetime import date, datetime, timedelta
from typing import Any, Callable

from .calculations import (FAT_PCT_HIGH, FAT_PCT_LOW, LB_PER_KG, calculate_energy, estimated_1rm,
                           split_macros, workout_calories)
from .const import MEALS, SET_TYPES, VITAL_TYPES
from .exercise_schema import (KINDS, MEASURES, MUSCLES, REGIONS, STRENGTH_KINDS, migrate_custom,
                              normalize_kind, normalize_measure, parse_muscles, region_for)

RECENT_FOODS_MAX = 40
DEFAULT_REST_S = 120
PROFILE_FIELDS = {
    "name", "units", "sex", "age", "height_cm", "target_weight_kg", "daily_steps",
    "lifting_days", "goal_rate_kg_week",
    # Manual targets (None = use the calculated value)
    "calorie_target_override", "protein_override_g", "carbs_override_g", "fat_override_g",
    # Workout settings
    "rest_default_s", "live_activity_notify", "rest_sound",
    # Nutrition: barcode scanner in Add food (off until turned on in Profile)
    "barcode_scanner",
    # Workouts: program whose templates "Start workout" cycles through (None = empty workout)
    "active_program",
    # Goal for the weekly workouts chart (falls back to lifting_days)
    "workouts_per_week",
    # iPhone: step sensor from the Companion app, and Apple Health export
    "steps_sensor", "apple_health_export", "apple_health_shortcut",
}
STEPS_AVG_DAYS = 14
WATER_CUP_OZ = 12               # one glass in the Nutrition tab
WATER_OZ_PER_30_MIN_CARDIO = 12 # sweat: one glass per half hour of cardio
WATER_STEPS_TRIGGER = 1.5       # steps at 150% of your average or more...
WATER_OZ_PER_EXTRA_STEPS = (12, 5000)  # ...add 12 oz per 5,000 steps above average
WATER_CARDIO_MUSCLES = {"cardio", "sports"}
WATER_MIN_PER_KM = 6            # cardio logged as distance only: assume 6 min per km
WATER_MIN_PER_SET = 20          # cardio with neither time nor distance
FIBER_G_PER_1000_KCAL = 14
PROGRESS_MAX_RPE = 7     # every rated working set at or below this effort = time to progress
PROGRESS_PCT = 0.05      # +5% weight (compound) or reps (isolation)
PROGRESS_STEP_LB = 5     # weights are rounded to these plate steps
PROGRESS_STEP_KG = 2.5
KCAL_DEFICIT_1LB_WEEK = 500  # ~3,500 kcal per lb of fat / 7 days
PROTEIN_RANGE_TOP = 1.0      # g per lb, top of the {protein} range
LEARN_MIN_DAYS = 5          # logged days (of the last 7) before recommendations appear
LEARN_FIBER_SHARE = 0.75    # under 75% of the fiber goal
LEARN_LOW_KCAL_GAP = 750    # this far under maintenance per day is too low
LEARN_FOOD_MIN_TIMES = 3
LEARN_CARB_LOW_SHARE = 0.75   # carbs under 75% of the carb target
LEARN_CARB_HIGH_SHARE = 1.25  # carbs over 125% of the target (and above the training range)
OBS_FOOD_DAYS = 30             # observed maintenance: days of food logged in a row
OBS_START_MIN, OBS_START_MAX = 25, 40   # days ago for the starting weigh-ins
OBS_KCAL_PER_LB = 3600
OBS_FAT_SHARE_LOW = 0.75       # low end of the range: a quarter of the change was water
OBS_STEADY_LB = 1.0            # within ±1 lb counts as holding steady
OBS_MIN_KCAL, OBS_MAX_KCAL = 1000, 6000
FAT_WEEK_MIN_DAYS = 5          # logged days (of the last 7) before "fat burned this week" shows
KCAL_PER_LB_FAT_LOW = 3436     # range used for the estimate
KCAL_PER_LB_FAT_HIGH = 3752
LIFT_TRACK_MIN_DAYS = 14   # logging this long switches activity to logged workouts
LIFT_WINDOW_DAYS = 28      # average training time over the last 4 weeks
LIFT_MAX_SESSION_H = 3.0   # cap forgotten-to-finish workouts
STEPS_MIN_DAYS = 3  # need this many tracked days before replacing the typed-in average
COUNTED_SET_TYPES = {"working", "failure", "drop"}  # warm-ups never count toward records
# Negatives (lowering only) are real work, so they count as sets and volume, but they'd
# inflate weight records and the estimated 1RM, so records skip them.
WORK_SET_TYPES = COUNTED_SET_TYPES | {"negative"}
DATA_SCHEMA = 3                 # 2 = 1.4.5: exercises carry muscle tags, kind and measure
                                # 3 = chest split into upper and lower chest
# Muscles worked this week: working sets per muscle → heat level 0-4.
# 10+ hard sets a week is the usual minimum for growth, so that's the top level.
MUSCLE_LEVELS = (1, 4, 7, 10)  # level 4 (10+) = fully worked for the week
# Only sets close to failure build muscle (Pelland et al., 2025): effort 7 or more, i.e.
# about 3 reps or fewer left. Failure sets always count; sets with no effort rated count too,
# since there's no way to tell.
HARD_SET_RPE = 7


def new_id() -> str:
    return uuid.uuid4().hex[:12]


def empty_data(profile: dict) -> dict:
    return {
        "profile": profile,
        "food_log": [],
        "custom_foods": [],
        "recent_foods": [],
        "vitals": [],
        "workouts": [],
        "templates": [],
        "custom_exercises": [],
        "exercise_prefs": {},  # exercise id -> {"measure": ...}: your unit for a library exercise
        "active_workout": None,
        "steps_log": {},  # "YYYY-MM-DD" -> steps that day (from the Companion app sensor)
        "water_log": {},  # "YYYY-MM-DD" -> fluid ounces drunk that day
    }


class ValidationError(ValueError):
    """Raised for bad input coming from the panel."""


class HealthModel:
    def __init__(
        self,
        data: dict,
        save: Callable[[], None],
        now: Callable[[], datetime],
        library: Callable[[], list[dict]] = lambda: [],
        emit: Callable[[str, Any], None] | None = None,
        programs: Callable[[], list[dict]] = lambda: [],
    ) -> None:
        self.data = data
        self._builtin_programs = programs
        self._save = save
        self._now = now
        self._library = library
        self._emit_cb = emit
        for key, default in empty_data({}).items():
            self.data.setdefault(key, copy.deepcopy(default))
        self._lib_checked: list | None = None  # library list last checked for missing ids
        if self.data.get("schema", 1) < DATA_SCHEMA:
            self._migrate()

    def _migrate(self) -> None:
        """Upgrade stored data from an older version. Safe to run more than once."""
        if self.data.get("schema", 1) < 2:
            # 1.4.5: custom exercises get muscle tags (guessed from the old muscle group where
            # that's safe, otherwise flagged for you to fill in), and the new kinds.
            self.data["custom_exercises"] = [migrate_custom(e) for e in self.data["custom_exercises"]]
        if self.data.get("schema", 1) < 3:
            # The old "chest" tag becomes upper and lower chest.
            for e in self.data["custom_exercises"]:
                e["muscles"] = parse_muscles(e.get("muscles"))[0]
        self.data["schema"] = DATA_SCHEMA
        self._changed()

    # ------------------------------------------------------------------ utils
    def today(self) -> str:
        return self._now().date().isoformat()

    def _changed(self) -> None:
        self._save()

    def _emit(self, event: str, payload: Any = None) -> None:
        if self._emit_cb:
            self._emit_cb(event, payload)

    # ---------------------------------------------------------------- profile
    @property
    def profile(self) -> dict:
        return self.data["profile"]

    def set_user(self, user_id: str | None) -> None:
        """Link this profile to a Home Assistant user (admin action; not a regular profile field)."""
        self.profile["user_id"] = user_id or None
        self._changed()

    def update_profile(self, changes: dict) -> dict:
        for k, v in changes.items():
            if k not in PROFILE_FIELDS:
                raise ValidationError(f"Unknown profile field: {k}")
            if k.endswith("_override") or k.endswith("_override_g"):
                v = None if v in (None, "", 0) else round(float(v))
                if v is not None and v < 0:
                    raise ValidationError("Targets can't be negative")
            self.profile[k] = v
        if "age" in changes:
            self.profile["age_recorded"] = self.today()
        if "height_cm" in changes:
            self.add_vital("height", {"value": changes["height_cm"]}, note="Profile update")
        self._changed()
        self._emit("profile_updated", changes)
        return self.profile

    def current_age(self) -> float:
        age = self.profile.get("age") or 30
        recorded = self.profile.get("age_recorded")
        if recorded:
            years = (self._now().date() - date.fromisoformat(recorded)).days / 365.25
            age += int(years)
        return age

    def current_weight(self) -> float | None:
        v = self.latest_vital("weight")
        return v["value"] if v else None

    def current_body_fat(self) -> float | None:
        v = self.latest_vital("body_fat")
        return v["value"] if v else None

    def current_height(self) -> float | None:
        v = self.latest_vital("height")
        return v["value"] if v else self.profile.get("height_cm")

    def energy(self) -> dict | None:
        weight = self.current_weight()
        height = self.current_height()
        if not weight or not height:
            return None
        lift = self.lifting_tracked()
        res = calculate_energy(
            weight_kg=weight,
            height_cm=height,
            age=self.current_age(),
            sex=self.profile.get("sex", "male"),
            body_fat_pct=self.current_body_fat(),
            daily_steps=int(self.steps_for_energy()[0]),
            lifting_days=float(self.profile.get("lifting_days") or 0),
            lifting_hours_per_week=lift["hours_per_week"] if lift["active"] else None,
            lifting_kcal_per_day=lift["kcal_per_day"] if lift["active"] else None,
            target_weight_kg=self.profile.get("target_weight_kg"),
            goal_rate_kg_week=float(self.profile.get("goal_rate_kg_week") or 0),
        )
        out = res.as_dict()
        out["steps_used"], out["steps_source"] = self.steps_for_energy()
        out["lifting"] = lift
        out["protein_rule"] = "0.9 g/lb (under 15% body fat)" if (self.current_body_fat() or 100) < 15 else "0.6 g/lb"
        # Manual overrides from the Profile tab win over the calculated numbers.
        p = self.profile
        out["target_auto"] = out["target"]
        out["macros_auto"] = {"protein_g": out["protein_g"], "fat_g": out["fat_g"], "carbs_g": out["carbs_g"]}
        out["target_manual"] = bool(p.get("calorie_target_override"))
        if out["target_manual"]:
            out["target"] = float(p["calorie_target_override"])
        manual_macros = []
        for key, field in (("protein_g", "protein_override_g"), ("fat_g", "fat_override_g"),
                           ("carbs_g", "carbs_override_g")):
            if p.get(field):
                out[key] = float(p[field])
                manual_macros.append(key)
        if out["target_manual"] or manual_macros:
            # Refit fat and carbs around the manual numbers; a fixed one is kept as is.
            fat, carbs, status = split_macros(
                out["target"], out["protein_g"], out["carbs_low_g"], out["carbs_high_g"],
                fat_g=out["fat_g"] if "fat_g" in manual_macros else None,
                carbs_g=out["carbs_g"] if "carbs_g" in manual_macros else None)
            out["fat_g"], out["carbs_g"], out["carbs_status"] = round(fat, 1), round(carbs, 1), status
        out["macros_manual"] = manual_macros
        # Fiber: 14 g per 1,000 kcal eaten (US Dietary Guidelines), a minimum to reach.
        out["fiber_g"] = round(out["target"] * FIBER_G_PER_1000_KCAL / 1000)
        return out

    # ---------------------------------------------------------------- lifting
    def lifting_tracked(self) -> dict:
        """Training time from logged workouts. Takes over once 2 weeks of lifting are logged."""
        now = self._now()

        def ts(iso: str) -> datetime:
            d = datetime.fromisoformat(iso)
            # Mixed naive/aware timestamps can't be compared; treat naive as local time.
            if (d.tzinfo is None) != (now.tzinfo is None):
                d = d.replace(tzinfo=now.tzinfo)
            return d

        ws = self.data["workouts"]
        if not ws:
            return {"active": False, "days_logged": 0, "hours_per_week": None, "sessions_per_week": None}
        span_days = (now - min(ts(w["started_at"]) for w in ws)).days
        window = min(LIFT_WINDOW_DAYS, max(span_days, 1))
        cutoff = now - timedelta(days=window)
        hours = sessions = kcal = 0.0
        for w in ws:
            if ts(w["started_at"]) < cutoff:
                continue
            dur = (w.get("summary") or {}).get("duration_s") or 0
            hours += min(dur / 3600, LIFT_MAX_SESSION_H)
            sessions += 1
            kcal += self.workout_kcal(w)["kcal_active"]
        weeks = window / 7
        return {
            "active": span_days >= LIFT_TRACK_MIN_DAYS,
            "days_logged": span_days,
            "hours_per_week": round(hours / weeks, 2),
            "sessions_per_week": round(sessions / weeks, 1),
            "kcal_per_week": round(kcal / weeks),
            "kcal_per_day": round(kcal / window),
        }

    def weight_at(self, iso: str | None) -> float | None:
        """Body weight logged at or before a moment (falls back to the latest)."""
        if iso:
            prior = [v for v in self.data["vitals"] if v["type"] == "weight" and v["recorded_at"] <= iso]
            if prior:
                return max(prior, key=lambda v: v["recorded_at"])["value"]
        return self.current_weight()

    def workout_kcal(self, w: dict) -> dict:
        """Calories for a workout (stored at finish; computed on the fly for older ones)."""
        sm = w.get("summary") or {}
        if "kcal_active" in sm:
            return {k: sm[k] for k in ("kcal_total", "kcal_active", "active_min", "rest_min", "idle_min", "avg_met", "timed") if k in sm}
        lib = {e["id"]: e for e in self.exercises()}
        res = workout_calories(w, lib, self.weight_at(w.get("started_at")))
        res.pop("by_exercise", None)
        return res

    def workout_calendar(self, year: int, month: int) -> list[dict]:
        prefix = f"{year:04d}-{month:02d}-"
        days: dict[str, list[str]] = {}
        for w in self.data["workouts"]:
            d = w["started_at"][:10]
            if d.startswith(prefix):
                days.setdefault(d, []).append(w.get("name") or "Workout")
        return [{"date": d, "count": len(n), "names": n} for d, n in sorted(days.items())]

    # ------------------------------------------------------------------ steps
    def record_steps(self, day: str, steps: int) -> bool:
        """Keep the highest reading per day (the phone's counter only goes up until midnight)."""
        steps = int(steps)
        log = self.data["steps_log"]
        if steps < 0 or log.get(day, -1) >= steps:
            return False
        log[day] = steps
        self._changed()
        return True

    def set_steps_raw(self, value: dict) -> None:
        """Last raw reading of a since-reboot step counter (Android pedometer)."""
        self.data["steps_raw"] = value
        self._changed()

    def steps_today(self) -> int | None:
        return self.data["steps_log"].get(self.today())

    def steps_average(self, days: int = STEPS_AVG_DAYS) -> tuple[float | None, int]:
        """Average over recent *complete* days (today is still in progress)."""
        today = self._now().date()
        start = (today - timedelta(days=days)).isoformat()
        vals = [v for d, v in self.data["steps_log"].items() if start <= d < today.isoformat()]
        return (round(sum(vals) / len(vals)) if vals else None), len(vals)

    def steps_for_energy(self) -> tuple[int, str]:
        avg, n = self.steps_average()
        if avg is not None and n >= STEPS_MIN_DAYS:
            return int(avg), "tracked"
        return int(self.profile.get("daily_steps") or 0), "profile"

    def steps_summary(self) -> dict:
        avg, n = self.steps_average()
        used, source = self.steps_for_energy()
        return {"today": self.steps_today(), "avg": avg, "days": n, "used": used, "source": source,
                "sensor": self.profile.get("steps_sensor"),
                "history": dict(sorted(self.data["steps_log"].items())[-30:])}

    # ------------------------------------------------------------------- food
    def add_food(self, entry: dict) -> dict:
        name = (entry.get("name") or "").strip()
        if not name:
            raise ValidationError("Food name is required")
        meal = entry.get("meal") or "snack"
        if meal not in MEALS:
            raise ValidationError(f"Meal must be one of {MEALS}")
        item = {
            "id": new_id(),
            "date": entry.get("date") or self.today(),
            "meal": meal,
            "logged_at": self._now().isoformat(),
            "food_id": entry.get("food_id"),
            "name": name,
            "brand": entry.get("brand"),
            "amount": float(entry.get("amount") or 1),
            "unit": entry.get("unit") or "serving",
            "grams": entry.get("grams"),
        }
        for k in ("kcal", "protein", "fat", "carbs", "fiber"):
            item[k] = round(float(entry.get(k) or 0), 1)
        self.data["food_log"].append(item)
        if entry.get("remember", True):
            self._remember_food(entry)
        self._changed()
        return item

    def _remember_food(self, entry: dict) -> None:
        """Keep a snapshot of recently used foods (per-100g basis) for quick add."""
        if not entry.get("per_100g") and not entry.get("per_serving"):
            return
        key = entry.get("food_id") or entry["name"].lower()
        recent = [r for r in self.data["recent_foods"] if r["key"] != key]
        recent.insert(0, {
            "key": key,
            "food_id": entry.get("food_id"),
            "name": entry["name"],
            "brand": entry.get("brand"),
            "serving_qty": entry.get("serving_qty"),
            "serving_unit": entry.get("serving_unit"),
            "serving_g": entry.get("serving_g"),
            "per_100g": entry.get("per_100g"),
            "per_serving": entry.get("per_serving"),
            "last_amount": entry.get("amount"),
            "last_unit": entry.get("unit"),
        })
        self.data["recent_foods"] = recent[:RECENT_FOODS_MAX]

    def update_food(self, entry_id: str, changes: dict) -> dict:
        for item in self.data["food_log"]:
            if item["id"] == entry_id:
                for k in ("meal", "amount", "unit", "grams", "kcal", "protein", "fat",
                          "carbs", "fiber", "name", "date"):
                    if k in changes:
                        item[k] = changes[k]
                self._changed()
                return item
        raise ValidationError("Food entry not found")

    def delete_food(self, entry_id: str) -> None:
        before = len(self.data["food_log"])
        self.data["food_log"] = [i for i in self.data["food_log"] if i["id"] != entry_id]
        if len(self.data["food_log"]) == before:
            raise ValidationError("Food entry not found")
        self._changed()

    def food_day(self, day: str | None = None) -> dict:
        day = day or self.today()
        entries = [i for i in self.data["food_log"] if i["date"] == day]
        totals = {k: round(sum(i.get(k) or 0 for i in entries), 1)
                  for k in ("kcal", "protein", "fat", "carbs", "fiber")}
        energy = self.energy()
        target = energy["target"] if energy else None
        return {
            "date": day,
            "entries": sorted(entries, key=lambda i: i["logged_at"]),
            "totals": totals,
            "target": target,
            "remaining": round(target - totals["kcal"], 1) if target else None,
            "macro_targets": {
                "protein": energy["protein_g"], "fat": energy["fat_g"], "carbs": energy["carbs_g"],
                "fiber": energy["fiber_g"],
            } if energy else None,
            "water": self.water_day(day),
        }

    # ------------------------------------------------------------------ water
    def _cardio_minutes(self, day: str) -> float:
        """Minutes of cardio (Cardio / Sports exercises) in workouts on this day, finished
        or still running. Uses each set's time, else its distance, else a typical set."""
        workouts = [w for w in self.data["workouts"] if w["started_at"][:10] == day]
        if (a := self.data.get("active_workout")) and a["started_at"][:10] == day:
            workouts.append(a)
        minutes = 0.0
        for w in workouts:
            for e in w["exercises"]:
                ex = self.exercise(e["exercise_id"]) or {}
                if (ex.get("muscle") or "").lower() not in WATER_CARDIO_MUSCLES:
                    continue
                for s in e["sets"]:
                    if s.get("type") == "warmup" or (w is self.data.get("active_workout") and not s.get("completed")):
                        continue
                    if s.get("duration_s"):
                        minutes += s["duration_s"] / 60
                    elif s.get("distance_m"):
                        minutes += s["distance_m"] / 1000 * WATER_MIN_PER_KM
                    else:
                        minutes += WATER_MIN_PER_SET
        return minutes

    def water_day(self, day: str | None = None) -> dict:
        """Water goal and what's been drunk. Baseline: half your body weight (lb) in ounces,
        plus sweat: 12 oz per 30 min of cardio, and extra when steps are 150%+ of normal."""
        day = day or self.today()
        oz = float(self.data.get("water_log", {}).get(day, 0))
        w = self.weight_at(f"{day}T23:59:59") or self.current_weight()
        reasons = []
        base = (w * LB_PER_KG / 2) if w else 64.0
        reasons.append({"kind": "base", "oz": round(base)})
        cardio_min = self._cardio_minutes(day)
        cardio_oz = math.ceil(cardio_min / 30) * WATER_OZ_PER_30_MIN_CARDIO if cardio_min >= 5 else 0
        if cardio_oz:
            reasons.append({"kind": "cardio", "oz": cardio_oz, "minutes": round(cardio_min)})
        steps = self.data["steps_log"].get(day)
        avg, n = self.steps_average()
        steps_oz = 0
        if steps and avg and n >= STEPS_MIN_DAYS and steps >= avg * WATER_STEPS_TRIGGER:
            per_oz, per_steps = WATER_OZ_PER_EXTRA_STEPS
            steps_oz = max(per_oz, round((steps - avg) / per_steps) * per_oz)
            reasons.append({"kind": "steps", "oz": steps_oz, "steps": steps, "average": round(avg)})
        goal = base + cardio_oz + steps_oz
        return {
            "date": day, "oz": oz, "cup_oz": WATER_CUP_OZ,
            "cups": round(oz / WATER_CUP_OZ), "goal_oz": round(goal),
            "goal_cups": max(1, math.ceil(goal / WATER_CUP_OZ)), "reasons": reasons,
            "units": self.profile.get("units", "imperial"),
        }

    def set_water(self, day: str, cups: int) -> dict:
        cups = max(0, min(int(cups), 40))
        log = self.data.setdefault("water_log", {})
        if cups:
            log[day] = cups * WATER_CUP_OZ
        else:
            log.pop(day, None)
        self._changed()
        return self.water_day(day)

    def merge_tags(self) -> dict[str, str]:
        """Values for {tags} in Learn lessons, formatted with units for this profile."""
        e = self.energy()
        w = self.current_weight()
        imperial = self.profile.get("units") != "metric"
        dash = "—"

        def n(x: float) -> str:
            return f"{round(x):,}"

        def rng(lo: float, hi: float, unit: str = "g") -> str:
            lo, hi = round(lo), round(hi)
            return f"{lo:,} {unit}" if lo == hi else f"{lo:,}–{hi:,} {unit}"

        tags = {k: dash for k in ("weight", "mxcal", "deficit", "carbs", "protein", "fats", "fiber")}
        if w:
            tags["weight"] = f"{w * LB_PER_KG:,.1f} lb".replace(".0 lb", " lb") if imperial else f"{w:,.1f} kg".replace(".0 kg", " kg")
        if e:
            m = e["maintenance"]
            weight_lb = (w or 0) * LB_PER_KG
            tags["mxcal"] = f"{n(m)} kcal"
            tags["deficit"] = f"{n(m - KCAL_DEFICIT_1LB_WEEK)} kcal"
            tags["carbs"] = rng(e["carbs_low_g"], e["carbs_high_g"])
            # Protein: this profile's rule (0.6 or 0.9 g/lb) up to 1.0 g/lb.
            low_p = e["protein_g"] if "protein_g" not in e.get("macros_manual", []) else weight_lb * 0.6
            tags["protein"] = rng(min(low_p, weight_lb * PROTEIN_RANGE_TOP), max(low_p, weight_lb * PROTEIN_RANGE_TOP))
            # Fat: 20–35% of the calorie target.
            tags["fats"] = rng(e["target"] * FAT_PCT_LOW / 9, e["target"] * FAT_PCT_HIGH / 9)
            # Fiber: 14 g per 1,000 kcal, from the calorie target up to maintenance.
            f1, f2 = (x * FIBER_G_PER_1000_KCAL / 1000 for x in (e["target"], m))
            tags["fiber"] = rng(min(f1, f2), max(f1, f2))
        return tags

    def fill_merge_tags(self, text: str) -> str:
        tags = self.merge_tags()
        return re.sub(r"\{(" + "|".join(tags) + r")\}", lambda mt: tags[mt.group(1)], text)

    def learn(self) -> dict:
        """Learn tab: dietary recommendations from the last 7 finished days of food logs."""
        today = self._now().date()
        days = [(today - timedelta(days=b)).isoformat() for b in range(1, 8)]
        logs = [i for i in self.data["food_log"] if i["date"] in days]
        by_day: dict[str, dict] = {}
        for i in logs:
            d = by_day.setdefault(i["date"], {"kcal": 0.0, "fiber": 0.0, "carbs": 0.0, "fat": 0.0})
            for k in d:
                d[k] += i.get(k) or 0
        n = len(by_day)
        energy = self.energy() or {}
        maintenance, fiber_goal = energy.get("maintenance"), energy.get("fiber_g")
        recs = []
        if n >= LEARN_MIN_DAYS:
            avg_kcal = sum(v["kcal"] for v in by_day.values()) / n
            avg_fiber = sum(v["fiber"] for v in by_day.values()) / n
            if fiber_goal and avg_fiber < fiber_goal * LEARN_FIBER_SHARE:
                recs.append({"kind": "fiber_low", "icon": "mdi:sprout",
                             "title": "You may want to consider increasing your daily fiber intake.",
                             "avg": round(avg_fiber, 1), "goal": fiber_goal})
            if maintenance and avg_kcal > maintenance:
                recs.append({"kind": "kcal_high", "icon": "mdi:arrow-down-bold-circle-outline",
                             "title": "You may want to consider decreasing your daily caloric intake.",
                             "avg": round(avg_kcal), "maintenance": round(maintenance)})
            elif maintenance and avg_kcal < maintenance - LEARN_LOW_KCAL_GAP:
                recs.append({"kind": "kcal_low", "icon": "mdi:arrow-up-bold-circle-outline",
                             "title": "You may want to consider increasing your daily caloric intake.",
                             "avg": round(avg_kcal), "maintenance": round(maintenance)})
            # Carbs: against your carb target (which already follows your training level).
            avg_carbs = sum(v["carbs"] for v in by_day.values()) / n
            carb_goal = energy.get("carbs_g")
            carb_range = {"low": round(energy.get("carbs_low_g") or 0), "high": round(energy.get("carbs_high_g") or 0)}
            if carb_goal and avg_carbs < carb_goal * LEARN_CARB_LOW_SHARE:
                recs.append({"kind": "carbs_low", "icon": "mdi:bread-slice-outline",
                             "title": "You may want to consider increasing your daily carbohydrate intake.",
                             "avg": round(avg_carbs), "goal": round(carb_goal), **carb_range,
                             "level": energy.get("carb_level")})
            elif carb_goal and avg_carbs > max(carb_goal * LEARN_CARB_HIGH_SHARE, carb_range["high"]):
                recs.append({"kind": "carbs_high", "icon": "mdi:bread-slice-outline",
                             "title": "You may want to consider decreasing your daily carbohydrate intake.",
                             "avg": round(avg_carbs), "goal": round(carb_goal), **carb_range,
                             "level": energy.get("carb_level")})
            # Fat: share of the calories you actually ate, against the usual 20–35%.
            avg_fat = sum(v["fat"] for v in by_day.values()) / n
            if avg_kcal > 0:
                share = avg_fat * 9 / avg_kcal
                fat = {"avg": round(avg_fat), "pct": round(share * 100),
                       "pct_low": round(FAT_PCT_LOW * 100), "pct_high": round(FAT_PCT_HIGH * 100)}
                if share < FAT_PCT_LOW:
                    recs.append({"kind": "fat_low", "icon": "mdi:water-outline",
                                 "title": "You may want to consider increasing your daily fat intake.", **fat})
                elif share > FAT_PCT_HIGH:
                    recs.append({"kind": "fat_high", "icon": "mdi:water-outline",
                                 "title": "You may want to consider decreasing your daily fat intake.", **fat})

        # Highest-calorie food logged 3+ times this week (quick adds aren't a "food").
        groups: dict[str, dict] = {}
        for i in logs:
            if i.get("unit") == "quick":
                continue
            key = i.get("food_id") or f"{(i.get('name') or '').strip().lower()}|{(i.get('brand') or '').strip().lower()}"
            g = groups.setdefault(key, {"name": i.get("name"), "brand": i.get("brand"), "count": 0, "kcal": 0.0})
            g["count"] += 1
            g["kcal"] += i.get("kcal") or 0
        frequent = [g for g in groups.values() if g["count"] >= LEARN_FOOD_MIN_TIMES]
        cut_back = None
        if frequent:
            g = max(frequent, key=lambda x: x["kcal"] / x["count"])
            week_kcal = sum(v["kcal"] for v in by_day.values())
            cut_back = {"name": g["name"], "brand": g["brand"], "count": g["count"],
                        "kcal_each": round(g["kcal"] / g["count"]), "kcal_week": round(g["kcal"]),
                        "share": round(g["kcal"] / week_kcal * 100) if week_kcal else None}
        return {"days_logged": n, "min_days": LEARN_MIN_DAYS, "recommendations": recs, "cut_back": cut_back,
                "observed": self.observed_maintenance()}

    def observed_maintenance(self) -> dict | None:
        """Maintenance calories from real data: what you ate vs. how your weight trended.

        Shown only with 30 days of food logged in a row (the 30 finished days before today),
        a weigh-in in the last 7 days and one 25-40 days ago. A straight trend line through
        every weigh-in from the last 40 days gives the rate of change, which daily scale swings
        barely move. Intake is averaged over the same stretch (from the first weigh-in used
        to yesterday). The change is turned into calories at 3,600 kcal per lb, as a range:
        the "all fat" end, and an end that assumes a quarter of the change was water.
        """
        now = self._now()
        today = now.date()
        kcal: dict[str, float] = {}
        oldest = (today - timedelta(days=OBS_START_MAX + 1)).isoformat()
        for i in self.data["food_log"]:
            if oldest <= i["date"] < today.isoformat():
                kcal[i["date"]] = kcal.get(i["date"], 0) + (i.get("kcal") or 0)
        if any((today - timedelta(days=b)).isoformat() not in kcal for b in range(1, OBS_FOOD_DAYS + 1)):
            return None

        def when(v: dict) -> datetime:
            d = datetime.fromisoformat(v["recorded_at"])
            if (d.tzinfo is None) != (now.tzinfo is None):
                d = d.replace(tzinfo=now.tzinfo)
            return d

        age = lambda t: (now - t).total_seconds() / 86400
        pts = sorted(((age(when(v)), v["value"]) for v in self.data["vitals"]
                      if v["type"] == "weight" and v.get("value")), reverse=True)
        pts = [(a, w) for a, w in pts if 0 <= a <= OBS_START_MAX]
        if not any(a <= 7 for a, _ in pts) or not any(a >= OBS_START_MIN for a, _ in pts):
            return None
        # Least-squares trend: x = days (forward in time), y = kg.
        xs = [-a for a, _ in pts]
        ys = [w for _, w in pts]
        xm, ym = sum(xs) / len(xs), sum(ys) / len(ys)
        var = sum((x - xm) ** 2 for x in xs)
        if var <= 0:
            return None
        slope_kg = sum((x - xm) * (y - ym) for x, y in zip(xs, ys)) / var   # kg per day
        span = pts[0][0] - pts[-1][0]                                          # days of weigh-ins
        # Intake over the same stretch: logged days from the first weigh-in used to yesterday.
        n_days = max(OBS_FOOD_DAYS, min(OBS_START_MAX, math.floor(pts[0][0])))
        window = [(today - timedelta(days=b)).isoformat() for b in range(1, n_days + 1)]
        logged = [kcal[d] for d in window if d in kcal]
        avg_kcal = sum(logged) / len(logged)
        change_lb = slope_kg * LB_PER_KG * len(window)   # trend change over those days
        all_fat = avg_kcal - slope_kg * LB_PER_KG * OBS_KCAL_PER_LB
        part_fat = avg_kcal - slope_kg * LB_PER_KG * OBS_KCAL_PER_LB * OBS_FAT_SHARE_LOW
        lo, hi = sorted((all_fat, part_fat))
        rnd = lambda v: int(round(v / 25) * 25)
        lo, hi = rnd(lo), rnd(hi)
        mid = (lo + hi) / 2
        if not OBS_MIN_KCAL <= mid <= OBS_MAX_KCAL:
            return None  # usually a logging gap (missed snacks) or a scale glitch: don't guess
        e = self.energy() or {}
        goal = e.get("goal", "maintain")
        direction = "gain" if change_lb >= OBS_STEADY_LB else "loss" if change_lb <= -OBS_STEADY_LB else "steady"
        tone = ("positive" if (goal, direction) in {("lose", "loss"), ("gain", "gain"), ("maintain", "steady")}
                else "checkin")
        return {
            "maintenance": round(mid), "maintenance_low": lo, "maintenance_high": hi,
            "avg_kcal": round(avg_kcal), "days": len(window), "logged_days": len(logged),
            "change_lb": round(change_lb, 1), "change_kg": round(change_lb / LB_PER_KG, 2),
            "weigh_ins": len(pts), "weigh_in_days": round(span),
            "fat_share_low": OBS_FAT_SHARE_LOW,
            "direction": direction, "goal": goal, "tone": tone,
            "formula_maintenance": round(e["maintenance"]) if e.get("maintenance") else None,
            "target": round(e["target"]) if e.get("target") else None,
            "units": self.profile.get("units", "imperial"),
        }

    def food_stats(self) -> dict:
        """Averages over logged days. Today is excluded because it isn't finished yet."""
        today = self._now().date()
        by_day: dict[str, dict] = {}
        for i in self.data["food_log"]:
            d = by_day.setdefault(i["date"], {"kcal": 0.0, "protein": 0.0, "carbs": 0.0, "fat": 0.0, "fiber": 0.0})
            for k in d:
                d[k] += i.get(k) or 0
        past = {d: v for d, v in by_day.items() if d < today.isoformat()}
        energy = self.energy()
        target = energy["target"] if energy else None
        maintenance = energy.get("maintenance") if energy else None

        def window(days: int | None) -> dict:
            if days is None:
                picked = past
            else:
                start = (today - timedelta(days=days)).isoformat()
                picked = {d: v for d, v in past.items() if d >= start}
            n = len(picked)
            avg = {k: round(sum(v[k] for v in picked.values()) / n, 1) if n else None
                   for k in ("kcal", "protein", "carbs", "fat", "fiber")}
            on_target = None
            if n and target:
                on_target = sum(1 for v in picked.values() if abs(v["kcal"] - target) <= target * 0.1)
            return {"days_logged": n, "avg": avg, "on_target_days": on_target}

        streak, d = 0, today if today.isoformat() in by_day else today - timedelta(days=1)
        while d.isoformat() in by_day:
            streak += 1
            d -= timedelta(days=1)

        series = []
        for back in range(13, -1, -1):
            day = (today - timedelta(days=back)).isoformat()
            series.append({"date": day, "kcal": round(by_day.get(day, {}).get("kcal", 0))})

        # Fat burned over the last 7 finished days, from logged days only (an unlogged day
        # says nothing about what you ate). Only meaningful while eating below maintenance.
        week_days = [(today - timedelta(days=b)).isoformat() for b in range(1, 8)]
        logged = [by_day[d]["kcal"] for d in week_days if d in by_day]
        fat_week = None
        if maintenance and target is not None and target < maintenance:
            deficit = sum(maintenance - k for k in logged)
            fat_week = {
                "days_logged": len(logged), "min_days": FAT_WEEK_MIN_DAYS,
                "deficit_kcal": round(deficit),
                # 3,436–3,752 kcal per lb of body fat: the high kcal/lb gives the low estimate.
                "lb_low": round(max(0.0, deficit) / KCAL_PER_LB_FAT_HIGH, 2),
                "lb_high": round(max(0.0, deficit) / KCAL_PER_LB_FAT_LOW, 2),
                "show": len(logged) >= FAT_WEEK_MIN_DAYS,
            }

        first = min(by_day) if by_day else None
        return {
            "d7": window(7), "d30": window(30), "all": window(None),
            "first_day": first, "streak": streak, "series": series, "target": target,
            "maintenance": round(maintenance) if maintenance else None, "fat_week": fat_week,
            "units": self.profile.get("units", "imperial"),
        }

    def add_custom_food(self, food: dict) -> dict:
        if not food.get("name"):
            raise ValidationError("Food name is required")
        item = {
            "id": f"custom_{new_id()}",
            "name": food["name"],
            "brand": food.get("brand"),
            "serving_qty": food.get("serving_qty") or 1,
            "serving_unit": food.get("serving_unit") or "serving",
            "serving_g": food.get("serving_g"),
            "per_serving": {k: float(food.get(k) or 0) for k in ("kcal", "protein", "fat", "carbs", "fiber")},
            "custom": True,
        }
        if food.get("barcode"):
            from .food_db import normalize_barcode
            code = normalize_barcode(food["barcode"])
            if not code:
                raise ValidationError("A barcode should be 8 to 14 digits")
            item["barcode"] = code
        self.data["custom_foods"].append(item)
        self._changed()
        return item

    def delete_custom_food(self, food_id: str) -> None:
        self.data["custom_foods"] = [f for f in self.data["custom_foods"] if f["id"] != food_id]
        self._changed()

    def custom_food_by_barcode(self, code: str) -> dict | None:
        """Newest custom food stored with this barcode."""
        from .food_db import normalize_barcode
        code = normalize_barcode(code)
        if not code:
            return None
        return next((f for f in reversed(self.data["custom_foods"]) if f.get("barcode") == code), None)

    def search_custom_foods(self, query: str) -> list[dict]:
        q = query.lower().strip()
        return [f for f in self.data["custom_foods"] if q in f["name"].lower()]

    # ----------------------------------------------------------------- vitals
    def add_vital(self, vtype: str, values: dict, recorded_at: str | None = None,
                  note: str | None = None) -> dict:
        spec = VITAL_TYPES.get(vtype)
        if not spec:
            raise ValidationError(f"Unknown stat type: {vtype}")
        item: dict[str, Any] = {
            "id": new_id(),
            "type": vtype,
            "recorded_at": recorded_at or self._now().isoformat(),
            "unit": spec["unit"],
            "note": note,
        }
        for f in spec["fields"]:
            if values.get(f) in (None, ""):
                raise ValidationError(f"{f} is required for {vtype}")
            item[f] = round(float(values[f]), 2)
        self.data["vitals"].append(item)
        self._changed()
        return item

    def delete_vital(self, vital_id: str) -> None:
        self.data["vitals"] = [v for v in self.data["vitals"] if v["id"] != vital_id]
        self._changed()

    def vitals(self, vtype: str | None = None, limit: int = 200) -> list[dict]:
        items = [v for v in self.data["vitals"] if vtype is None or v["type"] == vtype]
        items.sort(key=lambda v: v["recorded_at"], reverse=True)
        return items[:limit]

    def latest_vital(self, vtype: str) -> dict | None:
        items = self.vitals(vtype, limit=1)
        return items[0] if items else None

    def latest_vitals(self) -> dict:
        return {t: self.latest_vital(t) for t in VITAL_TYPES}

    # -------------------------------------------------------------- exercises
    def exercises(self) -> list[dict]:
        library = self._library()
        if library is not self._lib_checked:  # loaded, or exercises.json changed on disk
            self._lib_checked = library
            self._adopt_orphans(library)
        prefs = self.data["exercise_prefs"]
        lib = [{**e, **prefs[e["id"]]} if e["id"] in prefs else e for e in library]
        return lib + self.data["custom_exercises"]

    def _adopt_orphans(self, library: list[dict]) -> None:
        """A built-in exercise that was renamed or removed from exercises.json leaves logged
        workouts pointing at an id nothing knows. Each such id becomes one of your own
        exercises (same id, so history keeps working), flagged so you can merge it into its
        replacement from Settings. If the id comes back to the library, the stand-in goes."""
        if not library:
            return  # library missing or unreadable: don't orphan everything
        known = {e["id"] for e in library}
        customs = self.data["custom_exercises"]
        before = len(customs)
        customs[:] = [e for e in customs if not (e.get("orphaned") and e["id"] in known)]
        changed = len(customs) != before
        have = known | {e["id"] for e in customs}
        sets_by_id: dict[str, list[dict]] = {}
        for w in [*self.data["workouts"], *self.data["templates"], *([self.data["active_workout"]] if self.data["active_workout"] else [])]:
            for ex in w["exercises"]:
                if ex["exercise_id"] not in have:
                    sets_by_id.setdefault(ex["exercise_id"], []).extend(ex.get("sets") or [])
        for ex_id, sets in sets_by_id.items():
            if any(x.get("distance_m") or x.get("count") for x in sets):
                kind = "cardio"
            elif sets and all(x.get("duration_s") and not x.get("reps") for x in sets):
                kind = "duration"
            else:
                kind = "weight_reps"
            item = migrate_custom({
                "id": ex_id, "name": re.sub(r"[_\-]+", " ", ex_id).strip().title(), "muscle": "Other",
                "equipment": "Other", "kind": kind, "tier": 3, "instructions": [], "demo_url": None, "custom": True,
            })
            customs.append({**item, "orphaned": True, "needs_review": True})
            changed = True
        if changed:
            self._changed()

    def exercise(self, exercise_id: str) -> dict | None:
        return next((e for e in self.exercises() if e["id"] == exercise_id), None)

    def find_exercise(self, query: str) -> dict | None:
        """An exercise by id or name, forgivingly: "bench_press", "Bench Press" and
        "tricep_pushdown_machine" (closest name: Tricep Pushdown) all work. Exercises you've
        actually logged win close calls, so a card shows your data rather than a near miss."""
        import difflib
        norm = lambda x: re.sub(r"[\s_\-]+", " ", str(x or "").lower()).strip()
        q = norm(query)
        if not q:
            return None
        exs = self.exercises()
        for e in exs:
            if norm(e["id"]) == q or norm(e["name"]) == q:
                return e
        logged = {ex["exercise_id"] for w in self.data["workouts"] for ex in w["exercises"]}
        names = {norm(e["name"]): e for e in exs}
        names.update({norm(e["id"]): e for e in exs})
        # Every word of an exercise's name inside the query (or the other way round).
        qw = set(q.split())
        contained = [e for k, e in names.items() if set(k.split()) <= qw or qw <= set(k.split())]
        if contained:
            return max(contained, key=lambda e: (e["id"] in logged, len(norm(e["name"]))))
        close = difflib.get_close_matches(q, list(names), n=5, cutoff=0.6)
        if close:
            return max((names[c] for c in close), key=lambda e: (e["id"] in logged, difflib.SequenceMatcher(None, q, norm(e["name"])).ratio()))
        return None

    def exercise_progress(self, query: str, days: int | None = None) -> dict:
        """Per-workout bests for one exercise, oldest first, for the progress card."""
        ex = self.find_exercise(query)
        if not ex:
            raise ValidationError(f"No exercise matches \"{query}\"")
        since = (self._now() - timedelta(days=days)).isoformat()[:10] if days else None
        assisted = ex.get("kind") == "assisted_reps"
        points = []
        for w in sorted(self.data["workouts"], key=lambda w: w["started_at"]):
            if since and w["started_at"][:10] < since:
                continue
            for e in w["exercises"]:
                if e["exercise_id"] != ex["id"]:
                    continue
                sets = [s for s in e["sets"] if s.get("type") in COUNTED_SET_TYPES]
                if not sets:
                    continue
                load = lambda x: self.effective_load(ex, x, w["started_at"]) or 0 if assisted else x.get("weight") or 0
                points.append({
                    "date": w["started_at"], "workout_id": w["id"], "sets": len(sets),
                    "e1rm": round(max((estimated_1rm(load(x), x.get("reps") or 0) for x in sets), default=0), 2),
                    "weight": max((s.get("weight") or 0 for s in sets), default=0),
                    "reps": max((s.get("reps") or 0 for s in sets), default=0),
                    "volume": round(sum((s.get("weight") or 0) * (s.get("reps") or 0) for s in sets), 1),
                    "duration_s": max((s.get("duration_s") or 0 for s in sets), default=0),
                    "distance_m": max((s.get("distance_m") or 0 for s in sets), default=0),
                    "count": max((s.get("count") or 0 for s in sets), default=0),
                    "assist": min((s.get("weight") or 0 for s in sets), default=0) if assisted else None,
                })
        return {"exercise": {"id": ex["id"], "name": ex["name"], "kind": ex.get("kind", "weight_reps"),
                             "measure": ex.get("measure")},
                "days": days, "units": self.profile.get("units", "imperial"), "points": points}

    def _clean_exercise(self, ex: dict, base: dict | None = None, quick: bool = False) -> dict:
        """Check and tidy an exercise from the panel. Tags must come from exercise_schema.MUSCLES
        (aliases are fine). Strength exercises need at least one muscle, except when made in a
        hurry mid-workout (quick): those are flagged so you can finish them in Settings."""
        base = base or {}
        name = (ex.get("name", base.get("name")) or "").strip()
        if not name:
            raise ValidationError("Exercise name is required")
        kind = ex.get("kind", base.get("kind"))
        if kind not in KINDS and kind not in ("distance", None):
            raise ValidationError(f"Unknown exercise type: {kind}")
        kind = normalize_kind(kind)
        muscles, unknown = parse_muscles(ex["muscles"] if "muscles" in ex else base.get("muscles"))
        if unknown:
            raise ValidationError(f"Unknown muscle: {', '.join(unknown)}")
        if kind in STRENGTH_KINDS and not muscles and not quick:
            raise ValidationError("Pick at least one muscle")
        measure = ex.get("measure", base.get("measure"))
        if kind == "cardio" and measure not in (None, "") and measure not in MEASURES:
            raise ValidationError(f"Unknown unit: {measure}")
        tier = ex.get("tier", base.get("tier"))
        group = ex.get("muscle", base.get("muscle"))
        return {
            "name": name,
            "muscle": region_for(muscles, kind, group if group in REGIONS else None),
            "muscles": muscles,
            "equipment": (ex.get("equipment", base.get("equipment")) or "Other").strip() or "Other",
            "kind": kind,
            "measure": normalize_measure(measure or None, kind),
            "tier": int(tier) if tier in (1, 2, 3, 4, "1", "2", "3", "4") else 3,
            "needs_review": kind in STRENGTH_KINDS and not muscles,
        }

    def add_exercise(self, ex: dict) -> dict:
        item = {"id": f"custom_{new_id()}", **self._clean_exercise(ex, quick=True),
                "instructions": [], "demo_url": None, "custom": True}
        self.data["custom_exercises"].append(item)
        self._changed()
        return item

    def update_exercise(self, exercise_id: str, changes: dict) -> dict:
        """Edit one of your custom exercises. For a built-in exercise, only the cardio unit can
        change (kept as your preference, so library updates still apply)."""
        custom = next((e for e in self.data["custom_exercises"] if e["id"] == exercise_id), None)
        if custom:
            custom.update(self._clean_exercise(changes, custom))
            custom.pop("orphaned", None)  # edited: it's yours now, not a stand-in
            self._changed()
            return custom
        ex = self.exercise(exercise_id)
        if not ex:
            raise ValidationError("Exercise not found")
        if set(changes) - {"measure"}:
            raise ValidationError("Built-in exercises can only change their unit")
        if ex.get("kind") != "cardio" or changes.get("measure") not in MEASURES:
            raise ValidationError("Pick a unit for a cardio exercise")
        self.data["exercise_prefs"][exercise_id] = {"measure": changes["measure"]}
        self._changed()
        return self.exercise(exercise_id)

    def _custom(self, exercise_id: str) -> dict:
        ex = next((e for e in self.data["custom_exercises"] if e["id"] == exercise_id), None)
        if not ex:
            raise ValidationError("Only your own exercises can be merged or deleted")
        return ex

    def exercise_usage(self) -> dict:
        """For each of your exercises: how many workouts and templates use it."""
        out = {e["id"]: {"workouts": 0, "templates": 0} for e in self.data["custom_exercises"]}
        for w in self.data["workouts"]:
            for ex_id in {e["exercise_id"] for e in w["exercises"]}:
                if ex_id in out:
                    out[ex_id]["workouts"] += 1
        for t in self.data["templates"]:
            for ex_id in {e["exercise_id"] for e in t["exercises"]}:
                if ex_id in out:
                    out[ex_id]["templates"] += 1
        return out

    def merge_exercise(self, source_id: str, target_id: str) -> dict:
        """Fold one of your exercises into another (built-in or yours): its history, templates
        and current-workout entries move over, then it's deleted. For an import that didn't
        match, or two exercises that are really the same."""
        src = self._custom(source_id)
        if source_id == target_id:
            raise ValidationError("Pick a different exercise to merge into")
        if not self.exercise(target_id):
            raise ValidationError("Exercise to merge into not found")
        moved = 0
        for w in self.data["workouts"]:
            hit = False
            for ex in w["exercises"]:
                if ex["exercise_id"] == source_id:
                    ex["exercise_id"] = target_id
                    hit = True
            if hit:
                moved += 1
                self._summarize(w)
        tpls = 0
        for t in self.data["templates"]:
            for ex in t["exercises"]:
                if ex["exercise_id"] == source_id:
                    ex["exercise_id"] = target_id
                    tpls += 1
        for ex in (self.data["active_workout"] or {}).get("exercises", []):
            if ex["exercise_id"] == source_id:
                ex["exercise_id"] = target_id
        self.data["custom_exercises"].remove(src)
        self._changed()
        return {"workouts": moved, "templates": tpls, "into": target_id}

    def delete_exercise(self, exercise_id: str) -> dict:
        """Delete one of your exercises and its sets everywhere. A workout left with nothing in
        it goes too. Not while it's in the workout you're doing."""
        src = self._custom(exercise_id)
        if any(e["exercise_id"] == exercise_id for e in (self.data["active_workout"] or {}).get("exercises", [])):
            raise ValidationError("It's in the workout you're doing. Remove it there first.")
        touched = removed = 0
        keep = []
        for w in self.data["workouts"]:
            left = [e for e in w["exercises"] if e["exercise_id"] != exercise_id]
            if len(left) == len(w["exercises"]):
                keep.append(w)
                continue
            touched += 1
            if left:
                w["exercises"] = left
                self._summarize(w)
                keep.append(w)
            else:
                removed += 1
        self.data["workouts"] = keep
        for t in self.data["templates"]:
            t["exercises"] = [e for e in t["exercises"] if e["exercise_id"] != exercise_id]
        self.data["custom_exercises"].remove(src)
        self._changed()
        return {"workouts": touched, "workouts_removed": removed}

    def _summarize(self, w: dict) -> None:
        """Recount a finished workout's sets, volume and calories (records found when it was
        logged are kept)."""
        w["summary"] = self.workout_summary(w)
        lib = {e["id"]: e for e in self.exercises()}
        cal = workout_calories(w, lib, self.weight_at(w["started_at"]))
        w["summary"].update({k: v for k, v in cal.items() if k != "by_exercise"})
        w["summary"]["kcal_by_exercise"] = cal["by_exercise"]

    def effective_load(self, ex: dict | None, s: dict, when: str | None = None) -> float | None:
        """What was actually lifted in a set, in kg. Bodyweight moves add your body weight to
        any added weight; assisted machines subtract the help from your body weight (a 180 lb
        person using 50 lb of assistance lifts 130 lb). None when body weight is unknown."""
        kind = (ex or {}).get("kind", "weight_reps")
        w = s.get("weight") or 0
        if kind not in ("bodyweight_reps", "assisted_reps"):
            return w
        bw = self.weight_at(when)
        if not bw:
            return None
        return bw + w if kind == "bodyweight_reps" else max(0.0, bw - w)

    # --------------------------------------------------------------- workouts
    @staticmethod
    def _blank_set(prev: dict | None = None, set_type: str = "working") -> dict:
        return {
            "id": new_id(),
            "type": set_type,
            "weight": prev.get("weight") if prev else None,
            "reps": prev.get("reps") if prev else None,
            "rpe": None,
            "duration_s": prev.get("duration_s") if prev else None,
            "distance_m": prev.get("distance_m") if prev else None,
            "count": prev.get("count") if prev else None,
            "completed": False,
        }

    def start_workout(self, template_id: str | None = None, name: str | None = None) -> dict:
        if self.data["active_workout"]:
            raise ValidationError("A workout is already in progress")
        exercises = []
        if template_id:
            tpl = self._template(template_id)
            if not tpl:
                raise ValidationError("Template not found")
            name = name or tpl["name"]
            for tex in tpl["exercises"]:
                exercises.append({
                    "id": new_id(),
                    "exercise_id": tex["exercise_id"],
                    "notes": "",
                    "rest_s": tex.get("rest_s", self.rest_for(tex["exercise_id"])),
                    "superset": tex.get("superset"),
                    "sets": [self._blank_set(s, s.get("type", "working")) for s in tex["sets"]],
                })
        workout = {
            "id": new_id(),
            "name": name or self._default_workout_name(),
            "template_id": template_id,
            "started_at": self._now().isoformat(),
            "ended_at": None,
            "notes": "",
            "exercises": exercises,
            "rest": None,
        }
        self.data["active_workout"] = workout
        self._changed()
        self._emit("workout_started", workout)
        return workout

    def rest_for(self, exercise_id: str) -> int:
        """Rest time last used for this exercise, else the profile default."""
        for w in sorted(self.data["workouts"], key=lambda w: w["started_at"], reverse=True):
            for ex in w["exercises"]:
                if ex["exercise_id"] == exercise_id and ex.get("rest_s") is not None:
                    return int(ex["rest_s"])
        return int(self.profile.get("rest_default_s") or DEFAULT_REST_S)

    def set_rest(self, ends_at: float | None, total: int | None = None,
                 exercise_id: str | None = None, next_label: str | None = None) -> dict | None:
        """Start, adjust (call again) or clear (ends_at=None) the rest timer."""
        active = self.data["active_workout"]
        if not active:
            raise ValidationError("No workout in progress")
        active["rest"] = None if ends_at is None else {
            "ends_at": float(ends_at), "total": int(total or 0), "exercise_id": exercise_id,
            "next": next_label,
        }
        self._changed()
        self._emit("rest", {"workout": active, "rest": active["rest"]})
        return active["rest"]

    def _default_workout_name(self) -> str:
        h = self._now().hour
        part = "Morning" if h < 12 else "Afternoon" if h < 17 else "Evening"
        return f"{part} Workout"

    def update_active_workout(self, workout: dict) -> dict:
        active = self.data["active_workout"]
        if not active or active["id"] != workout.get("id"):
            raise ValidationError("No matching workout in progress")
        self._validate_workout(workout)
        # Never let the client move the start time silently; rest is managed by set_rest
        workout["started_at"] = workout.get("started_at") or active["started_at"]
        workout["rest"] = active.get("rest")
        self.data["active_workout"] = workout
        self._changed()
        return workout

    def _validate_workout(self, workout: dict) -> None:
        for ex in workout.get("exercises", []):
            if not ex.get("exercise_id"):
                raise ValidationError("Exercise id missing")
            for s in ex.get("sets", []):
                if s.get("type", "working") not in SET_TYPES:
                    raise ValidationError(f"Set type must be one of {SET_TYPES}")
                rpe = s.get("rpe")
                if rpe not in (None, "") and not (1 <= float(rpe) <= 10):
                    raise ValidationError("RPE must be between 1 and 10")

    def finish_workout(self) -> dict:
        active = self.data["active_workout"]
        if not active:
            raise ValidationError("No workout in progress")
        workout = copy.deepcopy(active)
        workout.pop("rest", None)
        workout["ended_at"] = self._now().isoformat()
        # Drop incomplete sets and exercises left empty
        for ex in workout["exercises"]:
            ex["sets"] = [s for s in ex["sets"] if s.get("completed")]
            for s in ex["sets"]:
                for k in ("typed", "autofill", "autofill_w"):  # panel-only editing hints
                    s.pop(k, None)
        workout["exercises"] = [e for e in workout["exercises"] if e["sets"]]
        workout["prs"] = self._detect_prs(workout)
        workout["summary"] = self.workout_summary(workout)
        lib = {e["id"]: e for e in self.exercises()}
        cal = workout_calories(workout, lib, self.weight_at(workout["started_at"]))
        workout["summary"].update({k: v for k, v in cal.items() if k != "by_exercise"})
        workout["summary"]["kcal_by_exercise"] = cal["by_exercise"]
        self.data["workouts"].append(workout)
        self.data["active_workout"] = None
        self._changed()
        self._emit("workout_ended", workout)
        # Which workout this was, all time (imports included). Not stored: deleting an
        # older workout would make a stored number wrong.
        return {**workout, "number": len(self.data["workouts"])}

    def discard_workout(self) -> None:
        self.data["active_workout"] = None
        self._changed()
        self._emit("workout_ended", None)

    def mark_saved_to_health(self, workout_id: str | None = None) -> dict | None:
        """Flag a workout as logged in Apple Health (default: newest one not yet flagged)."""
        items = sorted(self.data["workouts"], key=lambda w: w["started_at"], reverse=True)
        w = next((x for x in items if x["id"] == workout_id), None) if workout_id else \
            next((x for x in items if not x.get("apple_health_saved")), None)
        if w:
            w["apple_health_saved"] = True
            self._changed()
        return w

    def import_workouts(self, parsed: dict, dry_run: bool = True) -> dict:
        """Add workouts from an importer (e.g. strong_import). Safe to run twice: known ids are skipped."""
        known = {w["id"] for w in self.data["workouts"]}
        new = [w for w in parsed["workouts"] if w["id"] not in known]
        unmatched = [m for m in parsed["matches"] if not m["exercise_id"]]
        result = {
            "workouts_in_file": len(parsed["workouts"]),
            "new_workouts": len(new),
            "already_imported": len(parsed["workouts"]) - len(new),
            "sets": sum(len(e["sets"]) for w in new for e in w["exercises"]),
            "first": new[0]["started_at"] if new else None,
            "last": new[-1]["started_at"] if new else None,
            "matches": parsed["matches"],
            "skipped_empty_sets": parsed.get("skipped_empty_sets", 0),
            "new_custom_exercises": [m["strong"] for m in unmatched],
            "dry_run": dry_run,
        }
        if dry_run or not new:
            return result

        # Exercises the library couldn't match become custom exercises (named as in Strong).
        have = {e["id"] for e in self.exercises()}
        names = {m.get("custom_id"): m["strong"] for m in unmatched}
        for w in new:
            for ex in w["exercises"]:
                if ex["exercise_id"] not in have:
                    name = names.get(ex["exercise_id"], ex["exercise_id"])
                    # Strong doesn't say which muscles; the panel asks you to tag these.
                    self.data["custom_exercises"].append(migrate_custom({
                        "id": ex["exercise_id"], "name": name, "muscle": "Other", "equipment": "Other",
                        "kind": "weight_reps", "tier": 3, "instructions": [], "demo_url": None, "custom": True,
                    }))
                    have.add(ex["exercise_id"])

        # Chronological so PRs are judged against what came before each workout.
        lib = {e["id"]: e for e in self.exercises()}
        everything = sorted(self.data["workouts"] + new, key=lambda w: w["started_at"])
        new_ids = {w["id"] for w in new}
        for i, w in enumerate(everything):
            if w["id"] not in new_ids:
                continue
            w["prs"] = self._new_prs(self._best_by_exercise(everything[:i]), self._best_by_exercise([w]))
            w["summary"] = self.workout_summary(w)
            cal = workout_calories(w, lib, self.weight_at(w["started_at"]))
            w["summary"].update({k: v for k, v in cal.items() if k != "by_exercise"})
            w["summary"]["kcal_by_exercise"] = cal["by_exercise"]
        self.data["workouts"].extend(new)
        self._changed()
        return result

    def delete_imported(self, source: str = "strong") -> int:
        before = len(self.data["workouts"])
        self.data["workouts"] = [w for w in self.data["workouts"] if w.get("source") != source]
        self._changed()
        return before - len(self.data["workouts"])

    def delete_workout(self, workout_id: str) -> None:
        self.data["workouts"] = [w for w in self.data["workouts"] if w["id"] != workout_id]
        self._changed()

    def workout(self, workout_id: str) -> dict | None:
        return next((w for w in self.data["workouts"] if w["id"] == workout_id), None)

    def workout_list(self, offset: int = 0, limit: int = 30) -> dict:
        items = sorted(self.data["workouts"], key=lambda w: w["started_at"], reverse=True)
        page = items[offset: offset + limit]
        # Older workouts (before the calorie engine) get their numbers worked out for display.
        out = []
        for w in page:
            if "kcal_active" not in (w.get("summary") or {}):
                w = {**w, "summary": {**(w.get("summary") or {}), **self.workout_kcal(w)}}
            out.append(w)
        return {"total": len(items), "items": out}

    def workout_summary(self, workout: dict) -> dict:
        """Sets and volume (counting body weight for bodyweight and assisted moves)."""
        volume = 0.0
        sets = 0
        for ex in workout["exercises"]:
            info = self.exercise(ex["exercise_id"])
            for s in ex["sets"]:
                if s.get("type") in WORK_SET_TYPES:
                    sets += 1
                    volume += (self.effective_load(info, s, workout["started_at"]) or 0) * (s.get("reps") or 0)
        duration = None
        if workout.get("ended_at"):
            duration = int((datetime.fromisoformat(workout["ended_at"])
                            - datetime.fromisoformat(workout["started_at"])).total_seconds())
        return {"volume_kg": round(volume, 1), "sets": sets,
                "exercises": len(workout["exercises"]), "duration_s": duration}

    def workouts_since(self, days: int) -> int:
        cutoff = (self._now() - timedelta(days=days)).isoformat()
        return sum(1 for w in self.data["workouts"] if w["started_at"] >= cutoff)

    # ---------------------------------------------------------------- records
    def _best_by_exercise(self, workouts: list[dict]) -> dict[str, dict]:
        best: dict[str, dict] = {}
        lib = {e["id"]: e for e in self.exercises()}
        for w in workouts:
            for ex in w["exercises"]:
                info = lib.get(ex["exercise_id"])
                assisted = (info or {}).get("kind") == "assisted_reps"
                b = best.setdefault(ex["exercise_id"], {
                    "max_weight": None, "max_e1rm": None, "max_reps": None,
                    "max_volume_set": None, "max_duration_s": None, "max_distance_m": None,
                    "max_count": None, "min_assist": None,
                })
                for s in ex["sets"]:
                    if s.get("type") not in COUNTED_SET_TYPES:
                        continue
                    wt, reps = s.get("weight") or 0, s.get("reps") or 0
                    ctx = {"workout_id": w["id"], "date": w["started_at"], "weight": wt, "reps": reps}

                    def bump(key: str, value: float, lower: bool = False) -> None:
                        if value is None or (not value and not lower):
                            return
                        if b[key] is None or (value < b[key]["value"] if lower else value > b[key]["value"]):
                            b[key] = {**ctx, "value": round(value, 2)}

                    if assisted:
                        # Less help is the record; e1RM and best set use what you really lifted.
                        load = self.effective_load(info, s, w["started_at"]) or 0
                        if reps and s.get("weight") is not None:
                            bump("min_assist", wt, lower=True)
                        bump("max_e1rm", estimated_1rm(load, reps))
                        bump("max_volume_set", load * reps)
                    else:
                        bump("max_weight", wt)
                        bump("max_e1rm", estimated_1rm(wt, reps))
                        bump("max_volume_set", wt * reps)
                    bump("max_reps", reps)
                    bump("max_duration_s", s.get("duration_s") or 0)
                    bump("max_distance_m", s.get("distance_m") or 0)
                    bump("max_count", s.get("count") or 0)
        return best

    PR_KEYS = ("max_weight", "max_e1rm", "max_reps", "max_volume_set", "max_count", "min_assist")

    def _new_prs(self, before: dict, now: dict) -> list[dict]:
        prs = []
        for ex_id, rec in now.items():
            prev = before.get(ex_id)
            if not prev:
                continue  # first time doing an exercise isn't a PR
            for key in self.PR_KEYS:
                lower = key == "min_assist"
                if rec.get(key) and (prev.get(key) is None
                                     or (rec[key]["value"] < prev[key]["value"] if lower else rec[key]["value"] > prev[key]["value"])):
                    prs.append({"exercise_id": ex_id, "kind": key, "value": rec[key]["value"]})
        return prs

    def records(self) -> list[dict]:
        out = []
        for ex_id, rec in self._best_by_exercise(self.data["workouts"]).items():
            ex = self.exercise(ex_id) or {"id": ex_id, "name": ex_id}
            out.append({"exercise": ex, **rec})
        out.sort(key=lambda r: r["exercise"]["name"])
        return out

    def _detect_prs(self, workout: dict) -> list[dict]:
        return self._new_prs(self._best_by_exercise(self.data["workouts"]), self._best_by_exercise([workout]))

    def muscles_worked(self, days: int | None = None) -> dict:
        """Hard sets per muscle, for the body heat map. By default this week (Monday on, like
        the weekly workout graph); with days, the last N days. Every muscle tagged on an
        exercise gets one set per hard working set: warm-ups never count, and neither do sets
        rated below effort 7. Includes sets already ticked off in a workout that's still going.

        level: 0 untouched · 1 = 1-3 sets · 2 = 4-6 · 3 = 7-9 · 4 = 10 or more (fully worked)."""
        today = self._now().date()
        start = today - timedelta(days=days - 1) if days else today - timedelta(days=today.weekday())
        lib = {e["id"]: e for e in self.exercises()}
        workouts = [w for w in self.data["workouts"] if w["started_at"][:10] >= start.isoformat()]
        if self.data["active_workout"]:
            workouts.append(self.data["active_workout"])
        sets = {m: 0 for m in MUSCLES}
        by_ex: dict[str, dict[str, int]] = {m: {} for m in MUSCLES}
        for w in workouts:
            for ex in w["exercises"]:
                info = lib.get(ex["exercise_id"]) or {}
                n = sum(1 for x in ex["sets"] if x.get("type") in WORK_SET_TYPES and x.get("completed", True)
                        and (x.get("type") == "failure" or x.get("rpe") in (None, "") or float(x["rpe"]) >= HARD_SET_RPE))
                for m in info.get("muscles") or []:
                    if m in sets and n:
                        sets[m] += n
                        by_ex[m][info.get("name", ex["exercise_id"])] = by_ex[m].get(info.get("name", ex["exercise_id"]), 0) + n

        def level(n: int) -> int:
            return sum(1 for t in MUSCLE_LEVELS if n >= t)

        return {
            "start": start.isoformat(),
            "muscles": [{"id": m, "label": MUSCLES[m]["label"], "view": MUSCLES[m]["view"], "sets": sets[m],
                         "level": level(sets[m]),
                         "exercises": [{"name": k, "sets": v} for k, v in sorted(by_ex[m].items(), key=lambda kv: -kv[1])]}
                        for m in MUSCLES],
            "levels": list(MUSCLE_LEVELS),
            "untagged": sorted({(lib.get(ex["exercise_id"]) or {}).get("name", ex["exercise_id"])
                                for w in workouts for ex in w["exercises"]
                                if not (lib.get(ex["exercise_id"]) or {}).get("muscles")
                                and (lib.get(ex["exercise_id"]) or {}).get("kind", "weight_reps") in STRENGTH_KINDS}),
        }

    def last_info(self, exercise_id: str) -> dict:
        sets = self.last_performance(exercise_id)
        return {"sets": sets, "rest_s": self.rest_for(exercise_id), "suggest": self.progression(exercise_id, sets),
                "note": self.last_note(exercise_id)}

    def workout_weeks(self, weeks: int = 6) -> dict:
        """Workouts per week (Monday to Sunday) for the last `weeks` weeks, this week last,
        plus the all-time total and the weekly goal."""
        today = self._now().date()
        monday = today - timedelta(days=today.weekday())
        starts = [monday - timedelta(weeks=i) for i in range(weeks - 1, -1, -1)]
        counts = {s.isoformat(): 0 for s in starts}
        for w in self.data["workouts"]:
            d = date.fromisoformat(w["started_at"][:10])
            key = (d - timedelta(days=d.weekday())).isoformat()
            if key in counts:
                counts[key] += 1
        p = self.profile
        target = p.get("workouts_per_week")
        if target in (None, ""):
            target = p.get("lifting_days")
        first = min((w["started_at"] for w in self.data["workouts"]), default=None)
        return {
            "weeks": [{"start": s.isoformat(), "count": counts[s.isoformat()], "current": s == monday} for s in starts],
            "target": float(target) if target not in (None, "") else None,
            "total": len(self.data["workouts"]), "first": first,
        }

    def last_note(self, exercise_id: str) -> dict | None:
        """The most recent note you left on this exercise, and when."""
        for w in sorted(self.data["workouts"], key=lambda w: w["started_at"], reverse=True):
            for ex in w["exercises"]:
                if ex["exercise_id"] == exercise_id and (ex.get("notes") or "").strip():
                    return {"text": ex["notes"].strip(), "date": w["started_at"]}
        return None

    def progression(self, exercise_id: str, sets: list[dict] | None = None) -> dict | None:
        """Progressive overload: if every rated working set last time felt easy (effort 7 or
        lower, 3+ reps left), suggest the next step for this session.

        Compound lifts (library tier 1-3, or no tier): +5% weight, rounded to 5 lb / 2.5 kg and
        always at least one step. Isolation (tier 4): same weight, 5% more reps (at least +1).
        Assisted machines: 5% less assistance. Bodyweight moves: +1 rep.
        Returns per-set targets for the working sets, in the order they were done last time."""
        sets = self.last_performance(exercise_id) if sets is None else sets
        ex = self.exercise(exercise_id) or {}
        kind = ex.get("kind", "weight_reps")
        if kind not in STRENGTH_KINDS:
            return None
        work = [s for s in sets if s.get("type") == "working" and (s.get("reps") or s.get("weight"))]
        rated = [s for s in work if s.get("rpe") is not None]
        if not work or any(s.get("type") == "failure" for s in sets):
            return None
        if len(rated) < min(2, len(work)) or any(s["rpe"] > PROGRESS_MAX_RPE for s in rated):
            return None
        imperial = self.profile.get("units") != "metric"
        step_kg = PROGRESS_STEP_LB / LB_PER_KG if imperial else PROGRESS_STEP_KG
        to_disp = (lambda kg: kg * LB_PER_KG) if imperial else (lambda kg: kg)
        step = PROGRESS_STEP_LB if imperial else PROGRESS_STEP_KG

        def from_disp(v: float) -> float:
            return round(v / LB_PER_KG, 3) if imperial else round(v, 2)

        name = f'{exercise_id} {ex.get("name", "")}'.lower()
        if kind == "bodyweight_reps":
            mode = "reps"
        elif kind == "assisted_reps" or "assisted" in name:
            mode = "assist"
        elif ex.get("tier") == 4:
            mode = "reps"
        else:
            mode = "weight"

        def more_reps(r: int | None) -> int | None:
            return None if not r else max(r + 1, math.ceil(r * (1 + PROGRESS_PCT)))

        targets = []
        for s in work:
            w, r = s.get("weight"), s.get("reps")
            if mode == "weight" and w:
                d = to_disp(w)
                nd = max(round(d * (1 + PROGRESS_PCT) / step) * step, d + step)
                targets.append({"weight": from_disp(nd), "reps": r})
            elif mode == "assist" and w:
                d = to_disp(w)
                nd = max(0.0, min(round(d * (1 - PROGRESS_PCT) / step) * step, d - step))
                targets.append({"weight": from_disp(nd), "reps": r})
            else:
                targets.append({"weight": w, "reps": more_reps(r)})
        top = max(range(len(work)), key=lambda i: ((work[i].get("weight") or 0), (work[i].get("reps") or 0)))
        return {"mode": mode, "max_rpe": max(s["rpe"] for s in rated), "targets": targets,
                "from": {"weight": work[top].get("weight"), "reps": work[top].get("reps")},
                "to": targets[top]}

    def last_performance(self, exercise_id: str) -> list[dict]:
        """Sets from the most recent finished workout containing this exercise."""
        for w in sorted(self.data["workouts"], key=lambda w: w["started_at"], reverse=True):
            for ex in w["exercises"]:
                if ex["exercise_id"] == exercise_id:
                    return ex["sets"]
        return []

    def exercise_history(self, exercise_id: str, limit: int = 50) -> list[dict]:
        out = []
        for w in sorted(self.data["workouts"], key=lambda w: w["started_at"], reverse=True):
            for ex in w["exercises"]:
                if ex["exercise_id"] == exercise_id:
                    counted = [s for s in ex["sets"] if s.get("type") in COUNTED_SET_TYPES]
                    out.append({
                        "workout_id": w["id"], "date": w["started_at"], "sets": ex["sets"],
                        "best_e1rm": round(max((estimated_1rm(s.get("weight") or 0, s.get("reps") or 0)
                                                for s in counted), default=0), 1),
                    })
            if len(out) >= limit:
                break
        return out

    # -------------------------------------------------------------- templates
    def save_template(self, tpl: dict) -> dict:
        name = (tpl.get("name") or "").strip()
        if not name:
            raise ValidationError("Template name is required")
        item = {
            "id": tpl.get("id") or new_id(),
            "name": name,
            "notes": tpl.get("notes") or "",
            "exercises": [
                {"exercise_id": e["exercise_id"],
                 "rest_s": e.get("rest_s"),
                 "superset": e.get("superset"),
                 "sets": [{"type": s.get("type", "working"), "reps": s.get("reps"),
                           "weight": s.get("weight")} for s in e.get("sets", [])]}
                for e in tpl.get("exercises", [])
            ],
            "program": " ".join(str(tpl.get("program") or "").split()) or None,
        }
        # Edit in place so a template keeps its spot (programs use this order for ties).
        idx = next((i for i, t in enumerate(self.data["templates"]) if t["id"] == item["id"]), None)
        if idx is None:
            self.data["templates"].append(item)
        else:
            self.data["templates"][idx] = item
        self._changed()
        return item

    # --------------------------------------------------------------- programs
    def programs(self) -> list[str]:
        """Program names in use, A–Z (case-insensitive; the first spelling wins)."""
        seen: dict[str, str] = {}
        for t in self.data["templates"]:
            if t.get("program"):
                seen.setdefault(t["program"].lower(), t["program"])
        return sorted(seen.values(), key=str.lower)

    def _template(self, template_id: str) -> dict | None:
        """One of your templates, or a template from a built-in program."""
        tpl = next((t for t in self.data["templates"] if t["id"] == template_id), None)
        if tpl is None and str(template_id).startswith("builtin:"):
            tpl = next((t for p in self._builtin_programs() for t in p["templates"] if t["id"] == template_id), None)
        return tpl

    def builtin_programs(self) -> list[dict]:
        """Built-in programs for the picker (without their full templates)."""
        return [{"key": p["key"], "name": p["name"], "description": p["description"],
                 "templates": [t["name"] for t in p["templates"]]} for p in self._builtin_programs()]

    def next_in_program(self) -> dict:
        """Which template "Start workout" should open for the active program: the one done
        least recently (never done comes first, in the program's order), so a program's
        templates come round evenly. The active program is either one of your program
        names or "builtin:<id>" for a program shipped with the integration."""
        prog = self.profile.get("active_program")
        label = prog
        if prog and prog.startswith("builtin:"):
            bp = next((p for p in self._builtin_programs() if p["key"] == prog), None)
            tpls = list(bp["templates"]) if bp else []
            label = bp["name"] if bp else None
        else:
            tpls = [t for t in self.data["templates"] if prog and (t.get("program") or "").lower() == prog.lower()]
        out = {"active": label if tpls else None, "active_key": prog if tpls else None,
               "builtin": bool(prog and prog.startswith("builtin:") and tpls),
               "programs": self.programs(), "builtin_programs": self.builtin_programs(),
               "next": None, "last_done": None, "count": len(tpls)}
        if not tpls:
            return out
        last: dict[str, str] = {}
        done = list(self.data["workouts"])
        if self.data.get("active_workout"):
            done.append(self.data["active_workout"])
        for w in done:
            # Started from the template, or (imported / older workouts) has the same name.
            for t in tpls:
                if w.get("template_id") == t["id"] or (not w.get("template_id") and (w.get("name") or "").strip().lower() == t["name"].lower()):
                    if w["started_at"] > last.get(t["id"], ""):
                        last[t["id"]] = w["started_at"]
        nxt = min(enumerate(tpls), key=lambda it: (last.get(it[1]["id"], ""), it[0]))[1]
        out.update(next=nxt, last_done=last.get(nxt["id"]))
        return out

    def template_from_workout(self, workout_id: str, name: str | None = None) -> dict:
        w = self.workout(workout_id)
        if not w:
            raise ValidationError("Workout not found")
        return self.save_template({"name": name or w["name"], "exercises": w["exercises"]})

    def delete_template(self, template_id: str) -> None:
        self.data["templates"] = [t for t in self.data["templates"] if t["id"] != template_id]
        self._changed()
