from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.core.views import HealthCheckView, SystemSettingViewSet

router = DefaultRouter()
router.register("settings", SystemSettingViewSet, basename="system-setting")

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path("", include(router.urls)),
]
