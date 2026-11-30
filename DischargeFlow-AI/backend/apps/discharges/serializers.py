from rest_framework import serializers
from apps.clearances.models import ClearanceTask
from apps.discharges.models import ClinicalDecisionLog, DischargeCase


class ClearanceTaskBriefSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True)
    assigned_to_name = serializers.SerializerMethodField()
    is_overdue = serializers.BooleanField(read_only=True)

    class Meta:
        model = ClearanceTask
        fields = [
            "id", "task_type", "department", "department_name",
            "assigned_to", "assigned_to_name", "status", "is_mandatory",
            "sla_minutes", "due_at", "started_at", "completed_at",
            "delay_reason", "notes", "escalation_level", "is_overdue", "created_at",
        ]

    def get_assigned_to_name(self, obj):
        return obj.assigned_to.full_name if obj.assigned_to else None


class ClinicalDecisionLogSerializer(serializers.ModelSerializer):
    doctor_name = serializers.CharField(source="doctor.full_name", read_only=True)

    class Meta:
        model = ClinicalDecisionLog
        fields = ["id", "decision_type", "doctor", "doctor_name", "notes", "created_at"]


class DischargeCaseSerializer(serializers.ModelSerializer):
    patient_id = serializers.UUIDField(source="admission.patient.id", read_only=True)
    patient_name = serializers.CharField(source="admission.patient.full_name", read_only=True)
    patient_mrn = serializers.CharField(source="admission.patient.mrn", read_only=True)
    admission_number = serializers.CharField(source="admission.admission_number", read_only=True)
    ward_name = serializers.CharField(source="admission.ward.name", read_only=True)
    bed_id = serializers.UUIDField(source="admission.bed_id", read_only=True)
    bed_number = serializers.CharField(source="admission.bed.bed_number", read_only=True)
    bed_status = serializers.CharField(source="admission.bed.status", read_only=True)
    authorized_by_doctor_name = serializers.CharField(source="authorized_by_doctor.full_name", read_only=True)
    clinical_hold_by_name = serializers.SerializerMethodField()
    departure_confirmed_by_name = serializers.SerializerMethodField()
    clearance_tasks = ClearanceTaskBriefSerializer(many=True, read_only=True)
    clinical_decisions = ClinicalDecisionLogSerializer(many=True, read_only=True)
    completion_progress = serializers.SerializerMethodField()

    class Meta:
        model = DischargeCase
        fields = [
            "id", "hospital", "admission", "admission_number",
            "patient_id", "patient_name", "patient_mrn",
            "ward_name", "bed_id", "bed_number", "bed_status",
            "case_number", "authorized_by_doctor", "authorized_by_doctor_name",
            "medical_ready_at", "discharge_destination", "discharge_summary_notes",
            "clinical_hold", "clinical_hold_reason", "clinical_hold_by", "clinical_hold_by_name", "clinical_hold_at",
            "status", "ready_for_departure_at", "departed_at",
            "departure_confirmed_by", "departure_confirmed_by_name",
            "bed_released_at", "target_completion_at",
            "ai_risk_score", "ai_estimated_minutes",
            "completion_progress", "clearance_tasks", "clinical_decisions",
            "created_at", "updated_at",
        ]
        read_only_fields = fields

    def get_clinical_hold_by_name(self, obj):
        return obj.clinical_hold_by.full_name if obj.clinical_hold_by else None

    def get_departure_confirmed_by_name(self, obj):
        return obj.departure_confirmed_by.full_name if obj.departure_confirmed_by else None

    def get_completion_progress(self, obj):
        tasks = list(obj.clearance_tasks.all())
        if not tasks:
            return 0
        completed = sum(1 for t in tasks if t.status == ClearanceTask.Status.COMPLETED)
        return round((completed / len(tasks)) * 100)


class InitiateDischargeSerializer(serializers.Serializer):
    admission_id = serializers.UUIDField()
    discharge_destination = serializers.ChoiceField(
        choices=DischargeCase.Destination.choices,
        default=DischargeCase.Destination.HOME,
    )
    discharge_summary_notes = serializers.CharField(required=False, allow_blank=True, default="")
