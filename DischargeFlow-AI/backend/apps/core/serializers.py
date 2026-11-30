from rest_framework import serializers
from apps.core.models import SystemSetting


class SystemSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemSetting
        fields = ["id", "hospital", "key", "value", "description", "updated_by", "created_at", "updated_at"]
        read_only_fields = ["id", "updated_by", "created_at", "updated_at"]
