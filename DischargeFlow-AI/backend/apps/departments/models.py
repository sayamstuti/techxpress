from django.db import models
from apps.core.models import SoftDeleteModel


class Department(SoftDeleteModel):
    class DepartmentType(models.TextChoices):
        MEDICAL = "MEDICAL", "Medical"
        BILLING = "BILLING", "Billing"
        PHARMACY = "PHARMACY", "Pharmacy"
        NURSING = "NURSING", "Nursing"
        TRANSPORT = "TRANSPORT", "Transport"
        ADMIN = "ADMIN", "Administration"

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="departments")
    name = models.CharField(max_length=150)
    code = models.CharField(max_length=32)
    department_type = models.CharField(max_length=24, choices=DepartmentType.choices)
    head = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="headed_departments",
    )
    default_sla_minutes = models.PositiveIntegerField(default=60)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "departments_department"
        constraints = [
            models.UniqueConstraint(fields=["hospital", "code"], name="uniq_dept_hospital_code"),
        ]
        indexes = [
            models.Index(fields=["hospital", "department_type"]),
        ]
        ordering = ["name"]

    def __str__(self):
        return f"{self.hospital.code} - {self.name}"
