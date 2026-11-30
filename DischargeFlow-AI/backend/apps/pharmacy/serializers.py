from rest_framework import serializers
from apps.pharmacy.models import PharmacyRecord


class PharmacyRecordSerializer(serializers.ModelSerializer):
    case_number = serializers.CharField(source="clearance_task.discharge_case.case_number", read_only=True)
    discharge_case_id = serializers.UUIDField(source="clearance_task.discharge_case_id", read_only=True)
    patient_name = serializers.CharField(source="clearance_task.discharge_case.admission.patient.full_name", read_only=True)
    patient_mrn = serializers.CharField(source="clearance_task.discharge_case.admission.patient.mrn", read_only=True)
    task_status = serializers.CharField(source="clearance_task.status", read_only=True)
    due_at = serializers.DateTimeField(source="clearance_task.due_at", read_only=True)
    verified_by_name = serializers.SerializerMethodField()

    class Meta:
        model = PharmacyRecord
        fields = [
            "id", "hospital", "clearance_task", "discharge_case_id", "case_number",
            "patient_name", "patient_mrn", "task_status", "due_at",
            "medications_reconciled", "discharge_meds_dispensed", "patient_counseled",
            "prescription_count", "medication_list", "reconciliation_notes",
            "verified_by", "verified_by_name", "verified_at", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "hospital", "clearance_task", "verified_by", "verified_at", "created_at", "updated_at"]

    def get_verified_by_name(self, obj):
        return obj.verified_by.full_name if obj.verified_by else None
