from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.hospitals.views import HospitalViewSet, WardViewSet

router = DefaultRouter()
router.register("wards", WardViewSet, basename="ward")
router.register("", HospitalViewSet, basename="hospital")

urlpatterns = [
    path("", include(router.urls)),
]
