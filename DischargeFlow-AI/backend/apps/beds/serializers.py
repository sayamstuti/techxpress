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
            obj.admissions.filter(status__in=["ADMITTED", "MEDICAL_READY", "DISCHARGE_IN_PROGRESS"])
            .select_related("patient", "attending_doctor")
            .first()
        )
        if not adm:
            return None
        dc = getattr(adm, "discharge_case", None)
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
        }
