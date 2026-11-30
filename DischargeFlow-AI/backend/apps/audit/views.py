from rest_framework import viewsets
from apps.audit.models import AuditLog
from apps.audit.permissions import AuditReadPermission
from apps.audit.serializers import AuditLogSerializer
from apps.core.mixins import HospitalScopedMixin


class AuditLogViewSet(HospitalScopedMixin, viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.select_related("hospital", "actor").all()
    serializer_class = AuditLogSerializer
    permission_classes = [AuditReadPermission]
    filterset_fields = ["hospital", "action", "resource_type", "actor_role"]
    search_fields = ["actor_email", "resource_type", "resource_id", "description"]
    ordering_fields = ["created_at", "action"]
