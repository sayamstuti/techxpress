from rest_framework import serializers
from apps.clearances.models import ClearanceTask


class ClearanceTaskSerializer(serializers.ModelSerializer):
    case_number = serializers.CharField(source="discharge_case.case_number", read_only=True)
    patient_name = serializers.CharField(source="discharge_case.admission.patient.full_name", read_only=True)
    patient_mrn = serializers.CharField(source="discharge_case.admission.patient.mrn", read_only=True)
    ward_name = serializers.CharField(source="discharge_case.admission.ward.name", read_only=True)
    bed_number = serializers.CharField(source="discharge_case.admission.bed.bed_number", read_only=True)
    clinical_hold = serializers.BooleanField(source="discharge_case.clinical_hold", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True)
    assigned_to_name = serializers.SerializerMethodField()
    is_overdue = serializers.BooleanField(read_only=True)

    class Meta:
        model = ClearanceTask
        fields = [
            "id", "hospital", "discharge_case", "case_number",
            "patient_name", "patient_mrn", "ward_name", "bed_number", "clinical_hold",
            "department", "department_name", "task_type",
            "assigned_to", "assigned_to_name", "status", "is_mandatory",
            "sla_minutes", "due_at", "started_at", "completed_at",
            "delay_reason", "notes", "escalation_level", "is_overdue",
            "created_at", "updated_at",
        ]
        read_only_fields = fields

    def get_assigned_to_name(self, obj):
        return obj.assigned_to.full_name if obj.assigned_to else None


class UpdateClearanceTaskSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=ClearanceTask.Status.choices)
    delay_reason = serializers.CharField(required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)
    assigned_to = serializers.UUIDField(required=False, allow_null=True)
