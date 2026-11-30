from celery import shared_task
from apps.analytics.services import AnalyticsService
from apps.hospitals.models import Hospital
from apps.notifications.services import RealtimeBroadcastService


@shared_task(name="apps.analytics.tasks.broadcast_dashboard_metrics")
def broadcast_dashboard_metrics():
    hospitals = Hospital.objects.filter(is_active=True)
    for hospital in hospitals:
        metrics = AnalyticsService.get_dashboard_metrics(hospital_id=hospital.id)
        RealtimeBroadcastService.broadcast_hospital_event(
            hospital.id,
            "dashboard_metrics_updated",
            metrics["kpis"],
        )
    return {"hospitals_updated": hospitals.count()}
