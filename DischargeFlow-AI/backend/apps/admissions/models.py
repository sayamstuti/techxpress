from django.db import models
from django.utils import timezone
from apps.core.models import SoftDeleteModel


class Admission(SoftDeleteModel):
    class AdmissionType(models.TextChoices):
        EMERGENCY = "EMERGENCY", "Emergency"
        ELECTIVE = "ELECTIVE", "Elective"
        TRANSFER = "TRANSFER", "Transfer"
        OBSERVATION = "OBSERVATION", "Observation"

    class AcuityLevel(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        CRITICAL = "CRITICAL", "Critical"

    class Status(models.TextChoices):
        ADMITTED = "ADMITTED", "Admitted"
        MEDICAL_READY = "MEDICAL_READY", "Medical Ready"
        DISCHARGE_IN_PROGRESS = "DISCHARGE_IN_PROGRESS", "Discharge In Progress"
        DISCHARGED = "DISCHARGED", "Discharged"
        CANCELLED = "CANCELLED", "Cancelled"

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="admissions")
    patient = models.ForeignKey("patients.Patient", on_delete=models.CASCADE, related_name="admissions")
    ward = models.ForeignKey("hospitals.Ward", on_delete=models.PROTECT, related_name="admissions")
    bed = models.ForeignKey("beds.Bed", on_delete=models.PROTECT, null=True, blank=True, related_name="admissions")
    attending_doctor = models.ForeignKey(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="attending_admissions",
    )
    admitting_department = models.ForeignKey(
        "departments.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="admissions",
    )
    admission_number = models.CharField(max_length=64, db_index=True)
    admission_type = models.CharField(max_length=24, choices=AdmissionType.choices, default=AdmissionType.ELECTIVE)
    diagnosis = models.CharField(max_length=255)
    clinical_notes = models.TextField(blank=True)
    acuity_level = models.CharField(max_length=16, choices=AcuityLevel.choices, default=AcuityLevel.MEDIUM)
    status = models.CharField(max_length=32, choices=Status.choices, default=Status.ADMITTED, db_index=True)
    admitted_at = models.DateTimeField(default=timezone.now)
    expected_discharge_at = models.DateTimeField(null=True, blank=True)
    actual_discharge_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "admissions_admission"
        constraints = [
            models.UniqueConstraint(fields=["hospital", "admission_number"], name="uniq_admission_hospital_num"),
        ]
        indexes = [
            models.Index(fields=["hospital", "status"]),
            models.Index(fields=["patient", "status"]),
            models.Index(fields=["attending_doctor", "status"]),
        ]
        ordering = ["-admitted_at"]

    def __str__(self):
        return f"{self.admission_number} - {self.patient.full_name} ({self.status})"
