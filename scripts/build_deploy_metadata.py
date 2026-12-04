"""Generate backend/frontend metadata from the canonical deploy artifacts.

Run after training or replacing an artifact bundle:
    python scripts/build_deploy_metadata.py
"""

import json
from pathlib import Path

import joblib

ROOT = Path(__file__).resolve().parent.parent
BUNDLE_PATH = ROOT / "energy_model_bundle_deploy.joblib"
FEATURES_PATH = ROOT / "feature_meta.json"
PRESETS_PATH = ROOT / "presets.json"
OUTPUTS = [ROOT / "feature_ui_meta.json", ROOT / "frontend/src/lib/featureMeta.json"]

APPLIANCE_LABELS = {
    "Dishwasher [kW]": "Dishwasher",
    "Furnace 1 [kW]": "Furnace 1",
    "Furnace 2 [kW]": "Furnace 2",
    "Home office [kW]": "Home office",
    "Fridge [kW]": "Fridge",
    "Wine cellar [kW]": "Wine cellar",
    "Garage door [kW]": "Garage door",
    "Kitchen 12 [kW]": "Kitchen 12",
    "Kitchen 14 [kW]": "Kitchen 14",
    "Barn [kW]": "Barn",
    "Well [kW]": "Well pump",
    "Microwave [kW]": "Microwave",
    "Living room [kW]": "Living room",
}
WEATHER_LABELS = {
    "temperature": ("Outdoor temperature", "°F"),
    "humidity": ("Humidity", "fraction"),
    "pressure": ("Pressure", "hPa"),
    "windSpeed": ("Wind speed", "mph"),
    "cloudCover": ("Cloud cover", "fraction"),
    "dewPoint": ("Dew point", "°F"),
}
LAG_LABELS = {
    "use_lag_1": "Load 1 minute ago",
    "use_lag_5": "Load 5 minutes ago",
    "use_roll_mean_15": "15-minute prior mean",
}
PRESET_LABELS = {
    "default": ("Typical home", "A representative training example"),
    "weekday_morning": ("Weekday morning", "Typical weekday conditions"),
    "weekend_midday": ("Weekend midday", "Typical weekend conditions"),
    "evening_peak": ("Evening peak", "Representative evening load"),
    "overnight": ("Overnight", "Representative overnight load"),
}
FIRST_DAY_OF_WEEK = 4  # Jan 1, 2016 was Friday (Python weekday index 4).


def _feature(key, label, spec, default, unit, decimals, *, integer=False):
    true_min = float(spec["min"])
    true_max = float(spec["max"])
    slider_min = float(spec.get("p01", true_min))
    slider_max = float(spec.get("p99", true_max))
    if slider_min >= slider_max:
        slider_min, slider_max = true_min, true_max
    if slider_min >= slider_max:
        slider_min -= 0.5
        slider_max += 0.5
    return {
        "key": key,
        "label": label,
        "min": int(slider_min) if integer else round(slider_min, decimals),
        "max": int(slider_max) if integer else round(slider_max, decimals),
        "absMin": int(true_min) if integer else round(true_min, decimals + 2),
        "absMax": int(true_max) if integer else round(true_max, decimals + 2),
        "step": 1 if integer or decimals == 0 else (0.001 if decimals >= 3 else 0.1 if decimals == 1 else 0.01),
        "default": int(round(float(default))) if integer else round(float(default), decimals),
        "unit": unit,
        "decimals": decimals,
    }


def main():
    if not BUNDLE_PATH.is_file():
        raise FileNotFoundError(f"Missing deploy bundle: {BUNDLE_PATH}")
    bundle = joblib.load(BUNDLE_PATH)
    feature_specs = json.loads(FEATURES_PATH.read_text(encoding="utf-8"))
    raw_presets = json.loads(PRESETS_PATH.read_text(encoding="utf-8"))

    use_lags = bool(bundle["use_lags"])
    lag_columns = list(bundle.get("lag_cols", [])) if use_lags else []
    default_preset = raw_presets.get("default", {})
    features_by_key = {}

    time_features = [
        {
            "key": "hour",
            "label": "Hour of day",
            "min": 0,
            "max": 23,
            "absMin": 0,
            "absMax": 23,
            "step": 1,
            "default": int(default_preset.get("hour", 12)),
            "unit": "",
            "decimals": 0,
        },
        {
            "key": "day",
            "label": "Day of the week",
            "min": 1,
            "max": 7,
            "absMin": 1,
            "absMax": 7,
            "step": 1,
            "default": ((int(default_preset.get("day_of_week", FIRST_DAY_OF_WEEK)) - FIRST_DAY_OF_WEEK) % 7) + 1,
            "unit": "",
            "decimals": 0,
        },
    ]
    features_by_key.update({feature["key"]: feature for feature in time_features})

    appliance_features = []
    for key in bundle["appliance_cols"]:
        default = default_preset.get(key, feature_specs[key]["median"])
        feature = _feature(key, APPLIANCE_LABELS.get(key, key), feature_specs[key], default, "kW", 3)
        appliance_features.append(feature)
        features_by_key[key] = feature

    weather_features = []
    for key in bundle["weather_cols"]:
        label, unit = WEATHER_LABELS.get(key, (key, ""))
        default = default_preset.get(key, feature_specs[key]["median"])
        decimals = 2 if key in {"humidity", "cloudCover"} else 1
        weather_features.append(_feature(key, label, feature_specs[key], default, unit, decimals))
        features_by_key[key] = weather_features[-1]

    lag_features = []
    for key in lag_columns:
        default = default_preset.get(key, bundle.get("default_lag_kw", feature_specs[key]["median"]))
        lag_features.append(_feature(key, LAG_LABELS.get(key, key), feature_specs[key], default, "kW", 3))
        features_by_key[key] = lag_features[-1]

    groups = [
        {"id": "time", "label": "Time", "features": time_features},
        {"id": "weather", "label": "Weather", "features": weather_features},
        {"id": "appliance", "label": "Appliance loads", "features": appliance_features},
    ]
    if lag_features:
        groups.append({"id": "lags", "label": "Recent household load", "features": lag_features})

    presets = []
    for preset_id, (label, hint) in PRESET_LABELS.items():
        raw = raw_presets.get(preset_id)
        if not raw:
            continue
        values = {key: raw[key] for key in bundle["appliance_cols"] + bundle["weather_cols"] if key in raw}
        values["hour"] = int(raw.get("hour", time_features[0]["default"]))
        dow = int(raw.get("day_of_week", FIRST_DAY_OF_WEEK))
        values["day"] = ((dow - FIRST_DAY_OF_WEEK) % 7) + 1
        for key in lag_columns:
            if key in raw:
                values[key] = raw[key]
        presets.append({"id": preset_id, "label": label, "hint": hint, "values": values})

    model_name = str(bundle["model_name"])
    public_meta = {
        "target": {"name": "Household consumption [kW]", "unit": "kW"},
        "dataset": {
            "name": "HomeC",
            "description": "One-minute household energy readings from 2016.",
        },
        "model": {
            "name": model_name,
            "features": len(bundle["feature_cols"]),
            "use_lags": use_lags,
        },
        "groups": groups,
        "presets": presets,
    }

    encoded = json.dumps(public_meta, indent=2, ensure_ascii=False) + "\n"
    for output in OUTPUTS:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(encoded, encoding="utf-8")
        print(f"Wrote {output.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
