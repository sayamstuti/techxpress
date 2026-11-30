from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.billing.views import BillingRecordViewSet

router = DefaultRouter()
router.register("", BillingRecordViewSet, basename="billing-record")

urlpatterns = [
    path("", include(router.urls)),
]
