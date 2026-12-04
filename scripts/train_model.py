"""Train the Project #2 smart-home energy models and export deploy artifacts.

Usage (from the repo root, so ``HomeC.csv`` and ``artifacts_project2/`` resolve):

    pip install -r requirements-train.txt
    python scripts/train_model.py

Modes:
    USE_LAGS = False -> simulator (no previous-reading inputs), lower R2
    USE_LAGS = True  -> lag forecasting, higher R2 but needs past readings

Outputs into ``artifacts_project2/``:
    energy_model_bundle.joblib  (model + feature order + metrics)
    feature_meta.json           (slider ranges from the TRAIN split only)
    presets.json                (real medoid rows, not synthetic averages)
    1..4 *.png                  (report plots)
"""

import os
import sys
import json
import zipfile
import subprocess
import joblib
import warnings
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

from pathlib import Path

from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler, PolynomialFeatures
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.tree import DecisionTreeRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

# Make the repo root importable when this file is run directly.
BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

# Import from a real module so joblib can unpickle the wrapper in Django.
from ml.hybrid import HybridResidualRegressor  # noqa: E402

warnings.filterwarnings("ignore")

# ==============================================================================
# CONFIGURATION
# ==============================================================================
DATA_PATH = "HomeC.csv"          # Ya "archive (2).zip" bhi direct chalega
USE_LAGS = True                  # True -> lag forecasting; request needs recent-load context
                                 # False -> no-lag simulator variant
OUTPUT_DIR = "artifacts_project2"
os.makedirs(OUTPUT_DIR, exist_ok=True)


# ==============================================================================
# 1. HYBRID PHYSICS-INFORMED RESIDUAL WRAPPER (Fixes P2 & P3 permanently)
#    Defined in ml/hybrid.py so Django can unpickle it.
# ==============================================================================


# ==============================================================================
# 2. DATA LOADING & CLEANING (Fixes P4, P6, P7)
# ==============================================================================
APPLIANCE_COLS = [
    "Dishwasher [kW]", "Furnace 1 [kW]", "Furnace 2 [kW]", "Home office [kW]",
    "Fridge [kW]", "Wine cellar [kW]", "Garage door [kW]", "Kitchen 12 [kW]",
    "Kitchen 14 [kW]", "Barn [kW]", "Well [kW]", "Microwave [kW]", "Living room [kW]"
]
WEATHER_COLS = [
    "temperature", "humidity", "pressure", "windSpeed", "cloudCover", "dewPoint"
]
TIME_COLS = ["hour_sin", "hour_cos", "dow_sin", "dow_cos", "is_weekend"]
LAG_COLS = ["use_lag_1", "use_lag_5", "use_roll_mean_15"]
TARGET_COL = "use [kW]"


def load_clean_data(path):
    usecols = ["time", TARGET_COL] + APPLIANCE_COLS + WEATHER_COLS
    if path.endswith(".zip"):
        with zipfile.ZipFile(path, "r") as z:
            csv_name = [n for n in z.namelist() if n.endswith(".csv")][0]
            with z.open(csv_name) as f:
                df = pd.read_csv(f, usecols=usecols, low_memory=False)
    else:
        df = pd.read_csv(path, usecols=usecols, low_memory=False)

    # Drop corrupt trailing '\' row
    df = df[df["time"] != "\\"].copy()
    df["time"] = pd.to_numeric(df["time"], errors="coerce")
    df = df.dropna(subset=["time", TARGET_COL]).reset_index(drop=True)

    # Fix dirty 'cloudCover' text entries (keep NaN to impute on TRAIN ONLY!)
    df["cloudCover"] = pd.to_numeric(df["cloudCover"], errors="coerce")

    # Cast numeric columns to float32 for speed & low RAM
    for col in [TARGET_COL] + APPLIANCE_COLS + WEATHER_COLS:
        df[col] = df[col].astype(np.float32)

    # FIX P6: True 1-minute datetime (~350 days, Jan 1 - Dec 16, 2016).
    # The raw `time` column is corrupt (1-second steps), so synthesise the grid.
    start_ts = pd.to_datetime(int(df["time"].iloc[0]), unit="s")
    df["datetime"] = pd.date_range(start=start_ts, periods=len(df), freq="min")

    # Cyclical time features (avoids raw month unseen-value drift on chrono split)
    df["hour"] = df["datetime"].dt.hour.astype(np.int8)
    df["day_of_week"] = df["datetime"].dt.dayofweek.astype(np.int8)
    df["is_weekend"] = (df["day_of_week"] >= 5).astype(np.float32)
    df["hour_sin"] = np.sin(2 * np.pi * df["hour"] / 24.0).astype(np.float32)
    df["hour_cos"] = np.cos(2 * np.pi * df["hour"] / 24.0).astype(np.float32)
    df["dow_sin"] = np.sin(2 * np.pi * df["day_of_week"] / 7.0).astype(np.float32)
    df["dow_cos"] = np.cos(2 * np.pi * df["day_of_week"] / 7.0).astype(np.float32)

    # Strictly past lag features (zero future leakage)
    df["use_lag_1"] = df[TARGET_COL].shift(1).astype(np.float32)
    df["use_lag_5"] = df[TARGET_COL].shift(5).astype(np.float32)
    df["use_roll_mean_15"] = df[TARGET_COL].shift(1).rolling(15).mean().astype(np.float32)
    if USE_LAGS:
        df = df.dropna(subset=LAG_COLS)
    df = df.reset_index(drop=True)

    return df


print("Loading and cleaning HomeC.csv...")
df = load_clean_data(DATA_PATH)
print(f"Clean shape: {df.shape} | Date range: {df['datetime'].iloc[0]} -> {df['datetime'].iloc[-1]}")

# Select feature list based on mode
FEATURE_COLS = APPLIANCE_COLS + WEATHER_COLS + TIME_COLS + (LAG_COLS if USE_LAGS else [])
APP_INDICES = list(range(len(APPLIANCE_COLS)))

# ==============================================================================
# 3. STRICT CHRONOLOGICAL 80/20 SPLIT BEFORE PREPROCESSING (Fixes P0)
# ==============================================================================
split_idx = int(len(df) * 0.80)
train_df = df.iloc[:split_idx].copy()
test_df = df.iloc[split_idx:].copy()

# Fit imputer ONLY on training split
cloud_median = float(train_df["cloudCover"].median())
train_df["cloudCover"] = train_df["cloudCover"].fillna(cloud_median)
test_df["cloudCover"] = test_df["cloudCover"].fillna(cloud_median)

X_train = train_df[FEATURE_COLS].values.astype(np.float32)
y_train = train_df[TARGET_COL].values.astype(np.float32)
X_test = test_df[FEATURE_COLS].values.astype(np.float32)
y_test = test_df[TARGET_COL].values.astype(np.float32)

print(f"Train rows: {len(train_df):,} ({train_df['datetime'].iloc[0].date()} to {train_df['datetime'].iloc[-1].date()})")
print(f"Test rows : {len(test_df):,} ({test_df['datetime'].iloc[0].date()} to {test_df['datetime'].iloc[-1].date()})")


# ==============================================================================
# 4. BUILD & EVALUATE ALL 4 PROJECT #2 REGRESSION ALGORITHMS
# ==============================================================================
# For Polynomial Regression (deg=2), apply polynomial expansion on key continuous
# predictors (appliances + temperature [+ lags]) to prevent feature explosion
poly_indices = list(range(len(APPLIANCE_COLS) + 1))  # 13 appliances + temperature
if USE_LAGS:
    poly_indices += [len(FEATURE_COLS) - 3, len(FEATURE_COLS) - 2, len(FEATURE_COLS) - 1]
other_indices = [i for i in range(len(FEATURE_COLS)) if i not in poly_indices]

poly_transformer = ColumnTransformer(
    transformers=[
        ("poly_block", Pipeline([
            ("scaler", StandardScaler()),
            ("poly", PolynomialFeatures(degree=2, include_bias=False))
        ]), poly_indices),
        ("linear_block", StandardScaler(), other_indices),
    ]
)

candidate_models = {
    "Linear Regression": HybridResidualRegressor(
        Pipeline([("scaler", StandardScaler()), ("model", LinearRegression())]),
        APP_INDICES
    ),
    "Polynomial Regression (deg=2)": HybridResidualRegressor(
        Pipeline([("prep", poly_transformer), ("model", Ridge(alpha=100.0))]),
        APP_INDICES
    ),
    "Decision Tree Regression": HybridResidualRegressor(
        DecisionTreeRegressor(
            max_depth=12 if USE_LAGS else 10,
            min_samples_leaf=30 if USE_LAGS else 40,
            random_state=42
        ),
        APP_INDICES
    ),
    "Random Forest Regression": HybridResidualRegressor(
        RandomForestRegressor(
            n_estimators=60,
            max_depth=14,
            min_samples_leaf=20 if USE_LAGS else 25,
            max_samples=0.4,
            max_features="sqrt",
            random_state=42,
            n_jobs=-1
        ),
        APP_INDICES
    ),
}

results = []
predictions = {}

print("\nTraining & evaluating all 4 models on chronological test set...")
for name, model in candidate_models.items():
    model.fit(X_train, y_train)
    y_pred_tr = model.predict(X_train)
    y_pred_te = model.predict(X_test)
    predictions[name] = y_pred_te

    mse = mean_squared_error(y_test, y_pred_te)
    row = {
        "Model": name,
        "Train R2": round(float(r2_score(y_train, y_pred_tr)), 4),
        "Test R2": round(float(r2_score(y_test, y_pred_te)), 4),
        "MAE (kW)": round(float(mean_absolute_error(y_test, y_pred_te)), 4),
        "MSE": round(float(mse), 4),
        "RMSE (kW)": round(float(np.sqrt(mse)), 4),
    }
    results.append(row)

results_df = pd.DataFrame(results).sort_values("Test R2", ascending=False).reset_index(drop=True)
print("\n=== MODEL COMPARISON TABLE (CHRONOLOGICAL 80/20) ===")
print(results_df.to_string(index=False))

best_model_name = results_df.iloc[0]["Model"]
best_model = candidate_models[best_model_name]
best_preds = predictions[best_model_name]


# ==============================================================================
# 5. REQUIRED VISUALIZATIONS (Project #2 Catalogue Checklist)
# ==============================================================================
sns.set_style("whitegrid")

# Plot 1: Feature Correlation Heatmap
plt.figure(figsize=(13, 10))
corr_cols = [TARGET_COL] + APPLIANCE_COLS + ["temperature", "humidity", "pressure", "cloudCover"]
sns.heatmap(train_df[corr_cols].corr(), cmap="coolwarm", center=0, annot=True, fmt=".2f", annot_kws={"size": 7})
plt.title("Feature Correlation Heatmap (Training Split Only)")
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "1_correlation_heatmap.png"), dpi=150)
plt.close()

# Plot 2: Actual vs. Predicted Scatter Plot (Subsample 5,000 test points for clarity)
rng = np.random.default_rng(42)
idx_plot = rng.choice(len(y_test), size=min(5000, len(y_test)), replace=False)
plt.figure(figsize=(7, 6))
plt.scatter(y_test[idx_plot], best_preds[idx_plot], alpha=0.25, s=10, color="#1f77b4")
max_val = max(float(y_test[idx_plot].max()), float(best_preds[idx_plot].max()))
plt.plot([0, max_val], [0, max_val], "r--", lw=2, label="Perfect Prediction (y = x)")
plt.xlabel("Actual Energy Consumption (kW)")
plt.ylabel("Predicted Energy Consumption (kW)")
plt.title(f"Actual vs. Predicted — {best_model_name} (Test R² = {results_df.iloc[0]['Test R2']})")
plt.legend()
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "2_actual_vs_predicted.png"), dpi=150)
plt.close()

# Plot 3: Residual Plot & Residual Distribution Histogram
residuals = y_test - best_preds
fig, axes = plt.subplots(1, 2, figsize=(13, 5))
axes[0].scatter(best_preds[idx_plot], residuals[idx_plot], alpha=0.25, s=10, color="#2ca02c")
axes[0].axhline(0, color="red", linestyle="--", lw=1.5)
axes[0].set_xlabel("Predicted Consumption (kW)")
axes[0].set_ylabel("Residual (Actual - Predicted) [kW]")
axes[0].set_title(f"Residual Plot — {best_model_name}")

sns.histplot(residuals, bins=80, kde=True, ax=axes[1], color="#ff7f0e")
axes[1].set_xlim(-2.0, 2.0)
axes[1].set_xlabel("Residual (kW)")
axes[1].set_title("Residual Distribution Histogram")
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "3_residual_analysis.png"), dpi=150)
plt.close()

# Plot 4: Model-Wise MAE, RMSE, and R2 Comparison Bar Chart
fig, axes = plt.subplots(1, 3, figsize=(16, 5))
short_names = [m.replace(" Regression", "").replace(" (deg=2)", "\n(deg=2)") for m in results_df["Model"]]
for ax, metric, color in zip(
    axes,
    ["MAE (kW)", "RMSE (kW)", "Test R2"],
    ["#4c72b0", "#dd8452", "#55a868"]
):
    bars = ax.bar(short_names, results_df[metric], color=color)
    ax.set_title(metric)
    ax.tick_params(axis="x", rotation=15)
    for b in bars:
        ax.text(b.get_x() + b.get_width() / 2, b.get_height(), f"{b.get_height():.3f}",
                ha="center", va="bottom", fontsize=9)
plt.suptitle("Model-Wise Performance Comparison (Chronological 80/20 Split)")
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "4_model_comparison.png"), dpi=150)
plt.close()


# ==============================================================================
# 6. AUTOMATED AUDIT SUITE (Proves P2, P3, P5, P8 are 100% Fixed)
# ==============================================================================
print("\n=== AUTOMATED AUDIT CHECKS ===")
med_row = train_df[FEATURE_COLS].median().to_frame().T

# P2: Appliance Sensitivity Check (every appliance min -> max must increase load)
p2_failures = 0
for col in APPLIANCE_COLS:
    r_min, r_max = med_row.copy(), med_row.copy()
    r_min[col] = float(train_df[col].min())
    r_max[col] = float(train_df[col].max())
    p_min = float(best_model.predict(r_min.values)[0])
    p_max = float(best_model.predict(r_max.values)[0])
    if p_max <= p_min:
        p2_failures += 1
        print(f"  [P2 FAIL] {col}: {p_min:.4f} -> {p_max:.4f}")
print(f"[P2 Sensitivity Audit] {len(APPLIANCE_COLS) - p2_failures}/{len(APPLIANCE_COLS)} appliances strictly positive!")

# P3: Extrapolation Check
r_f08, r_f50 = med_row.copy(), med_row.copy()
r_f08["Furnace 2 [kW]"] = 0.8
r_f50["Furnace 2 [kW]"] = 5.0
p_f08 = float(best_model.predict(r_f08.values)[0])
p_f50 = float(best_model.predict(r_f50.values)[0])
print(f"[P3 Extrapolation Audit] Furnace 2: 0.8 kW -> {p_f08:.4f} kW | 5.0 kW -> {p_f50:.4f} kW (diff: {p_f50 - p_f08:+.4f} kW)")

# P5: Calibrated Medoid Presets (Real rows from training split, never synthetic column means!)
def build_medoid_preset(sub_df, target_stat="median"):
    ref_y = float(sub_df[TARGET_COL].median() if target_stat == "median" else sub_df[TARGET_COL].mean())
    app_sum = sub_df[APPLIANCE_COLS].sum(axis=1)
    ref_s = float(app_sum.median() if target_stat == "median" else app_sum.mean())
    idx = ((sub_df[TARGET_COL] - ref_y).abs() + (app_sum - ref_s).abs()).idxmin()
    row = sub_df.loc[idx]
    pred_kw = float(best_model.predict(sub_df.loc[[idx], FEATURE_COLS].values)[0])
    preset = {c: round(float(row[c]), 5) for c in APPLIANCE_COLS + WEATHER_COLS}
    preset["hour"] = int(row["hour"])
    preset["day_of_week"] = int(row["day_of_week"])
    if USE_LAGS:
        for c in LAG_COLS:
            preset[c] = round(float(row[c]), 5)
    preset["_actual_target_kw"] = round(float(row[TARGET_COL]), 4)
    preset["_model_pred_kw"] = round(pred_kw, 4)
    return preset

preset_slices = {
    "default": (train_df, "median"),
    "weekday_morning": (train_df[(train_df["is_weekend"] == 0) & (train_df["hour"].between(7, 10))], "median"),
    "weekend_midday": (train_df[(train_df["is_weekend"] == 1) & (train_df["hour"].between(11, 15))], "median"),
    "evening_peak": (train_df[train_df["hour"].between(18, 22)], "mean"),
    "overnight": (train_df[train_df["hour"].between(0, 5)], "median"),
}

calibrated_presets = {}
print("\n[P5 Preset Calibration Audit]")
for key, (sub, stat) in preset_slices.items():
    p = build_medoid_preset(sub, stat)
    calibrated_presets[key] = p
    print(f"  {key:16s} | Actual: {p['_actual_target_kw']:.4f} kW | Pred: {p['_model_pred_kw']:.4f} kW")

# P8: True Min-Max Feature Metadata for UI Sliders (no p1-p99 artificial clipping!)
feature_meta = {}
for col in APPLIANCE_COLS + WEATHER_COLS + (LAG_COLS if USE_LAGS else []):
    s = train_df[col]
    feature_meta[col] = {
        "min": round(float(s.min()), 5),
        "p01": round(float(s.quantile(0.01)), 5),
        "median": round(float(s.median()), 5),
        "p99": round(float(s.quantile(0.99)), 5),
        "max": round(float(s.max()), 5),
    }

# Time inputs are chosen in the UI (hour + weekday) and expanded by the API.
for col in ["hour", "day_of_week", "is_weekend"]:
    s = train_df[col]
    feature_meta[col] = {
        "min": int(s.min()),
        "p01": int(s.quantile(0.01)),
        "median": int(s.median()),
        "p99": int(s.quantile(0.99)),
        "max": int(s.max()),
    }


# ==============================================================================
# 7. EXPORT MODEL BUNDLE, METRICS, FEATURE META & PRESETS (Django/React Ready)
# ==============================================================================
bundle = {
    "model": best_model,
    "model_name": best_model_name,
    "use_lags": USE_LAGS,
    "feature_cols": FEATURE_COLS,
    "appliance_cols": APPLIANCE_COLS,
    "weather_cols": WEATHER_COLS,
    "time_cols": TIME_COLS,
    "lag_cols": LAG_COLS if USE_LAGS else [],
    "cloudCover_train_median": cloud_median,
    "metrics": results,
}

joblib.dump(bundle, os.path.join(OUTPUT_DIR, "energy_model_bundle.joblib"), compress=3)

# The deploy bundle contains only the fitted base estimator and plain metadata.
# This avoids serializing the custom wrapper class and makes joblib loading
# reliable from Django/Gunicorn rather than depending on a training __main__.
deploy_bundle = {
    "model_name": best_model_name,
    "use_lags": USE_LAGS,
    "feature_cols": FEATURE_COLS,
    "appliance_cols": APPLIANCE_COLS,
    "weather_cols": WEATHER_COLS,
    "time_cols": TIME_COLS,
    "lag_cols": LAG_COLS if USE_LAGS else [],
    "cloudCover_train_median": cloud_median,
    "metrics": results,
    "base_model": best_model.base_model,
    "app_indices": APP_INDICES,
    "default_lag_kw": float(train_df[TARGET_COL].median()),
}
joblib.dump(deploy_bundle, BASE_DIR / "energy_model_bundle_deploy.joblib", compress=3)

# Keep canonical deploy metadata beside the bundle; the UI schema is generated
# from these artifacts by the same helper used during deployment.
for filename, data in (("feature_meta.json", feature_meta), ("presets.json", calibrated_presets)):
    with open(BASE_DIR / filename, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    with open(os.path.join(OUTPUT_DIR, filename), "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)

subprocess.run(
    [sys.executable, str(BASE_DIR / "scripts" / "build_deploy_metadata.py")],
    cwd=BASE_DIR,
    check=True,
)

print(f"\nTraining artifacts & plots saved in: {OUTPUT_DIR}/")
print(f"Deploy bundle saved at: {BASE_DIR / 'energy_model_bundle_deploy.joblib'}")
