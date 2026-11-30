from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.discharges.views import DischargeCaseViewSet

router = DefaultRouter()
router.register("", DischargeCaseViewSet, basename="discharge-case")

urlpatterns = [
    path("", include(router.urls)),
]
