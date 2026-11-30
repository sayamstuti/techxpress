from rest_framework import serializers
from apps.hospitals.models import Hospital, Ward


class HospitalSerializer(serializers.ModelSerializer):
    ward_count = serializers.IntegerField(source="wards.count", read_only=True)

    class Meta:
        model = Hospital
        fields = [
            "id", "name", "code", "address", "city", "state",
            "phone", "email", "timezone", "is_active", "settings",
            "ward_count", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class WardSerializer(serializers.ModelSerializer):
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)

    class Meta:
        model = Ward
        fields = [
            "id", "hospital", "hospital_name", "name", "code",
            "floor", "ward_type", "capacity", "is_active",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]
        extra_kwargs = {"hospital": {"required": False}}
        validators = []
