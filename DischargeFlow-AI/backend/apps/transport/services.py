from django.db import transaction
from django.utils import timezone

from apps.clearances.models import ClearanceTask
from apps.clearances.services import ClearanceService
from apps.transport.models import TransportRequest


class TransportService:
    @staticmethod
    @transaction.atomic
    def update_transport_request(record_id, data: dict, actor, request=None) -> TransportRequest:
        record = TransportRequest.objects.select_for_update().select_related("clearance_task").get(id=record_id)
        for field in ["transport_mode", "pickup_location", "destination", "assigned_escort", "status", "notes"]:
            if field in data:
                setattr(record, field, data[field])

        now = timezone.now()
        if record.status in (TransportRequest.Status.DISPATCHED, TransportRequest.Status.IN_TRANSIT) and not record.dispatched_at:
            record.dispatched_at = now
        if record.status == TransportRequest.Status.COMPLETED:
            if not record.dispatched_at:
                record.dispatched_at = now
            record.completed_at = now
            if not record.assigned_escort:
                record.assigned_escort = actor
            task_status = ClearanceTask.Status.COMPLETED
        elif record.status == TransportRequest.Status.CANCELLED:
            task_status = ClearanceTask.Status.ON_HOLD
        elif record.status == TransportRequest.Status.REQUESTED:
            task_status = ClearanceTask.Status.PENDING
        else:
            task_status = ClearanceTask.Status.IN_PROGRESS

        record.save()
        ClearanceService.update_task_status(
            task_id=record.clearance_task_id,
            actor=actor,
            new_status=task_status,
            delay_reason=data.get("delay_reason"),
            notes=record.notes,
            assigned_to_id=record.assigned_escort_id,
            request=request,
        )
        return record
