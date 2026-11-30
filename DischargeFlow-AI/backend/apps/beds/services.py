from django.db import transaction
from django.db.models import Count
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.audit.services import AuditService
from apps.beds.models import Bed


class BedService:
    @staticmethod
    @transaction.atomic
    def transition_status(bed_id, new_status: str, actor=None, request=None) -> Bed:
        bed = Bed.objects.select_for_update().get(id=bed_id)
        if new_status not in Bed.Status.values:
            raise ValidationError({"status": f"Invalid bed status '{new_status}'."})

        # Prevent releasing or cleaning a bed while an active admission still holds it
        active_admission = bed.admissions.filter(
            status__in=["ADMITTED", "MEDICAL_READY", "DISCHARGE_IN_PROGRESS"]
        ).select_related("discharge_case").first()

        if active_admission and new_status in (Bed.Status.AVAILABLE, Bed.Status.CLEANING, Bed.Status.MAINTENANCE):
            dc = getattr(active_admission, "discharge_case", None)
            if not dc or not dc.departed_at:
                raise ValidationError(
                    {"status": "Cannot release or clean bed until patient physical departure is confirmed."}
                )

        old_status = bed.status
        bed.status = new_status
        if new_status == Bed.Status.AVAILABLE and old_status == Bed.Status.CLEANING:
            bed.last_cleaned_at = timezone.now()
        bed.save(update_fields=["status", "last_cleaned_at", "updated_at"])

        AuditService.log(
            action="UPDATE",
            resource_type="Bed",
            resource_id=str(bed.id),
            description=f"Bed {bed.bed_number} status changed from {old_status} to {new_status}.",
            actor=actor,
            hospital_id=bed.hospital_id,
            changes={"old_status": old_status, "new_status": new_status},
            request=request,
        )
        return bed

    @staticmethod
    def get_summary(hospital_id=None) -> dict:
        qs = Bed.objects.filter(is_active=True)
        if hospital_id:
            qs = qs.filter(hospital_id=hospital_id)
        counts = dict(qs.values_list("status").annotate(total=Count("id")))
        total = sum(counts.values())
        return {
            "total": total,
            "available": counts.get(Bed.Status.AVAILABLE, 0),
            "occupied": counts.get(Bed.Status.OCCUPIED, 0),
            "reserved": counts.get(Bed.Status.RESERVED, 0),
            "cleaning": counts.get(Bed.Status.CLEANING, 0),
            "maintenance": counts.get(Bed.Status.MAINTENANCE, 0),
            "occupancy_rate": round((counts.get(Bed.Status.OCCUPIED, 0) / total) * 100, 1) if total else 0.0,
        }
