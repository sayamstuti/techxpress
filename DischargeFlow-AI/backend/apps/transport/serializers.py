from rest_framework import serializers
from apps.transport.models import TransportRequest


class TransportRequestSerializer(serializers.ModelSerializer):
    case_number = serializers.CharField(source="clearance_task.discharge_case.case_number", read_only=True)
    discharge_case_id = serializers.UUIDField(source="clearance_task.discharge_case_id", read_only=True)
    patient_name = serializers.CharField(source="clearance_task.discharge_case.admission.patient.full_name", read_only=True)
    patient_mrn = serializers.CharField(source="clearance_task.discharge_case.admission.patient.mrn", read_only=True)
    task_status = serializers.CharField(source="clearance_task.status", read_only=True)
    due_at = serializers.DateTimeField(source="clearance_task.due_at", read_only=True)
    assigned_escort_name = serializers.SerializerMethodField()

    class Meta:
        model = TransportRequest
        fields = [
            "id", "hospital", "clearance_task", "discharge_case_id", "case_number",
            "patient_name", "patient_mrn", "task_status", "due_at",
            "transport_mode", "pickup_location", "destination",
            "assigned_escort", "assigned_escort_name", "status",
            "dispatched_at", "completed_at", "notes", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "hospital", "clearance_task", "dispatched_at", "completed_at", "created_at", "updated_at"]

    def get_assigned_escort_name(self, obj):
        return obj.assigned_escort.full_name if obj.assigned_escort else None
