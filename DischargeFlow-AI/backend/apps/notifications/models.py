from django.db import models
from apps.core.models import TimeStampedModel


class Notification(TimeStampedModel):
    class NotificationType(models.TextChoices):
        TASK_ASSIGNED = "TASK_ASSIGNED", "Task Assigned"
        SLA_REMINDER = "SLA_REMINDER", "SLA Reminder"
        TASK_OVERDUE = "TASK_OVERDUE", "Task Overdue"
        CLINICAL_HOLD = "CLINICAL_HOLD", "Clinical Hold"
        DISCHARGE_READY = "DISCHARGE_READY", "Discharge Ready"
        DISCHARGE_COMPLETED = "DISCHARGE_COMPLETED", "Discharge Completed"
        SYSTEM_ALERT = "SYSTEM_ALERT", "System Alert"

    class Severity(models.TextChoices):
        INFO = "INFO", "Info"
        WARNING = "WARNING", "Warning"
        CRITICAL = "CRITICAL", "Critical"
        SUCCESS = "SUCCESS", "Success"

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="notifications")
    recipient = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=200)
    message = models.TextField()
    notification_type = models.CharField(
        max_length=32,
        choices=NotificationType.choices,
        default=NotificationType.SYSTEM_ALERT,
    )
    severity = models.CharField(max_length=16, choices=Severity.choices, default=Severity.INFO)
    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)
    related_model = models.CharField(max_length=64, blank=True)
    related_id = models.UUIDField(null=True, blank=True)
    email_sent = models.BooleanField(default=False)

    class Meta:
        db_table = "notifications_notification"
        indexes = [
            models.Index(fields=["recipient", "is_read", "created_at"]),
            models.Index(fields=["hospital", "created_at"]),
        ]
        ordering = ["-created_at"]

    def __str__(self):
        return f"[{self.severity}] {self.title} -> {self.recipient.email}"
