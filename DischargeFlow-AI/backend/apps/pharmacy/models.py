from django.db import models
from apps.core.models import TimeStampedModel


class PharmacyRecord(TimeStampedModel):
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="pharmacy_records")
    clearance_task = models.OneToOneField(
        "clearances.ClearanceTask",
        on_delete=models.CASCADE,
        related_name="pharmacy_record",
    )
    medications_reconciled = models.BooleanField(default=False)
    discharge_meds_dispensed = models.BooleanField(default=False)
    patient_counseled = models.BooleanField(default=False)
    prescription_count = models.PositiveIntegerField(default=0)
    medication_list = models.JSONField(default=list, blank=True)
    reconciliation_notes = models.TextField(blank=True)
    verified_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="verified_pharmacy_records",
    )
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "pharmacy_pharmacy_record"
        ordering = ["-created_at"]

    def __str__(self):
        return f"PharmacyRecord({self.clearance_task_id})"
