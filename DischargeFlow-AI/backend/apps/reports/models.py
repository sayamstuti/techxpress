from django.db import models
from apps.core.models import TimeStampedModel


class ReportExportLog(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="report_exports")
    generated_by = models.ForeignKey("accounts.User", on_delete=models.SET_NULL, null=True)
    report_type = models.CharField(max_length=64)
    export_format = models.CharField(max_length=16, default="CSV")
    row_count = models.PositiveIntegerField(default=0)
    filters = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "reports_export_log"
        ordering = ["-created_at"]
