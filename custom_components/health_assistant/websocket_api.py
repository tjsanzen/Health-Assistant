"""Websocket commands used by the Health panel.

Every command takes an optional ``profile_id`` (a config entry id). When it is
omitted the profile linked to the logged-in Home Assistant user is used.

Who can see what: each profile is linked to one Home Assistant user. Non-admin
users only ever reach their own profile; admins can open every profile (and
manage which user each one is linked to). An admin with no linked profile of
their own falls back to the first profile.
"""
from __future__ import annotations

from typing import Any, Awaitable, Callable

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, callback

from . import exercise_schema
from .const import DOMAIN, VITAL_TYPES
from .live_activity import notify_targets
from .model import HealthModel, ValidationError

Handler = Callable[[HomeAssistant, HealthModel, dict], Any | Awaitable[Any]]
_COMMANDS: list[tuple[str, dict, Handler]] = []


def command(name: str, schema: dict | None = None):
    def wrap(fn: Handler) -> Handler:
        _COMMANDS.append((f"{DOMAIN}/{name}", schema or {}, fn))
        return fn
    return wrap


def _entries(hass: HomeAssistant):
    return [e for e in hass.config_entries.async_entries(DOMAIN)
            if e.state is ConfigEntryState.LOADED]


def _user(connection) -> tuple[str | None, bool]:
    u = connection.user
    return (u.id, bool(u.is_admin)) if u else (None, False)


def _visible(hass: HomeAssistant, connection) -> list:
    """Profiles this user may open: their own, or all of them for an admin."""
    uid, admin = _user(connection)
    entries = _entries(hass)
    return entries if admin else [e for e in entries if uid and e.runtime_data.model.profile.get("user_id") == uid]


def _resolve_entry(hass: HomeAssistant, connection, profile_id: str | None):
    if not _entries(hass):
        raise ValidationError("No Health Assistant profile is set up")
    entries = _visible(hass, connection)
    if profile_id:
        for e in entries:
            if e.entry_id == profile_id:
                return e
        raise ValidationError("Profile not found")
    uid, _ = _user(connection)
    for e in entries:
        if e.runtime_data.model.profile.get("user_id") == uid:
            return e
    if entries:
        return entries[0]
    raise ValidationError("No Health Assistant profile is linked to your Home Assistant user")


def _resolve(hass: HomeAssistant, connection, profile_id: str | None) -> HealthModel:
    return _resolve_entry(hass, connection, profile_id).runtime_data.model


@callback
def async_register_websocket_commands(hass: HomeAssistant) -> None:
    if hass.data[DOMAIN].get("ws_registered"):
        return
    hass.data[DOMAIN]["ws_registered"] = True

    websocket_api.async_register_command(
        hass, f"{DOMAIN}/profiles", _ws_profiles,
        websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend({vol.Required("type"): f"{DOMAIN}/profiles"}),
    )
    websocket_api.async_register_command(
        hass, f"{DOMAIN}/users", _ws_users,
        websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend({vol.Required("type"): f"{DOMAIN}/users"}),
    )
    websocket_api.async_register_command(
        hass, f"{DOMAIN}/profile/link", _ws_profile_link,
        websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend({
            vol.Required("type"): f"{DOMAIN}/profile/link",
            vol.Required("profile_id"): str,
            vol.Required("user_id"): vol.Any(str, None),
        }),
    )
    for cmd, extra, fn in _COMMANDS:
        schema = websocket_api.BASE_COMMAND_MESSAGE_SCHEMA.extend({
            vol.Required("type"): cmd,
            vol.Optional("profile_id"): str,
            **extra,
        })
        websocket_api.async_register_command(hass, cmd, _make_handler(fn), schema)


def _make_handler(fn: Handler):
    @websocket_api.async_response
    async def handler(hass: HomeAssistant, connection, msg: dict) -> None:
        try:
            model = _resolve(hass, connection, msg.get("profile_id"))
            result = fn(hass, model, msg)
            if hasattr(result, "__await__"):
                result = await result
        except (ValidationError, ValueError, TypeError) as err:
            connection.send_error(msg["id"], "invalid", str(err))
            return
        connection.send_result(msg["id"], result)
    return handler


@websocket_api.async_response
async def _ws_profiles(hass: HomeAssistant, connection, msg: dict) -> None:
    uid, admin = _user(connection)
    names = {u.id: u.name for u in await hass.auth.async_get_users()} if admin else {}
    out = []
    for e in _visible(hass, connection):
        p = e.runtime_data.model.profile
        out.append({"id": e.entry_id, "name": p.get("name"), "user_id": p.get("user_id"),
                    "user_name": names.get(p.get("user_id")),
                    "mine": bool(uid) and p.get("user_id") == uid})
    connection.send_result(msg["id"], out)


@websocket_api.require_admin
@websocket_api.async_response
async def _ws_users(hass: HomeAssistant, connection, msg: dict) -> None:
    """People an admin can link a profile to."""
    users = [u for u in await hass.auth.async_get_users() if not u.system_generated and u.is_active]
    connection.send_result(msg["id"], [{"id": u.id, "name": u.name or u.id} for u in users])


@websocket_api.require_admin
@websocket_api.async_response
async def _ws_profile_link(hass: HomeAssistant, connection, msg: dict) -> None:
    """Change which Home Assistant user a profile belongs to (admins only)."""
    entry = next((e for e in _entries(hass) if e.entry_id == msg["profile_id"]), None)
    if not entry:
        connection.send_error(msg["id"], "not_found", "Profile not found")
        return
    uid = msg["user_id"] or None
    if uid and not await hass.auth.async_get_user(uid):
        connection.send_error(msg["id"], "invalid", "That Home Assistant user doesn't exist")
        return
    for e in _entries(hass):
        if uid and e is not entry and e.runtime_data.model.profile.get("user_id") == uid:
            connection.send_error(msg["id"], "invalid",
                                  f"That user already has a profile ({e.runtime_data.model.profile.get('name')})")
            return
    entry.runtime_data.model.set_user(uid)
    # Keep the entry in step: setup uses the user id as the unique id.
    data = {**entry.data, "user_id": uid}
    new_uid = uid or entry.runtime_data.model.profile.get("name", "").lower()
    hass.config_entries.async_update_entry(entry, data=data, unique_id=new_uid)
    connection.send_result(msg["id"], {"user_id": uid})


# ------------------------------------------------------------------- overview
@command("overview", {vol.Optional("date"): str})
def _overview(hass, model: HealthModel, msg):
    return {
        "profile": model.profile,
        "age": model.current_age(),
        "energy": model.energy(),
        "today": model.food_day(msg.get("date")),
        "latest": model.latest_vitals(),
        "active_workout": model.data["active_workout"],
        "workouts_7d": model.workouts_since(7),
        "food_db": hass.data[DOMAIN]["food_db"].available,
        "chime_url": hass.data[DOMAIN].get("chime_url"),
        "chime_wav_url": hass.data[DOMAIN].get("chime_wav_url"),
        "steps": model.steps_summary(),
    }


@command("profile/update", {vol.Required("changes"): dict})
def _profile_update(hass, model, msg):
    model.update_profile(msg["changes"])
    return {"profile": model.profile, "energy": model.energy()}


# ----------------------------------------------------------------------- food
@command("food/search", {vol.Required("query"): str, vol.Optional("limit", default=25): int})
async def _food_search(hass, model, msg):
    db = hass.data[DOMAIN]["food_db"]
    custom = model.search_custom_foods(msg["query"])
    results = await hass.async_add_executor_job(db.search, msg["query"], msg["limit"])
    return {"custom": custom, "results": results, "db_available": db.available}


@command("food/barcode", {vol.Required("code"): str})
async def _food_barcode(hass, model, msg):
    """Your own foods with a stored barcode come first, then the OpenNutrition database."""
    from .food_db import normalize_barcode
    code = normalize_barcode(msg["code"])
    if not code:
        return {"code": None, "food": None}
    food = model.custom_food_by_barcode(code)
    if not food:
        food = await hass.async_add_executor_job(hass.data[DOMAIN]["food_db"].barcode, code)
    return {"code": code, "food": food}


@command("food/recent")
def _food_recent(hass, model, msg):
    return {"recent": model.data["recent_foods"], "custom": model.data["custom_foods"]}


@command("food/stats")
def _food_stats(hass, model, msg):
    return model.food_stats()


@command("water/set", {vol.Required("date"): str, vol.Required("cups"): vol.All(int, vol.Range(min=0, max=40))})
def _water_set(hass, model, msg):
    return model.set_water(msg["date"], msg["cups"])


@command("food/day", {vol.Optional("date"): str})
def _food_day(hass, model, msg):
    return model.food_day(msg.get("date"))


@command("food/log", {vol.Required("entry"): dict})
def _food_log(hass, model, msg):
    return model.add_food(msg["entry"])


@command("food/update", {vol.Required("entry_id"): str, vol.Required("changes"): dict})
def _food_update(hass, model, msg):
    return model.update_food(msg["entry_id"], msg["changes"])


@command("food/delete", {vol.Required("entry_id"): str})
def _food_delete(hass, model, msg):
    model.delete_food(msg["entry_id"])
    return None


@command("food/custom/create", {vol.Required("food"): dict})
def _custom_create(hass, model, msg):
    return model.add_custom_food(msg["food"])


@command("food/custom/delete", {vol.Required("food_id"): str})
def _custom_delete(hass, model, msg):
    model.delete_custom_food(msg["food_id"])
    return None


# --------------------------------------------------------------------- vitals
@command("vitals/log", {
    vol.Required("vital_type"): vol.In(list(VITAL_TYPES)),
    vol.Required("values"): dict,
    vol.Optional("recorded_at"): str,
    vol.Optional("note"): vol.Any(str, None),
})
def _vitals_log(hass, model, msg):
    return model.add_vital(msg["vital_type"], msg["values"], msg.get("recorded_at"), msg.get("note"))


@command("vitals/list", {vol.Optional("vital_type"): str, vol.Optional("limit", default=200): int})
def _vitals_list(hass, model, msg):
    return model.vitals(msg.get("vital_type"), msg["limit"])


@command("vitals/delete", {vol.Required("vital_id"): str})
def _vitals_delete(hass, model, msg):
    model.delete_vital(msg["vital_id"])
    return None


# ------------------------------------------------------------------ exercises
@command("exercises/list")
async def _exercises(hass, model, msg):
    # The library re-reads exercises.json when it changes, which touches the disk.
    await hass.async_add_executor_job(hass.data[DOMAIN]["library"].all)
    return model.exercises()


@command("exercises/create", {vol.Required("exercise"): dict})
def _exercise_create(hass, model, msg):
    return model.add_exercise(msg["exercise"])


@command("exercises/update", {vol.Required("exercise_id"): str, vol.Required("changes"): dict})
def _exercise_update(hass, model, msg):
    return model.update_exercise(msg["exercise_id"], msg["changes"])


@command("exercises/usage")
def _exercise_usage(hass, model, msg):
    return model.exercise_usage()


@command("exercises/merge", {vol.Required("exercise_id"): str, vol.Required("into"): str})
def _exercise_merge(hass, model, msg):
    return model.merge_exercise(msg["exercise_id"], msg["into"])


@command("exercises/delete", {vol.Required("exercise_id"): str})
def _exercise_delete(hass, model, msg):
    return model.delete_exercise(msg["exercise_id"])


@command("exercises/schema")
def _exercise_schema(hass, model, msg):
    return exercise_schema.schema()


@command("workout/muscles", {vol.Optional("days"): vol.Any(None, vol.All(int, vol.Range(min=1, max=365)))})
def _workout_muscles(hass, model, msg):
    return model.muscles_worked(msg.get("days"))


@command("exercises/history", {vol.Required("exercise_id"): str})
def _exercise_history(hass, model, msg):
    return model.exercise_history(msg["exercise_id"])


@command("exercises/progress", {vol.Required("exercise"): str, vol.Optional("days"): vol.Any(None, vol.All(int, vol.Range(min=1)))})
def _exercise_progress(hass, model, msg):
    return model.exercise_progress(msg["exercise"], msg.get("days"))


@command("exercises/last", {vol.Required("exercise_ids"): [str]})
def _exercise_last(hass, model, msg):
    return {eid: model.last_info(eid) for eid in msg["exercise_ids"]}


# ------------------------------------------------------------------- workouts
@command("workout/start", {vol.Optional("template_id"): vol.Any(str, None), vol.Optional("name"): str})
def _workout_start(hass, model, msg):
    return model.start_workout(msg.get("template_id"), msg.get("name"))


@command("workout/active")
def _workout_active(hass, model, msg):
    return model.data["active_workout"]


@command("workout/update", {vol.Required("workout"): dict})
def _workout_update(hass, model, msg):
    return model.update_active_workout(msg["workout"])


@command("rest/set", {
    vol.Required("ends_at"): vol.Any(None, vol.Coerce(float)),
    vol.Optional("total"): vol.Any(None, int),
    vol.Optional("exercise_id"): vol.Any(None, str),
    vol.Optional("next"): vol.Any(None, str),
})
def _rest_set(hass, model, msg):
    return model.set_rest(msg["ends_at"], msg.get("total"), msg.get("exercise_id"), msg.get("next"))


@command("live/test", {vol.Required("service"): str})
async def _live_test(hass, model, msg):
    from .live_activity import LiveActivity
    if not hass.services.has_service("notify", msg["service"]):
        raise ValidationError(f"notify.{msg['service']} doesn't exist")
    await LiveActivity(hass, lambda: model.profile, lambda x: x).async_test(msg["service"])
    return {"sent_to": f"notify.{msg['service']}"}


@command("live/test_sound", {vol.Required("service"): str, vol.Required("sound"): vol.In(["chime", "default"])})
async def _live_test_sound(hass, model, msg):
    from .live_activity import LiveActivity
    if not hass.services.has_service("notify", msg["service"]):
        raise ValidationError(f"notify.{msg['service']} doesn't exist")
    await LiveActivity(hass, lambda: model.profile, lambda x: x).async_test_sound(msg["service"], msg["sound"])
    return {"sent_to": f"notify.{msg['service']}"}


@command("learn")
def _learn(hass, model, msg):
    return model.learn()


@command("lessons/list")
async def _lessons_list(hass, model, msg):
    from .lessons import list_lessons
    lessons = await hass.async_add_executor_job(list_lessons)
    for l in lessons:
        l["summary"] = model.fill_merge_tags(l["summary"])
    return lessons


@command("lessons/get", {vol.Required("slug"): str})
async def _lessons_get(hass, model, msg):
    from .lessons import read_lesson
    lesson = await hass.async_add_executor_job(read_lesson, msg["slug"])
    if not lesson:
        raise ValidationError("Lesson not found")
    lesson["markdown"] = model.fill_merge_tags(lesson["markdown"])
    return lesson


@command("steps/sensors")
def _steps_sensors(hass, model, msg):
    from .iphone import step_sensors
    return step_sensors(hass)


@command("notify/targets")
def _notify_targets(hass, model, msg):
    return notify_targets(hass)


@command("workout/weeks", {vol.Optional("weeks", default=6): vol.All(int, vol.Range(min=1, max=52))})
def _workout_weeks(hass, model, msg):
    return model.workout_weeks(msg["weeks"])


@command("workout/finish")
def _workout_finish(hass, model, msg):
    return model.finish_workout()


@command("workout/discard")
def _workout_discard(hass, model, msg):
    model.discard_workout()
    return None


@command("workout/list", {vol.Optional("offset", default=0): int, vol.Optional("limit", default=30): int})
def _workout_list(hass, model, msg):
    return model.workout_list(msg["offset"], msg["limit"])


@command("workout/get", {vol.Required("workout_id"): str})
def _workout_get(hass, model, msg):
    return model.workout(msg["workout_id"])


@command("workout/delete", {vol.Required("workout_id"): str})
def _workout_delete(hass, model, msg):
    model.delete_workout(msg["workout_id"])
    return None


@command("workout/calendar", {vol.Required("year"): int, vol.Required("month"): int})
def _workout_calendar(hass, model, msg):
    return model.workout_calendar(msg["year"], msg["month"])


@command("import/strong", {vol.Required("csv"): str, vol.Optional("dry_run", default=True): bool})
async def _import_strong(hass, model, msg):
    from homeassistant.util import dt as dt_util
    from .strong_import import parse_strong_csv

    await hass.async_add_executor_job(hass.data[DOMAIN]["library"].all)
    parsed = await hass.async_add_executor_job(
        lambda: parse_strong_csv(msg["csv"], model.exercises(), units=model.profile.get("units", "imperial"),
                                 tz=dt_util.get_default_time_zone()))
    return model.import_workouts(parsed, dry_run=msg["dry_run"])


@command("import/status", {vol.Optional("source", default="strong"): str})
def _import_status(hass, model, msg):
    return {"count": sum(1 for w in model.data["workouts"] if w.get("source") == msg["source"])}


@command("import/undo", {vol.Optional("source", default="strong"): str})
def _import_undo(hass, model, msg):
    return {"removed": model.delete_imported(msg["source"])}


@command("records")
def _records(hass, model, msg):
    return model.records()


# ------------------------------------------------------------------ templates
@command("templates/list")
def _templates(hass, model, msg):
    return sorted(model.data["templates"], key=lambda t: t["name"].lower())


@command("program/next")
def _program_next(hass, model, msg):
    return model.next_in_program()


@command("templates/save", {vol.Required("template"): dict})
def _template_save(hass, model, msg):
    return model.save_template(msg["template"])


@command("templates/from_workout", {vol.Required("workout_id"): str, vol.Optional("name"): str})
def _template_from_workout(hass, model, msg):
    return model.template_from_workout(msg["workout_id"], msg.get("name"))


@command("templates/delete", {vol.Required("template_id"): str})
def _template_delete(hass, model, msg):
    model.delete_template(msg["template_id"])
    return None
