from decimal import Decimal
from django.db import transaction
from django.utils import timezone

from apps.billing.models import BillingRecord
from apps.clearances.models import ClearanceTask
from apps.clearances.services import ClearanceService


class BillingService:
    @staticmethod
    @transaction.atomic
    def update_billing_record(record_id, data: dict, actor, request=None) -> BillingRecord:
        record = BillingRecord.objects.select_for_update().select_related("clearance_task").get(id=record_id)
        for field in ["total_amount", "insurance_covered", "patient_payable", "paid_amount", "payment_status", "notes"]:
            if field in data:
                val = data[field]
                if field in ("total_amount", "insurance_covered", "patient_payable", "paid_amount") and val is not None:
                    val = Decimal(str(val))
                setattr(record, field, val)

        if "total_amount" in data or "insurance_covered" in data:
            if "patient_payable" not in data:
                total = Decimal(str(record.total_amount or 0))
                ins = Decimal(str(record.insurance_covered or 0))
                record.patient_payable = max(Decimal("0.00"), total - ins)

        if record.payment_status in (BillingRecord.PaymentStatus.CLEARED, BillingRecord.PaymentStatus.WAIVED):
            record.cleared_by = actor
            record.cleared_at = timezone.now()
            task_status = ClearanceTask.Status.COMPLETED
        elif record.payment_status == BillingRecord.PaymentStatus.INSURANCE_PENDING:
            task_status = ClearanceTask.Status.ON_HOLD
        else:
            task_status = ClearanceTask.Status.IN_PROGRESS

        record.save()
        ClearanceService.update_task_status(
            task_id=record.clearance_task_id,
            actor=actor,
            new_status=task_status,
            delay_reason=data.get("delay_reason"),
            notes=record.notes,
            request=request,
        )
        return record
