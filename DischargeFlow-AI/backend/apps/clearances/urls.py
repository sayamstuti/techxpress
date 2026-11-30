from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.clearances.views import ClearanceTaskViewSet

router = DefaultRouter()
router.register("", ClearanceTaskViewSet, basename="clearance-task")

urlpatterns = [
    path("", include(router.urls)),
]
