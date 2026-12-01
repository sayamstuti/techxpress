from django.db.models import Q
from rest_framework import serializers
from apps.beds.models import Bed


class BedSerializer(serializers.ModelSerializer):
    ward_name = serializers.CharField(source="ward.name", read_only=True)
    ward_type = serializers.CharField(source="ward.ward_type", read_only=True)
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    current_patient = serializers.SerializerMethodField()

    class Meta:
        model = Bed
        fields = [
            "id", "hospital", "hospital_name", "ward", "ward_name", "ward_type",
            "bed_number", "bed_type", "status", "is_active", "last_cleaned_at",
            "current_patient", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "last_cleaned_at", "created_at", "updated_at"]
        extra_kwargs = {"hospital": {"required": False}}
        validators = []

    def get_current_patient(self, obj):
        adm = (
            obj.admissions.filter(
                Q(status__in=["ADMITTED", "MEDICAL_READY", "DISCHARGE_IN_PROGRESS"])
                | Q(status="DISCHARGED", discharge_case__status="DEPARTED")
            )
            .select_related("patient", "attending_doctor")
            .order_by("-admitted_at")
            .first()
        )
        if not adm:
            return None
        dc = getattr(adm, "discharge_case", None)
        clearances = []
        completion_progress = 0
        if dc:
            tasks = list(dc.clearance_tasks.all())
            clearances = [{"task_type": t.task_type, "status": t.status} for t in tasks]
            if tasks:
                completed = sum(1 for t in tasks if t.status == "COMPLETED")
                completion_progress = round((completed / len(tasks)) * 100)

        return {
            "admission_id": str(adm.id),
            "admission_number": adm.admission_number,
            "patient_id": str(adm.patient_id),
            "name": adm.patient.full_name,
            "mrn": adm.patient.mrn,
            "admission_status": adm.status,
            "diagnosis": adm.diagnosis,
            "acuity_level": adm.acuity_level,
            "attending_doctor": adm.attending_doctor.full_name if adm.attending_doctor else None,
            "discharge_case_id": str(dc.id) if dc else None,
            "discharge_status": dc.status if dc else None,
            "clinical_hold": dc.clinical_hold if dc else False,
            "ai_risk_score": dc.ai_risk_score if dc else None,
            "ai_estimated_minutes": dc.ai_estimated_minutes if dc else None,
            "completion_progress": completion_progress,
            "clearances": clearances,
        }
