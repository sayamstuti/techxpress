from celery import shared_task
from apps.clearances.services import ClearanceService


@shared_task(name="apps.clearances.tasks.check_overdue_clearance_tasks")
def check_overdue_clearance_tasks():
    count = ClearanceService.flag_overdue_tasks()
    return {"flagged_overdue": count}
