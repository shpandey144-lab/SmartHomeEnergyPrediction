import json
from pathlib import Path

import joblib
import pandas as pd
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt

BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = BASE_DIR / "energy_model.joblib"
METRICS_PATH = BASE_DIR / "model_metrics.json"

# Load the ML artifacts once at module startup.
model = joblib.load(MODEL_PATH)
with open(METRICS_PATH, "r", encoding="utf-8") as metrics_file:
    metrics_data = json.load(metrics_file)

# Exact column names/order used when the pipeline was trained.
FEATURE_COLUMNS = [
    "Appliance Type",
    "Outdoor Temperature (°C)",
    "Season",
    "Household Size",
    "Hour",
    "Month",
    "DayOfWeek",
]

APPLIANCE_TYPES = {
    "Air Conditioning",
    "Computer",
    "Dishwasher",
    "Fridge",
    "Heater",
    "Lights",
    "Microwave",
    "Oven",
    "TV",
    "Washing Machine",
}
SEASONS = {"Fall", "Spring", "Summer", "Winter"}


def _require(payload, key, caster, label=None):
    """Return payload[key] cast with `caster`, raising ValueError when absent/invalid."""
    if key not in payload or payload[key] is None or payload[key] == "":
        raise ValueError(f"Missing required field: '{key}'")
    try:
        return caster(payload[key])
    except (TypeError, ValueError):
        raise ValueError(f"Invalid value for '{key}': {payload[key]!r}")


def _in_range(value, name, low, high):
    if not low <= value <= high:
        raise ValueError(f"'{name}' must be between {low} and {high} (got {value}).")
    return value


def api_root(request):
    """Simple index so the base URL is browsable instead of returning a 404."""
    return JsonResponse(
        {
            "project": "Smart Home Energy Consumption Prediction API",
            "status": "ok",
            "endpoints": {
                "predict": {"method": "POST", "path": "/api/predict/"},
                "metrics": {"method": "GET", "path": "/api/metrics/"},
                "admin": {"method": "GET", "path": "/admin/"},
            },
        }
    )


def healthz(request):
    """Liveness probe used by the hosting platform's health check."""
    return JsonResponse({"status": "ok"})


@csrf_exempt
def predict_energy(request):
    """Predict household energy consumption (kWh) for the given conditions."""
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed. Use POST."}, status=405)

    try:
        try:
            payload = json.loads(request.body or b"{}")
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Invalid JSON body: {exc}")

        if not isinstance(payload, dict):
            raise ValueError("Request body must be a JSON object.")

        appliance_type = _require(payload, "appliance_type", str).strip()
        temperature = _require(payload, "temperature", float)
        season = _require(payload, "season", str).strip()
        household_size = _require(payload, "household_size", int)
        hour = _require(payload, "hour", int)
        month = _require(payload, "month", int)
        day_of_week = _require(payload, "day_of_week", int)

        if appliance_type not in APPLIANCE_TYPES:
            raise ValueError(
                f"Unknown appliance_type: {appliance_type!r}. "
                f"Expected one of: {', '.join(sorted(APPLIANCE_TYPES))}."
            )
        if season not in SEASONS:
            raise ValueError(
                f"Unknown season: {season!r}. "
                f"Expected one of: {', '.join(sorted(SEASONS))}."
            )

        _in_range(household_size, "household_size", 1, 20)
        _in_range(hour, "hour", 0, 23)
        _in_range(month, "month", 1, 12)
        _in_range(day_of_week, "day_of_week", 0, 6)

        input_df = pd.DataFrame(
            [
                {
                    "Appliance Type": appliance_type,
                    "Outdoor Temperature (°C)": temperature,
                    "Season": season,
                    "Household Size": household_size,
                    "Hour": hour,
                    "Month": month,
                    "DayOfWeek": day_of_week,
                }
            ],
            columns=FEATURE_COLUMNS,
        )

        prediction = model.predict(input_df)[0]
        predicted_kwh = round(max(0.0, float(prediction)), 4)

        return JsonResponse({"predicted_kwh": predicted_kwh})
    except Exception as exc:  # noqa: BLE001 - surface the reason to the client
        return JsonResponse({"error": str(exc)}, status=400)


def get_metrics(request):
    """Return the stored comparison metrics for every trained model."""
    if request.method != "GET":
        return JsonResponse({"error": "Method not allowed. Use GET."}, status=405)

    return JsonResponse({"metrics": metrics_data})
