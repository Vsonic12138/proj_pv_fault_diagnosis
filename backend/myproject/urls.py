from django.contrib import admin
from django.urls import path
from monitor.views import CurveByIdView, CurveView, CurvesView, HistoryView, HealthView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", HealthView.as_view()),
    path("api/history/", HistoryView.as_view()),
    path("api/curve/", CurveView.as_view()),
    path("api/curve/<int:curve_id>/", CurveByIdView.as_view()),
    path("api/curves/", CurvesView.as_view()),
]
