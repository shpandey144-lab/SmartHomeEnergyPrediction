import json
from pathlib import Path

import joblib
import pandas as pd
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt

BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = BASE_DIR / "random_forest_model.pkl"
FEATURE_COLUMNS_PATH = BASE_DIR / "feature_columns.pkl"
FEATURE_META_PATH = BASE_DIR / "feature_meta.json"
METRICS_PATH = BASE_DIR / "model_metrics.json"

# Load the ML artifacts once at module startup. The Random Forest was trained
# on the HomeC dataset and expects 30 raw numeric columns in this exact order.
model = joblib.load(MODEL_PATH)
FEATURE_COLUMNS = [str(column) for column in joblib.load(FEATURE_COLUMNS_PATH)]

with open(FEATURE_META_PATH, "r", encoding="utf-8") as meta_file:
    FEATURE_META = json.load(meta_file)
with open(METRICS_PATH, "r", encoding="utf-8") as metrics_file:
    metrics_data = json.load(metrics_file)

FEATURE_SPECS = {
    feature["key"]: feature
    for group in FEATURE_META["groups"]
    for feature in group["features"]
}
FEATURE_DEFAULTS = {
    key: float(spec["default"]) for key, spec in FEATURE_SPECS.items()
}

_missing = [column for column in FEATURE_COLUMNS if column not in FEATURE_SPECS]
if _missing:
    raise RuntimeError(
        f"feature_meta.json is missing model columns: {', '.join(_missing)}"
    )

# Guard against silently feeding the model the wrong column order.
_model_columns = [str(column) for column in getattr(model, "feature_names_in_", [])]
if _model_columns and _model_columns != FEATURE_COLUMNS:
    raise RuntimeError(
        "feature_columns.pkl does not match the trained model's feature order."
    )


def _as_float(value, key):
    """Cast a JSON value to float, rejecting booleans and non-numeric strings."""
    if isinstance(value, bool):
        raise ValueError(f"Invalid numeric value for '{key}': {value!r}")
    try:
        return float(value)
    except (TypeError, ValueError):
        raise ValueError(f"Invalid numeric value for '{key}': {value!r}")


def _build_feature_row(payload):
    """Validate the request and return the 30-value row in training order."""
    row = {}
    for key in FEATURE_COLUMNS:
        spec = FEATURE_SPECS[key]
        raw = payload.get(key)

        if raw is None or raw == "":
            value = FEATURE_DEFAULTS[key]
        else:
            value = _as_float(raw, key)

        low = float(spec["absMin"])
        high = float(spec["absMax"])
        # Allow the exact bounds plus half a slider step of rounding slack.
        slack = max(float(spec.get("step", 1)) * 0.5, 1e-9)
        if not (low - slack <= value <= high + slack):
            raise ValueError(
                f"'{key}' must be between {low:g} and {high:g} (got {value:g})."
            )

        row[key] = value

    return row


def api_root(request):
    """Simple index so the base URL is browsable instead of returning a 404."""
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
    """Liveness probe used by the hosting platform's health check."""
    return JsonResponse({"status": "ok"})


def get_features(request):
    """Expose the feature metadata that drives the frontend form."""
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed. Use GET."}, status=405)

    return JsonResponse(FEATURE_META)


@csrf_exempt
def predict_energy(request):
    """Predict the household's total load (kW) for the given conditions."""
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed. Use POST."}, status=405)

    try:
        try:
            payload = json.loads(request.body or b"{}")
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Invalid JSON body: {exc}")

        if not isinstance(payload, dict):
            raise ValueError("Request body must be a JSON object.")

        row = _build_feature_row(payload)
        input_df = pd.DataFrame([row], columns=FEATURE_COLUMNS)

        prediction = float(model.predict(input_df)[0])
        predicted_kw = round(max(0.0, prediction), 4)

        return JsonResponse(
            {
                "predicted_kw": predicted_kw,
                # Kept for backwards compatibility with older clients.
                "predicted_kwh": predicted_kw,
                "target": FEATURE_META["target"]["name"],
                "model": FEATURE_META["model"]["name"],
                "inputs": row,
            }
        )
    except Exception as exc:  # noqa: BLE001 - surface the reason to the client
        return JsonResponse({"error": str(exc)}, status=400)


def get_metrics(request):
    """Return the stored comparison metrics for every trained model."""
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed. Use GET."}, status=405)

    return JsonResponse({"metrics": metrics_data})
