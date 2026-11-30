from django.db import models
from django.utils import timezone
from apps.core.models import SoftDeleteModel, TimeStampedModel


class DischargeCase(SoftDeleteModel):
    class Status(models.TextChoices):
        INITIATED = "INITIATED", "Initiated"
        CLEARANCE_IN_PROGRESS = "CLEARANCE_IN_PROGRESS", "Clearance In Progress"
        CLINICAL_HOLD = "CLINICAL_HOLD", "Clinical Hold"
        READY_FOR_DEPARTURE = "READY_FOR_DEPARTURE", "Ready For Departure"
        DEPARTED = "DEPARTED", "Departed"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    class Destination(models.TextChoices):
        HOME = "HOME", "Home"
        REHAB = "REHAB", "Rehabilitation Facility"
        SNF = "SNF", "Skilled Nursing Facility"
        TRANSFER = "TRANSFER", "Hospital Transfer"
        AMA = "AMA", "Against Medical Advice"
        OTHER = "OTHER", "Other"

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="discharge_cases")
    admission = models.OneToOneField("admissions.Admission", on_delete=models.CASCADE, related_name="discharge_case")
    case_number = models.CharField(max_length=64, db_index=True)
    authorized_by_doctor = models.ForeignKey(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="authorized_discharges",
    )
    medical_ready_at = models.DateTimeField(default=timezone.now)
    discharge_destination = models.CharField(max_length=24, choices=Destination.choices, default=Destination.HOME)
    discharge_summary_notes = models.TextField(blank=True)

    clinical_hold = models.BooleanField(default=False, db_index=True)
    clinical_hold_reason = models.TextField(blank=True)
    clinical_hold_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="placed_clinical_holds",
    )
    clinical_hold_at = models.DateTimeField(null=True, blank=True)

    status = models.CharField(max_length=32, choices=Status.choices, default=Status.INITIATED, db_index=True)
    ready_for_departure_at = models.DateTimeField(null=True, blank=True)
    departed_at = models.DateTimeField(null=True, blank=True)
    departure_confirmed_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="confirmed_departures",
    )
    bed_released_at = models.DateTimeField(null=True, blank=True)
    target_completion_at = models.DateTimeField(null=True, blank=True)

    ai_risk_score = models.FloatField(null=True, blank=True)
    ai_estimated_minutes = models.FloatField(null=True, blank=True)

    class Meta:
        db_table = "discharges_discharge_case"
        constraints = [
            models.UniqueConstraint(fields=["hospital", "case_number"], name="uniq_discharge_hospital_case"),
        ]
        indexes = [
            models.Index(fields=["hospital", "status"]),
            models.Index(fields=["hospital", "clinical_hold"]),
        ]
        ordering = ["-medical_ready_at"]

    @property
    def patient(self):
        return self.admission.patient

    def __str__(self):
        return f"{self.case_number} ({self.status})"


class ClinicalDecisionLog(TimeStampedModel):
    class DecisionType(models.TextChoices):
        MEDICAL_READY = "MEDICAL_READY", "Medical Ready Authorized"
        HOLD_PLACED = "HOLD_PLACED", "Clinical Hold Placed"
        HOLD_RELEASED = "HOLD_RELEASED", "Clinical Hold Released"

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="clinical_decisions")
    discharge_case = models.ForeignKey(DischargeCase, on_delete=models.CASCADE, related_name="clinical_decisions")
    decision_type = models.CharField(max_length=32, choices=DecisionType.choices)
    doctor = models.ForeignKey("accounts.User", on_delete=models.PROTECT, related_name="clinical_decisions")
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "discharges_clinical_decision_log"
        ordering = ["-created_at"]
