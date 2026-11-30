import os
from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")

app = Celery("dischargeflow")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

app.conf.beat_schedule = {
    "check-overdue-clearances-every-2-min": {
        "task": "apps.clearances.tasks.check_overdue_clearance_tasks",
        "schedule": crontab(minute="*/2"),
    },
    "send-sla-reminders-every-5-min": {
        "task": "apps.notifications.tasks.send_sla_warning_reminders",
        "schedule": crontab(minute="*/5"),
    },
    "refresh-dashboard-metrics-every-minute": {
        "task": "apps.analytics.tasks.broadcast_dashboard_metrics",
        "schedule": crontab(minute="*/1"),
    },
}
