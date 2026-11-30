from django.db import models
from apps.core.models import TimeStampedModel


class ClearanceTask(TimeStampedModel):
    class TaskType(models.TextChoices):
        BILLING = "BILLING", "Billing Clearance"
        PHARMACY = "PHARMACY", "Pharmacy Clearance"
        NURSING = "NURSING", "Nursing Clearance"
        TRANSPORT = "TRANSPORT", "Transport Coordination"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        ON_HOLD = "ON_HOLD", "On Hold"
        COMPLETED = "COMPLETED", "Completed"
        OVERDUE = "OVERDUE", "Overdue"
        CANCELLED = "CANCELLED", "Cancelled"

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="clearance_tasks")
    discharge_case = models.ForeignKey(
        "discharges.DischargeCase",
        on_delete=models.CASCADE,
        related_name="clearance_tasks",
    )
    department = models.ForeignKey(
        "departments.Department",
        on_delete=models.PROTECT,
        related_name="clearance_tasks",
    )
    task_type = models.CharField(max_length=24, choices=TaskType.choices, db_index=True)
    assigned_to = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_clearances",
    )
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.PENDING, db_index=True)
    is_mandatory = models.BooleanField(default=True)
    sla_minutes = models.PositiveIntegerField(default=45)
    due_at = models.DateTimeField(db_index=True)
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    delay_reason = models.TextField(blank=True)
    notes = models.TextField(blank=True)
    escalation_level = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "clearances_clearance_task"
        constraints = [
            models.UniqueConstraint(fields=["discharge_case", "task_type"], name="uniq_clearance_case_type"),
        ]
        indexes = [
            models.Index(fields=["hospital", "status", "due_at"]),
            models.Index(fields=["hospital", "task_type", "status"]),
        ]
        ordering = ["due_at", "task_type"]

    @property
    def is_overdue(self):
        from django.utils import timezone
        return self.status not in (self.Status.COMPLETED, self.Status.CANCELLED) and timezone.now() > self.due_at

    def __str__(self):
        return f"{self.discharge_case.case_number} - {self.task_type} ({self.status})"
