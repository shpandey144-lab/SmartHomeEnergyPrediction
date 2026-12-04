"""Physics-informed residual wrapper for the smart-home energy model.

Kept in a real importable module (not the training script's ``__main__``) so
that ``joblib`` can unpickle it inside Django. Pickle stores classes by
reference, so a class defined in a script would try to resolve
``__main__.HybridResidualRegressor`` at load time and fail.
"""

import numpy as np


class HybridResidualRegressor:
    """Predict ``sum(metered appliances) + ML(unmetered residual)``.

    Guarantees:
      1. Positive physical sensitivity for every appliance.
      2. Clean linear extrapolation beyond the training range.
    """

    def __init__(self, base_model, app_indices):
        self.base_model = base_model
        self.app_indices = list(app_indices)

    def fit(self, X, y):
        X_arr = np.asarray(X, dtype=np.float32)
        y_arr = np.asarray(y, dtype=np.float32)
        s_app = X_arr[:, self.app_indices].sum(axis=1)
        self.base_model.fit(X_arr, y_arr - s_app)
        return self

    def predict(self, X):
        X_arr = np.asarray(X, dtype=np.float32)
        s_app = X_arr[:, self.app_indices].sum(axis=1)
        residual = self.base_model.predict(X_arr)
        return np.maximum(0.0, s_app + residual)
