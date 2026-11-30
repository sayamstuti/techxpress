from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.transport.views import TransportRequestViewSet

router = DefaultRouter()
router.register("", TransportRequestViewSet, basename="transport-request")

urlpatterns = [
    path("", include(router.urls)),
]
