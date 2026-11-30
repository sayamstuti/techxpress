from django.db import models
from apps.core.models import SoftDeleteModel


class Bed(SoftDeleteModel):
    class BedType(models.TextChoices):
        STANDARD = "STANDARD", "Standard"
        ICU = "ICU", "ICU"
        ISOLATION = "ISOLATION", "Isolation"
        PEDIATRIC = "PEDIATRIC", "Pediatric"
        RECOVERY = "RECOVERY", "Recovery"

    class Status(models.TextChoices):
        AVAILABLE = "AVAILABLE", "Available"
        OCCUPIED = "OCCUPIED", "Occupied"
        RESERVED = "RESERVED", "Reserved"
        CLEANING = "CLEANING", "Cleaning"
        MAINTENANCE = "MAINTENANCE", "Maintenance"

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="beds")
    ward = models.ForeignKey("hospitals.Ward", on_delete=models.CASCADE, related_name="beds")
    bed_number = models.CharField(max_length=32)
    bed_type = models.CharField(max_length=24, choices=BedType.choices, default=BedType.STANDARD)
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.AVAILABLE, db_index=True)
    is_active = models.BooleanField(default=True)
    last_cleaned_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "beds_bed"
        constraints = [
            models.UniqueConstraint(fields=["ward", "bed_number"], name="uniq_bed_ward_number"),
        ]
        indexes = [
            models.Index(fields=["hospital", "status"]),
            models.Index(fields=["ward", "status"]),
        ]
        ordering = ["ward__name", "bed_number"]

    def __str__(self):
        return f"{self.ward.code}-{self.bed_number} ({self.status})"
