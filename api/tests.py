import json

from django.test import TestCase

from .views import FEATURE_COLUMNS


class PredictApiTests(TestCase):
    def post_json(self, payload):
        return self.client.post(
            "/api/predict/",
            data=json.dumps(payload),
            content_type="application/json",
        )

    def test_defaults_return_a_prediction(self):
        response = self.post_json({})

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertIn("predicted_kw", body)
        self.assertGreaterEqual(body["predicted_kw"], 0)
        self.assertEqual(body["target"], "House overall [kW]")
        self.assertEqual(body["model"], "Random Forest")
        self.assertEqual(len(body["inputs"]), len(FEATURE_COLUMNS))

    def test_partial_payload_uses_training_defaults(self):
        response = self.post_json(
            {"hour": 19, "day": 5, "temperature": 48, "Furnace 2 [kW]": 0.15}
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["inputs"]["hour"], 19)
        self.assertEqual(body["inputs"]["day"], 5)
        self.assertIn("humidity", body["inputs"])

    def test_out_of_range_value_is_rejected(self):
        response = self.post_json({"hour": 99})

        self.assertEqual(response.status_code, 400)
        self.assertIn("hour", response.json()["error"])

    def test_non_numeric_value_is_rejected(self):
        response = self.post_json({"temperature": "cold"})

        self.assertEqual(response.status_code, 400)
        self.assertIn("temperature", response.json()["error"])

    def test_non_object_body_is_rejected(self):
        response = self.post_json([1, 2, 3])

        self.assertEqual(response.status_code, 400)
        self.assertIn("JSON object", response.json()["error"])

    def test_get_is_not_allowed(self):
        response = self.client.get("/api/predict/")

        self.assertEqual(response.status_code, 405)


class MetadataApiTests(TestCase):
    def test_features_endpoint_matches_model_columns(self):
        response = self.client.get("/api/features/")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        keys = [
            feature["key"]
            for group in body["groups"]
            for feature in group["features"]
        ]
        self.assertEqual(len(keys), len(FEATURE_COLUMNS))
        self.assertEqual(set(keys), set(FEATURE_COLUMNS))
        self.assertTrue(body["presets"])

    def test_metrics_endpoint_returns_every_model(self):
        response = self.client.get("/api/metrics/")

        self.assertEqual(response.status_code, 200)
        metrics = response.json()["metrics"]
        self.assertEqual(len(metrics), 4)
        self.assertEqual(metrics[-1]["Model"], "Random Forest")
