from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.pharmacy.views import PharmacyRecordViewSet

router = DefaultRouter()
router.register("", PharmacyRecordViewSet, basename="pharmacy-record")

urlpatterns = [
    path("", include(router.urls)),
]
