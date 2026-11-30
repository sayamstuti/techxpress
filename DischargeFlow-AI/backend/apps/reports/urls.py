from django.urls import include, path
from rest_framework.routers import DefaultRouter
from apps.reports.views import ExportDischargesCSVView, ExportExecutivePDFView, ReportExportLogViewSet

router = DefaultRouter()
router.register("logs", ReportExportLogViewSet, basename="report-log")

urlpatterns = [
    path("export/discharges.csv", ExportDischargesCSVView.as_view(), name="export-discharges-csv"),
    path("export/executive.pdf", ExportExecutivePDFView.as_view(), name="export-executive-pdf"),
    path("", include(router.urls)),
]
