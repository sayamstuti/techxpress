from django.db import transaction
from django.utils import timezone

from apps.clearances.models import ClearanceTask
from apps.clearances.services import ClearanceService
from apps.nursing.models import NursingRecord


class NursingService:
    @staticmethod
    @transaction.atomic
    def update_nursing_record(record_id, data: dict, actor, request=None) -> NursingRecord:
        record = NursingRecord.objects.select_for_update().select_related("clearance_task").get(id=record_id)
        for field in [
            "iv_lines_removed",
            "vitals_stable",
            "discharge_instructions_given",
            "belongings_returned",
            "wound_care_reviewed",
            "final_vitals",
            "handover_notes",
        ]:
            if field in data:
                setattr(record, field, data[field])

        all_done = (
            record.iv_lines_removed
            and record.vitals_stable
            and record.discharge_instructions_given
            and record.belongings_returned
            and record.wound_care_reviewed
        )
        if all_done:
            record.prepared_by = actor
            record.prepared_at = timezone.now()
            task_status = ClearanceTask.Status.COMPLETED
        else:
            task_status = ClearanceTask.Status.IN_PROGRESS

        record.save()
        ClearanceService.update_task_status(
            task_id=record.clearance_task_id,
            actor=actor,
            new_status=task_status,
            delay_reason=data.get("delay_reason"),
            notes=record.handover_notes,
            request=request,
        )
        return record
