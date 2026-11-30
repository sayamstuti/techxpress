from rest_framework import serializers
from apps.audit.models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)

    class Meta:
        model = AuditLog
        fields = [
            "id", "hospital", "hospital_name", "actor", "actor_email", "actor_role",
            "action", "resource_type", "resource_id", "description", "changes",
            "ip_address", "created_at",
        ]
        read_only_fields = fields
