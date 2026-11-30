from django.db import connection
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers as drf_serializers, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.models import SystemSetting
from apps.core.permissions import IsSuperOrHospitalAdmin, ROLE_SUPER_ADMIN, get_user_role_name
from apps.core.serializers import SystemSettingSerializer


class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    @extend_schema(responses={200: drf_serializers.DictField()})
    def get(self, request):
        db_ok = True
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception:
            db_ok = False
        code = status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE
        return Response(
            {
                "status": "healthy" if db_ok else "degraded",
                "database": "connected" if db_ok else "error",
                "timestamp": timezone.now().isoformat(),
                "service": "dischargeflow-ai-backend",
            },
            status=code,
        )


class SystemSettingViewSet(viewsets.ModelViewSet):
    serializer_class = SystemSettingSerializer
    permission_classes = [IsSuperOrHospitalAdmin]
    filterset_fields = ["hospital", "key"]
    search_fields = ["key", "description"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return SystemSetting.objects.none()
        user = self.request.user
        if get_user_role_name(user) == ROLE_SUPER_ADMIN:
            return SystemSetting.objects.all()
        return SystemSetting.objects.filter(hospital_id=user.hospital_id)

    def perform_create(self, serializer):
        user = self.request.user
        if get_user_role_name(user) == ROLE_SUPER_ADMIN:
            serializer.save(updated_by=user)
        else:
            serializer.save(hospital_id=user.hospital_id, updated_by=user)

    def perform_update(self, serializer):
        serializer.save(updated_by=self.request.user)
