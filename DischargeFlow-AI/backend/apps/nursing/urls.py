from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.nursing.views import NursingRecordViewSet

router = DefaultRouter()
router.register("", NursingRecordViewSet, basename="nursing-record")

urlpatterns = [
    path("", include(router.urls)),
]
