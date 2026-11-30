from rest_framework import serializers
from apps.admissions.models import Admission


class AdmissionSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_mrn = serializers.CharField(source="patient.mrn", read_only=True)
    ward_name = serializers.CharField(source="ward.name", read_only=True)
    bed_number = serializers.CharField(source="bed.bed_number", read_only=True)
    attending_doctor_name = serializers.CharField(source="attending_doctor.full_name", read_only=True)
    department_name = serializers.CharField(source="admitting_department.name", read_only=True)
    discharge_case_id = serializers.SerializerMethodField()

    class Meta:
        model = Admission
        fields = [
            "id", "hospital", "patient", "patient_name", "patient_mrn",
            "ward", "ward_name", "bed", "bed_number",
            "attending_doctor", "attending_doctor_name",
            "admitting_department", "department_name",
            "admission_number", "admission_type", "diagnosis", "clinical_notes",
            "acuity_level", "status", "admitted_at", "expected_discharge_at",
            "actual_discharge_at", "discharge_case_id", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "status", "actual_discharge_at", "created_at", "updated_at"]
        extra_kwargs = {"hospital": {"required": False}, "admission_number": {"required": False}}
        validators = []

    def get_discharge_case_id(self, obj):
        dc = getattr(obj, "discharge_case", None)
        return str(dc.id) if dc else None
