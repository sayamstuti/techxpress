from rest_framework import serializers
from apps.notifications.models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            "id", "hospital", "recipient", "title", "message",
            "notification_type", "severity", "is_read", "read_at",
            "related_model", "related_id", "email_sent", "created_at",
        ]
        read_only_fields = fields
