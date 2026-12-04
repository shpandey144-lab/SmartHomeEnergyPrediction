"""Build `feature_meta.json` from the HomeC dataset.

Run once (locally) after training a new model:

    python scripts/build_feature_meta.py

The generated file is the single source of truth for:

* the backend  -> accepted feature columns, hard bounds and defaults
* the frontend -> slider ranges, labels, units and demo presets

It is written to the repo root and copied into the frontend. The dataset
itself (HomeC.csv) is NOT committed.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
CSV_PATH = BASE_DIR / "HomeC.csv"
OUT_PATH = BASE_DIR / "feature_meta.json"
FRONTEND_PATH = BASE_DIR / "frontend" / "src" / "lib" / "featureMeta.json"

APPLIANCE_LABELS = {
    "gen [kW]": "Generator",
    "Dishwasher [kW]": "Dishwasher",
    "Furnace 1 [kW]": "Furnace 1",
    "Furnace 2 [kW]": "Furnace 2",
    "Home office [kW]": "Home office",
    "Fridge [kW]": "Fridge",
    "Wine cellar [kW]": "Wine cellar",
    "Garage door [kW]": "Garage door",
    "Kitchen 12 [kW]": "Kitchen 12",
    "Kitchen 14 [kW]": "Kitchen 14",
    "Kitchen 38 [kW]": "Kitchen 38",
    "Barn [kW]": "Barn",
    "Well [kW]": "Well pump",
    "Microwave [kW]": "Microwave",
    "Living room [kW]": "Living room",
    "Solar [kW]": "Solar panels",
}

# key -> (label, unit, slider step)
WEATHER_LABELS = {
    "temperature": ("Temperature", "°F", 0.5),
    "humidity": ("Humidity (0–1)", "", 0.01),
    "visibility": ("Visibility", "km", 0.5),
    "apparentTemperature": ("Feels like", "°F", 0.5),
    "pressure": ("Pressure", "mb", 1),
    "windSpeed": ("Wind speed", "km/h", 0.5),
    "windBearing": ("Wind bearing", "°", 5),
    "precipIntensity": ("Precipitation", "mm/h", 0.01),
    "dewPoint": ("Dew point", "°F", 0.5),
    "precipProbability": ("Precip. chance (0–1)", "", 0.01),
}

TIME_LABELS = {
    "hour": ("Hour of day", "", 1),
    "day": ("Day (1–7 Jan)", "", 1),
    "month": ("Month", "", 1),
    "day_of_week": ("Weekday index", "", 1),
}

# Exact order produced by the training notebook.
FEATURE_COLUMNS = [
    "gen [kW]", "Dishwasher [kW]", "Furnace 1 [kW]", "Furnace 2 [kW]",
    "Home office [kW]", "Fridge [kW]", "Wine cellar [kW]", "Garage door [kW]",
    "Kitchen 12 [kW]", "Kitchen 14 [kW]", "Kitchen 38 [kW]", "Barn [kW]",
    "Well [kW]", "Microwave [kW]", "Living room [kW]", "Solar [kW]",
    "temperature", "humidity", "visibility", "apparentTemperature", "pressure",
    "windSpeed", "windBearing", "precipIntensity", "dewPoint",
    "precipProbability", "hour", "day", "month", "day_of_week",
]

# 2016-01-01 (day 1 of the training week) was a Friday -> weekday index 4.
FIRST_DAY_OF_WEEK = 4


def round_to(value: float, step: float) -> float:
    if step <= 0:
        return float(value)
    return round(round(float(value) / step) * step, 6)


def slider_bounds(series: pd.Series, step: float, floor_zero: bool):
    """1st/99th percentile rounded to a slider step."""
    low = float(series.quantile(0.01))
    high = float(series.quantile(0.99))
    if floor_zero:
        low = 0.0
    low = round_to(low, step)
    high = round_to(high, step)
    if high <= low:
        high = low + step
    return low, high


def decimals_for(step: float) -> int:
    if step >= 1:
        return 0
    if step >= 0.1:
        return 1
    return 2


def main() -> None:
    df = pd.read_csv(CSV_PATH, low_memory=False)

    # Drop the stray footer row that ships with the Kaggle file.
    df = df[df["time"] != "\\"].copy()
    df["time"] = pd.to_numeric(df["time"], errors="coerce")
    df = df.dropna(subset=["time"])

    # Recreate the notebook's time features.
    dt = pd.to_datetime(df["time"], unit="s")
    df["hour"] = dt.dt.hour
    df["day"] = dt.dt.day
    df["month"] = dt.dt.month
    df["day_of_week"] = dt.dt.day_of_week

    df = df.dropna(subset=FEATURE_COLUMNS)
    print(f"rows used: {len(df):,}")

    groups = {"time": [], "weather": [], "appliance": []}
    time_defaults = {}

    for key in FEATURE_COLUMNS:
        series = df[key].astype(float)
        abs_low = float(series.min())
        abs_high = float(series.max())

        if key in APPLIANCE_LABELS:
            group, label, unit, step = "appliance", APPLIANCE_LABELS[key], "kW", 0.05
            if key in ("Fridge [kW]", "Wine cellar [kW]", "Kitchen 12 [kW]"):
                step = 0.01
            floor_zero = True
        elif key in WEATHER_LABELS:
            label, unit, step = WEATHER_LABELS[key]
            group = "weather"
            floor_zero = key in ("humidity", "precipIntensity", "precipProbability")
        else:
            label, unit, step = TIME_LABELS[key]
            group = "time"
            floor_zero = False

        if group == "time":
            # Time controls are exact, small integer domains — use the real
            # min/max instead of percentiles (e.g. day 1..7, not 1..6).
            low, high = round_to(abs_low, step), round_to(abs_high, step)
        else:
            low, high = slider_bounds(series, step, floor_zero)
        default = round_to(float(series.median()), step)
        default = min(max(default, low), high)

        if key == "day_of_week":
            # Keep the derived weekday consistent with the selected day.
            default = (FIRST_DAY_OF_WEEK + time_defaults["day"] - 1) % 7
        time_defaults[key] = default

        feature = {
            "key": key,
            "label": label,
            "unit": unit,
            "min": low,
            "max": high,
            "absMin": round(abs_low, 6),
            "absMax": round(abs_high, 6),
            "step": step,
            "decimals": decimals_for(step),
            "default": default,
        }

        # Month is constant in the training week and the weekday is derived
        # from `day`, so neither is user-editable.
        if key == "month":
            feature["hidden"] = True
            feature["min"] = 1
            feature["max"] = 1
            feature["default"] = 1
        if key == "day_of_week":
            feature["hidden"] = True

        groups[group].append(feature)

    def averaged(mask: pd.Series) -> dict:
        subset = df[mask]
        if subset.empty:
            subset = df
        values = {}
        for key in FEATURE_COLUMNS:
            if key in APPLIANCE_LABELS:
                step = 0.01 if key in (
                    "Fridge [kW]", "Wine cellar [kW]", "Kitchen 12 [kW]"
                ) else 0.05
            elif key in WEATHER_LABELS:
                step = WEATHER_LABELS[key][2]
            else:
                step = 1.0
            values[key] = round_to(float(subset[key].mean()), step)
        return values

    def preset(pid, label, hint, mask, hour, day):
        values = averaged(mask)
        values["hour"] = hour
        values["day"] = day
        values["day_of_week"] = (FIRST_DAY_OF_WEEK + day - 1) % 7
        values["month"] = 1
        return {"id": pid, "label": label, "hint": hint, "values": values}

    presets = [
        preset(
            "weekday_morning",
            "Weekday morning",
            "Getting ready for work",
            df["day_of_week"].between(0, 4) & df["hour"].between(6, 9),
            hour=7,
            day=4,
        ),
        preset(
            "weekend_midday",
            "Weekend midday",
            "Home all day, laundry + cooking",
            df["day_of_week"].between(5, 6) & df["hour"].between(11, 15),
            hour=13,
            day=2,
        ),
        preset(
            "evening_peak",
            "Evening peak",
            "Dinner, heating and appliances",
            df["hour"].between(18, 21),
            hour=19,
            day=5,
        ),
        preset(
            "night",
            "Overnight",
            "Baseline load while everyone sleeps",
            df["hour"].between(0, 5),
            hour=2,
            day=6,
        ),
    ]

    payload = {
        "target": {
            "name": "House overall [kW]",
            "label": "Total household load",
            "unit": "kW",
        },
        "dataset": {
            "name": "HomeC (Smart Home Energy Consumption)",
            "rows": int(len(df)),
            "from": str(dt.min()),
            "to": str(dt.max()),
            "note": (
                "The training week covers 1-7 January 2016 only, so the month "
                "is fixed to January and the day feature selects one of those "
                "seven days."
            ),
        },
        "model": {
            "name": "Random Forest",
            "algorithm": "RandomForestRegressor",
            "features": len(FEATURE_COLUMNS),
            "estimators": 100,
            "maxDepth": 15,
        },
        "groups": [
            {
                "id": "time",
                "label": "Time",
                "description": "Pick the hour and the day inside the training week.",
                "features": groups["time"],
            },
            {
                "id": "weather",
                "label": "Weather",
                "description": "Outdoor conditions recorded alongside the meter.",
                "features": groups["weather"],
            },
            {
                "id": "appliance",
                "label": "Appliance loads",
                "description": "Instantaneous draw of each monitored circuit (kW).",
                "features": groups["appliance"],
            },
        ],
        "presets": presets,
    }

    text = json.dumps(payload, indent=2)
    OUT_PATH.write_text(text, encoding="utf-8")
    FRONTEND_PATH.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(OUT_PATH, FRONTEND_PATH)
    print(f"wrote {OUT_PATH}")
    print(f"wrote {FRONTEND_PATH}")


if __name__ == "__main__":
    main()
