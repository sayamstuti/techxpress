from django.db import models
from apps.core.models import TimeStampedModel


class NursingRecord(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="nursing_records")
    clearance_task = models.OneToOneField(
        "clearances.ClearanceTask",
        on_delete=models.CASCADE,
        related_name="nursing_record",
    )
    iv_lines_removed = models.BooleanField(default=False)
    vitals_stable = models.BooleanField(default=False)
    discharge_instructions_given = models.BooleanField(default=False)
    belongings_returned = models.BooleanField(default=False)
    wound_care_reviewed = models.BooleanField(default=True)
    final_vitals = models.JSONField(default=dict, blank=True)
    handover_notes = models.TextField(blank=True)
    prepared_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="prepared_nursing_records",
    )
    prepared_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "nursing_nursing_record"
        ordering = ["-created_at"]

    def __str__(self):
        return f"NursingRecord({self.clearance_task_id})"
