from django.urls import path

from . import views

urlpatterns = [
    path("", views.api_root, name="api_index"),
    path("predict/", views.predict_energy, name="predict_energy"),
    path("metrics/", views.get_metrics, name="get_metrics"),
]
