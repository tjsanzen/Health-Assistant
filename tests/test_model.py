"""Unit tests for the pure-python parts (no Home Assistant needed).

Run from the repo root:  python3 -m pytest tests   (or: python3 tests/test_model.py)
"""
from __future__ import annotations

import importlib.util
import os
import sys
import types
from datetime import datetime, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PKG_DIR = os.path.join(ROOT, "custom_components", "health_assistant")

# Load the modules without executing the HA-dependent package __init__.
pkg = types.ModuleType("ha_pkg")
pkg.__path__ = [PKG_DIR]
sys.modules["ha_pkg"] = pkg
for mod in ("const", "calculations", "exercise_schema", "library", "model", "strong_import", "programs"):
    spec = importlib.util.spec_from_file_location(f"ha_pkg.{mod}", os.path.join(PKG_DIR, f"{mod}.py"))
    m = importlib.util.module_from_spec(spec)
    sys.modules[f"ha_pkg.{mod}"] = m
    spec.loader.exec_module(m)

calc = sys.modules["ha_pkg.calculations"]
# Tests run against a fixed copy of the exercise library, so editing the real
# data/exercises/exercises.json (renaming ids, re-tagging) doesn't break them.
FIXTURE_LIB = os.path.join(ROOT, "tests", "fixtures", "exercises.json")
model_mod = sys.modules["ha_pkg.model"]
library_mod = sys.modules["ha_pkg.library"]


class Clock:
    def __init__(self):
        self.t = datetime(2026, 11, 9, 18, 0)

    def __call__(self):
        return self.t


def fixture_lib():
    return library_mod.ExerciseLibrary(FIXTURE_LIB, os.path.join(PKG_DIR, "data", "demos"))


def make():
    clock = Clock()
    data = model_mod.empty_data({
        "name": "Test", "units": "imperial", "sex": "male", "age": 30, "age_recorded": "2026-11-09",
        "height_cm": 180, "target_weight_kg": 75, "daily_steps": 8000, "lifting_days": 3,
        "goal_rate_kg_week": 0.25,
    })
    saves = []
    events = []
    m = model_mod.HealthModel(data, lambda: saves.append(1), clock,
                              library=fixture_lib().all,
                              emit=lambda ev, p: events.append(ev))
    m.events = events
    m.add_vital("weight", {"value": 80})
    return m, clock, saves


def test_mifflin_and_katch():
    assert round(calc.mifflin_st_jeor(80, 180, 30, "male")) == 1780
    assert round(calc.mifflin_st_jeor(60, 165, 30, "female")) == 1320
    assert round(calc.katch_mcardle(80, 20)) == round(370 + 21.6 * 64)


def test_energy_uses_katch_when_body_fat_known():
    m, _, _ = make()
    assert m.energy()["formula"] == "Mifflin-St Jeor"
    m.add_vital("body_fat", {"value": 18})
    e = m.energy()
    assert e["formula"] == "Katch-McArdle"
    assert e["goal"] == "lose"
    assert e["target"] < e["maintenance"]
    assert 1.2 < e["activity_multiplier"] < 1.7


def test_target_floor():
    e = calc.calculate_energy(weight_kg=50, height_cm=150, age=60, sex="female", body_fat_pct=None,
                              daily_steps=0, lifting_days=0, target_weight_kg=40, goal_rate_kg_week=1)
    assert e.target == 1200 and e.target_floored


def test_food_day_totals():
    m, _, _ = make()
    m.add_food({"name": "Egg", "meal": "breakfast", "kcal": 72, "protein": 6.3, "fat": 4.8, "carbs": 0.4,
                "per_100g": {"kcal": 143}, "food_id": "x"})
    m.add_food({"name": "Rice", "meal": "lunch", "kcal": 200, "protein": 4, "fat": 0.4, "carbs": 44})
    day = m.food_day()
    assert day["totals"]["kcal"] == 272
    assert day["remaining"] == round(day["target"] - 272, 1)
    assert len(m.data["recent_foods"]) == 1  # only foods with nutrient basis are remembered


def test_workout_flow_records_and_prs():
    m, clock, _ = make()
    w = m.start_workout(name="Push")
    w["exercises"].append({"id": "a", "exercise_id": "bench_press", "notes": "", "sets": [
        {"id": "1", "type": "warmup", "weight": 40, "reps": 10, "completed": True},
        {"id": "2", "type": "working", "weight": 80, "reps": 5, "rpe": 8, "completed": True},
        {"id": "3", "type": "working", "weight": 80, "reps": 5, "completed": False},
    ]})
    m.update_active_workout(w)
    clock.t += timedelta(minutes=45)
    done = m.finish_workout()
    assert len(done["exercises"][0]["sets"]) == 2  # incomplete set dropped
    assert done["summary"]["sets"] == 1  # warm-up not counted
    assert done["summary"]["duration_s"] == 2700
    assert done["prs"] == []  # first time isn't a PR

    clock.t += timedelta(days=2)
    w2 = m.start_workout()
    w2["exercises"].append({"id": "b", "exercise_id": "bench_press", "sets": [
        {"id": "1", "type": "working", "weight": 85, "reps": 5, "completed": True}]})
    m.update_active_workout(w2)
    done2 = m.finish_workout()
    kinds = {p["kind"] for p in done2["prs"]}
    assert {"max_weight", "max_e1rm", "max_volume_set"} <= kinds

    rec = m.records()[0]
    assert rec["max_weight"]["value"] == 85
    assert m.last_performance("bench_press")[0]["weight"] == 85
    assert m.workouts_since(7) == 2


def test_template_roundtrip():
    m, _, _ = make()
    t = m.save_template({"name": "Legs", "exercises": [{"exercise_id": "squat", "sets": [
        {"type": "warmup", "reps": 10}, {"type": "working", "reps": 5, "weight": 100}]}]})
    w = m.start_workout(template_id=t["id"])
    assert w["name"] == "Legs"
    assert [s["type"] for s in w["exercises"][0]["sets"]] == ["warmup", "working"]
    assert w["exercises"][0]["sets"][1]["weight"] == 100


def test_validation():
    m, _, _ = make()
    for bad in (lambda: m.add_vital("blood_pressure", {"systolic": 120}),
                lambda: m.add_food({"name": ""}),
                lambda: m.add_food({"name": "x", "meal": "brunch"})):
        try:
            bad()
        except model_mod.ValidationError:
            continue
        raise AssertionError("expected ValidationError")


def test_library_loads_json_and_demo(tmp_path=None):
    import json, tempfile
    d = tempfile.mkdtemp()
    os.makedirs(os.path.join(d, "demos"))
    path = os.path.join(d, "exercises.json")
    with open(path, "w") as fh:
        json.dump({"lateral_raise_cable": {"name": "Lateral Raise (Cable)", "instructions": "One step"},
                   "broken": {"muscle": "x"}}, fh)
    lib = library_mod.ExerciseLibrary(path, os.path.join(d, "demos"), "/static/demos")
    items = lib.all()
    assert [e["id"] for e in items] == ["lateral_raise_cable"]
    assert items[0]["instructions"] == ["One step"] and items[0]["demo_url"] is None
    open(os.path.join(d, "demos", "lateral_raise_cable.gif"), "wb").close()
    os.utime(os.path.join(d, "demos"), (1, 2))  # make sure the folder change is noticed
    assert lib.all()[0]["demo_url"] == "/static/demos/lateral_raise_cable.gif"


def test_bundled_library():
    """The real exercises.json: it loads, ids look right, every tag is known, strength
    exercises are tagged, and the Strong table and built-in programs only use real ids."""
    lib = library_mod.ExerciseLibrary().all()
    ids = {e["id"] for e in lib}
    assert len(lib) > 20
    for e in lib:
        assert e["id"] == e["id"].lower() and " " not in e["id"], e["id"]
        assert set(e["muscles"]) <= set(schema_mod.MUSCLES), e["id"]
        if e["kind"] in schema_mod.STRENGTH_KINDS:
            assert e["muscles"], e["id"]
    assert set(sys.modules["ha_pkg.strong_import"].STRONG_MAP.values()) <= ids
    import glob, json as _json
    for f in glob.glob(os.path.join(PKG_DIR, "data", "programs", "[!_]*.json")):
        for t in _json.load(open(f))["templates"]:
            for x in t["exercises"]:
                assert x["exercise_id"] in ids, (os.path.basename(f), x["exercise_id"])


def test_manual_targets():
    m, _, _ = make()
    auto = m.energy()["target"]
    m.update_profile({"calorie_target_override": 2000})
    e = m.energy()
    assert e["target"] == 2000 and e["target_manual"] and e["target_auto"] == auto
    assert abs(e["protein_g"] * 4 + e["fat_g"] * 9 + e["carbs_g"] * 4 - 2000) < 5
    m.update_profile({"protein_override_g": 180})
    e = m.energy()
    assert e["protein_g"] == 180 and abs(e["protein_g"] * 4 + e["fat_g"] * 9 + e["carbs_g"] * 4 - 2000) < 5
    m.update_profile({"calorie_target_override": None, "protein_override_g": ""})
    assert not m.energy()["target_manual"] and m.energy()["target"] == auto


def test_food_stats():
    m, clock, _ = make()
    for back, kcal in ((1, 2000), (2, 2200), (3, 1800), (20, 3000)):
        clock.t = datetime(2026, 11, 9, 12) - timedelta(days=back)
        m.add_food({"name": "x", "kcal": kcal, "protein": 100})
    clock.t = datetime(2026, 11, 9, 12)
    m.add_food({"name": "today", "kcal": 500})
    st = m.food_stats()
    assert st["d7"]["days_logged"] == 3 and st["d7"]["avg"]["kcal"] == 2000
    assert st["d30"]["days_logged"] == 4 and st["all"]["avg"]["kcal"] == 2250
    assert st["streak"] == 4  # today + 3 days back
    assert len(st["series"]) == 14 and st["series"][-1]["kcal"] == 500


def test_fat_burned_this_week():
    m, clock, _ = make()  # 80 kg -> 75 kg target: a deficit
    maint = m.energy()["maintenance"]
    for back in range(1, 5):  # 4 logged days: not enough yet
        clock.t = datetime(2026, 11, 9, 12) - timedelta(days=back)
        m.add_food({"name": "x", "kcal": round(maint) - 500})
    clock.t = datetime(2026, 11, 9, 12)
    st = m.food_stats()
    assert st["maintenance"] == round(maint)
    assert st["fat_week"]["days_logged"] == 4 and not st["fat_week"]["show"]
    clock.t = datetime(2026, 11, 4, 12)
    m.add_food({"name": "x", "kcal": round(maint) - 500})
    clock.t = datetime(2026, 11, 9, 12)
    fw = m.food_stats()["fat_week"]
    assert fw["show"] and abs(fw["deficit_kcal"] - 2500) <= 5
    assert abs(fw["lb_low"] - 2500 / 3752) < 0.01 and abs(fw["lb_high"] - 2500 / 3436) < 0.01
    m.update_profile({"target_weight_kg": 80})  # maintain: no estimate
    assert m.food_stats()["fat_week"] is None


def test_rest_timer_and_events():
    m, clock, _ = make()
    m.update_profile({"rest_default_s": 90})
    w = m.start_workout()
    assert m.rest_for("squat") == 90
    w["exercises"].append({"id": "a", "exercise_id": "squat", "rest_s": 150, "superset": None, "sets": [
        {"id": "1", "type": "working", "weight": 100, "reps": 5, "completed": True}]})
    m.update_active_workout(w)
    m.set_rest(1000.0, 150, "squat")
    import copy
    w2 = copy.deepcopy(m.data["active_workout"])
    w2["rest"] = None  # the client can't clear rest through a workout update
    m.update_active_workout(w2)
    assert m.data["active_workout"]["rest"]["total"] == 150
    m.finish_workout()
    assert "rest" not in m.data["workouts"][-1]
    assert m.rest_for("squat") == 150 and m.last_info("squat")["rest_s"] == 150
    assert [e for e in m.events if e != "profile_updated"] == ["workout_started", "rest", "workout_ended"]


def test_protein_rule():
    e = calc.calculate_energy(weight_kg=90.72, height_cm=180, age=30, sex="male", body_fat_pct=None,
                              daily_steps=5000, lifting_days=3, target_weight_kg=85, goal_rate_kg_week=0.25)
    assert round(e.protein_g) == 120  # 200 lb × 0.6
    e = calc.calculate_energy(weight_kg=90.72, height_cm=180, age=30, sex="male", body_fat_pct=12,
                              daily_steps=5000, lifting_days=3, target_weight_kg=85, goal_rate_kg_week=0.25)
    assert round(e.protein_g) == 180  # lean: 200 lb × 0.9


def test_lifting_switches_to_logged_workouts_after_two_weeks():
    m, clock, _ = make()
    start = clock.t
    for day in (0, 3, 6, 9):
        clock.t = start + timedelta(days=day)
        w = m.start_workout()
        w["exercises"].append({"id": "a", "exercise_id": "squat", "sets": [{"id": "1", "type": "working", "weight": 100, "reps": 5, "completed": True}]})
        m.update_active_workout(w)
        clock.t += timedelta(minutes=90)
        m.finish_workout()
    clock.t = start + timedelta(days=10)
    assert not m.lifting_tracked()["active"]            # only 10 days in
    clock.t = start + timedelta(days=15)
    lt = m.lifting_tracked()
    assert lt["active"] and abs(lt["hours_per_week"] - 6 / (15 / 7)) < 0.05
    assert m.energy()["lifting"]["active"]
    cal = m.workout_calendar(start.year, start.month)
    assert cal and all(d["count"] >= 1 for d in cal)


def test_calorie_engine_hand_check():
    """One exercise, two timed sets, known rest: check against arithmetic by hand."""
    lib = {"squat": {"id": "squat", "kind": "weight_reps", "tier": 1}}
    w = {"started_at": "2026-11-10T18:00:00", "ended_at": "2026-11-10T18:05:00", "exercises": [{
        "exercise_id": "squat", "rest_s": 120, "sets": [
            {"type": "working", "reps": 10, "rpe": 8, "completed": True, "completed_at": "2026-11-10T18:01:00"},
            {"type": "working", "reps": 10, "rpe": 10, "completed": True, "completed_at": "2026-11-10T18:04:00"},
        ]}]}
    r = calc.workout_calories(w, lib, 100)
    set_s = 10 * calc.SECONDS_PER_REP + calc.SET_SETUP_S          # 50 s per set
    met1, met2 = 8.0 * 1.1, 8.0 * 1.2                            # tier 1, RPE 8 and 10
    rest_met = met1 * calc.REST_FRACTION
    gap = 180 - set_s                                            # within 120 s + 60 s grace
    lead, tail = 60 - set_s, 60
    segs = [(set_s, met1), (set_s, met2), (gap, rest_met), (lead, 2.0), (tail, 2.0)]
    exp = sum(t * m for t, m in segs) / 60 * 100 / 60
    exp_active = sum(t * (m - 1) for t, m in segs) / 60 * 100 / 60
    assert r["timed"] and r["kcal_total"] == round(exp) and r["kcal_active"] == round(exp_active)


def test_calorie_engine_long_break_decays_and_untimed_fallback():
    lib = {"curl": {"id": "curl", "kind": "weight_reps", "tier": 4}, "bench": {"id": "bench", "tier": 2}}
    base = {"started_at": "2026-11-10T18:00:00", "ended_at": "2026-11-10T19:00:00"}
    sets = lambda t1, t2: [{"type": "working", "reps": 10, "completed": True, "completed_at": t1},
                           {"type": "working", "reps": 10, "completed": True, "completed_at": t2}]
    short = calc.workout_calories({**base, "exercises": [{"exercise_id": "curl", "rest_s": 90, "sets": sets("2026-11-10T18:01:00", "2026-11-10T18:03:00")}]}, lib, 80)
    long_ = calc.workout_calories({**base, "exercises": [{"exercise_id": "curl", "rest_s": 90, "sets": sets("2026-11-10T18:01:00", "2026-11-10T18:15:00")}]}, lib, 80)
    assert long_["idle_min"] > 10 and long_["kcal_total"] > short["kcal_total"]
    # A 14-minute break mostly counts at the resting rate: far less than lifting through it.
    assert long_["kcal_active"] - short["kcal_active"] < 15
    # No tick times: falls back to the planned rest, and a heavier tier burns more.
    untimed = {"started_at": "x", "exercises": [{"exercise_id": "bench", "rest_s": 120, "sets": [{"type": "working", "reps": 8, "completed": True}] * 3}]}
    r = calc.workout_calories(untimed, lib, 80)
    assert not r["timed"] and r["rest_min"] == 4.0 and r["kcal_active"] > 0
    assert calc.rpe_multiplier(None, "warmup") == 0.85 and calc.rpe_multiplier(9.5) == 1.2


def test_finished_workout_stores_calories():
    m, clock, _ = make()
    w = m.start_workout()
    t0 = clock.t
    w["exercises"].append({"id": "a", "exercise_id": "squat", "rest_s": 120, "sets": [
        {"id": str(i), "type": "working", "weight": 100, "reps": 5, "rpe": 8, "completed": True,
         "completed_at": (t0 + timedelta(minutes=2 * i + 1)).isoformat()} for i in range(3)]})
    m.update_active_workout(w)
    clock.t += timedelta(minutes=8)
    done = m.finish_workout()
    sm = done["summary"]
    assert sm["timed"] and 0 < sm["kcal_active"] < sm["kcal_total"] and "squat" in sm["kcal_by_exercise"]


STRONG_SAMPLE = """Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE
5/17/24 21:21,Push,46m,Bench Press (Barbell),W,95,10,0,0,,felt good,
5/17/24 21:21,Push,46m,Bench Press (Barbell),1,135,8,0,0,,,8
5/17/24 21:21,Push,46m,Bench Press (Barbell),Rest Timer,0,0,0,150,,,
5/17/24 21:21,Push,46m,Bench Press (Barbell),2,135,8,0,0,,,9
5/17/24 21:21,Push,46m,Hip Abductor (Machine),1,100,12,0,0,,,
5/17/24 21:21,Push,46m,Totally Made Up Move,1,20,10,0,0,,,
5/17/24 21:21,Push,46m,Walking,1,0,0,1,1200,,,
5/17/24 21:21,Push,46m,Chest Dip (Assisted),1,0,0,0,0,,,
5/20/24 18:00,Push,1h 2m,Bench Press (Barbell),1,145,8,0,0,,,
"""


def test_strong_import():
    si = sys.modules["ha_pkg.strong_import"]
    m, _, _ = make()
    # The Strong name table points at the real library's ids, so match against that.
    m._library = library_mod.ExerciseLibrary().all
    parsed = si.parse_strong_csv(STRONG_SAMPLE, m.exercises(), units="imperial")
    assert len(parsed["workouts"]) == 2 and parsed["skipped_empty_sets"] == 1
    w = parsed["workouts"][0]
    bench = w["exercises"][0]
    assert bench["exercise_id"] == "barbell_bench_press" and bench["rest_s"] == 150
    assert [x["type"] for x in bench["sets"]] == ["warmup", "working", "working"]
    assert abs(bench["sets"][1]["weight"] - 135 / 2.2046226218) < 0.01 and bench["sets"][2]["rpe"] == 9
    assert w["exercises"][1]["exercise_id"] == "hip_abductor"
    assert w["exercises"][3]["exercise_id"] == "walking" and round(w["exercises"][3]["sets"][0]["distance_m"]) == 1609
    made_up = next(x for x in parsed["matches"] if x["strong"] == "Totally Made Up Move")
    assert made_up["exercise_id"] is None
    assert w["ended_at"].startswith("2024-05-17T22:07")

    dry = m.import_workouts(parsed, dry_run=True)
    assert dry["new_workouts"] == 2 and not m.data["workouts"]
    res = m.import_workouts(parsed, dry_run=False)
    assert res["new_workouts"] == 2 and len(m.data["workouts"]) == 2
    assert any(e["name"] == "Totally Made Up Move" for e in m.data["custom_exercises"])
    later = sorted(m.data["workouts"], key=lambda x: x["started_at"])[1]
    assert {p["kind"] for p in later["prs"]} >= {"max_weight"}          # 145 beat 135
    assert later["summary"]["kcal_active"] > 0 and not later["summary"]["timed"]
    again = m.import_workouts(si.parse_strong_csv(STRONG_SAMPLE, m.exercises()), dry_run=False)
    assert again["new_workouts"] == 0 and again["already_imported"] == 2
    assert m.delete_imported("strong") == 2 and not m.data["workouts"]


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)


def test_learn_recommendations():
    m, clock, _ = make()
    e = m.energy()
    maint, fiber = round(e["maintenance"]), e["fiber_g"]
    for back in range(1, 6):
        clock.t = datetime(2026, 11, 9, 12) - timedelta(days=back)
        m.add_food({"name": "Pizza", "kcal": maint + 300, "fiber": fiber * 0.5})
        m.add_food({"name": "Apple", "kcal": 95, "fiber": 4})
    clock.t = datetime(2026, 11, 9, 12)
    L = m.learn()
    kinds = {r["kind"] for r in L["recommendations"]}
    assert L["days_logged"] == 5 and {"fiber_low", "kcal_high"} <= kinds  # sample food has no carbs/fat, so those flag too
    assert L["cut_back"]["name"] == "Pizza" and L["cut_back"]["count"] == 5
    m2, clock2, _ = make()
    for back in range(1, 6):
        clock2.t = datetime(2026, 11, 9, 12) - timedelta(days=back)
        m2.add_food({"name": "Salad", "kcal": maint - 900, "fiber": fiber})
    clock2.t = datetime(2026, 11, 9, 12)
    kinds2 = [r["kind"] for r in m2.learn()["recommendations"]]
    assert "kcal_low" in kinds2 and "kcal_high" not in kinds2


def test_custom_food_barcode():
    m, _, _ = make()
    f = m.add_custom_food({"name": "Protein bar", "kcal": 210, "protein": 20, "barcode": "049000028911"})
    assert f["barcode"] == "0049000028911"
    assert m.custom_food_by_barcode("0049000028911")["id"] == f["id"]
    assert m.custom_food_by_barcode("49000028911") is not None  # missing leading zero still matches
    assert m.custom_food_by_barcode("12345678") is None
    try:
        m.add_custom_food({"name": "x", "barcode": "12"})
        raise AssertionError("short barcode accepted")
    except model_mod.ValidationError:
        pass
    m.update_profile({"barcode_scanner": True})
    assert m.profile["barcode_scanner"] is True


def test_exercise_progress():
    m, clock, _ = make()
    clock.t = datetime(2026, 11, 9, 12)
    for back, w in ((60, 80), (20, 85), (5, 90)):
        m.data["workouts"].append({"id": f"w{back}", "name": "Push", "started_at": (clock.t - timedelta(days=back)).isoformat(),
            "exercises": [{"exercise_id": "bench_press", "sets": [
                {"type": "warmup", "weight": 40, "reps": 10}, {"type": "working", "weight": w, "reps": 5},
                {"type": "working", "weight": w - 5, "reps": 8}]}]})
    allp = m.exercise_progress("Bench Press")
    assert allp["exercise"]["id"] == "bench_press" and len(allp["points"]) == 3
    assert allp["points"][0]["weight"] == 80 and allp["points"][-1]["sets"] == 2  # warm-up not counted
    assert len(m.exercise_progress("bench_press", 30)["points"]) == 2
    assert m.exercise_progress("tricep_pushdown_machine")["exercise"]["id"] == "tricep_pushdown"


def test_observed_maintenance():
    m, clock, _ = make()  # 80 kg now -> target 75 kg: goal "lose"
    now = datetime(2026, 11, 9, 12)
    LB = 2.2046226218
    m.data["vitals"] = [v for v in m.data["vitals"] if v["type"] != "weight"]
    for back in range(1, 31):
        clock.t = now - timedelta(days=back)
        m.add_food({"name": "x", "kcal": 2000})
    clock.t = now
    assert m.observed_maintenance() is None  # no weigh-ins yet
    # Weigh-ins every 3 days from 33 days ago to today, falling 0.05 kg a day,
    # with +-0.4 kg of water noise that the trend line should ignore.
    for i, back in enumerate(range(33, -1, -3)):
        noise = (0.4, -0.4, -0.4, 0.4)[i % 4]  # balanced: no tilt of its own
        m.add_vital("weight", {"value": 81.65 - 0.05 * (33 - back) + noise},
                    recorded_at=(now - timedelta(days=back)).isoformat())
    o = m.observed_maintenance()
    burn = 0.05 * LB * 3600            # ~397 kcal a day of deficit if it was all fat
    assert abs(o["maintenance_high"] - (2000 + burn)) <= 25
    assert abs(o["maintenance_low"] - (2000 + burn * 0.75)) <= 25
    assert o["direction"] == "loss" and o["tone"] == "positive" and o["avg_kcal"] == 2000
    assert o["days"] == 33 and o["logged_days"] == 30 and o["weigh_ins"] == 12
    assert abs(o["change_lb"] - (-0.05 * LB * 33)) < 0.3
    m.update_profile({"target_weight_kg": 90})  # now trying to gain: same loss is a check-in
    assert m.observed_maintenance()["tone"] == "checkin"
    m.data["food_log"] = [i for i in m.data["food_log"] if i["date"] != (now - timedelta(days=10)).date().isoformat()]
    assert m.observed_maintenance() is None  # a missed day breaks the 30 in a row
    assert "observed" in m.learn()

def test_learn_carbs_and_fat():
    m, clock, _ = make()
    e = m.energy()
    kcal, carbs = round(e["target"]), e["carbs_g"]
    for back in range(1, 6):  # low carb, high fat week at the calorie target
        clock.t = datetime(2026, 11, 9, 12) - timedelta(days=back)
        m.add_food({"name": "Steak and eggs", "kcal": kcal, "carbs": carbs * 0.3, "fat": kcal * 0.5 / 9, "fiber": e["fiber_g"]})
    clock.t = datetime(2026, 11, 9, 12)
    recs = {r["kind"]: r for r in m.learn()["recommendations"]}
    assert set(recs) == {"carbs_low", "fat_high"}
    assert recs["fat_high"]["pct"] == 50 and recs["carbs_low"]["goal"] == round(carbs)
    m2, clock2, _ = make()
    for back in range(1, 6):  # balanced week: nothing to flag
        clock2.t = datetime(2026, 11, 9, 12) - timedelta(days=back)
        m2.add_food({"name": "Balanced", "kcal": kcal, "carbs": carbs, "fat": kcal * 0.27 / 9, "fiber": e["fiber_g"]})
    clock2.t = datetime(2026, 11, 9, 12)
    assert m2.learn()["recommendations"] == []


def test_water():
    m, clock, _ = make()  # 80 kg = 176.4 lb -> 88 oz baseline
    clock.t = datetime(2026, 11, 9, 12)
    day = "2026-11-09"
    w = m.water_day(day)
    assert w["goal_oz"] == 88 and w["goal_cups"] == 8 and w["cups"] == 0
    assert m.set_water(day, 3)["oz"] == 36
    # 40 min of cardio -> two glasses of sweat (12 oz per started 30 min)
    m.data["workouts"].append({"id": "c1", "name": "Run", "started_at": f"{day}T07:00:00",
        "exercises": [{"exercise_id": "elliptical", "sets": [{"type": "working", "duration_s": 2400}]}]})
    w = m.water_day(day)
    assert w["goal_oz"] == 88 + 24 and [r["kind"] for r in w["reasons"]] == ["base", "cardio"]
    # Strength work alone doesn't add any
    m.data["workouts"].append({"id": "b1", "name": "Push", "started_at": f"{day}T18:00:00",
        "exercises": [{"exercise_id": "bench_press", "sets": [{"type": "working", "weight": 80, "reps": 5}]}]})
    assert m.water_day(day)["goal_oz"] == 112
    # Steps at 150%+ of a 6,000 average: 15,000 steps -> 9,000 extra -> 24 oz
    for back in range(1, 8):
        m.data["steps_log"][(datetime(2026, 11, 9) - timedelta(days=back)).date().isoformat()] = 6000
    m.data["steps_log"][day] = 8000   # 133%: no change
    assert "steps" not in [r["kind"] for r in m.water_day(day)["reasons"]]
    m.data["steps_log"][day] = 15000
    assert m.water_day(day)["goal_oz"] == 112 + 24
    assert m.set_water(day, 0)["oz"] == 0 and day not in m.data["water_log"]
    assert m.food_day(day)["water"]["goal_cups"] == 12


def test_program_cycles_templates():
    m, clock, _ = make()
    ex = [{"exercise_id": "bench_press", "sets": [{"type": "working", "reps": 5}]}]
    push = m.save_template({"name": "Push", "program": "PPL", "exercises": ex})
    pull = m.save_template({"name": "Pull", "program": " ppl ", "exercises": ex})
    legs = m.save_template({"name": "Legs", "program": "PPL", "exercises": ex})
    m.save_template({"name": "Other", "exercises": ex})
    assert m.programs() == ["PPL"]
    assert m.next_in_program()["next"] is None  # no active program yet
    m.update_profile({"active_program": "PPL"})
    order = []
    for day in range(6):
        clock.t = datetime(2026, 11, 1 + day, 9)
        nxt = m.next_in_program()["next"]
        order.append(nxt["name"])
        m.start_workout(nxt["id"])
        m.finish_workout()
    assert order == ["Push", "Pull", "Legs", "Push", "Pull", "Legs"]
    # Skipping ahead manually: doing Legs out of turn makes Push (oldest) next, then Pull
    clock.t = datetime(2026, 11, 8, 9)
    m.start_workout(legs["id"]); m.finish_workout()
    assert m.next_in_program()["next"]["name"] == "Push"
    # Editing a template keeps its place in the cycle order
    m.save_template({**pull, "notes": "edited"})
    assert [t["name"] for t in m.data["templates"]][:3] == ["Push", "Pull", "Legs"]
    m.update_profile({"active_program": "Gone"})
    assert m.next_in_program()["active"] is None


def test_builtin_programs():
    import json, shutil, tempfile
    programs_mod = sys.modules["ha_pkg.programs"]
    lib = fixture_lib().all
    d = tempfile.mkdtemp()
    try:
        shutil.copy(os.path.join(PKG_DIR, "data", "programs", "_example_program.json"), d)
        bp = programs_mod.BuiltinPrograms(lib, d)
        assert bp.all() == []  # files starting with _ are ignored
        ex = json.load(open(os.path.join(d, "_example_program.json")))
        ex["templates"][0]["exercises"].append({"exercise_id": "not_a_real_exercise", "sets": []})
        json.dump(ex, open(os.path.join(d, "full_body.json"), "w"))
        json.dump({"id": "bad id!", "name": "x", "templates": []}, open(os.path.join(d, "broken.json"), "w"))
        progs = bp.all()
        assert [p["key"] for p in progs] == ["builtin:example_full_body"]  # broken file skipped
        tpl = progs[0]["templates"][0]
        assert tpl["id"] == "builtin:example_full_body:a" and len(tpl["exercises"]) == 3  # unknown exercise dropped

        m, clock, _ = make()
        m._builtin_programs = bp.all
        assert m.builtin_programs()[0]["templates"] == ["Full Body A", "Full Body B", "Full Body C"]
        assert m.data["templates"] == []  # never added to your templates
        m.update_profile({"active_program": "builtin:example_full_body"})
        names = []
        for day in range(4):
            clock.t = datetime(2026, 11, 1 + day, 9)
            info = m.next_in_program()
            assert info["active"] == "Full Body, 3 Days (example)" and info["builtin"]
            names.append(info["next"]["name"])
            w = m.start_workout(info["next"]["id"])
            assert w["name"] == info["next"]["name"] and len(w["exercises"]) == 3
            m.finish_workout()
        assert names == ["Full Body A", "Full Body B", "Full Body C", "Full Body A"]
    finally:
        shutil.rmtree(d)


def test_progression_suggestions():
    m, clock, _ = make()  # imperial
    LB = 2.2046226218
    def log(ex_id, sets, day):
        m.data["workouts"].append({"id": f"{ex_id}{day}", "name": "x", "started_at": f"2026-11-{day:02d}T09:00:00",
                                   "exercises": [{"exercise_id": ex_id, "sets": sets}]})
    W = lambda lb: lb / LB
    # Compound, every set easy -> +5% rounded to 5 lb (225 -> 236.25 -> 235)
    log("bench_press", [{"type": "warmup", "weight": W(135), "reps": 10, "rpe": None},
                        {"type": "working", "weight": W(225), "reps": 5, "rpe": 7},
                        {"type": "working", "weight": W(225), "reps": 5, "rpe": 6}], 1)
    g = m.progression("bench_press")
    assert g["mode"] == "weight" and round(g["to"]["weight"] * LB) == 235 and g["to"]["reps"] == 5
    assert len(g["targets"]) == 2  # warm-ups are left alone
    # Small weights still go up by at least one 5 lb step (20 -> 25)
    log("db_bench_press", [{"type": "working", "weight": W(20), "reps": 10, "rpe": 6}] * 2, 1)
    assert round(m.progression("db_bench_press")["to"]["weight"] * LB) == 25
    # Isolation (tier 4): same weight, more reps (12 -> 13)
    log("lateral_raise", [{"type": "working", "weight": W(15), "reps": 12, "rpe": 7}] * 3, 1)
    g = m.progression("lateral_raise")
    assert g["mode"] == "reps" and g["to"]["reps"] == 13 and round(g["to"]["weight"] * LB) == 15
    # One hard set -> no suggestion
    log("squat", [{"type": "working", "weight": W(185), "reps": 5, "rpe": 7},
                  {"type": "working", "weight": W(185), "reps": 5, "rpe": 9}], 1)
    assert m.progression("squat") is None
    # Unrated sets -> no suggestion (not enough to go on)
    log("deadlift", [{"type": "working", "weight": W(225), "reps": 5, "rpe": None}] * 3, 1)
    assert m.progression("deadlift") is None
    # Assisted: less assistance (60 -> 55)
    log("assisted_pull_up", [{"type": "working", "weight": W(60), "reps": 8, "rpe": 6}] * 2, 1)
    g = m.progression("assisted_pull_up")
    assert g["mode"] == "assist" and round(g["to"]["weight"] * LB) == 55
    # Bodyweight: +1 rep
    log("pull_up", [{"type": "working", "weight": None, "reps": 8, "rpe": 7}] * 2, 1)
    assert m.progression("pull_up")["to"]["reps"] == 9
    # Only the latest session counts
    log("bench_press", [{"type": "working", "weight": W(235), "reps": 5, "rpe": 9}] * 2, 5)
    assert m.progression("bench_press") is None
    assert "suggest" in m.last_info("lateral_raise")


def test_workout_number_and_exercise_notes():
    m, clock, _ = make()
    for day in range(3):
        clock.t = datetime(2026, 11, 1 + day, 9)
        w = m.start_workout()
        w["exercises"] = [{"id": "e1", "exercise_id": "bench_press", "notes": "Seat 4" if day == 1 else "",
                           "sets": [{"type": "working", "weight": 80, "reps": 5, "completed": True}]}]
        m.update_active_workout(w)
        done = m.finish_workout()
        assert done["number"] == day + 1
        assert "number" not in m.data["workouts"][-1]  # shown once, never stored
    note = m.last_info("bench_press")["note"]
    assert note["text"] == "Seat 4" and note["date"].startswith("2026-11-02")
    assert m.last_info("squat")["note"] is None


def test_workout_weeks():
    m, clock, _ = make()                       # lifting_days 3 in the test profile
    clock.t = datetime(2026, 12, 9, 12)        # a Wednesday; this week starts Mon Dec 7
    for day in ("2026-12-07", "2026-12-08", "2026-11-30", "2026-11-24", "2026-11-26", "2026-11-28", "2026-10-01"):
        m.data["workouts"].append({"id": day, "name": "x", "started_at": f"{day}T18:00:00", "exercises": []})
    d = m.workout_weeks(6)
    assert [w["start"] for w in d["weeks"]][-2:] == ["2026-11-30", "2026-12-07"]
    assert [w["count"] for w in d["weeks"]] == [0, 0, 0, 3, 1, 2] and d["weeks"][-1]["current"]
    assert d["total"] == 7 and d["target"] == 3 and d["first"].startswith("2026-10-01")
    m.update_profile({"workouts_per_week": 4})
    assert m.workout_weeks(2)["target"] == 4 and len(m.workout_weeks(2)["weeks"]) == 2


schema_mod = sys.modules["ha_pkg.exercise_schema"]


def _do(m, clock, ex_id, sets, days=0):
    clock.t += timedelta(days=days, hours=1)
    w = m.start_workout(name="T")
    w["exercises"].append({"id": "e", "exercise_id": ex_id, "notes": "", "sets": [
        {"id": str(i), "completed": True, **s} for i, s in enumerate(sets)]})
    m.update_active_workout(w)
    clock.t += timedelta(minutes=30)
    return m.finish_workout()


def test_muscle_tags_and_library():
    tags, unknown = schema_mod.parse_muscles("Bicep; glutes ;front-delts; wings")
    assert tags == ["biceps", "glutes", "front_delts"] and unknown == ["wings"]
    assert schema_mod.parse_muscles(["Shoulders"])[0] == ["front_delts", "side_delts", "rear_delts"]
    assert schema_mod.parse_muscles("Upper Chest; LOWER chest; upper_chest")[0] == ["upper_chest", "lower_chest"]
    assert schema_mod.parse_muscles("Chest")[0] == ["upper_chest", "lower_chest"]
    lib = fixture_lib().all()
    by = {e["id"]: e for e in lib}
    # Every built-in strength exercise is tagged, and only with known muscles.
    for e in lib:
        assert set(e["muscles"]) <= set(schema_mod.MUSCLES)
        if e["kind"] in schema_mod.STRENGTH_KINDS:
            assert e["muscles"], e["id"]
    assert by["lateral_raise_cable"]["muscles"] == ["side_delts", "traps"]
    assert by["assisted_pull_up"]["kind"] == "assisted_reps"
    assert by["rowing_machine"]["kind"] == "cardio" and by["rowing_machine"]["measure"] == "m"
    assert by["treadmill"]["measure"] == "auto"


def test_custom_exercise_migration():
    clock = Clock()
    data = model_mod.empty_data({"name": "Old", "units": "imperial"})
    data["custom_exercises"] = [
        {"id": "custom_a", "name": "Cable Fly", "muscle": "Chest", "equipment": "Cable", "kind": "weight_reps", "tier": 4, "custom": True},
        {"id": "custom_b", "name": "Sissy Squat", "muscle": "Legs", "equipment": "Other", "kind": "bodyweight_reps", "custom": True},
        {"id": "custom_c", "name": "Bench Press (Barbell)", "muscle": "Other", "equipment": "Other", "kind": "weight_reps", "custom": True},
        {"id": "custom_d", "name": "Assisted Chin-up", "muscle": "Back", "equipment": "Machine", "kind": "weight_reps", "custom": True},
        {"id": "custom_e", "name": "Ruck", "muscle": "Cardio", "equipment": "None", "kind": "distance", "custom": True},
    ]
    saves = []
    m = model_mod.HealthModel(data, lambda: saves.append(1), clock, library=fixture_lib().all)
    ex = {e["id"]: e for e in m.data["custom_exercises"]}
    assert m.data["schema"] == model_mod.DATA_SCHEMA and saves  # migrated and saved
    assert ex["custom_a"]["muscles"] == ["upper_chest", "lower_chest"] and not ex["custom_a"]["needs_review"]
    assert ex["custom_b"]["muscles"] == ["quads", "hamstrings", "glutes", "calves"] and ex["custom_b"]["needs_review"]  # broad guess
    assert ex["custom_c"]["muscles"] == [] and ex["custom_c"]["needs_review"]
    assert ex["custom_d"]["kind"] == "assisted_reps"
    assert ex["custom_e"]["kind"] == "cardio" and ex["custom_e"]["measure"] == "auto" and not ex["custom_e"]["needs_review"]
    # Running again changes nothing.
    again = model_mod.HealthModel(m.data, lambda: None, clock, library=fixture_lib().all)
    assert again.data["custom_exercises"] == m.data["custom_exercises"]
    # Fixing one through the panel clears the flag.
    m.update_exercise("custom_c", {"muscles": "chest; triceps"})
    assert ex["custom_c"]["muscles"] == ["upper_chest", "lower_chest", "triceps"] and not ex["custom_c"]["needs_review"]
    assert ex["custom_c"]["muscle"] == "Chest"


def test_exercise_validation_and_units():
    m, clock, _ = make()
    # Made in a hurry mid-workout: no muscles yet is fine, but it's flagged to finish later,
    # and an edit can't leave a strength exercise without muscles.
    quick = m.add_exercise({"name": "Machine Row", "kind": "weight_reps", "equipment": "Machine"})
    assert quick["needs_review"] and quick["muscles"] == []
    try:
        m.update_exercise(quick["id"], {"name": "Machine Row 2"})
        assert False
    except model_mod.ValidationError:
        pass
    assert not m.update_exercise(quick["id"], {"muscles": ["upper_back", "lats"]})["needs_review"]
    for bad in ({"name": "X", "muscles": "wings"}, {"name": "", "muscles": "chest"},
                {"name": "X", "kind": "cardio", "measure": "furlongs"}):
        try:
            m.add_exercise(bad)
            assert False, bad
        except model_mod.ValidationError:
            pass
    stairs = m.add_exercise({"name": "Stepmill", "kind": "cardio", "measure": "floors", "muscles": "glutes; quads"})
    assert stairs["muscle"] == "Cardio" and stairs["measure"] == "floors"
    # Built-in exercises: only the unit can change, and it's kept as your preference.
    m.update_exercise("rowing_machine", {"measure": "yd"})
    assert m.exercise("rowing_machine")["measure"] == "yd"
    for bad in ({"name": "Rower"}, {"measure": "parsecs"}):
        try:
            m.update_exercise("rowing_machine", bad)
            assert False
        except model_mod.ValidationError:
            pass
    try:
        m.update_exercise("bench_press", {"measure": "m"})
        assert False
    except model_mod.ValidationError:
        pass


def test_negatives_assisted_and_cardio_counts():
    m, clock, _ = make()                                   # body weight 80 kg
    # Negatives count as sets and volume, but never as weight records.
    _do(m, clock, "pull_up", [{"type": "working", "weight": 0, "reps": 8}])
    d = _do(m, clock, "pull_up", [{"type": "negative", "weight": 20, "reps": 5}], days=1)
    assert d["summary"]["sets"] == 1 and d["summary"]["volume_kg"] == 500   # (80 + 20) × 5
    assert d["prs"] == []
    rec = next(r for r in m.records() if r["exercise"]["id"] == "pull_up")
    assert rec["max_weight"] is None and rec["max_reps"]["value"] == 8

    # Assisted: less help is better, and the work is body weight minus the help.
    a1 = _do(m, clock, "assisted_pull_up", [{"type": "working", "weight": 30, "reps": 8}], days=1)
    assert a1["summary"]["volume_kg"] == 400                                # (80 - 30) × 8
    a2 = _do(m, clock, "assisted_pull_up", [{"type": "working", "weight": 25, "reps": 8}], days=2)
    kinds = {p["kind"]: p["value"] for p in a2["prs"]}
    assert kinds.get("min_assist") == 25 and "max_weight" not in kinds and "max_e1rm" in kinds
    a3 = _do(m, clock, "assisted_pull_up", [{"type": "working", "weight": 0, "reps": 3}], days=2)
    assert {"kind": "min_assist", "value": 0, "exercise_id": "assisted_pull_up"} in a3["prs"]
    assert m.progression("assisted_pull_up", [{"type": "working", "weight": 30, "reps": 8, "rpe": 6},
                                               {"type": "working", "weight": 30, "reps": 8, "rpe": 6}])["mode"] == "assist"

    # Cardio counts (floors) are tracked as records too.
    _do(m, clock, "stair_climber", [{"type": "working", "count": 80, "duration_s": 900}], days=1)
    s2 = _do(m, clock, "stair_climber", [{"type": "working", "count": 95, "duration_s": 900}], days=1)
    assert any(p["kind"] == "max_count" and p["value"] == 95 for p in s2["prs"])
    assert m.exercise_progress("stair_climber")["points"][-1]["count"] == 95


def test_muscles_worked():
    m, clock, _ = make()
    clock.t = datetime(2026, 12, 9, 12)                    # Wednesday; week starts Mon Dec 7
    m.data["workouts"].append({"id": "old", "name": "x", "started_at": "2026-12-05T18:00:00", "exercises": [
        {"exercise_id": "bench_press", "sets": [{"type": "working"}] * 5}]})
    m.data["workouts"].append({"id": "new", "name": "x", "started_at": "2026-12-08T18:00:00", "exercises": [
        {"exercise_id": "bench_press", "sets": [{"type": "warmup"}, *[{"type": "working"}] * 4]},
        {"exercise_id": "tricep_pushdown", "sets": [{"type": "working"}, {"type": "drop"}, {"type": "negative"}]}]})
    w = m.start_workout(name="Now")
    w["exercises"].append({"id": "a", "exercise_id": "leg_extension", "sets": [
        {"id": "1", "type": "working", "completed": True}, {"id": "2", "type": "working", "completed": False}]})
    m.update_active_workout(w)
    d = {x["id"]: x for x in m.muscles_worked()["muscles"]}
    assert d["upper_chest"]["sets"] == 4 and d["upper_chest"]["level"] == 2   # last week's 5 sets don't count
    assert d["triceps"]["sets"] == 7 and d["triceps"]["level"] == 3        # 4 bench + 3 pushdown
    assert d["triceps"]["exercises"][0] == {"name": m.exercise("bench_press")["name"], "sets": 4}
    assert d["quads"]["sets"] == 1 and d["quads"]["level"] == 1           # in-progress workout, ticked sets only
    assert d["calves"]["level"] == 0
    assert m.muscles_worked(days=7)["muscles"][0]["sets"] == 9             # upper chest over the last 7 days


def test_merge_and_delete_custom_exercises():
    m, clock, _ = make()
    dup = m.add_exercise({"name": "Bench Press (Barbell)", "muscles": "chest"})
    junk = m.add_exercise({"name": "Oops", "muscles": "abs"})
    _do(m, clock, dup["id"], [{"type": "working", "weight": 80, "reps": 5}])
    mixed = _do(m, clock, junk["id"], [{"type": "working", "weight": 10, "reps": 10}], days=1)
    # add a second exercise to the "mixed" workout so deleting junk leaves it standing
    w = next(x for x in m.data["workouts"] if x["id"] == mixed["id"])
    w["exercises"].append({"id": "z", "exercise_id": "squat", "sets": [{"type": "working", "weight": 100, "reps": 5, "completed": True}]})
    _do(m, clock, junk["id"], [{"type": "working", "weight": 10, "reps": 10}], days=1)
    m.save_template({"name": "T", "exercises": [{"exercise_id": dup["id"], "sets": [{"reps": 5}]}, {"exercise_id": junk["id"], "sets": [{"reps": 5}]}]})
    use = m.exercise_usage()
    assert use[dup["id"]] == {"workouts": 1, "templates": 1} and use[junk["id"]] == {"workouts": 2, "templates": 1}

    res = m.merge_exercise(dup["id"], "bench_press")
    assert res == {"workouts": 1, "templates": 1, "into": "bench_press"}
    assert m.exercise(dup["id"]) is None and m.last_performance("bench_press")[0]["weight"] == 80
    assert m.data["templates"][0]["exercises"][0]["exercise_id"] == "bench_press"

    n = len(m.data["workouts"])
    res = m.delete_exercise(junk["id"])
    assert res == {"workouts": 2, "workouts_removed": 1} and len(m.data["workouts"]) == n - 1
    assert [e["exercise_id"] for e in w["exercises"]] == ["squat"] and w["summary"]["volume_kg"] == 500
    assert [e["exercise_id"] for e in m.data["templates"][0]["exercises"]] == ["bench_press"]
    for bad in (lambda: m.merge_exercise("bench_press", "squat"), lambda: m.delete_exercise("squat")):
        try:
            bad()
            assert False
        except model_mod.ValidationError:
            pass


def test_renamed_library_exercise_becomes_custom():
    lib = [e for e in fixture_lib().all() if e["id"] != "bench_press"]   # "renamed"
    state = {"lib": lib}
    clock = Clock()
    data = model_mod.empty_data({"name": "T", "units": "imperial"})
    data["workouts"] = [
        {"id": "w1", "name": "x", "started_at": "2026-12-01T18:00:00", "exercises": [
            {"exercise_id": "bench_press", "sets": [{"type": "working", "weight": 80, "reps": 5}]},
            {"exercise_id": "old_rower", "sets": [{"type": "working", "distance_m": 2000, "duration_s": 480}]}]}]
    data["templates"] = [{"id": "t", "name": "T", "exercises": [{"exercise_id": "bench_press", "sets": []}]}]
    saves = []
    m = model_mod.HealthModel(data, lambda: saves.append(1), clock, library=lambda: state["lib"])
    ex = m.exercise("bench_press")
    assert ex["custom"] and ex["orphaned"] and ex["needs_review"] and ex["name"] == "Bench Press"
    assert ex["kind"] == "weight_reps" and m.exercise("old_rower")["kind"] == "cardio"
    assert sum(1 for e in m.data["custom_exercises"] if e["id"] == "bench_press") == 1
    m.exercises()                                           # same library: nothing new
    assert len(m.data["custom_exercises"]) == 2
    # Merge the stand-in into the new id: history joins up.
    m.merge_exercise("bench_press", "barbell_row")
    assert m.data["workouts"][0]["exercises"][0]["exercise_id"] == "barbell_row"
    # An id that comes back to the library drops its stand-in.
    state["lib"] = lib + [{"id": "old_rower", "name": "Rower", "kind": "cardio", "muscles": []}]
    m.exercises()
    assert m.exercise("old_rower")["name"] == "Rower" and not any(e["id"] == "old_rower" for e in m.data["custom_exercises"])
    # An unreadable (empty) library never orphans anything.
    state["lib"] = []
    m.exercises()
    assert m.data["custom_exercises"] == []


def test_chest_split_migration():
    """Data saved with the old single "chest" tag moves to upper + lower chest."""
    clock = Clock()
    data = model_mod.empty_data({"name": "T", "units": "imperial"})
    data["schema"] = 2
    data["custom_exercises"] = [{"id": "custom_a", "name": "Fly", "muscle": "Chest", "muscles": ["chest", "front_delts"],
                                 "kind": "weight_reps", "custom": True}]
    m = model_mod.HealthModel(data, lambda: None, clock, library=fixture_lib().all)
    assert m.data["custom_exercises"][0]["muscles"] == ["upper_chest", "lower_chest", "front_delts"]
    assert m.data["schema"] == model_mod.DATA_SCHEMA


def test_muscles_count_hard_sets_only():
    """Only sets close to failure count toward a muscle's week (effort 7+, failure, or unrated)."""
    m, clock, _ = make()
    clock.t = datetime(2026, 12, 9, 12)
    m.data["workouts"].append({"id": "w", "name": "x", "started_at": "2026-12-08T18:00:00", "exercises": [
        {"exercise_id": "leg_extension", "sets": [
            {"type": "warmup", "rpe": 9}, {"type": "working", "rpe": 5}, {"type": "working", "rpe": 7},
            {"type": "working"}, {"type": "failure", "rpe": 6}, {"type": "drop", "rpe": 10}]}]})
    quads = next(x for x in m.muscles_worked()["muscles"] if x["id"] == "quads")
    assert quads["sets"] == 4                                   # rpe 7, unrated, failure, drop
    for i in range(6):
        m.data["workouts"][0]["exercises"][0]["sets"].append({"type": "working", "rpe": 8})
    quads = next(x for x in m.muscles_worked()["muscles"] if x["id"] == "quads")
    assert quads["sets"] == 10 and quads["level"] == 4          # fully worked: shown green
