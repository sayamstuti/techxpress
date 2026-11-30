from django.db import models
from apps.core.models import SoftDeleteModel


class Hospital(SoftDeleteModel):
    name = models.CharField(max_length=200)
    code = models.CharField(max_length=32, unique=True, db_index=True)
    address = models.TextField(blank=True)
    city = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    phone = models.CharField(max_length=32, blank=True)
    email = models.EmailField(blank=True)
    timezone = models.CharField(max_length=64, default="UTC")
    is_active = models.BooleanField(default=True, db_index=True)
    settings = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "hospitals_hospital"
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.code})"


class Ward(SoftDeleteModel):
    class WardType(models.TextChoices):
        GENERAL = "GENERAL", "General Medicine"
        ICU = "ICU", "Intensive Care Unit"
        SURGICAL = "SURGICAL", "Surgical"
        PEDIATRIC = "PEDIATRIC", "Pediatric"
        MATERNITY = "MATERNITY", "Maternity"
        EMERGENCY = "EMERGENCY", "Emergency"
        STEP_DOWN = "STEP_DOWN", "Step-Down"

    hospital = models.ForeignKey(Hospital, on_delete=models.CASCADE, related_name="wards")
    name = models.CharField(max_length=150)
    code = models.CharField(max_length=32)
    floor = models.CharField(max_length=32, blank=True)
    ward_type = models.CharField(max_length=24, choices=WardType.choices, default=WardType.GENERAL)
    capacity = models.PositiveIntegerField(default=20)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "hospitals_ward"
        constraints = [
            models.UniqueConstraint(fields=["hospital", "code"], name="uniq_ward_hospital_code"),
        ]
        indexes = [
            models.Index(fields=["hospital", "ward_type"]),
        ]
        ordering = ["name"]

    def __str__(self):
        return f"{self.hospital.code} - {self.name}"
