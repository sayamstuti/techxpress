from rest_framework import serializers
from apps.departments.models import Department


class DepartmentSerializer(serializers.ModelSerializer):
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    head_name = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = [
            "id", "hospital", "hospital_name", "name", "code",
            "department_type", "head", "head_name", "default_sla_minutes",
            "is_active", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]
        extra_kwargs = {"hospital": {"required": False}}
        validators = []

    def get_head_name(self, obj):
        return obj.head.full_name if obj.head else None
