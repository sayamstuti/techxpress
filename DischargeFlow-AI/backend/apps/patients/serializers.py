from rest_framework import serializers
from apps.patients.models import Patient
from apps.patients.services import PatientService


class PatientSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    active_admission_id = serializers.SerializerMethodField()

    class Meta:
        model = Patient
        fields = [
            "id", "hospital", "hospital_name", "mrn", "first_name", "last_name", "full_name",
            "date_of_birth", "gender", "blood_group", "phone", "email", "address",
            "emergency_contact_name", "emergency_contact_phone",
            "insurance_provider", "insurance_policy_number",
            "allergies", "chronic_conditions", "active_admission_id",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]
        extra_kwargs = {"hospital": {"required": False}, "mrn": {"required": False}}
        validators = []

    def get_active_admission_id(self, obj):
        active = obj.admissions.filter(
            status__in=["ADMITTED", "MEDICAL_READY", "DISCHARGE_IN_PROGRESS"]
        ).first()
        return str(active.id) if active else None

    def create(self, validated_data):
        if not validated_data.get("mrn"):
            validated_data["mrn"] = PatientService.generate_mrn(validated_data.get("hospital_id"))
        return super().create(validated_data)
