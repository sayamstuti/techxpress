from django.db import models
from apps.core.models import TimeStampedModel


class MLModelVersion(TimeStampedModel):
    class TaskType(models.TextChoices):
        DELAY_CLASSIFICATION = "DELAY_CLASSIFICATION", "Delay Classification"
        COMPLETION_TIME_REGRESSION = "COMPLETION_TIME_REGRESSION", "Completion Time Regression"

    name = models.CharField(max_length=120)
    version = models.CharField(max_length=64)
    algorithm = models.CharField(max_length=64)
    task_type = models.CharField(max_length=40, choices=TaskType.choices)
    artifact_path = models.CharField(max_length=500)
    metrics = models.JSONField(default=dict)
    feature_names = models.JSONField(default=list)
    trained_at = models.DateTimeField()
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "ai_engine_model_version"
        ordering = ["-trained_at"]

    def __str__(self):
        return f"{self.name} {self.version} ({self.algorithm})"


class PredictionRecord(TimeStampedModel):
    class RiskLevel(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        CRITICAL = "CRITICAL", "Critical"

    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.CASCADE, related_name="predictions")
    discharge_case = models.ForeignKey(
        "discharges.DischargeCase",
        on_delete=models.CASCADE,
        related_name="predictions",
    )
    model_version = models.ForeignKey(
        MLModelVersion,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="predictions",
    )
    delay_probability = models.FloatField()
    predicted_delay_minutes = models.FloatField(default=0.0)
    risk_level = models.CharField(max_length=16, choices=RiskLevel.choices)
    estimated_clearance_minutes = models.FloatField()
    estimated_remaining_minutes = models.FloatField(default=0.0)
    predicted_completion_at = models.DateTimeField(null=True, blank=True)
    confidence_score = models.FloatField(default=0.0)
    uncertainty_minutes = models.FloatField(default=0.0)
    predicted_bottleneck_department = models.CharField(max_length=32)
    shap_explanations = models.JSONField(default=list)
    recommended_actions = models.JSONField(default=list)
    pending_clearances_snapshot = models.JSONField(default=dict)
    input_features = models.JSONField(default=dict)
    disclaimer = models.CharField(
        max_length=255,
        default="Operational estimate only. Does not authorize medical discharge.",
    )

    class Meta:
        db_table = "ai_engine_prediction_record"
        indexes = [
            models.Index(fields=["hospital", "risk_level"]),
            models.Index(fields=["discharge_case", "created_at"]),
        ]
        ordering = ["-created_at"]
