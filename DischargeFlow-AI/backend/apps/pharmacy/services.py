from django.db import transaction
from django.utils import timezone

from apps.clearances.models import ClearanceTask
from apps.clearances.services import ClearanceService
from apps.pharmacy.models import PharmacyRecord


class PharmacyService:
    @staticmethod
    @transaction.atomic
    def update_pharmacy_record(record_id, data: dict, actor, request=None) -> PharmacyRecord:
        record = PharmacyRecord.objects.select_for_update().select_related("clearance_task").get(id=record_id)
        for field in [
            "medications_reconciled",
            "discharge_meds_dispensed",
            "patient_counseled",
            "prescription_count",
            "medication_list",
            "reconciliation_notes",
        ]:
            if field in data:
                setattr(record, field, data[field])

        all_done = (
            record.medications_reconciled
            and record.discharge_meds_dispensed
            and record.patient_counseled
        )
        if all_done:
            record.verified_by = actor
            record.verified_at = timezone.now()
            task_status = ClearanceTask.Status.COMPLETED
        else:
            task_status = ClearanceTask.Status.IN_PROGRESS

        record.save()
        ClearanceService.update_task_status(
            task_id=record.clearance_task_id,
            actor=actor,
            new_status=task_status,
            delay_reason=data.get("delay_reason"),
            notes=record.reconciliation_notes,
            request=request,
        )
        return record
