from rest_framework import serializers
from apps.nursing.models import NursingRecord


class NursingRecordSerializer(serializers.ModelSerializer):
    case_number = serializers.CharField(source="clearance_task.discharge_case.case_number", read_only=True)
    discharge_case_id = serializers.UUIDField(source="clearance_task.discharge_case_id", read_only=True)
    patient_name = serializers.CharField(source="clearance_task.discharge_case.admission.patient.full_name", read_only=True)
    patient_mrn = serializers.CharField(source="clearance_task.discharge_case.admission.patient.mrn", read_only=True)
    ward_name = serializers.CharField(source="clearance_task.discharge_case.admission.ward.name", read_only=True)
    bed_number = serializers.CharField(source="clearance_task.discharge_case.admission.bed.bed_number", read_only=True)
    task_status = serializers.CharField(source="clearance_task.status", read_only=True)
    due_at = serializers.DateTimeField(source="clearance_task.due_at", read_only=True)
    prepared_by_name = serializers.SerializerMethodField()

    class Meta:
        model = NursingRecord
        fields = [
            "id", "hospital", "clearance_task", "discharge_case_id", "case_number",
            "patient_name", "patient_mrn", "ward_name", "bed_number", "task_status", "due_at",
            "iv_lines_removed", "vitals_stable", "discharge_instructions_given",
            "belongings_returned", "wound_care_reviewed", "final_vitals", "handover_notes",
            "prepared_by", "prepared_by_name", "prepared_at", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "hospital", "clearance_task", "prepared_by", "prepared_at", "created_at", "updated_at"]

    def get_prepared_by_name(self, obj):
        return obj.prepared_by.full_name if obj.prepared_by else None
