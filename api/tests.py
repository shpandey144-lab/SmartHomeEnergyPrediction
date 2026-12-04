import json
import math

from django.test import TestCase

from .views import (
    APPLIANCE_COLUMNS,
    BUNDLE,
    FEATURE_COLUMNS,
    FEATURE_META,
    FEATURE_SPECS,
    LAG_COLUMNS,
    METRICS,
    _build_inputs,
    _predict_kw,
)


class PredictionApiTests(TestCase):
    def post_json(self, payload):
        return self.client.post(
            "/api/predict/",
            data=json.dumps(payload),
            content_type="application/json",
        )

    def test_default_request_predicts_with_bundle_lag_defaults(self):
        response = self.post_json({})

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertGreaterEqual(body["predicted_kw"], 0)
        self.assertEqual(body["predicted_kw"], body["predicted_kwh"])
        self.assertEqual(body["target"], "Household consumption [kW]")
        self.assertEqual(body["model"], BUNDLE["model_name"])
        self.assertIn("hour", body["inputs"])
        self.assertIn("day_of_week", body["inputs"])
        for key in LAG_COLUMNS:
            self.assertIn(key, body["inputs"])

    def test_partial_payload_uses_training_defaults(self):
        response = self.post_json(
            {"hour": 19, "day": 5, "temperature": 48, "Furnace 2 [kW]": 0.15}
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["inputs"]["hour"], 19)
        self.assertEqual(body["inputs"]["day"], 5)
        self.assertEqual(body["inputs"]["day_of_week"], 1)
        self.assertEqual(body["inputs"]["temperature"], 48)
        self.assertIn("humidity", body["inputs"])

    def test_day_of_week_input_is_supported(self):
        response = self.post_json({"day_of_week": 0, "hour": 6})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["inputs"]["day"], 4)
        self.assertEqual(response.json()["inputs"]["day_of_week"], 0)

    def test_out_of_range_value_is_rejected(self):
        response = self.post_json({"hour": 99})

        self.assertEqual(response.status_code, 400)
        self.assertIn("hour", response.json()["error"])

    def test_out_of_training_range_feature_is_rejected(self):
        response = self.post_json({"temperature": 200})

        self.assertEqual(response.status_code, 400)
        self.assertIn("temperature", response.json()["error"])

    def test_non_numeric_value_is_rejected(self):
        response = self.post_json({"temperature": "cold"})

        self.assertEqual(response.status_code, 400)
        self.assertIn("temperature", response.json()["error"])

    def test_non_finite_value_is_rejected(self):
        response = self.post_json({"humidity": math.nan})

        self.assertEqual(response.status_code, 400)
        self.assertIn("finite", response.json()["error"])

    def test_non_object_body_is_rejected(self):
        response = self.post_json([1, 2, 3])

        self.assertEqual(response.status_code, 400)
        self.assertIn("JSON object", response.json()["error"])

    def test_get_is_not_allowed(self):
        response = self.client.get("/api/predict/")

        self.assertEqual(response.status_code, 405)


class ArtifactApiTests(TestCase):
    def test_api_root_and_health_report_ready(self):
        root_response = self.client.get("/api/")
        health_response = self.client.get("/healthz/")

        self.assertEqual(root_response.status_code, 200)
        self.assertEqual(root_response.json()["model"]["name"], BUNDLE["model_name"])
        self.assertEqual(health_response.status_code, 200)
        self.assertEqual(health_response.json()["status"], "ok")

    def test_features_endpoint_matches_bundle_inputs(self):
        response = self.client.get("/api/features/")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        keys = [
            feature["key"]
            for group in body["groups"]
            for feature in group["features"]
        ]
        expected = [
            "hour",
            "day",
            *BUNDLE["weather_cols"],
            *BUNDLE["appliance_cols"],
            *BUNDLE.get("lag_cols", []),
        ]
        self.assertEqual(keys, expected)
        self.assertEqual(body["model"]["features"], len(FEATURE_COLUMNS))
        self.assertTrue(body["presets"])
        self.assertEqual(body["target"], FEATURE_META["target"])

    def test_metrics_endpoint_returns_normalized_chronological_scores(self):
        response = self.client.get("/api/metrics/")

        self.assertEqual(response.status_code, 200)
        metrics = response.json()["metrics"]
        self.assertEqual(metrics, METRICS)
        self.assertEqual(len(metrics), 4)
        best_source = max(BUNDLE["metrics"], key=lambda row: row["Test R2"])
        best_response = max(metrics, key=lambda row: row["R2 Score"])
        self.assertEqual(best_response["Model"], best_source["Model"])
        self.assertAlmostEqual(best_response["R2 Score"], best_source["Test R2"])
        self.assertIn("MAE", metrics[0])
        self.assertIn("RMSE", metrics[0])

    def test_appliance_load_increases_total_prediction(self):
        baseline = _build_inputs({})

        for column in APPLIANCE_COLUMNS:
            low = dict(baseline)
            high = dict(baseline)
            low[column] = FEATURE_SPECS[column]["min"]
            high[column] = FEATURE_SPECS[column]["max"]
            with self.subTest(appliance=column):
                self.assertGreater(_predict_kw(high), _predict_kw(low))

    def test_features_endpoint_rejects_post(self):
        response = self.client.post("/api/features/")

        self.assertEqual(response.status_code, 405)
