from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/hospitals/", include("apps.hospitals.urls")),
    path("api/v1/departments/", include("apps.departments.urls")),
    path("api/v1/patients/", include("apps.patients.urls")),
    path("api/v1/beds/", include("apps.beds.urls")),
    path("api/v1/admissions/", include("apps.admissions.urls")),
    path("api/v1/discharges/", include("apps.discharges.urls")),
    path("api/v1/clearances/", include("apps.clearances.urls")),
    path("api/v1/billing/", include("apps.billing.urls")),
    path("api/v1/pharmacy/", include("apps.pharmacy.urls")),
    path("api/v1/nursing/", include("apps.nursing.urls")),
    path("api/v1/transport/", include("apps.transport.urls")),
    path("api/v1/notifications/", include("apps.notifications.urls")),
    path("api/v1/analytics/", include("apps.analytics.urls")),
    path("api/v1/ai/", include("apps.ai_engine.urls")),
    path("api/ai/", include("apps.ai_engine.urls")),
    path("api/v1/audit/", include("apps.audit.urls")),
    path("api/v1/reports/", include("apps.reports.urls")),
]
