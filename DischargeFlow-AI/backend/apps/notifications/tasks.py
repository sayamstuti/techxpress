from datetime import timedelta
from celery import shared_task
from django.utils import timezone

from apps.clearances.models import ClearanceTask
from apps.discharges.services import TASK_ROLE_MAP
from apps.notifications.models import Notification
from apps.notifications.services import NotificationService


@shared_task(name="apps.notifications.tasks.send_sla_warning_reminders")
def send_sla_warning_reminders():
    now = timezone.now()
    warning_window = now + timedelta(minutes=15)
    at_risk_tasks = ClearanceTask.objects.filter(
        status__in=[ClearanceTask.Status.PENDING, ClearanceTask.Status.IN_PROGRESS],
        due_at__gt=now,
        due_at__lte=warning_window,
    ).select_related("discharge_case__admission__patient")

    sent = 0
    for task in at_risk_tasks:
        already_sent = Notification.objects.filter(
            related_model="ClearanceTask",
            related_id=task.id,
            notification_type=Notification.NotificationType.SLA_REMINDER,
        ).exists()
        if not already_sent:
            NotificationService.notify_department_roles(
                hospital_id=task.hospital_id,
                role_names=[TASK_ROLE_MAP[task.task_type]],
                title=f"SLA Warning: {task.task_type} due soon",
                message=f"{task.task_type} clearance for {task.discharge_case.admission.patient.full_name} is due within 15 minutes.",
                notification_type=Notification.NotificationType.SLA_REMINDER,
                severity=Notification.Severity.WARNING,
                related_model="ClearanceTask",
                related_id=task.id,
            )
            sent += 1
    return {"sla_reminders_sent": sent}
