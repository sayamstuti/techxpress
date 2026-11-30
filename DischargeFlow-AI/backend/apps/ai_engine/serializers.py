from rest_framework import serializers
from apps.ai_engine.models import MLModelVersion, PredictionRecord


class MLModelVersionSerializer(serializers.ModelSerializer):
    class Meta:
        model = MLModelVersion
        fields = ["id", "name", "version", "algorithm", "task_type", "metrics", "feature_names", "trained_at", "is_active"]


class PredictionRecordSerializer(serializers.ModelSerializer):
    case_number = serializers.CharField(source="discharge_case.case_number", read_only=True)
    patient_name = serializers.CharField(source="discharge_case.admission.patient.full_name", read_only=True)
    model_version_tag = serializers.CharField(source="model_version.version", read_only=True)

    class Meta:
        model = PredictionRecord
        fields = [
            "id", "hospital", "discharge_case", "case_number", "patient_name",
            "model_version", "model_version_tag",
            "delay_probability", "predicted_delay_minutes", "risk_level",
            "estimated_clearance_minutes", "estimated_remaining_minutes", "predicted_completion_at",
            "confidence_score", "uncertainty_minutes",
            "predicted_bottleneck_department", "shap_explanations",
            "recommended_actions", "pending_clearances_snapshot",
            "input_features", "disclaimer", "created_at",
        ]
        read_only_fields = fields
