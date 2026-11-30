import uuid
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.admissions.models import Admission
from apps.audit.services import AuditService
from apps.beds.models import Bed
from apps.patients.models import Patient


class AdmissionService:
    @staticmethod
    @transaction.atomic
    def create_admission(*, hospital_id, data: dict, actor=None, request=None) -> Admission:
        patient: Patient = Patient.objects.select_for_update().get(id=data["patient"].id)
        if str(patient.hospital_id) != str(hospital_id):
            raise ValidationError({"patient": "Patient does not belong to the active hospital."})

        if Admission.objects.filter(
            patient=patient,
            status__in=[
                Admission.Status.ADMITTED,
                Admission.Status.MEDICAL_READY,
                Admission.Status.DISCHARGE_IN_PROGRESS,
            ],
        ).exists():
            raise ValidationError({"patient": "Patient already has an active admission."})

        ward = data["ward"]
        if str(ward.hospital_id) != str(hospital_id):
            raise ValidationError({"ward": "Ward does not belong to the active hospital."})

        bed = data.get("bed")
        if bed is not None:
            bed = Bed.objects.select_for_update().get(id=bed.id)
            if str(bed.hospital_id) != str(hospital_id) or str(bed.ward_id) != str(ward.id):
                raise ValidationError({"bed": "Bed must belong to the selected ward and hospital."})
            if bed.status not in (Bed.Status.AVAILABLE, Bed.Status.RESERVED):
                raise ValidationError({"bed": f"Bed {bed.bed_number} is currently {bed.status} and unavailable."})
            bed.status = Bed.Status.OCCUPIED
            bed.save(update_fields=["status", "updated_at"])

        admission_number = data.get("admission_number") or f"ADM-{uuid.uuid4().hex[:8].upper()}"
        admission = Admission.objects.create(
            hospital_id=hospital_id,
            patient=patient,
            ward=ward,
            bed=bed,
            attending_doctor=data["attending_doctor"],
            admitting_department=data.get("admitting_department"),
            admission_number=admission_number,
            admission_type=data.get("admission_type", Admission.AdmissionType.ELECTIVE),
            diagnosis=data["diagnosis"],
            clinical_notes=data.get("clinical_notes", ""),
            acuity_level=data.get("acuity_level", Admission.AcuityLevel.MEDIUM),
            expected_discharge_at=data.get("expected_discharge_at"),
        )

        AuditService.log(
            action="CREATE",
            resource_type="Admission",
            resource_id=str(admission.id),
            description=f"Admitted {patient.full_name} ({admission.admission_number}) to {ward.name}.",
            actor=actor,
            hospital_id=hospital_id,
            request=request,
        )
        return admission

    @staticmethod
    @transaction.atomic
    def transfer_bed(*, admission_id, new_bed_id, actor=None, request=None) -> Admission:
        admission = Admission.objects.select_for_update().get(id=admission_id)
        if admission.status in (Admission.Status.DISCHARGED, Admission.Status.CANCELLED):
            raise ValidationError({"status": "Cannot transfer bed for a closed admission."})

        new_bed = Bed.objects.select_for_update().get(id=new_bed_id)
        if str(new_bed.hospital_id) != str(admission.hospital_id):
            raise ValidationError({"bed": "Target bed belongs to a different hospital."})
        if new_bed.status not in (Bed.Status.AVAILABLE, Bed.Status.RESERVED):
            raise ValidationError({"bed": f"Target bed {new_bed.bed_number} is {new_bed.status}."})

        old_bed = admission.bed
        if old_bed:
            old_bed = Bed.objects.select_for_update().get(id=old_bed.id)
            old_bed.status = Bed.Status.CLEANING
            old_bed.save(update_fields=["status", "updated_at"])

        new_bed.status = Bed.Status.OCCUPIED
        new_bed.save(update_fields=["status", "updated_at"])

        admission.bed = new_bed
        admission.ward = new_bed.ward
        admission.save(update_fields=["bed", "ward", "updated_at"])

        AuditService.log(
            action="UPDATE",
            resource_type="Admission",
            resource_id=str(admission.id),
            description=f"Transferred admission {admission.admission_number} to bed {new_bed.bed_number}.",
            actor=actor,
            hospital_id=admission.hospital_id,
            request=request,
        )
        return admission
