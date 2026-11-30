from rest_framework import serializers
from apps.billing.models import BillingRecord


class BillingRecordSerializer(serializers.ModelSerializer):
    case_number = serializers.CharField(source="clearance_task.discharge_case.case_number", read_only=True)
    discharge_case_id = serializers.UUIDField(source="clearance_task.discharge_case_id", read_only=True)
    patient_name = serializers.CharField(source="clearance_task.discharge_case.admission.patient.full_name", read_only=True)
    patient_mrn = serializers.CharField(source="clearance_task.discharge_case.admission.patient.mrn", read_only=True)
    task_status = serializers.CharField(source="clearance_task.status", read_only=True)
    due_at = serializers.DateTimeField(source="clearance_task.due_at", read_only=True)
    cleared_by_name = serializers.SerializerMethodField()

    class Meta:
        model = BillingRecord
        fields = [
            "id", "hospital", "clearance_task", "discharge_case_id", "case_number",
            "patient_name", "patient_mrn", "task_status", "due_at",
            "invoice_number", "total_amount", "insurance_covered",
            "patient_payable", "paid_amount", "payment_status",
            "cleared_by", "cleared_by_name", "cleared_at", "notes",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "hospital", "clearance_task", "cleared_by", "cleared_at", "created_at", "updated_at"]

    def get_cleared_by_name(self, obj):
        return obj.cleared_by.full_name if obj.cleared_by else None
