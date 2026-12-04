"""Prediction endpoints backed by the portable Project #2 model bundle."""

import json
import math
from pathlib import Path

import joblib
import numpy as np
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt

BASE_DIR = Path(__file__).resolve().parent.parent
BUNDLE_PATH = BASE_DIR / "energy_model_bundle_deploy.joblib"
FEATURE_META_PATH = BASE_DIR / "feature_meta.json"
PRESETS_PATH = BASE_DIR / "presets.json"
UI_META_PATH = BASE_DIR / "feature_ui_meta.json"

for required_path in (BUNDLE_PATH, FEATURE_META_PATH, PRESETS_PATH, UI_META_PATH):
    if not required_path.is_file():
        raise RuntimeError(f"Required model artifact is missing: {required_path.name}")

# Load once in the preloaded Gunicorn process. The deploy bundle contains only
# sklearn estimators and plain data, so it does not depend on __main__ pickles.
BUNDLE = joblib.load(BUNDLE_PATH)
with FEATURE_META_PATH.open("r", encoding="utf-8") as file:
    FEATURE_SPECS = json.load(file)
with PRESETS_PATH.open("r", encoding="utf-8") as file:
    PRESETS = json.load(file)
with UI_META_PATH.open("r", encoding="utf-8") as file:
    FEATURE_META = json.load(file)

BASE_MODEL = BUNDLE["base_model"]
MODEL_NAME = BUNDLE["model_name"]
FEATURE_COLUMNS = list(BUNDLE["feature_cols"])
APPLIANCE_COLUMNS = list(BUNDLE["appliance_cols"])
WEATHER_COLUMNS = list(BUNDLE["weather_cols"])
LAG_COLUMNS = list(BUNDLE.get("lag_cols", [])) if BUNDLE["use_lags"] else []
APP_INDICES = list(BUNDLE["app_indices"])
DEFAULT_LAG_KW = float(BUNDLE.get("default_lag_kw", 0.0))
DEFAULT_PRESET = PRESETS.get("default", {})

INPUT_COLUMNS = APPLIANCE_COLUMNS + WEATHER_COLUMNS + LAG_COLUMNS
REQUIRED_MODEL_COLUMNS = set(INPUT_COLUMNS)
if BUNDLE["use_lags"]:
    REQUIRED_MODEL_COLUMNS.update(LAG_COLUMNS)
missing_specs = sorted(REQUIRED_MODEL_COLUMNS.difference(FEATURE_SPECS))
if missing_specs:
    raise RuntimeError(
        "feature_meta.json is missing input features: " + ", ".join(missing_specs)
    )
if len(APP_INDICES) != len(APPLIANCE_COLUMNS):
    raise RuntimeError("Bundle appliance indices do not match appliance columns.")
if max(APP_INDICES, default=-1) >= len(FEATURE_COLUMNS):
    raise RuntimeError("Bundle appliance indices exceed its feature column count.")
if getattr(BASE_MODEL, "n_features_in_", len(FEATURE_COLUMNS)) != len(FEATURE_COLUMNS):
    raise RuntimeError("Base estimator feature count does not match bundle feature order.")

METRICS = []
for row in BUNDLE["metrics"]:
    METRICS.append(
        {
            "Model": row["Model"],
            "Train R2": float(row["Train R2"]),
            "Test R2": float(row["Test R2"]),
            "R2 Score": float(row["Test R2"]),
            "MAE": float(row["MAE (kW)"]),
            "MSE": float(row["MSE"]),
            "RMSE": float(row["RMSE (kW)"]),
        }
    )


def _as_float(value, key):
    if isinstance(value, bool):
        raise ValueError(f"Invalid numeric value for '{key}': {value!r}")
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"Invalid numeric value for '{key}': {value!r}")
    if not math.isfinite(number):
        raise ValueError(f"'{key}' must be a finite number.")
    return number


def _bounded_value(payload, key, default):
    raw = payload.get(key)
    value = _as_float(default if raw is None or raw == "" else raw, key)
    spec = FEATURE_SPECS[key]
    low = float(spec["min"])
    high = float(spec["max"])
    if not low <= value <= high:
        raise ValueError(f"'{key}' must be between {low:g} and {high:g} (got {value:g}).")
    return value


def _time_inputs(payload):
    default_dow = int(DEFAULT_PRESET.get("day_of_week", 4))
    default_day = ((default_dow - 4) % 7) + 1
    hour = _as_float(payload.get("hour", DEFAULT_PRESET.get("hour", 12)), "hour")
    if not hour.is_integer() or not 0 <= hour <= 23:
        raise ValueError("'hour' must be an integer between 0 and 23.")

    if payload.get("day") not in (None, ""):
        day = _as_float(payload["day"], "day")
        if not day.is_integer() or not 1 <= day <= 7:
            raise ValueError("'day' must be an integer between 1 and 7.")
        day = int(day)
        day_of_week = (4 + day - 1) % 7
    elif payload.get("day_of_week") not in (None, ""):
        day_of_week = _as_float(payload["day_of_week"], "day_of_week")
        if not day_of_week.is_integer() or not 0 <= day_of_week <= 6:
            raise ValueError("'day_of_week' must be an integer between 0 and 6.")
        day_of_week = int(day_of_week)
        day = ((day_of_week - 4) % 7) + 1
    else:
        day = default_day
        day_of_week = default_dow

    return int(hour), int(day), int(day_of_week)


def _build_inputs(payload):
    hour, day, day_of_week = _time_inputs(payload)
    inputs = {"hour": hour, "day": day, "day_of_week": day_of_week}

    for key in APPLIANCE_COLUMNS + WEATHER_COLUMNS:
        default = DEFAULT_PRESET.get(key, FEATURE_SPECS[key]["median"])
        inputs[key] = _bounded_value(payload, key, default)

    for key in LAG_COLUMNS:
        default = DEFAULT_PRESET.get(key, DEFAULT_LAG_KW)
        inputs[key] = _bounded_value(payload, key, default)

    return inputs


def _model_row(inputs):
    hour = inputs["hour"]
    dow = inputs["day_of_week"]
    derived = {
        "hour_sin": math.sin(2 * math.pi * hour / 24.0),
        "hour_cos": math.cos(2 * math.pi * hour / 24.0),
        "dow_sin": math.sin(2 * math.pi * dow / 7.0),
        "dow_cos": math.cos(2 * math.pi * dow / 7.0),
        "is_weekend": float(dow >= 5),
    }
    values = {**inputs, **derived}
    missing = [column for column in FEATURE_COLUMNS if column not in values]
    if missing:
        raise RuntimeError("No request mapping for model features: " + ", ".join(missing))
    return np.asarray([[values[column] for column in FEATURE_COLUMNS]], dtype=np.float32)


def _predict_kw(inputs):
    row = _model_row(inputs)
    metered_load = float(row[0, APP_INDICES].sum())
    residual_load = float(BASE_MODEL.predict(row)[0])
    return max(0.0, metered_load + residual_load)


def _method_not_allowed(method):
    return JsonResponse({"error": f"Method not allowed. Use {method}."}, status=405)


def api_root(request):
    return JsonResponse(
        {
            "project": "Smart Home Energy Consumption Prediction API",
            "status": "ok",
            "target": FEATURE_META["target"],
            "model": FEATURE_META["model"],
            "endpoints": {
                "predict": {"method": "POST", "path": "/api/predict/"},
                "features": {"method": "GET", "path": "/api/features/"},
                "metrics": {"method": "GET", "path": "/api/metrics/"},
                "admin": {"method": "GET", "path": "/admin/"},
            },
        }
    )


def healthz(request):
    return JsonResponse({"status": "ok"})


def get_features(request):
    if request.method != "GET":
        return _method_not_allowed("GET")
    return JsonResponse(FEATURE_META)


@csrf_exempt
def predict_energy(request):
    if request.method != "POST":
        return _method_not_allowed("POST")
    try:
        try:
            payload = json.loads(request.body or b"{}")
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Invalid JSON body: {exc}") from exc
        if not isinstance(payload, dict):
            raise ValueError("Request body must be a JSON object.")

        inputs = _build_inputs(payload)
        predicted_kw = round(_predict_kw(inputs), 4)
        return JsonResponse(
            {
                "predicted_kw": predicted_kw,
                "predicted_kwh": predicted_kw,
                "target": FEATURE_META["target"]["name"],
                "model": MODEL_NAME,
                "inputs": inputs,
            }
        )
    except (ValueError, KeyError, RuntimeError) as exc:
        return JsonResponse({"error": str(exc)}, status=400)


def get_metrics(request):
    if request.method != "GET":
        return _method_not_allowed("GET")
    return JsonResponse({"metrics": METRICS})
